#ifndef __WAVEFORM_H
#define __WAVEFORM_H
#include "stm32f10x.h"
#include "lcd.h"

/* 波形环形缓冲区大小 */
#define WAVE_BUF_SIZE  240

/* 波形显示区域 */
#define WAVE_AREA_X    20
#define WAVE_AREA_Y    10
#define WAVE_AREA_W    280
#define WAVE_AREA_H    200

/* 电压基准 */
#define VREF           3.3f
#define DAC_MAX        4095

/* 环形缓冲区：存储理想DAC值和ADC采样值 */
typedef struct {
    u16 ideal[WAVE_BUF_SIZE];
    u16 sampled[WAVE_BUF_SIZE];
    u16 head;
    u16 count;
} WaveBuffer;

/* 运行状态 */
typedef enum {
    STATE_IDLE    = 0,
    STATE_RUNNING = 1,
    STATE_PAUSED  = 2
} WaveState;

/* 波形参数配置 */
typedef struct {
    float    T1;            /* 上升段时间 1.0~5.0s, 初始2.0s */
    float    T2;            /* 下降段时间 1.0~5.0s, 初始2.0s */
    float    Ux;            /* 峰值电压 1.0~3.0V, 初始3.0V */
    u8       wave_type;     /* 0=u1线性梯形波, 1=u2指数梯形波 */
    u8       cycles;        /* 运行周期数 1~4, 初始1 */
    WaveState state;        /* 状态机 */
    float    total_T;       /* 总周期 = T1 + 2.0 + T2 */
    u32      elapsed_ms;    /* 当前周期已运行毫秒数 */
    u8       current_cycle; /* 当前周期编号(0~cycles-1) */
} WaveConfig;

/* 全局变量声明 */
extern WaveBuffer wave_buf;
extern WaveConfig wave_cfg;

/* API 函数声明 */
void  Waveform_Init(void);
float Waveform_CalcIdeal(float t_sec);
u16   Waveform_VoltageToDAC(float voltage);
float Waveform_DACToVoltage(u16 dac_val);
float Waveform_ADCToVoltage(u16 adc_val);
void  Waveform_Start(void);
void  Waveform_Stop(void);
void  Waveform_Pause(void);
void  Waveform_Resume(void);
void  Waveform_ToggleType(void);
void  Waveform_CycleCycles(void);
void  Waveform_DrawGrid(u16 x, u16 y, u16 w, u16 h);
void  Waveform_DrawCurves(u16 x, u16 y, u16 w, u16 h);
void  Waveform_DrawStatus(u16 x, u16 y);
void  Waveform_ScrollLogo(void);
void  Waveform_ExportCSV(void);

/* 参数编辑模式 */
extern u8 g_edit_mode;   /* 0=正常模式, 1=参数编辑模式 */
extern u8 g_edit_param;  /* 0=T1, 1=T2, 2=Ux */
void  Waveform_AdjustParam(float delta);
void  Waveform_CycleEditParam(void);

/* 供中断服务使用的定时更新函数 */
void Waveform_TimerTick(void);

#endif
/*----------------------德飞莱论坛：www.doflye.net--------------------------*/
