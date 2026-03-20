<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import CourseManager from './CourseManager.vue'
import TopicManager from './TopicManager.vue'
import SubtopicManager from './SubtopicManager.vue'
import QuestionManager from './QuestionManager.vue'
import { BookIcon, ListIcon, AlignLeftIcon, HelpCircleIcon } from 'lucide-vue-next'
import type { Component } from 'vue'

type Tab = 'courses' | 'topics' | 'subtopics' | 'questions'
const route = useRoute()
const activeTab = ref<Tab>('courses')

const tabs: { key: Tab; label: string; icon: Component }[] = [
  { key: 'courses', label: 'Cursos', icon: BookIcon },
  { key: 'topics', label: 'Temas', icon: ListIcon },
  { key: 'subtopics', label: 'Subtemas', icon: AlignLeftIcon },
  { key: 'questions', label: 'Preguntas', icon: HelpCircleIcon },
]

const syncTabFromUrl = () => {
  if (route.query.tab && tabs.some(t => t.key === route.query.tab)) {
    activeTab.value = route.query.tab as Tab
  }
}

onMounted(syncTabFromUrl)
watch(() => route.query.tab, syncTabFromUrl)
</script>

<template>
  <div class="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-10">
    <!-- Header -->
    <div class="mb-5 sm:mb-8">
      <h1 class="text-xl sm:text-3xl font-black text-slate-900 mb-0.5 sm:mb-1" style="font-family:'Plus Jakarta Sans',sans-serif">
        Panel de Administración
      </h1>
      <p class="text-xs sm:text-sm text-slate-500">Gestiona el contenido del simulador de examen.</p>
    </div>

    <!-- Tab navigation — scrollable pills on mobile, full on desktop -->
    <div class="flex gap-1 p-1 bg-slate-100 rounded-2xl mb-4 sm:mb-8 overflow-x-auto no-scrollbar">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        @click="activeTab = tab.key"
        :class="[
          'flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap flex-shrink-0 transition-all',
          activeTab === tab.key
            ? 'bg-white text-blue-700 shadow-sm'
            : 'text-slate-500 hover:text-slate-700 hover:bg-white/60'
        ]"
      >
        <component :is="tab.icon" class="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
        <span>{{ tab.label }}</span>
      </button>
    </div>

    <!-- Content card -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-8 overflow-x-auto">
      <CourseManager v-if="activeTab === 'courses'" />
      <TopicManager v-else-if="activeTab === 'topics'" />
      <SubtopicManager v-else-if="activeTab === 'subtopics'" />
      <QuestionManager v-else-if="activeTab === 'questions'" :initial-status="(route.query.status as any)" />
    </div>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
</style>
