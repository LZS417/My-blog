import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createStore } from './storage.mjs'
import { createMedia } from './media.mjs'
import { createStudio } from './server.mjs'
import { liveIndex } from './plugin.mjs'
import { directory } from './files.mjs'
import { createProfile } from './profile.mjs'

const initial = {
  id: '', title: '串口测试', category: '学习笔记', date: '2026-12-13',
  tags: ['测试', 'C 语言'], body: '## 测试步骤\n\n```c\n#include <stdint.h>\n```',
}

function fixture(t) {
  const tmp = resolve(tmpdir())
  const root = mkdtempSync(join(tmp, 'mountain-studio-test-'))
  t.after(() => {
    assert.equal(dirname(resolve(root)), tmp)
    assert.ok(basename(root).startsWith('mountain-studio-test-'))
    rmSync(root, { recursive: true, force: true })
  })
  const media = createMedia(root)
  const store = createStore(root, p => media.publish(p.body, p.cover))
  const posts = directory(root, 'docs/posts', true)
  return { root, posts, store, media }
}

test('草稿不写入公开内容，发布、存修改、移入回收站与恢复都保留正确的版本', t => {
  const { posts, root, store } = fixture(t)
  const draft = store.save(initial, 'draft')
  assert.equal(store.list().length, 1)
  assert.equal(readdirSync(posts).length, 0)
  const post = store.save(draft, 'published')
  assert.equal(post.hasDraft, false)
  const file = join(posts, post.id + '.md')
  const previous = readFileSync(file, 'utf8')
  const revised = store.save({ ...post, title:'尚未公开的修改' }, 'draft')
  assert.equal(readFileSync(file, 'utf8'), previous)
  assert.equal(revised.hasDraft, true)
  assert.equal(revised.status, 'published')
  assert.equal(liveIndex(join(root, 'docs')).includes('尚未公开'), false)
  assert.throws(() => store.save(post, 'published'), { status:409 })
  const removed = store.remove(revised)
  assert.equal(removed.status, 'trash')
  assert.ok(!existsSync(file))
  const restored = store.restore(removed)
  assert.deepEqual(restored, revised)
  assert.equal(readFileSync(file, 'utf8'), previous)
  assert.equal(store.save(restored, 'published').hasDraft, false)
  assert.ok(liveIndex(join(root,'docs')).includes('尚未公开'))
})

test('保存时保留额外的文章字段并拒绝过时的写入', t => {
  const { posts, store } = fixture(t)
  const draft = store.save(initial, 'published')
  const file = join(posts, draft.id + '.md')
  writeFileSync(file, readFileSync(file,'utf8').replace('---\n','---\nlicense: MIT\n'))
  assert.throws(() => store.remove(draft), { status:409 })
  store.save(store.get(draft.id), 'published')
  assert.ok(readFileSync(file,'utf8').includes('MIT'))
})

test('仅发布正文和封面引用的图片，资料版本检查生效', t => {
  const { root, media, store } = fixture(t)
  const bytes = readFileSync(new URL('../docs/public/images/cat.webp', import.meta.url))
  const url = media.upload(bytes), other = media.upload(bytes)
  const draft = store.save({ ...initial, body: '![插图](' + url + ')' }, 'draft')
  const publicPath = path => join(root, 'docs/public', path)
  assert.ok(!existsSync(publicPath(url)))
  assert.equal(media.read(url).type, 'image/webp')
  store.save(draft, 'published')
  assert.deepEqual(readFileSync(publicPath(url)), bytes)
  assert.equal(existsSync(publicPath(other)), false)
  const data = { name:'山间信号', author:'Long', bio:'', intro:'', avatar:url, banner:url, github:'' }
  writeFileSync(join(directory(root, 'docs/.vitepress',true), 'profile.json'), JSON.stringify(data))
  const profile = createProfile(root, media)
  const before = profile.read()
  profile.save({ ...before, author:'小林', avatar:other })
  assert.equal(profile.read().author, '小林')
  assert.throws(() => profile.save(before), { status:409 })
  assert.ok(existsSync(publicPath(other)))
})

test('校验路径、日期、图片类型和正文格式', t => {
  const { store, media } = fixture(t)
  assert.throws(() => store.get('../about'), { status:400 })
  assert.throws(() => media.read('/images/../profile.json'), { status:400 })
  assert.throws(() => media.upload(Buffer.from('hello')), { status:400 })
  assert.throws(() => store.save({ ...initial, date:'2026-02-31' }, 'published'), { status:400 })
  assert.throws(() => store.save({ ...initial, body:'<script>hello</script>' }, 'published'), { status:400 })
  assert.throws(() => store.save({ ...initial, body:'{{ hello }}' }, 'published'), { status:400 })
})

test('写作接口拒绝其他网页来源的请求', async t => {
  const { root } = fixture(t)
  const server = createStudio(root, 'http://127.0.0.1:5173')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const call = origin => fetch(base + '/api/save', { method:'POST', headers: {
    'Content-Type':'application/json', 'X-Studio':'mountain-notes', origin,
  }, body:JSON.stringify({ post: initial, mode:'draft' }) })
  assert.equal((await call('http://127.0.0.1:5173')).status, 403)
  assert.equal((await call(base)).status, 401)
})
