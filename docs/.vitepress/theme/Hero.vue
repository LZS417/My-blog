<script setup lang="ts">
import { withBase } from 'vitepress'
import { ArrowDown, UserRound } from 'lucide-vue-next'
import { profile } from '../profile'
</script>

<template>
  <section class="hero">
    <img class="scenery" :src="withBase(profile.banner)" fetchpriority="high" alt="" />
    <div class="wrap hero-copy">
      <h1>你好，我是 <span>{{ profile.author }}<svg viewBox="0 0 142 15" aria-hidden="true">
        <path d="M3 12Q61 -2 138 6Q85 5 3 12Z" fill="#ffdb6d" stroke="#ffdb6d" stroke-width="3" stroke-linejoin="round" />
      </svg></span></h1>
      <p>{{ profile.intro }}</p>
      <div class="hero-links">
        <a href="#articles" class="hero-primary">浏览文章 <ArrowDown :size="17" /></a>
        <a :href="withBase('/about.html')" class="hero-secondary"><UserRound :size="17" /> 关于我</a>
      </div>
    </div>
  </section>
</template>
