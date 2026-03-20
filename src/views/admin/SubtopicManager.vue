<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { supabase } from '@/lib/supabase'

type Course = { id: string; name: string }
type Topic = { id: string; course_id: string; name: string }
type Subtopic = { id: string; topic_id: string; name: string; order_index: number; content: string; topics?: { name: string, courses?: { name: string } } }

const subtopics = ref<Subtopic[]>([])
const topics = ref<Topic[]>([])
const courses = ref<Course[]>([])
const loading = ref(true)
const isModalOpen = ref(false)
const editingId = ref<string | null>(null)


const form = ref({
  course_id: '',
  topic_id: '',
  name: '',
  content: '',
  order_index: 0
})

const filteredTopicsForForm = computed(() => {
  return topics.value.filter(t => t.course_id === form.value.course_id)
})

const fetchInitialData = async () => {
  loading.value = true
  try {
    const [subRes, topRes, couRes] = await Promise.all([
      supabase.from('subtopics').select('*, topics(name, courses(name))').order('order_index', { ascending: true }),
      supabase.from('topics').select('id, course_id, name').order('name', { ascending: true }),
      supabase.from('courses').select('id, name').order('name', { ascending: true })
    ])
    
    if (subRes.data) subtopics.value = subRes.data
    if (topRes.data) topics.value = topRes.data
    if (couRes.data) courses.value = couRes.data
  } catch (err) {
    console.error('Error fetching data:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchInitialData)

const openCreateModal = () => {
  editingId.value = null
  form.value = { course_id: '', topic_id: '', name: '', content: '', order_index: (subtopics.value.length || 0) + 1 }
  isModalOpen.value = true
}

const openEditModal = (sub: Subtopic) => {
  editingId.value = sub.id
  const courseId = topics.value.find(t => t.id === sub.topic_id)?.course_id || ''
  form.value = { course_id: courseId, topic_id: sub.topic_id, name: sub.name, content: sub.content || '', order_index: sub.order_index }
  isModalOpen.value = true
}

const deleteSubtopic = async (id: string) => {
  if (!confirm('¿Estás seguro de eliminar este subtema?')) return
  await supabase.from('subtopics').delete().eq('id', id)
  await fetchInitialData()
}

const saveSubtopic = async () => {
  const payload = {
    topic_id: form.value.topic_id,
    name: form.value.name,
    content: form.value.content,
    order_index: form.value.order_index
  }
  if (editingId.value) {
    await supabase.from('subtopics').update(payload).eq('id', editingId.value)
  } else {
    await supabase.from('subtopics').insert([payload])
  }
  isModalOpen.value = false
  await fetchInitialData()
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h2 class="text-xl font-semibold text-gray-800">Subtemas</h2>
      <button @click="openCreateModal" class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
        Nuevo Subtema
      </button>
    </div>

    <div v-if="loading" class="text-center py-10 text-gray-500">Cargando...</div>
    <div v-else-if="subtopics.length === 0" class="text-center py-10 bg-gray-50 rounded-lg text-gray-500 border border-dashed border-gray-300">
      No hay subtemas registrados.
    </div>

    <!-- Mobile: Card list -->
    <div v-else class="sm:hidden space-y-3 mb-4">
      <div v-for="sub in subtopics" :key="sub.id" class="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-0.5">
              {{ sub.topics?.courses?.name }} / {{ sub.topics?.name }}
            </p>
            <p class="font-bold text-slate-900 text-sm">#{{ sub.order_index }} {{ sub.name }}</p>
          </div>
          <div class="flex gap-3 flex-shrink-0">
            <button @click="openEditModal(sub)" class="text-indigo-600 text-xs font-bold">Editar</button>
            <button @click="deleteSubtopic(sub.id)" class="text-red-500 text-xs font-bold">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Desktop: Table -->
    <div v-if="!loading && subtopics.length > 0" class="hidden sm:block overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Orden</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Curso / Tema</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subtema</th>
            <th scope="col" class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acciones</th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="sub in subtopics" :key="sub.id" class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ sub.order_index }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
              <span class="font-medium text-gray-900">{{ sub.topics?.courses?.name }}</span> <br/>
              <span class="text-xs">{{ sub.topics?.name }}</span>
            </td>
            <td class="px-6 py-4 text-sm text-gray-900 font-medium">{{ sub.name }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
              <button @click="openEditModal(sub)" class="text-indigo-600 hover:text-indigo-900 mr-4">Editar</button>
              <button @click="deleteSubtopic(sub.id)" class="text-red-600 hover:text-red-900">Eliminar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h3 class="text-lg font-bold text-gray-900 mb-4">{{ editingId ? 'Editar Subtema' : 'Nuevo Subtema' }}</h3>
        
        <form @submit.prevent="saveSubtopic" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Curso</label>
              <select v-model="form.course_id" @change="form.topic_id = ''" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="" disabled>Selecciona un curso</option>
                <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Tema</label>
              <select v-model="form.topic_id" required :disabled="!form.course_id" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-400">
                <option value="" disabled>Selecciona un tema</option>
                <option v-for="t in filteredTopicsForForm" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-4 gap-4">
            <div class="col-span-3">
              <label class="block text-sm font-medium text-gray-700 mb-1">Nombre del Subtema</label>
              <input v-model="form.name" type="text" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Orden</label>
              <input v-model="form.order_index" type="number" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Contenido (Texto o HTML)</label>
            <textarea v-model="form.content" rows="10" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm" placeholder="<p>Escribe el contenido aquí...</p> o texto enriquecido"></textarea>
          </div>
          
          <div class="flex justify-end gap-3 mt-6">
            <button type="button" @click="isModalOpen = false" class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">Cancelar</button>
            <button type="submit" class="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">Guardar</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
