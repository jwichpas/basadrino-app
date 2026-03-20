<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'

type Course = { id: string; name: string }
type Topic = { id: string; course_id: string; name: string; order_index: number; content: string; courses?: { name: string } }

const topics = ref<Topic[]>([])
const courses = ref<Course[]>([])
const loading = ref(true)
const isModalOpen = ref(false)
const editingId = ref<string | null>(null)

const form = ref({
  course_id: '',
  name: '',
  content: '',
  order_index: 0
})

const fetchInitialData = async () => {
  loading.value = true
  try {
    const [topRes, couRes] = await Promise.all([
      supabase.from('topics').select('*, courses(name)').order('name', { ascending: true }),
      supabase.from('courses').select('id, name').order('name', { ascending: true })
    ])
    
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
  form.value = { course_id: '', name: '', content: '', order_index: (topics.value.length || 0) + 1 }
  isModalOpen.value = true
}

const openEditModal = (topic: Topic) => {
  editingId.value = topic.id
  form.value = { course_id: topic.course_id, name: topic.name, content: topic.content || '', order_index: topic.order_index }
  isModalOpen.value = true
}

const deleteTopic = async (id: string) => {
  if (!confirm('¿Estás seguro de eliminar este tema?')) return
  await supabase.from('topics').delete().eq('id', id)
  await fetchInitialData()
}

const saveTopic = async () => {
  const payload = {
    course_id: form.value.course_id,
    name: form.value.name,
    content: form.value.content,
    order_index: form.value.order_index
  }
  if (editingId.value) {
    await supabase.from('topics').update(payload).eq('id', editingId.value)
  } else {
    await supabase.from('topics').insert([payload])
  }
  isModalOpen.value = false
  await fetchInitialData()
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h2 class="text-xl font-semibold text-gray-800">Temas</h2>
      <button @click="openCreateModal" class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
        Nuevo Tema
      </button>
    </div>

    <div v-if="loading" class="text-center py-10 text-gray-500">Cargando...</div>
    <div v-else-if="topics.length === 0" class="text-center py-10 bg-gray-50 rounded-lg text-gray-500 border border-dashed border-gray-300">
      No hay temas registrados.
    </div>

    <!-- Mobile: Card list -->
    <div v-else class="sm:hidden space-y-3 mb-4">
      <div v-for="topic in topics" :key="topic.id" class="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-0.5">{{ topic.courses?.name }}</p>
            <p class="font-bold text-slate-900 text-sm">{{ topic.name }}</p>
            <p class="text-[10px] mt-1" :class="topic.content ? 'text-green-600' : 'text-slate-400'">
              {{ topic.content ? '✓ Tiene contenido' : '✗ Sin contenido' }}
            </p>
          </div>
          <div class="flex gap-3 flex-shrink-0">
            <button @click="openEditModal(topic)" class="text-indigo-600 text-xs font-bold">Editar</button>
            <button @click="deleteTopic(topic.id)" class="text-red-500 text-xs font-bold">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Desktop: Table -->
    <div v-if="!loading && topics.length > 0" class="hidden sm:block overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Orden</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Curso</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tema</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Contenido</th>
            <th scope="col" class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acciones</th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="topic in topics" :key="topic.id" class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ topic.order_index }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">{{ topic.courses?.name }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">{{ topic.name }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-xs text-gray-400">
              {{ topic.content ? '✓ Tiene contenido' : '✗ Sin contenido' }}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
              <button @click="openEditModal(topic)" class="text-indigo-600 hover:text-indigo-900 mr-4">Editar</button>
              <button @click="deleteTopic(topic.id)" class="text-red-600 hover:text-red-900">Eliminar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h3 class="text-lg font-bold text-gray-900 mb-4">{{ editingId ? 'Editar Tema' : 'Nuevo Tema' }}</h3>
        
        <form @submit.prevent="saveTopic" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Curso</label>
              <select v-model="form.course_id" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="" disabled>Selecciona un curso</option>
                <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Orden</label>
              <input v-model="form.order_index" type="number" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nombre del Tema</label>
            <input v-model="form.name" type="text" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Contenido (Opcional si tiene subtemas)</label>
            <textarea v-model="form.content" rows="10" placeholder="Escribe el contenido o HTML aquí si este tema no tiene subtemas." class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm"></textarea>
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
