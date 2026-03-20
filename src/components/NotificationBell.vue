<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { BellIcon, CheckCheckIcon } from 'lucide-vue-next'

type Notification = {
  id: string
  type: string
  message: string
  link: string | null
  is_read: boolean
  created_at: string
}

const authStore = useAuthStore()
const router = useRouter()
const notifications = ref<Notification[]>([])
const isOpen = ref(false)
const unreadCount = ref(0)

const fetchNotifications = async () => {
  if (!authStore.user) return
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', authStore.user.id)
    .order('created_at', { ascending: false })
    .limit(20)
  if (data) {
    notifications.value = data
    unreadCount.value = data.filter(n => !n.is_read).length
  }
}

const markAllRead = async () => {
  if (!authStore.user || unreadCount.value === 0) return
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', authStore.user.id)
    .eq('is_read', false)
  notifications.value = notifications.value.map(n => ({ ...n, is_read: true }))
  unreadCount.value = 0
}

const markRead = async (n: Notification) => {
  if (!n.is_read) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', n.id)
    const idx = notifications.value.findIndex(x => x.id === n.id)
    if (idx >= 0 && notifications.value[idx]) {
      notifications.value[idx]!.is_read = true
    }
    unreadCount.value = Math.max(0, unreadCount.value - 1)
  }
  isOpen.value = false

  if (n.type === 'question_pending') {
    router.push({ path: '/admin', query: { tab: 'questions', status: 'pending' } })
  } else if (n.link) {
    router.push(n.link)
  }
}

let channel: ReturnType<typeof supabase.channel> | null = null
const bellRef = ref<HTMLElement | null>(null)

const handleClickOutside = (event: MouseEvent) => {
  if (bellRef.value && !bellRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

onMounted(async () => {
  await fetchNotifications()
  window.addEventListener('click', handleClickOutside)
  if (!authStore.user) return
  channel = supabase
    .channel('notifications-realtime')
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'notifications',
      filter: `user_id=eq.${authStore.user.id}`
    }, (payload) => {
      notifications.value.unshift(payload.new as Notification)
      unreadCount.value++
    })
    .subscribe()
})

onUnmounted(() => { 
  channel?.unsubscribe()
  window.removeEventListener('click', handleClickOutside)
})

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `hace ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  return `hace ${Math.floor(hrs / 24)}d`
}
</script>

<template>
  <div class="relative" ref="bellRef">
    <!-- Bell button -->
    <button
      @click="isOpen = !isOpen"
      class="relative flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
    >
      <BellIcon class="w-5 h-5" />
      <span
        v-if="unreadCount > 0"
        class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-[10px] font-black rounded-full px-1 animate-pulse"
      >
        {{ unreadCount > 9 ? '9+' : unreadCount }}
      </span>
    </button>

    <!-- Dropdown -->
    <Transition
      enter-active-class="transition ease-out duration-150"
      enter-from-class="opacity-0 scale-95 translate-y-1"
      enter-to-class="opacity-100 scale-100 translate-y-0"
      leave-active-class="transition ease-in duration-100"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden"
      >
        <!-- Header -->
        <div class="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <h3 class="font-bold text-slate-800 text-sm">Notificaciones</h3>
          <button
            v-if="unreadCount > 0"
            @click="markAllRead"
            class="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
          >
            <CheckCheckIcon class="w-3.5 h-3.5" /> Marcar todas
          </button>
        </div>

        <!-- List -->
        <div class="max-h-80 overflow-y-auto">
          <div v-if="notifications.length === 0" class="p-6 text-center text-sm text-slate-400">
            No hay notificaciones
          </div>
          <div
            v-for="n in notifications"
            :key="n.id"
            @click="markRead(n)"
            class="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors border-b border-slate-100 last:border-0"
            :class="!n.is_read ? 'bg-blue-50/60' : ''"
          >
            <div class="flex-shrink-0 mt-0.5">
              <div class="w-2 h-2 rounded-full mt-1.5" :class="!n.is_read ? 'bg-blue-500' : 'bg-transparent'"></div>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs text-slate-700 leading-relaxed" :class="!n.is_read ? 'font-semibold' : ''">
                {{ n.message }}
              </p>
              <p class="text-[10px] text-slate-400 mt-1">{{ timeAgo(n.created_at) }}</p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
