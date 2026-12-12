<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BookOpen, CalendarDays,
  CalendarRange, ChevronRight, Cpu, FolderOpen, Github, Layers3, LayoutGrid, List,
  ListTree, Menu, Moon, Newspaper, PenLine, Search, Sun, Tags, UserRound, X,
} from 'lucide-vue-next'
import StudioEntry from '../../docs/.vitepress/theme/StudioEntry.vue'
import '../../docs/.vitepress/theme/style.css'
import './reader.css'

const props = defineProps({ data: { type: Object, required: true } })
const { base, username, profile, current } = props.data
const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'home'
const sections = [
  { label: '学习笔记', page: 'notes', icon: BookOpen, color: 'blue' },
  { label: '硬件设计', page: 'hardware', icon: Cpu, color: 'green' },
  { label: '项目实战', page: 'projects', icon: Layers3, color: 'orange' },
  { label: '技术随笔', page: 'essays', icon: PenLine, color: 'purple' },
]
const navigation = [
  { label: '首页', page: 'home' }, ...sections,
  { label: '归档', page: 'archive' }, { label: '关于', page: 'about' },
]
const directories = {
  archive: { title: '文章归档', icon: CalendarRange },
  categories: { title: '文章分类', icon: FolderOpen },
  tags: { title: '文章标签', icon: Tags },
}
const pageLink = name => base + '/' + (name === 'home' ? '' : name + '.html')
const tagId = tag => 'tag-' + tag
const tagLink = tag => pageLink('tags') + '#' + encodeURIComponent(tagId(tag))
const posts = props.data.posts.map(post => ({
  ...post,
  href: base + '/posts/' + encodeURIComponent(post.id) + '.html',
  section: sections.find(s => s.label === post.category) || sections[3],
}))
const tags = [...new Set(posts.flatMap(post => post.tags))]
const active = sections.find(s => current ? s.label === current.category : s.page === page)
const visible = active ? posts.filter(p => p.section === active) : posts
const index = current ? posts.findIndex(p => p.id === current.id) : -1
const previous = index >= 0 ? posts[index + 1] : null
const next = posts[index - 1]
const groups = computed(() => {
  if (page === 'categories') return sections.map(s => ({
    label: s.label, link: pageLink(s.page), id: s.page, items: posts.filter(p => p.section === s),
  }))
  if (page === 'tags') return tags.map(tag => ({
    label: '# ' + tag, id: tagId(tag), items: posts.filter(p => p.tags.includes(tag)),
  }))
  const years = [...new Set(posts.map(p => p.date.slice(0, 4)))]
  return years.map(year => ({
    label: year, id: 'year-' + year, items: posts.filter(p => p.date.startsWith(year)),
  }))
})

function preference(name, fallback) {
  const key = 'blog:' + username + ':' + name
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
const grid = ref(preference('view', 'list') === 'grid')
const dark = ref(preference('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') === 'dark')
document.documentElement.classList.toggle('dark', dark.value)
function view(asGrid) {
  grid.value = asGrid
  try { localStorage.setItem('blog:' + username + ':view', asGrid ? 'grid' : 'list') } catch {}
}
function toggleTheme() {
  dark.value = document.documentElement.classList.toggle('dark')
  try { localStorage.setItem('blog:' + username + ':theme', dark.value ? 'dark' : 'light') } catch {}
}

const menu = ref(false)
const menuButton = ref()
const searchDialog = ref()
const searchField = ref()
const query = ref('')
const results = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/)
  return posts.filter(post => {
    const text = [post.title, post.description, post.category, ...post.tags, post.text].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
})
function search() {
  menu.value = false
  searchDialog.value.showModal()
  searchField.value.focus()
}
function openFirst(event) {
  if (!event.isComposing && results.value.length) location.assign(results.value[0].href)
}
function shortcut(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    search()
  } else if (menu.value && event.key === 'Escape') {
    menu.value = false
    menuButton.value.focus()
  }
}
const article = ref()
const headings = ref([])
const showUp = ref(false)
function checkScroll() { showUp.value = window.scrollY > 580 }
onMounted(async () => {
  window.addEventListener('keydown', shortcut)
  window.addEventListener('scroll', checkScroll, { passive: true })
  checkScroll()
  if (article.value) {
    headings.value = Array.from(article.value.querySelectorAll('h2'), (heading, i) => {
      heading.id ||= 'heading-' + i
      return { title: heading.textContent, href: '#' + encodeURIComponent(heading.id) }
    })
  }
  if (location.hash) {
    await nextTick()
    try { document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView() } catch {}
  }
})
onUnmounted(() => {
  window.removeEventListener('keydown', shortcut)
  window.removeEventListener('scroll', checkScroll)
})
</script>

<template>
  <div id="top" class="blog">
    <a class="skip" href="#content">跳到正文</a>
    <header class="topbar">
      <div class="wrap topbar-inner">
        <a class="brand" :href="pageLink('home')">
          <img :src="'/signal.svg'" alt="" width="42" height="35" />
          <span>{{ profile.name }}</span>
        </a>
        <nav id="main-nav" aria-label="主导航" :class="{ expanded: menu }">
          <a v-for="n in navigation" :key="n.page" :href="pageLink(n.page)"
            :aria-current="(active?.page || page) === n.page ? 'page' : undefined">{{ n.label }}</a>
          <a class="mobile-extra" :href="pageLink('tags')">标签</a>
        </nav>
        <div class="tools">
          <button class="DocSearch-Button" aria-label="搜索文章" @click="search">
            <Search class="DocSearch-Search-Icon" :size="19" />
            <span class="DocSearch-Button-Placeholder">搜索文章</span><kbd>Ctrl K</kbd>
          </button>
          <StudioEntry @click="menu = false" />
          <button class="icon-button" :aria-label="dark ? '切换到浅色模式' : '切换到深色模式'" @click="toggleTheme">
            <Sun v-if="dark" :size="21" /><Moon v-else :size="21" />
          </button>
          <button ref="menuButton" class="icon-button menu-button" aria-label="主菜单"
            aria-controls="main-nav" :aria-expanded="menu" @click="menu = !menu">
            <X v-if="menu" /><Menu v-else />
          </button>
        </div>
      </div>
      <button v-if="menu" class="curtain" aria-label="关闭菜单" @click="menu = false"></button>
    </header>

    <dialog ref="searchDialog" aria-label="搜索文章" class="panel search-dialog" @close="query = ''">
      <div class="search-box">
        <Search :size="20" />
        <input ref="searchField" v-model="query" type="search" aria-label="搜索文章" placeholder="搜索本博客的标题、标签或正文"
          @keydown.enter="openFirst" />
        <button aria-label="关闭搜索" class="icon-button" @click="searchDialog.close()"><X :size="20" /></button>
      </div>
      <div class="search-results">
        <p class="empty" v-if="!results.length">{{ posts.length ? '没有找到匹配的文章，试试其他关键词。' : '这里还没有发布文章。' }}</p>
        <a v-for="post in results" :key="post.id" class="index-entry" :href="post.href">
          <time :datetime="post.date">{{ post.date }}</time><span>{{ post.title }}</span>
        </a>
      </div>
    </dialog>

    <main id="content">
      <section v-if="!current && page === 'home'" class="hero">
        <img class="scenery" :src="profile.banner" fetchpriority="high" alt="" />
        <div class="wrap hero-copy">
          <h1>你好，我是 <span>{{ profile.author }}<svg viewBox="0 0 142 15" aria-hidden="true">
            <path d="M3 12Q61 -2 138 6Q85 5 3 12Z" fill="#ffdb6d" stroke="#ffdb6d" stroke-width="3" stroke-linejoin="round" />
          </svg></span></h1>
          <p>{{ profile.intro }}</p>
          <div class="hero-links">
            <a href="#articles" class="hero-primary">浏览文章 <ArrowDown :size="17" /></a>
            <a :href="pageLink('about')" class="hero-secondary"><UserRound :size="17" /> 关于我</a>
          </div>
        </div>
      </section>
      <div class="wrap columns" :class="{ reading: current }">
        <article v-if="current" class="panel reader">
          <div class="post-info">
            <a v-if="active" class="topic" :class="active.color" :href="pageLink(active.page)">
              <component :is="active.icon" :size="15" />{{ active.label }}
            </a>
            <time :datetime="current.date"><CalendarDays :size="15" />{{ current.date }}</time>
          </div>
          <h1 id="start">{{ current.title }}</h1>
          <div class="post-tags">
            <a v-for="tag in current.tags" :key="tag" :href="tagLink(tag)"># {{ tag }}</a>
          </div>
          <details v-if="headings.length" class="phone-toc">
            <summary>文章目录</summary>
            <a v-for="h in headings" :key="h.href" :href="h.href">{{ h.title }}</a>
          </details>
          <div ref="article" class="vp-doc" v-html="current.html"></div>
          <div v-if="previous || next" class="neighbors">
            <a v-if="previous" :href="previous.href"><small><ArrowLeft :size="14" /> 上一篇</small>{{ previous.title }}</a>
            <a v-if="next" :href="next.href"><small>下一篇 <ArrowRight :size="14" /></small>{{ next.title }}</a>
          </div>
        </article>

        <article v-else-if="page === 'about'" class="panel reader">
          <div class="about-bio">
            <img :src="profile.avatar" alt="" width="80" height="80" />
            <div><strong>{{ profile.author }}</strong><p>{{ profile.bio }}</p></div>
          </div>
          <h1>关于我</h1>
          <div class="vp-doc"><p>{{ profile.intro }}</p><a :href="pageLink('archive')">浏览我的文章</a></div>
        </article>

        <section v-else-if="directories[page]" class="panel directory">
          <h1><component :is="directories[page].icon" />{{ directories[page].title }}</h1>
          <div v-if="page === 'tags' && tags.length" class="cloud">
            <a v-for="tag in tags" :key="tag" :href="tagLink(tag)">{{ tag }}</a>
          </div>
          <p class="lead" v-if="!groups.length">{{ page === 'tags' ? '还没有添加标签。' : '还没有发布文章。' }}</p>
          <p class="lead" v-else-if="page === 'archive'">学习时间轴 · 共 {{ posts.length }} 篇文章</p>
          <section v-for="g in groups" :id="g.id" :key="g.id" class="group">
            <h2>
              <a v-if="g.link" :href="g.link">{{ g.label }} <ArrowUpRight :size="16" /></a>
              <template v-else>{{ g.label }}</template>
            </h2>
            <p v-if="!g.items.length" class="lead">这个分类暂时没有文章。</p>
            <a v-for="post in g.items" :key="post.id" :href="post.href" class="index-entry">
              <time :datetime="post.date">{{ page === 'archive' ? post.date.slice(5) : post.date }}</time>
              <span>{{ post.title }}</span>
            </a>
          </section>
        </section>

        <section v-else id="articles" aria-labelledby="feed-title">
          <div class="feed-heading">
            <component :is="active ? 'h1' : 'h2'" id="feed-title">
              <component :is="active?.icon || Newspaper" :size="24" />{{ active?.label || '最新文章' }}
            </component>
            <div v-if="visible.length" class="view-toggle" role="group" aria-label="文章布局">
              <button aria-label="列表视图" :aria-pressed="!grid" @click="view(false)"><List :size="19" /></button>
              <button aria-label="网格视图" :aria-pressed="grid" @click="view(true)"><LayoutGrid :size="17" /></button>
            </div>
          </div>
          <div v-if="!visible.length" class="panel empty no-posts">
            <BookOpen :size="30" />
            <p>{{ active ? '这个分类暂时没有文章。' : '这里还没有发布文章，欢迎以后再来看看。' }}</p>
            <a v-if="active" :href="pageLink('home')">返回首页</a>
            <a v-else :href="pageLink('about')">了解博主</a>
          </div>
          <div v-else class="post-list" :class="{ grid }">
            <article v-for="(post, i) in visible" :key="post.id" class="panel post-card">
              <a :href="post.href" class="post-cover" tabindex="-1" aria-hidden="true">
                <img :src="post.cover || profile.banner" alt="" width="800" height="533" :loading="i < 2 ? 'eager' : 'lazy'" />
              </a>
              <div class="post-details">
                <div class="post-info">
                  <a class="topic" :class="post.section.color" :href="pageLink(post.section.page)">
                    <component :is="post.section.icon" :size="14" />{{ post.section.label }}
                  </a>
                  <time :datetime="post.date"><CalendarDays :size="14" />{{ post.date }}</time>
                </div>
                <h3><a :href="post.href">{{ post.title }}</a></h3>
                <p>{{ post.description }}</p>
                <div v-if="post.tags.length" class="post-tags">
                  <a v-for="tag in post.tags" :key="tag" :href="tagLink(tag)"><span>#</span> {{ tag }}</a>
                </div>
              </div>
            </article>
          </div>
        </section>

        <aside v-if="current" class="reading-aside">
          <div class="panel side-group toc">
            <h2><ListTree :size="19" />文章目录</h2>
            <a v-for="h in headings" :key="h.href" :href="h.href">{{ h.title }}</a>
            <a href="#start"><ArrowLeft :size="14" /> 回到标题</a>
          </div>
        </aside>
        <aside v-else class="side">
          <section class="panel profile">
            <a :href="pageLink('about')" aria-label="关于我" class="avatar-link">
              <img :src="profile.avatar" alt="" width="86" height="86" />
            </a>
            <h2>{{ profile.author }}</h2>
            <p>{{ profile.bio }}</p>
            <div class="stats">
              <a :href="pageLink('archive')"><b>{{ posts.length }}</b>文章</a>
              <a :href="pageLink('categories')"><b>{{ sections.length }}</b>分类</a>
              <a :href="pageLink('tags')"><b>{{ tags.length }}</b>标签</a>
            </div>
            <a v-if="profile.github" class="github-link" :href="profile.github" target="_blank" rel="noopener noreferrer">
              <Github :size="17" /> GitHub <ArrowUpRight :size="16" />
            </a>
          </section>
          <section class="panel side-group">
            <h2><FolderOpen :size="20" /> 文章分类</h2>
            <a v-for="s in sections" :key="s.page" :href="pageLink(s.page)" class="side-section" :class="{ selected: active === s }">
              <component :is="s.icon" :size="17" :class="s.color" />
              {{ s.label }}<span>{{ posts.filter(p => p.section === s).length }}</span><ChevronRight :size="14" />
            </a>
          </section>
          <section v-if="tags.length" class="panel side-group">
            <h2><Tags :size="20" /> 标签</h2>
            <div class="cloud">
              <a v-for="tag in tags" :key="tag" :href="tagLink(tag)">{{ tag }}</a>
            </div>
          </section>
        </aside>
      </div>
    </main>
    <footer class="bottom">
      <div class="wrap">
        <span>© {{ new Date().getFullYear() }} {{ profile.name }} · {{ profile.author }}</span>
        <div><a :href="pageLink('archive')">学习时间轴</a><a :href="pageLink('about')">关于我</a></div>
      </div>
    </footer>
    <a v-if="showUp" href="#top" class="back-up" aria-label="返回顶部"><ArrowUp :size="19" /></a>
  </div>
</template>
