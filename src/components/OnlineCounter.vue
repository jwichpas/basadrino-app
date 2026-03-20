<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { UsersIcon } from 'lucide-vue-next'

const authStore = useAuthStore()
const onlineCount = ref(0)

let presenceChannel: ReturnType<typeof supabase.channel> | null = null

onMounted(() => {
  if (!authStore.user) return

  presenceChannel = supabase.channel('online-users-presence', {
    config: { presence: { key: authStore.user.id } }
  })

  presenceChannel
    .on('presence', { event: 'sync' }, () => {
      const state = presenceChannel!.presenceState()
      onlineCount.value = Object.keys(state).length
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await presenceChannel!.track({ user_id: authStore.user!.id, online_at: new Date().toISOString() })
      }
    })
})

onUnmounted(() => { presenceChannel?.unsubscribe() })
</script>

<template>
  <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-green-50 border border-green-200 text-green-700">
    <span class="relative flex h-2 w-2">
      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
      <span class="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
    </span>
    <UsersIcon class="w-4 h-4" />
    <span class="text-xs font-bold">{{ onlineCount }}</span>
  </div>
</template>
