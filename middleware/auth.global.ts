export default defineNuxtRouteMiddleware(async (to) => {
  // Guard against server-side execution if SSR is disabled or during prerendering
  if (process.server) return

  const { $pinia } = useNuxtApp()
  const authStore = useAuthStore($pinia)
  
  // Ensure auth is initialized
  if (!authStore.isInitialized) {
    await authStore.initialize()
  }

  const user = authStore.user
  const isAdmin = authStore.isAdmin

  // Define protected routes
  const isProtectedRoute = 
    to.path.startsWith('/study') || 
    to.path.startsWith('/practice') || 
    to.path.startsWith('/admin') || 
    to.path === '/submit-question'

  const isAdminRoute = to.path.startsWith('/admin')

  // Redirect to login if not authenticated
  if (isProtectedRoute && !user) {
    return navigateTo('/login')
  }

  // Redirect to home if not admin on admin routes
  if (isAdminRoute && !isAdmin) {
    return navigateTo('/')
  }

  // Redirect to home if already logged in and trying to access auth pages
  if (user && (to.path === '/login' || to.path === '/register')) {
    return navigateTo('/')
  }
})
