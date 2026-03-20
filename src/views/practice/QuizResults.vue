<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePracticeStore } from '@/stores/practice'
import { 
  TrophyIcon, 
  XCircleIcon, 
  CheckCircle2Icon, 
  ArrowLeftIcon, 
  RotateCcwIcon,
  HelpCircleIcon
} from 'lucide-vue-next'

const router = useRouter()
const practiceStore = usePracticeStore()

onMounted(() => {
  if (practiceStore.questions.length === 0 || !practiceStore.isFinished) {
    router.push('/practice')
  }
})

const score = practiceStore.getScore()
const total = practiceStore.questions.length
const percentage = Math.round((score / total) * 100)

const getMessage = () => {
  if (percentage === 100) return '¡Puntaje Perfecto! Estás listo para el examen.'
  if (percentage >= 70) return '¡Excelente trabajo! Sigue así.'
  if (percentage >= 50) return 'Buen progreso. Repasa los temas donde fallaste.'
  return 'Sigue estudiando. ¡Tú puedes lograrlo!'
}

const getFeedbackColor = () => {
  if (percentage >= 70) return 'text-green-600 bg-green-50'
  if (percentage >= 50) return 'text-yellow-600 bg-yellow-50'
  return 'text-red-600 bg-red-50'
}

const retryQuiz = () => {
  router.push('/practice')
}
</script>

<template>
  <div v-if="practiceStore.questions.length > 0" class="max-w-4xl mx-auto px-6 py-12">
    <!-- Results Header Card -->
    <div class="bg-white rounded-3xl shadow-xl border border-gray-100 p-10 text-center mb-12 relative overflow-hidden">
      <div class="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
      
      <div :class="['w-24 h-24 mx-auto rounded-full flex items-center justify-center mb-6 shadow-md', percentage >= 50 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600']">
        <TrophyIcon v-if="percentage >= 70" class="w-12 h-12" />
        <CheckCircle2Icon v-else-if="percentage >= 50" class="w-12 h-12" />
        <XCircleIcon v-else class="w-12 h-12" />
      </div>

      <h1 class="text-4xl font-extrabold text-gray-900 mb-2">{{ percentage }}%</h1>
      <p class="text-xl font-bold text-gray-700 mb-2">Tu puntaje: {{ score }} / {{ total }}</p>
      <p :class="['text-lg font-medium px-6 py-2 rounded-full inline-block', getFeedbackColor()]">
        {{ getMessage() }}
      </p>

      <div class="mt-10 flex flex-col sm:flex-row justify-center gap-4">
        <button @click="retryQuiz" class="inline-flex items-center justify-center px-8 py-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg">
          <RotateCcwIcon class="w-5 h-5 mr-2" />
          Nueva Práctica
        </button>
        <RouterLink to="/study" class="inline-flex items-center justify-center px-8 py-4 bg-white text-gray-700 rounded-xl font-bold border-2 border-gray-100 hover:border-gray-200 hover:bg-gray-50 transition-all">
          Ir a Estudiar
          <ArrowLeftIcon class="w-5 h-5 ml-2 rotate-180" />
        </RouterLink>
      </div>
    </div>

    <!-- Review Section -->
    <h2 class="text-2xl font-bold text-gray-800 mb-8 border-b-2 border-gray-100 pb-4">Revisión de respuestas</h2>
    
    <div class="space-y-8">
      <div v-for="(q, i) in practiceStore.questions" :key="q.id" class="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 transition-all hover:shadow-md">
        <div class="flex items-start justify-between mb-6">
          <span class="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center font-black text-sm mr-4">
            {{ i + 1 }}
          </span>
          <p class="flex-grow text-lg font-bold text-gray-800 leading-snug">
            {{ q.question_text }}
          </p>
          <div class="ml-4">
            <CheckCircle2Icon v-if="practiceStore.currentAnswers[q.id] === q.correct_option_index" class="w-7 h-7 text-green-500" />
            <XCircleIcon v-else class="w-7 h-7 text-red-500" />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 mb-6">
          <div 
            v-for="(opt, idx) in q.options" 
            :key="idx"
            :class="[
              'p-4 rounded-xl border-2 text-sm font-bold transition-colors',
              idx === q.correct_option_index 
                ? 'bg-green-50 border-green-300 text-green-900 ring-2 ring-green-500/10' 
                : (idx === practiceStore.currentAnswers[q.id] ? 'bg-red-50 border-red-300 text-red-900 ring-2 ring-red-500/10' : 'bg-white border-gray-100 text-gray-500')
            ]"
          >
            <span class="mr-2">{{ String.fromCharCode(65 + idx) }})</span>
            {{ opt }}
            <span v-if="idx === q.correct_option_index" class="float-right text-[10px] uppercase font-black bg-green-200 text-green-800 px-2 py-0.5 rounded shadow-sm">Correcta</span>
            <span v-else-if="idx === practiceStore.currentAnswers[q.id]" class="float-right text-[10px] uppercase font-black bg-red-200 text-red-800 px-2 py-0.5 rounded shadow-sm">Tu elección</span>
          </div>
        </div>

        <div v-if="q.explanation" class="bg-blue-50/50 rounded-xl p-5 border border-blue-100">
          <div class="flex items-center gap-2 text-blue-700 font-black text-xs uppercase mb-2 tracking-widest">
            <HelpCircleIcon class="w-4 h-4" />
            Explicación
          </div>
          <p class="text-sm text-gray-700 leading-relaxed font-medium">
            {{ q.explanation }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
