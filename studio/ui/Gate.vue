<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { request, setScope } from './api'
import App from './App.vue'
import Auth from './Auth.vue'

const state = ref(null)
const error = ref('')
const changes = typeof BroadcastChannel === 'function' ? new BroadcastChannel('studio-account') : null
let timeout, generation = 0

function apply(session) {
  const changed = state.value && state.value.scope !== session.scope
  if (changed) history.replaceState(null, '', location.pathname)
  setScope(session.scope)
  state.value = session
  clearTimeout(timeout)
  if (session.user) {
    timeout = setTimeout(sync, Math.max(1000, session.expires - Date.now()))
  } else {
    document.title = (session.setup ? '创建站主账号' : '登录写作后台') + ' · ' + session.siteName
  }
}
async function sync() {
  const pending = ++generation
  try {
    const session = await request('session')
    if (pending !== generation) return
    error.value = ''
    apply(session)
  } catch (err) {
    if (pending !== generation) return
    if (!state.value || state.value.expires <= Date.now()) {
      state.value = null
      setScope()
      error.value = err.message
    }
  }
}
function changed(session) {
  generation++
  apply(session)
  changes?.postMessage('changed')
}
function visible() {
  if (!document.hidden) sync()
}
onMounted(() => {
  sync()
  changes?.addEventListener('message', sync)
  window.addEventListener('studio-expired', sync)
  window.addEventListener('pageshow', visible)
  document.addEventListener('visibilitychange', visible)
})
onUnmounted(() => {
  clearTimeout(timeout)
  changes?.close()
  window.removeEventListener('studio-expired', sync)
  window.removeEventListener('pageshow', visible)
  document.removeEventListener('visibilitychange', visible)
})
</script>

<template>
  <div v-if="!state" class="empty" role="status">
    <template v-if="error">
      <p>{{ error }}</p>
      <button class="btn" @click="sync">重新连接</button>
    </template>
    <template v-else>正在打开写作后台…</template>
  </div>
  <App v-else-if="state.user" :key="state.scope" :user="state.user" @logout="changed" />
  <Auth v-else :key="String(state.setup)" :home="state.home" :site-name="state.siteName"
    :setup="state.setup" @authenticated="changed" />
</template>
