<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { RouterView, RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { supabase } from '@/lib/supabase'
import {
  BookOpenIcon, PencilIcon, SettingsIcon, LogOutIcon,
  MenuIcon, XIcon, UserCircleIcon, HomeIcon, PlusCircleIcon
} from 'lucide-vue-next'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import NotificationBell from '@/components/NotificationBell.vue'
import OnlineCounter from '@/components/OnlineCounter.vue'

const authStore = useAuthStore()
const route = useRoute()
const mobileMenuOpen = ref(false)

onMounted(() => authStore.initialize())

const handleLogout = async () => {
  mobileMenuOpen.value = false
  await supabase.auth.signOut()
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col" style="font-family: 'Inter', system-ui, sans-serif;">

    <!-- ── Navbar ── -->
    <nav class="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm" :class="{ 'hidden md:block': route.path.startsWith('/study') || route.path.startsWith('/practice/quiz') }">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">

          <!-- Logo -->
          <RouterLink to="/" class="flex items-center gap-2 group">
            <div class="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center shadow-md group-hover:bg-blue-700 transition-colors">
              <BookOpenIcon class="w-4 h-4 text-white" />
            </div>
            <span class="font-black text-xl tracking-tight text-slate-900" style="font-family:'Plus Jakarta Sans',sans-serif">
              Basa<span class="text-blue-600">drino</span>
            </span>
          </RouterLink>

          <!-- Desktop nav links -->
          <div class="hidden md:flex items-center gap-1">
            <RouterLink
              to="/study"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-all"
              active-class="!text-blue-700 !bg-blue-50"
            >
              <BookOpenIcon class="w-4 h-4" /> Estudio
            </RouterLink>
            <RouterLink
              to="/practice"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 transition-all"
              active-class="!text-indigo-700 !bg-indigo-50"
            >
              <PencilIcon class="w-4 h-4" /> Práctica
            </RouterLink>
            <RouterLink
              v-if="authStore.user && !authStore.isAdmin"
              to="/submit-question"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-all"
              active-class="!text-emerald-700 !bg-emerald-50"
            >
              <PlusCircleIcon class="w-4 h-4" /> Colaborar
            </RouterLink>
            <RouterLink
              v-if="authStore.isAdmin"
              to="/admin"
              class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-all"
              active-class="!text-slate-800 !bg-slate-100"
            >
              <SettingsIcon class="w-4 h-4" /> Admin
            </RouterLink>
          </div>

          <!-- Desktop right: user menu -->
          <div class="hidden md:flex items-center gap-3">
            <OnlineCounter v-if="authStore.user" />
            <NotificationBell v-if="authStore.user" />
            <template v-if="authStore.user">
              <Menu as="div" class="relative">
                <MenuButton class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200">
                  <UserCircleIcon class="w-5 h-5 text-blue-600" />
                  <span class="truncate max-w-[130px] text-slate-700">{{ authStore.user.email?.split('@')[0] }}</span>
                </MenuButton>
                <Transition
                  enter-active-class="transition ease-out duration-100"
                  enter-from-class="opacity-0 scale-95"
                  enter-to-class="opacity-100 scale-100"
                  leave-active-class="transition ease-in duration-75"
                  leave-from-class="opacity-100 scale-100"
                  leave-to-class="opacity-0 scale-95"
                >
                  <MenuItems class="absolute right-0 mt-2 w-56 origin-top-right bg-white rounded-2xl shadow-xl border border-slate-200 focus:outline-none p-1 z-50">
                    <div class="px-3 py-2 border-b border-slate-100 mb-1">
                      <p class="text-xs text-slate-400 font-medium">Conectado como</p>
                      <p class="text-sm font-bold text-slate-800 truncate">{{ authStore.user.email }}</p>
                    </div>
                    <MenuItem v-slot="{ active }">
                      <button @click="handleLogout" :class="['flex items-center gap-2 w-full px-3 py-2 text-sm font-semibold rounded-xl text-red-600 transition-colors', active ? 'bg-red-50' : '']">
                        <LogOutIcon class="w-4 h-4" /> Cerrar Sesión
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Transition>
              </Menu>
            </template>
            <template v-else>
              <RouterLink to="/login" class="text-sm font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-xl hover:bg-slate-100 transition-all">Ingresar</RouterLink>
              <RouterLink to="/register" class="text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl shadow-sm transition-all">Registrarse</RouterLink>
            </template>
          </div>

          <!-- Mobile: hamburger button -->
          <button
            @click="mobileMenuOpen = !mobileMenuOpen"
            class="md:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <XIcon v-if="mobileMenuOpen" class="w-6 h-6" />
            <MenuIcon v-else class="w-6 h-6" />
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
            <RouterLink to="/study" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              active-class="bg-blue-50 text-blue-700"
            >
              <BookOpenIcon class="w-5 h-5" /> Estudio
            </RouterLink>
            <RouterLink to="/practice" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
              active-class="bg-indigo-50 text-indigo-700"
            >
              <PencilIcon class="w-5 h-5" /> Práctica
            </RouterLink>
            <RouterLink v-if="authStore.user && !authStore.isAdmin" to="/submit-question" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
              active-class="bg-emerald-50 text-emerald-700"
            >
              <PlusCircleIcon class="w-5 h-5" /> Colaborar
            </RouterLink>
            <RouterLink v-if="authStore.isAdmin" to="/admin" @click="mobileMenuOpen = false"
              class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              active-class="bg-slate-100"
            >
              <SettingsIcon class="w-5 h-5" /> Admin
            </RouterLink>
          </div>
          <div class="p-3 border-t border-slate-100 flex items-center justify-between">
            <OnlineCounter v-if="authStore.user" />
            <NotificationBell v-if="authStore.user" />
          </div>
          <div class="p-3 border-t border-slate-100">
            <template v-if="authStore.user">
              <p class="text-xs text-slate-400 px-4 mb-2 truncate">{{ authStore.user.email }}</p>
              <button @click="handleLogout" class="flex items-center gap-2 w-full px-4 py-3 text-sm font-semibold text-red-600 rounded-xl hover:bg-red-50 transition-colors">
                <LogOutIcon class="w-5 h-5" /> Cerrar Sesión
              </button>
            </template>
            <template v-else>
              <RouterLink to="/login" @click="mobileMenuOpen = false" class="block px-4 py-3 text-sm font-semibold text-center text-slate-700 rounded-xl hover:bg-slate-100 mb-1 transition-colors">Ingresar</RouterLink>
              <RouterLink to="/register" @click="mobileMenuOpen = false" class="block px-4 py-3 text-sm font-bold text-center text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors">Registrarse</RouterLink>
            </template>
          </div>
        </div>
      </Transition>
    </nav>

    <!-- Main content -->
    <main class="flex-grow flex flex-col">
      <RouterView />
    </main>

    <!-- Mobile bottom nav bar (only when logged in) -->
    <div v-if="authStore.user" class="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-t border-slate-200 shadow-xl">
      <div class="flex h-16">
        <RouterLink to="/"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path === '/' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'"
        >
          <HomeIcon class="w-5 h-5" />
          <span>Inicio</span>
        </RouterLink>
        <RouterLink to="/study"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path.startsWith('/study') ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'"
        >
          <BookOpenIcon class="w-5 h-5" />
          <span>Estudio</span>
        </RouterLink>
        <RouterLink to="/practice"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path.startsWith('/practice') ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-700'"
        >
          <PencilIcon class="w-5 h-5" />
          <span>Práctica</span>
        </RouterLink>
        <RouterLink v-if="!authStore.isAdmin" to="/submit-question"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path === '/submit-question' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-700'"
        >
          <PlusCircleIcon class="w-5 h-5" />
          <span>Sumar</span>
        </RouterLink>
        <RouterLink v-if="authStore.isAdmin" to="/admin"
          class="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors"
          :class="route.path.startsWith('/admin') ? 'text-slate-700' : 'text-slate-400 hover:text-slate-700'"
        >
          <SettingsIcon class="w-5 h-5" />
          <span>Admin</span>
        </RouterLink>
      </div>
    </div>

    <footer class="hidden md:block bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-400 font-medium">
      Basadrino · Simulador de Examen de Admisión UNJBG
    </footer>
  </div>
</template>
