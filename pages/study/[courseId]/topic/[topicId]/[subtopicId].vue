<script setup lang="ts">
const route = useRoute()
const authStore = useAuthStore()
const supabase = useSupabaseClient()

import {
  CheckIcon,
  XIcon,
  HeartIcon,
  TrophyIcon,
  HelpCircleIcon,
  ArrowLeftIcon,
  ZapIcon,
  BookOpenIcon
} from 'lucide-vue-next'

type ContentDetails = {
  id: string
  name: string
  content: string
  parent_name?: string
  grandparent_name?: string
}

type Question = {
  id: string
  question_text: string
  options: string[]
  correct_option_index: number
  explanation: string
}

const item = ref<ContentDetails | null>(null)
const questions = ref<Question[]>([])
const loading = ref(true)
const userHearts = ref(5)

// Quiz state
const phase = ref<'intro' | 'quiz' | 'done'>('intro')
const currentQuestionIndex = ref(0)
const selectedAnswer = ref<number | null>(null)
const isAnswerChecked = ref(false)
const isCorrect = ref(false)
const revealExplanation = ref(false)
const xpEarned = ref(0)

const progress = computed(() => {
  if (!questions.value.length) return 0
  if (phase.value === 'done') return 100
  return Math.round((currentQuestionIndex.value / questions.value.length) * 100)
})

const currentQuestion = computed(() => questions.value[currentQuestionIndex.value])

const loadLesson = async () => {
  const subtopicId = route.params.subtopicId as string
  const topicId = route.params.topicId as string
  loading.value = true
  try {
    const { data } = await supabase
      .from('subtopics')
      .select('*, topics(name, courses(name))')
      .eq('id', subtopicId)
      .single()

    if (data) {
      const d = data as any
      item.value = {
        id: d.id,
        name: d.name,
        content: d.content || '',
        parent_name: d.topics?.name,
        grandparent_name: d.topics?.courses?.name
      }
    }

    const { data: qData } = await supabase
      .from('questions')
      .select('*')
      .eq('status', 'approved')
      .or(`subtopic_id.eq.${subtopicId},and(topic_id.eq.${topicId},subtopic_id.is.null)`)

    if (qData) {
      questions.value = qData as Question[]
    }

    if (!item.value?.content && questions.value.length > 0) {
      phase.value = 'quiz'
    } else {
      phase.value = 'intro'
    }

    if (authStore.user) {
      const { data: stats } = await supabase
        .from('user_stats')
        .select('hearts')
        .eq('user_id', authStore.user.id)
        .single()
      if (stats) userHearts.value = (stats as any).hearts
    }
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

watch(() => route.params.subtopicId, (id) => {
  if (id) {
    item.value = null
    questions.value = []
    phase.value = 'intro'
    currentQuestionIndex.value = 0
    selectedAnswer.value = null
    isAnswerChecked.value = false
    revealExplanation.value = false
    loadLesson()
  }
})

onMounted(loadLesson)

const startQuiz = () => {
  if (questions.value.length > 0) {
    phase.value = 'quiz'
    currentQuestionIndex.value = 0
    selectedAnswer.value = null
    isAnswerChecked.value = false
  } else {
    finishLesson()
  }
}

const checkAnswer = async () => {
  if (selectedAnswer.value === null) return
  isCorrect.value = selectedAnswer.value === currentQuestion.value.correct_option_index
  isAnswerChecked.value = true

  if (!isCorrect.value) {
    userHearts.value = Math.max(0, userHearts.value - 1)
    if (authStore.user) {
      await supabase.from('user_stats')
        .update({ hearts: userHearts.value } as any)
        .eq('user_id', authStore.user.id)
    }
  }
}

const nextStep = async () => {
  if (currentQuestionIndex.value < questions.value.length - 1) {
    currentQuestionIndex.value++
    selectedAnswer.value = null
    isAnswerChecked.value = false
    revealExplanation.value = false
  } else {
    await finishLesson()
  }
}

const finishLesson = async () => {
  // Calculate XP first (10 per question, minimum 5 for completing)
  xpEarned.value = Math.max(5, questions.value.length * 10)
  phase.value = 'done'

  if (authStore.user) {
    const subtopicId = route.params.subtopicId as string

    // Mark as completed
    const { error: progressErr } = await supabase.from('user_progress').upsert({
      user_id: authStore.user.id,
      subtopic_id: subtopicId,
      completed: true
    } as any)
    if (progressErr) console.error('progress error:', progressErr)

    // Increment XP in user_stats
    const { data: stats, error: statsErr } = await supabase
      .from('user_stats')
      .select('total_xp, streak')
      .eq('user_id', authStore.user.id)
      .single()
    if (statsErr) console.error('stats fetch error:', statsErr)

    const currentXp = Number((stats as any)?.total_xp ?? 0)
    const newXp = currentXp + xpEarned.value
    console.log(`[XP] ${currentXp} + ${xpEarned.value} = ${newXp}`)

    const { error: updateErr } = await supabase
      .from('user_stats')
      .update({ total_xp: newXp, last_activity_at: new Date().toISOString() } as any)
      .eq('user_id', authStore.user.id)
    if (updateErr) console.error('stats update error:', updateErr)

    // Increment weekly XP in user_leagues
    const { data: league, error: leagueErr } = await supabase
      .from('user_leagues')
      .select('weekly_xp')
      .eq('user_id', authStore.user.id)
      .single()
    if (leagueErr) console.error('league fetch error:', leagueErr)

    const currentWeekly = Number((league as any)?.weekly_xp ?? 0)
    const newWeekly = currentWeekly + xpEarned.value
    const { error: leagueUpdateErr } = await supabase
      .from('user_leagues')
      .update({ weekly_xp: newWeekly } as any)
      .eq('user_id', authStore.user.id)
    if (leagueUpdateErr) console.error('league update error:', leagueUpdateErr)
  }
}

const footerBg = computed(() => {
  if (!isAnswerChecked.value) return 'bg-white border-slate-200'
  return isCorrect.value ? 'bg-success-50 border-success-200' : 'bg-danger-50 border-danger-200'
})

const actionButtonClass = computed(() => {
  if (phase.value === 'done') return 'bg-primary-500 text-white shadow-[0_6px_0_0_#1d4ed8] hover:bg-primary-400'
  if (isAnswerChecked.value) return isCorrect.value
    ? 'bg-success-500 text-white shadow-[0_6px_0_0_#15803d] hover:bg-success-400'
    : 'bg-danger-500 text-white shadow-[0_6px_0_0_#b91c1c] hover:bg-danger-400'
  if (phase.value === 'intro') return 'bg-primary-500 text-white shadow-[0_6px_0_0_#1d4ed8] hover:bg-primary-400'
  if (selectedAnswer.value !== null) return 'bg-primary-500 text-white shadow-[0_6px_0_0_#1d4ed8] hover:bg-primary-400'
  return 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
})

const actionLabel = computed(() => {
  if (phase.value === 'done') return 'Continuar'
  if (isAnswerChecked.value) return 'Siguiente →'
  if (phase.value === 'intro') return questions.value.length > 0 ? 'Iniciar Práctica' : 'Completar Lección'
  return 'Comprobar'
})

const handleAction = () => {
  if (phase.value === 'done') {
    useRouter().push('/study')
    return
  }
  if (phase.value === 'intro') { startQuiz(); return }
  if (isAnswerChecked.value) { nextStep(); return }
  checkAnswer()
}
</script>

<template>
  <div class="fixed inset-0 z-50 bg-slate-50 flex flex-col overflow-hidden">

    <!-- ── Header ── -->
    <header class="flex-shrink-0 bg-white border-b border-slate-100 shadow-sm">
      <div class="h-14 px-4 md:px-8 flex items-center gap-3 md:gap-6">
        <!-- Close -->
        <NuxtLink
          to="/study"
          class="flex-shrink-0 p-2 rounded-xl hover:bg-slate-100 transition-colors text-slate-500 hover:text-slate-700 active:scale-95"
        >
          <ArrowLeftIcon class="w-5 h-5" />
        </NuxtLink>

        <!-- Progress bar -->
        <div class="flex-1 flex items-center gap-2">
          <div class="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-700 ease-out"
              :class="phase === 'done' ? 'bg-success-500' : 'bg-primary-500'"
              :style="{ width: `${progress}%` }"
            />
          </div>
          <span class="text-[11px] font-black text-slate-400 flex-shrink-0 tabular-nums">
            {{ progress }}%
          </span>
        </div>

        <!-- Hearts -->
        <div class="flex items-center gap-1 flex-shrink-0" :class="userHearts <= 1 ? 'text-danger-500 animate-pulse' : 'text-danger-400'">
          <HeartIcon class="w-5 h-5 fill-current" />
          <span class="font-black text-sm">{{ userHearts }}</span>
        </div>
      </div>

      <!-- Breadcrumb -->
      <div v-if="item && phase !== 'done'" class="px-4 md:px-8 pb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-400 overflow-hidden">
        <span class="truncate max-w-[80px]">{{ item.grandparent_name }}</span>
        <span>›</span>
        <span class="truncate max-w-[120px]">{{ item.parent_name }}</span>
        <span>›</span>
        <span class="text-slate-600 font-black truncate">{{ item.name }}</span>
      </div>
    </header>

    <!-- ── Main Content ── -->
    <main class="flex-1 overflow-y-auto">
      <div class="w-full max-w-2xl mx-auto px-4 py-8 md:py-12">

        <!-- Loading -->
        <div v-if="loading" class="flex flex-col items-center justify-center h-full py-24 gap-4">
          <div class="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
          <p class="text-slate-400 font-bold uppercase tracking-widest text-xs">Preparando lección...</p>
        </div>

        <template v-else>
          <!-- ① Intro / Theory -->
          <div v-if="phase === 'intro'" class="space-y-6 animate-fade-in-up">
            <div class="space-y-2">
              <h1 class="text-3xl md:text-4xl font-black text-slate-800 leading-tight">{{ item?.name }}</h1>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="inline-flex items-center gap-1.5 text-xs font-black text-primary-700 bg-primary-50 px-3 py-1.5 rounded-xl border border-primary-100">
                  <BookOpenIcon class="w-3 h-3" /> Teoría
                </span>
                <span v-if="questions.length > 0" class="inline-flex items-center gap-1.5 text-xs font-black text-warning-700 bg-warning-50 px-3 py-1.5 rounded-xl border border-warning-100">
                  <ZapIcon class="w-3 h-3" /> {{ questions.length }} preguntas · +{{ questions.length * 10 }} XP
                </span>
              </div>
            </div>

            <div
              v-if="item?.content"
              class="prose prose-lg max-w-none text-slate-700 leading-relaxed bg-white p-6 md:p-10 rounded-3xl border-2 border-slate-100 shadow-sm lesson-content"
              v-html="item.content"
            />
            <div v-else class="bg-white rounded-3xl p-10 text-center border-2 border-dashed border-slate-200">
              <BookOpenIcon class="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p class="text-slate-400 font-bold">Sin contenido teórico.</p>
              <p class="text-slate-300 text-sm mt-1">Procede directamente a las preguntas.</p>
            </div>
          </div>

          <!-- ② Quiz -->
          <div v-else-if="phase === 'quiz'" class="space-y-6">
            <!-- Question counter -->
            <div class="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-widest">
              <span>Pregunta {{ currentQuestionIndex + 1 }} de {{ questions.length }}</span>
              <span class="flex items-center gap-1 text-warning-600">
                <ZapIcon class="w-3 h-3" /> +10 XP
              </span>
            </div>

            <!-- Question text -->
            <h2 class="text-xl md:text-2xl font-black text-slate-800 leading-snug animate-fade-in-up">
              {{ currentQuestion?.question_text }}
            </h2>

            <!-- Options -->
            <div class="space-y-3">
              <button
                v-for="(opt, oIdx) in currentQuestion?.options"
                :key="oIdx"
                @click="!isAnswerChecked && (selectedAnswer = oIdx)"
                :disabled="isAnswerChecked"
                class="w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all relative cursor-pointer select-none animate-pop-in"
                :style="`animation-delay: ${oIdx * 70}ms; animation-fill-mode: both;`"
                :class="[
                  isAnswerChecked
                    ? oIdx === currentQuestion.correct_option_index
                      ? 'border-success-400 bg-success-50 shadow-[0_4px_0_0_theme(colors.success.200)]'
                      : selectedAnswer === oIdx
                        ? 'border-danger-400 bg-danger-50 shadow-[0_4px_0_0_theme(colors.danger.200)]'
                        : 'border-slate-100 bg-slate-50/50 opacity-50'
                    : selectedAnswer === oIdx
                      ? 'border-primary-400 bg-primary-50 shadow-[0_4px_0_0_theme(colors.primary.200)] -translate-y-0.5'
                      : 'border-slate-200 bg-white shadow-sm hover:border-primary-300 hover:bg-primary-50/40 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none'
                ]"
              >
                <!-- Letter badge -->
                <div
                  class="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 transition-all"
                  :class="[
                    isAnswerChecked
                      ? oIdx === currentQuestion.correct_option_index
                        ? 'bg-success-500 text-white'
                        : selectedAnswer === oIdx
                          ? 'bg-danger-500 text-white'
                          : 'bg-slate-200 text-slate-400'
                      : selectedAnswer === oIdx
                        ? 'bg-primary-500 text-white'
                        : 'bg-slate-100 text-slate-500'
                  ]"
                >
                  {{ String.fromCharCode(65 + oIdx) }}
                </div>

                <span class="flex-1 font-semibold text-base leading-snug"
                  :class="isAnswerChecked
                    ? oIdx === currentQuestion.correct_option_index ? 'text-success-800 font-bold'
                    : selectedAnswer === oIdx ? 'text-danger-800 font-bold' : 'text-slate-500'
                    : selectedAnswer === oIdx ? 'text-primary-800 font-bold' : 'text-slate-700'"
                >
                  {{ opt }}
                </span>

                <!-- Result icon -->
                <div v-if="isAnswerChecked" class="flex-shrink-0">
                  <div v-if="oIdx === currentQuestion.correct_option_index" class="w-7 h-7 rounded-full bg-success-500 flex items-center justify-center">
                    <CheckIcon class="w-4 h-4 text-white" />
                  </div>
                  <div v-else-if="selectedAnswer === oIdx" class="w-7 h-7 rounded-full bg-danger-500 flex items-center justify-center">
                    <XIcon class="w-4 h-4 text-white" />
                  </div>
                </div>
              </button>
            </div>

            <!-- Explanation panel -->
            <Transition
              enter-active-class="transition-all duration-300 ease-out"
              enter-from-class="opacity-0 translate-y-3"
              enter-to-class="opacity-100 translate-y-0"
            >
              <div
                v-if="revealExplanation && currentQuestion?.explanation"
                class="flex items-start gap-3 p-5 rounded-3xl border-2"
                :class="isCorrect ? 'bg-success-50 border-success-200' : 'bg-primary-950 border-primary-900'"
              >
                <HelpCircleIcon class="w-5 h-5 mt-0.5 flex-shrink-0" :class="isCorrect ? 'text-success-600' : 'text-primary-300'" />
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest mb-1" :class="isCorrect ? 'text-success-600' : 'text-primary-400'">
                    Explicación
                  </p>
                  <p class="font-medium leading-relaxed text-sm" :class="isCorrect ? 'text-success-900' : 'text-primary-100'">
                    {{ currentQuestion.explanation }}
                  </p>
                </div>
              </div>
            </Transition>
          </div>

          <!-- ③ Completion -->
          <div v-else-if="phase === 'done'" class="flex flex-col items-center text-center space-y-8 py-10 animate-pop-in">
            <!-- Trophy -->
            <div class="relative">
              <div class="w-32 h-32 md:w-40 md:h-40 bg-warning-400 rounded-full flex items-center justify-center shadow-[0_8px_0_0_#b45309] relative z-10 animate-pulse">
                <TrophyIcon class="w-16 h-16 md:w-20 md:h-20 text-white" />
              </div>
            </div>

            <div>
              <h1 class="text-4xl font-black text-slate-800 mb-1">¡Impresionante!</h1>
              <p class="text-slate-400 font-bold uppercase tracking-widest text-sm">Lección completada</p>
            </div>

            <!-- Stats row -->
            <div class="flex gap-4 w-full max-w-xs">
              <div class="flex-1 bg-warning-50 p-5 rounded-3xl border-2 border-warning-100 text-center shadow-sm">
                <ZapIcon class="w-6 h-6 text-warning-500 mx-auto mb-1" />
                <p class="text-[10px] font-black text-warning-600 uppercase tracking-wide">XP Ganada</p>
                <p class="text-3xl font-black text-warning-700">+{{ xpEarned }}</p>
              </div>
              <div class="flex-1 bg-danger-50 p-5 rounded-3xl border-2 border-danger-100 text-center shadow-sm">
                <HeartIcon class="w-6 h-6 text-danger-500 fill-danger-200 mx-auto mb-1" />
                <p class="text-[10px] font-black text-danger-600 uppercase tracking-wide">Corazones</p>
                <p class="text-3xl font-black text-danger-700">{{ userHearts }}</p>
              </div>
            </div>
          </div>
        </template>
      </div>
    </main>

    <!-- ── Footer / Action Bar ── -->
    <footer
      class="flex-shrink-0 border-t-2 px-4 md:px-8 py-4 md:py-5 transition-colors duration-300"
      :class="footerBg"
    >
      <div class="w-full max-w-2xl mx-auto flex items-center gap-4">
        <!-- Feedback message -->
        <div v-if="isAnswerChecked && phase === 'quiz'" class="flex-1 flex items-center gap-3 animate-fade-in-up min-w-0">
          <div
            class="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm"
            :class="isCorrect ? 'bg-success-500' : 'bg-danger-500'"
          >
            <CheckIcon v-if="isCorrect" class="w-6 h-6 text-white" />
            <XIcon v-else class="w-6 h-6 text-white" />
          </div>
          <div class="min-w-0">
            <p class="font-black text-lg leading-tight" :class="isCorrect ? 'text-success-800' : 'text-danger-800'">
              {{ isCorrect ? '¡Excelente!' : 'Respuesta incorrecta' }}
            </p>
            <button
              v-if="!isCorrect && currentQuestion?.explanation && !revealExplanation"
              @click="revealExplanation = true"
              class="text-xs font-bold text-danger-600 hover:text-danger-800 underline mt-0.5 transition-colors"
            >
              Ver explicación ↑
            </button>
          </div>
        </div>
        <div v-else class="flex-1 hidden md:block" />

        <!-- CTA Button -->
        <button
          @click="handleAction"
          :disabled="phase === 'quiz' && !isAnswerChecked && selectedAnswer === null"
          class="flex-shrink-0 px-10 md:px-16 py-4 rounded-2xl font-black uppercase tracking-widest text-lg active:translate-y-1 active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          :class="actionButtonClass"
        >
          {{ actionLabel }}
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.lesson-content :deep(h2) {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.4rem;
  margin-top: 1.75rem;
  margin-bottom: 0.5rem;
  color: #1e293b;
}
.lesson-content :deep(h3) {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.1rem;
  margin-top: 1.25rem;
  color: #334155;
}
.lesson-content :deep(p) {
  margin-bottom: 1.25rem;
  line-height: 1.8;
  color: #475569;
}
.lesson-content :deep(ul),
.lesson-content :deep(ol) {
  margin-left: 1.5rem;
  margin-bottom: 1.25rem;
  color: #475569;
}
.lesson-content :deep(li) { margin-bottom: 0.4rem; }
.lesson-content :deep(strong) { color: #1e293b; font-weight: 700; }
</style>
