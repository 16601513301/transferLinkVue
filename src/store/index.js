import { reactive } from 'vue'

const successLines = [
  '0🌟奥妙酵素果蔬洗洁精',
  '',
  '下拉详情富🍑金币',
  '💰25.9 得4kg组合!!',
  '天然香型，去异味无残留',
  '',
  '/ MF937 / MF937 Anlq5TMelgg/'
]

export const transferTabs = Object.freeze([
  { id: 'smart', label: '智能转链' },
  { id: 'short', label: '转短链' }
])

export const smartMethods = Object.freeze(['日常商品', '百亿补贴', '签到红包', '特卖闪购'])
export const smartOptions = Object.freeze(['淘口令', '淘宝直链', '淘金币频道'])
const defaultProduct = {
  title: '奥妙酵素果蔬洗洁精食品级洗洁精蔬果洗涤剂',
  price: '¥29.9',
  originalPrice: '¥49.9',
  tags: [
    { text: '返+分享赚 2.38元', tone: 'gold' },
    { text: '蜜源专属券 14元', tone: 'red' },
    { text: '官方8.8折', tone: 'outline' },
    { text: '淘金币可抵2.99元', tone: 'outline' }
  ]
}

function getDefaultSuccessLines() {
  return [...successLines]
}

function getDefaultProduct() {
  return {
    title: defaultProduct.title,
    price: defaultProduct.price,
    originalPrice: defaultProduct.originalPrice,
    tags: defaultProduct.tags.map((tag) => ({ ...tag }))
  }
}

function getInputLines(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line, index, array) => line !== '' || array[index - 1] !== '')

  return lines.length ? lines : getDefaultSuccessLines()
}

function normalizeLines(value, fallbackText) {
  if (Array.isArray(value)) {
    const lines = value
      .map((line) => String(line ?? '').trimEnd())
      .filter((line, index, array) => line !== '' || array[index - 1] !== '')

    return lines.length ? lines : getInputLines(fallbackText)
  }

  if (typeof value === 'string') {
    return getInputLines(value)
  }

  return getInputLines(fallbackText)
}

function normalizeProduct(product) {
  if (!product || typeof product !== 'object') {
    return getDefaultProduct()
  }

  const normalizedTags = Array.isArray(product.tags) && product.tags.length
    ? product.tags.map((tag) => ({
        text: tag?.text ? String(tag.text) : '',
        tone: tag?.tone ? String(tag.tone) : 'outline'
      }))
    : getDefaultProduct().tags

  return {
    title: product.title ? String(product.title) : defaultProduct.title,
    price: product.price ? String(product.price) : defaultProduct.price,
    originalPrice: product.originalPrice
      ? String(product.originalPrice)
      : defaultProduct.originalPrice,
    tags: normalizedTags.filter((tag) => tag.text)
  }
}

export const transferStore = reactive({
  activeTab: 'smart',
  autoConvert: false,
  smartStatus: 'pending',
  shortStatus: 'pending',
  smartInput: '',
  shortInput: '',
  selectedMethod: '日常商品',
  selectedExtras: [],
  smartResult: {
    lines: getDefaultSuccessLines()
  },
  shortResult: {
    lines: getDefaultSuccessLines()
  },
  product: getDefaultProduct()
})

export function getCurrentStatus() {
  return transferStore.activeTab === 'smart' ? transferStore.smartStatus : transferStore.shortStatus
}

export function getCurrentLines() {
  if (getCurrentStatus() !== 'success') {
    return []
  }

  return transferStore.activeTab === 'smart'
    ? transferStore.smartResult.lines
    : transferStore.shortResult.lines
}

export function getCurrentCopyText() {
  return getCurrentLines().join('\n')
}

export function getCurrentInput() {
  return transferStore.activeTab === 'smart' ? transferStore.smartInput : transferStore.shortInput
}

export const actions = {
  setActiveTab(tab) {
    transferStore.activeTab = tab
  },
  setCurrentInput(value) {
    if (transferStore.activeTab === 'smart') {
      transferStore.smartInput = value
      return
    }

    transferStore.shortInput = value
  },
  toggleAutoConvert() {
    transferStore.autoConvert = !transferStore.autoConvert
  },
  setSmartMethod(method) {
    transferStore.selectedMethod = method
  },
  toggleSmartOption(option) {
    if (transferStore.selectedExtras.includes(option)) {
      transferStore.selectedExtras = transferStore.selectedExtras.filter((item) => item !== option)
      return
    }

    transferStore.selectedExtras = [...transferStore.selectedExtras, option]
  },
  convertSmart() {
    transferStore.smartResult.lines = getInputLines(transferStore.smartInput)
    transferStore.smartStatus = 'success'
  },
  generateShort() {
    transferStore.shortResult.lines = getInputLines(transferStore.shortInput)
    transferStore.shortStatus = 'success'
  },
  applyCurrentResult(payload = {}) {
    const currentInput = getCurrentInput()
    const resultLines = normalizeLines(
      payload.lines ?? payload.content ?? payload.text,
      currentInput
    )

    if (transferStore.activeTab === 'smart') {
      transferStore.smartResult.lines = resultLines
      transferStore.smartStatus = 'success'
    } else {
      transferStore.shortResult.lines = resultLines
      transferStore.shortStatus = 'success'
    }

    if (payload.product) {
      transferStore.product = normalizeProduct(payload.product)
    }
  },
  resetCurrent() {
    if (transferStore.activeTab === 'smart') {
      transferStore.smartStatus = 'pending'
      return
    }

    transferStore.shortStatus = 'pending'
  },
  clearCurrent() {
    if (transferStore.activeTab === 'smart') {
      transferStore.smartInput = ''
    } else {
      transferStore.shortInput = ''
    }

    this.resetCurrent()
  }
}
