<script setup lang="ts">
defineOptions({ name: 'ArtilleryGame' })
import { PlayIcon, ArrowLeftIcon, WindIcon } from 'lucide-vue-next'
import { useArtilleryGame } from '~/composables/useArtilleryGame'

definePageMeta({ layout: 'default' })

const authStore = useAuthStore()
const localPlayerId = ref(authStore.user?.id ?? `guest_${Math.random().toString(36).slice(2, 8)}`)
const nickname = ref(authStore.user?.user_metadata?.first_name || 'Guest')
const soloMode = ref(true) // Start directly in solo sandbox for testing
const colorIndex = ref(0)
const roomId = ref('solo')

const canvasEl = ref<HTMLCanvasElement | null>(null)
const { startGame, stopGame, localPlayer, players, input, turnTimeLeft, windX, currentTurnPlayerId } = useArtilleryGame(canvasEl, roomId, localPlayerId, nickname.value, colorIndex.value, soloMode)

const phase = ref<'lobby' | 'playing'>('lobby')
const joinRoomCode = ref('')
const joiningRoom = ref(false)

const setupCanvasAndStart = async () => {
  phase.value = 'playing'
  await nextTick()
  if (canvasEl.value) {
    canvasEl.value.width = 1000
    canvasEl.value.height = 600
  }
  startGame()
  joiningRoom.value = false
}

const playSolo = () => {
  soloMode.value = true
  roomId.value = 'solo'
  setupCanvasAndStart()
}

const createRoom = () => {
  joiningRoom.value = true
  soloMode.value = false
  roomId.value = Math.random().toString(36).substring(2, 6).toUpperCase()
  setupCanvasAndStart()
}

const joinRoom = () => {
  if (!joinRoomCode.value) return
  joiningRoom.value = true
  soloMode.value = false
  roomId.value = joinRoomCode.value.toUpperCase()
  setupCanvasAndStart()
}

onUnmounted(() => {
  if (phase.value === 'playing') stopGame()
})
</script>

<template>
<div class="min-h-[100dvh] arcade-bg text-white flex flex-col font-pixel select-none overflow-hidden relative">
  
  <!-- SCANLINES OVERLAY -->
  <div class="pointer-events-none fixed inset-0 bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAABZJREFUeNpi2DzV9z8DIwEQAAgwBgAEeAFGvPymzAAAAABJRU5ErkJggg==')] opacity-20 z-10"></div>

  <!-- LOBBY PHASE -->
  <div v-if="phase === 'lobby'" class="flex-1 flex flex-col items-center justify-center p-4 relative z-20">
    <div class="arcade-panel flex flex-col items-center p-8 w-full max-w-lg mb-8">
      <h1 class="text-4xl md:text-6xl font-black text-center text-yellow-500 tracking-widest text-stroke mb-8">
        G-ARENA
      </h1>
      
      <div class="w-full space-y-6">
        <button @click="playSolo" class="arcade-button w-full py-4 text-xl md:text-2xl flex items-center justify-center gap-3">
          <PlayIcon class="w-8 h-8 drop-shadow-md" /> JUGAR SOLO
        </button>
        
        <div v-if="!joiningRoom" class="w-full space-y-4 pt-6 border-t-4 border-dashed border-gray-900 mt-6">
          <button @click="createRoom" class="arcade-button arcade-button--blue w-full py-4 text-lg md:text-xl flex items-center justify-center">
            CREAR SALA MULTIJUGADOR
          </button>
          
          <div class="flex flex-col md:flex-row gap-4 items-stretch">
            <input v-model="joinRoomCode" placeholder="CÓDIGO" class="arcade-input flex-1 text-center text-2xl" maxlength="4" @keyup.enter="joinRoom" />
            <button @click="joinRoom" class="arcade-button arcade-button--green px-8 py-3 text-lg md:text-xl">
              UNIRSE
            </button>
          </div>
        </div>
        
        <div v-else class="text-center font-bold text-yellow-400 animate-pulse text-xl py-6 bg-black/50 border-4 border-black border-dashed mt-6">
           CONECTANDO A LA SALA...
        </div>
      </div>
    </div>
    
    <NuxtLink to="/games" class="arcade-button arcade-button--gray px-6 py-3 flex items-center gap-2 text-sm shadow-[4px_4px_0px_#000]">
      <ArrowLeftIcon class="w-5 h-5" /> VOLVER AL HUB
    </NuxtLink>
  </div>

  <!-- PLAYING PHASE -->
  <div v-else class="flex-1 flex flex-col p-2 md:p-6 touch-none relative z-20">
    
    <!-- Top HUD Dashboard -->
    <div class="w-full max-w-[1000px] mx-auto flex justify-between items-start mb-4 z-10">
      
      <!-- Turn Indicator -->
      <div class="arcade-panel p-3 min-w-[150px]">
         <h1 class="text-[10px] text-yellow-400 mb-1 drop-shadow-[1px_1px_0_#000]">TURNO DE:</h1>
         <div class="text-sm md:text-base font-black truncate max-w-[120px] md:max-w-[200px]" :class="{'animate-pulse text-green-400': currentTurnPlayerId === localPlayerId}">
           {{ players.get(currentTurnPlayerId || '')?.nickname || '???' }}
           <span v-if="!soloMode" class="text-[10px] text-gray-400 block mt-1">SALA: <span class="text-blue-400">{{ roomId }}</span></span>
         </div>
      </div>
      
      <!-- Timer -->
      <div class="arcade-panel px-6 py-3 bg-red-900/40 relative overflow-hidden">
        <div class="absolute inset-0 bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAACpJREFUeNpiPHz4MAMjAxgwQTGB8vLysH509ZcuXYJrwCVgGgABAxgAAQYAOqgDwV2Jg8IAAAAASUVORK5CYII=')] opacity-30"></div>
        <div class="relative z-10 text-3xl md:text-5xl font-black text-center text-stroke" :class="{'text-red-500': turnTimeLeft <= 5, 'text-yellow-400': turnTimeLeft > 5}">
          {{ Math.max(0, Math.ceil(turnTimeLeft)) }}
        </div>
      </div>

      <!-- Wind Indicator -->
      <div class="arcade-panel p-3 min-w-[150px] flex flex-col items-center">
        <h1 class="text-[10px] text-gray-400 mb-1 drop-shadow-[1px_1px_0_#000]">VIENTO</h1>
        <div class="flex items-center gap-2 text-lg md:text-xl">
          <WindIcon class="w-5 h-5 md:w-6 md:h-6 drop-shadow-[1px_1px_0_#000]" :class="windX > 0 ? 'text-blue-400' : 'text-red-400'" />
          <span class="text-stroke" :class="windX > 0 ? 'text-blue-400' : 'text-red-400'">
            {{ Math.abs(windX).toFixed(0) }} <span class="text-white">{{ windX > 0 ? '►' : '◄' }}</span>
          </span>
        </div>
      </div>
    </div>
    
    <!-- Canvas Region -->
    <div class="relative w-full max-w-[1000px] mx-auto aspect-[10/6] shrink-0 canvas-frame mb-4">
      <!-- Decorator lines -->
      <div class="absolute -top-2 -left-2 w-4 h-4 border-t-4 border-l-4 border-yellow-500"></div>
      <div class="absolute -top-2 -right-2 w-4 h-4 border-t-4 border-r-4 border-yellow-500"></div>
      <div class="absolute -bottom-2 -left-2 w-4 h-4 border-b-4 border-l-4 border-yellow-500"></div>
      <div class="absolute -bottom-2 -right-2 w-4 h-4 border-b-4 border-r-4 border-yellow-500"></div>
      
      <!-- Power Bar Indicator (Inset into canvas frame) -->
      <div class="absolute bottom-4 left-4 right-4 z-20 pointer-events-none">
        <h2 class="text-[10px] text-yellow-400 mb-1 drop-shadow-[2px_2px_0_#000]">PODER DE DISPARO</h2>
        <div class="power-bar-container w-full h-8 relative">
           <!-- Markers -->
           <div class="absolute inset-0 flex justify-between px-2 text-[8px] text-white/50 items-center z-30">
             <span>0</span><span>25</span><span>50</span><span>75</span><span>MAX</span>
           </div>
           <!-- Bars -->
           <div class="absolute inset-0 flex">
             <div v-for="i in 10" :key="i" class="flex-1 border-r border-black/30"></div>
           </div>
           
           <div class="power-bar-fill h-full absolute top-0 left-0 transition-all duration-75" :style="{ width: `${localPlayer?.power || 0}%` }"></div>
        </div>
      </div>

      <canvas ref="canvasEl" class="w-full h-full bg-[#0f172a] touch-none block" style="object-fit: contain;"></canvas>
    </div>

    <!-- Mobile Touch Controls Dashboard -->
    <div class="mt-auto sm:hidden w-full arcade-panel p-4 flex flex-col gap-4 border-t-8 z-30 mb-8 max-w-[500px] mx-auto">
      
      <div class="flex justify-between items-center px-2">
        <!-- D-PAD Left/Right -->
        <div class="flex bg-black/40 p-2 border-2 border-gray-900 shadow-inner">
          <button @touchstart.prevent="input.left=true" @touchend.prevent="input.left=false" @mousedown.prevent="input.left=true" @mouseup.prevent="input.left=false" @mouseleave.prevent="input.left=false" class="arcade-button arcade-button--blue w-16 h-16 text-2xl flex items-center justify-center">◄</button>
          <div class="w-2"></div>
          <button @touchstart.prevent="input.right=true" @touchend.prevent="input.right=false" @mousedown.prevent="input.right=true" @mouseup.prevent="input.right=false" @mouseleave.prevent="input.right=false" class="arcade-button arcade-button--blue w-16 h-16 text-2xl flex items-center justify-center">►</button>
        </div>
        
        <!-- D-PAD Up/Down -->
        <div class="flex flex-col gap-2 bg-black/40 p-2 border-2 border-gray-900 shadow-inner">
          <button @touchstart.prevent="input.up=true" @touchend.prevent="input.up=false" @mousedown.prevent="input.up=true" @mouseup.prevent="input.up=false" @mouseleave.prevent="input.up=false" class="arcade-button arcade-button--gray w-16 h-12 text-xl flex items-center justify-center">▲</button>
          <button @touchstart.prevent="input.down=true" @touchend.prevent="input.down=false" @mousedown.prevent="input.down=true" @mouseup.prevent="input.down=false" @mouseleave.prevent="input.down=false" class="arcade-button arcade-button--gray w-16 h-12 text-xl flex items-center justify-center">▼</button>
        </div>
      </div>

      <!-- FIRE Button -->
      <div class="w-full mt-2">
        <button 
          @touchstart.prevent="input.space=true" 
          @touchend.prevent="input.space=false" 
          @mousedown.prevent="input.space=true" 
          @mouseup.prevent="input.space=false" 
          @mouseleave.prevent="input.space=false"
          class="arcade-button w-full h-20 text-3xl flex items-center justify-center text-stroke tracking-widest relative overflow-hidden"
          :class="{'opacity-50 saturate-0 pointer-events-none': currentTurnPlayerId !== localPlayer?.id}"
        >
          <div class="absolute inset-0 bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAAXNSR0IArs4c6QAAACVJREFUKFNjZCASMDKgAn+h4iANP2H4jwyM/4GYwTCHJgXDUQQA5yMEE6wVbPQAAAAASUVORK5CYII=')] opacity-20"></div>
          FUEGO
        </button>
      </div>

    </div>

  </div>
</div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

.font-pixel {
  font-family: 'Press Start 2P', monospace;
  text-transform: uppercase;
}

html, body {
  overscroll-behavior-y: contain; 
  touch-action: none;
  background-color: #000;
}

.text-stroke {
  -webkit-text-stroke: 1px black;
  text-shadow: 3px 3px 0px #000;
}

/* Base Background */
.arcade-bg {
  background-color: #1a1a24;
  background-image: linear-gradient(0deg, transparent 24%, rgba(255, 255, 255, .05) 25%, rgba(255, 255, 255, .05) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .05) 75%, rgba(255, 255, 255, .05) 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, rgba(255, 255, 255, .05) 25%, rgba(255, 255, 255, .05) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .05) 75%, rgba(255, 255, 255, .05) 76%, transparent 77%, transparent);
  background-size: 50px 50px;
}

/* UI Panels */
.arcade-panel {
  background: #374151; /* gray-700 */
  border: 4px solid #111827; /* gray-900 */
  border-top-color: #6b7280; /* bright top */
  border-left-color: #6b7280; /* bright left */
  box-shadow: 6px 6px 0px #000;
  color: white;
  text-shadow: 2px 2px 0px #000;
}

/* Custom Input */
.arcade-input {
  background: #111827;
  border: 4px solid #4b5563;
  border-top-color: #030712;
  border-left-color: #030712;
  color: #fbbf24;
  outline: none;
  box-shadow: inset 4px 4px 0px rgba(0,0,0,0.5);
}
.arcade-input:focus {
  border-color: #3b82f6;
  border-top-color: #1e3a8a;
  border-left-color: #1e3a8a;
}

/* Buttons */
.arcade-button {
  background: #dc2626; /* red */
  border: 4px solid #7f1d1d;
  border-top-color: #ef4444;
  border-left-color: #ef4444;
  box-shadow: 4px 4px 0px #000;
  color: white;
  text-shadow: 2px 2px 0px #000;
  cursor: pointer;
  transition: transform 0.05s, box-shadow 0.05s;
}
.arcade-button:active {
  transform: translate(4px, 4px);
  box-shadow: 0px 0px 0px #000;
  border-top-color: #7f1d1d;
  border-left-color: #7f1d1d;
  border-bottom-color: #ef4444;
  border-right-color: #ef4444;
}

.arcade-button--blue {
  background: #2563eb;
  border-bottom-color: #1e3a8a;
  border-right-color: #1e3a8a;
  border-top-color: #3b82f6;
  border-left-color: #3b82f6;
}
.arcade-button--blue:active {
  border-top-color: #1e3a8a;
  border-left-color: #1e3a8a;
  border-bottom-color: #3b82f6;
  border-right-color: #3b82f6;
}

.arcade-button--green {
  background: #16a34a;
  border-bottom-color: #14532d;
  border-right-color: #14532d;
  border-top-color: #22c55e;
  border-left-color: #22c55e;
}
.arcade-button--green:active {
  border-top-color: #14532d;
  border-left-color: #14532d;
  border-bottom-color: #22c55e;
  border-right-color: #22c55e;
}

.arcade-button--gray {
  background: #4b5563;
  border-bottom-color: #1f2937;
  border-right-color: #1f2937;
  border-top-color: #6b7280;
  border-left-color: #6b7280;
}
.arcade-button--gray:active {
  border-top-color: #1f2937;
  border-left-color: #1f2937;
  border-bottom-color: #6b7280;
  border-right-color: #6b7280;
}

/* Canvas Frame and Power Bar */
.canvas-frame {
  background: #475569;
  padding: 10px;
  border: 4px solid #1e293b;
  border-top-color: #94a3b8;
  border-left-color: #94a3b8;
  box-shadow: inset 4px 4px 8px rgba(0,0,0,0.5), 8px 8px 0px #000;
}
@media (max-width: 640px) {
  .canvas-frame {
    padding: 4px;
    border-width: 2px;
    box-shadow: inset 2px 2px 4px rgba(0,0,0,0.5), 4px 4px 0px #000;
  }
}

.canvas-frame canvas {
  image-rendering: crisp-edges;
  border: 4px solid #0f172a;
  box-shadow: inset 0 0 20px #000;
}

.power-bar-container {
  border: 4px solid #000;
  background: #111;
  box-shadow: inset 2px 2px 5px rgba(0,0,0,0.8), 2px 2px 0px rgba(255,255,255,0.2);
}
.power-bar-fill {
  background: linear-gradient(90deg, #22c55e, #eab308, #ef4444);
  box-shadow: inset 0px 4px 0px rgba(255,255,255,0.4), inset 0px -4px 0px rgba(0,0,0,0.3);
}
</style>
