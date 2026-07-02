/*-------------------------------------------------------------------------------
文件名称：waveform.c
文件功能：波形发生器核心 — 曲线计算、环形缓冲、LCD绘制、状态管理
硬件平台：尼莫M3S开发板（STM32F103ZE）
编写日期：2024
固件库：V3.5
技术论坛：www.doflye.net
注    意：本模块依赖 math.h 中的 expf()，需开启MicroLIB或链接libm
---------------------------------------------------------------------------------*/
#include "waveform.h"
#include "dac.h"
#include "led.h"
#include "lcd.h"
#include "delay.h"
#include "usart.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

/* 外部引用 — ADC DMA全局变量 */
extern __IO uint16_t ADC_ConvertedValue;

/*===========================================================================
 * 全局变量定义
 *===========================================================================*/
WaveBuffer wave_buf;
WaveConfig wave_cfg;

/* 预计算常量（避免ISR中重复计算） */
static float s_tau_rise;      /* τ_rise = T1 / 2 */
static float s_tau_fall;      /* τ_fall = T2 / 2 */
static float s_rise_denom;    /* 1 - exp(-T1 / τ_rise) */
static float s_fall_denom;    /* 1 - exp(-T2 / τ_fall) */
static float s_fall_T2_exp;   /* exp(-T2 / τ_fall) */

/* TIM2 ISR中的累计变量（extern给stm32f10x_it.c引用） */
u32  g_tim2_tick_ms   = 0;    /* 当前周期已运行毫秒数 */
u32  g_cycle_count    = 0;    /* 已完成周期数 */
u8   g_pwm_tick       = 0;    /* LED2 PWM计数器 0~99 */
u8   g_sample_tick    = 0;    /* 采样计数器 0~99(每100ms写缓冲) */

/* 参数编辑模式 */
u8 g_edit_mode  = 0;    /* 0=正常模式, 1=参数编辑模式 */
u8 g_edit_param = 0;    /* 0=T1, 1=T2, 2=Ux */

/*===========================================================================
 * 内部函数 — 预计算
 *===========================================================================*/

void Waveform_ApplyConfig(void)
{
    wave_cfg.total_T = wave_cfg.T1 + 2.0f + wave_cfg.T2;

    s_tau_rise = wave_cfg.T1 / 2.0f;
    s_tau_fall = wave_cfg.T2 / 2.0f;

    /* 防止除零 */
    if (wave_cfg.T1 < 0.01f) wave_cfg.T1 = 0.01f;
    if (wave_cfg.T2 < 0.01f) wave_cfg.T2 = 0.01f;

    s_rise_denom  = expf(wave_cfg.T1 / s_tau_rise) - 1.0f;
    s_fall_denom  = 1.0f - expf(-wave_cfg.T2 / s_tau_fall);
    s_fall_T2_exp = expf(-wave_cfg.T2 / s_tau_fall);

    /* 防止除零 */
    if (s_rise_denom < 0.0001f) s_rise_denom = 0.0001f;
    if (s_fall_denom < 0.0001f) s_fall_denom = 0.0001f;
}

/*===========================================================================
 * 公开API — 初始化
 *===========================================================================*/

void Waveform_Init(void)
{
    wave_cfg.T1        = 2.0f;
    wave_cfg.T2        = 2.0f;
    wave_cfg.Ux        = 3.0f;
    wave_cfg.wave_type = 0;
    wave_cfg.cycles    = 1;
    wave_cfg.state     = STATE_IDLE;
    wave_cfg.elapsed_ms    = 0;
    wave_cfg.current_cycle = 0;

    Waveform_ApplyConfig();

    memset(&wave_buf, 0, sizeof(wave_buf));
    wave_buf.head  = 0;
    wave_buf.count = 0;

    g_tim2_tick_ms = 0;
    g_cycle_count  = 0;
    g_pwm_tick     = 0;
    g_sample_tick  = 0;
}

/*===========================================================================
 * 公开API — 曲线计算
 *===========================================================================*/

float Waveform_CalcIdeal(float t_sec)
{
    float T1 = wave_cfg.T1;
    float T2 = wave_cfg.T2;
    float Ux = wave_cfg.Ux;

    if (t_sec < 0.0f) return 0.0f;

    if (wave_cfg.wave_type == 0) {
        /* u1(t) — 线性梯形波 */
        if (t_sec < T1) {
            return Ux * t_sec / T1;
        } else if (t_sec < T1 + 2.0f) {
            return Ux;
        } else {
            float t_fall = t_sec - T1 - 2.0f;
            if (t_fall >= T2) return 0.0f;
            return Ux * (1.0f - t_fall / T2);
        }
    } else {
        /* u2(t) — 对称指数梯形波 */
        if (t_sec < T1) {
            /* 指数上升：u = Ux * (1-exp(-t/tau)) / (1-exp(-T1/tau)) */
            return Ux * (expf(t_sec / s_tau_rise) - 1.0f) / s_rise_denom;
        } else if (t_sec < T1 + 2.0f) {
            return Ux;
        } else {
            float t_fall = t_sec - T1 - 2.0f;
            if (t_fall >= T2) return 0.0f;
            /* 镜像对称：以 t=T1+1 为轴，映射回上升段 */
            float t_mirror = T1 - t_fall;
            if (t_mirror <= 0.0f) return 0.0f;
            return Ux * (expf(t_mirror / s_tau_rise) - 1.0f) / s_rise_denom;
        }
    }
}

u16 Waveform_VoltageToDAC(float voltage)
{
    if (voltage <= 0.0f) return 0;
    if (voltage >= VREF) return DAC_MAX;
    return (u16)(voltage / VREF * (float)DAC_MAX + 0.5f);
}

float Waveform_DACToVoltage(u16 dac_val)
{
    return (float)dac_val / (float)DAC_MAX * VREF;
}

float Waveform_ADCToVoltage(u16 adc_val)
{
    return (float)adc_val / 4095.0f * VREF;
}

/*===========================================================================
 * 公开API — 状态机控制
 *===========================================================================*/

void Waveform_Start(void)
{
    wave_cfg.state         = STATE_RUNNING;
    wave_cfg.elapsed_ms    = 0;
    wave_cfg.current_cycle = 0;
    g_tim2_tick_ms = 0;
    g_cycle_count  = 0;
    g_pwm_tick     = 0;
    g_sample_tick  = 0;
    LED2_OFF;
    LED3_ON;
    DAC1_Set_Voltage(0);
    printf("启动: %s T1=%.1fs T2=%.1fs Ux=%.1fV 周期=%d\r\n",
           wave_cfg.wave_type ? "u2指数" : "u1线性",
           wave_cfg.T1, wave_cfg.T2, wave_cfg.Ux, wave_cfg.cycles);
}

void Waveform_Stop(void)
{
    wave_cfg.state         = STATE_IDLE;
    wave_cfg.elapsed_ms    = 0;
    wave_cfg.current_cycle = 0;
    g_tim2_tick_ms = 0;
    g_cycle_count  = 0;
    DAC1_Set_Voltage(0);
    LED2_OFF;
    LED3_OFF;
    printf("停止\r\n");
}

void Waveform_Pause(void)
{
    if (wave_cfg.state == STATE_RUNNING) {
        wave_cfg.state = STATE_PAUSED;
        LED3_ON;
        printf("暂停\r\n");
    }
}

void Waveform_Resume(void)
{
    if (wave_cfg.state == STATE_PAUSED) {
        wave_cfg.state = STATE_RUNNING;
        printf("继续\r\n");
    }
}

void Waveform_ToggleType(void)
{
    wave_cfg.wave_type = !wave_cfg.wave_type;
    Waveform_ApplyConfig();
    memset(&wave_buf, 0, sizeof(wave_buf));
    wave_buf.head  = 0;
    wave_buf.count = 0;
    g_sample_tick  = 0;
    printf("切换: %s\r\n", wave_cfg.wave_type ? "u2指数" : "u1线性");
}

void Waveform_CycleCycles(void)
{
    wave_cfg.cycles = (wave_cfg.cycles % 4) + 1;
    printf("周期数: %d\r\n", wave_cfg.cycles);
}

/*-------------------------------------------------------------------------------
函数名称：Waveform_CycleEditParam
函数功能：在编辑模式下循环切换当前编辑参数 T1→T2→Ux→T1
-------------------------------------------------------------------------------*/
void Waveform_CycleEditParam(void)
{
    g_edit_param = (g_edit_param + 1) % 3;
    printf("编辑参数: %s\r\n",
           g_edit_param == 0 ? "T1" : (g_edit_param == 1 ? "T2" : "Ux"));
}

/*-------------------------------------------------------------------------------
函数名称：Waveform_AdjustParam
函数功能：在编辑模式下调整当前选中的参数
输入参数：delta - 调整量（T1/T2精度0.1s, Ux精度0.1V）
-------------------------------------------------------------------------------*/
void Waveform_AdjustParam(float delta)
{
    switch (g_edit_param) {
        case 0: /* T1: 1.0~5.0s, 步进0.1s */
            wave_cfg.T1 += delta;
            if (wave_cfg.T1 < 1.0f)  wave_cfg.T1 = 1.0f;
            if (wave_cfg.T1 > 5.0f)  wave_cfg.T1 = 5.0f;
            printf("T1 = %.1fs\r\n", wave_cfg.T1);
            break;
        case 1: /* T2: 1.0~5.0s, 步进0.1s */
            wave_cfg.T2 += delta;
            if (wave_cfg.T2 < 1.0f)  wave_cfg.T2 = 1.0f;
            if (wave_cfg.T2 > 5.0f)  wave_cfg.T2 = 5.0f;
            printf("T2 = %.1fs\r\n", wave_cfg.T2);
            break;
        case 2: /* Ux: 1.0~3.0V, 步进0.1V */
            wave_cfg.Ux += delta;
            if (wave_cfg.Ux < 1.0f)  wave_cfg.Ux = 1.0f;
            if (wave_cfg.Ux > 3.0f)  wave_cfg.Ux = 3.0f;
            printf("Ux = %.1fV\r\n", wave_cfg.Ux);
            break;
    }
    Waveform_ApplyConfig();
    /* 清零缓冲区避免旧数据混淆 */
    memset(&wave_buf, 0, sizeof(wave_buf));
    wave_buf.head  = 0;
    wave_buf.count = 0;
    g_sample_tick  = 0;
}

/*===========================================================================
 * TIM2中断服务 — 核心实时任务（由stm32f10x_it.c的TIM2_IRQHandler调用）
 * 此函数在中断上下文中执行，需保持精简高效
 *===========================================================================*/

void Waveform_TimerTick(void)
{
    if (wave_cfg.state == STATE_IDLE) return;

    if (wave_cfg.state == STATE_PAUSED) {
        LED3_ON;
        return;
    }

    /* === RUNNING === */
    float t_sec   = g_tim2_tick_ms * 0.001f;
    float T1      = wave_cfg.T1;
    float total_T = wave_cfg.total_T;

    /* 周期结束检查 */
    if (t_sec >= total_T) {
        g_cycle_count++;
        if (g_cycle_count >= wave_cfg.cycles) {
            wave_cfg.state = STATE_IDLE;
            wave_cfg.elapsed_ms    = 0;
            wave_cfg.current_cycle = 0;
            g_tim2_tick_ms = 0;
            g_cycle_count  = 0;
            DAC1_Set_Voltage(0);
            LED2_OFF;
            LED3_OFF;
            printf("周期完成，自动停止\r\n");
            return;
        }
        g_tim2_tick_ms = 0;
        t_sec = 0.0f;
        wave_cfg.current_cycle = g_cycle_count;
    }

    /* 计算并输出DAC */
    float u_ideal = Waveform_CalcIdeal(t_sec);
    u16   dac_val = Waveform_VoltageToDAC(u_ideal);
    DAC_SetChannel1Data(DAC_Align_12b_R, dac_val);
    DAC_SoftwareTriggerCmd(DAC_Channel_1, ENABLE);

    /* LED2 软件PWM（100ms周期，占空比∝电压） */
    u8 duty = (u8)(u_ideal / wave_cfg.Ux * 100.0f + 0.5f);
    if (duty > 100) duty = 100;
    if (g_pwm_tick < duty) LED2_ON; else LED2_OFF;
    g_pwm_tick++;
    if (g_pwm_tick >= 100) g_pwm_tick = 0;

    /* LED3: T1+平台 亮, T2 灭 */
    if (t_sec < T1 + 2.0f) LED3_ON; else LED3_OFF;

    /* 每100ms写入环形缓冲 */
    g_sample_tick++;
    if (g_sample_tick >= 100) {
        g_sample_tick = 0;
        if (wave_buf.count >= WAVE_BUF_SIZE) {
            u16 i;
            for (i = 0; i < WAVE_BUF_SIZE - 1; i++) {
                wave_buf.ideal[i]   = wave_buf.ideal[i + 1];
                wave_buf.sampled[i] = wave_buf.sampled[i + 1];
            }
            wave_buf.ideal[WAVE_BUF_SIZE - 1]   = dac_val;
            wave_buf.sampled[WAVE_BUF_SIZE - 1] = ADC_ConvertedValue;
        } else {
            wave_buf.ideal[wave_buf.count]   = dac_val;
            wave_buf.sampled[wave_buf.count] = ADC_ConvertedValue;
            wave_buf.count++;
        }
    }

    g_tim2_tick_ms++;
}

/*===========================================================================
 * 公开API — LCD绘制
 *===========================================================================*/

void Waveform_DrawGrid(u16 x, u16 y, u16 w, u16 h)
{
    u16 i;
    u16 grid_color = 0x4208;

    /* 水平网格线：每50px ≈ 1V */
    for (i = 0; i <= h; i += 50) {
        POINT_COLOR = grid_color;
        LCD_DrawLine(x, y + i, x + w, y + i);
    }

    /* 垂直网格线：每40px */
    for (i = 0; i <= w; i += 40) {
        POINT_COLOR = grid_color;
        LCD_DrawLine(x + i, y, x + i, y + h);
    }

    /* 电压标签 */
    POINT_COLOR = BLACK;
    LCD_ShowString(x + 2, y + 2,  30, 16, 12, (u8*)"3V");
    LCD_ShowString(x + 2, y + 48, 30, 16, 12, (u8*)"2V");
    LCD_ShowString(x + 2, y + 98, 30, 16, 12, (u8*)"1V");
}

void Waveform_DrawCurves(u16 x, u16 y, u16 w, u16 h)
{
    u16 i;
    u16 x_prev, y_ideal_prev, y_sampled_prev;
    u16 x_cur,  y_ideal_cur,  y_sampled_cur;

    if (wave_buf.count < 2) return;

    /* 第一个点 */
    {
        float vi = Waveform_DACToVoltage(wave_buf.ideal[0]);
        float vs = Waveform_ADCToVoltage(wave_buf.sampled[0]);
        x_prev         = x + (u16)(0);
        y_ideal_prev   = y + h - (u16)(vi / VREF * (float)h);
        y_sampled_prev = y + h - (u16)(vs / VREF * (float)h);
    }

    for (i = 1; i < wave_buf.count; i++) {
        float vi = Waveform_DACToVoltage(wave_buf.ideal[i]);
        float vs = Waveform_ADCToVoltage(wave_buf.sampled[i]);

        x_cur         = x + (u16)(i * w / WAVE_BUF_SIZE);
        y_ideal_cur   = y + h - (u16)(vi / VREF * (float)h);
        y_sampled_cur = y + h - (u16)(vs / VREF * (float)h);

        /* 裁剪到波形区域 */
        if (y_ideal_cur   < y) y_ideal_cur   = y;
        if (y_ideal_cur   > y + h) y_ideal_cur   = y + h;
        if (y_sampled_cur < y) y_sampled_cur = y;
        if (y_sampled_cur > y + h) y_sampled_cur = y + h;

        POINT_COLOR = RED;
        LCD_DrawLine(x_prev, y_ideal_prev, x_cur, y_ideal_cur);
        POINT_COLOR = GREEN;
        LCD_DrawLine(x_prev, y_sampled_prev, x_cur, y_sampled_cur);

        x_prev         = x_cur;
        y_ideal_prev   = y_ideal_cur;
        y_sampled_prev = y_sampled_cur;
    }

    /* 末尾光标 */
    {
        u16 li = wave_buf.count - 1;
        float vl = Waveform_DACToVoltage(wave_buf.ideal[li]);
        u16 cx = x + (u16)(li * w / WAVE_BUF_SIZE);
        u16 cy = y + h - (u16)(vl / VREF * (float)h);

        POINT_COLOR = YELLOW;
        LCD_DrawLine(cx - 4, cy, cx + 4, cy);
        LCD_DrawLine(cx, cy - 4, cx, cy + 4);
        Draw_Circle(cx, cy, 3);

        char buf[16];
        sprintf(buf, "%.2fV", vl);
        POINT_COLOR = YELLOW;
        if (cx > 200)
            LCD_ShowString(cx - 45, cy - 16, 45, 16, 12, (u8*)buf);
        else
            LCD_ShowString(cx + 8, cy - 8, 45, 16, 12, (u8*)buf);
    }
}

void Waveform_DrawStatus(u16 x, u16 y)
{
    char buf[48];
    char *state_str;
    u16 state_color;

    LCD_Fill(x, y, x + 280, y + 80, WHITE);

    POINT_COLOR = 0x4208;
    LCD_DrawLine(x, y, x + 280, y);

    switch (wave_cfg.state) {
        case STATE_IDLE:    state_str = "IDLE";    state_color = GRAY;  break;
        case STATE_RUNNING: state_str = "RUNNING"; state_color = GREEN; break;
        case STATE_PAUSED:  state_str = "PAUSED";  state_color = RED;   break;
        default:            state_str = "???";     state_color = BLACK; break;
    }

    POINT_COLOR = BLACK;
    sprintf(buf, "Wave: %s", wave_cfg.wave_type ? "u2(EXP)" : "u1(LIN)");
    LCD_ShowString(x + 5, y + 5, 100, 16, 16, (u8*)buf);

    POINT_COLOR = state_color;
    LCD_ShowString(x + 200, y + 5, 80, 16, 16, (u8*)state_str);
    POINT_COLOR = BLACK;

    /* 参数行 — 编辑模式下高亮当前参数 */
    if (g_edit_mode) {
        char buf_t1[16], buf_t2[16], buf_ux[16];
        sprintf(buf_t1, "T1=%.1fs", wave_cfg.T1);
        sprintf(buf_t2, "T2=%.1fs", wave_cfg.T2);
        sprintf(buf_ux, "Ux=%.1fV", wave_cfg.Ux);

        POINT_COLOR = (g_edit_param == 0) ? RED : BLACK;
        LCD_ShowString(x + 5,  y + 25, 70, 16, 16, (u8*)buf_t1);
        POINT_COLOR = (g_edit_param == 1) ? RED : BLACK;
        LCD_ShowString(x + 80, y + 25, 70, 16, 16, (u8*)buf_t2);
        POINT_COLOR = (g_edit_param == 2) ? RED : BLACK;
        LCD_ShowString(x + 155, y + 25, 70, 16, 16, (u8*)buf_ux);
        POINT_COLOR = BLACK;
    } else {
        sprintf(buf, "T1=%.1fs T2=%.1fs Ux=%.1fV",
                wave_cfg.T1, wave_cfg.T2, wave_cfg.Ux);
        LCD_ShowString(x + 5, y + 25, 280, 16, 16, (u8*)buf);
    }

    sprintf(buf, "Cycle: %d/%d  Buf: %d/%d",
            wave_cfg.current_cycle + 1, wave_cfg.cycles,
            wave_buf.count, WAVE_BUF_SIZE);
    LCD_ShowString(x + 5, y + 45, 280, 16, 16, (u8*)buf);

    if (g_edit_mode) {
        LCD_ShowString(x + 5, y + 65, 280, 16, 12,
            (u8*)"[EDIT] S1:Next S3:-0.1 S4:+0.1 S2:Exit");
    } else {
        LCD_ShowString(x + 5, y + 65, 280, 16, 12,
            (u8*)"S1:Type S2:Cyc(hold=Edit) S3:Pause S4:Start/Stop");
    }
}

void Waveform_ScrollLogo(void)
{
    static u16 logo_offset = 0;
    static char logo[] =
        "  STM32F103 Waveform Generator v1.0 -- NemoM3S -- www.doflye.net  ";
    u16 logo_width;
    u16 i, len;

    len = strlen(logo);
    logo_width = len * 8;

    LCD_Fill(0, 290, 319, 319, 0x18E3);

    POINT_COLOR = CYAN;
    for (i = 0; i < len; i++) {
        int x_pos = 320 - (logo_offset % (u32)logo_width) + i * 8;
        while (x_pos < -8) x_pos += logo_width;
        while (x_pos >= 320) x_pos -= logo_width;
        if (x_pos >= -8 && x_pos < 320) {
            LCD_ShowChar(x_pos, 297, logo[i], 12, 0);
        }
    }

    logo_offset++;
    if (logo_offset >= logo_width) logo_offset = 0;
}

void Waveform_ExportCSV(void)
{
    u16 i;
    printf("\r\n=== CSV Export Start ===\r\n");
    printf("Index,Ideal_DAC,Ideal_V,Sampled_ADC,Sampled_V\r\n");
    for (i = 0; i < wave_buf.count; i++) {
        float vi = Waveform_DACToVoltage(wave_buf.ideal[i]);
        float vs = Waveform_ADCToVoltage(wave_buf.sampled[i]);
        printf("%d,%u,%.3f,%u,%.3f\r\n",
               i, wave_buf.ideal[i], vi, wave_buf.sampled[i], vs);
    }
    printf("=== CSV End (%d pts) ===\r\n", wave_buf.count);
}

/*----------------------德飞莱论坛：www.doflye.net--------------------------*/
