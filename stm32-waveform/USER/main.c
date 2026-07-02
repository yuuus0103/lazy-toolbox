/*-------------------------------------------------------------------------------
文件名称：main.c
文件功能：波形发生器主程序 — 双通道DA输出 + AD采样 + LCD显示
硬件平台：尼莫M3S开发板（STM32F103ZE）
编写日期：2024
固件库：V3.5
技术论坛：www.doflye.net
外部接线：PA4（DAC_OUT1）→ PC1（ADC1_IN11），杜邦线连接
-------------------------------------------------------------------------------*/
#include <stdio.h>
#include "stm32f10x.h"
#include "led.h"
#include "delay.h"
#include "key.h"
#include "timer.h"
#include "beep.h"
#include "usart.h"
#include "adc.h"
#include "lcd.h"
#include "dac.h"
#include "waveform.h"

/* 用于上次缓冲计数的静态变量，判断是否需要重绘波形 */
static u16 g_last_buf_count = 0;
static u8  g_last_state     = 0xFF;

/*-------------------------------------------------------------------------------
函数名称：Key_ScanAndProcess
函数功能：按键扫描 + 消抖 + 状态机分发
  编辑模式（长按S2进入）：S1切换参数, S3减少, S4增加, S2退出
  正常模式：S1切换波形, S2切换周期数, S3暂停/继续, S4启动/停止
-------------------------------------------------------------------------------*/
static void Key_ScanAndProcess(void)
{
    static u8  s1_last = 1, s2_last = 1, s3_last = 1, s4_last = 1;
    static u32 s2_press_ms = 0;
    u8 s1 = S1, s2 = S2, s3 = S3, s4 = S4;

    /* ===== 编辑模式按键处理 ===== */
    if (g_edit_mode) {
        if (s1_last && !s1) {
            Delay_ms(20); if (S1) { s1_last = 1; return; }
            BEEP_ON; Delay_ms(30); BEEP_OFF;
            Waveform_CycleEditParam();
        }
        s1_last = s1;
        if (s3_last && !s3) {
            Delay_ms(20); if (S3) { s3_last = 1; return; }
            BEEP_ON; Delay_ms(30); BEEP_OFF;
            Waveform_AdjustParam(-0.1f);
            g_last_buf_count = 0;
        }
        s3_last = s3;
        if (s4_last && !s4) {
            Delay_ms(20); if (S4) { s4_last = 1; return; }
            BEEP_ON; Delay_ms(30); BEEP_OFF;
            Waveform_AdjustParam(+0.1f);
            g_last_buf_count = 0;
        }
        s4_last = s4;
        if (s2_last && !s2) {
            Delay_ms(20); if (S2) { s2_last = 1; return; }
            BEEP_ON; Delay_ms(80); BEEP_OFF;
            g_edit_mode = 0;
            printf("退出编辑模式\r\n");
        }
        s2_last = s2;
        return;
    }

    /* ===== 正常模式按键处理 ===== */

    if (s4_last && !s4) {
        Delay_ms(20); if (S4) { s4_last = 1; return; }
        BEEP_ON; Delay_ms(50); BEEP_OFF;
        if (wave_cfg.state == STATE_IDLE) Waveform_Start();
        else Waveform_Stop();
        g_last_buf_count = 0;
    }
    s4_last = s4;

    if (s3_last && !s3) {
        Delay_ms(20); if (S3) { s3_last = 1; return; }
        BEEP_ON; Delay_ms(30); BEEP_OFF;
        if (wave_cfg.state == STATE_RUNNING) Waveform_Pause();
        else if (wave_cfg.state == STATE_PAUSED) Waveform_Resume();
    }
    s3_last = s3;

    if (s1_last && !s1) {
        Delay_ms(20); if (S1) { s1_last = 1; return; }
        if (wave_cfg.state == STATE_IDLE) {
            Waveform_ToggleType();
            g_last_buf_count = 0;
        }
    }
    s1_last = s1;

    /* S2: 短按=切换周期数 / 长按>0.8s=编辑模式(仅IDLE) */
    if (s2_last && !s2) { s2_press_ms = 0; }
    if (!s2) {
        Delay_ms(20);
        s2_press_ms += 20;
        if (s2_press_ms >= 800 && wave_cfg.state == STATE_IDLE) {
            BEEP_ON; Delay_ms(100); BEEP_OFF;
            g_edit_mode = 1;
            g_edit_param = 0;
            printf("编辑模式: T1=%.1f\r\n", wave_cfg.T1);
            s2_last = 0;
        }
    }
    if (!s2_last && s2) {
        if (s2_press_ms < 800 && s2_press_ms > 0) {
            if (wave_cfg.state == STATE_IDLE && !g_edit_mode)
                Waveform_CycleCycles();
        }
        s2_press_ms = 0;
    }
    s2_last = s2;
}

/*-------------------------------------------------------------------------------
函数名称：main
函数功能：初始化所有外设，显示主界面，进入主循环
-------------------------------------------------------------------------------*/
int main(void)
{
    u8 lcd_id[12];

    /* --- 外设初始化 --- */
    NVIC_PriorityGroupConfig(NVIC_PriorityGroup_2);  /* 2位抢占，2位响应 */
    LED_Init();
    KEY_Init();
    SysTick_Init();
    BEEP_Init();
    USART1_Int(115200);
    LCD_Init();
    ADC1_Init();
    DAC1_Init();
    Waveform_Init();
    TIM2_Base_Init(10);  /* 10KHz/10 = 1KHz = 1ms中断周期 */

    /* --- 启动信息 --- */
    printf("\r\n========================================\r\n");
    printf("  波形发生器 v1.0 — STM32F103ZE\r\n");
    printf("  S1:切换u1/u2  S2:周期数1-4\r\n");
    printf("  S3:暂停/继续  S4:启动/停止\r\n");
    printf("  硬件接线: PA4(DAC) --> PC1(ADC)\r\n");
    printf("========================================\r\n");

    /* --- LCD初始界面 --- */
    LCD_Clear(WHITE);
    BACK_COLOR = WHITE;

    POINT_COLOR = RED;
    sprintf((char*)lcd_id, "LCD ID:%04X", lcddev.id);
    LCD_ShowString(30, 0, 200, 16, 16, lcd_id);

    Waveform_DrawGrid(WAVE_AREA_X, WAVE_AREA_Y, WAVE_AREA_W, WAVE_AREA_H);
    Waveform_DrawStatus(0, 220);

    /* --- 主循环 --- */
    while (1)
    {
        Key_ScanAndProcess();

        /* 波形区域刷新：缓冲区有新数据或状态变更时重绘 */
        if (wave_cfg.state != STATE_IDLE) {
            if (wave_buf.count != g_last_buf_count ||
                wave_cfg.state != g_last_state) {
                /* 清除曲线区域（保留网格） */
                LCD_Fill(WAVE_AREA_X + 1, WAVE_AREA_Y + 1,
                         WAVE_AREA_X + WAVE_AREA_W - 1,
                         WAVE_AREA_Y + WAVE_AREA_H - 1, WHITE);
                Waveform_DrawGrid(WAVE_AREA_X, WAVE_AREA_Y,
                                  WAVE_AREA_W, WAVE_AREA_H);
                Waveform_DrawCurves(WAVE_AREA_X, WAVE_AREA_Y,
                                    WAVE_AREA_W, WAVE_AREA_H);
                g_last_buf_count = wave_buf.count;
            }
        }

        /* 状态变更时重绘状态栏 */
        if (wave_cfg.state != g_last_state) {
            Waveform_DrawStatus(0, 220);
            g_last_state = wave_cfg.state;
        }

        /* 滚动Logo */
        Waveform_ScrollLogo();

        Delay_ms(50);  /* 主循环 ~20Hz */
    }
}

/*----------------------德飞莱论坛：www.doflye.net--------------------------*/
