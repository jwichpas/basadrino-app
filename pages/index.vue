<script setup lang="ts">
import {
  BookOpenIcon,
  PencilIcon,
  SettingsIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  BrainIcon,
  TargetIcon
} from 'lucide-vue-next'

const authStore = useAuthStore()
const router = useRouter()

onMounted(() => {
  if (authStore.user) {
    router.replace('/dashboard')
  }
})

useSeoMeta({
  title: 'Basadrino — Simulador de Admisión UNJBG',
  ogTitle: 'Basadrino — Simulador de Admisión UNJBG',
  description: 'Estudia el temario oficial, practica con preguntas tipo examen y gestiona el contenido para el examen de admisión de la UNJBG.',
  ogDescription: 'Estudia el temario oficial, practica con preguntas tipo examen y gestiona el contenido para el examen de admisión de la UNJBG.',
  ogImage: '/og-image.png',
  twitterCard: 'summary_large_image',
})

const features = [
  {
    icon: BookOpenIcon,
    color: 'bg-blue-100 text-blue-700',
    title: 'Modo Estudio',
    description: 'Navega el temario oficial de la UNJBG por cursos, temas y subtemas. Marca tu progreso y toma apuntes personales.',
    link: '/study',
    linkText: 'Ir a Estudio',
    linkClass: 'text-blue-700 bg-blue-50 hover:bg-blue-100',
  },
  {
    icon: PencilIcon,
    color: 'bg-indigo-100 text-indigo-700',
    title: 'Modo Práctica',
    description: 'Pon a prueba tus conocimientos con preguntas tipo examen. Obtén resultados automáticos y repasa cada respuesta.',
    link: '/practice',
    linkText: 'Ir a Práctica',
    linkClass: 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100',
  },
  {
    icon: SettingsIcon,
    color: 'bg-slate-100 text-slate-700',
    title: 'Modo Admin',
    description: 'Crea y edita cursos, temas, subtemas y preguntas. Gestiona toda la base de conocimiento del simulador.',
    link: '/admin',
    linkText: 'Ir a Admin',
    linkClass: 'text-slate-700 bg-slate-100 hover:bg-slate-200',
  }
]

const stats = [
  { icon: BrainIcon, label: 'Áreas del temario', value: '12+', color: 'text-blue-600' },
  { icon: TargetIcon, label: 'Tipo de preguntas', value: 'Opción múltiple', color: 'text-indigo-600' },
  { icon: CheckCircleIcon, label: 'Seguimiento personal', value: 'Por subtema', color: 'text-green-600' },
]
</script>

<template>
  <div class="flex-1 flex flex-col">
    <!-- Hero Section -->
    <section class="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 text-white">
      <!-- Background decoration -->
      <div class="absolute inset-0 opacity-10">
        <div class="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-3xl"></div>
        <div class="absolute -bottom-24 -left-24 w-96 h-96 bg-indigo-400 rounded-full blur-3xl"></div>
      </div>

      <div class="relative max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
        <div class="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 text-sm font-semibold mb-6 text-blue-100">
          <span class="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          Simulador Oficial UNJBG
        </div>

        <h1 class="text-4xl sm:text-5xl md:text-6xl font-black mb-6 leading-tight tracking-tight" style="font-family:'Plus Jakarta Sans',sans-serif">
          Prepárate para<br>
          <span class="text-blue-300">el examen de admisión</span>
        </h1>

        <p class="text-lg sm:text-xl text-blue-100 max-w-2xl mx-auto mb-10 leading-relaxed">
          Estudia el temario completo, practica con preguntas tipo examen y sigue tu progreso — todo en un solo lugar.
        </p>

        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <template v-if="authStore.user">
            <NuxtLink
              to="/study"
              class="inline-flex items-center justify-center gap-2 bg-white text-blue-700 font-bold px-6 py-3.5 rounded-2xl hover:bg-blue-50 transition-all shadow-lg text-sm"
            >
              <BookOpenIcon class="w-5 h-5" /> Continuar Estudiando
              <ArrowRightIcon class="w-4 h-4" />
            </NuxtLink>
            <NuxtLink
              to="/practice"
              class="inline-flex items-center justify-center gap-2 bg-white/10 backdrop-blur text-white font-bold px-6 py-3.5 rounded-2xl hover:bg-white/20 border border-white/20 transition-all text-sm"
            >
              <PencilIcon class="w-5 h-5" /> Practicar Ahora
            </NuxtLink>
          </template>
          <template v-else>
            <NuxtLink
              to="/register"
              class="inline-flex items-center justify-center gap-2 bg-white text-blue-700 font-bold px-6 py-3.5 rounded-2xl hover:bg-blue-50 transition-all shadow-lg text-sm"
            >
              Comenzar Gratis <ArrowRightIcon class="w-4 h-4" />
            </NuxtLink>
            <NuxtLink
              to="/login"
              class="inline-flex items-center justify-center gap-2 bg-white/10 backdrop-blur text-white font-bold px-6 py-3.5 rounded-2xl hover:bg-white/20 border border-white/20 transition-all text-sm"
            >
              Ingresar
            </NuxtLink>
          </template>
        </div>
      </div>
    </section>

    <!-- Stats Bar -->
    <section class="bg-white border-b border-slate-200">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-3 gap-4 divide-x divide-slate-100">
        <div v-for="stat in stats" :key="stat.label" class="flex flex-col sm:flex-row items-center gap-2 justify-center text-center sm:text-left">
          <component :is="stat.icon" class="w-5 h-5 flex-shrink-0" :class="stat.color" />
          <div>
            <p class="text-xs text-slate-500">{{ stat.label }}</p>
            <p class="text-sm font-bold text-slate-800">{{ stat.value }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Features -->
    <section class="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-12 sm:py-16">
      <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mb-8 text-center" style="font-family:'Plus Jakarta Sans',sans-serif">
        Todo lo que necesitas para <span class="text-blue-600">aprobar</span>
      </h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div
          v-for="feature in features"
          :key="feature.title"
          class="group bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
        >
          <div class="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 flex-shrink-0" :class="feature.color">
            <component :is="feature.icon" class="w-6 h-6" />
          </div>
          <h3 class="text-lg font-bold text-slate-800 mb-2" style="font-family:'Plus Jakarta Sans',sans-serif">{{ feature.title }}</h3>
          <p class="text-sm text-slate-500 leading-relaxed flex-1">{{ feature.description }}</p>
          <NuxtLink
            :to="feature.link"
            class="mt-5 inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl transition-colors self-start"
            :class="feature.linkClass"
          >
            {{ feature.linkText }} <ArrowRightIcon class="w-3.5 h-3.5" />
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
