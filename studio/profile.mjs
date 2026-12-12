import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { check, directory, readText, replaceFile } from './files.mjs'

export function createProfile(root, media) {
  const file = join(directory(root, 'docs/.vitepress'), 'profile.json')
  const read = () => {
    const source = readText(file)
    return { ...JSON.parse(source), version: createHash('sha256').update(source).digest('hex') }
  }
  function save(input) {
    check(input?.version === read().version, '资料已被修改，请先刷新页面。', 409)
    const profile = {}
    for (const [key, max] of Object.entries({ name: 24, author: 20, bio: 90, intro: 100, avatar: 240, banner: 240, github: 200 })) {
      const value = input[key]
      check(typeof value === 'string' && value.length <= max && !/[\u0000-\u001f<>]/.test(value), '资料格式有误或过长，请检查。')
      profile[key] = value.trim()
    }
    check(profile.name && profile.author, '请填写站名和昵称。')
    check(!profile.github || /^https:\/\/github\.com\/[\w.-]+\/?$/i.test(profile.github), '请填写完整的 GitHub 主页地址，或留空。')
    media.read(profile.avatar)
    media.read(profile.banner)
    media.publish(profile.avatar, profile.banner)
    replaceFile(file, JSON.stringify(profile, null, 2) + '\n')
    return read()
  }
  return { read, save }
}
