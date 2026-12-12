import { lstatSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

export function check(value, message, status = 400) {
  if (!value) throw Object.assign(new Error(message), { status })
}

// Only regular descendants are accepted. Do not follow junctions or file symlinks.
export function directory(root, relative, create = false) {
  let dir = resolve(root)
  for (const part of relative.split('/')) {
    check(/^[\w.-]+$/.test(part) && part !== '..' && part !== '.', '目录不正确。')
    dir = join(dir, part)
    if (create && !lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir)
    const stat = lstatSync(dir, { throwIfNoEntry: false })
    check(!stat || stat.isDirectory(), '该目录不可用。')
  }
  return dir
}
export function regular(file) {
  const info = lstatSync(file, { throwIfNoEntry: false })
  check(!info || info.isFile(), '该文件不是普通文件。')
  return !!info
}

export function readText(file) {
  return regular(file) ? readFileSync(file, 'utf8') : null
}

export function replaceFile(file, content) {
  regular(file)
  const temp = join(dirname(file), randomUUID() + '.tmp')
  writeFileSync(temp, content, { flag: 'wx' })
  try { renameSync(temp, file) }
  catch (err) { unlinkSync(temp); throw err }
}
