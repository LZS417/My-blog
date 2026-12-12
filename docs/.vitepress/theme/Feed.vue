<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useData, withBase } from 'vitepress'
import { LayoutGrid, List, CalendarDays, Newspaper } from 'lucide-vue-next'
import { useBlog, tagLink } from './blog'

const { posts, active } = useBlog()
const { frontmatter } = useData()
const home = computed(() => frontmatter.value.layout === 'home')
const visible = computed(() => posts.value.filter(p => !active.value || p.category === active.value))
const grid = ref(false)
onMounted(() => { try { grid.value = localStorage.getItem('feed-view') === 'grid' } catch {} })
function view(asGrid: boolean) {
  grid.value = asGrid
  try { localStorage.setItem('feed-view', asGrid ? 'grid' : 'list') } catch {}
}
</script>

<template>
  <section id="articles" aria-labelledby="feed-title">
    <div class="feed-heading">
      <component :is="home ? 'h2' : 'h1'" id="feed-title">
        <component :is="active?.icon || Newspaper" :size="24" />
        {{ home ? '最新文章' : active?.label }}
      </component>
      <div class="view-toggle" role="group" aria-label="文章布局">
        <button type="button" aria-label="列表视图" title="列表视图" :aria-pressed="!grid" @click="view(false)"><List :size="19" /></button>
        <button type="button" aria-label="网格视图" title="网格视图" :aria-pressed="grid" @click="view(true)"><LayoutGrid :size="17" /></button>
      </div>
    </div>
    <p v-if="active" class="lead">{{ active.lead }}</p>
    <div class="post-list" :class="{ grid }">
      <article v-for="(post, i) in visible" :key="post.url" class="panel post-card">
        <a :href="withBase(post.url)" class="post-cover" tabindex="-1" aria-hidden="true">
          <img :src="withBase(post.cover)" alt="" width="800" height="533" :loading="i < 2 ? 'eager' : 'lazy'" />
        </a>
        <div class="post-details">
          <div class="post-info">
            <a class="topic" :class="post.category.color" :href="withBase(post.category.url)">
              <component :is="post.category.icon" :size="14"/>{{ post.category.label }}
            </a>
            <time :datetime="post.date"><CalendarDays :size="14" /> {{ post.date }}</time>
          </div>
          <h3><a :href="withBase(post.url)">{{ post.title }}</a></h3>
          <p>{{ post.description }}</p>
          <div class="post-tags">
            <a v-for="tag in post.tags" :key="tag" :href="withBase(tagLink(tag))"><span>#</span> {{ tag }}</a>
          </div>
        </div>
      </article>
    </div>
    <p class="empty" v-if="!visible.length">这个分类暂时没有文章。</p>
  </section>
</template>
