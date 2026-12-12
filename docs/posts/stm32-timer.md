---
cover: /images/stm32-timer.webp
title: "STM32 定时器入门：从时钟频率算到 1 ms 中断"
date: '2026-12-10'
category: 学习笔记
tags: [STM32, 定时器]
description: "为什么总线时钟是 36 MHz，定时器却跑在 72 MHz？从 STM32F103 的时钟树出发，一步步算出预分频值和重装值，再用方波检查中断周期。"
---

## 从 TIM2 的时钟来源开始

给按键扫描写一个 1 ms 的节拍，最容易出错的地方是第一个数字。打开 STM32CubeMX，先在 **Clock Configuration** 里找到 APB1 的定时器时钟，再去配 TIM2。

下面用 STM32F103 的一组示例配置推算。选择 TIM2 内部时钟、向上计数，保留 SysTick 作为 HAL 的系统时基。

| 时钟节点 | 示例配置 | 频率 |
| --- | --- | --- |
| HCLK | 系统时钟 72 MHz，AHB 不分频 | 72 MHz |
| PCLK1 | APB1 二分频 | 36 MHz |
| TIM2 输入时钟 | APB1 分频系数大于 1，定时器时钟为 PCLK1 的两倍 | 72 MHz |

在这款芯片上，APB1 不分频时，TIM2 时钟等于 PCLK1。换到其他系列时，先查对应参考手册的时钟树。

## 先凑出 1 μs，再数 1000 次

预分频寄存器 PSC 决定计数器多久走一步，自动重装寄存器 ARR 决定走多少步溢出。对这里的连续向上计数模式，正常溢出的周期可以写成

```text
T = (PSC + 1) × (ARR + 1) / f_TIM2
  = (71 + 1) × (999 + 1) / 72,000,000
  = 0.001 s
```

把 **Prescaler** 填成 `71`，计数频率就成了 1 MHz。把 **Counter Period** 填成 `999`，计数器从 0 数到 999，下一拍回到 0，刚好过去 1000 μs。

## 让中断真正跑起来

在 NVIC 里启用 **TIM2 global interrupt**，生成工程后确认 `TIM2_IRQHandler` 会调用 `HAL_TIM_IRQHandler(&htim2)`。再把一个空闲 GPIO 配成输出，设置用户标签 `PROBE`。

在 `main.c` 的 `MX_TIM2_Init()` 之后、主循环之前加入下面两行。先清除初始化可能留下的更新标志，避免一启动就进回调。

```c
__HAL_TIM_CLEAR_FLAG(&htim2, TIM_FLAG_UPDATE);
if (HAL_TIM_Base_Start_IT(&htim2) != HAL_OK) Error_Handler();
```

把回调放在函数外的用户代码区。工程已有这个回调时，将 TIM2 分支合进去即可。

```c
void HAL_TIM_PeriodElapsedCallback(TIM_HandleTypeDef *htim)
{
    if (htim->Instance == TIM2) {
        HAL_GPIO_TogglePin(PROBE_GPIO_Port, PROBE_Pin);
    }
}
```

## 为什么会看到 500 Hz

每次中断只翻转一次电平。从低到高再回到低，需要两次中断。下面是理论波形对应的读数。

| 测量位置 | 预期结果 |
| --- | --- |
| 相邻的上升沿和下降沿 | 相隔约 1 ms |
| 相邻的两个上升沿 | 相隔约 2 ms |
| 完整方波的频率 | 约 500 Hz |

若相邻翻转间隔稳定地差一倍，先对照时钟树。若偶尔有一段明显变长，检查有没有长时间关中断，或在回调里做耗时的串口打印。这里测到的边沿还包含软件响应延迟。

## 延伸阅读

- [ST 参考手册 RM0008，第 7 章时钟树与第 15 章通用定时器](https://www.st.com/resource/en/reference_manual/rm0008-stm32f101-stm32f102-stm32f103-stm32f105-and-stm32f107-advanced-armbased-32bit-mcus-stmicroelectronics.pdf)
- [ST 的 STM32F1 HAL 定时器驱动源码](https://github.com/STMicroelectronics/stm32f1xx-hal-driver/blob/master/Src/stm32f1xx_hal_tim.c)
