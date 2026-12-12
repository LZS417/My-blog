<script setup>
import { ref } from 'vue'
import { ImagePlus, RefreshCw, X } from 'lucide-vue-next'
import { upload } from './api'
const props = defineProps({ modelValue: String, label: String, optional: Boolean })
const emit = defineEmits(['update:modelValue','error','uploading'])
const input = ref()
const pending = ref(false)
async function select(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file || pending.value) return
  pending.value = true
  emit('uploading', true)
  try { emit('update:modelValue', await upload(file)) }
  catch (e) { emit('error', e.message) }
  finally { pending.value = false; emit('uploading', false) }
}
</script>
<template>
  <div class="image-field">
    <input type="file" ref="input" hidden accept="image/png,image/jpeg,image/webp,image/gif" :aria-label="'上传'+label" @change="select" />
    <button class="image-target" :class="{filled:modelValue}" type="button" :disabled="pending" @click="input.click()">
      <img v-if="modelValue?.startsWith('/images/')" :src="modelValue" alt="" />
      <span><RefreshCw v-if="modelValue" :size="15" /><ImagePlus v-else :size="22" />
        {{ pending ? '正在上传…' : (modelValue ? '更换' : '上传') + label }}</span>
    </button>
    <button type="button" class="remove-image" v-if="optional && modelValue" :aria-label="'移除'+label" @click="emit('update:modelValue','')"><X :size="14" /></button>
  </div>
</template>
