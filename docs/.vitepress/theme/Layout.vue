<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { ArrowUp } from 'lucide-vue-next'
import Header from './Header.vue'
import Hero from './Hero.vue'
import Sidebar from './Sidebar.vue'
import Feed from './Feed.vue'
import Directory from './Directory.vue'
import Reader from './Reader.vue'
import { profile } from '../profile'
import { useBlog } from './blog'

const { frontmatter, page } = useData()
const { current } = useBlog()
const layout = computed(() => frontmatter.value.layout)
const showUp = ref(false)
function checkScroll() { showUp.value = window.scrollY > 580 }
onMounted(() => {
  checkScroll()
  window.addEventListener('scroll', checkScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', checkScroll))
</script>
<template>
  <div class="blog" id="top">
    <Header/>
    <main id="content">
      <section v-if="page.isNotFound" class="wrap panel missing">
        <h1>404 · 没有找到这一页</h1>
        <a :href="withBase('/')">返回首页</a>
      </section>
      <template v-else>
        <Hero v-if="layout === 'home'"/>
        <div class="wrap columns" :class="{ reading: current }">
          <Feed v-if="['home', 'feed'].includes(layout)" />
          <Directory v-else-if="['tags', 'archive', 'categories'].includes(layout)" />
          <Reader v-else />
          <Sidebar v-if="!current"/>
        </div>
      </template>
    </main>
    <footer class="bottom">
      <div class="wrap">
        <span>© {{ new Date().getFullYear() }} {{ profile.name }} · {{ profile.author }}</span>
        <div><a :href="withBase('/resources.html')">资源下载</a><a :href="withBase('/archive.html')">学习时间轴</a><a :href="withBase('/about.html')">关于我</a></div>
      </div>
    </footer>
    <a v-if="showUp" href="#top" class="back-up" aria-label="返回顶部" title="返回顶部"><ArrowUp :size="19" /></a>
  </div>
</template>
