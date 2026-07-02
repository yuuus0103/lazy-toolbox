/*-------------------------------------------------------------------------------
文件名称：dac.c
文件功能：DAC1初始化，PA4输出，12bit软件触发
硬件平台：尼莫M3S开发板
编写：shifang
固件库：V3.5
技术论坛：www.doflye.net
---------------------------------------------------------------------------------*/
#include "dac.h"

/*-------------------------------------------------------------------------------
函数名称：DAC1_Init
函数功能：初始化DAC1通道1(PA4)，软件触发，输出缓冲使能
输入参数：无
输出参数：无
---------------------------------------------------------------------------------*/
void DAC1_Init(void)
{
    GPIO_InitTypeDef g;
    DAC_InitTypeDef d;

    /* 使能GPIOA和DAC时钟 */
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);
    RCC_APB1PeriphClockCmd(RCC_APB1Periph_DAC, ENABLE);

    /* PA4配置为模拟输入（DAC输出要求） */
    g.GPIO_Pin = GPIO_Pin_4;
    g.GPIO_Speed = GPIO_Speed_50MHz;
    g.GPIO_Mode = GPIO_Mode_AIN;
    GPIO_Init(GPIOA, &g);

    /* DAC通道1配置：软件触发，无波形生成，输出缓冲使能 */
    d.DAC_Trigger = DAC_Trigger_Software;
    d.DAC_WaveGeneration = DAC_WaveGeneration_None;
    d.DAC_OutputBuffer = DAC_OutputBuffer_Enable;
    DAC_Init(DAC_Channel_1, &d);

    /* 使能DAC通道1，初始输出0V */
    DAC_Cmd(DAC_Channel_1, ENABLE);
    DAC_SetChannel1Data(DAC_Align_12b_R, 0);
}

/*-------------------------------------------------------------------------------
函数名称：DAC1_Set_Voltage
函数功能：设置DAC1输出电压值
输入参数：val - 12位DAC值(0~4095)，对应0~3.3V
输出参数：无
注    意：val超过4095会被截断到4095
---------------------------------------------------------------------------------*/
void DAC1_Set_Voltage(uint16_t val)
{
    if (val > 4095) val = 4095;
    DAC_SetChannel1Data(DAC_Align_12b_R, val);
    DAC_SoftwareTriggerCmd(DAC_Channel_1, ENABLE);
}

/*----------------------德飞莱论坛：www.doflye.net--------------------------*/
