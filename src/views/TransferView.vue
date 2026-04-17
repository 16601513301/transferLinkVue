<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchCurrentUser, logout } from '../api/auth.js'
import { submitTransferRequest } from '../api/transfer.js'
import ModeTabs from '../components/ModeTabs.vue'
import ProductPanel from '../components/ProductPanel.vue'
import { useClipboard } from '../composables/useClipboard.js'
import { authActions, authStore } from '../store/auth.js'
import {
  actions,
  getCurrentCopyText,
  getCurrentInput,
  getCurrentLines,
  getCurrentStatus,
  smartMethods,
  smartOptions,
  transferStore,
  transferTabs
} from '../store/index.js'

const router = useRouter()
const { copied, copyError, copy } = useClipboard()
const actionError = ref('')
const isSubmitting = ref(false)

const memberInfo = computed(() => {
  const user = authStore.user || {}
  const fallbackId = String(user.id || '').slice(-6) || '--'
  return {
    displayName: String(user.user_name || user.name || user.mobile || user.email || '未登录用户'),
    memberNo: String(user.mobile || fallbackId),
    secondary: String(user.email || user.role || '--')
  }
})

const activeTab = computed({
  get: () => transferStore.activeTab,
  set: (value) => actions.setActiveTab(value)
})

const currentInput = computed({
  get: () => getCurrentInput(),
  set: (value) => actions.setCurrentInput(value)
})

const isSmart = computed(() => activeTab.value === 'smart')
const currentStatus = computed(() => getCurrentStatus())
const isSuccess = computed(() => currentStatus.value === 'success')
const contentLines = computed(() => getCurrentLines())
const hasProduct = computed(() => isSuccess.value)
const isShortPending = computed(() => !isSmart.value && !isSuccess.value)
const shortSteps = [
  { key: 'copy', label: '复制商品链接' },
  { key: 'paste', label: '粘贴至输入框' },
  { key: 'convert', label: '立即转换链接' },
  { key: 'share', label: '复制并分享给好友' }
]

const panelTitle = computed(() => {
  if (isSmart.value) {
    return isSuccess.value ? '转链成功' : '原链接待转链'
  }

  return isSuccess.value ? '转链成功' : '待生成短链'
})

const panelTone = computed(() => (isSuccess.value ? 'success' : 'neutral'))
const footerText = computed(() => (isSuccess.value ? '转链成功1条，失败0条' : ''))
const showSecondaryAction = computed(() => isSuccess.value)

const primaryLabel = computed(() => {
  if (isSubmitting.value) {
    return isSmart.value ? '转链中...' : '生成中...'
  }

  if (isSuccess.value) {
    return copied.value ? '复制成功' : '一键复制'
  }

  return isSmart.value ? '转换为我的推广链接' : '转换为短链'
})

const helperText = computed(() => {
  if (copied.value) {
    return '内容已复制到剪贴板。'
  }

  if (copyError.value) {
    return copyError.value
  }

  if (actionError.value) {
    return actionError.value
  }

  return ''
})

const helperHasError = computed(() => Boolean(copyError.value || actionError.value))

watch(activeTab, () => {
  actionError.value = ''
})

onMounted(async () => {
  if (!authStore.token) {
    router.replace('/login')
    return
  }

  try {
    await fetchCurrentUser()
  } catch {
    authActions.clearAuth()
    router.replace('/login')
  }
})

function isMethodSelected(method) {
  return transferStore.selectedMethod === method
}

function isOptionSelected(option) {
  return transferStore.selectedExtras.includes(option)
}

function toggleAutoConvert() {
  actions.toggleAutoConvert()
}

function selectMethod(method) {
  actions.setSmartMethod(method)
}

function toggleOption(option) {
  actions.toggleSmartOption(option)
}

function handleInput() {
  actionError.value = ''
}

function handleClear() {
  actionError.value = ''
  actions.clearCurrent()
}

function handleSecondaryAction() {
  actionError.value = ''
  actions.resetCurrent()
}

async function handleLogout() {
  actionError.value = ''
  actions.setActiveTab('smart')
  actions.clearCurrent()

  try {
    await logout()
  } finally {
    router.push('/login')
  }
}

async function handlePrimaryAction() {
  if (isSubmitting.value) {
    return
  }

  actionError.value = ''

  if (!isSuccess.value) {
    if (!currentInput.value.trim()) {
      actionError.value = isSmart.value
        ? '请先输入需要转链的商品文案、口令或链接。'
        : '请先输入需要生成短链的链接或文案。'
      return
    }

    isSubmitting.value = true

    try {
      const payload = await submitTransferRequest({
        type: isSmart.value ? 'smart' : 'short',
        content: currentInput.value,
        autoConvert: transferStore.autoConvert,
        method: transferStore.selectedMethod,
        options: transferStore.selectedExtras
      })

      actions.applyCurrentResult(payload)
    } catch (error) {
      actionError.value = error instanceof Error ? error.message : '接口调用失败，请稍后重试。'
      if (!authStore.token) {
        router.push('/login')
      }
    } finally {
      isSubmitting.value = false
    }

    return
  }

  await copy(getCurrentCopyText())
}
</script>

<template>
  <main class="home-view">
    <div class="page-shell">
      <header class="member-header">
        <div class="brand-section">
          <div class="brand-logo" aria-hidden="true">
            <span class="logo-dot dot-left"></span>
            <span class="logo-dot dot-right"></span>
            <span class="logo-dot dot-bottom"></span>
          </div>

          <div class="brand-copy">
            <strong>转链</strong>
            <span>批量转链</span>
          </div>
        </div>

        <div class="member-section">
          <div class="member-card">
            <span class="member-avatar" aria-hidden="true">
              <span class="member-avatar-dot dot-left"></span>
              <span class="member-avatar-dot dot-right"></span>
              <span class="member-avatar-dot dot-bottom"></span>
            </span>
            <span class="member-name">{{ memberInfo.displayName }}</span>
            <span class="member-divider">|</span>
            <span class="member-code">{{ memberInfo.secondary }}</span>
          </div>

          <button type="button" class="logout-button" @click="handleLogout">退出</button>
        </div>
      </header>

      <section class="transfer-shell">
        <ModeTabs v-model="activeTab" :tabs="transferTabs" />

        <div class="workspace-grid">
          <section class="workspace-main">
            <div class="result-card">
              <header class="result-head">
                <div class="head-title">
                  <span :class="['status-icon', panelTone]" aria-hidden="true">
                    <svg v-if="!isShortPending" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M10 8h3a3 3 0 1 1 0 6h-1"
                        stroke="currentColor"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                      <path
                        d="M14 16h-3a3 3 0 1 1 0-6h1"
                        stroke="currentColor"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                    </svg>
                    <span v-else class="status-text">短</span>
                  </span>
                  <strong>{{ panelTitle }}</strong>
                </div>

                <button class="switch-box" type="button" @click="toggleAutoConvert">
                  <span>自动转链</span>
                  <span :class="['switch-pill', { on: transferStore.autoConvert }]">
                    <span class="switch-dot"></span>
                    <span class="switch-text">{{ transferStore.autoConvert ? '开' : '关' }}</span>
                  </span>
                </button>
              </header>

              <div class="result-body">
                <section v-if="isSmart && isSuccess" class="method-block">
                  <h3>选择转链方式：</h3>

                  <div class="method-row">
                    <span class="row-label">淘宝：</span>
                    <div class="method-list">
                      <button
                        v-for="method in smartMethods"
                        :key="method"
                        type="button"
                        :class="['method-tag', { active: isMethodSelected(method) }]"
                        @click="selectMethod(method)"
                      >
                        {{ method }}
                      </button>
                    </div>
                  </div>

                  <div class="option-row">
                    <label v-for="option in smartOptions" :key="option" class="check-item">
                      <input
                        :checked="isOptionSelected(option)"
                        type="checkbox"
                        @change="toggleOption(option)"
                      />
                      <span class="fake-box"></span>
                      <span>{{ option }}</span>
                    </label>
                  </div>
                </section>

                <section :class="['content-block', { empty: !isSuccess, 'short-pending': isShortPending }]">
                  <div v-if="isSuccess" class="content-copy">
                    <p
                      v-for="(line, index) in contentLines"
                      :key="`${line}-${index}`"
                      :class="{ spacer: line === '' }"
                    >
                      {{ line || '\u00A0' }}
                    </p>
                  </div>

                  <textarea
                    v-else
                    v-model="currentInput"
                    :class="['content-input', { 'short-input': isShortPending }]"
                    :placeholder="
                      isSmart
                        ? '请输入商品文案、淘口令、商品链接或备注内容...'
                        : '请在此处粘贴您需要转换的链接；\n支持淘宝、京东、拼多多、唯品会、猫享、考拉、苏宁、腾讯云选平台的链接转换'
                    "
                    @input="handleInput"
                  ></textarea>

                  <button
                    class="clear-button"
                    type="button"
                    :disabled="isSubmitting"
                    @click="handleClear"
                  >
                    一键清空
                  </button>
                </section>

                <div v-if="footerText" class="status-banner">
                  <span class="banner-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="m7 12 3 3 7-7"
                        stroke="currentColor"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2.4"
                      />
                    </svg>
                  </span>
                  <span>{{ footerText }}</span>
                </div>
              </div>
            </div>

            <div class="action-row">
              <button
                v-if="showSecondaryAction"
                type="button"
                class="action-button secondary"
                :disabled="isSubmitting"
                @click="handleSecondaryAction"
              >
                重新转链
              </button>

              <button
                type="button"
                class="action-button primary"
                :disabled="isSubmitting"
                @click="handlePrimaryAction"
              >
                {{ primaryLabel }}
              </button>
            </div>

            <p v-if="helperText" :class="['helper-text', { error: helperHasError }]" role="status">
              {{ helperText }}
            </p>

            <div v-if="isShortPending" class="steps-row">
              <strong>操作步骤：</strong>

              <div
                v-for="(step, index) in shortSteps"
                :key="step.key"
                class="step-item"
              >
                <span class="step-icon" aria-hidden="true">
                  <svg v-if="step.key === 'copy'" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 7V5a2 2 0 0 1 2-2h2"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M8 7h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
                      stroke="currentColor"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M10 7h4v4h-4z"
                      stroke="currentColor"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                  </svg>
                  <svg v-else-if="step.key === 'paste'" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M9 5h6"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M8 7h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
                      stroke="currentColor"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M9 11h6M9 14h6"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="1.9"
                    />
                  </svg>
                  <svg v-else-if="step.key === 'convert'" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6 8V4m0 0 3 3M6 4 3 7"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M18 16v4m0 0-3-3m3 3 3-3"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M20 10a7 7 0 0 0-12-4M4 14a7 7 0 0 0 12 4"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="1.9"
                    />
                  </svg>
                  <svg v-else viewBox="0 0 24 24" fill="none">
                    <path
                      d="M14 5h5v5"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M10 14 19 5"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="1.9"
                    />
                    <path
                      d="M19 13v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.9"
                    />
                  </svg>
                </span>
                <span class="step-label">{{ step.label }}</span>
                <span v-if="index < shortSteps.length - 1" class="step-line" aria-hidden="true"></span>
              </div>
            </div>
          </section>

          <ProductPanel :has-product="hasProduct" :product="transferStore.product" />
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.home-view {
  min-height: 100vh;
  padding: clamp(12px, 1.8vw, 18px) clamp(12px, 2vw, 20px) clamp(24px, 3vw, 34px);
}

.page-shell {
  width: min(2020px, 100%);
  margin: 0 auto;
}

.member-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 18px 24px;
  min-height: 74px;
  padding: 12px clamp(16px, 2vw, 22px);
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(229, 232, 239, 0.98);
  border-radius: 6px;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.05);
}

.brand-section,
.member-section {
  display: flex;
  align-items: center;
  min-width: 0;
}

.brand-section {
  gap: 14px;
}

.brand-logo,
.member-avatar {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffd22d 0%, #ffbf00 100%);
  border: 1px solid rgba(205, 151, 0, 0.18);
  box-shadow: inset 0 0 0 1px rgba(255, 246, 200, 0.8);
}

.logo-dot,
.member-avatar-dot {
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #2d2f33;
}

.dot-left {
  top: 12px;
  left: 9px;
}

.dot-right {
  top: 12px;
  right: 9px;
}

.dot-bottom {
  left: 50%;
  bottom: 10px;
  transform: translateX(-50%);
}

.brand-copy {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 16px;
  min-width: 0;
}

.brand-copy strong {
  color: #2f3339;
  font-size: clamp(20px, 2vw, 22px);
  font-weight: 700;
}

.brand-copy span {
  color: #a3acbb;
  font-size: clamp(15px, 1.7vw, 18px);
}

.member-section {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px 16px;
}

.member-card {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  color: #758196;
  font-size: clamp(15px, 1.5vw, 17px);
  min-width: 0;
}

.member-avatar {
  width: 34px;
  height: 34px;
}

.member-avatar-dot {
  width: 6px;
  height: 6px;
}

.member-card .dot-left {
  top: 9px;
  left: 7px;
}

.member-card .dot-right {
  top: 9px;
  right: 7px;
}

.member-card .dot-bottom {
  bottom: 8px;
}

.member-name {
  color: #5d6778;
}

.member-name,
.member-code {
  overflow-wrap: anywhere;
}

.member-divider,
.member-code {
  color: #c1c8d4;
}

.logout-button {
  min-width: 86px;
  height: 42px;
  padding: 0 clamp(18px, 1.6vw, 22px);
  border: 1px solid #dbdfe7;
  border-radius: 4px;
  background: #ffffff;
  color: #6a7282;
  font-size: clamp(15px, 1.5vw, 17px);
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease;
}

.logout-button:hover {
  border-color: #cfd6e2;
  box-shadow: 0 12px 24px rgba(148, 163, 184, 0.14);
  transform: translateY(-1px);
}

.transfer-shell {
  margin-top: 20px;
  padding: clamp(20px, 2.4vw, 34px) clamp(16px, 2.6vw, 36px) clamp(24px, 2.4vw, 32px);
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(228, 232, 239, 0.96);
  border-radius: 8px;
  box-shadow: 0 18px 50px rgba(15, 23, 42, 0.06);
  backdrop-filter: blur(18px);
  animation: shell-enter 0.7s ease;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.95fr) minmax(300px, 1fr);
  gap: clamp(20px, 2vw, 28px);
}

.workspace-main {
  display: flex;
  flex-direction: column;
}

.result-card {
  display: flex;
  flex-direction: column;
  min-height: 630px;
  background: #ffffff;
  border: 1px solid #e5e9f1;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  padding: 18px clamp(18px, 2.4vw, 34px) 18px clamp(18px, 2.6vw, 36px);
  background: #eef2f8;
}

.head-title {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: #111827;
  font-size: clamp(17px, 1.7vw, 18px);
  font-weight: 700;
  min-width: 0;
}

.status-icon {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  color: #ffffff;
}

.status-icon.success {
  background: #10b981;
}

.status-icon.neutral {
  background: #404250;
}

.status-icon svg {
  width: 18px;
  height: 18px;
}

.status-text {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1px;
}

.switch-box {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  border: 0;
  background: transparent;
  color: #6b7280;
  font-size: clamp(15px, 1.5vw, 16px);
  cursor: pointer;
  margin-left: auto;
}

.switch-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  width: 58px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  background: #a9b0bf;
  transition: background 0.25s ease;
}

.switch-pill.on {
  background: #f4c41e;
}

.switch-dot {
  position: absolute;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.18);
  transition: transform 0.25s ease;
}

.switch-pill.on .switch-dot {
  transform: translateX(28px);
}

.switch-text {
  position: relative;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
}

.result-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(248, 250, 254, 0.88));
}

.method-block {
  padding: clamp(26px, 3vw, 34px) clamp(18px, 3vw, 42px) clamp(24px, 2.8vw, 30px);
  border-bottom: 1px solid #e8edf5;
  animation: fade-up 0.45s ease;
}

.method-block h3 {
  margin: 0 0 clamp(18px, 2vw, 28px);
  color: #1a2433;
  font-size: clamp(16px, 1.8vw, 18px);
  font-weight: 700;
}

.method-row {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
}

.row-label {
  min-width: 68px;
  padding-top: 2px;
  color: #334155;
  font-size: clamp(15px, 1.5vw, 16px);
  flex-shrink: 0;
}

.method-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.method-tag {
  min-width: 98px;
  height: 34px;
  padding: 0 16px;
  border: 1px solid #d8deea;
  border-radius: 4px;
  background: #ffffff;
  color: #6b7280;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.25s ease;
}

.method-tag:hover {
  border-color: #f1c40f;
  color: #1f2937;
}

.method-tag.active {
  background: #ffcb10;
  border-color: #ffcb10;
  color: #1a1a1a;
  box-shadow: 0 10px 18px rgba(255, 203, 16, 0.22);
}

.option-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 26px;
}

.check-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #334155;
  font-size: clamp(15px, 1.5vw, 16px);
  cursor: pointer;
}

.check-item input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.fake-box {
  width: 22px;
  height: 22px;
  border: 1px solid #d2d8e3;
  border-radius: 6px;
  background: #ffffff;
  transition: all 0.25s ease;
}

.check-item input:checked + .fake-box {
  border-color: #ffcb10;
  background: linear-gradient(135deg, #ffcb10, #f6b400);
  box-shadow: inset 0 0 0 5px #ffffff;
}

.content-block {
  position: relative;
  flex: 1;
  min-height: 320px;
  padding: clamp(24px, 3vw, 32px) clamp(18px, 3vw, 42px) 94px;
  animation: fade-up 0.55s ease;
}

.content-block.empty {
  min-height: 450px;
}

.content-block.short-pending {
  min-height: 430px;
}

.content-copy {
  color: #566377;
  font-size: clamp(16px, 1.8vw, 20px);
  font-weight: 500;
  line-height: 1.62;
  white-space: pre-wrap;
}

.content-copy p {
  margin: 0 0 8px;
}

.content-copy p.spacer {
  min-height: 18px;
}

.content-placeholder {
  height: 100%;
  min-height: 360px;
  border-radius: 18px;
  background:
    radial-gradient(circle at 18% 18%, rgba(255, 201, 31, 0.08), transparent 26%),
    linear-gradient(180deg, rgba(243, 246, 251, 0.58), rgba(247, 249, 253, 0.24));
}

.content-input {
  display: block;
  width: 100%;
  min-height: 320px;
  height: 100%;
  padding: clamp(18px, 2vw, 22px) clamp(18px, 2.2vw, 24px) 96px;
  border: 1px solid rgba(226, 232, 240, 0.9);
  border-radius: 18px;
  background:
    radial-gradient(circle at 18% 18%, rgba(255, 201, 31, 0.08), transparent 26%),
    linear-gradient(180deg, rgba(243, 246, 251, 0.72), rgba(247, 249, 253, 0.4));
  color: #4c5a6d;
  font-size: clamp(16px, 1.7vw, 18px);
  line-height: 1.72;
  resize: none;
  outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
}

.content-input::placeholder {
  color: #9ba6b7;
}

.content-input:focus {
  border-color: rgba(255, 203, 16, 0.9);
  box-shadow: 0 0 0 4px rgba(255, 203, 16, 0.12);
  background:
    radial-gradient(circle at 18% 18%, rgba(255, 201, 31, 0.11), transparent 26%),
    linear-gradient(180deg, rgba(255, 249, 228, 0.42), rgba(247, 249, 253, 0.72));
}

.content-input.short-input {
  min-height: 360px;
  padding: 8px 0 96px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: #475569;
  font-size: clamp(15px, 1.5vw, 16px);
  line-height: 1.8;
}

.content-input.short-input::placeholder {
  color: #b0bacc;
  line-height: 1.7;
}

.content-input.short-input:focus {
  border: 0;
  background: transparent;
  box-shadow: none;
}

.clear-button {
  position: absolute;
  right: clamp(18px, 3vw, 42px);
  bottom: 30px;
  width: min(150px, calc(100% - 36px));
  height: 52px;
  border: 1px solid #d2d9e5;
  border-radius: 4px;
  background: #ffffff;
  color: #334155;
  font-size: clamp(16px, 1.6vw, 18px);
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.clear-button:hover {
  border-color: #c0c8d6;
  box-shadow: 0 12px 24px rgba(148, 163, 184, 0.18);
  transform: translateY(-1px);
}

.clear-button:disabled {
  cursor: not-allowed;
  opacity: 0.7;
  transform: none;
  box-shadow: none;
}

.status-banner {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  margin: 0 clamp(18px, 3vw, 24px) clamp(18px, 3vw, 24px) clamp(18px, 3vw, 42px);
  padding: 14px 18px;
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(16, 185, 129, 0.18), rgba(16, 185, 129, 0.24));
  color: #0f2b2a;
  font-size: clamp(16px, 1.6vw, 18px);
}

.banner-icon {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: #10b981;
  color: #ffffff;
}

.banner-icon svg {
  width: 14px;
  height: 14px;
}

.action-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 14px;
  padding-top: clamp(24px, 3vw, 32px);
}

.action-button {
  min-width: 210px;
  height: 58px;
  flex: 0 1 230px;
  padding: 0 24px;
  border-radius: 4px;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.action-button:hover {
  transform: translateY(-1px);
}

.action-button:disabled {
  cursor: not-allowed;
  opacity: 0.76;
  transform: none;
  box-shadow: none;
}

.action-button.secondary {
  border: 1px solid #d6dde9;
  background: #ffffff;
  color: #334155;
}

.action-button.secondary:hover {
  box-shadow: 0 12px 24px rgba(148, 163, 184, 0.16);
}

.action-button.primary {
  border: 1px solid #ffcb10;
  background: linear-gradient(180deg, #ffd528 0%, #ffcb10 100%);
  color: #1a1a1a;
  box-shadow: 0 16px 28px rgba(255, 203, 16, 0.26);
}

.action-button.primary:hover {
  box-shadow: 0 18px 32px rgba(255, 203, 16, 0.32);
}

.helper-text {
  margin: 14px 0 0;
  text-align: center;
  color: #10b981;
  font-size: 14px;
}

.helper-text.error {
  color: #ef4444;
}

.steps-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px 0;
  padding-top: clamp(26px, 3vw, 40px);
  color: #707b8f;
}

.steps-row strong {
  margin-right: 18px;
  color: #1f2937;
  font-size: 16px;
}

.step-item {
  display: inline-flex;
  align-items: center;
}

.step-icon {
  display: inline-grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid #d7dde7;
  border-radius: 999px;
  color: #7b8495;
  background: #ffffff;
}

.step-icon svg {
  width: 20px;
  height: 20px;
}

.step-label {
  margin-left: 10px;
  color: #7b8495;
  font-size: clamp(14px, 1.5vw, 15px);
  white-space: nowrap;
}

.step-line {
  width: clamp(24px, 4vw, 44px);
  height: 1px;
  margin: 0 14px;
  background: #d7dde7;
}

@keyframes shell-enter {
  from {
    opacity: 0;
    transform: translateY(12px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fade-up {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 1180px) {
  .member-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .member-section {
    width: 100%;
    justify-content: space-between;
  }

  .workspace-grid {
    grid-template-columns: 1fr;
  }

  .result-card {
    min-height: 560px;
  }
}

@media (max-width: 1024px) {
  .member-section {
    justify-content: flex-start;
  }

  .result-head {
    gap: 16px;
  }

  .switch-box {
    width: 100%;
    justify-content: space-between;
    margin-left: 0;
  }

  .content-block.empty {
    min-height: 380px;
  }

  .content-block.short-pending {
    min-height: 360px;
  }

  .steps-row {
    justify-content: flex-start;
    gap: 14px 18px;
  }

  .steps-row strong {
    width: 100%;
    margin-right: 0;
  }

  .step-line {
    display: none;
  }
}

@media (max-width: 768px) {
  .member-header {
    gap: 14px;
    padding: 14px 16px;
  }

  .brand-section,
  .member-section {
    width: 100%;
  }

  .member-section {
    flex-direction: column;
    align-items: stretch;
  }

  .logout-button {
    width: 100%;
  }

  .transfer-shell {
    margin-top: 16px;
  }

  .result-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    padding: 16px 16px 14px;
  }

  .switch-box {
    width: 100%;
    justify-content: space-between;
  }

  .method-block {
    padding: 22px 16px 20px;
  }

  .method-row {
    flex-direction: column;
    gap: 10px;
    margin-bottom: 18px;
  }

  .row-label {
    min-width: auto;
  }

  .content-block {
    padding: 20px 16px 82px;
  }

  .content-block.empty {
    min-height: 340px;
  }

  .content-block.short-pending {
    min-height: 320px;
  }

  .content-copy {
    font-size: 16px;
    line-height: 1.7;
  }

  .content-input {
    min-height: 240px;
    padding: 16px 16px 82px;
    font-size: 16px;
  }

  .content-input.short-input {
    min-height: 300px;
    padding-bottom: 82px;
  }

  .clear-button {
    left: 16px;
    right: 16px;
    bottom: 18px;
    width: auto;
    height: 44px;
    font-size: 16px;
  }

  .status-banner {
    gap: 10px;
    margin: 0 16px 16px;
    font-size: 16px;
  }

  .steps-row {
    justify-content: flex-start;
    gap: 12px 14px;
    padding-top: 28px;
  }

  .steps-row strong {
    margin-bottom: 2px;
  }

  .action-row {
    flex-direction: column;
    align-items: stretch;
  }

  .action-button {
    width: 100%;
    min-width: 0;
    height: 52px;
    flex-basis: auto;
  }
}

@media (max-width: 480px) {
  .home-view {
    padding: 10px;
  }

  .member-header {
    padding: 12px;
  }

  .brand-section {
    gap: 10px;
  }

  .brand-logo {
    width: 38px;
    height: 38px;
  }

  .member-avatar {
    width: 32px;
    height: 32px;
  }

  .brand-copy {
    gap: 6px 10px;
  }

  .transfer-shell {
    padding: 16px 12px 20px;
  }

  .head-title {
    gap: 10px;
  }

  .status-icon {
    width: 28px;
    height: 28px;
  }

  .status-icon svg {
    width: 16px;
    height: 16px;
  }

  .status-text {
    font-size: 14px;
  }

  .switch-pill {
    width: 54px;
    height: 28px;
  }

  .switch-dot {
    width: 22px;
    height: 22px;
  }

  .switch-pill.on .switch-dot {
    transform: translateX(26px);
  }

  .method-list {
    gap: 10px;
  }

  .method-tag {
    min-width: calc(50% - 5px);
    padding: 0 12px;
  }

  .check-item {
    width: 100%;
  }

  .content-block.empty {
    min-height: 300px;
  }

  .content-block.short-pending {
    min-height: 280px;
  }

  .content-input {
    min-height: 220px;
    font-size: 15px;
  }

  .content-input.short-input {
    min-height: 260px;
    font-size: 15px;
  }

  .status-banner {
    padding: 12px 14px;
    font-size: 14px;
  }

  .helper-text {
    font-size: 13px;
  }

  .steps-row {
    padding-top: 22px;
  }
}
</style>
