import { createContentLoader } from 'vitepress'

// Teek builds its index on startup. Local editing needs an index that follows changes on disk.
export default createContentLoader('posts/*.md', {
  transform(pages) {
    return pages.filter(p => p.frontmatter.article !== false).map(({ url, frontmatter }) => ({
      url,
      frontmatter,
      title: frontmatter.title,
      date: String(frontmatter.date instanceof Date ? frontmatter.date.toISOString() : frontmatter.date || '').slice(0, 10),
    })).sort((a, b) => b.date.localeCompare(a.date))
  },
})
