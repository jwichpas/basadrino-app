<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { usePracticeStore } from '@/stores/practice'
import { PlayIcon, PencilIcon } from 'lucide-vue-next'

const router = useRouter()
const practiceStore = usePracticeStore()

type Course = {
  id: string
  name: string
  topics: {
    id: string
    name: string
  }[]
}

const courses = ref<Course[]>([])
const loading = ref(true)
const selectedCourses = ref<string[]>([])
const questionCount = ref(10)

const fetchSyllabusForPractice = async () => {
  loading.value = true
  try {
    const { data } = await supabase
      .from('courses')
      .select(`id, name, topics ( id, name )`)
      .order('created_at', { ascending: true })

    if (data) courses.value = data as unknown as Course[]
  } catch (err) {
    console.error('Error fetching courses:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchSyllabusForPractice)

const startQuiz = async () => {
  if (selectedCourses.value.length === 0) {
    alert('Selecciona al menos un curso para practicar.')
    return
  }
  loading.value = true

  try {
    const { data } = await supabase
      .from('questions')
      .select('*')
      .eq('status', 'approved')
      .in('course_id', selectedCourses.value)
      .limit(100)

    if (data && data.length > 0) {
      const shuffled = data.sort(() => 0.5 - Math.random())
      const selected = shuffled.slice(0, Math.min(questionCount.value, shuffled.length))
      practiceStore.setupQuiz(
        selected.map((q: { id: string; question_text: string; options: string[]; correct_option_index: number; explanation: string }) => ({
          id: q.id,
          question_text: q.question_text,
          options: q.options,
          correct_option_index: q.correct_option_index,
          explanation: q.explanation || '',
        }))
      )
      router.push('/practice/quiz')
    } else {
      alert('No hay preguntas en los cursos seleccionados. Agrega preguntas desde el panel Admin.')
    }
  } catch (err) {
    console.error('Error starting quiz:', err)
  } finally {
    loading.value = false
  }
}

const toggleCourseSelection = (id: string) => {
  if (selectedCourses.value.includes(id)) {
    selectedCourses.value = selectedCourses.value.filter((c) => c !== id)
  } else {
    selectedCourses.value.push(id)
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-12">
    <!-- Title -->
    <div class="text-center mb-8 sm:mb-12">
      <div class="inline-flex items-center justify-center w-14 h-14 bg-indigo-100 rounded-2xl mb-4">
        <PencilIcon class="w-7 h-7 text-indigo-600" />
      </div>
      <h1 class="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight" style="font-family:'Plus Jakarta Sans',sans-serif">Simulador de Examen</h1>
      <p class="text-sm sm:text-base text-slate-500 mt-2">Selecciona los cursos y empieza a practicar</p>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div class="p-4 sm:p-8">
        <h2 class="text-base sm:text-lg font-bold text-gray-800 mb-4 sm:mb-6">
          Selecciona los cursos
        </h2>

        <div v-if="loading && !courses.length" class="text-center py-10 text-gray-500 text-sm">Cargando...</div>

        <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-8 sm:mb-10">
          <button
            v-for="course in courses"
            :key="course.id"
            @click="toggleCourseSelection(course.id)"
            :class="[
              'p-4 rounded-xl border-2 text-left transition-all active:scale-[0.97]',
              selectedCourses.includes(course.id)
                ? 'border-blue-500 bg-blue-50/60 shadow-md'
                : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50',
            ]"
          >
            <div class="flex items-center justify-between mb-1.5">
              <span class="font-bold text-xs uppercase tracking-wider" :class="selectedCourses.includes(course.id) ? 'text-blue-600' : 'text-gray-400'">Curso</span>
              <div v-if="selectedCourses.includes(course.id)" class="w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" /></svg>
              </div>
            </div>
            <h3 class="font-extrabold text-sm sm:text-base leading-snug" :class="selectedCourses.includes(course.id) ? 'text-blue-900' : 'text-gray-800'">
              {{ course.name }}
            </h3>
            <p class="text-xs text-gray-400 mt-1">{{ course.topics?.length || 0 }} temas</p>
          </button>
        </div>

        <!-- Settings row -->
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-6 border-t border-gray-100">
          <div class="flex items-center gap-3">
            <label class="text-sm font-bold text-gray-700">Preguntas:</label>
            <select v-model="questionCount" class="flex-1 sm:flex-none bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5 px-3 font-bold outline-none">
              <option :value="5">5</option>
              <option :value="10">10</option>
              <option :value="20">20</option>
              <option :value="50">50</option>
            </select>
          </div>

          <button
            @click="startQuiz"
            :disabled="loading || selectedCourses.length === 0"
            class="flex items-center justify-center gap-2 px-8 py-4 bg-blue-600 text-white rounded-xl font-bold text-base hover:bg-blue-700 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            <PlayIcon class="w-5 h-5 fill-current" />
            Empezar Simulación
          </button>
        </div>
      </div>

      <div v-if="selectedCourses.length > 0" class="bg-blue-600 px-6 py-3 text-blue-50 text-xs font-semibold flex justify-between">
        <span>{{ selectedCourses.length }} curso(s) seleccionado(s)</span>
        <span>~{{ questionCount }} preguntas</span>
      </div>
    </div>
  </div>
</template>
