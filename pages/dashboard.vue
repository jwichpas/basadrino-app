<script setup lang="ts">
defineOptions({ name: 'UserDashboard' })

const supabase = useSupabaseClient()
const authStore = useAuthStore()
const router = useRouter()

import {
  FlameIcon,
  HeartIcon,
  ZapIcon,
  TrophyIcon,
  BookOpenIcon,
  PencilIcon,
  ChevronRightIcon,
  TargetIcon,
  StarIcon,
  ArrowRightIcon
} from 'lucide-vue-next'

// Redirect if not logged in
onMounted(async () => {
  if (!authStore.user) {
    await router.replace('/')
    return
  }
  await fetchDashboardData()
})

type RecentLesson = {
  subtopic_id: string
  updated_at: string
  subtopics?: { name: string; topics?: { name: string; courses?: { id: string; name: string } }}
}

const stats = ref({ streak: 0, hearts: 5, total_xp: 0, gems: 0 })
const leagueInfo = ref({ league: 'bronze', weekly_xp: 0 })
const totalCompleted = ref(0)
const totalSubtopics = ref(0)
const recentActivity = ref<RecentLesson[]>([])
const loading = ref(true)

const fetchDashboardData = async () => {
  if (!authStore.user) return
  loading.value = true
  try {
    // Stats
    const { data: s } = await supabase.from('user_stats').select('*').eq('user_id', authStore.user.id).single()
    if (s) stats.value = s as typeof stats.value

    // League
    const { data: l } = await supabase.from('user_leagues').select('league, weekly_xp').eq('user_id', authStore.user.id).single()
    if (l) leagueInfo.value = l as typeof leagueInfo.value

    // Progress
    const { count: done } = await supabase.from('user_progress').select('*', { count: 'exact', head: true }).eq('user_id', authStore.user.id).eq('completed', true)
    totalCompleted.value = done ?? 0

    const { count: total } = await supabase.from('subtopics').select('*', { count: 'exact', head: true })
    totalSubtopics.value = total ?? 0

    // Recent activity
    const { data: recent } = await supabase
      .from('user_progress')
      .select('subtopic_id, updated_at, subtopics(name, topics(name, courses(id, name)))')
      .eq('user_id', authStore.user.id)
      .eq('completed', true)
      .order('updated_at', { ascending: false })
      .limit(5)
    recentActivity.value = (recent ?? []) as RecentLesson[]

  } catch (err) {
    console.error('Dashboard error:', err)
  } finally {
    loading.value = false
  }
}

const overallProgress = computed(() => {
  if (!totalSubtopics.value) return 0
  return Math.round((totalCompleted.value / totalSubtopics.value) * 100)
})

const leagueLabel = computed(() => ({
  bronze: 'Bronce 🥉',
  silver: 'Plata 🥈',
  gold: 'Oro 🥇',
  diamond: 'Diamante 💎'
}[leagueInfo.value.league] ?? leagueInfo.value.league))

const leagueBg = computed(() => ({
  bronze: 'from-orange-400 to-yellow-500',
  silver: 'from-slate-400 to-slate-300',
  gold: 'from-yellow-400 to-amber-500',
  diamond: 'from-cyan-400 to-blue-500'
}[leagueInfo.value.league] ?? 'from-slate-400 to-slate-300'))

useSeoMeta({
  title: 'Mi Panel — Basadrino',
  description: 'Tu progreso, estadísticas y actividad reciente en Basadrino.'
})
</script>

<template>
  <div class="min-h-screen bg-slate-50 pb-24">
    <main class="max-w-3xl mx-auto px-4 py-8 space-y-6">

      <!-- Loading -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-24 gap-4">
        <div class="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
        <p class="text-slate-400 font-bold uppercase tracking-widest text-xs animate-pulse">Cargando panel...</p>
      </div>

      <template v-else>
        <!-- ── Welcome Header ── -->
        <div class="animate-fade-in-up">
          <p class="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Bienvenido de vuelta,</p>
          <h1 class="text-3xl font-black text-slate-800">
            {{ authStore.user?.email?.split('@')[0] }} 👋
          </h1>
        </div>

        <!-- ── Stats Row ── -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in-up" style="animation-delay:60ms">
          <!-- Racha -->
          <div class="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3">
            <div class="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <FlameIcon class="w-5 h-5 text-orange-500 fill-orange-400" />
            </div>
            <div>
              <p class="text-[10px] font-black text-slate-400 uppercase tracking-wide">Racha</p>
              <p class="text-2xl font-black text-slate-800">{{ stats.streak }}</p>
            </div>
          </div>
          <!-- Corazones -->
          <div class="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3">
            <div class="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <HeartIcon class="w-5 h-5 fill-red-400 text-red-500" />
            </div>
            <div>
              <p class="text-[10px] font-black text-slate-400 uppercase tracking-wide">Vidas</p>
              <p class="text-2xl font-black text-slate-800">{{ stats.hearts }}</p>
            </div>
          </div>
          <!-- XP Total -->
          <div class="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3">
            <div class="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <ZapIcon class="w-5 h-5 text-primary-600 fill-primary-100" />
            </div>
            <div>
              <p class="text-[10px] font-black text-slate-400 uppercase tracking-wide">XP Total</p>
              <p class="text-2xl font-black text-primary-700">{{ stats.total_xp }}</p>
            </div>
          </div>
          <!-- Completados -->
          <div class="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3">
            <div class="w-10 h-10 bg-success-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <TargetIcon class="w-5 h-5 text-success-600" />
            </div>
            <div>
              <p class="text-[10px] font-black text-slate-400 uppercase tracking-wide">Temas</p>
              <p class="text-2xl font-black text-success-700">{{ totalCompleted }}</p>
            </div>
          </div>
        </div>

        <!-- ── Overall Progress ── -->
        <div class="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm animate-fade-in-up" style="animation-delay:100ms">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-black text-slate-700">Progreso General</h2>
            <span class="text-sm font-black text-primary-600">{{ totalCompleted }}/{{ totalSubtopics }} subtemas</span>
          </div>
          <div class="h-4 bg-slate-100 rounded-full overflow-hidden">
            <div
              class="h-full bg-primary-500 rounded-full transition-all duration-1000 ease-out"
              :style="`width: ${overallProgress}%`"
            />
          </div>
          <p class="text-right text-xs font-bold text-slate-400 mt-1.5">{{ overallProgress }}% completado</p>
        </div>

        <!-- ── League Card ── -->
        <div
          class="rounded-3xl p-6 text-white shadow-md animate-fade-in-up relative overflow-hidden"
          style="animation-delay:140ms; background: linear-gradient(135deg, #f59e0b, #d97706)"
        >
          <div class="relative z-10">
            <p class="text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-1">Liga Actual</p>
            <h2 class="text-3xl font-black mb-3">{{ leagueLabel }}</h2>
            <div class="flex items-center gap-2">
              <ZapIcon class="w-4 h-4 fill-white/70" />
              <span class="text-sm font-bold opacity-90">{{ leagueInfo.weekly_xp }} XP esta semana</span>
            </div>
          </div>
          <div class="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10" />
          <div class="absolute -right-2 bottom-0 w-20 h-20 rounded-full bg-white/10" />
          <NuxtLink
            to="/leaderboard"
            class="absolute right-5 bottom-5 bg-white/20 hover:bg-white/30 text-white text-xs font-black px-3 py-1.5 rounded-xl transition-colors border border-white/30 flex items-center gap-1"
          >
            Ver Ranking <ChevronRightIcon class="w-3 h-3" />
          </NuxtLink>
        </div>

        <!-- ── Quick Actions ── -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in-up" style="animation-delay:180ms">
          <NuxtLink
            to="/study"
            class="bg-primary-600 text-white p-5 rounded-3xl flex items-center gap-4 hover:-translate-y-0.5 transition-all shadow-[0_6px_0_0_#1d4ed8] active:translate-y-1 active:shadow-none group"
          >
            <div class="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
              <BookOpenIcon class="w-6 h-6 group-hover:scale-110 transition-transform" />
            </div>
            <div class="flex-1 min-w-0">
              <p class="font-black text-lg leading-none">Continuar Estudiando</p>
              <p class="text-primary-200 text-sm font-semibold mt-0.5">Ruta de aprendizaje</p>
            </div>
            <ArrowRightIcon class="w-5 h-5 flex-shrink-0 opacity-70" />
          </NuxtLink>

          <NuxtLink
            to="/practice"
            class="bg-info-600 text-white p-5 rounded-3xl flex items-center gap-4 hover:-translate-y-0.5 transition-all shadow-[0_6px_0_0_#0369a1] active:translate-y-1 active:shadow-none group"
          >
            <div class="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
              <PencilIcon class="w-6 h-6 group-hover:scale-110 transition-transform" />
            </div>
            <div class="flex-1 min-w-0">
              <p class="font-black text-lg leading-none">Modo Práctica</p>
              <p class="text-info-200 text-sm font-semibold mt-0.5">Preguntas tipo examen</p>
            </div>
            <ArrowRightIcon class="w-5 h-5 flex-shrink-0 opacity-70" />
          </NuxtLink>
        </div>

        <!-- ── Recent Activity ── -->
        <div class="animate-fade-in-up" style="animation-delay:200ms">
          <h2 class="font-black text-slate-700 mb-3">Actividad Reciente</h2>
          <div v-if="recentActivity.length" class="space-y-2">
            <NuxtLink
              v-for="(act, idx) in recentActivity"
              :key="act.subtopic_id"
              :to="`/study/${(act.subtopics as any)?.topics?.courses?.id ?? ''}/topic/${''}/` + act.subtopic_id"
              class="flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm hover:border-success-200 hover:bg-success-50 transition-all group animate-fade-in-up"
              :style="`animation-delay: ${idx * 50}ms`"
            >
              <div class="w-9 h-9 bg-success-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <StarIcon class="w-4 h-4 text-success-600 fill-success-200" />
              </div>
              <div class="flex-1 min-w-0">
                <p class="font-bold text-sm text-slate-700 truncate group-hover:text-success-800">
                  {{ (act.subtopics as any)?.name ?? 'Subtema' }}
                </p>
                <p class="text-xs text-slate-400 font-medium truncate">
                  {{ (act.subtopics as any)?.topics?.courses?.name ?? '' }} · {{ (act.subtopics as any)?.topics?.name ?? '' }}
                </p>
              </div>
              <span class="text-xs font-black text-success-600 flex-shrink-0">✓ +10 XP</span>
            </NuxtLink>
          </div>
          <div v-else class="bg-white rounded-2xl p-6 border border-dashed border-slate-200 text-center">
            <p class="text-slate-400 font-medium text-sm">¡Aún no has completado ninguna lección!</p>
            <NuxtLink to="/study" class="text-primary-600 font-bold text-sm hover:underline mt-1 block">
              Empieza ahora →
            </NuxtLink>
          </div>
        </div>

      </template>
    </main>
  </div>
</template>
