import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/auth/LoginView.vue'),
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../views/auth/RegisterView.vue'),
    },
    {
      path: '/study',
      name: 'study',
      component: () => import('../views/study/StudyLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: ':courseId/topic/:topicId',
          name: 'topic_content',
          component: () => import('../views/study/SubtopicContent.vue')
        },
        {
          path: ':courseId/topic/:topicId/subtopic/:subtopicId',
          name: 'subtopic',
          component: () => import('../views/study/SubtopicContent.vue')
        }
      ]
    },
    {
      path: '/practice',
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'practice',
          component: () => import('../views/practice/PracticeSetup.vue')
        },
        {
          path: 'quiz',
          name: 'quiz',
          component: () => import('../views/practice/ActiveQuiz.vue')
        },
        {
          path: 'results',
          name: 'results',
          component: () => import('../views/practice/QuizResults.vue')
        }
      ]
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('../views/admin/AdminLayout.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/submit-question',
      name: 'submit-question',
      component: () => import('../views/study/SubmitQuestionView.vue'),
      meta: { requiresAuth: true },
    },
  ],
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  if (!authStore.isInitialized) {
    await authStore.initialize()
  }

  if (to.meta.requiresAuth && !authStore.user) {
    return { name: 'login' }
  }

  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    return { name: 'home' }
  }
})

export default router
