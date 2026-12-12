<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { comments } from '../comments'

const { enabled, ...config } = comments
const configured = enabled && Object.values(config).every(value => value.trim())
const { page, isDark } = useData()
const origin = 'https://giscus.app'
const host = ref<HTMLDivElement>()
const state = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const theme = () => isDark.value ? 'dark' : 'light'
const frame = () => host.value?.querySelector('iframe')?.contentWindow
let timeout: number | undefined

function syncTheme() {
  frame()?.postMessage({ giscus: { setConfig: { theme: theme() } } }, origin)
}

function reset() {
  window.clearTimeout(timeout)
  window.removeEventListener('message', onMessage)
  host.value?.replaceChildren()
  state.value = 'idle'
}

function fail() {
  reset()
  state.value = 'error'
}

function onMessage(event: MessageEvent) {
  if (event.origin !== origin || !event.source || event.source !== frame()) return
  const data = event.data?.giscus
  // 新文章在第一条评论提交后才会创建 Discussion。
  if (data?.error && !String(data.error).includes('Discussion not found')) {
    fail()
  } else if (data?.resizeHeight && state.value === 'loading') {
    window.clearTimeout(timeout)
    state.value = 'ready'
    syncTheme()
  }
}

function load() {
  if (!configured || !host.value || state.value === 'loading') return
  state.value = 'loading'
  const script = document.createElement('script')
  Object.assign(script.dataset, config, {
    mapping: 'pathname', strict: '1', lang: 'zh-CN', theme: theme(),
  })
  script.src = origin + '/client.js'
  script.crossOrigin = 'anonymous'
  script.async = true
  script.onerror = () => { if (script.isConnected) fail() }
  window.addEventListener('message', onMessage)
  timeout = window.setTimeout(fail, 20000)
  host.value.append(script)
}

watch(isDark, syncTheme)
watch(() => page.value.relativePath, reset)
onBeforeUnmount(reset)
</script>

<template>
  <section v-if="configured" aria-label="文章评论" class="comments">
    <div v-if="state !== 'ready'" role="status">
      <button type="button" :disabled="state === 'loading'" @click="load">
        {{ state === 'error' ? '重新加载' : state === 'loading' ? '正在加载评论…' : '加载评论' }}
      </button>
      <span>{{ state === 'error' ? '评论暂时无法加载，请稍后重试。' : '评论由 Giscus 提供，使用 GitHub 账号参与讨论。' }}</span>
    </div>
    <div ref="host"></div>
  </section>
</template>

<style scoped>
.comments { margin-top: 28px; padding-top: 24px; border-top: 1px solid var(--rule); }
[role="status"] { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; font-size: 14px; color: var(--copy); }
button { padding: 7px 14px; background: var(--tint); border-radius: 9px; color: var(--brand); font-weight: 600; }
button:disabled { cursor: wait; opacity: .75; }
</style>
