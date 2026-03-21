<script setup lang="ts">
const supabase = useSupabaseClient()
const authStore = useAuthStore()

import { 
  TrophyIcon, 
  ChevronLeftIcon,
  FlameIcon,
  StarIcon,
  TrendingUpIcon
} from 'lucide-vue-next'

type LeaderboardEntry = {
  user_id: string
  weekly_xp: number
  tier: string
  rank: number
  users: {
    email: string
  }
}

const leaderboard = ref<any[]>([])
const loading = ref(true)
const userRank = ref<number | null>(null)

const fetchLeaderboard = async () => {
  loading.value = true
  try {
    const { data, error } = await supabase
      .from('user_leagues')
      .select(`
        user_id,
        weekly_xp,
        tier,
        auth_users:user_id ( id )
      `)
      .order('weekly_xp', { ascending: false })
      .limit(50)

    if (data) {
      // Mocking names for now since we don't have a profiles table yet
      leaderboard.value = data.map((entry, index) => ({
        ...entry,
        rank: index + 1,
        name: `Estudiante #${entry.user_id.slice(0, 4)}`,
        isMe: entry.user_id === authStore.user?.id
      }))
      
      const me = leaderboard.value.find(l => l.isMe)
      if (me) userRank.value = me.rank
    }
  } catch (err) {
    console.error('Error fetching leaderboard:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchLeaderboard)

const getTierColor = (tier: string) => {
  switch (tier) {
    case 'bronze': return 'text-orange-600 bg-orange-100 border-orange-200'
    case 'silver': return 'text-slate-400 bg-slate-50 border-slate-200'
    case 'gold': return 'text-warning-600 bg-warning-50 border-warning-200'
    case 'platinum': return 'text-info-600 bg-info-50 border-info-200'
    case 'diamond': return 'text-primary-600 bg-primary-50 border-primary-200'
    default: return 'text-slate-600 bg-slate-100 border-slate-200'
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 pb-24">
    <!-- Header -->
    <header class="sticky top-0 z-30 bg-primary-600 text-white px-6 py-8 rounded-b-[3rem] shadow-sm overflow-hidden border-b border-primary-700/20">
      <!-- Decorative circles -->
      <div class="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
      <div class="absolute -bottom-10 -left-10 w-32 h-32 bg-primary-400/20 rounded-full blur-2xl"></div>

      <div class="relative z-10 flex flex-col items-center text-center">
        <div class="flex items-center gap-2 mb-2 animate-fade-in-up">
          <NuxtLink to="/study" class="p-2 hover:bg-white/20 rounded-full transition-colors -ml-10 active:scale-95">
            <ChevronLeftIcon class="w-6 h-6 text-white" />
          </NuxtLink>
          <h1 class="text-2xl font-black uppercase tracking-wider">Liga de Bronce</h1>
        </div>
        <p class="text-primary-100 text-xs font-bold uppercase tracking-widest opacity-80 animate-fade-in-up delay-75">Finaliza en 4 días • 12 horas</p>
        
        <!-- Trophy Banner -->
        <div class="mt-6 bg-white/20 backdrop-blur-md px-6 py-4 rounded-3xl flex items-center gap-4 shadow-sm animate-pop-in border border-white/30">
          <div class="w-12 h-12 bg-warning-400 rounded-2xl flex items-center justify-center shadow-lg transform -rotate-12">
            <TrophyIcon class="w-7 h-7 text-primary-900" />
          </div>
          <div class="text-left">
            <p class="text-xs font-bold text-primary-100 uppercase tracking-widest">Tu posición actual</p>
            <p class="text-2xl font-black">#{{ userRank || '--' }}</p>
          </div>
        </div>
      </div>
    </header>

    <main class="max-w-xl mx-auto px-4 mt-8">
      <!-- Promotion Zone Indicator -->
      <div class="mb-6 bg-success-50 border-2 border-success-100 p-4 rounded-2xl flex items-center gap-3 animate-fade-in-up delay-150">
        <TrendingUpIcon class="w-5 h-5 text-success-600" />
        <p class="text-sm font-bold text-success-700">¡Estás en la zona de ascenso a Liga de Plata!</p>
      </div>

      <!-- Leaderboard List -->
      <div class="space-y-3">
        <div v-if="loading" class="space-y-4">
          <div v-for="i in 5" :key="i" class="h-20 bg-slate-200 rounded-2xl animate-pulse delay-100"></div>
        </div>

        <template v-else>
          <div 
            v-for="(entry, index) in leaderboard" 
            :key="entry.user_id"
            class="group flex items-center gap-4 p-4 rounded-2xl transition-all duration-300 border-2 border-transparent animate-fade-in-up card"
            :style="`animation-delay: ${(150 + index * 50)}ms; animation-fill-mode: both;`"
            :class="[
              entry.isMe ? 'bg-primary-50 border-primary-200 shadow-sm' : 'hover:bg-slate-100 border-slate-100 bg-white'
            ]"
          >
            <!-- Rank Number -->
            <div class="w-8 text-center font-black" :class="{
              'text-warning-500 text-xl': entry.rank === 1,
              'text-slate-400 text-xl': entry.rank === 2,
              'text-orange-400 text-xl': entry.rank === 3,
              'text-slate-400': entry.rank > 3
            }">
              {{ entry.rank }}
            </div>

            <!-- Avatar placeholder -->
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white shadow-inner transform group-hover:scale-110 transition-transform"
              :class="[
                entry.isMe ? 'bg-primary-500' : 'bg-slate-200 text-slate-400'
              ]"
            >
              {{ entry.name[11] || '?' }}
            </div>

            <!-- Name and Tier -->
            <div class="flex-1">
              <div class="flex items-center gap-2">
                <span class="font-black text-slate-800" :class="{'text-primary-700': entry.isMe}">{{ entry.name }}</span>
                <span v-if="entry.isMe" class="text-[10px] bg-primary-600 text-white px-1.5 py-0.5 rounded-full uppercase font-black">TÚ</span>
              </div>
              <div class="flex items-center gap-1 mt-0.5">
                <StarIcon class="w-3 h-3 text-primary-400" />
                <span class="text-[10px] text-slate-400 font-bold uppercase tracking-tight">Novato • Admisión 2026</span>
              </div>
            </div>

            <!-- XP Points -->
            <div class="text-right">
              <span class="text-lg font-black text-slate-700">{{ entry.weekly_xp }}</span>
              <span class="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">XP</span>
            </div>
          </div>
        </template>
      </div>
    </main>

  </div>
</template>

<style scoped>
.shadow-inner {
  box-shadow: inset 0 2px 4px 0 rgba(0, 0, 0, 0.06);
}
</style>
