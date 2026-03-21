<script setup lang="ts">
import { MailIcon, LockIcon, UserPlusIcon } from 'lucide-vue-next'

const supabase = useSupabaseClient()

const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')
const success = ref(false)

useSeoMeta({
  title: 'Crear Cuenta — Basadrino',
  description: 'Regístrate para empezar a prepararte para el examen de admisión UNJBG con nuestro simulador.'
})

const handleRegister = async () => {
  if (password.value !== confirmPassword.value) { error.value = 'Las contraseñas no coinciden.'; return }
  loading.value = true
  error.value = ''
  const { error: err } = await supabase.auth.signUp({ email: email.value, password: password.value })
  if (err) { error.value = err.message; loading.value = false }
  else { success.value = true; loading.value = false }
}
</script>

<template>
  <div class="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-8">
    <div class="w-full max-w-sm">
      <div class="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
        <div class="text-center mb-8">
          <div class="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
            <UserPlusIcon class="w-7 h-7 text-white" />
          </div>
          <h1 class="text-2xl font-black text-slate-900" style="font-family:'Plus Jakarta Sans',sans-serif">Crear Cuenta</h1>
          <p class="text-sm text-slate-500 mt-1">Únete a Basadrino gratis</p>
        </div>

        <div v-if="success" class="bg-green-50 border border-green-200 rounded-2xl p-5 text-center">
          <div class="text-3xl mb-2">🎉</div>
          <p class="text-green-800 font-bold text-sm">¡Cuenta creada!</p>
          <p class="text-green-700 text-xs mt-1">Revisa tu correo para confirmar tu cuenta.</p>
          <NuxtLink to="/login" class="mt-4 inline-block text-sm font-bold text-indigo-600 hover:underline">Ir a Ingresar</NuxtLink>
        </div>

        <form v-else @submit.prevent="handleRegister" class="space-y-4">
          <div>
            <label>Correo electrónico</label>
            <div class="relative">
              <MailIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input v-model="email" type="email" required placeholder="tucorreo@email.com" class="!pl-11" />
            </div>
          </div>
          <div>
            <label>Contraseña</label>
            <div class="relative">
              <LockIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input v-model="password" type="password" required placeholder="Mínimo 6 caracteres" class="!pl-11" />
            </div>
          </div>
          <div>
            <label>Confirmar Contraseña</label>
            <div class="relative">
              <LockIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input v-model="confirmPassword" type="password" required placeholder="Repite tu contraseña" class="!pl-11" />
            </div>
          </div>
          <div v-if="error" class="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">{{ error }}</div>
          <button type="submit" :disabled="loading"
            class="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md disabled:opacity-60 mt-2"
          >
            <span v-if="loading" class="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
            <UserPlusIcon v-else class="w-5 h-5" />
            {{ loading ? 'Creando...' : 'Crear Cuenta' }}
          </button>
        </form>
      </div>
      <p class="text-center text-sm text-slate-500 mt-5">
        ¿Ya tienes cuenta?
        <NuxtLink to="/login" class="font-bold text-blue-600 hover:text-blue-700 ml-1">Ingresar</NuxtLink>
      </p>
    </div>
  </div>
</template>
