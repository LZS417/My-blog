<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ImagePlus, PenLine, CodeXml } from 'lucide-vue-next'
import Editor from '@toast-ui/editor'
import '@toast-ui/editor/dist/i18n/zh-cn'
import '@toast-ui/editor/dist/toastui-editor.css'

const props = defineProps<{ initial: string; upload: (file: Blob) => Promise<string> }>()
const emit = defineEmits<{
  change: [text: string]
  error: [message: string]
  uploading: [value: boolean]
}>()

const host = ref<HTMLDivElement>()
const picker = ref<HTMLInputElement>()
const pending = ref(0)
let editor: Editor | undefined
let source = props.initial
let switching = false
// VitePress 容器、代码导入和 Vue 组件只在 Markdown 中能完整表达。
const specialSyntax = /^(?:[ \t]*:::|<<< |<\/?[A-Za-z][\w.-]*[\s/>]|<!--)|\[\[toc\]\]/im
const markdown = ref(specialSyntax.test(source))
defineExpose({ read: () => source })

function switchMode(useMarkdown: boolean) {
  if (!editor || markdown.value === useMarkdown) return
  if (!useMarkdown && specialSyntax.test(source) &&
    !window.confirm('正文含有特殊语法，可视化编辑可能改变它。确定要切换吗？')) return
  switching = true
  try {
    editor.changeMode(useMarkdown ? 'markdown' : 'wysiwyg', true)
    // 转换模式会触发 change，也可能重排表格和空行。仅切换时保留原稿。
    if (useMarkdown && editor.getMarkdown() !== source) editor.setMarkdown(source, false)
    markdown.value = useMarkdown
    editor.focus()
  } finally {
    switching = false
  }
}

async function insertImages(files: Blob[]) {
  if (!files.length) return
  if (pending.value++ === 0) emit('uploading', true)
  try {
    for (const file of files) {
      if (!editor) break
      if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
        emit('error', '请选择 PNG、JPEG、WebP 或 GIF 图片。')
        continue
      }
      const imageUrl = await props.upload(file)
      if (!editor) break
      editor.exec('addImage', { imageUrl, altText: '插图' })
      editor.focus()
    }
  } catch (err) {
    if (editor) emit('error', err instanceof Error ? err.message : '图片上传失败，请重试。')
  } finally {
    if (--pending.value === 0 && editor) emit('uploading', false)
  }
}

function chooseImages(event: Event) {
  const input = event.target as HTMLInputElement
  void insertImages(Array.from(input.files || []))
  input.value = ''
}

function onTransfer(event: ClipboardEvent | DragEvent) {
  const data = 'clipboardData' in event ? event.clipboardData : event.dataTransfer
  if (!data) return
  const files = Array.from(data.files)
  if (files.length) {
    event.preventDefault()
    event.stopPropagation()
    void insertImages(files)
  } else if (data.types.includes('text/html') && event.target instanceof Element &&
    event.target.closest('.ProseMirror, .toastui-editor-pseudo-clipboard')) {
    // 不把剪贴板上的 HTML、外链图片和内嵌样式传给编辑器。
    event.preventDefault()
    event.stopPropagation()
    const text = data.getData('text/plain')
    if (text) editor?.insertText(text)
  }
}

onMounted(() => {
  editor = new Editor({
    el: host.value!,
    initialValue: source,
    initialEditType: markdown.value ? 'markdown' : 'wysiwyg',
    hideModeSwitch: true,
    language: 'zh-CN',
    usageStatistics: false,
    autofocus: false,
    placeholder: '开始写作，或直接粘贴图片…',
    height: 'auto',
    minHeight: '420px',
    previewStyle: 'tab',
    toolbarItems: [
      ['heading', 'bold', 'italic', 'strike'],
      ['quote', 'ul', 'ol', 'task'],
      ['link', 'table'],
      ['code', 'codeblock'],
    ],
    hooks: { addImageBlobHook: blob => void insertImages([blob]) },
  })
  editor.on('change', () => {
    if (!editor || switching) return
    const next = editor.getMarkdown()
    if (next === source) return
    source = next
    emit('change', next)
  })
  for (const field of host.value!.querySelectorAll('[contenteditable="true"]')) {
    field.setAttribute('aria-label', '文章正文')
    field.setAttribute('role', 'textbox')
    field.setAttribute('aria-multiline', 'true')
  }
})

onBeforeUnmount(() => {
  editor?.destroy()
  editor = undefined
  if (pending.value) emit('uploading', false)
})
</script>

<template>
  <div class="rich-editor">
    <div class="editing-tools">
      <div role="group" aria-label="编辑方式">
        <button type="button" :aria-pressed="!markdown" @click="switchMode(false)">
          <PenLine :size="15" />可视化
        </button>
        <button type="button" :aria-pressed="markdown" @click="switchMode(true)">
          <CodeXml :size="16" />Markdown
        </button>
      </div>
      <button type="button" class="insert" :disabled="pending > 0" @click="picker?.click()">
        <ImagePlus :size="16" />{{ pending ? '上传中' : '插入图片' }}
      </button>
      <input ref="picker" hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif"
        multiple aria-label="上传正文图片" @change="chooseImages" />
    </div>
    <div ref="host" @paste.capture="onTransfer" @dragover.prevent @drop.capture="onTransfer"></div>
  </div>
</template>

<style scoped>
.rich-editor { width: 100%; min-width: 0; container-type: inline-size; }
.editing-tools, .editing-tools > div, .editing-tools button { display: flex; align-items: center; }
.editing-tools { gap: 8px; flex-wrap: wrap; justify-content: space-between; margin-bottom: 12px; }
.editing-tools > div { background: #f1f5fa; border-radius: 9px; padding: 3px; gap: 2px; }
.editing-tools button { gap: 6px; padding: 6px 11px; font: inherit; font-size: 13px; line-height: 1.45;
  font-weight: 550; color: var(--muted); border-radius: 7px; border: 0; background: transparent; cursor: pointer; }
.editing-tools [aria-pressed="true"] { background: white; color: var(--blue); box-shadow: 0 1px 4px #2547741a; }
.editing-tools button:hover, .editing-tools .insert { color: var(--blue); }
.editing-tools .insert { padding-inline: 6px; }
.editing-tools .insert:hover { background: #edf5ff; }
.editing-tools input[hidden] { display: none; }
.rich-editor :deep(.toastui-editor-defaultUI) { border: 1px solid var(--line); border-radius: 10px; font-family: inherit; }
.rich-editor :deep(.toastui-editor-defaultUI:focus-within) { border-color: #9bc1ed; }
.rich-editor :deep(.toastui-editor-toolbar) { height: auto; }
.rich-editor :deep(.toastui-editor-defaultUI-toolbar) { border-radius: 10px 10px 0 0; padding: 0 12px; flex-wrap: wrap; height: auto; }
.rich-editor :deep(.toastui-editor-defaultUI-toolbar button) { margin-inline: 2px; border-radius: 6px; }
.rich-editor :deep(.toastui-editor-toolbar-divider) { margin-inline: 8px; }
.rich-editor :deep(.toastui-editor-contents) { font: inherit; font-size: 16px; color: var(--ink); }
.rich-editor :deep(.toastui-editor-contents p) { color: inherit; line-height: 1.9; }
.rich-editor :deep(.toastui-editor-contents pre) { font-size: 14px; border-radius: 8px; white-space: pre-wrap; }
.rich-editor :deep(.ProseMirror) { min-height: 420px; padding: 18px 22px; }
.rich-editor :deep(.toastui-editor-md-container .ProseMirror) { font-size: 15px; line-height: 1.75; }
.rich-editor :deep(.toastui-editor-contents img) { max-width: 100%; height: auto; }
@container (max-width: 460px) {
  .editing-tools button { padding-inline: 7px; font-size: 12px; }
  .editing-tools button[aria-pressed] svg { display: none; }
  .rich-editor :deep(.ProseMirror) { padding: 14px; }
  .rich-editor :deep(.toastui-editor-defaultUI-toolbar) { padding: 0 5px; }
  .rich-editor :deep(.toastui-editor-toolbar-divider) { margin-inline: 4px; }
  .rich-editor :deep(.toastui-editor-defaultUI-toolbar button) { margin-inline: 1px; }
  .rich-editor :deep(.toastui-editor-popup) { max-width: calc(100cqw - 12px); }
}
</style>
