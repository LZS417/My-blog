import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { directory } from './files.mjs'
import { publicBlogs } from './public.mjs'
import { createStudio } from './server.mjs'
import { createStore } from './storage.mjs'

const blogUrl = 'http://127.0.0.1:5173'
const alice = { username:'alice', password:'Alice-test-1234' }
const bob = { username:'bob', password:'Bob-test-5678' }
const article = {
  id:'', title:'原站笔记', category:'学习笔记', date:'2026-12-13', tags:['测试'], body:'原站正文',
}
const image = name => new URL('../docs/public/images/' + name, import.meta.url)

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

async function fixture(t) {
  const tmp = resolve(tmpdir())
  const root = mkdtempSync(join(tmp, 'mountain-accounts-test-'))
  t.after(() => {
    assert.equal(dirname(resolve(root)), tmp)
    assert.ok(basename(root).startsWith('mountain-accounts-test-'))
    rmSync(root, { recursive:true, force:true })
  })
  const images = directory(root, 'docs/public/images', true)
  for (const name of ['cat.webp', 'lake.webp']) copyFileSync(image(name), join(images, name))
  const profile = {
    name:'原站', author:'原作者', bio:'', intro:'', avatar:'/images/cat.webp', banner:'/images/lake.webp', github:'',
  }
  writeFileSync(join(directory(root, 'docs/.vitepress', true), 'profile.json'), JSON.stringify(profile))
  const original = createStore(root).save(article, 'published')
  const base = await listen(t, createStudio(root, blogUrl))

  function api(action, input = {}, session) {
    const binary = Buffer.isBuffer(input)
    const headers = {
      Origin:base, 'X-Studio':'mountain-notes',
      'Content-Type':binary ? 'application/octet-stream' : 'application/json',
    }
    if (session) {
      headers.Cookie = session.cookie
      headers['X-Studio-Scope'] = session.scope
    }
    return fetch(base + '/api/' + action, {
      method:'POST', headers, body:binary ? input : JSON.stringify(input),
    })
  }
  async function ok(action, input, session) {
    const response = await api(action, input, session)
    assert.equal(response.status, 200, action + ' HTTP ' + response.status)
    return response.json()
  }
  async function authenticate(action, credentials) {
    const response = await api(action, credentials)
    assert.equal(response.status, 200, action + ' HTTP ' + response.status)
    const { user, scope } = await response.json()
    assert.equal(user.username, credentials.username)
    assert.equal(user.owner, credentials.username === alice.username)
    assert.ok(scope)
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie, /\bHttpOnly\b/i)
    assert.match(cookie, /\bSameSite=Strict\b/i)
    return { cookie:cookie.split(';')[0], scope }
  }
  const photo = (url, session) => fetch(base + url, { headers:session ? { Cookie:session.cookie } : {} })
  return { root, original, api, ok, authenticate, photo }
}

async function denied(request, statuses) {
  const response = await request
  assert.ok(statuses.includes(response.status), response.url + ' HTTP ' + response.status)
  await response.arrayBuffer()
}

test('首次建站、认证失败、退出失效和重新登录', async t => {
  const { api, ok, authenticate } = await fixture(t)
  const initial = await ok('session')
  assert.equal(initial.setup, true)
  assert.equal(initial.user, null)
  await denied(api('load'), [401, 403])
  await denied(api('save', { post:article, mode:'draft' }), [401, 403])
  await denied(api('register', { ...bob, setup:false }), [409])

  const owner = await authenticate('register', { ...alice, setup:true })
  const current = await ok('session', {}, owner)
  assert.equal(current.setup, false)
  assert.equal(current.user.username, 'alice')
  assert.equal(current.scope, owner.scope)
  await ok('logout', {}, owner)
  await denied(api('load', {}, owner), [401, 403])
  assert.equal((await ok('session', {}, owner)).user, null)
  await denied(api('register', { ...bob, setup:true }), [409])
  await denied(api('register', { ...alice, username:'ALIce', setup:false }), [409])
  await denied(api('login', { ...alice, password:bob.password }), [400, 401, 403])
  const again = await authenticate('login', alice)
  assert.equal((await ok('load', {}, again)).profile.name, '原站')
  await denied(api('load', {}, owner), [401, 403])
})

test('站主继承原博客，其他账号独立管理文章、资料与回收站', async t => {
  const { original, api, ok, authenticate } = await fixture(t)
  const owner = await authenticate('register', { ...alice, setup:true })
  const member = await authenticate('register', { ...bob, setup:false })
  const first = await ok('load', {}, owner)
  const second = await ok('load', {}, member)
  assert.equal(first.blogUrl, blogUrl)
  assert.deepEqual(first.posts.map(p => p.id), [original.id])
  assert.equal(second.blogUrl.replace(/\/$/, ''), blogUrl + '/u/bob')
  assert.deepEqual(second.posts, [])
  await ok('profile', { ...second.profile, name:'小波的笔记' }, member)
  await denied(api('open', { id:original.id }, member), [403, 404])
  await denied(api('save', { post:{ ...original, title:'越权修改' }, mode:'published' }, member), [403, 404, 409])
  await denied(api('remove', original, member), [403, 404, 409])

  // 浏览器另一标签页切换账号后，旧编辑器不能把新草稿存进新账号。
  const stale = { cookie:member.cookie, scope:owner.scope }
  await denied(api('save', { post:article, mode:'draft' }, stale), [401, 403, 409])
  const post = await ok('save', { post:{ ...article, title:'小波的文章' }, mode:'published' }, member)
  const removed = await ok('remove', post, member)
  assert.equal(removed.status, 'trash')
  await denied(api('restore', removed, owner), [403, 404, 409])
  assert.equal((await ok('restore', removed, member)).status, 'published')
  await ok('logout', {}, member)
  const again = await authenticate('login', bob)
  const saved = await ok('load', {}, again)
  assert.equal(saved.profile.name, '小波的笔记')
  assert.deepEqual(saved.posts.map(p => p.id), [post.id])
  assert.deepEqual(await ok('load', {}, owner), first)
  assert.deepEqual(await ok('open', { id:original.id }, owner), original)
})

test('并发初始化只能产生一个站主，新用户无法指定站主权限', async t => {
  const { api, ok } = await fixture(t)
  const results = await Promise.all([alice, bob].map(user => api('register', { ...user, setup:true })))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const index = results.findIndex(r => r.status === 200)
  assert.equal((await results[index].json()).user.owner, true)
  const member = await ok('register', { ...[bob, alice][index], setup:false, owner:true, root:'.' })
  assert.equal(member.user.owner, false)
})

test('密码只持久化加盐哈希，会话凭证不写入数据文件，过期后拒绝访问', async t => {
  const { root, authenticate, api, ok } = await fixture(t)
  const owner = await authenticate('register', { ...alice, setup:true })
  await authenticate('register', { ...bob, password:alice.password, setup:false })
  const hashed = text => createHash('sha256').update(text).digest('hex')
  const record = path => readFileSync(join(root, '.studio/auth', path + '.json'), 'utf8')
  const first = record('owner')
  const second = record(hashed(bob.username))
  assert.ok(!first.includes(alice.password) && !second.includes(alice.password))
  assert.notEqual(JSON.parse(first).salt, JSON.parse(second).salt)
  assert.notEqual(JSON.parse(first).digest, JSON.parse(second).digest)
  const token = owner.cookie.split('=')[1]
  const session = record('sessions/' + hashed(token))
  assert.ok(!session.includes(token))
  const current = await ok('session', {}, owner)
  assert.deepEqual(Object.keys(current.user).sort(), ['owner','username'])
  assert.ok(!JSON.stringify(current).includes(token))
  const file = join(root, '.studio/auth/sessions', hashed(token) + '.json')
  writeFileSync(file, JSON.stringify({ ...JSON.parse(session), expires:Date.now() - 1 }))
  await denied(api('load', {}, owner), [401])
  assert.equal((await ok('session', {}, owner)).user, null)
})

test('草稿图片只允许上传者读取，退出后原会话无法继续访问', async t => {
  const { api, ok, authenticate, photo } = await fixture(t)
  const owner = await authenticate('register', { ...alice, setup:true })
  const member = await authenticate('register', { ...bob, setup:false })
  const bytes = readFileSync(image('cat.webp'))
  await denied(api('upload', bytes), [401, 403])
  const { url } = await ok('upload', bytes, member)
  const draft = await ok('save', { post:{ ...article, body:'![插图](' + url + ')' }, mode:'draft' }, member)
  await denied(api('open', { id:draft.id }, owner), [403, 404])
  const own = await photo(url, member)
  assert.equal(own.status, 200)
  assert.deepEqual(Buffer.from(await own.arrayBuffer()), bytes)
  await denied(photo(url), [401, 403, 404])
  await denied(photo(url, owner), [403, 404])
  await ok('logout', {}, member)
  await denied(photo(url, member), [401, 403, 404])
})

test('公开主页、搜索和详情仅展示对应用户的已发布版本，发布后才能读取配图', async t => {
  const { root, ok, authenticate } = await fixture(t)
  const handle = publicBlogs(root)
  const host = await listen(t, createServer((req, res) => handle(req, res, () => res.writeHead(500).end())))
  const get = path => fetch(host + path)
  async function data(path) {
    const response = await get(path + '?data=1')
    assert.equal(response.status, 200, path)
    return response.json()
  }

  await authenticate('register', { ...alice, setup:true })
  const member = await authenticate('register', { ...bob, setup:false })
  const other = await authenticate('register', { username:'小林', password:'Lin-test-1234', setup:false })
  const another = await ok('save', { post:{ ...article, title:'小林的随笔' }, mode:'published' }, other)
  const otherBase = '/u/' + encodeURIComponent('小林')
  const bytes = readFileSync(image('cat.webp'))
  const { url } = await ok('upload', bytes, member)
  const post = { ...article, title:'小波的实验', body:'公开实验步骤\n\n![插图](' + url + ')' }
  const draft = await ok('save', { post, mode:'draft' }, member)
  const detail = '/posts/' + draft.id + '.html'
  assert.deepEqual((await data('/u/bob/')).posts, [])
  await denied(get('/u/bob' + detail + '?data=1'), [404])
  await denied(get('/u/bob' + url), [404])

  const published = await ok('save', { post:draft, mode:'published' }, member)
  const home = await data('/u/bob/')
  const page = await data('/u/bob' + detail)
  assert.deepEqual(home.posts.map(p => p.id), [published.id])
  assert.equal(home.posts[0].text, post.body)
  assert.equal(page.current.title, post.title)
  assert.match(page.current.html, /公开实验步骤/)
  assert.ok(page.current.html.includes('src="/u/bob' + url + '"'))
  const photo = await get('/u/bob' + url)
  assert.equal(photo.status, 200)
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), bytes)
  assert.deepEqual((await data(otherBase + '/')).posts.map(p => p.id), [another.id])
  await denied(get(otherBase + detail + '?data=1'), [404])
  await denied(get(otherBase + url), [404])

  const revision = await ok('save', {
    post:{ ...published, title:'未公开的修订', body:'未公开的步骤' }, mode:'draft',
  }, member)
  // posts[].text 同时用于站内搜索，整个公开响应都应保持不变。
  assert.deepEqual(await data('/u/bob/'), home)
  assert.deepEqual(await data('/u/bob' + detail), page)
  const removed = await ok('remove', revision, member)
  assert.deepEqual((await data('/u/bob/')).posts, [])
  await denied(get('/u/bob' + detail + '?data=1'), [404])
  await ok('restore', removed, member)
  assert.deepEqual(await data('/u/bob' + detail), page)
})
