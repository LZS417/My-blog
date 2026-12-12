---
cover: /images/c-ring-buffer.webp
title: "用 C 语言写一个环形缓冲区，为什么要空一格？"
date: '2026-11-17'
category: 学习笔记
tags: [C 语言, 数据结构]
description: "用四个字节的数组模拟收发队列，跟着读写下标走一圈，看看空和满如何区分。附上可独立运行的 C 语言示例，检验回绕和写满时的行为。"
---

## 下标相遇时，队列里还有数据吗

想象串口一次送来三个字节，解析程序每轮只处理一个。可以先把它们存进数组，再按收到的顺序取出。为了让读走的空间能再次利用，读写下标走到数组末端后都回到 0。

约定 `head` 指向下一次写入的位置，`tail` 指向下一次读取的位置。初始化时两者都为 0。如果允许向四格数组连续写入四个字节，`head` 又会回到 0。仅看这两个下标，就分不出队列是空还是满。

## 留出一格，换来简单的判断

在写入之前先算好下一个位置。如果它与 `tail` 重合，就拒绝这次写入。这样 `head == tail` 只表示空，四格数组可以容纳三个字节。

| 操作 | head | tail | 下一次读取的顺序 |
| --- | --- | --- | --- |
| 初始化 | 0 | 0 | 空 |
| 写入 A、B、C | 3 | 0 | A B C |
| 尝试写入 D，返回失败 | 3 | 0 | A B C |
| 读出 A | 3 | 1 | B C |
| 写入 D，下标回到 0 | 0 | 1 | B C D |
| 依次读出 B、C、D | 0 | 0 | 空 |

空出来的那一格会随着下标移动。最后一次写入 D 就用到了数组下标 3。

## 在电脑上验证

把代码存为 `ring.c`。这个示例让所有操作顺序执行，队列满时保留旧数据，由调用者决定怎样处理新字节。

```c
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

enum { CAP = 4 };

typedef struct {
    uint8_t data[CAP];
    unsigned head, tail;
} Ring;

static unsigned advance(unsigned i) {
    return (i + 1u) % CAP;
}

static bool push(Ring *q, uint8_t value) {
    unsigned next = advance(q->head);
    if (next == q->tail) return false;
    q->data[q->head] = value;
    q->head = next;
    return true;
}

static bool pop(Ring *q, uint8_t *out) {
    if (q->head == q->tail) return false;
    *out = q->data[q->tail];
    q->tail = advance(q->tail);
    return true;
}

int main(void) {
    Ring q = {0};
    uint8_t value;
    assert(!pop(&q, &value));
    assert(push(&q, 'A'));
    assert(push(&q, 'B'));
    assert(push(&q, 'C'));
    assert(!push(&q, 'D'));
    assert(pop(&q, &value) && value == 'A');
    assert(push(&q, 'D'));
    assert(q.head == 0);
    assert(pop(&q, &value) && value == 'B');
    assert(pop(&q, &value) && value == 'C');
    assert(pop(&q, &value) && value == 'D');
    assert(!pop(&q, &value));
    puts("OK");
    return 0;
}
```

在有 GCC 的环境里用 `gcc -std=c11 -Wall -Wextra ring.c -o ring` 编译。保留断言，运行程序，预期终端输出 `OK`。测试操作写在断言中，定义 `NDEBUG` 会跳过这些操作。

## 放进串口中断之前

先确定队列至少要装多少数据。以 115200 波特、8N1 为例，每字节占 10 位，连续接收的上限约为每秒 11520 字节。如果主循环可能有 5 ms 来不及处理，就可能积压约 58 字节。64 格数组只能装 63 字节，还要考虑暂停前已有的数据。

实际把写入放进中断、读取放进主循环时，需要按芯片、编译器与运行环境另外安排同步。可以先使用平台提供的临界区保护短小的队列操作，并记录溢出次数。只给下标加 `volatile` 无法解决所有并发访问问题。

## 延伸阅读

[Linux 内核文档中的环形缓冲区](https://www.kernel.org/doc/html/v6.1/core-api/circular-buffers.html) 说明了读写下标的约定，也讨论了生产者和消费者并发执行时的内存顺序。
