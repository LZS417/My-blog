import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { readdirSync, unlinkSync } from 'node:fs'
import { load, dump, JSON_SCHEMA } from 'js-yaml'
import MarkdownIt from 'markdown-it'
import { check, directory, readText, replaceFile } from './files.mjs'

const md = new MarkdownIt({ html: true })
const fields = ['title','category','date','tags','description','cover']
const channels = ['学习笔记', '硬件设计', '项目实战', '技术随笔']
const schema = { schema: JSON_SCHEMA }
const conflict = '文章已变更，请先复制需要保留的文字，刷新后再编辑。'

export function unpack(text) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match) return { meta: {}, body: text }
  const meta = load(match[1], schema) || {}
  check(typeof meta === 'object' && !Array.isArray(meta), '文章头部格式不正确。')
  return { meta, body: text.slice(match[0].length).replace(/^\r?\n/, '') }
}

function validId(id) {
  return typeof id === 'string' && /^[\p{L}\p{N}_-][\p{L}\p{N}_. -]{0,119}$/u.test(id)
    && !/^(?:con|prn|aux|nul|com\d|lpt\d|index)(?:\.|$)/i.test(id)
}

function checkMarkdown(body) {
  // VitePress performs includes before Markdown processing. No file imports from the editor.
  check(!/<!--\s*@include|^\s*<<<|^\s*:::\s*demo/im.test(body), '编辑器不支持文件导入或可运行的示例。')
  function visit(tokens) {
    for (const token of tokens) {
      if (token.type === 'html_inline' || token.type === 'html_block') {
        check(/^<br\s*\/?>$/i.test(token.content.trim()), '正文不支持直接嵌入 HTML，请用代码块展示源码。')
      }
      if (token.type === 'text') check(!token.content.includes('{{'), '模板表达式请放在代码块中。')
      if (token.type === 'image') {
        const src = token.attrGet('src') || ''
        check(/^\/images\/|^https:\/\//.test(src), '请使用“插入图片”上传本地图片。')
      }
      if (token.children) visit(token.children)
    }
  }
  visit(md.parse(body, {}))
}

function normalize(input, mode) {
  const data = {}
  for (const [key, max] of Object.entries({ title: 160, category: 20, date: 10, description: 500, cover: 500 })) {
    const value = input[key] ?? ''
    check(typeof value === 'string' && value.length <= max && !/[\u0000-\u001f<>]|\{\{/.test(value), '请检查标题、摘要或封面地址的格式与长度。')
    data[key] = value.trim()
  }
  check(channels.includes(data.category), '请选择文章分类。')
  check(/^\d{4}-\d\d-\d\d$/.test(data.date) && !isNaN(Date.parse(data.date)) &&
    new Date(data.date).toISOString().startsWith(data.date), '请填写有效日期。')
  check(!data.cover || /^(?:\/images\/(?!.*\.\.)|https:\/\/)/.test(data.cover), '封面地址不正确。')
  check(Array.isArray(input.tags) && input.tags.length <= 20 && input.tags.every(tag =>
    typeof tag === 'string' && tag.length <= 32 && !/[\u0000-\u001f<>]|\{\{/.test(tag) &&
    !Object.hasOwn(Object.prototype, tag.trim())), '标签不能含特殊内容，最多 20 个，每个最长 32 字。')
  data.tags = [...new Set(input.tags.map(t => t.trim()).filter(Boolean))]
  check(typeof input.body === 'string' && input.body.length <= 800000, '请检查正文，最多 80 万字。')
  data.body = input.body.replace(/\r\n/g, '\n')
  if (mode === 'published') {
    check(data.title && data.body.trim(), '发布前请填写标题和正文。')
    checkMarkdown(data.body)
    if (!data.description) data.description = data.body.replace(/```[\s\S]*?```|!\[[^\]]*\]\([^)]+\)/g,'')
      .replace(/[#>*_`~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100)
  }
  return data
}

export function createStore(root, beforePublish = () => {}) {
  function paths(id) {
    check(validId(id), '文章标识不正确。')
    return {
      published: join(directory(root, 'docs/posts', true), id + '.md'),
      draft: join(directory(root, '.studio/drafts', true), id + '.md'),
      trash: join(directory(root, '.studio/trash', true), id + '.json'),
    }
  }
  function state(id) {
    const path = paths(id)
    const published = readText(path.published), draft = readText(path.draft), trash = readText(path.trash)
    const version = createHash('sha256').update(JSON.stringify([published, draft, trash])).digest('hex')
    return { id, path, published, draft, trash, version }
  }
  function record(s) {
    const removed = s.trash !== null && s.published === null && s.draft === null
    const source = removed ? JSON.parse(s.trash) : s
    check(source.draft !== null || source.published !== null, '找不到这篇文章。', 404)
    const { meta, body } = unpack(source.draft ?? source.published)
    const result = { id:s.id, version:s.version, body, hasDraft:source.draft !== null,
      status: removed ? 'trash' : source.published !== null ? 'published' : 'draft' }
    for (const key of fields) result[key] = meta[key] ?? ''
    result.tags = Array.isArray(meta.tags) ? meta.tags.map(String) : []
    result.category ||= channels[0]
    return result
  }
  const get = id => record(state(id))
  function list() {
    const ids = new Set()
    for (const [folder, suffix] of [['docs/posts','.md'],['.studio/drafts','.md'],['.studio/trash','.json']]) {
      for (const file of readdirSync(directory(root, folder, true))) {
        const id = file.slice(0,-suffix.length)
        if (file.endsWith(suffix) && validId(id)) ids.add(id)
      }
    }
    return [...ids].map(get).sort((a,b) => String(b.date).localeCompare(String(a.date)))
  }
  function save(input, mode) {
    check(mode === 'draft' || mode === 'published', '未知状态。')
    const fresh = input.id === ''
    const id = fresh ? 'post-' + randomUUID().slice(0, 12) : input.id
    const s = state(id)
    check(s.trash === null && (fresh ? s.published === null && s.draft === null :
      (s.published !== null || s.draft !== null) && s.version === input.version), conflict, 409)
    const data = normalize(input, mode)
    const { body, ...meta } = data
    const extra = unpack(s.draft ?? s.published ?? '').meta
    const text = '---\n' + dump({ ...extra, ...meta }, { ...schema, lineWidth: -1, noRefs: true, forceQuotes: true }) +
      '---\n\n' + body
    if (mode === 'published') beforePublish({ id, ...data })
    replaceFile(s.path[mode], text)
    if (mode === 'published' && s.draft !== null) unlinkSync(s.path.draft)
    return get(id)
  }
  function remove({ id, version }) {
    const s = state(id)
    check(s.version === version && s.trash === null && (s.draft !== null || s.published !== null), conflict, 409)
    replaceFile(s.path.trash, JSON.stringify({ draft: s.draft, published: s.published }))
    if (s.published !== null) unlinkSync(s.path.published)
    if (s.draft !== null) unlinkSync(s.path.draft)
    return get(id)
  }
  function restore({ id, version }) {
    const s = state(id)
    check(s.version === version && s.trash !== null && s.draft === null && s.published === null, conflict, 409)
    const saved = JSON.parse(s.trash)
    if (saved.draft !== null) replaceFile(s.path.draft, saved.draft)
    if (saved.published !== null) replaceFile(s.path.published, saved.published)
    unlinkSync(s.path.trash)
    return get(id)
  }
  return { get, list, save, remove, restore }
}
