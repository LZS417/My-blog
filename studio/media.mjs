import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { check, regular, directory } from './files.mjs'

const limit = 8 * 1024 * 1024
function kind(b) {
  if (b.length < 20) return ''
  if (b.subarray(0,8).toString('hex') === '89504e470d0a1a0a' && b.toString('ascii',12,16) === 'IHDR') return 'png'
  if (b[0] === 255 && b[1] === 216 && b[2] === 255 && b.at(-2) === 255 && b.at(-1) === 217) return 'jpg'
  if (/^GIF8[79]a$/.test(b.toString('ascii', 0, 6))) return 'gif'
  if (b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,15) === 'WEBPVP8') return 'webp'
  return ''
}

export function createMedia(root) {
  function upload(bytes) {
    check(Buffer.isBuffer(bytes) && bytes.length && bytes.length <= limit, '图片须小于或等于 8 MB。')
    const ext = kind(bytes)
    check(ext, '请选择有效的 PNG、JPEG、GIF 或 WebP 图片。')
    const name = randomUUID() + '.' + ext
    writeFileSync(join(directory(root, '.studio/uploads', true), name), bytes, { flag: 'wx' })
    return '/images/uploads/' + name
  }
  function read(url, publicOnly = false) {
    const match = /^\/images\/(uploads\/)?([\p{L}\p{N}_. -]+\.(?:png|jpe?g|webp|gif))$/iu.exec(url)
    check(match, '图片地址不正确。')
    const folder = match[1] ? 'docs/public/images/uploads' : 'docs/public/images'
    let path = join(directory(root, folder), match[2])
    if (!regular(path) && match[1] && !publicOnly) path = join(directory(root, '.studio/uploads'), match[2])
    check(regular(path), '图片不存在，请重新上传。', 404)
    const bytes = readFileSync(path)
    const type = kind(bytes)
    check(type, '图片格式不正确。')
    return { bytes, type: 'image/' + (type === 'jpg' ? 'jpeg' : type) }
  }
  function publish(...texts) {
    const files = new Map()
    for (const [url, name] of texts.join('\n').matchAll(/\/images\/uploads\/([0-9a-f-]{36}\.(?:png|jpg|gif|webp))\b/g)) {
      files.set(name, read(url).bytes)
    }
    for (const [name, bytes] of files) {
      const path = join(directory(root, 'docs/public/images/uploads', true), name)
      if (!regular(path)) writeFileSync(path, bytes, { flag: 'wx' })
    }
  }
  return { upload, read, publish }
}
