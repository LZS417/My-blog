<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { CalendarRange, Tags, FolderOpen, ArrowUpRight } from 'lucide-vue-next'
import { sections, tagId, tagLink, useBlog } from './blog'
const { posts, tags } = useBlog()
const { frontmatter } = useData()
const layout = computed(() => frontmatter.value.layout)
const years = computed(() => [...new Set(posts.value.map(post => post.date.slice(0, 4)))])
const groups = computed(() => {
  if (layout.value === 'categories') return sections.map(s => ({
    label: s.label, link: s.url, id: s.color, items: posts.value.filter(p => p.category === s)
  }))
  if (layout.value === 'tags') return tags.value.map(t => ({
    label: '# ' + t, link: '', id: tagId(t), items: posts.value.filter(p => p.tags.includes(t))
  }))
  return years.value.map(year => ({
    label: year, link: '', id: 'year-' + year, items: posts.value.filter(p => p.date.startsWith(year))
  }))
})
</script>
<template>
  <section class="panel directory">
    <h1>
      <Tags v-if="layout === 'tags'"/><FolderOpen v-else-if="layout === 'categories'" /><CalendarRange v-else />
      {{ frontmatter.title }}
    </h1>
    <div v-if="layout === 'tags'" class="cloud">
      <a v-for="tag in tags" :key="tag" :href="withBase(tagLink(tag))">{{ tag }}</a>
    </div>
    <p class="lead" v-if="layout === 'archive'">学习时间轴 · 共 {{ posts.length }} 篇文章</p>
    <section v-for="g in groups" :id="g.id" :key="g.id" class="group">
      <h2>
        <a v-if="g.link" :href="withBase(g.link)">{{ g.label }} <ArrowUpRight :size="16" /></a>
        <template v-else>{{ g.label }}</template>
      </h2>
      <a v-for="post in g.items" :key="post.url" :href="withBase(post.url)" class="index-entry">
        <time :datetime="post.date">{{ layout === 'archive' ? post.date.slice(5) : post.date }}</time>
        <span>{{ post.title }}</span>
      </a>
    </section>
  </section>
</template>
