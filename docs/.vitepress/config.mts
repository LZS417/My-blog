import { defineConfig } from 'vitepress'
import { defineTeekConfig } from 'vitepress-theme-teek/config'
import { profile } from './profile'
import { localStudio } from '../../studio/plugin.mjs'

const base = process.env.VITEPRESS_BASE || '/'

export default defineConfig({
  extends: defineTeekConfig({
    articleAnalyze: { dateFormat: 'yyyy-MM-dd' },
    vitePlugins: { sidebar: false, permalink: false, docAnalysis: false, mdH1: false },
  }),
  lang: 'zh-CN',
  title: profile.name,
  description: profile.intro,
  base,
  vite: {
    plugins: [localStudio],
    server: {
      host: '127.0.0.1',
      cors: false,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.studio/**'] },
    },
  },
  srcExclude: ['public/**'],
  scrollOffset: { selector: '.topbar', padding: 20 },
  ignoreDeadLinks: false,
  appearance: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: base + 'signal.svg' }],
    ['meta', { name: 'theme-color', content: '#2777de' }],
  ],
  markdown: { headers: { level: [2, 3] }, lineNumbers: false },
  themeConfig: {
    search: {
      provider: 'local',
      options: {
        disableQueryPersistence: true,
        translations: {
          button: { buttonText: '搜索文章', buttonAriaLabel: '搜索文章' },
          modal: {
            displayDetails: '显示摘要', resetButtonTitle: '清空搜索', backButtonTitle: '关闭',
            noResultsText: '没有找到相关文章',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
          }
        },
        // 页面标题由布局组件输出，搜索索引也收录标题、摘要与标签。
        _render(src, env, md) {
          const body = md.render(src, env)
          const fm = env.frontmatter
          if (!fm?.title || fm.search === false) return ''
          const header = '# ' + fm.title + ' {#start}\n\n' +
            [fm.category, ...(fm.tags ?? []), fm.description].filter(Boolean).join(' ')
          // 一篇文章只显示一次，正文的小节标题也参与匹配。
          return md.render(header) + body.replace(/<(\/?)h[1-6]\b/g, '<$1div')
        },
        miniSearch: {
          options: {
            tokenize: (text: string) => {
              // 建立中文双字索引，同时保留 STM32、GPIO 等英文术语。
              const terms = text.toLowerCase().match(/[a-z0-9_]+|[\u3400-\u9fff]+/g) || []
              return terms.flatMap(term => {
                if (term.length < 2 || term.charCodeAt(0) < 128) return [term]
                return Array.from({ length: term.length - 1 }, (_, i) => term.slice(i, i + 2))
              })
            }
          },
          searchOptions: { combineWith: 'AND', fuzzy: false, prefix: true }
        },
      },
    },
  },
})
