<script setup>
defineProps({
  hasProduct: {
    type: Boolean,
    default: false
  },
  product: {
    type: Object,
    required: true
  }
})
</script>

<template>
  <aside class="product-panel">
    <header class="product-head">
      <div class="title-wrap">
        <span class="icon-wrap" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M8 8V6a4 4 0 1 1 8 0v2"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
            />
            <path
              d="M6 9h12l-.8 9.4A2 2 0 0 1 15.2 20H8.8a2 2 0 0 1-1.99-1.6L6 9Z"
              stroke="currentColor"
              stroke-linejoin="round"
              stroke-width="2"
            />
          </svg>
        </span>
        <strong>转链商品</strong>
      </div>
    </header>

    <div class="product-body">
      <div v-if="hasProduct" class="goods-card">
        <div class="goods-thumb" aria-hidden="true">
          <div class="thumb-bottles">
            <i></i>
            <i></i>
            <i></i>
            <i></i>
          </div>
          <span>果蔬洗洁精</span>
        </div>

        <div class="goods-info">
          <h3>{{ product.title }}</h3>

          <div class="tag-list">
            <span
              v-for="tag in product.tags"
              :key="tag.text"
              :class="['tag-item', `tone-${tag.tone}`]"
            >
              {{ tag.text }}
            </span>
          </div>

          <div class="price-row">
            <strong>{{ product.price }}</strong>
            <span>{{ product.originalPrice }}</span>
          </div>
        </div>
      </div>

      <div v-else class="empty-state">
        <svg class="empty-art" viewBox="0 0 220 160" fill="none" aria-hidden="true">
          <ellipse cx="110" cy="134" rx="58" ry="12" fill="rgba(201,210,224,0.26)" />
          <path
            d="M79 77 109 61l33 19-31 15-32-18Z"
            fill="#f5f7fb"
            stroke="#d9e0ec"
            stroke-width="2"
          />
          <path
            d="M79 77v32l32 18V95L79 77Z"
            fill="#eef2f8"
            stroke="#d9e0ec"
            stroke-width="2"
          />
          <path
            d="M142 80v28l-31 19V95l31-15Z"
            fill="#ffffff"
            stroke="#d9e0ec"
            stroke-width="2"
          />
          <path
            d="m143 54 22-10-12 24"
            fill="#d7deea"
            stroke="#d7deea"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path d="M98 84h15M98 95h12M98 106h10" stroke="#b9c4d4" stroke-linecap="round" stroke-width="3" />
          <path d="m59 111 7-19 5 20" fill="#d5dce7" />
          <path d="m156 111 8-23 6 24" fill="#d5dce7" />
        </svg>
        <p>暂无转链商品</p>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.product-panel {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #e5e9f1;
  border-radius: 8px;
  overflow: hidden;
  min-height: 630px;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.product-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px clamp(18px, 2vw, 24px);
  background: #eef2f8;
}

.title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-size: clamp(16px, 1.6vw, 17px);
  font-weight: 700;
  color: #121826;
}

.icon-wrap {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: #f25555;
  color: #ffffff;
}

.icon-wrap svg {
  width: 18px;
  height: 18px;
}

.product-body {
  flex: 1;
  padding: clamp(22px, 2.4vw, 30px) clamp(18px, 2.6vw, 34px);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(249, 251, 255, 0.98));
}

.goods-card {
  display: grid;
  grid-template-columns: 106px minmax(0, 1fr);
  gap: clamp(14px, 1.6vw, 16px);
  padding: 12px;
  border: 1px solid #dfe5ef;
  border-radius: 6px;
  background: #ffffff;
  align-items: start;
}

.goods-thumb {
  position: relative;
  min-height: 102px;
  overflow: hidden;
  border-radius: 4px;
  background: linear-gradient(180deg, #fff4a8 0%, #ffd36d 62%, #3ca46d 62%, #17884f 100%);
}

.goods-thumb span {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 7px;
  text-align: center;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
}

.thumb-bottles {
  position: absolute;
  left: 10px;
  right: 10px;
  top: 18px;
  display: flex;
  justify-content: space-between;
  gap: 6px;
}

.thumb-bottles i {
  position: relative;
  flex: 1;
  height: 44px;
  border-radius: 12px 12px 8px 8px;
  background: linear-gradient(180deg, #fffbf3 0%, #fff1b2 50%, #4fb37b 50%, #2c995f 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6), 0 6px 12px rgba(60, 164, 109, 0.2);
}

.thumb-bottles i::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  width: 10px;
  height: 8px;
  border-radius: 4px;
  background: #f04e4e;
  transform: translateX(-50%);
}

.goods-info h3 {
  margin: 2px 0 10px;
  color: #354053;
  font-size: clamp(13px, 1.4vw, 14px);
  font-weight: 600;
  line-height: 1.5;
  display: -webkit-box;
  overflow: hidden;
  text-overflow: ellipsis;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.tag-item {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 2px;
  font-size: 12px;
  white-space: nowrap;
}

.tone-gold {
  background: #ffd61a;
  color: #222222;
}

.tone-red {
  background: rgba(255, 105, 83, 0.14);
  color: #ff5a3c;
  border: 1px solid rgba(255, 105, 83, 0.48);
}

.tone-outline {
  background: #ffffff;
  border: 1px solid #ff7b60;
  color: #ff6a49;
}

.price-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.price-row strong {
  color: #ff4d27;
  font-size: clamp(17px, 1.7vw, 18px);
  font-weight: 700;
}

.price-row span {
  color: #9da6b7;
  font-size: 14px;
  text-decoration: line-through;
}

.empty-state {
  height: 100%;
  min-height: 520px;
  padding: 18px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #8b94a6;
  gap: 12px;
  text-align: center;
}

.empty-art {
  width: min(230px, 100%);
  max-width: 100%;
}

.empty-state p {
  margin: 0;
  font-size: 16px;
}

@media (max-width: 1180px) {
  .product-panel {
    min-height: 360px;
  }

  .product-body {
    padding: 24px;
  }

  .empty-state {
    min-height: 320px;
  }
}

@media (max-width: 900px) {
  .goods-card {
    grid-template-columns: 92px minmax(0, 1fr);
    padding: 10px;
  }

  .goods-thumb {
    min-height: 96px;
  }

  .thumb-bottles {
    left: 8px;
    right: 8px;
    top: 16px;
  }

  .empty-art {
    width: 200px;
  }
}

@media (max-width: 640px) {
  .product-head {
    padding: 16px;
  }

  .product-body {
    padding: 18px 16px 20px;
  }

  .goods-card {
    grid-template-columns: 1fr;
  }

  .goods-thumb {
    min-height: 136px;
  }

  .goods-info h3 {
    font-size: 14px;
  }

  .empty-state {
    min-height: 260px;
  }
}

@media (max-width: 480px) {
  .product-body {
    padding: 16px 12px 18px;
  }

  .icon-wrap {
    width: 28px;
    height: 28px;
  }

  .goods-card {
    gap: 12px;
  }

  .goods-thumb {
    min-height: 124px;
  }

  .tag-item {
    height: 22px;
    font-size: 11px;
  }

  .price-row {
    gap: 8px;
  }
}
</style>
