<script setup lang="ts">
defineOptions({ name: 'BombermanGame' })

import { Gamepad2Icon, UsersIcon, ZapIcon, TrophyIcon, ArrowLeftIcon, PlayIcon, ShieldIcon, BombIcon } from 'lucide-vue-next'
import { useBomberGame } from '~/composables/useBomberGame'

const supabase = useSupabaseClient()
const authStore = useAuthStore()

// ── Types ────────────────────────────────────────────────────────────────────
interface GameRoom {
  id: string
  code: string
  status: string
  max_players: number
  created_at?: string
}

// ── State ────────────────────────────────────────────────────────────────────
const phase = ref<'lobby' | 'playing'>('lobby')
const currentRoom = ref<GameRoom | null>(null)
const error = ref('')

// Pre-fill user name if logged in
const nickname = ref(authStore.user?.user_metadata?.first_name || '')

// Active public rooms list
const availableRooms = ref<GameRoom[]>([])
const loadingRooms = ref(false)

const colorIndex = ref(0)
const soloMode = ref(false)
const localPlayerId = ref(authStore.user?.id ?? `guest_${Math.random().toString(36).slice(2, 8)}`)

// ── Game Engine ──────────────────────────────────────────────────────────────
const canvasEl = ref<HTMLCanvasElement | null>(null)
const roomIdRef = computed(() => currentRoom.value?.id || null)

const {
  localPlayer,
  players,
  startGame,
  stopGame,
  matchTimeLeft
} = useBomberGame(canvasEl, roomIdRef, localPlayerId, nickname.value, colorIndex.value, soloMode)

const matchTimeLeftStr = computed(() => {
  const t = Math.max(0, Math.ceil(matchTimeLeft.value))
  const m = Math.floor(t / 60)
  const s = t % 60
  return `${m}:${s.toString().padStart(2, '0')}`
})

// ── Canvas sizing ─────────────────────────────────────────────────────────────
const resizeCanvas = () => {
  if (!canvasEl.value) return
  const parent = canvasEl.value.parentElement
  if (!parent) return
  canvasEl.value.width = parent.clientWidth
  canvasEl.value.height = parent.clientHeight
}

// ── Lobby Actions ─────────────────────────────────────────────────────────────
const fetchRooms = async () => {
  loadingRooms.value = true
  const { data, error: err } = await supabase
    .from('game_rooms')
    .select('id, code, status, max_players, created_at')
    .eq('status', 'waiting')
    .order('created_at', { ascending: false })
    .limit(10)
  if (!err && data) availableRooms.value = data
  loadingRooms.value = false
}

const playSolo = async () => {
  if (!nickname.value.trim()) { error.value = 'Ingresa un apodo'; return }
  soloMode.value = true
  currentRoom.value = { id: 'solo', code: 'SOLO', status: 'playing', max_players: 1 }
  colorIndex.value = Math.floor(Math.random() * 8)
  phase.value = 'playing'
  await nextTick()
  resizeCanvas()
  startGame()
}

const createRoom = async () => {
  if (!nickname.value.trim()) { error.value = 'Ingresa un apodo'; return }
  error.value = ''
  const code = Math.random().toString(36).substring(2, 6).toUpperCase()
  
  const { data, error: err } = await supabase.from('game_rooms').insert({
    code, status: 'waiting', max_players: 4, host_id: localPlayerId.value
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any).select().single()

  if (err) { error.value = 'Error al crear la sala'; return }
  
  currentRoom.value = data
  colorIndex.value = 0
  soloMode.value = false
  phase.value = 'playing'
  await nextTick()
  resizeCanvas()
  startGame()
}

const joinRoomById = async (roomData: GameRoom) => {
  if (!nickname.value.trim()) { error.value = 'Ingresa un apodo'; return }
  error.value = ''
  currentRoom.value = roomData
  colorIndex.value = Math.floor(Math.random() * 8) + 1
  soloMode.value = false
  phase.value = 'playing'
  await nextTick()
  resizeCanvas()
  startGame()
}

const joinRoom = async (rawCode: string) => {
  const code = rawCode.toUpperCase()
  if (!code || code.length !== 4) { error.value = 'Código inválido (4 letras)'; return }
  
  const { data, error: err } = await supabase.from('game_rooms').select('*').eq('code', code).eq('status', 'waiting').single()
  if (err || !data) { error.value = 'Sala no encontrada o ya está llena'; return }
  
  joinRoomById(data)
}

const joinCodeInput = ref('')

const leaveGame = () => {
  stopGame()
  phase.value = 'lobby'
  currentRoom.value = null
  soloMode.value = false
  fetchRooms()
}

const respawnCountdown = computed(() => {
  const p = localPlayer.value
  if (p && !p.alive && p.respawnTimer !== undefined) return Math.ceil(p.respawnTimer / 1000)
  return null
})

onMounted(() => {
  fetchRooms()
  window.addEventListener('resize', resizeCanvas)
})

onUnmounted(() => {
  if (phase.value === 'playing') stopGame()
  window.removeEventListener('resize', resizeCanvas)
})
</script>

<template>
  <div class="min-h-screen bg-slate-900 text-slate-200 font-sans flex flex-col selection:bg-primary-500/30">
    
    <!-- ── Header ── -->
    <header class="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40">
      <div class="flex items-center gap-3">
        <NuxtLink to="/" class="flex items-center gap-2 group">
          <div class="w-8 h-8 bg-primary-600 rounded-xl flex items-center justify-center shadow-[0_3px_0_0_#1d4ed8] group-hover:-translate-y-0.5 group-hover:bg-primary-500 transition-all">
            <ArrowLeftIcon class="w-4 h-4 text-white" />
          </div>
          <span class="font-black text-lg text-white tracking-tight">Volver</span>
        </NuxtLink>
        <div class="h-6 w-px bg-slate-700 mx-1"></div>
        <div class="flex items-center gap-2">
          <BombIcon class="w-5 h-5 text-red-500" />
          <span class="font-bold text-slate-200">Bomberman</span>
        </div>
      </div>
      <div v-if="phase === 'playing'" class="flex items-center gap-2 sm:gap-4">
        <!-- Timer -->
        <div class="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 bg-slate-800 rounded-lg shadow-inner border border-slate-700/50">
          <span class="text-[10px] sm:text-xs font-bold text-slate-400 uppercase hidden sm:inline">Tiempo</span>
          <span class="text-xs sm:text-sm font-black font-mono tracking-widest" :class="matchTimeLeft <= 30 ? 'text-red-400 animate-pulse' : 'text-white'">
            {{ matchTimeLeftStr }}
          </span>
        </div>

        <!-- Room Code -->
        <div class="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg">
          <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span class="text-xs font-bold text-slate-300">Sala: <span class="text-white">{{ currentRoom?.code }}</span></span>
        </div>
        <button @click="leaveGame" class="text-xs font-bold text-slate-400 hover:text-white transition-colors bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg">
          Salir
        </button>
      </div>
    </header>

    <!-- ── LOBBY PHASE ── -->
    <main v-if="phase === 'lobby'" class="flex-1 flex flex-col items-center justify-center p-4">
      <div class="w-full max-w-md space-y-8">
        <!-- Hero Title -->
        <div class="text-center space-y-4">
          <div class="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-red-500 to-orange-600 shadow-[0_8px_0_0_#7f1d1d] mb-2 transform -rotate-6">
            <BombIcon class="w-10 h-10 text-white fill-white/20" />
          </div>
          <h1 class="text-4xl font-black text-white tracking-tight uppercase italic block">
            BOMBER<span class="text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-orange-400">ARENA</span>
          </h1>
          <p class="text-slate-400 font-medium">Bomba o ser bombardeado.</p>
        </div>

        <!-- Nickname Input -->
        <div class="bg-slate-800/50 p-6 rounded-3xl border border-slate-700/50 backdrop-blur-sm space-y-6">
          <div class="space-y-2">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Tu Apodo</label>
            <input 
              v-model="nickname" 
              type="text" 
              maxlength="12"
              placeholder="Ej: PlayerOne"
              class="w-full bg-slate-900 border-2 border-slate-700 rounded-xl px-4 py-3 text-white font-bold placeholder-slate-600 focus:outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/20 transition-all text-center text-lg"
            >
          </div>

          <!-- Error Message -->
          <div v-if="error" class="bg-red-500/10 border border-red-500/50 text-red-400 text-sm font-bold px-4 py-3 rounded-xl flex items-center gap-2">
            <ZapIcon class="w-4 h-4 flex-shrink-0" />
            {{ error }}
          </div>

          <!-- Solo mode CTA -->
          <div class="relative">
            <div class="absolute -top-2 -right-2 z-10">
              <span class="bg-warning-500 text-slate-900 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">Nuevo</span>
            </div>
            <button
              @click="playSolo"
              class="w-full flex items-center gap-4 bg-slate-800 border-2 border-warning-500/60 hover:border-warning-400 hover:bg-slate-700 text-white font-black py-4 px-5 rounded-2xl shadow-[0_4px_0_0_#78350f] active:translate-y-1 active:shadow-none transition-all group"
            >
               <div class="w-10 h-10 bg-warning-500/20 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-warning-500/30 transition-all">
                <ShieldIcon class="w-5 h-5 text-warning-400" />
              </div>
              <div class="text-left">
                <p class="text-base font-black text-warning-300">Jugar Solo</p>
                <p class="text-[11px] font-semibold text-slate-400">Contra 3 bots · Sin espera</p>
              </div>
              <PlayIcon class="w-5 h-5 text-warning-400 ml-auto flex-shrink-0" />
            </button>
          </div>

          <!-- Divider -->
          <div class="flex items-center gap-3 text-xs text-slate-600 font-bold uppercase tracking-widest">
            <div class="flex-1 h-px bg-slate-700" />
            <span>Multijugador</span>
            <div class="flex-1 h-px bg-slate-700" />
          </div>

          <!-- Multiplayer buttons -->
          <div class="grid grid-cols-2 gap-3">
            <button
              @click="createRoom"
              class="flex flex-col items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-xl shadow-[0_4px_0_0_#991b1b] active:translate-y-1 active:shadow-none transition-all"
            >
              <Gamepad2Icon class="w-6 h-6" />
              <span>Crear Sala</span>
            </button>
            <div class="flex flex-col gap-2">
              <input 
                v-model="joinCodeInput" 
                type="text" 
                placeholder="CÓDIGO" 
                maxlength="4"
                class="w-full bg-slate-900 border-2 border-slate-700 rounded-xl px-3 py-2.5 text-center text-white font-black uppercase placeholder-slate-600 focus:border-slate-500 outline-none"
              >
              <button
                @click="joinRoom(joinCodeInput)"
                class="w-full bg-slate-700 hover:bg-slate-600 text-white font-black py-2.5 rounded-xl shadow-[0_3px_0_0_#334155] active:translate-y-1 active:shadow-none transition-all text-sm"
              >
                Unirse
              </button>
            </div>
          </div>
        </div>

        <!-- Open Rooms List -->
        <div class="space-y-3">
          <div class="flex items-center justify-between px-2">
            <h3 class="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <UsersIcon class="w-4 h-4" /> Salas Abiertas
            </h3>
            <button @click="fetchRooms" class="text-xs text-slate-500 hover:text-white font-semibold transition-colors">Actualizar</button>
          </div>
          
          <div v-if="loadingRooms" class="text-center py-8 text-slate-500 font-medium text-sm animate-pulse">
            Buscando salas...
          </div>
          <div v-else-if="availableRooms.length === 0" class="text-center py-8 bg-slate-800/30 rounded-2xl border border-slate-800 border-dashed">
            <p class="text-slate-500 font-medium text-sm">No hay salas disponibles.</p>
            <button @click="createRoom" class="mt-2 text-red-400 hover:text-red-300 font-bold text-sm">Crear una sala nueva</button>
          </div>
          <div v-else class="space-y-2">
            <button 
              v-for="room in availableRooms" 
              :key="room.id"
              @click="joinRoomById(room)"
              class="w-full flex items-center justify-between p-4 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all group text-left"
            >
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center font-black text-slate-300 group-hover:text-red-400 transition-colors">
                  {{ room.code }}
                </div>
                <div>
                  <p class="font-bold text-white">Sala Pública</p>
                  <p class="text-xs text-slate-400 font-medium">Esperando jugadores...</p>
                </div>
              </div>
              <div class="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center group-hover:bg-red-500 transition-colors">
                <ArrowLeftIcon class="w-4 h-4 text-slate-400 group-hover:text-white rotate-180 transition-colors" />
              </div>
            </button>
          </div>
        </div>

      </div>
    </main>

    <!-- ── PLAYING PHASE ── -->
    <main v-else class="flex-1 relative flex flex-col md:flex-row overflow-hidden bg-slate-950">
      
      <!-- Canvas Wrapper -->
      <div class="flex-1 relative flex items-center justify-center p-0 sm:p-4 touch-none" id="canvas-container">
        
        <canvas 
          ref="canvasEl" 
          class="w-full h-full max-h-full sm:rounded-2xl shadow-2xl bg-slate-900 touch-none"
          style="object-fit: contain;"
        ></canvas>

        <!-- Death Overlay -->
        <div v-if="localPlayer && !localPlayer.alive" class="absolute inset-0 z-20 flex flex-col items-center justify-center bg-red-950/80 backdrop-blur-sm sm:rounded-2xl">
          <div class="text-6xl mb-4 animate-bounce">💀</div>
          <h2 class="text-4xl font-black text-white uppercase tracking-widest text-shadow-sm mb-2">Eliminado</h2>
          <p v-if="respawnCountdown !== null" class="text-xl text-red-300 font-bold">
            Reapareces en {{ respawnCountdown }}s
          </p>
          <p v-else class="text-xl text-red-300 font-bold animate-pulse">
            Reapareciendo...
          </p>
        </div>
      </div>

      <!-- HUD Sidebar (Desktop) / Top bar (Mobile) -->
      <div class="w-full md:w-64 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 p-4 flex flex-row md:flex-col gap-4 overflow-y-auto shrink-0 z-10 hidden md:flex">
        
        <!-- Scoreboard -->
        <div class="flex-1">
          <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
            <TrophyIcon class="w-4 h-4" /> Jugadores
          </h3>
          <div class="space-y-2">
            <div 
              v-for="p in Array.from(players.values()).sort((a,b) => b.kills - a.kills)" 
              :key="p.id"
              class="flex items-center gap-3 p-2 rounded-lg bg-slate-800/50"
              :class="{ 'opacity-50 grayscale': !p.alive, 'border border-slate-700': p.id === localPlayerId }"
            >
              <div class="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center text-xs font-black" :style="{ backgroundColor: p.color }">
                <span v-if="!p.alive">💀</span>
                <span v-else>{{ p.nickname.charAt(0).toUpperCase() }}</span>
              </div>
              <div class="flex-1 min-w-0">
                <p class="font-bold text-sm text-white truncate" :class="{ 'text-primary-400': p.id === localPlayerId }">
                  {{ p.nickname }}
                </p>
                <div class="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                  <span class="text-white">{{ p.kills }} <span class="text-slate-500 font-medium">Bajas</span></span>
                  <span>·</span>
                  <span>{{ p.deaths }} <span class="text-slate-500 font-medium">Muertes</span></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Mobile Touch Controls HUD Indicators (Visual only, actual logic in canvas touch events) -->
      <div class="absolute bottom-6 left-6 w-32 h-32 md:hidden pointer-events-none opacity-40">
        <div class="w-full h-full rounded-full border-2 border-white/50 bg-white/10 flex items-center justify-center">
          <div class="w-12 h-12 rounded-full bg-white/50"></div>
        </div>
      </div>
      <div class="absolute bottom-6 right-6 w-24 h-24 md:hidden pointer-events-none opacity-40 flex items-center justify-center">
        <div class="w-full h-full rounded-full border-4 border-red-500/80 bg-red-500/30 flex items-center justify-center">
           <BombIcon class="w-8 h-8 text-white/80" />
        </div>
      </div>
    </main>

  </div>
</template>

<style scoped>
html, body {
  overflow: hidden;
  touch-action: none;
}
.text-shadow-sm {
  text-shadow: 0 2px 4px rgba(0,0,0,0.5);
}
</style>
