<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { House, PenSquare, UserRound } from 'lucide-vue-next'

const home = ref<string | null>(null)
const label = computed(() => home.value ? '写作后台' : '登录 / 注册')
const otherBlog = computed(() => {
  if (!home.value) return false
  return home.value === '/' ? location.pathname.startsWith('/u/') : !location.pathname.startsWith(home.value)
})
async function update() {
  if (document.hidden) return
  try {
    const response = await fetch('/admin/status', { cache: 'no-store' })
    home.value = response.ok ? (await response.json()).home : null
  } catch { home.value = null }
}
onMounted(() => {
  update()
  window.addEventListener('focus', update)
  document.addEventListener('visibilitychange', update)
})
onUnmounted(() => {
  window.removeEventListener('focus', update)
  document.removeEventListener('visibilitychange', update)
})
</script>
<template>
  <div class="studio-links">
    <a v-if="otherBlog && home" class="studio-entry own-blog" :href="home" target="_blank" rel="noopener"
      aria-label="我的博客" title="我的博客"><House :size="17" /><span>我的博客</span></a>
    <a class="studio-entry" href="/admin/" target="_blank" rel="noopener" :aria-label="label" :title="label">
      <PenSquare v-if="home" :size="17" /><UserRound v-else :size="17" /><span>{{ label }}</span>
    </a>
  </div>
</template>

<style scoped>
.studio-links { display:flex; gap:5px; align-items:center }
.tools .studio-entry { display:flex; align-items:center; justify-content:center; gap:6px; border-radius:9px; white-space:nowrap; font-size:14px; font-weight:580; background:var(--tint); color:var(--brand); height:37px; padding:0 12px }
.tools .own-blog { background:transparent; padding:0 6px }
.tools .studio-entry:hover { color:white; background:#196eda }
@media (max-width:1310px) {
  .tools .own-blog { width:34px; padding:0 }
  .own-blog span { display:none }
}
@media (min-width:1021px) and (max-width:1210px), (max-width:540px) {
  .tools .studio-entry { width:34px; height:34px; padding:0 }
  .studio-links { gap:0 }
  .studio-entry span { display:none }
}
</style>
