---
cover: /images/oled-clock.webp
title: "用 ESP32 和 OLED 做一台桌面时钟"
date: '2026-11-28'
category: 项目实战
tags: [ESP32, OLED]
description: "用四根线接好一块小屏幕，让 ESP32 联网校时，显示北京时间。把屏幕初始化、连接网络和等待校时分开处理，遇到黑屏或时间不准时更容易定位原因。"
---

## 先让屏幕显示一行字

这次的目标是一台插上 USB 供电后能自动校时的桌面钟。使用经典 ESP32 开发板和一块 128 × 64 的 SSD1306 屏幕。选用支持 3.3 V 供电、I²C 上拉到 3.3 V 的四针模块。

断电后按丝印接线。不同屏幕的 VCC 和 GND 位置可能恰好相反。

| OLED 引脚 | 开发板引脚 | 用途 |
| --- | --- | --- |
| GND | GND | 共地 |
| VCC | 3V3 | 供电 |
| SDA | GPIO21 | 数据 |
| SCL | GPIO22 | 时钟 |

在 Arduino IDE 安装 Espressif 的 ESP32 开发板支持包，再通过库管理器安装 **Adafruit SSD1306**、**Adafruit GFX Library** 及其依赖。示例使用地址 `0x3C`，如果扫描到的是 `0x3D`，相应修改 `OLED_ADDR`。

## 把凭据留在本地

在草图旁边新建 `secrets.h`，填入自家 Wi-Fi 的名称和密码。如果用 Git 管理这个小项目，先在项目的 `.gitignore` 里加入 `secrets.h`，再填写真实内容。

```cpp
#pragma once
constexpr char WIFI_NAME[] = "your-network";
constexpr char WIFI_PASS[] = "your-password";
```

## 用状态提示代替黑屏等待

下面这份草图先显示 `Wi-Fi...`，连上网络后显示 `Sync...`。获取时间后以 24 小时制显示时分秒。程序每次从系统时钟取值，屏幕刷新间隔偶尔延长也不会累积成走时误差。

```cpp
#include <WiFi.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <time.h>
#include "secrets.h"

constexpr uint8_t OLED_ADDR = 0x3C;
Adafruit_SSD1306 oled(128, 64, &Wire, -1);
bool syncStarted = false;

void drawLine(const char *text) {
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(2);
  oled.setCursor(16, 24);
  oled.print(text);
  oled.display();
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  Wire.beginTransmission(OLED_ADDR);
  if (Wire.endTransmission() != 0 ||
      !oled.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR, true, false)) {
    Serial.println("Check OLED address and wiring");
    while (true) delay(1000);
  }
  drawLine("Wi-Fi...");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASS);
}

void loop() {
  if (!syncStarted && WiFi.status() == WL_CONNECTED) {
    configTime(8 * 3600, 0, "pool.ntp.org", "time.cloudflare.com");
    syncStarted = true;
    drawLine("Sync...");
  }

  struct tm now;
  if (syncStarted && getLocalTime(&now, 100)) {
    char clockText[9];
    strftime(clockText, sizeof(clockText), "%H:%M:%S", &now);
    drawLine(clockText);
  }
  delay(250);
}
```

`configTime` 的前两个参数分别指定与 UTC 的时差和夏令时偏移，单位都是秒。这里设为东八区、无夏令时。屏幕上的 `08:05:03` 占八个字符，数组还需要一格存字符串结束符。

## 根据屏幕上的最后一行排查

| 当前状态 | 下一步 |
| --- | --- |
| 完全黑屏 | 打开 115200 波特率串口监视器，检查 I²C 地址、接线和屏幕控制器型号 |
| 停留在 Wi-Fi... | 核对网络名称、密码以及 2.4 GHz 网络是否可用 |
| 停留在 Sync... | 检查网络能否解析并访问配置的时间服务器 |
| 整整差八小时 | 核对时区参数，检查是否又在显示代码里重复加了八小时 |

首次校时成功后，可以暂时断开网络，观察秒数能否继续变化。这份设计没有配带后备电池的实时时钟，完全断电后再上电需要重新联网校时。

## 延伸阅读

- [Espressif 的 Arduino-ESP32 I²C 文档](https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/i2c.html)
- [Espressif 的 SimpleTime 联网校时示例](https://github.com/espressif/arduino-esp32/blob/master/libraries/ESP32/examples/Time/SimpleTime/SimpleTime.ino)
- [Adafruit 的 SSD1306 屏幕示例](https://github.com/adafruit/Adafruit_SSD1306/blob/master/examples/ssd1306_128x64_i2c/ssd1306_128x64_i2c.ino)
