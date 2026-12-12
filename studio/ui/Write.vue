<script setup>
import { reactive, ref, watch, computed, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { ChevronLeft, Save, Send, Settings2, X } from 'lucide-vue-next'
import { categories, request, upload } from './api'
import ImageField from './ImageField.vue'
const RichEditor = defineAsyncComponent(() => import('./RichEditor.vue'))
const props = defineProps({ article: Object })
const emit = defineEmits(['dirty','busy','error','saved'])
const form = reactive({ ...props.article, tags: [...props.article.tags] })
const tag = ref('')
const editor = ref()
const pending = ref(0)
const saving = ref('')
const dirty = ref(false)
const disabled = computed(() => pending.value > 0 || !!saving.value)
watch([form, tag], () => { dirty.value = true; emit('dirty', true) }, { flush: 'sync' })

function addTag() {
  const more = tag.value.split(/[,，、\n]+/).map(t => t.trim()).filter(Boolean)
  form.tags = Array.from(new Set([...form.tags, ...more]))
  tag.value = ''
}
function onTagKey(event) {
  if (event.isComposing) return
  if (['Enter',',','，','、'].includes(event.key)) {
    event.preventDefault()
    addTag()
  }
  if (event.key === 'Backspace' && !tag.value) form.tags.pop()
}
async function save(mode) {
  if (disabled.value) return
  if (tag.value.trim()) addTag()
  form.body = editor.value?.read() ?? form.body
  if (mode === 'published' && (!form.title.trim() || !form.body.trim())) {
    emit('error', '发布前请填写标题和正文。')
    return
  }
  saving.value = mode
  emit('busy', true)
  try {
    const result = await request('save', { post: form, mode })
    Object.assign(form, result)
    dirty.value = false
    emit('dirty', false)
    emit('saved', result, mode)
  } catch (err) { emit('error', err.message) }
  finally { saving.value = ''; emit('busy', false) }
}
function shortcut(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    save('draft')
  }
}
onMounted(() => window.addEventListener('keydown', shortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut))
</script>
<template>
  <header class="mast write-bar"><div class="wide">
    <a href="#posts" class="return"><ChevronLeft :size="20"/>文章管理</a>
    <span class="divider"></span><strong>{{ article.id ? '编辑文章' : '写文章' }}</strong>
    <small class="hint">{{ pending ? '图片上传中…' : dirty ? '尚未保存' : form.hasDraft ? '已保存草稿' : form.id ? '已发布' : '' }}</small>
    <div class="write-actions">
      <button type="button" :disabled="disabled" class="btn" @click="save('draft')" title="Ctrl + S"><Save :size="16" />{{saving === 'draft' ? '保存中…' : '保存草稿'}}</button>
      <button type="button" :disabled="disabled" class="btn primary" @click="save('published')"><Send :size="16"/>{{saving === 'published' ? '发布中…' : '发布到本地博客'}}</button>
    </div>
  </div></header>
  <main class="wide writing" :inert="!!saving">
    <section class="panel editing">
      <input class="title-input" v-model="form.title" aria-label="文章标题" maxlength="160" placeholder="输入文章标题" />
      <RichEditor ref="editor" :initial="article.body" :upload="upload"
        @change="form.body=$event" @uploading="pending+=$event?1:-1" @error="emit('error',$event)" />
      <div class="editor-bottom"><span>{{ form.body.replace(/\s/g,'').length }} 字符</span><span>Ctrl + S 保存草稿</span></div>
    </section>
    <aside class="panel settings">
      <h2><Settings2 :size="18" />文章设置</h2>
      <div class="field-title">文章封面</div>
      <ImageField v-model="form.cover" label="封面" optional @error="emit('error',$event)" @uploading="pending+=$event?1:-1" />
      <label>文章分类<select aria-label="文章分类" v-model="form.category">
        <option v-for="category in categories" :key="category">{{ category }}</option>
      </select></label>
      <label>文章日期<input type="date" v-model="form.date" required /></label>
      <label for="tag-input">标签</label>
      <div class="chips">
        <button v-for="item in form.tags" :key="item" type="button" :aria-label="'移除标签'+item" @click="form.tags=form.tags.filter(t=>t!==item)">
          {{ item }}<X :size="13" />
        </button>
        <input id="tag-input" v-model="tag" placeholder="输入后按回车或逗号" @keydown="onTagKey" @blur="addTag" />
      </div>
      <label>文章摘要<textarea rows="3" v-model="form.description" maxlength="500" placeholder="留空时自动提取正文开头"></textarea></label>
      <p class="tip">{{ form.status === 'published' ? '存草稿会保留已发布的版本，点击发布后才会更新。' : '草稿只保存在本机。发布后，文章会出现在本地博客首页。' }}</p>
    </aside>
  </main>
</template>
