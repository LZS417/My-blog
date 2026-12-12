<script setup lang="ts">
import { withBase } from 'vitepress'
import { FolderOpen, Tags, Download, ArrowUpRight, Github, ChevronRight } from 'lucide-vue-next'
import { profile } from '../profile'
import { sections, tagLink, useBlog } from './blog'
const { posts, tags, active } = useBlog()
</script>

<template>
  <aside class="side">
    <section class="panel profile">
      <a :href="withBase('/about.html')" aria-label="关于我" class="avatar-link">
        <img :src="withBase(profile.avatar)" alt="" width="86" height="86" />
      </a>
      <h2>{{ profile.author }}</h2>
      <p>{{ profile.bio }}</p>
      <div class="stats">
        <a :href="withBase('/archive.html')"><b>{{ posts.length }}</b>文章</a>
        <a :href="withBase('/categories.html')"><b>{{ sections.length }}</b>分类</a>
        <a :href="withBase('/tags.html')"><b>{{ tags.length }}</b>标签</a>
      </div>
      <a v-if="profile.github" class="github-link" :href="profile.github" target="_blank" rel="noopener noreferrer"><Github :size="17" /> GitHub <ArrowUpRight :size="16" /></a>
    </section>
    <section class="panel side-group">
      <h2><FolderOpen :size="20" /> 文章分类</h2>
      <a v-for="section in sections" :key="section.url" :href="withBase(section.url)"
        class="side-section" :class="{selected: active === section}">
        <component :is="section.icon" :size="17" :class="section.color" />
        {{ section.label }}
        <span>{{ posts.filter(p => p.category === section).length }}</span>
        <ChevronRight :size="14" />
      </a>
    </section>
    <section class="panel side-group">
      <h2><Tags :size="20" /> 标签</h2>
      <div class="cloud">
        <a v-for="tag in tags" :key="tag" :href="withBase(tagLink(tag))">{{ tag }}</a>
      </div>
    </section>
    <a class="panel file-link" :href="withBase('/resources.html')">
      <Download :size="19" />资源下载<ChevronRight :size="17" />
    </a>
  </aside>
</template>
