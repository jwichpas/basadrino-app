<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePracticeStore } from '@/stores/practice'
import { ChevronRightIcon, ChevronLeftIcon, CheckCircleIcon } from 'lucide-vue-next'

const router = useRouter()
const practiceStore = usePracticeStore()

const currentIdx = ref(0)
const selectedOption = ref<number | null>(null)

onMounted(() => {
  if (practiceStore.questions.length === 0) {
    router.push('/practice')
  }
  const t = setInterval(() => { seconds.value++ }, 1000)
  return () => clearInterval(t)
})

const currentQuestion = computed(() => practiceStore.questions[currentIdx.value])
const isLastQuestion = computed(() => currentIdx.value === practiceStore.questions.length - 1)
const progress = computed(() => ((currentIdx.value + 1) / practiceStore.questions.length) * 100)
const seconds = ref(0)

const selectOption = (idx: number) => {
  if (!currentQuestion.value) return
  selectedOption.value = idx
  practiceStore.answerQuestion(currentQuestion.value.id, idx)
}

const nextQuestion = () => {
  if (isLastQuestion.value) {
    practiceStore.finishQuiz()
    router.push('/practice/results')
  } else {
    currentIdx.value++
    const nextQ = practiceStore.questions[currentIdx.value]
    selectedOption.value = nextQ ? (practiceStore.currentAnswers[nextQ.id] ?? null) : null
  }
}

const prevQuestion = () => {
  if (currentIdx.value > 0) {
    currentIdx.value--
    const prevQ = practiceStore.questions[currentIdx.value]
    if (prevQ) selectedOption.value = practiceStore.currentAnswers[prevQ.id] ?? null
  }
}

const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60 < 10 ? '0' : '')}${s % 60}`
</script>

<template>
  <div v-if="currentQuestion" class="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-12 flex flex-col min-h-[calc(100vh-8rem)]">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6 gap-2">
      <span class="bg-blue-600 text-white text-xs font-black px-3 py-1.5 rounded-full uppercase tracking-tight shadow-sm flex-shrink-0">
        {{ currentIdx + 1 }} / {{ practiceStore.questions.length }}
      </span>

      <!-- Progress bar -->
      <div class="flex-1 bg-gray-100 h-2.5 rounded-full overflow-hidden mx-2">
        <div
          class="bg-gradient-to-r from-blue-500 to-indigo-600 h-full transition-all duration-500 rounded-full"
          :style="{ width: `${progress}%` }"
        ></div>
      </div>

      <span class="text-gray-500 font-bold text-sm flex-shrink-0">⏱ {{ formatTime(seconds) }}</span>
    </div>

    <!-- Finish button -->
    <div class="flex justify-end mb-4">
      <button @click="practiceStore.finishQuiz(); router.push('/practice/results')" class="text-xs font-bold text-red-500 hover:text-red-700 uppercase tracking-wide border-b border-transparent hover:border-red-300 transition-colors">
        Finalizar
      </button>
    </div>

    <!-- Question Card -->
    <div class="bg-white rounded-2xl sm:rounded-3xl shadow-lg border border-gray-100 p-5 sm:p-10 flex-grow mb-6 flex flex-col justify-center">
      <h2 class="text-base sm:text-xl md:text-2xl font-extrabold text-gray-800 leading-snug mb-6 sm:mb-10 whitespace-pre-wrap">
        {{ currentQuestion.question_text }}
      </h2>

      <div class="grid grid-cols-1 gap-3">
        <button
          v-for="(option, idx) in currentQuestion.options"
          :key="idx"
          @click="selectOption(idx)"
          :class="[
            'group flex items-start p-4 sm:p-5 rounded-xl sm:rounded-2xl border-2 text-left transition-all active:scale-[0.98]',
            selectedOption === idx
              ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-400/20'
              : 'border-transparent bg-gray-50 hover:bg-white hover:border-gray-200 hover:shadow-md'
          ]"
        >
          <div :class="[
            'w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mr-3 sm:mr-4 font-black text-sm sm:text-base flex-shrink-0 transition-colors mt-0.5',
            selectedOption === idx ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-blue-600 border border-blue-100 shadow-sm'
          ]">
            {{ String.fromCharCode(65 + idx) }}
          </div>
          <span class="text-sm sm:text-base font-semibold flex-1 leading-snug" :class="selectedOption === idx ? 'text-blue-900' : 'text-gray-700'">
            {{ option }}
          </span>
          <CheckCircleIcon v-if="selectedOption === idx" class="ml-auto flex-shrink-0 w-5 h-5 text-blue-500" />
        </button>
      </div>
    </div>

    <!-- Navigation Footer -->
    <div class="flex gap-3 sm:gap-4">
      <button @click="prevQuestion" :disabled="currentIdx === 0"
        class="flex items-center justify-center px-4 sm:px-6 py-3.5 bg-white text-gray-600 rounded-xl font-bold border-2 border-gray-100 hover:border-gray-200 transition-all disabled:opacity-0 active:scale-95">
        <ChevronLeftIcon class="w-5 h-5" />
      </button>

      <button @click="nextQuestion" :disabled="selectedOption === null"
        class="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-md disabled:opacity-40 disabled:cursor-not-allowed active:scale-95">
        {{ isLastQuestion ? '🏁 Finalizar Examen' : 'Siguiente' }}
        <ChevronRightIcon v-if="!isLastQuestion" class="w-5 h-5" />
      </button>
    </div>
  </div>
</template>
