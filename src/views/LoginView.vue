<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchCurrentAgreement } from '../api/agreement'
import {
  checkScanLoginStatus,
  fetchScanLoginQr,
  loginWithPassword,
  loginWithSms,
  sendLoginSmsCode
} from '../api/auth'

const router = useRouter()
const loginModes = [
  {
    id: 'password',
    label: '账号+密码'
  },
  {
    id: 'sms',
    label: '手机号+验证码'
  },
  {
    id: 'qrcode',
    label: '星返扫二维码'
  }
]

const modeText = {
  password: {
    subtitle: '请输入账号和密码进入系统',
    submitText: '立即登录'
  },
  sms: {
    subtitle: '请输入手机号和验证码登录',
    submitText: '验证并登录'
  },
  qrcode: {
    subtitle: '请使用星返APP扫码完成登录',
    submitText: '已扫码，进入系统'
  }
}

const activeMode = ref('password')
const isSubmitting = ref(false)
const isSendingCode = ref(false)
const sendCodeCountdown = ref(0)
const showPassword = ref(false)
const submitError = ref('')
const submitHint = ref('')
const isCheckingQrStatus = ref(false)
const agreementCache = reactive({
  user: null,
  privacy: null
})
let countdownTimer = null
let qrPollingTimer = null

const form = reactive({
  account: '',
  password: '',
  mobile: '',
  smsCode: '',
  remember: true
})

const agreementDialog = reactive({
  open: false,
  type: 'user',
  loading: false,
  error: '',
  agreement: null
})

const qrState = reactive({
  imageUrl: '',
  ticket: '',
  pollToken: '',
  expiresText: '',
  hint: '请使用星返APP扫码登录',
  loading: false
})

const currentModeText = computed(() => modeText[activeMode.value])
const agreementDialogTitle = computed(() => {
  if (agreementDialog.type === 'privacy') {
    return '隐私政策'
  }

  return '用户协议'
})
const agreementHtml = computed(() => {
  const content = String(agreementDialog.agreement?.content || '').trim()

  if (!content) {
    return ''
  }

  if (/<[a-z][\s\S]*>/i.test(content)) {
    return content
  }

  return escapeHtml(content).replace(/\r?\n/g, '<br>')
})
const canSendSmsCode = computed(() => {
  return /^1\d{10}$/.test(form.mobile.trim()) && !isSendingCode.value && sendCodeCountdown.value === 0
})

const canSubmit = computed(() => {
  if (activeMode.value === 'password') {
    return Boolean(form.account.trim() && form.password.trim())
  }

  if (activeMode.value === 'sms') {
    return /^1\d{10}$/.test(form.mobile.trim()) && Boolean(form.smsCode.trim())
  }

  return Boolean(qrState.imageUrl)
})

const sendCodeText = computed(() => {
  if (isSendingCode.value) {
    return '发送中...'
  }

  if (sendCodeCountdown.value > 0) {
    return `${sendCodeCountdown.value}s后重发`
  }

  return '获取验证码'
})

watch(activeMode, async (mode) => {
  submitError.value = ''
  submitHint.value = ''

  if (mode !== 'qrcode') {
    clearQrPolling()
  }

  if (mode === 'qrcode' && !qrState.imageUrl) {
    await loadQrCode()
  }
})

watch(
  () => agreementDialog.open,
  (open) => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = open ? 'hidden' : ''
    }

    if (typeof window !== 'undefined') {
      if (open) {
        window.addEventListener('keydown', handleAgreementKeydown)
      } else {
        window.removeEventListener('keydown', handleAgreementKeydown)
      }
    }
  }
)

onBeforeUnmount(() => {
  clearCountdown()
  clearQrPolling()
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleAgreementKeydown)
  }
})

function clearCountdown() {
  if (countdownTimer) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function clearQrPolling() {
  if (qrPollingTimer) {
    window.clearInterval(qrPollingTimer)
    qrPollingTimer = null
  }
}

function startCountdown(seconds) {
  clearCountdown()
  sendCodeCountdown.value = seconds

  countdownTimer = window.setInterval(() => {
    if (sendCodeCountdown.value <= 1) {
      clearCountdown()
      sendCodeCountdown.value = 0
      return
    }

    sendCodeCountdown.value -= 1
  }, 1000)
}

async function loadQrCode() {
  submitError.value = ''
  submitHint.value = ''
  qrState.loading = true
  clearQrPolling()

  try {
    const result = await fetchScanLoginQr()
    qrState.imageUrl = result.qrImageUrl
    qrState.ticket = result.ticket
    qrState.pollToken = result.pollToken
    qrState.expiresText = result.expiresText
    qrState.hint = result.hint
    startQrPolling()
  } catch {
    submitError.value = '二维码加载失败，请稍后重试'
  } finally {
    qrState.loading = false
  }
}

function startQrPolling() {
  clearQrPolling()

  if (!qrState.ticket || !qrState.pollToken) {
    return
  }

  qrPollingTimer = window.setInterval(() => {
    void pollQrStatus(false)
  }, 2000)
}

function getErrorMessage(error, fallback) {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  return fallback
}

function escapeHtml(content) {
  return content
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function closeAgreementDialog() {
  agreementDialog.open = false
}

function handleAgreementKeydown(event) {
  if (event.key === 'Escape') {
    closeAgreementDialog()
  }
}

async function openAgreementDialog(type) {
  const normalizedType = type === 'privacy' ? 'privacy' : 'user'
  agreementDialog.open = true
  agreementDialog.type = normalizedType
  agreementDialog.error = ''

  if (agreementCache[normalizedType]) {
    agreementDialog.agreement = agreementCache[normalizedType]
    agreementDialog.loading = false
    return
  }

  agreementDialog.loading = true
  agreementDialog.agreement = null

  try {
    const agreement = await fetchCurrentAgreement(normalizedType)
    agreementCache[normalizedType] = agreement

    if (agreementDialog.type === normalizedType) {
      agreementDialog.agreement = agreement
    }
  } catch (error) {
    if (agreementDialog.type === normalizedType) {
      agreementDialog.error = getErrorMessage(error, '协议内容加载失败，请稍后重试')
    }
  } finally {
    if (agreementDialog.type === normalizedType) {
      agreementDialog.loading = false
    }
  }
}

function retryAgreementLoad() {
  void openAgreementDialog(agreementDialog.type)
}

function applyQrStatus(result) {
  if (!result) {
    return
  }

  qrState.expiresText = result.expiresText || qrState.expiresText
  qrState.hint = result.hint || qrState.hint

  if (result.status === 'scanned') {
    submitHint.value = '已扫码，请在星返APP中确认登录'
    return
  }

  if (result.status === 'expired') {
    clearQrPolling()
    submitHint.value = ''
    submitError.value = '二维码已过期，请刷新后重试'
    return
  }

  if (result.auth?.token) {
    clearQrPolling()
    submitHint.value = ''
    router.push('/transfer')
  }
}

async function pollQrStatus(showError) {
  if (
    activeMode.value !== 'qrcode' ||
    !qrState.ticket ||
    !qrState.pollToken ||
    isCheckingQrStatus.value
  ) {
    return null
  }

  isCheckingQrStatus.value = true

  try {
    const result = await checkScanLoginStatus(qrState.ticket, qrState.pollToken, form.remember)
    applyQrStatus(result)
    return result
  } catch (error) {
    if (showError) {
      submitError.value = getErrorMessage(error, '扫码登录状态确认失败，请稍后重试')
    }
    return null
  } finally {
    isCheckingQrStatus.value = false
  }
}

async function handleSendCode() {
  submitError.value = ''
  submitHint.value = ''

  if (!/^1\d{10}$/.test(form.mobile.trim())) {
    submitError.value = '请输入正确的手机号'
    return
  }

  isSendingCode.value = true

  try {
    const result = await sendLoginSmsCode({
      mobile: form.mobile.trim()
    })

    startCountdown(result.retryAfter || 60)
    submitHint.value = result.debugCode
      ? `开发环境验证码：${result.debugCode}`
      : result.message || '验证码已发送，请注意查收'
  } catch (error) {
    submitError.value = getErrorMessage(error, '验证码发送失败，请稍后重试')
  } finally {
    isSendingCode.value = false
  }
}

async function handlePasswordLogin() {
  if (!form.account.trim()) {
    submitError.value = '请输入账号或手机号'
    return
  }

  if (!form.password.trim()) {
    submitError.value = '请输入登录密码'
    return
  }

  isSubmitting.value = true

  try {
    await loginWithPassword({
      account: form.account.trim(),
      password: form.password,
      remember: form.remember
    })

    router.push('/transfer')
  } catch (error) {
    submitError.value = getErrorMessage(error, '登录失败，请检查账号或密码')
  } finally {
    isSubmitting.value = false
  }
}

async function handleSmsLogin() {
  if (!/^1\d{10}$/.test(form.mobile.trim())) {
    submitError.value = '请输入正确的手机号'
    return
  }

  if (!form.smsCode.trim()) {
    submitError.value = '请输入验证码'
    return
  }

  isSubmitting.value = true

  try {
    await loginWithSms({
      mobile: form.mobile.trim(),
      smsCode: form.smsCode.trim(),
      remember: form.remember
    })

    router.push('/transfer')
  } catch (error) {
    submitError.value = getErrorMessage(error, '验证码校验失败，请稍后重试')
  } finally {
    isSubmitting.value = false
  }
}

async function handleQrLogin() {
  if (!qrState.ticket) {
    await loadQrCode()
  }

  if (!qrState.ticket) {
    submitError.value = '二维码未生成，请刷新后重试'
    return
  }

  const result = await pollQrStatus(true)
  if (!result) {
    return
  }

  if (!result.auth?.token && result.status !== 'expired') {
    submitError.value = '请先使用星返APP扫码并确认登录'
  }
}

async function handleSubmit() {
  submitError.value = ''

  if (activeMode.value === 'password') {
    await handlePasswordLogin()
    return
  }

  if (activeMode.value === 'sms') {
    await handleSmsLogin()
    return
  }

  await handleQrLogin()
}
</script>

<template>
  <main class="login-page">
    <section class="login-shell">
      <div class="login-brand">
        <div class="brand-top">
          <div class="brand-mark">
            <span class="mark-ring"></span>
            <span class="mark-core"></span>
          </div>
          <div>
            <p class="brand-kicker">xingfan</p>
            <h1>星返PC端转链工具</h1>
          </div>
        </div>

        <div class="brand-copy">
          <strong>简单，高效，便捷，好用</strong>
        </div>

        <div class="brand-grid">
          <article class="brand-card accent">
            <span>01</span>
            <strong>批量转链</strong>
            <p>登录成功后可快速进行链接转换，收益自动同步星返账号</p>
          </article>
          <article class="brand-card">
            <span>02</span>
            <strong>短链生成</strong>
            <p>可把长推广链接转换为星返短链，防转链，锁收益，文案也更简洁</p>
          </article>
          <article class="brand-card">
            <span>03</span>
            <strong>更多功能扩展中...</strong>
            <p>我们会持续增加推广工具，助力推广，预祝大家收益满满</p>
          </article>
        </div>
      </div>

      <section class="login-panel">
        <div class="panel-badge">Login</div>
        <h2>欢迎登录</h2>
        <p class="panel-subtitle">{{ currentModeText.subtitle }}</p>

        <div class="mode-tabs" role="tablist" aria-label="登录方式">
          <button
            v-for="mode in loginModes"
            :key="mode.id"
            type="button"
            class="mode-tab"
            :class="{ active: activeMode === mode.id }"
            @click="activeMode = mode.id"
          >
            {{ mode.label }}
          </button>
        </div>

        <form class="login-form" @submit.prevent="handleSubmit">
          <template v-if="activeMode === 'password'">
            <label class="field">
              <span>账号</span>
              <input
                v-model="form.account"
                type="text"
                autocomplete="username"
                placeholder="请输入账号 / 手机号"
              />
            </label>

            <label class="field">
              <span>密码</span>
              <div class="password-wrap">
                <input
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="请输入登录密码"
                />
                <button
                  type="button"
                  class="toggle-password"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? '隐藏' : '显示' }}
                </button>
              </div>
            </label>
          </template>

          <template v-else-if="activeMode === 'sms'">
            <label class="field">
              <span>手机号</span>
              <input
                v-model="form.mobile"
                type="tel"
                inputmode="numeric"
                maxlength="11"
                autocomplete="tel"
                placeholder="请输入手机号"
              />
            </label>

            <label class="field">
              <span>验证码</span>
              <div class="input-action">
                <input
                  v-model="form.smsCode"
                  type="text"
                  inputmode="numeric"
                  maxlength="6"
                  autocomplete="one-time-code"
                  placeholder="请输入短信验证码"
                />
                <button
                  type="button"
                  class="inline-action"
                  :disabled="!canSendSmsCode"
                  @click="handleSendCode"
                >
                  {{ sendCodeText }}
                </button>
              </div>
            </label>
          </template>

          <template v-else>
            <div class="qr-login-box">
              <div class="qr-card">
                <div class="qr-image-box">
                  <span v-if="qrState.loading" class="qr-loading">二维码生成中...</span>
                  <img
                    v-else-if="qrState.imageUrl"
                    :src="qrState.imageUrl"
                    alt="星返扫码登录二维码"
                    class="qr-image"
                  />
                  <span v-else class="qr-loading">点击刷新二维码</span>
                </div>

                <div class="qr-card-body">
                  <p class="qr-title">星返APP扫码登录</p>
                  <p class="qr-tip">{{ qrState.hint }}</p>

                  <div class="qr-meta">
                    <span>{{ qrState.expiresText || '二维码有效期以服务端返回为准' }}</span>
                    <button
                      type="button"
                      class="helper-link qr-refresh"
                      :disabled="qrState.loading"
                      @click="loadQrCode"
                    >
                      {{ qrState.loading ? '生成中...' : '刷新二维码' }}
                    </button>
                  </div>
                </div>
              </div>

              <div class="qr-steps">
                <article class="qr-step">
                  <span>1</span>
                  <p>打开星返APP并进入扫码入口</p>
                </article>
                <article class="qr-step">
                  <span>2</span>
                  <p>扫描页面二维码，确认本次登录</p>
                </article>
                <article class="qr-step">
                  <span>3</span>
                  <p>扫码完成后即可进入转链工作台</p>
                </article>
              </div>

              <label class="remember-box remember-inline">
                <input v-model="form.remember" type="checkbox" />
                <span>记住登录状态</span>
              </label>
            </div>
          </template>

          <div v-if="activeMode !== 'qrcode'" class="form-row">
            <label class="remember-box">
              <input v-model="form.remember" type="checkbox" />
              <span>记住登录状态</span>
            </label>

            <a href="javascript:void(0)" class="helper-link">
              {{ activeMode === 'password' ? '忘记密码' : '收不到验证码' }}
            </a>
          </div>

          <p v-if="submitError" class="submit-error">{{ submitError }}</p>
          <p v-else-if="submitHint" class="submit-hint">{{ submitHint }}</p>

          <button
            type="submit"
            class="submit-button"
            :disabled="isSubmitting || !canSubmit"
          >
            {{ isSubmitting ? '登录中...' : currentModeText.submitText }}
          </button>

          <p class="agreement-text">
            登录即表示您同意
            <button type="button" class="agreement-link" @click="openAgreementDialog('user')">
              《用户协议》
            </button>
            与
            <button type="button" class="agreement-link" @click="openAgreementDialog('privacy')">
              《隐私政策》
            </button>
          </p>
        </form>
      </section>
    </section>

    <Teleport to="body">
      <div
        v-if="agreementDialog.open"
        class="agreement-overlay"
        @click.self="closeAgreementDialog"
      >
        <section
          class="agreement-modal"
          role="dialog"
          aria-modal="true"
          :aria-label="agreementDialogTitle"
        >
          <header class="agreement-modal-head">
            <div class="agreement-modal-copy">
              <span class="agreement-badge">{{ agreementDialog.agreement?.typeName || '协议详情' }}</span>
              <h3>{{ agreementDialog.agreement?.title || agreementDialogTitle }}</h3>
            </div>

            <button type="button" class="agreement-close" @click="closeAgreementDialog">
              关闭
            </button>
          </header>

          <div
            v-if="
              agreementDialog.agreement?.version ||
              agreementDialog.agreement?.publishedAt ||
              agreementDialog.agreement?.effectiveTime
            "
            class="agreement-meta"
          >
            <span v-if="agreementDialog.agreement?.version">
              版本：{{ agreementDialog.agreement.version }}
            </span>
            <span v-if="agreementDialog.agreement?.publishedAt">
              发布时间：{{ agreementDialog.agreement.publishedAt }}
            </span>
            <span
              v-else-if="agreementDialog.agreement?.effectiveTime"
            >
              生效时间：{{ agreementDialog.agreement.effectiveTime }}
            </span>
          </div>

          <p
            v-if="!agreementDialog.loading && !agreementDialog.error && agreementDialog.agreement?.summary"
            class="agreement-summary"
          >
            {{ agreementDialog.agreement.summary }}
          </p>

          <div v-if="agreementDialog.loading" class="agreement-state">
            协议内容加载中...
          </div>

          <div v-else-if="agreementDialog.error" class="agreement-state error">
            <p>{{ agreementDialog.error }}</p>
            <button type="button" class="agreement-retry" @click="retryAgreementLoad">
              重新加载
            </button>
          </div>

          <article
            v-else
            class="agreement-content"
            v-html="agreementHtml"
          ></article>
        </section>
      </div>
    </Teleport>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 30px 20px;
}

.login-shell {
  width: min(1320px, 100%);
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(420px, 480px);
  gap: 26px;
  align-items: stretch;
}

.login-brand,
.login-panel {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(225, 232, 243, 0.95);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 32px 70px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(20px);
}

.login-brand {
  padding: 42px;
  background:
    radial-gradient(circle at 15% 18%, rgba(255, 201, 31, 0.22), transparent 28%),
    radial-gradient(circle at 82% 24%, rgba(96, 165, 250, 0.18), transparent 22%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.96), rgba(244, 247, 253, 0.9));
}

.login-brand::after {
  content: '';
  position: absolute;
  inset: auto -10% -18% 25%;
  height: 280px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 207, 51, 0.18), rgba(96, 165, 250, 0.06));
  filter: blur(18px);
}

.brand-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 18px;
}

.brand-mark {
  position: relative;
  width: 70px;
  height: 70px;
  flex: 0 0 auto;
}

.mark-ring,
.mark-core {
  position: absolute;
  border-radius: 22px;
  transform: rotate(10deg);
}

.mark-ring {
  inset: 0;
  background: linear-gradient(145deg, #ffd449, #ffbf0f);
  box-shadow: 0 16px 28px rgba(255, 191, 15, 0.28);
}

.mark-core {
  inset: 16px;
  background: linear-gradient(145deg, #202734, #374151);
}

.brand-kicker {
  margin: 0 0 8px;
  color: #7b8799;
  font-size: 13px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.brand-top h1 {
  margin: 0;
  color: #182131;
  font-size: 34px;
  line-height: 1.15;
}

.brand-copy {
  position: relative;
  z-index: 1;
  max-width: 640px;
  margin-top: 38px;
}

.brand-copy strong {
  display: block;
  color: #1d2737;
  font-size: 28px;
  line-height: 1.35;
}

.brand-copy p {
  margin: 16px 0 0;
  color: #64748b;
  font-size: 16px;
  line-height: 1.8;
}

.brand-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 36px;
}

.brand-card {
  min-height: 170px;
  padding: 22px 20px;
  border: 1px solid rgba(225, 232, 243, 0.95);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.8);
}

.brand-card.accent {
  background: linear-gradient(180deg, rgba(255, 245, 214, 0.94), rgba(255, 255, 255, 0.84));
  border-color: rgba(255, 208, 94, 0.65);
}

.brand-card span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 42px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: #f3f6fb;
  color: #5d6677;
  font-size: 13px;
  font-weight: 700;
}

.brand-card strong {
  display: block;
  margin-top: 18px;
  color: #182131;
  font-size: 19px;
  line-height: 1.4;
}

.brand-card p {
  margin: 12px 0 0;
  color: #6f7b90;
  font-size: 14px;
  line-height: 1.7;
}

.login-panel {
  padding: 34px 34px 30px;
}

.login-panel::before {
  content: '';
  position: absolute;
  top: -88px;
  right: -68px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(96, 165, 250, 0.18), transparent 70%);
}

.panel-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 80px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  background: rgba(255, 203, 16, 0.14);
  color: #d28f00;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.login-panel h2 {
  position: relative;
  z-index: 1;
  margin: 22px 0 10px;
  color: #162032;
  font-size: 34px;
  line-height: 1.15;
}

.panel-subtitle {
  position: relative;
  z-index: 1;
  margin: 0 0 22px;
  color: #7b8799;
  font-size: 15px;
}

.mode-tabs {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 24px;
}

.mode-tab {
  min-height: 48px;
  padding: 0 12px;
  border: 1px solid #dde5f1;
  border-radius: 16px;
  background: rgba(247, 249, 252, 0.95);
  color: #607089;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.25s ease, background 0.25s ease, color 0.25s ease, box-shadow 0.25s ease;
}

.mode-tab.active {
  border-color: rgba(255, 203, 16, 0.88);
  background: linear-gradient(180deg, rgba(255, 236, 170, 0.9), rgba(255, 247, 214, 0.96));
  color: #1b2433;
  box-shadow: 0 12px 24px rgba(255, 203, 16, 0.14);
}

.login-form {
  position: relative;
  z-index: 1;
}

.field {
  display: block;
  margin-bottom: 18px;
}

.field span {
  display: block;
  margin-bottom: 10px;
  color: #1f2937;
  font-size: 15px;
  font-weight: 600;
}

.field input {
  width: 100%;
  height: 56px;
  padding: 0 18px;
  border: 1px solid #dbe3ef;
  border-radius: 16px;
  background: rgba(248, 250, 253, 0.95);
  color: #1b2433;
  font-size: 16px;
  outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
}

.field input:focus {
  border-color: rgba(255, 203, 16, 0.92);
  box-shadow: 0 0 0 4px rgba(255, 203, 16, 0.14);
  background: #ffffff;
}

.field input::placeholder {
  color: #9aa4b5;
}

.input-action {
  display: flex;
  align-items: center;
  gap: 12px;
}

.input-action input {
  flex: 1 1 auto;
}

.inline-action {
  flex: 0 0 auto;
  min-width: 122px;
  height: 56px;
  padding: 0 16px;
  border: 1px solid #ffd55b;
  border-radius: 16px;
  background: rgba(255, 246, 214, 0.98);
  color: #9c6a00;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.inline-action:hover:not(:disabled) {
  transform: translateY(-1px);
}

.inline-action:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.password-wrap {
  position: relative;
}

.password-wrap input {
  padding-right: 78px;
}

.toggle-password {
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  border: 0;
  background: transparent;
  color: #6f7b90;
  font-size: 14px;
  cursor: pointer;
}

.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 2px;
}

.remember-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #5f6a7d;
  font-size: 14px;
}

.remember-box input {
  width: 16px;
  height: 16px;
  accent-color: #ffcb10;
}

.helper-link {
  display: inline-flex;
  align-items: center;
  border: 0;
  padding: 0;
  background: transparent;
  color: #6980aa;
  font-size: 14px;
  cursor: pointer;
}

.submit-error {
  margin: 18px 0 0;
  color: #ef4444;
  font-size: 14px;
}

.submit-hint {
  margin: 18px 0 0;
  color: #2563eb;
  font-size: 14px;
}

.qr-login-box {
  display: grid;
  gap: 16px;
}

.qr-card {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr);
  gap: 18px;
  padding: 18px;
  border: 1px solid rgba(223, 231, 242, 0.96);
  border-radius: 24px;
  background: linear-gradient(180deg, rgba(250, 251, 255, 0.98), rgba(245, 248, 252, 0.92));
}

.qr-image-box {
  display: grid;
  place-items: center;
  min-height: 170px;
  padding: 12px;
  border-radius: 20px;
  background:
    linear-gradient(135deg, rgba(255, 250, 230, 0.9), rgba(255, 255, 255, 0.96)),
    #ffffff;
  box-shadow: inset 0 0 0 1px rgba(232, 238, 246, 0.96);
}

.qr-image {
  width: 100%;
  max-width: 146px;
  height: auto;
  display: block;
}

.qr-loading {
  color: #778499;
  font-size: 14px;
  text-align: center;
  line-height: 1.7;
}

.qr-card-body {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.qr-title {
  margin: 0;
  color: #162032;
  font-size: 20px;
  font-weight: 700;
}

.qr-tip {
  margin: 10px 0 0;
  color: #6e7b90;
  font-size: 14px;
  line-height: 1.75;
}

.qr-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 16px;
  color: #8190a5;
  font-size: 13px;
}

.qr-refresh:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.qr-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.qr-step {
  padding: 14px;
  border: 1px solid rgba(225, 232, 243, 0.94);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.82);
}

.qr-step span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: rgba(255, 203, 16, 0.18);
  color: #9c6a00;
  font-size: 13px;
  font-weight: 700;
}

.qr-step p {
  margin: 10px 0 0;
  color: #66758b;
  font-size: 13px;
  line-height: 1.7;
}

.remember-inline {
  margin-top: 2px;
}

.submit-button {
  width: 100%;
  height: 58px;
  margin-top: 22px;
  border: 1px solid #ffcb10;
  border-radius: 18px;
  background: linear-gradient(180deg, #ffd84e 0%, #ffcb10 100%);
  color: #1b1b1b;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 18px 32px rgba(255, 203, 16, 0.26);
  transition: transform 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease;
}

.submit-button:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 20px 34px rgba(255, 203, 16, 0.32);
}

.submit-button:disabled {
  opacity: 0.68;
  cursor: not-allowed;
  box-shadow: none;
}

.agreement-text {
  margin: 18px 0 0;
  color: #7b8799;
  font-size: 13px;
  line-height: 1.8;
  text-align: center;
}

.agreement-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #5c76a3;
  cursor: pointer;
}

.agreement-link:hover {
  color: #3f5d90;
  text-decoration: underline;
}

.agreement-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.36);
  backdrop-filter: blur(10px);
}

.agreement-modal {
  width: min(880px, 100%);
  max-height: min(88vh, 920px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(223, 231, 242, 0.96);
  border-radius: 26px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(247, 249, 253, 0.98));
  box-shadow: 0 30px 70px rgba(15, 23, 42, 0.18);
}

.agreement-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 26px 18px;
  border-bottom: 1px solid rgba(226, 232, 240, 0.88);
}

.agreement-modal-copy h3 {
  margin: 10px 0 0;
  color: #162032;
  font-size: 26px;
  line-height: 1.3;
}

.agreement-badge {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 203, 16, 0.14);
  color: #a46f00;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.agreement-close,
.agreement-retry {
  min-width: 92px;
  height: 42px;
  border: 1px solid rgba(214, 221, 233, 0.98);
  border-radius: 14px;
  background: #ffffff;
  color: #445166;
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.agreement-close:hover,
.agreement-retry:hover {
  border-color: rgba(255, 203, 16, 0.7);
  box-shadow: 0 12px 24px rgba(148, 163, 184, 0.14);
  transform: translateY(-1px);
}

.agreement-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  padding: 14px 26px 0;
  color: #7a879b;
  font-size: 13px;
}

.agreement-summary {
  margin: 12px 26px 0;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(255, 248, 223, 0.72);
  color: #6f5a12;
  font-size: 14px;
  line-height: 1.8;
}

.agreement-state {
  display: grid;
  place-items: center;
  gap: 14px;
  min-height: 260px;
  padding: 28px;
  color: #6e7b90;
  font-size: 15px;
  text-align: center;
}

.agreement-state.error {
  color: #c2410c;
}

.agreement-state.error p {
  margin: 0;
}

.agreement-content {
  flex: 1;
  overflow: auto;
  padding: 22px 26px 28px;
  color: #2f3b4d;
  font-size: 15px;
  line-height: 1.9;
}

.agreement-content :deep(h1),
.agreement-content :deep(h2),
.agreement-content :deep(h3),
.agreement-content :deep(h4) {
  margin: 0 0 16px;
  color: #162032;
  line-height: 1.45;
}

.agreement-content :deep(h1) {
  font-size: 26px;
}

.agreement-content :deep(h2) {
  font-size: 22px;
}

.agreement-content :deep(h3) {
  font-size: 18px;
}

.agreement-content :deep(p),
.agreement-content :deep(li) {
  margin: 0 0 14px;
}

.agreement-content :deep(ul),
.agreement-content :deep(ol) {
  margin: 0 0 16px;
  padding-left: 20px;
}

.agreement-content :deep(strong) {
  color: #162032;
}

.agreement-content :deep(table) {
  width: 100%;
  margin: 0 0 18px;
  border-collapse: collapse;
}

.agreement-content :deep(th),
.agreement-content :deep(td) {
  padding: 10px 12px;
  border: 1px solid rgba(223, 231, 242, 0.98);
  text-align: left;
}

.agreement-content :deep(blockquote) {
  margin: 0 0 16px;
  padding: 14px 16px;
  border-left: 4px solid rgba(255, 203, 16, 0.84);
  border-radius: 0 14px 14px 0;
  background: rgba(247, 249, 252, 0.98);
  color: #5c697d;
}

@media (max-width: 1120px) {
  .login-shell {
    grid-template-columns: 1fr;
  }

  .brand-grid {
    grid-template-columns: 1fr;
  }

  .mode-tabs,
  .qr-steps {
    grid-template-columns: 1fr;
  }

  .qr-card {
    grid-template-columns: 1fr;
  }

  .agreement-modal {
    max-height: min(90vh, 920px);
  }
}

@media (max-width: 640px) {
  .login-page {
    padding: 14px;
  }

  .login-brand,
  .login-panel {
    padding: 22px 18px;
    border-radius: 22px;
  }

  .brand-top h1,
  .login-panel h2 {
    font-size: 28px;
  }

  .brand-copy strong {
    font-size: 22px;
  }

  .form-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .input-action {
    flex-direction: column;
    align-items: stretch;
  }

  .inline-action {
    width: 100%;
  }

  .qr-meta {
    flex-direction: column;
    align-items: flex-start;
  }

  .agreement-overlay {
    padding: 12px;
  }

  .agreement-modal {
    max-height: 92vh;
    border-radius: 22px;
  }

  .agreement-modal-head {
    padding: 18px 18px 14px;
  }

  .agreement-modal-copy h3 {
    font-size: 22px;
  }

  .agreement-meta {
    padding: 12px 18px 0;
  }

  .agreement-summary {
    margin: 12px 18px 0;
    padding: 12px 14px;
  }

  .agreement-content {
    padding: 18px 18px 22px;
    font-size: 14px;
  }

  .agreement-close,
  .agreement-retry {
    min-width: 78px;
    height: 38px;
    border-radius: 12px;
  }
}
</style>
