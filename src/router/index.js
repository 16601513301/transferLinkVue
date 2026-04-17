import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import TransferView from '../views/TransferView.vue'
import { isAuthenticated } from '../store/auth.js'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/login'
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView
    },
    {
      path: '/transfer',
      name: 'transfer',
      component: TransferView
    }
  ]
})

router.beforeEach((to) => {
  const loggedIn = isAuthenticated()

  if (to.name === 'transfer' && !loggedIn) {
    return { name: 'login' }
  }

  if (to.name === 'login' && loggedIn) {
    return { name: 'transfer' }
  }

  return true
})

export default router
