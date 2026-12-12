import { join, extname } from 'node:path'
import { readdirSync, readFileSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { createAccounts } from './accounts.mjs'
import { createMedia } from './media.mjs'
import { createProfile } from './profile.mjs'
import { unpack } from './storage.mjs'
import { check, directory, regular, readText } from './files.mjs'

const pages = /^\/(?:(about|archive|notes|hardware|essays|projects|tags|categories)\.html)?$/
const assets = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const scoped = (url, base) => url?.startsWith('/images/') ? base + url : url
const md = new MarkdownIt({ html: false })
const renderImage = md.renderer.rules.image
md.renderer.rules.image = (tokens, i, options, env, self) => {
  const image = tokens[i]
  image.attrSet('src', scoped(image.attrGet('src'), env.base))
  return renderImage(tokens, i, options, env, self)
}

// Never use the dashboard's merged article list here. A saved revision can be private.
function readerData({ root, base }, username, article) {
  const { name, author, bio, intro, avatar, banner, github } = createProfile(root, createMedia(root)).read()
  const profile = { name, author, bio, intro, github, avatar: scoped(avatar, base), banner: scoped(banner, base) }
  const folder = directory(root, 'docs/posts')
  const posts = []
  let current = null
  for (const file of readdirSync(folder)) {
    if (!file.endsWith('.md')) continue
    const id = file.slice(0, -3)
    const { meta, body } = unpack(readText(join(folder, file)))
    const { title, date, description, category, tags, cover } = meta
    const post = { id, title, date, description, category, tags, cover: scoped(cover, base) }
    posts.push({ ...post, text: body })
    if (id === article) current = { ...post, html: md.render(body, { base }) }
  }
  check(!article || current, '文章不存在。', 404)
  posts.sort((a, b) => b.date.localeCompare(a.date))
  return { username, base, profile, posts, current }
}

export function publicBlogs(root) {
  const accounts = createAccounts(root)
  return (req, res, next) => {
    if (!req.url.startsWith('/u/')) return next()
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    function send(type, body) {
      res.setHeader('Content-Type', type)
      res.end(body)
    }
    try {
      check(req.method === 'GET' || req.method === 'HEAD', '不支持此请求。', 405)
      const url = new URL(req.url, 'http://127.0.0.1')
      const match = /^\/u\/([^/]+)(\/.*)?$/.exec(url.pathname)
      check(match, '没有此博客。', 404)
      const user = accounts.lookup(decodeURIComponent(match[1]))
      check(user && !user.owner, '没有此博客。', 404)
      const blog = accounts.blog(user)
      if (!match[2]) {
        res.writeHead(302, { Location: blog.base + '/' })
        return res.end()
      }
      const path = decodeURIComponent(match[2])
      if (path.startsWith('/images/')) {
        const { bytes, type } = createMedia(blog.root).read(path, true)
        return send(type, bytes)
      }
      if (/^\/assets\/[\w.-]+\.(?:js|css|woff2)$/.test(path)) {
        const file = join(directory(root, '.studio/reader/assets'), path.slice(8))
        check(regular(file), '资源不存在。', 404)
        return send(assets[extname(path)], readFileSync(file))
      }
      const article = /^\/posts\/([\p{L}\p{N}_-][\p{L}\p{N}_. -]{0,119})\.html$/u.exec(path)?.[1]
      check(pages.test(path) || (article && regular(join(directory(blog.root, 'docs/posts'), article + '.md'))),
        '页面不存在。', 404)
      if (url.searchParams.get('data') === '1') {
        return send('application/json; charset=utf-8', JSON.stringify(readerData(blog, user.username, article)))
      }
      const html = readText(join(directory(root, '.studio/reader'), 'index.html'))
      check(html, '请重新启动博客。', 503)
      return send('text/html; charset=utf-8', html.replaceAll('./assets/', blog.base + '/assets/'))
    } catch (error) {
      res.statusCode = error.status || (error instanceof URIError ? 400 : 500)
      if (res.statusCode === 500) console.error(error)
      send('text/plain; charset=utf-8', res.statusCode === 500 ? '暂时无法打开博客。' : '找不到此博客或页面。')
    }
  }
}
