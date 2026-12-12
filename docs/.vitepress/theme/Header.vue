<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import { VPNavBarSearch } from 'vitepress/theme'
import { Moon, Sun, Menu, X } from 'lucide-vue-next'
import { profile } from '../profile'
import { navigation, useBlog } from './blog'

const { isDark } = useData()
const StudioEntry = import.meta.env.DEV ? defineAsyncComponent(() => import('./StudioEntry.vue')) : null
const { active, path } = useBlog()
const route = useRoute()
const open = ref(false)
const menuButton = ref<HTMLButtonElement>()
watch(() => route.path, () => open.value = false)
function closeMenu(event: KeyboardEvent) {
  if (open.value && event.key === 'Escape') {
    open.value = false
    menuButton.value?.focus()
  }
}
onMounted(() => window.addEventListener('keydown', closeMenu))
onUnmounted(() => window.removeEventListener('keydown', closeMenu))
</script>

<template>
  <a class="skip" href="#content">跳到正文</a>
  <header class="topbar">
    <div class="wrap topbar-inner">
      <a class="brand" :href="withBase('/')" @click="open = false">
        <img :src="withBase('/signal.svg')" alt="" width="42" height="35" />
        <span>{{ profile.name }}</span>
      </a>
      <nav id="main-nav" aria-label="主导航" :class="{ expanded: open }">
        <a v-for="n in navigation" :key="n.url" :href="withBase(n.url)"
          :aria-current="(active?.url || path) === n.url ? 'page' : undefined"
          @click="open = false">{{ n.label }}</a>
        <a class="mobile-extra" :href="withBase('/resources.html')" @click="open = false">资源下载</a>
      </nav>
      <div class="tools">
        <VPNavBarSearch @click="open = false" />
        <StudioEntry v-if="StudioEntry" @click="open = false" />
        <button type="button" class="icon-button appearance" @click="isDark = !isDark"
          :title="isDark ? '切换到浅色模式' : '切换到深色模式'" aria-label="切换深浅色模式">
          <Moon class="light-icon" :size="21" /><Sun class="dark-icon" :size="21" />
        </button>
        <button ref="menuButton" type="button" class="icon-button menu-button" aria-label="主菜单"
          aria-controls="main-nav" :aria-expanded="open" @click="open = !open">
          <X v-if="open" /><Menu v-else />
        </button>
      </div>
    </div>
    <button v-if="open" class="curtain" aria-label="关闭菜单" @click="open = false"></button>
  </header>
</template>

