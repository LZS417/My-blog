import { createServer } from 'node:http'
import { join, extname } from 'node:path'
import { readFileSync } from 'node:fs'
import { createStore } from './storage.mjs'
import { createMedia } from './media.mjs'
import { createProfile } from './profile.mjs'
import { createAccounts } from './accounts.mjs'

const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
const types = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml',
}
async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) fail(413, '文件过大。')
  const parts = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > limit) fail(413, '文件过大。')
    parts.push(chunk)
  }
  return Buffer.concat(parts)
}

export function createStudio(root, blogUrl, refresh = () => {}) {
  const accounts = createAccounts(root)
  const homeProfile = createProfile(root, createMedia(root))
  function status(session) {
    return {
      home: blogUrl, siteName: homeProfile.read().name, setup: accounts.setup(),
      user: session ? { username: session.account.username, owner: session.account.owner } : null,
      scope: session?.scope, expires: session?.expires,
    }
  }
  function authorized(req, image = false) {
    const session = accounts.session(req)
    if (!session) fail(401, '请先登录写作后台。')
    if (!image && session.scope !== req.headers['x-studio-scope']) fail(401, '账号已切换，请刷新页面。')
    return session.account
  }

  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'")
    const send = (type, body) => { res.setHeader('Content-Type', type); res.end(body) }
    const json = value => send('application/json; charset=utf-8', JSON.stringify(value))

    try {
      const host = '127.0.0.1:' + req.socket.localPort
      if (req.headers.host !== host || req.socket.remoteAddress !== '127.0.0.1') fail(403, '请从本机博客进入后台。')
      const path = req.url.split('?')[0]
      if (req.method === 'GET') {
        if (path.startsWith('/images/')) {
          const media = createMedia(accounts.blog(authorized(req, true)).root)
          const { bytes, type } = media.read(decodeURIComponent(path))
          return send(type, bytes)
        }
        if (path === '/welcome.webp') return send('image/webp', readFileSync(join(root, 'docs/public/images/lake.webp')))
        if (path === '/signal.svg') return send(types['.svg'], readFileSync(join(root, 'docs/public/signal.svg')))
        const file = path === '/' ? 'index.html' : path.slice(1)
        if (file !== 'index.html' && !/^assets\/[\w.-]+$/.test(file)) fail(404, '页面不存在。')
        return send(types[extname(file)] || 'application/octet-stream', readFileSync(join(root, '.studio/client', file)))
      }
      if (req.method !== 'POST' || req.headers.origin !== 'http://' + host ||
        req.headers['x-studio'] !== 'mountain-notes') fail(403, '仅允许本机写作后台操作。')
      const entry = ['/api/session', '/api/login', '/api/register'].includes(path)
      if (!entry) authorized(req)
      if (path === '/api/upload') {
        if (req.headers['content-type'] !== 'application/octet-stream') fail(400, '请上传图片文件。')
        const bytes = await readBody(req, 8 * 1024 * 1024)
        return json({ url: createMedia(accounts.blog(authorized(req)).root).upload(bytes) })
      }
      if (req.headers['content-type'] !== 'application/json') fail(400, '请求格式错误。')
      const raw = await readBody(req, entry ? 4096 : 3 * 1024 * 1024)
      let input
      try { input = JSON.parse(raw.toString('utf8')) } catch { fail(400, '数据格式不正确。') }
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, '请求格式错误。')
      if (path === '/api/session') return json(status(accounts.session(req)))
      if (path === '/api/login' || path === '/api/register') {
        const account = await accounts.authenticate(input, path === '/api/register')
        return json(status(accounts.issue(req, res, account)))
      }
      // Only the server-side session selects the blog, including for existing article IDs.
      const account = authorized(req)
      if (path === '/api/logout') {
        accounts.logout(req, res)
        return json(status(null))
      }
      const blog = accounts.blog(account)
      const media = createMedia(blog.root)
      const profile = createProfile(blog.root, media)
      const store = createStore(blog.root, post => media.publish(post.body, post.cover || ''))
      switch (path) {
        case '/api/load':
          return json({ blogUrl: blogUrl + blog.base, profile: profile.read(), posts: store.list().map(({ body, ...post }) => post) })
        case '/api/open':
          return json(store.get(input.id))
        case '/api/profile':
          return json(profile.save(input))
        case '/api/save': {
          if (!['published', 'draft'].includes(input.mode) || !input.post) fail(400, '缺少保存方式或文章内容。')
          const post = store.save(input.post, input.mode)
          json(post)
          if (account.owner && input.mode === 'published') refresh()
          return
        }
        case '/api/remove':
          json(store.remove(input))
          if (account.owner) refresh()
          return
        case '/api/restore':
          json(store.restore(input))
          if (account.owner) refresh()
          return
        default: fail(404, '请求不存在。')
      }
    } catch (error) {
      if (res.writableEnded) return
      res.statusCode = error.status || (error.code === 'ENOENT' ? 404 : 500)
      if (res.statusCode === 500) console.error(error)
      json({ error: error.status ? error.message : res.statusCode === 404 ? '找不到指定的文件。' : '本次操作未完成，请检查启动窗口中的提示。' })
    }
  })
}
