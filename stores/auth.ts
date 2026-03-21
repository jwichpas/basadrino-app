import { ref, computed, watch } from 'vue'
import { defineStore } from 'pinia'

export const useAuthStore = defineStore('auth', () => {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()
  const role = ref<'admin' | 'student' | null>(null)
  const isInitialized = ref(false)

  const isAdmin = computed(() => role.value === 'admin')

  async function loadRole(userId: string) {
    try {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle()
      role.value = (data as any)?.role ?? 'student'
    } catch (e) {
      console.error('Error loading role:', e)
      role.value = 'student'
    }
  }

  // Watch for user changes and load role
  watch(user, async (newUser) => {
    if (newUser) {
      await loadRole(newUser.id)
    } else {
      role.value = null
    }
  }, { immediate: true })

  async function initialize() {
    isInitialized.value = true
  }

  return { user, role, isAdmin, isInitialized, initialize }
})

