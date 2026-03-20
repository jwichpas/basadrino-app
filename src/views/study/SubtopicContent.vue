<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { CheckCircleIcon, SaveIcon, ChevronDownIcon, HelpCircleIcon } from 'lucide-vue-next'

const route = useRoute()
const authStore = useAuthStore()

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
const noteContent = ref('')
const isCompleted = ref(false)
const savingProgress = ref(false)
const noteSaved = ref(false)

// Quiz state
const selectedAnswers = ref<Record<string, number | null>>({})
const showResults = ref<Record<string, boolean>>({})

const loadContent = async () => {
  const subtopicId = route.params.subtopicId as string
  const topicId = route.params.topicId as string

  loading.value = true
  isCompleted.value = false
  noteContent.value = ''
  item.value = null
  questions.value = []
  selectedAnswers.value = {}
  showResults.value = {}

  try {
    if (subtopicId) {
      const { data } = await supabase
        .from('subtopics')
        .select('*, topics(name, courses(name))')
        .eq('id', subtopicId)
        .single()

      if (data) {
        const d = data as unknown as { 
          id: string; 
          name: string; 
          content: string | null; 
          topics: { name: string; courses: { name: string } } 
        }
        item.value = {
          id: d.id,
          name: d.name,
          content: d.content || '',
          parent_name: d.topics?.name,
          grandparent_name: d.topics?.courses?.name
        }
      }

      // Fetch questions linked to this subtopic OR to its parent topic
      const { data: qData } = await supabase
        .from('questions')
        .select('id, question_text, options, correct_option_index, explanation')
        .eq('status', 'approved')
        .or(`subtopic_id.eq.${subtopicId},and(topic_id.eq.${topicId},subtopic_id.is.null)`)

      if (qData) questions.value = qData

    } else if (topicId) {
      const { data } = await supabase
        .from('topics')
        .select('*, courses(name)')
        .eq('id', topicId)
        .single()

      if (data) {
        const d = data as unknown as {
          id: string;
          name: string;
          content: string | null;
          courses: { name: string }
        }
        item.value = {
          id: d.id,
          name: d.name,
          content: d.content || '',
          parent_name: d.courses?.name
        }
      }

      // Fetch questions linked to this topic (without a specific subtopic)
      const { data: qData } = await supabase
        .from('questions')
        .select('id, question_text, options, correct_option_index, explanation')
        .eq('status', 'approved')
        .eq('topic_id', topicId)
        .is('subtopic_id', null)

      if (qData) questions.value = qData
    }

    if (item.value && authStore.user) {
      const userId = authStore.user.id

      const progQuery = supabase.from('user_progress').select('completed').eq('user_id', userId)
      if (subtopicId) progQuery.eq('subtopic_id', subtopicId)
      else progQuery.eq('topic_id', topicId)
      const { data: prog } = await progQuery.maybeSingle()
      if (prog) isCompleted.value = prog.completed

      const noteQuery = supabase.from('user_notes').select('note_content').eq('user_id', userId)
      if (subtopicId) noteQuery.eq('subtopic_id', subtopicId)
      else noteQuery.eq('topic_id', topicId)
      const { data: note } = await noteQuery.maybeSingle()
      if (note) noteContent.value = note.note_content
    }
  } catch (err) {
    console.error('Error loading content:', err)
  } finally {
    loading.value = false
  }
}

watch(() => [route.params.subtopicId, route.params.topicId], loadContent)
onMounted(loadContent)

const toggleCompleted = async () => {
  if (!authStore.user || !item.value) return
  savingProgress.value = true
  const newValue = !isCompleted.value
  const subtopicId = route.params.subtopicId as string
  const topicId = route.params.topicId as string
  const payload: Record<string, unknown> = { user_id: authStore.user.id, completed: newValue }
  if (subtopicId) payload.subtopic_id = subtopicId
  else payload.topic_id = topicId

  const { error } = await supabase.from('user_progress').upsert(payload, {
    onConflict: subtopicId ? 'user_id,subtopic_id' : 'user_id,topic_id'
  })
  if (!error) isCompleted.value = newValue
  savingProgress.value = false
}

const saveNote = async () => {
  if (!authStore.user || !item.value) return
  const subtopicId = route.params.subtopicId as string
  const topicId = route.params.topicId as string
  const payload: Record<string, unknown> = { user_id: authStore.user.id, note_content: noteContent.value }
  if (subtopicId) payload.subtopic_id = subtopicId
  else payload.topic_id = topicId
  await supabase.from('user_notes').upsert(payload, {
    onConflict: subtopicId ? 'user_id,subtopic_id' : 'user_id,topic_id'
  })
  noteSaved.value = true
  setTimeout(() => { noteSaved.value = false }, 2000)
}

const selectAnswer = (qId: string, idx: number) => {
  if (showResults.value[qId]) return  // locked after reveal
  selectedAnswers.value[qId] = idx
}

const revealAnswer = (qId: string) => {
  showResults.value[qId] = true
}

const correctCount = computed(() =>
  questions.value.filter(q => selectedAnswers.value[q.id] === q.correct_option_index).length
)
</script>

<template>
  <div v-if="loading" class="flex justify-center items-center h-64">
    <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
  </div>

  <div v-else-if="!item" class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
    <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-50 text-red-500 mb-4">
      <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    </div>
    <h2 class="text-2xl font-bold text-gray-800 mb-2">Contenido no encontrado</h2>
    <p class="text-gray-500 max-w-md mx-auto">No pudimos cargar este tema o no existe. Por favor, selecciona otro tema desde el menú lateral.</p>
  </div>

  <div v-else class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-8">

    <!-- Header -->
    <div>
      <nav class="flex text-xs sm:text-sm text-gray-500 mb-4 font-medium flex-wrap gap-1">
        <span v-if="item.grandparent_name">{{ item.grandparent_name }}</span>
        <span v-if="item.grandparent_name" class="mx-1">/</span>
        <span>{{ item.parent_name }}</span>
      </nav>

      <div class="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 border-b border-gray-100 pb-5">
        <h1 class="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight">{{ item.name }}</h1>
        <button
          @click="toggleCompleted"
          :disabled="savingProgress"
          class="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-colors border flex-shrink-0"
          :class="isCompleted ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'"
        >
          <CheckCircleIcon class="w-5 h-5" :class="isCompleted ? 'text-green-500' : 'text-gray-400'" />
          {{ isCompleted ? '✓ Completado' : 'Marcar Completado' }}
        </button>
      </div>
    </div>

    <!-- Study Content -->
    <div v-if="item.content"
      class="prose prose-sm sm:prose prose-blue max-w-none text-gray-800 leading-relaxed bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-8"
      v-html="item.content"
    ></div>
    <div v-else class="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center text-amber-700">
      <p class="font-semibold">📝 Este tema aún no tiene contenido.</p>
      <p class="text-sm mt-1">Ve al Admin para agregar el contenido de estudio.</p>
    </div>

    <!-- Related Questions -->
    <div v-if="questions.length > 0">
      <div class="flex items-center gap-3 mb-4">
        <HelpCircleIcon class="w-5 h-5 text-indigo-600 flex-shrink-0" />
        <h2 class="text-lg font-bold text-gray-800">Preguntas relacionadas</h2>
        <span class="ml-auto text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded-full">{{ questions.length }} pregunta{{ questions.length !== 1 ? 's' : '' }}</span>
      </div>

      <div class="space-y-5">
        <div
          v-for="(q, idx) in questions"
          :key="q.id"
          class="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 shadow-sm"
        >
          <p class="font-semibold text-gray-800 mb-4">{{ idx + 1 }}. {{ q.question_text }}</p>

          <div class="space-y-2 mb-4">
            <button
              v-for="(opt, oIdx) in q.options"
              :key="oIdx"
              @click="selectAnswer(q.id, oIdx)"
              :disabled="showResults[q.id]"
              :class="[
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left text-sm transition-all',
                showResults[q.id]
                  ? oIdx === q.correct_option_index
                    ? 'border-green-400 bg-green-50 text-green-800 font-semibold'
                    : selectedAnswers[q.id] === oIdx
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-gray-100 bg-gray-50 text-gray-500'
                  : selectedAnswers[q.id] === oIdx
                    ? 'border-blue-500 bg-blue-50 text-blue-800'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/40 text-gray-700'
              ]"
            >
              <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0"
                :class="showResults[q.id] && oIdx === q.correct_option_index ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-600'">
                {{ String.fromCharCode(65 + oIdx) }}
              </span>
              {{ opt }}
              <span v-if="showResults[q.id] && oIdx === q.correct_option_index" class="ml-auto text-green-600 text-xs font-bold">✓ Correcta</span>
              <span v-else-if="showResults[q.id] && selectedAnswers[q.id] === oIdx" class="ml-auto text-red-500 text-xs font-bold">✗</span>
            </button>
          </div>

          <!-- Reveal button -->
          <div v-if="!showResults[q.id]" class="flex justify-end">
            <button
              @click="revealAnswer(q.id)"
              :disabled="selectedAnswers[q.id] === undefined || selectedAnswers[q.id] === null"
              class="flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronDownIcon class="w-4 h-4" />
              Ver respuesta
            </button>
          </div>

          <!-- Explanation -->
          <Transition enter-active-class="transition-all duration-300" enter-from-class="opacity-0 -translate-y-1" enter-to-class="opacity-100 translate-y-0">
            <div v-if="showResults[q.id] && q.explanation" class="mt-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-sm text-indigo-800">
              <span class="font-bold">💡 Explicación:</span> {{ q.explanation }}
            </div>
          </Transition>
        </div>
      </div>

      <!-- Score summary (if all answered) -->
      <div v-if="Object.keys(showResults).length === questions.length && questions.length > 0" class="mt-6 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-5 text-white text-center shadow-lg">
        <p class="text-2xl font-black">{{ correctCount }} / {{ questions.length }}</p>
        <p class="text-blue-100 text-sm mt-1">respuestas correctas en este subtema</p>
      </div>
    </div>

    <!-- Notes -->
    <div class="bg-gray-50 rounded-xl border border-gray-200 p-4 sm:p-6 shadow-sm">
      <div class="flex items-center justify-between mb-3 sm:mb-4">
        <h3 class="text-base sm:text-lg font-bold text-gray-800 flex items-center gap-2">
          <SaveIcon class="w-5 h-5 text-blue-600" />
          Mis Apuntes
        </h3>
        <Transition enter-active-class="transition-opacity duration-200" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="transition-opacity duration-200" leave-from-class="opacity-100" leave-to-class="opacity-0">
          <span v-if="noteSaved" class="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-full">✓ Guardado</span>
        </Transition>
      </div>
      <textarea
        v-model="noteContent"
        @blur="saveNote"
        rows="5"
        placeholder="Escribe aquí tus ideas principales y recordatorios..."
        class="w-full bg-white border border-gray-300 rounded-lg p-3 sm:p-4 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-shadow text-gray-700 text-sm sm:text-base resize-none"
      ></textarea>
      <p class="text-xs text-gray-400 mt-2 text-right">Se guarda al salir del recuadro</p>
    </div>

  </div>
</template>

<style scoped>
:deep(.prose h2) { color: #1a202c; font-weight: 700; margin-top: 1.5em; margin-bottom: 0.75em; }
:deep(.prose h3) { color: #2d3748; font-weight: 600; margin-top: 1.25em; margin-bottom: 0.5em; }
:deep(.prose p) { margin-top: 0.75em; margin-bottom: 0.75em; }
:deep(.prose ul) { list-style-type: disc; padding-left: 1.5em; margin: 0.75em 0; }
:deep(.prose ol) { list-style-type: decimal; padding-left: 1.5em; margin: 0.75em 0; }
</style>
