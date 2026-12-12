import { computed } from 'vue'
import { useData } from 'vitepress'
import { data as livePosts } from './entries.data'
import { BookOpen, Cpu, Layers3, PenLine } from 'lucide-vue-next'

export const sections = [
  { label: '学习笔记', url: '/notes.html', icon: BookOpen, color: 'blue', lead: '从 C 语言到单片机，把原理拆成可以验证的小问题。' },
  { label: '硬件设计', url: '/hardware.html', icon: Cpu, color: 'green', lead: '从原理图到电路板，记录计算、布局和测量的过程。' },
  { label: '项目实战', url: '/projects.html', icon: Layers3, color: 'orange', lead: '从一张接线图开始，让代码驱动手边的硬件。' },
  { label: '技术随笔', url: '/essays.html', icon: PenLine, color: 'purple', lead: '工具、方法和调试过程中值得记下的小事。' },
]

export const navigation = [
  { label: '首页', url: '/' }, ...sections,
  { label: '归档', url: '/archive.html' }, { label: '关于', url: '/about.html' },
]

type Entry = {
  url: string, title: string, date: string,
  frontmatter: { category: string, tags?: string[], description: string, cover?: string }
}

export const tagId = (tag: string) => 'tag-' + tag.replace(/\s+/g, '-')
export const tagLink = (tag: string) => '/tags.html#' + encodeURIComponent(tagId(tag))

export function useBlog() {
  const { theme, page, frontmatter } = useData()
  const active = computed(() => sections.find(item => item.label ===
    (frontmatter.value.category || frontmatter.value.title)))
  const path = computed(() => page.value.relativePath === 'index.md' ? '/' :
    '/' + page.value.relativePath.replace(/\.md$/, '.html'))
  // Teek 从 Markdown 生成日期排序与标签索引。链接在渲染时由 withBase 加部署前缀。
  const posts = computed(() => ((import.meta.env.DEV ? livePosts : theme.value.posts.sortPostsByDate) as Entry[])
    .filter(entry => entry.url.startsWith('/posts/'))
    .map(({ url, title, date, frontmatter: fm }) => ({
      url, title, date, tags: fm.tags || [], description: fm.description,
      cover: fm.cover || '/images/lake.webp',
      category: sections.find(section => section.label === fm.category) || sections[3],
    })))
  const tags = computed(() => [...new Set(posts.value.flatMap(p => p.tags))])
  const current = computed(() => posts.value.find(p => p.url === path.value))
  return { posts, tags, active, current, path }
}

export type Post = ReturnType<typeof useBlog>['posts']['value'][number]
