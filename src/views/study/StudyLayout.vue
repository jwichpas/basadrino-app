<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { RouterView, RouterLink, useRoute } from 'vue-router'
import { CheckCircleIcon, BookOpenIcon, ChevronRightIcon, MenuIcon, XIcon } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

type Course = {
  id: string
  name: string
  topics: {
    id: string
    name: string
    order_index: number
    subtopics: {
      id: string
      name: string
      order_index: number
    }[]
  }[]
}

const courses = ref<Course[]>([])
const loading = ref(true)
const route = useRoute()
const authStore = useAuthStore()
const userProgress = ref<Set<string>>(new Set())
const isCourseExpanded = ref<Record<string, boolean>>({})

// Mobile drawer state
const sidebarOpen = ref(false)

const fetchSyllabus = async () => {
  loading.value = true
  try {
    const { data } = await supabase
      .from('courses')
      .select(`
        id, name,
        topics (
          id, name, order_index,
          subtopics (
            id, name, order_index
          )
        )
      `)
      .order('created_at', { ascending: true })

    if (data) {
      data.forEach((c) => {
        const course = c as unknown as Course
        course.topics?.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        course.topics?.forEach((t) => t.subtopics?.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)))
      })
      courses.value = data as unknown as Course[]
    }

    if (authStore.user) {
      const { data: prog } = await supabase
        .from('user_progress')
        .select('subtopic_id')
        .eq('user_id', authStore.user.id)
        .eq('completed', true)

      if (prog) userProgress.value = new Set(prog.map((p) => p.subtopic_id as string))
    }
  } catch (err) {
    console.error('Error fetching syllabus:', err)
  } finally {
    loading.value = false
  }
}

onMounted(fetchSyllabus)

const toggleCourse = (id: string) => {
  isCourseExpanded.value[id] = !isCourseExpanded.value[id]
}

// Close sidebar on navigation (mobile)
watch(() => route.params.subtopicId, () => {
  sidebarOpen.value = false
})
</script>

<template>
  <div class="flex h-[calc(100vh-4rem)] overflow-hidden bg-white relative">

    <!-- Mobile sidebar overlay -->
    <Transition
      enter-active-class="transition-opacity ease-out duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity ease-in duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="sidebarOpen" class="fixed inset-0 bg-black/50 z-30 md:hidden" @click="sidebarOpen = false" />
    </Transition>

    <aside
      :class="[
        'fixed md:relative top-0 left-0 h-full z-40 md:z-auto w-80 bg-gray-50 border-r border-gray-200 flex flex-col transition-transform duration-300 ease-in-out',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      ]"
    >
      <!-- Sidebar Header -->
      <div class="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between flex-shrink-0">
        <h2 class="text-base font-bold text-gray-800 flex items-center gap-2">
          <BookOpenIcon class="w-5 h-5 text-blue-600" />
          Temario Oficial
        </h2>
        <button @click="sidebarOpen = false" class="md:hidden p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-200 transition-colors">
          <XIcon class="w-5 h-5" />
        </button>
      </div>

      <!-- Scrollable content area -->
      <div class="flex-1 overflow-y-auto p-3 space-y-1">
        <div v-if="loading" class="p-6 text-center text-gray-500 text-sm">Cargando temario...</div>
        
        <template v-else>
          <div v-for="course in courses" :key="course.id" class="mb-2">
            <button @click="toggleCourse(course.id)" class="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-200 text-left transition-colors">
              <span class="font-bold text-gray-700 text-sm truncate pr-2">{{ course.name }}</span>
              <ChevronRightIcon class="w-4 h-4 text-gray-400 flex-shrink-0 transition-transform" :class="{'rotate-90': isCourseExpanded[course.id]}" />
            </button>

            <div v-show="isCourseExpanded[course.id]" class="pl-3 mt-1 space-y-3">
              <div v-for="topic in course.topics" :key="topic.id" class="text-sm mb-4 last:mb-0">
                <!-- Topic Header: Link if no subtopics, else Label -->
                <RouterLink
                  v-if="!topic.subtopics || topic.subtopics.length === 0"
                  :to="`/study/${course.id}/topic/${topic.id}`"
                  class="flex items-center gap-2 py-2 px-3 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-colors border-l-2 -ml-0.5"
                  :class="route.params.topicId === topic.id && !route.params.subtopicId ? 'border-blue-500 text-blue-700 font-bold bg-blue-50' : 'border-transparent text-gray-700 font-bold'"
                >
                  <span class="truncate">{{ topic.name }}</span>
                </RouterLink>
                <div v-else class="font-semibold text-gray-400 mb-1 pl-2 text-[10px] uppercase tracking-widest">
                  {{ topic.name }}
                </div>

                <!-- Subtopics -->
                <div v-if="topic.subtopics && topic.subtopics.length > 0" class="space-y-0.5 border-l-2 border-gray-200 ml-1 mt-1">
                  <RouterLink
                    v-for="sub in topic.subtopics"
                    :key="sub.id"
                    :to="`/study/${course.id}/topic/${topic.id}/subtopic/${sub.id}`"
                    class="flex items-center gap-2 py-2 px-3 text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-colors border-l-2 -ml-0.5"
                    :class="route.params.subtopicId === sub.id ? 'border-blue-500 text-blue-700 font-semibold bg-blue-50' : 'border-transparent'"
                  >
                    <CheckCircleIcon v-if="userProgress.has(sub.id)" class="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                    <div v-else class="w-3.5 h-3.5 rounded-full border-2 border-gray-300 flex-shrink-0"></div>
                    <span class="truncate text-sm">{{ sub.name }}</span>
                  </RouterLink>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </aside>

    <!-- Content Area -->
    <main class="flex-1 overflow-y-auto bg-white flex flex-col relative">
      <!-- Mobile top bar inside study view -->
      <div class="md:hidden sticky top-0 z-10 bg-white border-b border-gray-200 px-3 py-2 flex items-center gap-2 shadow-sm">
        <button @click="sidebarOpen = true" class="p-1.5 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors">
          <MenuIcon class="w-4 h-4" />
        </button>
        <span class="text-sm font-bold text-gray-700 truncate">
          {{ route.params.subtopicId ? 'Contenido' : 'Modo Estudio' }}
        </span>
      </div>

      <!-- Empty state -->
      <div v-if="!route.params.subtopicId && !route.params.topicId" class="flex-1 flex flex-col items-center justify-center text-center p-8">
        <div class="w-16 h-16 md:w-20 md:h-20 bg-blue-50 rounded-full flex items-center justify-center mb-4 md:mb-6">
          <BookOpenIcon class="w-8 h-8 md:w-10 md:h-10 text-blue-500" />
        </div>
        <h2 class="text-xl md:text-2xl font-bold text-gray-800 mb-2">Modo Estudio</h2>
        <p class="text-gray-500 max-w-sm text-sm md:text-base">Toca el ícono de menú para abrir el temario y seleccionar un tema a estudiar.</p>
        <button @click="sidebarOpen = true" class="md:hidden mt-6 px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors shadow-md">
          Abrir Temario
        </button>
      </div>
      <RouterView v-else />
    </main>
  </div>
</template>
