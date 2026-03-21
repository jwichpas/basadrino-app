<script setup lang="ts">
const supabase = useSupabaseClient()
const authStore = useAuthStore()
import { PlusCircleIcon, CheckCircleIcon, ArrowLeftIcon, LayoutIcon, ListIcon, AlignLeftIcon } from 'lucide-vue-next'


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
  <div class="max-w-3xl mx-auto px-4 pt-8 pb-32 sm:py-12 animate-fade-in-up">
    <!-- Breadcrumb / Back -->
    <NuxtLink to="/" class="inline-flex items-center gap-2 text-sm font-black text-slate-500 hover:text-primary-600 mb-6 transition-colors uppercase tracking-widest active:scale-95">
      <ArrowLeftIcon class="w-4 h-4" /> Volver al Inicio
    </NuxtLink>

    <!-- Header -->
    <div class="mb-8 overflow-hidden">
      <div class="inline-flex items-center justify-center w-16 h-16 bg-primary-100 rounded-3xl mb-4 shadow-sm">
        <PlusCircleIcon class="w-8 h-8 text-primary-600" />
      </div>
      <h1 class="text-3xl font-black text-slate-800 tracking-tight">Colaborar con Preguntas</h1>
      <p class="text-slate-500 mt-2 font-medium">Envía una pregunta para que sea revisada e incluida en la plataforma.</p>
    </div>

    <!-- Success state -->
    <div v-if="submitted" class="card text-center py-12 animate-pop-in">
      <div class="inline-flex items-center justify-center w-24 h-24 bg-success-50 rounded-full mb-6 shadow-inner">
        <CheckCircleIcon class="w-12 h-12 text-success-500" />
      </div>
      <h2 class="text-3xl font-black text-slate-800 mb-2">¡Pregunta enviada!</h2>
      <p class="text-slate-500 mb-8 max-w-md mx-auto font-medium leading-relaxed">Gracias por colaborar. Un administrador revisará tu pregunta pronto. Una vez aprobada, aparecerá en el simulador.</p>
      <div class="flex flex-col sm:flex-row gap-4 justify-center">
        <button @click="resetForm" class="btn-primary">
          Enviar otra
        </button>
        <NuxtLink to="/" class="px-8 md:px-12 py-3 md:py-4 bg-white text-slate-700 font-black tracking-widest uppercase rounded-2xl border-2 border-slate-200 hover:bg-slate-50 transition-all active:scale-95">
          Inicio
        </NuxtLink>
      </div>
    </div>

    <!-- Form -->
    <div v-else class="card mb-12 animate-fade-in-up delay-75">
      <form @submit.prevent="handleSubmit" class="space-y-8">
        
        <!-- Selection Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div class="space-y-2">
            <label class="font-bold text-slate-700 ml-1">
              <LayoutIcon class="w-4 h-4 inline-block mr-1 text-primary-500" /> Curso
            </label>
            <select v-model="form.course_id">
              <option value="" disabled>Selecciona curso</option>
              <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          
          <div class="space-y-2">
            <label class="font-bold text-slate-700 ml-1">
              <ListIcon class="w-4 h-4 inline-block mr-1 text-primary-500" /> Tema
            </label>
            <select v-model="form.topic_id" :disabled="!form.course_id" class="disabled:opacity-50 disabled:cursor-not-allowed">
              <option value="" disabled>Selecciona tema</option>
              <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.name }}</option>
            </select>
          </div>

          <div class="space-y-2">
            <label class="font-bold text-slate-700 ml-1">
              <AlignLeftIcon class="w-4 h-4 inline-block mr-1 text-primary-500" /> Subtema (opc.)
            </label>
            <select v-model="form.subtopic_id" :disabled="!form.topic_id" class="disabled:opacity-50 disabled:cursor-not-allowed">
              <option value="">Ninguno</option>
              <option v-for="s in subtopics" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
        </div>

        <!-- Question Text -->
        <div class="space-y-2">
          <label class="font-bold text-slate-700 ml-1">Pregunta</label>
          <textarea 
            v-model="form.question_text" 
            rows="4"
            placeholder="Escribe aquí el enunciado de la pregunta..."
          ></textarea>
        </div>

        <!-- Options -->
        <div class="space-y-3">
          <label class="font-bold text-slate-700 ml-1">Opciones y Respuesta Correcta</label>
          <div class="grid grid-cols-1 gap-3">
            <div v-for="(opt, idx) in form.options" :key="idx" 
                 class="flex items-center gap-3 p-1 pl-4 bg-slate-50 border-2 border-slate-200 rounded-2xl focus-within:border-primary-500 focus-within:bg-white transition-all group"
                 :class="form.correct_option_index === idx ? 'border-primary-300 bg-primary-50/50' : ''"
            >
              <div class="flex items-center justify-center w-10 h-10 rounded-xl bg-white text-slate-400 font-black shadow-sm transition-colors"
                   :class="form.correct_option_index === idx ? 'text-primary-600 border-2 border-primary-200' : 'border-2 border-slate-100 group-focus-within:border-primary-200 group-focus-within:text-primary-500'">
                {{ String.fromCharCode(65 + idx) }}
              </div>
              
              <input 
                v-model="form.options[idx]" 
                type="text" 
                class="flex-1 !bg-transparent !border-none !rounded-none !px-0 !py-3 !text-slate-800 font-semibold focus:!ring-0 !outline-none placeholder:text-slate-300" 
                :placeholder="'Escribe la opción ' + String.fromCharCode(65 + idx) + '...'" 
              />
              <button 
                type="button"
                @click="form.correct_option_index = idx"
                class="w-12 h-12 rounded-xl flex items-center justify-center transition-all mr-1 active:scale-95"
                :class="form.correct_option_index === idx ? 'bg-success-500 text-white shadow-sm' : 'bg-slate-200 text-slate-400 hover:bg-slate-300 hover:text-slate-600'"
              >
                <CheckCircleIcon class="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        <!-- Explanation -->
        <div class="space-y-2">
          <label class="font-bold text-slate-700 ml-1">Explicación o Solución (Opcional)</label>
          <textarea 
            v-model="form.explanation" 
            rows="3"
            placeholder="Explica por qué la respuesta es correcta..."
          ></textarea>
        </div>

        <!-- Error display -->
        <div v-if="error" class="bg-danger-50 text-danger-700 p-4 rounded-2xl text-sm font-bold border-2 border-danger-200 animate-shake">
          {{ error }}
        </div>

        <!-- Submit Button -->
        <button 
          type="submit" 
          :disabled="loading"
          class="btn-primary w-full flex items-center justify-center gap-3 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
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
