<template>
  <div class="gemini-cred space-y-3">
    <div class="alert text-sm" style="background: var(--warn-soft, #fef3c7); color: var(--warn, #b45309); border-color: var(--warn, #d97706)">{{ t('gemini.deletePaymentNote') }}</div>
    <div class="form-group">
      <label>{{ t('gemini.modeLabel') }}</label>
      <div class="recharge-mode-switch flex">
        <button type="button" class="recharge-mode-btn" :class="{ 'recharge-mode-btn--active': mode === 'cookie' }"
                :aria-pressed="mode === 'cookie'" :disabled="loggingIn" @click="switchMode('cookie')">{{ t('gemini.modeCookie') }}</button>
        <button type="button" class="recharge-mode-btn" :class="{ 'recharge-mode-btn--active': mode === 'login' }"
                :aria-pressed="mode === 'login'" :disabled="loggingIn" @click="switchMode('login')">{{ t('gemini.modeLogin') }}</button>
      </div>
    </div>

    <div v-if="mode === 'cookie'" class="form-group">
      <label for="gemini-cookie">{{ t('gemini.cookieLabel') }}</label>
      <textarea id="gemini-cookie" :value="modelValue" rows="5" class="work-input input h-32 font-mono text-xs"
                spellcheck="false" autocomplete="off" :placeholder="t('gemini.cookiePlaceholder')"
                @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)" />
      <p class="session-input-hint text-xs text-subtle">{{ t('gemini.cookieHint') }}</p>
    </div>

    <div v-else class="form-group space-y-2">
      <label for="gemini-login-email">{{ t('gemini.loginEmail') }}</label>
      <input id="gemini-login-email" v-model="email" class="work-input input" autocomplete="off"
             :placeholder="t('gemini.loginEmailPlaceholder')" :disabled="loggingIn" @input="onCredsInput" />
      <label for="gemini-login-password">{{ t('gemini.loginPassword') }}</label>
      <input id="gemini-login-password" v-model="password" class="work-input input" type="password" autocomplete="new-password"
             :placeholder="t('gemini.loginPasswordPlaceholder')" :disabled="loggingIn" @input="onCredsInput" />
      <label for="gemini-login-totp">{{ t('gemini.loginTotp') }}</label>
      <input id="gemini-login-totp" v-model="totp" class="work-input input" autocomplete="off"
             :placeholder="t('gemini.loginTotpPlaceholder')" :disabled="loggingIn" @input="onCredsInput" />
      <button type="button" class="btn-secondary w-full" :disabled="loggingIn || !email.includes('@') || !password" @click="login">
        <span v-if="!loggingIn">{{ t('gemini.loginBtn') }}</span>
        <span v-else class="flex items-center justify-center gap-2"><span class="spinner"></span>{{ t('gemini.loggingIn') }}</span>
      </button>
      <p v-if="loginDone" class="text-xs text-good">✓ {{ t('gemini.loginDone') }}</p>
      <p v-if="loginError" class="text-xs text-err">{{ loginError }}</p>
      <p class="session-input-hint text-xs text-subtle">{{ t('gemini.loginHint') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { cookieFromLoginResponse, geminiLoginError, type GeminiMode } from '../lib/gemini-login'

// Gemini 兑换凭据：① 粘贴 cookie JSON ② 账号密码登录换 cookie（卡台服务端登录，1-2 分钟）。
// modelValue 就是最终凭据（cookie 串）；切换方式一律清空，避免两种来源串台。
// 账号/密码/TOTP 只在本组件内存里，不 emit 出去、不进存储。
const props = defineProps<{ modelValue: string; mode: GeminiMode; redemptionToken: string; deviceId: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:mode': [value: GeminiMode] }>()
const { t } = useI18n({ useScope: 'global' })

const email = ref('')
const password = ref('')
const totp = ref('')
const loggingIn = ref(false)
const loginDone = ref(false)
const loginError = ref('')
let aborter: AbortController | null = null
const LOGIN_TIMEOUT_MS = 200_000 // 卡台登录可能 1-2 分钟，本站代理超时 180s

function switchMode(next: GeminiMode) {
  if (next === props.mode) return
  emit('update:mode', next)
  emit('update:modelValue', '')
  password.value = ''
  totp.value = ''
  loginDone.value = false
  loginError.value = ''
}

function onCredsInput() {
  // 改了账号信息，之前登录拿到的 cookie 就不再对应，作废。
  if (loginDone.value || props.modelValue) emit('update:modelValue', '')
  loginDone.value = false
  loginError.value = ''
}

async function login() {
  const mail = email.value.trim()
  if (!mail.includes('@') || !password.value) {
    loginError.value = t('gemini.loginNeedCreds')
    return
  }
  loggingIn.value = true
  loginDone.value = false
  loginError.value = ''
  emit('update:modelValue', '')
  aborter = new AbortController()
  const timer = setTimeout(() => aborter?.abort(), LOGIN_TIMEOUT_MS)
  let status = 0
  let data: any = null
  try {
    const r = await fetch('/api/v1/public/cdk/gemini-login', {
      method: 'POST',
      credentials: 'include',
      signal: aborter.signal,
      headers: { 'Content-Type': 'application/json', 'X-Redemption-Device': props.deviceId },
      body: JSON.stringify({ redemption_token: props.redemptionToken, email: mail, password: password.value, totp: totp.value.trim() }),
    })
    status = r.status
    try { data = await r.json() } catch { data = null }
    const cookie = r.ok && (typeof data?.code !== 'number' || data.code === 0) ? cookieFromLoginResponse(data) : ''
    if (cookie) {
      emit('update:modelValue', cookie)
      loginDone.value = true
      password.value = ''
      return
    }
    if (r.ok) status = 500
  } catch {
    status = 0
  } finally {
    clearTimeout(timer)
    aborter = null
    loggingIn.value = false
  }
  const e = geminiLoginError(status, data)
  loginError.value = e.msg || t(e.key)
}

onUnmounted(() => aborter?.abort())
</script>
