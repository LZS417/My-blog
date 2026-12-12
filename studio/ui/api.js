// A tab keeps the scope it opened with. Authentication itself uses an HttpOnly cookie.
let scope = ''
export function setScope(value = '') { scope = value }

export async function request(action, data = {}) {
  const binary = data instanceof Blob
  const active = scope
  let response
  try {
    response = await fetch('/api/' + action, {
      method: 'POST',
      headers: {
        'Content-Type': binary ? 'application/octet-stream' : 'application/json',
        'X-Studio': 'mountain-notes',
        'X-Studio-Scope': active,
      },
      body: binary ? data : JSON.stringify(data),
    })
  } catch {
    throw new Error('无法连接写作后台，请确认启动博客的窗口还开着，再试一次。')
  }
  const result = await response.json()
  if (response.status === 401 && active && active === scope && action !== 'session') {
    window.dispatchEvent(new Event('studio-expired'))
  }
  if (active !== scope && action !== 'session') throw new Error('账号已切换，请重新操作。')
  if (!response.ok) throw new Error(result.error || '操作未完成，请重试。')
  return result
}

export const categories = ['学习笔记', '硬件设计', '项目实战', '技术随笔']

export async function upload(file) {
  if (!file || !file.size || file.size > 8 * 1024 * 1024) {
    throw new Error('请选择不超过 8 MB 的图片。')
  }
  return (await request('upload', file)).url
}

export function freshPost() {
  const now = new Date()
  const date = new Date(now.valueOf() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
  return {
    id: '', version: '', title: '', date, category: categories[0], tags: [],
    cover: '', description: '', body: '', status: 'draft', hasDraft: false,
  }
}
