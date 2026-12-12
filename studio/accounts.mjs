import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { copyFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { check, directory, readText, regular } from './files.mjs'

const hash = value => createHash('sha256').update(value).digest('hex')
const deriveKey = promisify(scrypt)
const lifetime = 12 * 60 * 60
const scheme = 'scrypt-32768-8-3'
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const usernamePattern = /^[\p{Script=Han}a-z0-9_-]{2,24}$/u

function canonical(value) {
  check(typeof value === 'string', '请填写用户名。')
  const name = value.trim().normalize('NFKC').toLowerCase()
  check(usernamePattern.test(name), '用户名应为 2 至 24 位，可使用中文、英文、数字、下划线和短横线。')
  return name
}

function writeNew(file, data) {
  try {
    writeFileSync(file, JSON.stringify(data) + '\n', { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if (error.code === 'EEXIST') check(false, '账号已创建，请刷新后登录。', 409)
    throw error
  }
}

function initializeBlog(root, id, username) {
  const blog = directory(root, '.studio/blogs/' + id, true)
  const images = directory(blog, 'docs/public/images', true)
  directory(blog, 'docs/posts', true)
  for (const name of ['cat.webp', 'lake.webp']) {
    const source = join(directory(root, 'docs/public/images'), name)
    check(regular(source), '找不到博客的初始图片。', 500)
    copyFileSync(source, join(images, name))
  }
  let author = ''
  for (const char of username) {
    if (author.length + char.length > 20) break
    author += char
  }
  writeNew(join(directory(blog, 'docs/.vitepress', true), 'profile.json'), {
    name: author + '的博客', author, bio: '', intro: '记录我的学习与生活。',
    avatar: '/images/cat.webp', banner: '/images/lake.webp', github: '',
  })
}

export function createAccounts(root) {
  const authFile = (name, create = false) => join(directory(root, '.studio/auth', create), name + '.json')
  const sessionDir = () => directory(root, '.studio/auth/sessions', true)
  const ownerRecord = () => JSON.parse(readText(authFile('owner')))
  const setup = () => !ownerRecord()
  const failures = new Map()
  let hashing = 0

  function lookup(name) {
    const username = canonical(name)
    const owner = ownerRecord()
    if (owner?.username === username) return { ...owner, owner: true }
    const user = JSON.parse(readText(authFile(hash(username))))
    return user && { ...user, owner: false }
  }

  function blog(account) {
    return {
      root: account.owner ? root : directory(root, '.studio/blogs/' + account.id),
      base: account.owner ? '' : '/u/' + encodeURIComponent(account.username),
    }
  }

  async function authenticate({ username: name, password, setup: first }, register) {
    const username = canonical(name)
    check(typeof password === 'string' && [...password].length >= 8 && [...password].length <= 128,
      '密码长度应为 8 至 128 个字符。')
    const existing = lookup(username)
    if (register) {
      check((first === true) === setup(), '站主状态已改变，请刷新页面。', 409)
      check(!existing, '此用户名已被使用，请换一个或直接登录。', 409)
    }
    const now = Date.now()
    for (const [key, item] of failures) if (item.until <= now) failures.delete(key)
    const attempts = failures.get(username) || { count: 0, until: now + 60000 }
    check(attempts.count < 8 && hashing < 3, '尝试次数过多，请稍后再试。', 429)
    const salt = existing?.salt ?? randomBytes(16).toString('hex')
    let key
    hashing++
    try {
      key = await deriveKey(password, Buffer.from(salt, 'hex'), 64, options)
    } finally {
      hashing--
    }
    if (!register) {
      if (existing?.scheme !== scheme || !timingSafeEqual(key, Buffer.from(existing.digest, 'hex'))) {
        attempts.count++
        failures.set(username, attempts)
        check(false, '用户名或密码不正确。', 401)
      }
      failures.delete(username)
      return existing
    }

    // Recheck after the asynchronous key derivation. Setup cannot become a regular signup.
    const owner = first === true
    check(owner === setup() && !lookup(username), '该账号或站主已创建，请刷新后重试。', 409)
    const record = { username, id: randomUUID(), scheme, salt, digest: key.toString('hex') }
    if (!owner) initializeBlog(root, record.id, username)
    writeNew(authFile(owner ? 'owner' : hash(username), true), record)
    return { ...record, owner }
  }

  function sessionFile(req, port = req.socket.localPort) {
    const name = 'studio_' + port + '='
    const cookie = req.headers.cookie?.split(/;\s*/).find(item => item.startsWith(name))
    const token = cookie?.slice(name.length)
    return token && /^[a-f0-9]{64}$/.test(token) ? join(sessionDir(), hash(token) + '.json') : null
  }
  function cookie(req, res, token) {
    res.setHeader('Set-Cookie', 'studio_' + req.socket.localPort + '=' + token +
      '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + (token ? lifetime : 0))
  }
  function session(req, port) {
    const file = sessionFile(req, port)
    const data = file && JSON.parse(readText(file))
    if (!data) return null
    if (data.expires <= Date.now()) {
      unlinkSync(file)
      return null
    }
    const account = lookup(data.username)
    return account?.id === data.id ? { account, scope: data.scope, expires: data.expires } : null
  }
  function logout(req, res) {
    const file = sessionFile(req)
    if (file && regular(file)) unlinkSync(file)
    cookie(req, res, '')
  }
  function issue(req, res, account) {
    const folder = sessionDir()
    for (const name of readdirSync(folder)) {
      if (!/^[a-f0-9]{64}\.json$/.test(name)) continue
      const file = join(folder, name)
      if (JSON.parse(readText(file))?.expires <= Date.now()) unlinkSync(file)
    }
    const token = randomBytes(32).toString('hex')
    const scope = randomBytes(16).toString('hex')
    const expires = Date.now() + lifetime * 1000
    writeNew(join(folder, hash(token) + '.json'), { username: account.username, id: account.id, scope, expires })
    logout(req, res)
    cookie(req, res, token)
    return { account, scope, expires }
  }
  return { setup, lookup, blog, authenticate, session, issue, logout }
}
