import { createApp } from 'vue'
import Reader from './Reader.vue'

async function openBlog() {
  const response = await fetch(location.pathname + '?data=1')
  if (!response.ok) throw new Error('无法读取博客')
  const data = await response.json()
  document.title = [data.current?.title, data.profile.name].filter(Boolean).join(' · ')
  createApp(Reader, { data }).mount('#app')
}

openBlog().catch(() => {
  document.getElementById('app').textContent = '博客暂时无法打开，请刷新重试。'
})
