<script setup lang="ts">
defineOptions({ name: 'StudyIndex' })

const supabase = useSupabaseClient()
const authStore = useAuthStore()

import {
  BookOpenIcon,
  CheckCircleIcon,
  LockIcon,
  PlayIcon,
  FlameIcon,
  HeartIcon,
  TrophyIcon,
  ChevronRightIcon,
  ZapIcon,
  StarIcon
} from 'lucide-vue-next'

type Subtopic = {
  id: string
  name: string
  order_index: number
}

type Topic = {
  id: string
  name: string
  order_index: number
  subtopics: Subtopic[]
}

type Course = {
  id: string
  name: string
  topics: Topic[]
}

const courses = ref<Course[]>([])
const loading = ref(true)
const userProgress = ref<Set<string>>(new Set())
const userStats = ref({ streak: 0, hearts: 5, total_xp: 0 })
const expandedTopics = ref<Set<string>>(new Set())

const fetchData = async () => {
  loading.value = true
  try {
    const { data } = await supabase
      .from('courses')
      .select(`id, name, topics(id, name, order_index, subtopics(id, name, order_index))`)
      .order('created_at', { ascending: true })

    if (data) {
      const sorted = (data as unknown as Course[]).map(c => ({
        ...c,
        topics: c.topics
          ?.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
          .map(t => ({
            ...t,
            subtopics: t.subtopics?.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)) ?? []
          })) ?? []
      }))
      courses.value = sorted
      // Auto-expand first topic of first course
      if (sorted[0]?.topics[0]) expandedTopics.value.add(sorted[0].topics[0].id)
    }

    if (authStore.user) {
      const { data: prog } = await supabase
        .from('user_progress')
        .select('subtopic_id')
        .eq('user_id', authStore.user.id)
        .eq('completed', true)
      if (prog) userProgress.value = new Set((prog as { subtopic_id: string }[]).map(p => p.subtopic_id))

      const { data: stats } = await supabase
        .from('user_stats')
        .select('streak, hearts, total_xp')
        .eq('user_id', authStore.user.id)
        .single()
      if (stats) userStats.value = stats as typeof userStats.value
    }
  } catch (err) {
    console.error('Error:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)

const toggleTopic = (topicId: string) => {
  if (expandedTopics.value.has(topicId)) {
    expandedTopics.value.delete(topicId)
  } else {
    expandedTopics.value.add(topicId)
  }
}

const courseProgress = (course: Course) => {
  const allSubs = course.topics.flatMap(t => t.subtopics)
  if (!allSubs.length) return 0
  const done = allSubs.filter(s => userProgress.value.has(s.id)).length
  return Math.round((done / allSubs.length) * 100)
}

const topicProgress = (topic: Topic) => {
  if (!topic.subtopics.length) return 0
  const done = topic.subtopics.filter(s => userProgress.value.has(s.id)).length
  return Math.round((done / topic.subtopics.length) * 100)
}

const getFirstIncompleteSubtopic = (topic: Topic) => {
  return topic.subtopics.find(s => !userProgress.value.has(s.id)) ?? topic.subtopics[0]
}

const getCourseColor = (idx: number) => {
  const colors = [
    { bg: 'bg-primary-600', shadow: '#1d4ed8', icon: 'text-primary-100' },
    { bg: 'bg-info-600', shadow: '#0369a1', icon: 'text-info-100' },
    { bg: 'bg-success-600', shadow: '#15803d', icon: 'text-success-100' },
    { bg: 'bg-warning-600', shadow: '#b45309', icon: 'text-warning-100' },
  ]
  return colors[idx % colors.length]
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 pb-24">

    <!-- ── Stats Bar ── -->
    <div class="sticky top-16 z-30 bg-white border-b border-slate-100 shadow-sm">
      <div class="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div class="flex items-center gap-5">
          <!-- Streak -->
          <div class="flex items-center gap-1.5">
            <FlameIcon class="w-5 h-5 text-orange-500 fill-orange-400" />
            <span class="font-black text-slate-700 text-sm">{{ userStats.streak }}</span>
          </div>
          <!-- Hearts -->
          <div class="flex items-center gap-1.5">
            <HeartIcon class="w-5 h-5 fill-red-500 text-red-500" />
            <span class="font-black text-slate-700 text-sm">{{ userStats.hearts }}</span>
          </div>
          <!-- XP -->
          <div class="flex items-center gap-1.5">
            <ZapIcon class="w-5 h-5 text-primary-500 fill-primary-100" />
            <span class="font-black text-primary-700 text-sm">{{ userStats.total_xp }} XP</span>
          </div>
        </div>
        <NuxtLink
          to="/leaderboard"
          class="flex items-center gap-1.5 text-xs font-black text-warning-600 bg-warning-50 px-3 py-1.5 rounded-xl hover:bg-warning-100 transition-colors border border-warning-200"
        >
          <TrophyIcon class="w-4 h-4" />
          <span class="hidden sm:block">Ranking</span>
        </NuxtLink>
      </div>
    </div>

    <main class="max-w-2xl mx-auto px-4 py-8 space-y-10">

      <!-- Loading -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-24 gap-4">
        <div class="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
        <p class="text-slate-400 font-bold uppercase tracking-widest text-xs animate-pulse">Cargando tu ruta...</p>
      </div>

      <template v-else>
        <div
          v-for="(course, cIdx) in courses"
          :key="course.id"
          class="animate-fade-in-up"
          :style="`animation-delay: ${cIdx * 80}ms`"
        >
          <!-- ── Course Header Card ── -->
          <div
            class="relative rounded-3xl p-6 mb-6 overflow-hidden"
            :class="getCourseColor(cIdx).bg"
            :style="`box-shadow: 0 6px 0 0 ${getCourseColor(cIdx).shadow}`"
          >
            <div class="relative z-10">
              <p class="text-[10px] font-black uppercase tracking-[0.2em] opacity-70 text-white mb-1">
                Módulo {{ cIdx + 1 }}
              </p>
              <h2 class="text-2xl font-black text-white leading-tight mb-3">{{ course.name }}</h2>

              <!-- Course Progress -->
              <div class="flex items-center gap-3">
                <div class="flex-1 h-2 bg-white/25 rounded-full overflow-hidden">
                  <div
                    class="h-full bg-white rounded-full transition-all duration-700"
                    :style="`width: ${courseProgress(course)}%`"
                  />
                </div>
                <span class="text-xs font-black text-white/90">{{ courseProgress(course) }}%</span>
              </div>
            </div>
            <!-- Decorative blob -->
            <div class="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10 blur-sm" />
            <div class="absolute -right-2 -bottom-8 w-20 h-20 rounded-full bg-white/10" />
          </div>

          <!-- ── Topics List ── -->
          <div class="space-y-3">
            <div
              v-for="(topic, tIdx) in course.topics"
              :key="topic.id"
              class="animate-fade-in-up"
              :style="`animation-delay: ${(cIdx * 5 + tIdx) * 60}ms`"
            >
              <!-- Topic Header (collapsible) -->
              <button
                @click="toggleTopic(topic.id)"
                class="w-full bg-white rounded-2xl p-4 flex items-center gap-3 border border-slate-100 hover:border-primary-200 hover:shadow-md transition-all group active:scale-[0.99]"
                :class="expandedTopics.has(topic.id) ? 'shadow-md border-primary-200' : 'shadow-sm'"
              >
                <!-- Icon / Progress ring wrapper -->
                <div class="relative flex-shrink-0">
                  <div
                    class="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg transition-colors"
                    :class="topicProgress(topic) === 100
                      ? 'bg-success-500 text-white'
                      : topicProgress(topic) > 0
                        ? 'bg-primary-100 text-primary-700'
                        : 'bg-slate-100 text-slate-400 group-hover:bg-primary-50 group-hover:text-primary-500'"
                  >
                    <CheckCircleIcon v-if="topicProgress(topic) === 100" class="w-6 h-6" />
                    <BookOpenIcon v-else class="w-6 h-6" />
                  </div>
                  <!-- Small progress badge -->
                  <div
                    v-if="topicProgress(topic) > 0 && topicProgress(topic) < 100"
                    class="absolute -top-1.5 -right-1.5 bg-primary-500 text-white text-[9px] font-black rounded-full w-5 h-5 flex items-center justify-center"
                  >
                    {{ Math.round(topic.subtopics.filter(s => userProgress.has(s.id)).length) }}
                  </div>
                </div>

                <div class="flex-1 text-left min-w-0">
                  <p class="font-black text-slate-800 text-sm leading-snug truncate">{{ topic.name }}</p>
                  <div class="flex items-center gap-2 mt-1">
                    <div class="w-full max-w-[100px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        class="h-full rounded-full transition-all duration-500"
                        :class="topicProgress(topic) === 100 ? 'bg-success-500' : 'bg-primary-500'"
                        :style="`width: ${topicProgress(topic)}%`"
                      />
                    </div>
                    <span class="text-[10px] font-bold text-slate-400 flex-shrink-0">
                      {{ topic.subtopics.filter(s => userProgress.has(s.id)).length }}/{{ topic.subtopics.length }}
                    </span>
                  </div>
                </div>

                <div class="flex-shrink-0 flex items-center gap-2">
                  <!-- Start / Continue button -->
                  <NuxtLink
                    v-if="topic.subtopics.length > 0"
                    :to="`/study/${course.id}/topic/${topic.id}/${getFirstIncompleteSubtopic(topic).id}`"
                    @click.stop
                    class="hidden sm:flex items-center gap-1 text-xs font-black px-3 py-1.5 rounded-xl transition-all"
                    :class="topicProgress(topic) === 100
                      ? 'bg-success-50 text-success-700 hover:bg-success-100'
                      : 'bg-primary-50 text-primary-700 hover:bg-primary-100'"
                  >
                    <PlayIcon v-if="topicProgress(topic) < 100" class="w-3 h-3 fill-current" />
                    <CheckCircleIcon v-else class="w-3 h-3" />
                    {{ topicProgress(topic) === 100 ? 'Revisar' : topicProgress(topic) > 0 ? 'Continuar' : 'Iniciar' }}
                  </NuxtLink>
                  <ChevronRightIcon
                    class="w-5 h-5 text-slate-400 transition-transform duration-300"
                    :class="expandedTopics.has(topic.id) ? 'rotate-90' : ''"
                  />
                </div>
              </button>

              <!-- Subtopics Panel (collapsible) -->
              <Transition
                enter-active-class="transition-all duration-300 ease-out"
                enter-from-class="opacity-0 -translate-y-2"
                enter-to-class="opacity-100 translate-y-0"
                leave-active-class="transition-all duration-200 ease-in"
                leave-from-class="opacity-100 translate-y-0"
                leave-to-class="opacity-0 -translate-y-2"
              >
                <div v-if="expandedTopics.has(topic.id)" class="mt-2 pl-3 space-y-2">
                  <NuxtLink
                    v-for="(sub, sIdx) in topic.subtopics"
                    :key="sub.id"
                    :to="`/study/${course.id}/topic/${topic.id}/${sub.id}`"
                    class="flex items-center gap-3 p-3 rounded-2xl border-2 transition-all group active:scale-[0.98]"
                    :class="userProgress.has(sub.id)
                      ? 'bg-success-50 border-success-200 hover:border-success-300 hover:bg-success-100'
                      : 'bg-white border-slate-100 hover:border-primary-300 hover:bg-primary-50 shadow-sm'"
                    :style="`animation-delay: ${sIdx * 40}ms`"
                  >
                    <!-- Status icon -->
                    <div
                      class="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-xs transition-colors"
                      :class="userProgress.has(sub.id)
                        ? 'bg-success-500 text-white'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-primary-500 group-hover:text-white'"
                    >
                      <CheckCircleIcon v-if="userProgress.has(sub.id)" class="w-4 h-4" />
                      <PlayIcon v-else class="w-3.5 h-3.5 fill-current" />
                    </div>

                    <span
                      class="text-sm font-bold flex-1 min-w-0 truncate transition-colors"
                      :class="userProgress.has(sub.id) ? 'text-success-800' : 'text-slate-700 group-hover:text-primary-700'"
                    >
                      {{ sub.name }}
                    </span>

                    <div class="flex items-center gap-1 flex-shrink-0">
                      <ZapIcon v-if="!userProgress.has(sub.id)" class="w-3 h-3 text-warning-500" />
                      <span class="text-[10px] font-black"
                        :class="userProgress.has(sub.id) ? 'text-success-600' : 'text-warning-600'">
                        {{ userProgress.has(sub.id) ? '✓ +10 XP' : '+10 XP' }}
                      </span>
                    </div>

                    <ChevronRightIcon class="w-4 h-4 text-slate-300 group-hover:text-primary-400 flex-shrink-0" />
                  </NuxtLink>
                </div>
              </Transition>
            </div>
          </div>
        </div>

        <!-- Empty state -->
        <div v-if="!courses.length" class="text-center py-24">
          <div class="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center mx-auto mb-4">
            <BookOpenIcon class="w-10 h-10 text-slate-400" />
          </div>
          <h3 class="text-xl font-black text-slate-600 mb-2">Sin contenido aún</h3>
          <p class="text-slate-400 font-medium">El temario estará disponible pronto.</p>
        </div>
      </template>
    </main>
  </div>
</template>
