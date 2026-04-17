import { ref } from 'vue'
import { copyText } from '../utils/copy.js'

export function useClipboard() {
  const copied = ref(false)
  const copyError = ref('')
  let timerId = null

  async function copy(value) {
    copied.value = false
    copyError.value = ''

    try {
      await copyText(value)
      copied.value = true

      if (timerId) {
        window.clearTimeout(timerId)
      }

      timerId = window.setTimeout(() => {
        copied.value = false
      }, 1800)
    } catch (error) {
      copyError.value = '浏览器限制了复制权限，请手动复制内容。'
    }
  }

  return {
    copied,
    copyError,
    copy
  }
}
