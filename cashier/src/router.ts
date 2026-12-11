import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: () => import('@/views/HomeView.vue'),
    },
    {
      path: '/cashier/:token',
      name: 'PublicCashier',
      component: () => import('@/views/cashier/PublicCashierView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'Missing',
      component: () => import('@/views/MissingView.vue'),
    },
  ],
})

router.beforeEach(async () => {
  const { useTenantStore } = await import('@/stores/tenant')
  await useTenantStore().resolveByDomain()
})

export default router
