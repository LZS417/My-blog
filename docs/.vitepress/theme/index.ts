import DefaultTheme from 'vitepress/theme'
// Teek provides the post index and Markdown plugins via defineTeekConfig.
// Use only its article styles here, without shipping the stock home widgets.
import 'vitepress-theme-teek/theme-chalk/tk-blockquote.css'
import 'vitepress-theme-teek/theme-chalk/tk-article-code-block.css'
import Layout from './Layout.vue'
import './style.css'

export default { extends: DefaultTheme, Layout }
