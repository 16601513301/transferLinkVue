<script setup>
defineProps({
  tabs: {
    type: Array,
    default: () => []
  },
  modelValue: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['update:modelValue'])

function selectTab(tabId) {
  emit('update:modelValue', tabId)
}
</script>

<template>
  <nav class="mode-tabs" aria-label="转链模式">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      :class="['mode-tab', tab.id, { active: modelValue === tab.id }]"
      @click="selectTab(tab.id)"
    >
      <span class="mode-icon" aria-hidden="true">
        <svg v-if="tab.id === 'smart'" viewBox="0 0 24 24" fill="none">
          <path
            d="M9 8h4a3 3 0 0 1 0 6h-2"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2.1"
          />
          <path
            d="M15 16h-4a3 3 0 0 1 0-6h2"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2.1"
          />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none">
          <path
            d="M8 8h3a3 3 0 1 1 0 6H9"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M16 16h-3a3 3 0 1 1 0-6h2"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </svg>
      </span>
      <span>{{ tab.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.mode-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: 28px;
}

.mode-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 2px 18px;
  border: 0;
  background: transparent;
  color: #8d95a6;
  font-size: 19px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.25s ease, transform 0.25s ease;
}

.mode-tab:hover {
  color: #323a49;
  transform: translateY(-1px);
}

.mode-tab.active {
  color: #161e2d;
}

.mode-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  border-radius: 999px;
  background: #ffc91f;
}

.mode-icon {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 9px;
  color: inherit;
}

.mode-icon svg {
  width: 24px;
  height: 24px;
}

.mode-tab.smart .mode-icon {
  background: linear-gradient(135deg, rgba(255, 201, 31, 0.2), rgba(245, 158, 11, 0.28));
}

.mode-tab.short .mode-icon {
  background: linear-gradient(135deg, rgba(205, 214, 230, 0.3), rgba(220, 227, 240, 0.6));
}

.mode-tab.active.short .mode-icon {
  color: #60a5fa;
}

.mode-tab.active.smart .mode-icon {
  color: #f59e0b;
}

@media (max-width: 900px) {
  .mode-tabs {
    gap: 14px 18px;
    margin-bottom: 24px;
  }

  .mode-tab {
    font-size: 18px;
    padding-bottom: 16px;
  }
}

@media (max-width: 640px) {
  .mode-tabs {
    gap: 10px 12px;
    margin-bottom: 20px;
  }

  .mode-tab {
    flex: 1 1 calc(50% - 6px);
    justify-content: center;
    padding: 10px 12px 18px;
    border-radius: 14px 14px 10px 10px;
    background: rgba(246, 248, 251, 0.9);
    font-size: 17px;
    padding-bottom: 18px;
  }

  .mode-tab.active {
    background: rgba(255, 201, 31, 0.08);
  }

  .mode-tab.active::after {
    left: 12px;
    right: 12px;
    bottom: 8px;
  }
}

@media (max-width: 480px) {
  .mode-tab {
    gap: 8px;
    font-size: 16px;
    padding: 10px 8px 16px;
  }

  .mode-icon {
    width: 24px;
    height: 24px;
    border-radius: 8px;
  }

  .mode-icon svg {
    width: 20px;
    height: 20px;
  }
}
</style>
