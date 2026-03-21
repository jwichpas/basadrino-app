<script setup lang="ts">
defineOptions({ name: 'ArenaShooter' })

import { Gamepad2Icon, UsersIcon, ZapIcon, CrosshairIcon, TrophyIcon, ArrowLeftIcon, HeartIcon, PlayIcon, ShieldIcon } from 'lucide-vue-next'
import { useArenaGame, ARENA_W, ARENA_H, PLAYER_MAX_HP } from '~/composables/useArenaGame'

const supabase = useSupabaseClient()
const authStore = useAuthStore()

useSeoMeta({ title: 'Arena — Basadrino', description: 'Arena shooter multijugador en tiempo real.' })

// ── Lobby state ──────────────────────────────────────────────────────────────
type GameRoom = { id: string; code: string; status: string; max_players: number }

const phase = ref<'lobby' | 'playing'>('lobby')
const nickname = ref(authStore.user?.email?.split('@')[0] ?? 'Player')
const roomCode = ref('')
const rooms = ref<GameRoom[]>([])
const currentRoom = ref<GameRoom | null>(null)
const loadingRooms = ref(false)
const joiningRoom = ref(false)
const error = ref('')

// Color index assigned at join
const colorIndex = ref(0)
const soloMode = ref(false)

// Unique local player ID (persistent for session)
const localPlayerId = ref(authStore.user?.id ?? `guest_${Math.random().toString(36).slice(2, 8)}`)

// ── Canvas ref ───────────────────────────────────────────────────────────────
const canvasEl = ref<HTMLCanvasElement | null>(null)
const containerEl = ref<HTMLDivElement | null>(null)
const canvasW = ref(ARENA_W)
const canvasH = ref(ARENA_H)

// ── Game engine ───────────────────────────────────────────────────────────────
const roomIdRef = computed(() => currentRoom.value?.id ?? null)

const {
  players,
  localPlayer,
  gameRunning,
  startGame,
  stopGame
} = useArenaGame(canvasEl, roomIdRef, localPlayerId, nickname.value, colorIndex.value, soloMode)

// ── Canvas sizing ─────────────────────────────────────────────────────────────
const resizeCanvas = () => {
  if (!containerEl.value || !canvasEl.value) return
  const maxW = containerEl.value.clientWidth
  const maxH = containerEl.value.clientHeight
  const ratio = ARENA_W / ARENA_H
  let w = maxW
  let h = w / ratio
  if (h > maxH) { h = maxH; w = h * ratio }
  canvasEl.value.width = Math.floor(w)
  canvasEl.value.height = Math.floor(h)
  canvasW.value = Math.floor(w)
  canvasH.value = Math.floor(h)
}

// ── Fetch rooms ───────────────────────────────────────────────────────────────
const fetchRooms = async () => {
  loadingRooms.value = true
  const { data } = await supabase
    .from('game_rooms')
    .select('*')
    .eq('status', 'waiting')
    .order('created_at', { ascending: false })
    .limit(8)
  rooms.value = (data ?? []) as GameRoom[]
  loadingRooms.value = false
}

// ── Play solo (vs 3 bots) ─────────────────────────────────────────────────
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

// ── Create room ───────────────────────────────────────────────────────────────
const createRoom = async () => {
  if (!nickname.value.trim()) { error.value = 'Ingresa un apodo'; return }
  joiningRoom.value = true
  error.value = ''
  const code = Math.random().toString(36).slice(2, 6).toUpperCase()
  const { data, error: err } = await supabase
    .from('game_rooms')
    .insert({ code, status: 'waiting', max_players: 6 } as any)
    .select()
    .single()
  if (err || !data) { error.value = 'Error creando sala'; joiningRoom.value = false; return }
  await joinRoomById(data as GameRoom)
}

// ── Join by code ──────────────────────────────────────────────────────────────
const joinByCode = async () => {
  if (!roomCode.value.trim()) { error.value = 'Ingresa el código de sala'; return }
  joiningRoom.value = true
  error.value = ''
  const { data } = await supabase
    .from('game_rooms')
    .select('*')
    .eq('code', roomCode.value.toUpperCase())
    .single()
  if (!data) { error.value = 'Sala no encontrada'; joiningRoom.value = false; return }
  await joinRoomById(data as GameRoom)
}

// ── Join by room object ───────────────────────────────────────────────────────
const joinRoomById = async (room: GameRoom) => {
  currentRoom.value = room
  colorIndex.value = Math.floor(Math.random() * 8)

  // Insert player record
  await supabase.from('game_players').upsert({
    room_id: room.id,
    user_id: authStore.user?.id ?? null,
    nickname: nickname.value,
    color: '#3b82f6',
  } as any, { onConflict: 'user_id,room_id' })

  phase.value = 'playing'
  joiningRoom.value = false

  await nextTick()
  resizeCanvas()
  startGame()
}

// ── Leave game ────────────────────────────────────────────────────────────────
const leaveGame = () => {
  stopGame()
  phase.value = 'lobby'
  currentRoom.value = null
  soloMode.value = false
  fetchRooms()
}

// ── Computed scoreboard ───────────────────────────────────────────────────────
const scoreboard = computed(() => {
  return [...players.values()].sort((a, b) => b.kills - a.kills)
})

// ── Respawn countdown ─────────────────────────────────────────────────────────
const respawnCountdown = computed(() => {
  const p = localPlayer.value
  if (p && !p.alive && p.respawnTimer !== undefined)
    return Math.ceil(p.respawnTimer / 1000)
  return null
})

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(() => {
  fetchRooms()
  window.addEventListener('resize', resizeCanvas)
})

onUnmounted(() => {
  if (gameRunning.value) stopGame()
  window.removeEventListener('resize', resizeCanvas)
})
</script>

<template>
  <div class="min-h-screen bg-slate-900 flex flex-col text-white">

    <!-- ══ LOBBY ══════════════════════════════════════════════════════════════ -->
    <div v-if="phase === 'lobby'" class="flex-1 flex flex-col items-center justify-center px-4 py-8 animate-fade-in-up">
      <div class="w-full max-w-lg space-y-6">

        <!-- Title -->
        <div class="text-center">
          <div class="w-16 h-16 bg-primary-600 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-[0_6px_0_0_#1d4ed8]">
            <CrosshairIcon class="w-8 h-8 text-white" />
          </div>
          <h1 class="text-4xl font-black tracking-tight">ARENA</h1>
          <p class="text-slate-400 font-semibold mt-1">Shooter multijugador en tiempo real</p>
        </div>

        <!-- Nickname -->
        <div>
          <label class="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Tu apodo</label>
          <input
            v-model="nickname"
            type="text"
            maxlength="16"
            placeholder="Ingresa tu apodo..."
            class="w-full bg-slate-800 border-2 border-slate-700 rounded-2xl px-4 py-3 text-white font-bold outline-none focus:border-primary-500 transition-all"
          />
        </div>

        <!-- Error -->
        <div v-if="error" class="bg-danger-900/50 border border-danger-500 text-danger-300 text-sm rounded-xl px-4 py-3 font-semibold">
          {{ error }}
        </div>

        <!-- Solo mode CTA -->
        <div class="relative">
          <div class="absolute -top-2 -right-2 z-10">
            <span class="bg-warning-500 text-slate-900 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">Nuevo</span>
          </div>
          <button
            @click="playSolo"
            class="w-full flex items-center gap-4 bg-slate-800 border-2 border-warning-500/60 hover:border-warning-400 hover:bg-slate-700 text-white font-black py-5 px-5 rounded-2xl shadow-[0_4px_0_0_#78350f] active:translate-y-1 active:shadow-none transition-all group"
          >
            <div class="w-12 h-12 bg-warning-500/20 rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:bg-warning-500/30 transition-all">
              <ShieldIcon class="w-6 h-6 text-warning-400" />
            </div>
            <div class="text-left">
              <p class="text-lg font-black text-warning-300">Jugar Solo</p>
              <p class="text-xs font-semibold text-slate-400">Tú vs 3 oponentes IA · Sin espera</p>
            </div>
            <PlayIcon class="w-5 h-5 text-warning-400 ml-auto flex-shrink-0" />
          </button>
        </div>

        <!-- Divider -->
        <div class="flex items-center gap-3 text-xs text-slate-600 font-bold uppercase tracking-widest">
          <div class="flex-1 h-px bg-slate-700" />
          <span>o juega online</span>
          <div class="flex-1 h-px bg-slate-700" />
        </div>

        <!-- Multiplayer buttons -->
        <div class="grid grid-cols-2 gap-3">
          <button
            @click="createRoom"
            :disabled="joiningRoom"
            class="flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-500 text-white font-black py-4 rounded-2xl shadow-[0_4px_0_0_#1d4ed8] active:translate-y-1 active:shadow-none transition-all disabled:opacity-50"
          >
            <ZapIcon class="w-4 h-4" />
            Crear Sala
          </button>

          <button
            @click="joinByCode"
            :disabled="joiningRoom || !roomCode.trim()"
            class="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white font-black py-4 rounded-2xl shadow-[0_4px_0_0_#1e293b] active:translate-y-1 active:shadow-none transition-all disabled:opacity-50"
          >
            <UsersIcon class="w-4 h-4" />
            Unirse
          </button>
        </div>

        <!-- Code input for join -->
        <input
          v-model="roomCode"
          type="text"
          maxlength="4"
          placeholder="Código de sala (ej: AB3X)"
          class="w-full bg-slate-800 border-2 border-slate-700 rounded-2xl px-4 py-3 text-white font-black uppercase tracking-widest text-center outline-none focus:border-info-500 transition-all"
          @keydown.enter="joinByCode"
        />

        <!-- Available rooms -->
        <div>
          <div class="flex items-center justify-between mb-3">
            <p class="text-xs font-black text-slate-400 uppercase tracking-widest">Salas disponibles</p>
            <button @click="fetchRooms" class="text-xs font-bold text-primary-400 hover:text-primary-300">Actualizar</button>
          </div>

          <div v-if="loadingRooms" class="text-center py-6">
            <div class="animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent mx-auto" />
          </div>

          <div v-else-if="rooms.length === 0" class="text-center py-6 text-slate-500 font-medium">
            <Gamepad2Icon class="w-8 h-8 mx-auto mb-2 opacity-50" />
            Sin salas activas. ¡Crea la primera!
          </div>

          <div v-else class="space-y-2">
            <button
              v-for="room in rooms"
              :key="room.id"
              @click="joinRoomById(room)"
              class="w-full flex items-center justify-between bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-primary-500 p-4 rounded-2xl transition-all group"
            >
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-primary-900 rounded-xl flex items-center justify-center">
                  <CrosshairIcon class="w-5 h-5 text-primary-400" />
                </div>
                <div class="text-left">
                  <p class="font-black">Sala <span class="text-primary-400">{{ room.code }}</span></p>
                  <p class="text-xs text-slate-400 font-medium">Esperando jugadores...</p>
                </div>
              </div>
              <div class="flex items-center gap-2 text-success-400 font-bold text-sm opacity-0 group-hover:opacity-100 transition-opacity">
                <PlayIcon class="w-4 h-4" /> Unirse
              </div>
            </button>
          </div>
        </div>

        <!-- Controls hint -->
        <div class="bg-slate-800/50 rounded-2xl p-4 border border-slate-700 text-xs text-slate-400 space-y-1">
          <p class="font-black text-slate-300 mb-2">Controles</p>
          <p>🖥️ <span class="font-semibold">PC:</span> WASD mover · Ratón apuntar · Click disparar · Space disparar</p>
          <p>📱 <span class="font-semibold">Móvil:</span> Joystick izquierdo mover · Toca derecha para apuntar y disparar</p>
        </div>

      </div>
    </div>

    <!-- ══ GAME ═══════════════════════════════════════════════════════════════ -->
    <div v-else class="fixed inset-0 bg-slate-900 flex flex-col overflow-hidden">

      <!-- Top HUD bar -->
      <div class="flex-shrink-0 h-12 bg-slate-950/80 backdrop-blur border-b border-slate-800 flex items-center px-3 gap-3 z-20">
        <!-- Back -->
        <button
          @click="leaveGame"
          class="p-1.5 bg-slate-800 rounded-xl hover:bg-slate-700 active:scale-95 transition-all"
        >
          <ArrowLeftIcon class="w-4 h-4" />
        </button>

        <!-- Room code -->
        <div class="text-xs font-black text-slate-400 tracking-widest">
          SALA <span class="text-primary-400">{{ currentRoom?.code }}</span>
        </div>

        <!-- Local player stats -->
        <div class="flex items-center gap-3 ml-auto">
          <!-- HP pips -->
          <div v-if="localPlayer" class="flex items-center gap-1">
            <HeartIcon
              v-for="i in PLAYER_MAX_HP"
              :key="i"
              class="w-4 h-4 transition-all"
              :class="i <= (localPlayer.hp ?? 0) ? 'fill-danger-500 text-danger-500' : 'text-slate-700'"
            />
          </div>

          <!-- Kills -->
          <div class="flex items-center gap-1 text-warning-400 font-black text-sm">
            <TrophyIcon class="w-4 h-4" />
            {{ localPlayer?.kills ?? 0 }}
          </div>
        </div>
      </div>

      <!-- Canvas area -->
      <div ref="containerEl" class="flex-1 flex items-center justify-center relative bg-slate-950 overflow-hidden">
        <canvas
          ref="canvasEl"
          :width="canvasW"
          :height="canvasH"
          class="block touch-none select-none"
          style="image-rendering: pixelated;"
        />

        <!-- Respawn overlay -->
        <Transition enter-active-class="transition duration-300" enter-from-class="opacity-0 scale-90" enter-to-class="opacity-100 scale-100">
          <div
            v-if="respawnCountdown !== null"
            class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          >
            <div class="bg-slate-950/80 rounded-3xl px-8 py-6 text-center border border-danger-500/50 shadow-2xl">
              <p class="text-danger-400 font-black uppercase tracking-widest text-sm mb-1">Eliminado</p>
              <p class="text-6xl font-black text-white tabular-nums">{{ respawnCountdown }}</p>
              <p class="text-slate-400 font-semibold mt-1 text-sm">Reapareciendo...</p>
            </div>
          </div>
        </Transition>

        <!-- Mobile touch zones hint (first 3s) -->
        <div class="absolute bottom-4 left-0 right-0 flex justify-between px-6 pointer-events-none opacity-30 md:hidden">
          <div class="w-16 h-16 rounded-full border-2 border-primary-500 flex items-center justify-center text-xs font-black text-primary-400">
            MOVE
          </div>
          <div class="w-16 h-16 rounded-full border-2 border-danger-500 flex items-center justify-center text-xs font-black text-danger-400">
            AIM
          </div>
        </div>
      </div>

      <!-- Bottom scoreboard -->
      <div class="flex-shrink-0 bg-slate-950/80 backdrop-blur border-t border-slate-800 px-3 py-2 z-20">
        <div class="flex items-center gap-4 overflow-x-auto scrollbar-none">
          <div
            v-for="p in scoreboard.slice(0, 6)"
            :key="p.id"
            class="flex items-center gap-2 flex-shrink-0 bg-slate-800/80 rounded-xl px-3 py-1.5"
            :class="p.id === localPlayerId ? 'border border-primary-500' : 'border border-transparent'"
          >
            <div
              class="w-3 h-3 rounded-sm flex-shrink-0"
              :style="`background: ${p.color}`"
              :class="!p.alive ? 'opacity-40' : ''"
            />
            <span class="text-xs font-bold truncate max-w-[70px]" :class="p.alive ? 'text-white' : 'text-slate-500'">
              {{ p.nickname }}
            </span>
            <span class="text-[10px] font-black text-warning-400 flex-shrink-0">{{ p.kills }}K</span>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
canvas { cursor: crosshair; }
.scrollbar-none { scrollbar-width: none; -ms-overflow-style: none; }
.scrollbar-none::-webkit-scrollbar { display: none; }
</style>
