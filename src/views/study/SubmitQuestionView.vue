<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { PlusCircleIcon, CheckCircleIcon, ArrowLeftIcon, LayoutIcon, ListIcon, AlignLeftIcon } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

const authStore = useAuthStore()

type Course = { id: string; name: string }
type Topic = { id: string; name: string }
type Subtopic = { id: string; name: string }

const courses = ref<Course[]>([])
const topics = ref<Topic[]>([])
const subtopics = ref<Subtopic[]>([])

const loading = ref(false)
const submitted = ref(false)
const error = ref('')

const form = ref({
  course_id: '',
  topic_id: '',
  subtopic_id: '',
  question_text: '',
  options: ['', '', '', '', ''],
  correct_option_index: 0,
  explanation: ''
})

onMounted(async () => {
  const { data } = await supabase.from('courses').select('id, name').order('name')
  if (data) courses.value = data
})

watch(() => form.value.course_id, async (newVal) => {
  form.value.topic_id = ''
  form.value.subtopic_id = ''
  topics.value = []
  subtopics.value = []
  if (newVal) {
    const { data } = await supabase.from('topics').select('id, name').eq('course_id', newVal).order('name')
    if (data) topics.value = data
  }
})

watch(() => form.value.topic_id, async (newVal) => {
  form.value.subtopic_id = ''
  subtopics.value = []
  if (newVal) {
    const { data } = await supabase.from('subtopics').select('id, name').eq('topic_id', newVal).order('name')
    if (data) subtopics.value = data
  }
})

const sanitizeText = (text: string) => {
  return text
    .replace(/[\u201C\u201D\u2018\u2019]/g, '"') // Smart quotes
    .replace(/\u2014/g, '-') // Em dash
    .replace(/\r\n/g, '\n') // Normalize line endings
}

const handleSubmit = async () => {
  if (!authStore.user) {
    error.value = 'Debes iniciar sesión para enviar una pregunta.'
    return
  }
  
  try {
    if (!form.value.course_id || !form.value.topic_id) {
      error.value = 'Por favor selecciona un curso y un tema.'
      return
    }
    if (!form.value.question_text.trim()) {
      error.value = 'El enunciado de la pregunta no puede estar vacío.'
      return
    }
    if (form.value.options.filter(o => o.trim() !== '').length < 2) {
      error.value = 'Debes completar al menos 2 opciones.'
      return
    }
    const correctOpt = form.value.options[form.value.correct_option_index]
    if (!correctOpt || correctOpt.trim() === '') {
      error.value = 'La opción marcada como correcta no puede estar vacía.'
      return
    }

    loading.value = true
    error.value = 'Enviando...'

    const userId = authStore.user.id

    const insertPromise = supabase.from('questions').insert([{
      course_id: form.value.course_id || null,
      topic_id: form.value.topic_id || null,
      subtopic_id: form.value.subtopic_id || null,
      question_text: sanitizeText(form.value.question_text),
      options: form.value.options.filter(o => o.trim() !== '').map(o => sanitizeText(o)),
      correct_option_index: form.value.correct_option_index,
      explanation: sanitizeText(form.value.explanation),
      status: 'pending',
      submitted_by: userId
    }])

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('TIMEOUT_FIREWALL')), 12000)
    )

    const result: any = await Promise.race([insertPromise, timeoutPromise])
    const err = result?.error

    if (err) {
      error.value = 'Error de base de datos: ' + err.message
    } else {
      submitted.value = true
    }
  } catch (e: any) {
    if (e.message === 'TIMEOUT_FIREWALL') {
      error.value = 'Error: Tiempo de respuesta agotado. Tu conexión o un firewall podría estar bloqueando el contenido de tu pregunta.'
    } else {
      error.value = 'Error inesperado: ' + (e.message || 'Desconocido')
    }
    console.error('Submit error:', e)
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  form.value = {
    course_id: '',
    topic_id: '',
    subtopic_id: '',
    question_text: '',
    options: ['', '', '', '', ''],
    correct_option_index: 0,
    explanation: ''
  }
  submitted.value = false
}
</script>

<template>
  <div class="max-w-3xl mx-auto px-4 pt-8 pb-32 sm:py-12">
    <!-- Breadcrumb / Back -->
    <RouterLink to="/" class="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 mb-6 transition-colors">
      <ArrowLeftIcon class="w-4 h-4" /> Volver al Inicio
    </RouterLink>

    <!-- Header -->
    <div class="mb-8 overflow-hidden">
      <div class="inline-flex items-center justify-center w-12 h-12 bg-emerald-100 rounded-2xl mb-4">
        <PlusCircleIcon class="w-6 h-6 text-emerald-600" />
      </div>
      <h1 class="text-3xl font-black text-slate-900 tracking-tight" style="font-family:'Plus Jakarta Sans',sans-serif">Colaborar con Preguntas</h1>
      <p class="text-slate-500 mt-2">Envía una pregunta para que sea revisada e incluida en la plataforma.</p>
    </div>

    <!-- Success state -->
    <div v-if="submitted" class="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center">
      <div class="inline-flex items-center justify-center w-20 h-20 bg-emerald-50 rounded-full mb-6">
        <CheckCircleIcon class="w-10 h-10 text-emerald-500" />
      </div>
      <h2 class="text-2xl font-black text-slate-900 mb-2" style="font-family:'Plus Jakarta Sans',sans-serif">¡Pregunta enviada!</h2>
      <p class="text-slate-500 mb-8 max-w-md mx-auto">Gracias por colaborar. Un administrador revisará tu pregunta pronto. Una vez aprobada, aparecerá en el simulador.</p>
      <div class="flex flex-col sm:flex-row gap-3 justify-center">
        <button @click="resetForm" class="px-6 py-3 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 transition shadow-lg shadow-slate-200">
          Enviar otra pregunta
        </button>
        <RouterLink to="/" class="px-6 py-3 bg-white text-slate-700 font-bold rounded-2xl border border-slate-200 hover:bg-slate-50 transition">
          Volver al Inicio
        </RouterLink>
      </div>
    </div>

    <!-- Form -->
    <div v-else class="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden mb-12">
      <form @submit.prevent="handleSubmit" class="p-6 sm:p-10 space-y-8">
        
        <!-- Selection Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div class="space-y-2">
            <label>
              <LayoutIcon class="w-3 h-3 inline-block mr-1" /> Curso
            </label>
            <select v-model="form.course_id">
              <option value="" disabled>Selecciona curso</option>
              <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          
          <div class="space-y-1">
            <label>
              <ListIcon class="w-3 h-3 inline-block mr-1" /> Tema
            </label>
            <select v-model="form.topic_id" :disabled="!form.course_id" class="disabled:opacity-50">
              <option value="" disabled>Selecciona tema</option>
              <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.name }}</option>
            </select>
          </div>

          <div class="space-y-1">
            <label>
              <AlignLeftIcon class="w-3 h-3 inline-block mr-1" /> Subtema (opc.)
            </label>
            <select v-model="form.subtopic_id" :disabled="!form.topic_id" class="disabled:opacity-50">
              <option value="">Ninguno</option>
              <option v-for="s in subtopics" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
        </div>

        <!-- Question Text -->
        <div class="space-y-1">
          <label>Pregunta</label>
          <textarea 
            v-model="form.question_text" 
            rows="4"
            placeholder="Escribe aquí el enunciado de la pregunta..."
          ></textarea>
        </div>

        <!-- Options -->
        <div class="space-y-3">
          <label>Opciones y Respuesta Correcta</label>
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
                class="flex-1 !bg-transparent !border-none !rounded-none !px-0 !py-3 !text-slate-700 font-semibold focus:!ring-0 !outline-none placeholder:text-slate-300" 
                :placeholder="'Escribe la opción ' + String.fromCharCode(65 + idx) + '...'" 
              />
              <button 
                type="button"
                @click="form.correct_option_index = idx"
                class="w-10 h-10 rounded-xl flex items-center justify-center transition-all mr-1"
                :class="form.correct_option_index === idx ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-slate-200/50 text-slate-400 hover:bg-slate-300'"
              >
                <CheckCircleIcon class="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <!-- Explanation -->
        <div class="space-y-1">
          <label>Explicación o Solución (Opcional)</label>
          <textarea 
            v-model="form.explanation" 
            rows="3"
            placeholder="Explica por qué la respuesta es correcta..."
          ></textarea>
        </div>

        <!-- Error display -->
        <div v-if="error" class="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-bold border border-red-100 animate-shake">
          {{ error }}
        </div>

        <!-- Submit Button -->
        <button 
          type="submit" 
          :disabled="loading"
          class="w-full bg-emerald-600 text-white py-4 px-6 rounded-2xl font-black text-lg shadow-xl shadow-emerald-100 hover:bg-emerald-700 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 flex items-center justify-center gap-3 mt-4"
        >
          <PlusCircleIcon v-if="!loading" class="w-6 h-6" />
          <svg v-else class="animate-spin h-6 w-6 text-white" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          {{ loading ? 'Enviando...' : 'Enviar para Revisión' }}
        </button>

      </form>
    </div>
  </div>
</template>

<style scoped>
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}
.animate-shake {
  animation: shake 0.3s ease-in-out;
}
</style>
