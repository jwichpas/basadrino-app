<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { CheckCircleIcon } from 'lucide-vue-next'

const props = defineProps<{
  initialStatus?: 'pending' | 'approved' | 'rejected'
}>()

type Course = { id: string; name: string }
type Topic = { id: string; course_id: string; name: string }
type Subtopic = { id: string; topic_id: string; name: string }
type Question = {
  id: string
  course_id: string
  topic_id: string
  subtopic_id: string | null
  question_text: string
  options: string[]
  correct_option_index: number
  explanation: string
  status: 'pending' | 'approved' | 'rejected'
  submitted_by?: string
  courses?: { name: string }
  topics?: { name: string }
  subtopics?: { name: string }
}

const activeStatus = ref<'pending' | 'approved' | 'rejected'>('approved')

const questions = ref<Question[]>([])
const topics = ref<Topic[]>([])
const courses = ref<Course[]>([])
const subtopics = ref<Subtopic[]>([])
const loading = ref(true)
const isModalOpen = ref(false)
const editingId = ref<string | null>(null)

const form = ref({
  course_id: '',
  topic_id: '',
  subtopic_id: '',
  question_text: '',
  options: ['', '', '', '', ''],
  correct_option_index: 0,
  explanation: ''
})

const filteredTopicsForForm = computed(() =>
  topics.value.filter(t => t.course_id === form.value.course_id)
)

const filteredSubtopicsForForm = computed(() =>
  subtopics.value.filter(s => s.topic_id === form.value.topic_id)
)

const fetchInitialData = async () => {
  loading.value = true
  try {
    const [queRes, topRes, couRes, subRes] = await Promise.all([
      supabase.from('questions').select('*, courses(name), topics(name), subtopics(name)').eq('status', activeStatus.value).order('created_at', { ascending: false }),
      supabase.from('topics').select('id, course_id, name').order('name', { ascending: true }),
      supabase.from('courses').select('id, name').order('name', { ascending: true }),
      supabase.from('subtopics').select('id, topic_id, name').order('name', { ascending: true })
    ])
    if (queRes.data) questions.value = queRes.data
    if (topRes.data) topics.value = topRes.data
    if (couRes.data) courses.value = couRes.data
    if (subRes.data) subtopics.value = subRes.data
  } catch (err) {
    console.error('Error fetching data:', err)
  } finally {
    loading.value = false
  }
}

watch(activeStatus, fetchInitialData)

onMounted(async () => {
  if (props.initialStatus && props.initialStatus !== activeStatus.value) {
    activeStatus.value = props.initialStatus
  } else {
    await fetchInitialData()
  }
})

const openCreateModal = () => {
  editingId.value = null
  form.value = { course_id: '', topic_id: '', subtopic_id: '', question_text: '', options: ['', '', '', '', ''], correct_option_index: 0, explanation: '' }
  isModalOpen.value = true
}

const openEditModal = (q: Question) => {
  editingId.value = q.id
  form.value = {
    course_id: q.course_id,
    topic_id: q.topic_id,
    subtopic_id: q.subtopic_id || '',
    question_text: q.question_text,
    options: [...q.options],
    correct_option_index: q.correct_option_index,
    explanation: q.explanation || ''
  }
  isModalOpen.value = true
}

const handleStatus = async (id: string, status: 'approved' | 'rejected') => {
  await supabase.from('questions').update({ status }).eq('id', id)
  await fetchInitialData()
}

const deleteQuestion = async (id: string) => {
  if (!confirm('¿Estás seguro de eliminar esta pregunta permanentemente?')) return
  await supabase.from('questions').delete().eq('id', id)
  await fetchInitialData()
}

const saveQuestion = async () => {
  const payload = {
    course_id: form.value.course_id,
    topic_id: form.value.topic_id,
    subtopic_id: form.value.subtopic_id || null,
    question_text: form.value.question_text,
    options: form.value.options.filter(o => o.trim() !== ''),
    correct_option_index: form.value.correct_option_index,
    explanation: form.value.explanation,
    status: activeStatus.value
  }
  if (editingId.value) {
    await supabase.from('questions').update(payload).eq('id', editingId.value)
  } else {
    await supabase.from('questions').insert([{ ...payload, status: 'approved' }])
  }
  isModalOpen.value = false
  await fetchInitialData()
}
</script>

<template>
  <div>
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
      <div>
        <h2 class="text-xl font-semibold text-gray-800">Moderación de Preguntas</h2>
        <p class="text-sm text-slate-500">Revisa y aprueba las preguntas enviadas por los estudiantes.</p>
      </div>
      <button @click="openCreateModal" class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
        Nueva Pregunta
      </button>
    </div>

    <!-- Status Tabs -->
    <div class="flex p-1 bg-slate-100 rounded-xl mb-6 w-fit">
      <button 
        v-for="s in (['approved', 'pending', 'rejected'] as const)" 
        :key="s"
        @click="activeStatus = s"
        :class="['px-4 py-2 text-xs font-bold rounded-lg transition-all capitalize', activeStatus === s ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700']"
      >
        {{ s === 'approved' ? 'Aprobadas' : s === 'pending' ? 'Pendientes' : 'Rechazadas' }}
      </button>
    </div>

    <!-- Cards -->
    <div v-if="loading" class="text-center py-10 text-gray-500">Cargando...</div>
    <div v-else-if="questions.length === 0" class="text-center py-10 bg-gray-50 rounded-lg text-gray-500 border border-dashed border-gray-300">
      No hay preguntas registradas.
    </div>
    <div v-else class="grid grid-cols-1 gap-6">
      <div v-for="(q, i) in questions" :key="q.id" class="bg-gray-50 p-5 rounded-lg border border-gray-200">
        <div class="flex justify-between items-start mb-2">
          <div class="text-xs font-semibold text-blue-600 uppercase tracking-wide flex flex-wrap gap-1">
            <span>{{ q.courses?.name }}</span>
            <span class="text-gray-400">/</span>
            <span>{{ q.topics?.name }}</span>
            <template v-if="q.subtopics?.name">
              <span class="text-gray-400">/</span>
              <span class="text-purple-600">{{ q.subtopics.name }}</span>
            </template>
          </div>
          <div class="flex items-center gap-3">
            <template v-if="activeStatus === 'pending'">
              <button @click="handleStatus(q.id, 'approved')" class="text-emerald-600 font-bold hover:text-emerald-800 text-xs px-2 py-1 rounded bg-emerald-50 border border-emerald-100">Aprobar</button>
              <button @click="handleStatus(q.id, 'rejected')" class="text-orange-600 font-bold hover:text-orange-800 text-xs px-2 py-1 rounded bg-orange-50 border border-orange-100">Rechazar</button>
            </template>
            <template v-if="activeStatus === 'rejected'">
              <button @click="handleStatus(q.id, 'approved')" class="text-emerald-600 font-bold hover:text-emerald-800 text-xs">Re-aprobar</button>
            </template>
            <button @click="openEditModal(q)" class="text-indigo-600 hover:text-indigo-800 text-xs font-medium">Editar</button>
            <button @click="deleteQuestion(q.id)" class="text-red-500 hover:text-red-700 text-xs font-medium">Eliminar</button>
          </div>
        </div>
        <p class="text-gray-900 font-medium mb-4">{{ i + 1 }}. {{ q.question_text }}</p>
        <ul class="space-y-2 mb-4">
          <li
            v-for="(opt, oIdx) in q.options"
            :key="oIdx"
            :class="['px-3 py-2 rounded-md text-sm', oIdx === q.correct_option_index ? 'bg-green-100 text-green-800 font-medium border border-green-200' : 'bg-white border text-gray-700']"
          >
            {{ String.fromCharCode(65 + oIdx) }}) {{ opt }}
            <span v-if="oIdx === q.correct_option_index" class="float-right text-xs bg-green-200 px-2 py-0.5 rounded text-green-800">Correcta</span>
          </li>
        </ul>
        <div v-if="q.explanation" class="text-sm text-gray-500 bg-white p-3 rounded border border-gray-100">
          <span class="font-medium text-gray-700">Expl.:</span> {{ q.explanation }}
        </div>
      </div>
    </div>

    <!-- Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-xl shadow-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h3 class="text-lg font-bold text-gray-900 mb-4">{{ editingId ? 'Editar Pregunta' : 'Nueva Pregunta' }}</h3>

        <form @submit.prevent="saveQuestion" class="space-y-5">
          <!-- Cascading selectors -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label>Curso</label>
              <select
                v-model="form.course_id"
                @change="form.topic_id = ''; form.subtopic_id = ''"
                required
              >
                <option value="" disabled>Selecciona</option>
                <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div>
              <label>Tema</label>
              <select
                v-model="form.topic_id"
                @change="form.subtopic_id = ''"
                required
                :disabled="!form.course_id"
                class="disabled:opacity-50"
              >
                <option value="" disabled>Selecciona</option>
                <option v-for="t in filteredTopicsForForm" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
            </div>
            <div>
              <label>Subtema <span class="text-gray-400 font-normal capitalize">(opcional)</span></label>
              <select
                v-model="form.subtopic_id"
                :disabled="!form.topic_id || filteredSubtopicsForForm.length === 0"
                class="disabled:opacity-50"
              >
                <option value="">Sin subtema</option>
                <option v-for="s in filteredSubtopicsForForm" :key="s.id" :value="s.id">{{ s.name }}</option>
              </select>
            </div>
          </div>

          <!-- Question text -->
          <div>
            <label>Pregunta</label>
            <textarea v-model="form.question_text" required rows="3" placeholder="Escribe el enunciado de la pregunta..."></textarea>
          </div>

          <!-- Options -->
          <div>
            <label>Opciones <span class="font-normal text-gray-500 capitalize ml-1">(marca la correcta)</span></label>
            <div class="grid grid-cols-1 gap-3">
              <div v-for="(opt, idx) in form.options" :key="idx" 
                   class="flex items-center gap-3 p-1 pl-4 bg-slate-50 border border-slate-200 rounded-2xl focus-within:ring-4 focus-within:ring-blue-100 focus-within:border-blue-500 focus-within:bg-white transition-all group"
                   :class="form.correct_option_index === idx ? 'ring-2 ring-emerald-500/20 border-emerald-100 bg-emerald-50/30' : ''"
              >
                <div class="flex items-center justify-center w-8 h-8 rounded-xl bg-white text-slate-400 text-[11px] font-black shadow-sm group-focus-within:bg-blue-600 group-focus-within:text-white transition-colors">
                  {{ String.fromCharCode(65 + idx) }}
                </div>
                <input 
                  v-model="form.options[idx]" 
                  type="text" 
                  :required="idx < 2"
                  class="flex-1 !bg-transparent !border-none !rounded-none !px-0 !py-3 !text-slate-700 font-semibold focus:!ring-0 !outline-none placeholder:text-slate-300" 
                  :placeholder="'Escribe la opción ' + String.fromCharCode(65 + idx) + '...'" 
                />
                <button 
                  type="button"
                  @click="form.correct_option_index = idx"
                  class="w-10 h-10 rounded-xl flex items-center justify-center transition-all mr-1"
                  :class="form.correct_option_index === idx ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-slate-200/50 text-slate-400 hover:bg-slate-300'"
                >
                  <CheckCircleIcon class="w-5 h-5" v-if="form.correct_option_index === idx" />
                  <div v-else class="w-2 h-2 rounded-full bg-slate-300"></div>
                </button>
              </div>
            </div>
          </div>

          <!-- Explanation -->
          <div>
            <label>Explicación <span class="font-normal text-gray-500 capitalize ml-1">(opcional)</span></label>
            <textarea v-model="form.explanation" rows="2" placeholder="Explica la respuesta..."></textarea>
          </div>

          <div class="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" @click="isModalOpen = false" class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">Cancelar</button>
            <button type="submit" class="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">Guardar Pregunta</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
@reference "../../assets/main.css";

label { @apply block text-sm font-bold text-slate-700 mb-1.5; }
input, select, textarea { 
  @apply w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white outline-none transition-all placeholder:text-slate-300; 
}
</style>
