<script setup lang="ts">
defineOptions({ name: 'ArcadeGamesHub' })
import { Gamepad2Icon, BombIcon, CrosshairIcon } from 'lucide-vue-next'

definePageMeta({
  title: 'Arcade - Juegos',
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div class="mb-10 text-center sm:text-left">
      <h1 class="text-3xl font-black text-slate-900 tracking-tight flex items-center justify-center sm:justify-start gap-3">
        <Gamepad2Icon class="w-8 h-8 text-primary-600" />
        Arcade
      </h1>
      <p class="mt-2 text-slate-500 font-medium">Juega en línea o entrena contra nuestros bots en la sección Arcade.</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <!-- Bomberman -->
      <NuxtLink to="/games/bomber" class="group bg-white rounded-3xl p-6 border-2 border-slate-100 hover:border-red-500 shadow-sm hover:shadow-xl hover:shadow-red-500/10 transition-all flex flex-col h-full relative overflow-hidden active:scale-95">
        <div class="absolute inset-0 bg-gradient-to-br from-red-50 to-orange-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        <div class="relative z-10 flex items-start gap-5">
          <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-orange-600 shadow-[0_4px_0_0_#991b1b] flex items-center justify-center shrink-0 transform -rotate-3 group-hover:rotate-0 transition-transform">
            <BombIcon class="w-7 h-7 text-white fill-white/20" />
          </div>
          <div class="flex-1">
            <h3 class="text-xl font-black text-slate-900 leading-tight group-hover:text-red-600 transition-colors uppercase italic tracking-tight">Bomber<span class="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500">Arena</span></h3>
            <p class="mt-1 text-sm text-slate-500 font-medium line-clamp-2">Coloca bombas, rompe muros y elimina a tus rivales en laberintos frenéticos.</p>
            <div class="mt-4 flex items-center gap-2">
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 uppercase tracking-widest">Pixel Art</span>
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-primary-50 text-primary-600 uppercase tracking-widest">Multiplayer</span>
            </div>
          </div>
        </div>
      </NuxtLink>

      <!-- Arena Shooter -->
      <NuxtLink to="/games/arena" class="group bg-white rounded-3xl p-6 border-2 border-slate-100 hover:border-violet-500 shadow-sm hover:shadow-xl hover:shadow-violet-500/10 transition-all flex flex-col h-full relative overflow-hidden active:scale-95">
        <div class="absolute inset-0 bg-gradient-to-br from-violet-50 to-fuchsia-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        <div class="relative z-10 flex items-start gap-5">
          <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 shadow-[0_4px_0_0_#5b21b6] flex items-center justify-center shrink-0 transform rotate-3 group-hover:rotate-0 transition-transform">
            <CrosshairIcon class="w-7 h-7 text-white fill-white/20" />
          </div>
          <div class="flex-1">
            <h3 class="text-xl font-black text-slate-900 leading-tight group-hover:text-violet-600 transition-colors uppercase italic tracking-tight">Arena<span class="text-transparent bg-clip-text bg-gradient-to-r from-violet-500 to-fuchsia-500">Shooter</span></h3>
            <p class="mt-1 text-sm text-slate-500 font-medium line-clamp-2">Combate táctico en espacios cerrados con rebote de proyectiles y acción rápida.</p>
            <div class="mt-4 flex items-center gap-2">
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 uppercase tracking-widest">Arcade</span>
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-primary-50 text-primary-600 uppercase tracking-widest">Multiplayer</span>
            </div>
          </div>
        </div>
      </NuxtLink>

      <!-- Artillery -->
      <NuxtLink to="/games/artillery" class="group bg-white rounded-3xl p-6 border-2 border-slate-100 hover:border-sky-500 shadow-sm hover:shadow-xl hover:shadow-sky-500/10 transition-all flex flex-col h-full relative overflow-hidden active:scale-95">
        <div class="absolute inset-0 bg-gradient-to-br from-sky-50 to-blue-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        <div class="relative z-10 flex items-start gap-5">
          <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-[0_4px_0_0_#1e3a8a] flex items-center justify-center shrink-0 transform rotate-3 group-hover:rotate-0 transition-transform">
            <span class="text-white font-black text-2xl drop-shadow-md">A</span>
          </div>
          <div class="flex-1">
            <h3 class="text-xl font-black text-slate-900 leading-tight group-hover:text-sky-600 transition-colors uppercase italic tracking-tight">G-<span class="text-transparent bg-clip-text bg-gradient-to-r from-sky-500 to-blue-500">Arena</span></h3>
            <p class="mt-1 text-sm text-slate-500 font-medium line-clamp-2">Batallas de artillería por turnos con terreno destructible y física brutal.</p>
            <div class="mt-4 flex items-center gap-2">
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 uppercase tracking-widest">Turnos</span>
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold bg-primary-50 text-primary-600 uppercase tracking-widest">Multiplayer</span>
            </div>
          </div>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
