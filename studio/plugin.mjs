import { dirname, join } from 'node:path'
import { readdirSync, existsSync } from 'node:fs'
import MiniSearch from 'minisearch'
import { readText } from './files.mjs'
import { unpack } from './storage.mjs'
import { createStudio } from './server.mjs'
import { publicBlogs } from './public.mjs'
import { createAccounts } from './accounts.mjs'

// In VitePress 1.6 the development search index misses additions and deletions.
// Supply the same MiniSearch data format from published files only, on demand.
export function liveIndex(root, options) {
  const search = new MiniSearch({ fields: ['title', 'titles', 'text'], storeFields: ['title', 'titles'], ...options })
  const pages = readdirSync(join(root, 'posts')).filter(n => n.endsWith('.md')).map(n => 'posts/' + n)
  for (const file of ['about.md', 'resources.md', ...pages]) {
    const { meta, body } = unpack(readText(join(root, file)) || '')
    if (!meta.title || meta.search === false) continue
    const text = [meta.category, ...(meta.tags || []), meta.description, body].join(' ')
    search.add({ id: '/' + file.slice(0,-3) + '.html#start', title: meta.title, titles: [], text })
  }
  return JSON.stringify(search)
}

let site
// Independent origins keep blog pages and their optional scripts outside the editing API.
export const localStudio = {
  name: 'local-writing-studio',
  apply: 'serve',
  enforce: 'pre',
  load(id) {
    if (site && id === '/@localSearchIndexroot') {
      return 'export default ' + JSON.stringify(liveIndex(site.root, site.vitepress.site.themeConfig.search.options.miniSearch.options))
    }
  },
  configureServer(server) {
    site = server.config
    let studio
    let target = ''
    let message = '写作后台正在启动，请稍后刷新。'
    const root = dirname(server.config.root)
    const accounts = createAccounts(root)
    server.middlewares.use(publicBlogs(root))
    server.middlewares.use((req, res, next) => {
      // The reading site gets only a link to the signed-in user's public home.
      if (req.url === '/admin/status') {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
        const local = req.socket.remoteAddress === '127.0.0.1' && req.headers.host === '127.0.0.1:' + req.socket.localPort
        const port = studio?.address()?.port
        const session = local && port && accounts.session(req, port)
        return res.end(JSON.stringify({ home: session ? accounts.blog(session.account).base + '/' : null }))
      }
      // A deleted post may still be open in a reader tab when Vite requests its module.
      const old = /^\/posts\/([\w-]+)\.md(?:\?|$)/.exec(req.url)
      if (old && !existsSync(join(server.config.root, 'posts', old[1] + '.md'))) {
        res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' })
        res.end('if(location.pathname === ' + JSON.stringify('/posts/' + old[1] + '.html') + ')location.replace("/"); export default {};')
        return
      }
      if (!/^\/admin\/?(?:\?|$)/.test(req.url)) return next()
      res.setHeader('Cache-Control', 'no-store')
      if (target) {
        res.writeHead(302, { Location: target })
        res.end()
      } else {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end(message)
      }
    })
    server.httpServer.once('listening', () => {
      const site = server.httpServer.address()
      const blogUrl = 'http://127.0.0.1:' + site.port
      let timer
      studio = createStudio(root, blogUrl, () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          server.moduleGraph.invalidateAll()
          server.ws.send({ type: 'full-reload' })
        }, 300)
      })
      studio.on('error', error => {
        message = '写作后台端口被占用，请关闭重复的博客窗口后再试。'
        console.error(message, error.message)
      })
      studio.listen(site.port + 1000, '127.0.0.1', () => {
        target = 'http://127.0.0.1:' + studio.address().port + '/'
        console.log('  写作后台  ' + target)
      })
      server.httpServer.once('close', () => { clearTimeout(timer); studio.close() })
    })
  },
}
