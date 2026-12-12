<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { BookOpen, ExternalLink, PenSquare, FileText, FilePenLine, Trash2, UserRound, CheckCircle2, CircleAlert, X, ChevronRight, LogOut } from 'lucide-vue-next'
import { request, freshPost } from './api'
import PostList from './PostList.vue'
import Write from './Write.vue'
import Profile from './Profile.vue'

defineProps({ user: { type: Object, required: true } })
const emit = defineEmits(['logout'])
const view = ref('posts')
const profile = ref(null)
const blog = ref('')
const posts = ref([])
const article = ref(null)
const dirty = ref(false)
const busy = ref(false)
const notice = ref(null)
const loading = ref(true)
let lastRoute = '', timer, navigation = 0
const groups = computed(() => ({
  posts: posts.value.filter(p => p.status !== 'trash'),
  drafts: posts.value.filter(p => p.status !== 'trash' && p.hasDraft),
  trash: posts.value.filter(p => p.status === 'trash')
}))
const menu = [
  { key:'posts', label:'文章管理', icon:FileText },
  { key:'drafts', label:'草稿箱', icon:FilePenLine },
  { key:'trash', label:'回收站', icon:Trash2 },
  { key:'profile', label:'个人资料', icon:UserRound },
]
const title = computed(() => menu.find(m => m.key === view.value)?.label || '写文章')

function tell(message, error = false, link = '') {
  clearTimeout(timer)
  notice.value = { message, error, link }
  timer = setTimeout(() => notice.value = null, error ? 8500 : 5000)
}
async function route() {
  const hash = location.hash
  if (busy.value || (dirty.value && !window.confirm('有尚未保存的内容，确定要放弃并离开吗？'))) {
    history.replaceState(null, '', location.pathname + lastRoute)
    return
  }
  const ticket = ++navigation
  try {
    if (!profile.value || !hash.startsWith('#write')) {
      const data = await request('load')
      if (ticket !== navigation) return
      profile.value = data.profile
      blog.value = data.blogUrl
      posts.value = data.posts
    }
    if (hash === '#write' || hash.startsWith('#write/')) {
      const id = decodeURIComponent(hash.slice(7))
      const next = id ? await request('open', { id }) : freshPost()
      if (ticket !== navigation) return
      if (next.status === 'trash') throw new Error('请先从回收站恢复文章。')
      article.value = next
      view.value = 'write'
    } else {
      view.value = menu.find(m => '#' + m.key === hash)?.key || 'posts'
    }
    dirty.value = false
    lastRoute = hash
    document.title = title.value + ' · ' + profile.value.name
    window.scrollTo(0, 0)
  } catch (error) {
    if (ticket !== navigation) return
    tell(error.message, true)
    history.replaceState(null, '', location.pathname + lastRoute)
  } finally {
    if (ticket === navigation) loading.value = false
  }
}
function saved(post, mode) {
  dirty.value = false
  busy.value = false
  if (mode === 'published') {
    tell('已发布到本地博客', false, blog.value + '/posts/' + encodeURIComponent(post.id) + '.html')
    location.hash = 'posts'
  } else {
    lastRoute = '#write/' + encodeURIComponent(post.id)
    history.replaceState(null, '', lastRoute)
    tell(post.status === 'published' ? '草稿已保存，已发布的版本保持不变。' : '草稿已保存在本机。')
  }
}
function beforeLeave(e) {
  if (!dirty.value) return
  e.preventDefault()
  e.returnValue = true
}
async function logout() {
  if (busy.value || (dirty.value && !window.confirm('还有未保存的内容，确定放弃并退出登录吗？'))) return
  busy.value = true
  try {
    emit('logout', await request('logout'))
  } catch (err) { tell(err.message, true) }
  finally { busy.value = false }
}
async function changeStatus(post, action) {
  if (busy.value) return
  busy.value = true
  try {
    const result = await request(action, { id: post.id, version: post.version })
    posts.value = posts.value.map(p => p.id === post.id ? result : p)
    tell(action === 'remove' ? '已移入回收站，可随时恢复。' : result.status === 'draft' ? '已恢复到草稿箱。' : '已恢复到本地博客。')
  } catch (err) { tell(err.message, true) }
  finally { busy.value = false }
}
onMounted(() => {
  route()
  window.addEventListener('hashchange', route)
  window.addEventListener('beforeunload', beforeLeave)
})
onUnmounted(() => {
  window.removeEventListener('hashchange', route)
  window.removeEventListener('beforeunload', beforeLeave)
  clearTimeout(timer)
})
</script>
<template>
  <div class="toast" v-if="notice" :class="{error: notice.error}" role="status">
    <CircleAlert v-if="notice.error" :size="20" /><CheckCircle2 v-else :size="20" />
    {{ notice.message }}
    <a v-if="notice.link" :href="notice.link" target="_blank" rel="noopener">查看文章 ↗</a>
    <button aria-label="关闭通知" @click="notice=null"><X :size="16" /></button>
  </div>
  <div class="empty" v-if="loading">正在读取本地文章…</div>
  <div class="empty" v-else-if="!profile">
    <p>未能打开本地博客，请检查启动窗口。</p><button class="btn" @click="route">重新连接</button>
    <button class="btn" @click="logout">退出登录</button>
  </div>
  <Write v-else-if="view === 'write'" :key="article.id" :article="article"
    @dirty="dirty = $event" @busy="busy = $event" @saved="saved" @error="tell($event, true)" />
  <template v-else>
    <header class="mast"><div class="wide">
      <a class="wordmark" href="#posts"><img :src="'/signal.svg'" height="34" width="40" alt="" /><span>{{ profile.name }}</span></a>
      <span class="divider"></span><span class="mast-title">写作后台</span>
      <span class="local"><i></i><span :title="user.username">{{ user.owner ? '站主 · ' : '' }}{{ user.username }}</span></span>
      <a class="btn light" :href="blog" target="_blank" rel="noopener"><BookOpen :size="16" />查看博客<ExternalLink :size="14" /></a>
      <button class="btn logout" :title="'退出登录 · ' + user.username" aria-label="退出登录" :disabled="busy" @click="logout">
        <LogOut :size="16" />退出
      </button>
    </div></header>
    <main class="wide dashboard">
      <aside class="rail">
        <div class="identity">
          <img class="landscape" :src="profile.banner" alt="" />
          <a href="#profile" class="identity-card">
            <img class="face" :src="profile.avatar" alt="" />
            <strong>{{ profile.author }}</strong><ChevronRight :size="16" />
          </a>
        </div>
        <nav>
          <a v-for="item in menu" :key="item.key" :href="'#'+item.key" :aria-current="view === item.key ? 'page' : undefined">
            <component :is="item.icon" :size="18" />{{ item.label }}
            <small v-if="item.key in groups">{{ groups[item.key].length }}</small>
          </a>
        </nav>
      </aside>
      <section class="workspace">
        <div class="page-head">
          <h1>{{ title }}</h1>
          <a v-if="view === 'posts' || view === 'drafts'" class="btn primary" href="#write"><PenSquare :size="17" />写文章</a>
        </div>
        <Profile v-if="view === 'profile'" :initial="profile" @dirty="dirty=$event" @busy="busy=$event"
          @error="tell($event,true)" @saved="profile=$event; dirty=false; tell('个人资料已更新。')" />
        <PostList v-else :key="view" :entries="groups[view]" :view="view" :blog="blog" :busy="busy"
          @change="changeStatus" />
      </section>
    </main>
  </template>
</template>
