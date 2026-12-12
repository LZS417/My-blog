<script setup>
import { ref, computed } from 'vue'
import { Search, PenLine, Trash2, Undo2, FileText, ChevronDown, X, ExternalLink } from 'lucide-vue-next'
import { categories } from './api'
const props = defineProps({ entries: Array, view: String, blog: String, busy: Boolean })
const emit = defineEmits(['change'])
const query = ref('')
const filter = ref('')
const candidate = ref(null)
const dialog = ref()
const isTrash = computed(() => props.view === 'trash')
const matching = computed(() => props.entries.filter(p =>
  (!filter.value || p.category === filter.value) &&
  [p.title, p.description, ...p.tags].join(' ').toLowerCase().includes(query.value.toLowerCase().trim())))
function ask(post) {
  candidate.value = post
  dialog.value.showModal()
}
function move() {
  emit('change', candidate.value, isTrash.value ? 'restore' : 'remove')
  dialog.value.close()
}
</script>
<template>
  <div class="panel post-list">
    <div class="filters">
      <label class="search"><Search :size="17" /><input v-model="query" placeholder="搜索标题、摘要或标签" type="search" aria-label="搜索文章" /></label>
      <label class="select"><select v-model="filter" aria-label="筛选分类">
        <option value="">全部分类</option><option v-for="name in categories" :key="name">{{ name }}</option>
      </select><ChevronDown :size="16" /></label>
      <span class="total">共 {{ matching.length }} 篇</span>
    </div>
    <div class="row legend"><span>文章</span><span>分类</span><span>状态</span><span>文章日期</span><span>操作</span></div>
    <div v-for="p in matching" class="row entry" :key="p.id">
      <component :is="isTrash ? 'div' : 'a'" class="summary" :href="isTrash ? undefined : '#write/' + encodeURIComponent(p.id)">
        <img :src="p.cover?.startsWith('/images/') ? p.cover : '/images/lake.webp'" alt="">
        <div>
          <strong>{{ p.title || '未命名草稿' }}</strong>
          <small>{{ p.tags.map(t => '# ' + t).join('　') || p.description || '暂无标签' }}</small>
        </div>
      </component>
      <span class="category">{{ p.category }}</span>
      <span class="status" :class="isTrash ? 'gray' : p.hasDraft ? 'yellow' : ''">
        {{ isTrash ? '已删除' : p.status === 'draft' ? '草稿' : p.hasDraft ? '有修改' : '已发布' }}
      </span>
      <time>{{ p.date }}</time>
      <div class="actions">
        <button class="restore" v-if="isTrash" @click="ask(p)" :disabled="busy"><Undo2 :size="16"/>恢复</button>
        <template v-else>
          <a v-if="p.status==='published'" :href="blog+'/posts/'+encodeURIComponent(p.id)+'.html'" target="_blank" rel="noopener" title="查看已发布版本" aria-label="查看已发布版本">
            <ExternalLink :size="16" /></a>
          <a :href="'#write/'+encodeURIComponent(p.id)" aria-label="编辑" title="编辑"><PenLine :size="17" /></a>
          <button @click="ask(p)" :disabled="busy" class="danger-icon" aria-label="删除" title="移入回收站"><Trash2 :size="17" /></button>
        </template>
      </div>
    </div>
    <div v-if="!matching.length" class="empty">
      <FileText :size="32" />
      <p>{{ query || filter ? '没有符合条件的文章' : isTrash ? '回收站是空的' : view === 'drafts' ? '还没有保存过草稿' : '写下你的第一篇文章吧' }}</p>
      <button v-if="query || filter" @click="filter='';query=''" class="btn">清除筛选</button>
      <a v-else-if="!isTrash" href="#write" class="btn">开始写作</a>
    </div>
  </div>
  <dialog ref="dialog" aria-labelledby="dialog-title">
    <button class="close" aria-label="取消" @click="dialog.close()"><X :size="18" /></button>
    <h2 id="dialog-title">{{ isTrash ? '恢复文章？' : '移入回收站？' }}</h2>
    <p>《{{ candidate?.title || '未命名草稿' }}》</p>
    <p>{{ isTrash ? '文章将恢复到删除前的状态。' : '本地博客将不再显示这篇文章。你可以在回收站恢复文章和草稿。' }}</p>
    <div class="dialog-actions">
      <button class="btn" @click="dialog.close()">取消</button>
      <button class="btn" :class="isTrash ? 'primary' : 'danger'" @click="move">{{ isTrash ? '确认恢复' : '移入回收站' }}</button>
    </div>
  </dialog>
</template>
