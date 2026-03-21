<script setup lang="ts">
import { MailIcon, LockIcon, LogInIcon } from 'lucide-vue-next'

const supabase = useSupabaseClient()

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

useSeoMeta({
  title: 'Ingresar — Basadrino',
  description: 'Inicia sesión en tu cuenta para acceder al simulador de admisión UNJBG.'
})

const handleLogin = async () => {
  loading.value = true
  error.value = ''
  const { error: err } = await supabase.auth.signInWithPassword({ email: email.value, password: password.value })
  if (err) { error.value = err.message; loading.value = false }
  else navigateTo('/dashboard')
}
</script>

<template>
  <div class="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-8">
    <div class="w-full max-w-sm">
      <!-- Card -->
      <div class="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
        <div class="text-center mb-8">
          <div class="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
            <LogInIcon class="w-7 h-7 text-white" />
          </div>
          <h1 class="text-2xl font-black text-slate-900" style="font-family:'Plus Jakarta Sans',sans-serif">Ingresar</h1>
          <p class="text-sm text-slate-500 mt-1">Accede a tu cuenta Basadrino</p>
        </div>

        <form @submit.prevent="handleLogin" class="space-y-4">
          <div>
            <label>Correo electrónico</label>
            <div class="relative">
              <MailIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                v-model="email"
                type="email"
                required
                autocomplete="email"
                placeholder="tucorreo@email.com"
                class="!pl-11"
              />
            </div>
          </div>

          <div>
            <label>Contraseña</label>
            <div class="relative">
              <LockIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                v-model="password"
                type="password"
                required
                autocomplete="current-password"
                placeholder="••••••••"
                class="!pl-11"
              />
            </div>
          </div>

          <div v-if="error" class="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
            {{ error }}
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md disabled:opacity-60 disabled:cursor-not-allowed mt-2"
          >
            <span v-if="loading" class="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
            <LogInIcon v-else class="w-5 h-5" />
            {{ loading ? 'Ingresando...' : 'Ingresar' }}
          </button>
        </form>
      </div>

      <p class="text-center text-sm text-slate-500 mt-5">
        ¿No tienes cuenta?
        <NuxtLink to="/register" class="font-bold text-blue-600 hover:text-blue-700 ml-1">Regístrate</NuxtLink>
      </p>
    </div>
  </div>
</template>
