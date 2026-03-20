import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const role = ref<'admin' | 'student' | null>(null)
  const isInitialized = ref(false)

  const isAdmin = computed(() => role.value === 'admin')

  async function loadRole(userId: string) {
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
    role.value = (data?.role as 'admin' | 'student') ?? 'student'
  }

  async function initialize() {
    if (isInitialized.value) return
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null

    if (user.value) await loadRole(user.value.id)

    supabase.auth.onAuthStateChange(async (_event, session) => {
      user.value = session?.user ?? null
      if (user.value) {
        await loadRole(user.value.id)
      } else {
        role.value = null
      }
    })

    isInitialized.value = true
  }

  return { user, role, isAdmin, isInitialized, initialize }
})
