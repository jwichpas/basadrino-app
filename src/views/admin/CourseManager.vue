<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'

type Course = {
  id: string
  name: string
  description: string
  created_at: string
}

const courses = ref<Course[]>([])
const loading = ref(true)
const isModalOpen = ref(false)
const editingId = ref<string | null>(null)

const form = ref({
  name: '',
  description: ''
})

const fetchCourses = async () => {
  loading.value = true
  try {
    const { data } = await supabase
      .from('courses')
      .select('*')
      .order('created_at', { ascending: true })
    
    if (data) courses.value = data
  } catch (err) {
    console.error('Error fetching courses:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchCourses)

const openCreateModal = () => {
  editingId.value = null
  form.value = { name: '', description: '' }
  isModalOpen.value = true
}

const openEditModal = (course: Course) => {
  editingId.value = course.id
  form.value = { name: course.name, description: course.description || '' }
  isModalOpen.value = true
}

const deleteCourse = async (id: string) => {
  if (!confirm('¿Estás seguro de eliminar este curso? Se eliminarán también sus temas y preguntas.')) return
  
  await supabase.from('courses').delete().eq('id', id)
  await fetchCourses()
}

const saveCourse = async () => {
  if (editingId.value) {
    await supabase.from('courses').update({
      name: form.value.name,
      description: form.value.description
    }).eq('id', editingId.value)
  } else {
    await supabase.from('courses').insert([
      { name: form.value.name, description: form.value.description }
    ])
  }
  isModalOpen.value = false
  await fetchCourses()
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h2 class="text-xl font-semibold text-gray-800">Cursos</h2>
      <button @click="openCreateModal" class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
        Nuevo Curso
      </button>
    </div>

    <!-- Mobile: Card list -->
    <div v-if="!loading && courses.length > 0" class="sm:hidden space-y-3 mb-4">
      <div v-for="course in courses" :key="course.id" class="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-bold text-slate-900 text-sm truncate">{{ course.name }}</p>
            <p v-if="course.description" class="text-xs text-slate-500 mt-0.5 line-clamp-2">{{ course.description }}</p>
          </div>
          <div class="flex gap-3 flex-shrink-0">
            <button @click="openEditModal(course)" class="text-indigo-600 text-xs font-bold hover:text-indigo-900">Editar</button>
            <button @click="deleteCourse(course.id)" class="text-red-500 text-xs font-bold hover:text-red-700">Eliminar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Desktop: Table -->
    <div v-if="!loading && courses.length > 0" class="hidden sm:block overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
            <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Descripción</th>
            <th scope="col" class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="course in courses" :key="course.id" class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{{ course.name }}</td>
            <td class="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">{{ course.description }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
              <button @click="openEditModal(course)" class="text-indigo-600 hover:text-indigo-900 mr-4">Editar</button>
              <button @click="deleteCourse(course.id)" class="text-red-600 hover:text-red-900">Eliminar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
        <h3 class="text-lg font-bold text-gray-900 mb-4">{{ editingId ? 'Editar Curso' : 'Nuevo Curso' }}</h3>
        
        <form @submit.prevent="saveCourse" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nombre del Curso</label>
            <input v-model="form.name" type="text" required class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="Ej. Razonamiento Verbal" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Descripción (opcional)</label>
            <textarea v-model="form.description" rows="3" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"></textarea>
          </div>
          
          <div class="flex justify-end gap-3 mt-6">
            <button type="button" @click="isModalOpen = false" class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancelar</button>
            <button type="submit" class="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg">Guardar</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
