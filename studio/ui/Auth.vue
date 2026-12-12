<script setup>
import { computed, nextTick, ref } from 'vue'
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-vue-next'
import { request } from './api'

const props = defineProps({ setup: Boolean, siteName: String, home: String })
const emit = defineEmits(['authenticated'])
const registration = ref(false)
const creating = computed(() => props.setup || registration.value)
const username = ref('')
const password = ref('')
const confirmation = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')
const invalid = ref('')
const form = ref()

function clearError() {
  invalid.value = ''
  error.value = ''
}

function switchMode() {
  if (props.setup || busy.value) return
  registration.value = !registration.value
  visible.value = false
  password.value = confirmation.value = ''
  clearError()
  nextTick(() => form.value.elements.username.focus())
}

function reject(field, message) {
  invalid.value = field
  error.value = message
  form.value.elements[field].focus()
}

async function submit() {
  if (busy.value) return
  clearError()
  const name = username.value.trim()
  if (!/^[\p{Script=Han}a-zA-Z0-9_-]{2,24}$/u.test(name)) {
    return reject('username', '用户名需要 2 至 24 位，只能使用中文、英文字母、数字、下划线或短横线。')
  }
  if ([...password.value].length < 8 || [...password.value].length > 128) {
    return reject('password', '密码长度应为 8 至 128 个字符。')
  }
  if (creating.value && confirmation.value !== password.value) {
    return reject('confirmation', '两次输入的密码不一致，请重新确认。')
  }
  busy.value = true
  try {
    const result = await request(creating.value ? 'register' : 'login', {
      username: name, password: password.value, setup: props.setup,
    })
    password.value = confirmation.value = ''
    emit('authenticated', result)
  } catch (err) {
    error.value = err.message || '操作未完成，请稍后再试。'
    visible.value = false
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="auth">
    <div class="scene"><img :src="'/welcome.webp'" alt="" /></div>
    <section class="account" aria-labelledby="auth-title">
      <a class="back" :href="home"><ArrowLeft :size="16" />返回博客</a>
      <form ref="form" :aria-busy="busy" @submit.prevent="submit" @input="clearError" novalidate>
        <div class="logo">
          <img :src="'/signal.svg'" width="42" height="35" alt="" />
          <span>{{ siteName || '山间信号' }}</span>
        </div>
        <h1 id="auth-title">{{ setup ? '创建站主账号' : creating ? '注册新账号' : '登录写作后台' }}</h1>
        <p v-if="setup">首个账号将接管原博客和已有文章。以后注册的用户会拥有各自独立的博客。</p>
        <p v-else-if="creating">注册后，你会拥有独立的博客、文章和个人资料。</p>
        <p v-else>欢迎回来，登录后继续写作。</p>

        <label for="username">用户名<small v-if="creating">英文不区分大小写</small></label>
        <div class="input-wrap" :class="{ invalid: invalid === 'username' }">
          <UserRound :size="18" aria-hidden="true" />
          <input v-model="username" id="username" name="username" required autocomplete="username"
            :placeholder="creating ? '2 至 24 位，支持中文和英文' : '请输入用户名'"
            autocapitalize="none" :spellcheck="false" :readonly="busy" :aria-invalid="invalid === 'username'" />
        </div>

        <label for="password">密码</label>
        <div class="input-wrap" :class="{ invalid: invalid === 'password' }">
          <LockKeyhole :size="18" aria-hidden="true" />
          <input v-model="password" id="password" name="password" :type="visible ? 'text' : 'password'"
            :autocomplete="creating ? 'new-password' : 'current-password'" required
            :placeholder="creating ? '8 至 128 个字符' : '请输入密码'"
            :readonly="busy" :aria-invalid="invalid === 'password'" />
          <button type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible">
            <EyeOff v-if="visible" :size="18" /><Eye v-else :size="18" />
          </button>
        </div>
        <template v-if="creating">
          <label for="confirmation">确认密码</label>
          <div class="input-wrap" :class="{ invalid: invalid === 'confirmation' }">
            <LockKeyhole :size="18" aria-hidden="true" />
            <input v-model="confirmation" id="confirmation" name="confirmation" :type="visible ? 'text' : 'password'"
              autocomplete="new-password" placeholder="请再次输入密码" required
              :readonly="busy" :aria-invalid="invalid === 'confirmation'" />
          </div>
        </template>
        <div v-if="error" class="auth-error" role="alert"><CircleAlert :size="16" />{{ error }}</div>
        <button type="submit" class="btn primary submit" :disabled="busy">
          {{ busy ? '请稍候…' : setup ? '创建站主账号' : creating ? '注册并登录' : '登录' }}
          <ArrowRight v-if="!busy" :size="18" />
        </button>
        <div v-if="!setup" class="switch">
          {{ creating ? '已有账号？' : '还没有账号？' }}
          <button type="button" :disabled="busy" @click="switchMode">{{ creating ? '返回登录' : '注册新账号' }}</button>
        </div>
      </form>
    </section>
  </main>
</template>

<style scoped>
.auth { min-height: 100vh; min-height: 100dvh; display: grid; grid-template-columns: minmax(0, 1fr) clamp(480px, 45%, 770px); background: white; }
.scene { background: #b9dbf1; position: relative; }
.scene img { position: absolute; width: 100%; height: 100%; object-fit: cover; object-position: 88% 50%; }
.account { display: flex; flex-direction: column; padding: 28px clamp(36px, 5vw, 90px) 58px; }
.back, .logo, .input-wrap, .auth-error { display: flex; align-items: center; gap: 9px; }
.back { align-self: flex-end; font-size: 14px; color: var(--sub); }
.back:hover { color: var(--blue); }
form { margin: auto; width: min(100%, 390px); padding-top: 26px; }
.logo { font-weight: 750; font-size: 21px; margin-bottom: 29px; overflow-wrap: anywhere; }
.logo img { flex-shrink: 0; }
h1 { font-size: clamp(26px, 2.25vw, 34px); line-height: 1.4; }
p { margin: 9px 0 26px; color: var(--sub); line-height: 1.75; font-size: 14px; }
label { display: block; margin: 17px 0 7px; font-weight: 600; font-size: 14px; }
small { margin-left: 10px; font-weight: 400; color: var(--sub); }
.input-wrap { height: 48px; padding-left: 14px; color: var(--muted); border: 1px solid #d4dfed; border-radius: 10px; background: #fff; }
.input-wrap:focus-within { border-color: #67a3ef; box-shadow: 0 0 0 3px var(--tint); color: var(--blue); }
.input-wrap.invalid { border-color: #cc514b; }
input { flex: 1; width: 0; min-width: 0; outline: none; border: 0; height: 100%; border-radius: 10px; color: var(--ink); background: transparent; padding: 0 9px 0 2px; }
input::placeholder { color: #8293a8; font-size: 14px; }
.input-wrap button { height: 100%; width: 44px; display: grid; place-items: center; }
.auth-error { margin-top: 15px; color: #b63630; font-size: 14px; }
.submit { margin-top: 25px; height: 47px; width: 100%; font-size: 16px; gap: 10px; }
.switch { margin-top: 20px; text-align: center; font-size: 14px; color: var(--sub); }
.switch button { font-weight: 600; color: var(--blue); padding: 4px; }
.switch button:hover { text-decoration: underline; text-underline-offset: 4px; }
@media (max-width: 830px) {
  .auth { display: flex; flex-direction: column; }
  .scene { height: clamp(105px, 23vh, 210px); }
  .scene img { object-position: 84% 52%; }
  .account { padding: 21px clamp(21px, 6vw, 46px) 35px; position: relative; }
  .back { position: absolute; top: 27px; right: clamp(21px, 6vw, 46px); }
  form { padding-top: 0; }
  .logo { margin: 0 105px 22px 0; font-size: 18px; gap: 6px; }
  .logo img { width: 34px; }
  input { font-size: 16px; }
  p { margin-bottom: 19px; }
}
@media (max-width: 830px) and (max-height: 720px) {
  .scene { height: 95px; }
  .logo { margin-bottom: 12px; }
  label { margin-top: 12px; }
}
</style>
