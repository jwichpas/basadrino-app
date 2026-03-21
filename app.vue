<script setup lang="ts">
const supabase = useSupabaseClient()
const authStore = useAuthStore()
const route = useRoute()
const mobileMenuOpen = ref(false)

// In Nuxt, auto-imports are available for composables like ref, onMounted, useRoute, etc.
// Lucide icons need to be imported if not using a specific Nuxt module.
import {
  BookOpenIcon as BookOpen,
  PencilIcon as Pencil,
  SettingsIcon as Settings,
  LogOutIcon as LogOut,
  MenuIcon as MenuIconI,
  XIcon as XIconI,
  UserCircleIcon as UserCircle,
  HomeIcon as Home,
  PlusCircleIcon as PlusCircle,
  Gamepad2Icon as Gamepad2
} from 'lucide-vue-next'

onMounted(() => authStore.initialize())


const handleLogout = async () => {
  mobileMenuOpen.value = false
  await supabase.auth.signOut()
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col">

    <!-- ── Navbar ── -->
    <nav class="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm" :class="{ 'hidden md:block': route.path.startsWith('/study') || route.path.startsWith('/practice/quiz') }">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">

          <!-- Logo -->
          <NuxtLink :to="authStore.user ? '/dashboard' : '/'" class="flex items-center gap-2 group">
            <div class="w-8 h-8 bg-primary-600 rounded-xl flex items-center justify-center shadow-[0_3px_0_0_#1d4ed8] group-hover:-translate-y-0.5 group-hover:bg-primary-500 transition-all">
              <BookOpen class="w-4 h-4 text-white" />
            </div>
            <span class="font-black text-xl tracking-tight text-slate-900 font-display">
              Basa<span class="text-primary-600">drino</span>
            </span>
          </NuxtLink>

          <!-- Desktop nav links -->
          <div class="hidden md:flex items-center gap-1">
            <NuxtLink
              to="/study"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-primary-700 hover:bg-primary-50 transition-all hover:-translate-y-0.5"
              active-class="!text-primary-700 !bg-primary-50"
            >
              <BookOpen class="w-4 h-4" /> Estudio
            </NuxtLink>
            <NuxtLink
              to="/practice"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-info-700 hover:bg-info-50 transition-all"
              active-class="!text-info-700 !bg-info-50"
            >
              <Pencil class="w-4 h-4" /> Práctica
            </NuxtLink>
            <NuxtLink
              v-if="authStore.user && !authStore.isAdmin"
              to="/submit-question"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-success-700 hover:bg-success-50 transition-all"
              active-class="!text-success-700 !bg-success-50"
            >
              <PlusCircle class="w-4 h-4" /> Colaborar
            </NuxtLink>
            <NuxtLink
              v-if="authStore.user"
              to="/games"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-primary-700 hover:bg-primary-50 transition-all"
              active-class="!text-primary-700 !bg-primary-50"
            >
              <Gamepad2 class="w-4 h-4" /> Arcade
            </NuxtLink>
            <NuxtLink
              v-if="authStore.isAdmin"
              to="/admin"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-all"
              active-class="!text-slate-800 !bg-slate-100"
            >
              <Settings class="w-4 h-4" /> Admin
            </NuxtLink>
          </div>

          <!-- Desktop right: user menu -->
          <div class="hidden md:flex items-center gap-3">
            <OnlineCounter v-if="authStore.user" />
            <NotificationBell v-if="authStore.user" />
            <template v-if="authStore.user">
              <HeadlessMenu as="div" class="relative">
                <HeadlessMenuButton class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200">
                  <UserCircle class="w-5 h-5 text-primary-600" />
                  <span class="truncate max-w-[130px] text-slate-700">{{ authStore.user.email?.split('@')[0] }}</span>
                </HeadlessMenuButton>
                <Transition
                  enter-active-class="transition ease-out duration-100"
                  enter-from-class="opacity-0 scale-95"
                  enter-to-class="opacity-100 scale-100"
                  leave-active-class="transition ease-in duration-75"
                  leave-from-class="opacity-100 scale-100"
                  leave-to-class="opacity-0 scale-95"
                >
                  <HeadlessMenuItems class="absolute right-0 mt-2 w-56 origin-top-right bg-white rounded-2xl shadow-xl border border-slate-200 focus:outline-none p-1 z-50">
                    <div class="px-3 py-2 border-b border-slate-100 mb-1">
                      <p class="text-xs text-slate-400 font-medium">Conectado como</p>
                      <p class="text-sm font-bold text-slate-800 truncate">{{ authStore.user.email }}</p>
                    </div>
                    <HeadlessMenuItem v-slot="{ active }">
                      <button @click="handleLogout" :class="['flex items-center gap-2 w-full px-3 py-2 text-sm font-semibold rounded-xl text-danger-600 transition-colors', active ? 'bg-danger-50' : '']">
                        <LogOut class="w-4 h-4" /> Cerrar Sesión
                      </button>
                    </HeadlessMenuItem>
                  </HeadlessMenuItems>
                </Transition>
              </HeadlessMenu>
            </template>
            <template v-else>
              <NuxtLink to="/login" class="text-sm font-semibold text-slate-600 hover:text-slate-900 px-4 py-2 rounded-xl hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200">Ingresar</NuxtLink>
              <NuxtLink to="/register" class="btn-primary text-sm shadow-sm py-2 px-5 ml-2 hover:-translate-y-0.5 transition-transform hover:shadow-md">Registrarse</NuxtLink>
            </template>
          </div>

          <!-- Mobile: hamburger button -->
          <button
            @click="mobileMenuOpen = !mobileMenuOpen"
            class="md:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <XIconI v-if="mobileMenuOpen" class="w-6 h-6" />
            <MenuIconI v-else class="w-6 h-6" />
          </button>
        </div>
      </div>

      <!-- Mobile drop-down menu -->
      <Transition
        enter-active-class="transition ease-out duration-200"
        enter-from-class="opacity-0 -translate-y-1"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition ease-in duration-150"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 -translate-y-1"
      >
        <div v-if="mobileMenuOpen" class="md:hidden border-t border-slate-200 bg-white">
          <div class="p-3 space-y-1">
            <NuxtLink to="/study" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
              active-class="bg-primary-50 text-primary-700"
            >
              <BookOpen class="w-5 h-5" /> Estudio
            </NuxtLink>
            <NuxtLink to="/practice" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-info-50 hover:text-info-700 transition-colors"
              active-class="bg-info-50 text-info-700"
            >
              <Pencil class="w-5 h-5" /> Práctica
            </NuxtLink>
            <NuxtLink v-if="authStore.user && !authStore.isAdmin" to="/submit-question" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-success-50 hover:text-success-700 transition-colors"
              active-class="bg-success-50 text-success-700"
            >
              <PlusCircle class="w-5 h-5" /> Colaborar
            </NuxtLink>
            <NuxtLink v-if="authStore.isAdmin" to="/admin" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              active-class="bg-slate-100"
            >
              <Settings class="w-5 h-5" /> Admin
            </NuxtLink>
          </div>
          <div class="p-3 border-t border-slate-100 flex items-center justify-between">
            <OnlineCounter v-if="authStore.user" />
            <NotificationBell v-if="authStore.user" />
          </div>
          <div class="p-3 border-t border-slate-100">
            <template v-if="authStore.user">
              <p class="text-xs text-slate-400 px-4 mb-2 truncate">{{ authStore.user.email }}</p>
              <button @click="handleLogout" class="flex items-center gap-2 w-full px-4 py-3 text-sm font-semibold text-red-600 rounded-xl hover:bg-red-50 transition-colors">
                <LogOut class="w-5 h-5" /> Cerrar Sesión
              </button>
            </template>
            <template v-else>
              <NuxtLink to="/login" @click="mobileMenuOpen = false" class="block px-4 py-3 text-sm font-semibold text-center text-slate-700 rounded-xl hover:bg-slate-100 mb-1 transition-colors">Ingresar</NuxtLink>
              <NuxtLink to="/register" @click="mobileMenuOpen = false" class="btn-primary block w-full text-center py-3">Registrarse</NuxtLink>
            </template>
          </div>
        </div>
      </Transition>
    </nav>

    <!-- Main content -->
    <main class="flex-grow flex flex-col animate-fade-in-up md:pt-4">
      <NuxtPage />
    </main>

    <!-- Mobile bottom nav bar (only when logged in) -->
    <div v-if="authStore.user" class="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_10px_rgba(0,0,0,0.02)] pb-safe">
      <div class="flex h-16">
        <NuxtLink to="/dashboard"
          class="flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-transform hover:-translate-y-1"
          :class="route.path === '/dashboard' ? 'text-primary-600' : 'text-slate-400'"
        >
          <Home class="w-6 h-6" :class="route.path === '/dashboard' ? 'animate-pulse-ring' : ''" />
          <span>Inicio</span>
        </NuxtLink>
        <NuxtLink to="/study"
          class="flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-transform hover:-translate-y-1"
          :class="route.path.startsWith('/study') ? 'text-primary-600' : 'text-slate-400'"
        >
          <BookOpen class="w-6 h-6" :class="route.path.startsWith('/study') ? 'animate-pulse-ring' : ''" />
          <span>Estudio</span>
        </NuxtLink>
        <NuxtLink to="/practice"
          class="flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-transform hover:-translate-y-1"
          :class="route.path.startsWith('/practice') ? 'text-info-600' : 'text-slate-400'"
        >
          <Pencil class="w-6 h-6" :class="route.path.startsWith('/practice') ? 'animate-pulse' : ''" />
          <span>Práctica</span>
        </NuxtLink>
        <NuxtLink v-if="!authStore.isAdmin" to="/submit-question"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path === '/submit-question' ? 'text-success-600' : 'text-slate-400 hover:text-slate-700'"
        >
          <PlusCircle class="w-5 h-5" />
          <span>Sumar</span>
        </NuxtLink>
        <NuxtLink to="/games"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path.startsWith('/games') ? 'text-primary-600' : 'text-slate-400 hover:text-primary-600'"
        >
          <Gamepad2 class="w-5 h-5" />
          <span>Arcade</span>
        </NuxtLink>
        <NuxtLink v-if="authStore.isAdmin" to="/admin"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path.startsWith('/admin') ? 'text-slate-700' : 'text-slate-400 hover:text-slate-700'"
        >
          <Settings class="w-5 h-5" />
          <span>Admin</span>
        </NuxtLink>
      </div>
    </div>

    <footer class="hidden md:block bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-400 font-medium">
      Basadrino · Simulador de Examen de Admisión UNJBG
    </footer>
  </div>
</template>
