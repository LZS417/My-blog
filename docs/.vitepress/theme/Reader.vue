<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { ArrowLeft, ArrowRight, CalendarDays, Download, ListTree, Github } from 'lucide-vue-next'
import { profile } from '../profile'
import Comments from './Comments.vue'
import { useBlog, tagLink } from './blog'
const { posts, current } = useBlog()
const { page, frontmatter } = useData()
const index = computed(() => posts.value.findIndex(p => p.url === current.value?.url))
const previous = computed(() => posts.value[index.value + 1])
const next = computed(() => posts.value[index.value - 1])
const downloads = [
  { label: '调试记录模板', file: 'debug-notes.md' },
  { label: 'PCB 投板前检查清单', file: 'pcb-checklist.md' },
]
</script>
<template>
  <article class="panel reader">
    <div v-if="current" class="post-info">
      <a class="topic" :class="current.category.color" :href="withBase(current.category.url)">
        <component :is="current.category.icon" :size="15" />{{ current.category.label }}
      </a>
      <time :datetime="current.date"><CalendarDays :size="15" />{{ current.date }}</time>
    </div>
    <div v-if="frontmatter.layout === 'about'" class="about-bio">
      <img :src="withBase(profile.avatar)" alt="" width="80" height="80" />
      <div><strong>{{ profile.author }}</strong><p>{{ profile.bio }}</p></div>
    </div>
    <h1 id="start">{{ frontmatter.title }}</h1>
    <div v-if="current" class="post-tags">
      <a v-for="tag in current.tags" :key="tag" :href="withBase(tagLink(tag))"># {{ tag }}</a>
    </div>
    <details v-if="current && page.headers.length" class="phone-toc">
      <summary>文章目录</summary>
      <a v-for="h in page.headers" :key="h.slug" :href="h.link">{{ h.title }}</a>
    </details>
    <div class="vp-doc"><Content /></div>
    <div v-if="frontmatter.layout === 'resources'" class="downloads">
      <a v-for="d in downloads" :key="d.file" :href="withBase('/files/' + d.file)" :download="d.file" target="_blank">
        <Download :size="18" />{{ d.label }} <small>Markdown</small>
      </a>
    </div>
    <a v-if="frontmatter.layout === 'about' && profile.github" class="github-link" :href="profile.github" target="_blank" rel="noopener noreferrer"><Github :size="16" /> GitHub</a>
    <div class="neighbors" v-if="current">
      <a v-if="previous" :href="withBase(previous.url)"><small><ArrowLeft :size="14" /> 上一篇</small>{{ previous.title }}</a>
      <a v-if="next" :href="withBase(next.url)"><small>下一篇 <ArrowRight :size="14" /></small>{{ next.title }}</a>
    </div>
    <Comments v-if="current" />
  </article>
  <aside v-if="current" class="reading-aside">
    <div class="panel side-group toc">
      <h2><ListTree :size="19" />文章目录</h2>
      <a v-for="h in page.headers" :href="h.link" :key="h.slug">{{ h.title }}</a>
      <a href="#start"><ArrowLeft :size="14" /> 回到标题</a>
    </div>
  </aside>
</template>
