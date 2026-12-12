<script setup>
import { reactive, ref, watch } from 'vue'
import { Save } from 'lucide-vue-next'
import ImageField from './ImageField.vue'
import { request } from './api'
const props = defineProps({ initial: Object })
const emit = defineEmits(['saved','error','busy','dirty'])
const form = reactive({ ...props.initial })
const pending = ref(0)
const saving = ref(false)
watch(form, () => emit('dirty', true), { flush: 'sync' })
async function save() {
  if (pending.value || saving.value) return
  saving.value = true
  emit('busy', true)
  try {
    const saved = await request('profile', form)
    Object.assign(form, saved)
    emit('saved', saved)
  } catch (e) { emit('error', e.message) }
  finally { saving.value = false; emit('busy', false) }
}
</script>
<template>
  <form class="panel profile" @submit.prevent="save">
    <fieldset :disabled="saving">
      <div class="profile-images">
        <div><div class="field-title">个人头像</div>
          <ImageField label="头像" v-model="form.avatar" @error="emit('error',$event)" @uploading="pending+=$event?1:-1" />
        </div>
        <div><div class="field-title">首页横幅</div>
          <ImageField label="横幅" v-model="form.banner" @error="emit('error',$event)" @uploading="pending+=$event?1:-1" />
        </div>
      </div>
      <div class="two-fields">
        <label>站点名称<input v-model="form.name" required maxlength="24" /></label>
        <label>作者昵称<input v-model="form.author" required maxlength="20" /></label>
      </div>
      <label>个人简介<input v-model="form.bio" maxlength="90" /></label>
      <label>首页介绍<input v-model="form.intro" maxlength="100" /></label>
      <label>GitHub 主页（可选）<input v-model="form.github" type="url" placeholder="https://github.com/用户名" /></label>
      <button type="submit" class="btn primary" :disabled="saving || pending > 0"><Save :size="16" />{{saving ? '保存中…':'保存资料'}}</button>
    </fieldset>
  </form>
</template>
