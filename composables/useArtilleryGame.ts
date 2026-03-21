import { ref, reactive, computed, type Ref } from 'vue'
import { useArtillerySync, type ArtSyncPlayerState, type ArtSyncFireEvent, type ArtSyncTurnEndEvent } from './useArtillerySync'

// ── Types & Constants ────────────────────────────────────────────────────────
export const ARENA_W = 1000
export const ARENA_H = 600

export type MobileType = 'ARMOR' | 'MAGE'

export type ArtPlayer = {
  id: string
  nickname: string
  color: string
  x: number
  y: number
  hp: number
  maxHp: number
  alive: boolean
  mobileType: MobileType
  isLocal: boolean
  aimAngle: number      // degrees: 0 = right, 180 = left
  power: number         // 0 to 100
  facingRight: boolean
  moveEnergy: number
}

export type Projectile = {
  id: string
  ownerId: string
  x: number
  y: number
  vx: number
  vy: number
  type: 'STANDARD' | 'MAGIC' // specific to mobile
  radius: number // explosion radius
  damage: number
  active: boolean
  trail: {x: number, y: number}[]
}

export interface Particle {
    x: number; y: number; vx: number; vy: number;
    life: number; color: string;
    type?: 'PIXEL' | 'FLASH';
    size?: number;
  }

export type GameState = 'WAITING' | 'TURN_START' | 'PLAYING' | 'FIRING' | 'PROJECTILE_FLIGHT' | 'TURN_END' | 'GAME_OVER'

// ── Input State ────────────────────────────────────────────────────────────
export type ArtInputState = {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
  space: boolean // Hold for power
}

// ── Helper ─────────────────────────────────────────────────────────────────
function mulberry32(a: number) {
  return function() {
    let t = a += 0x6D2B79F5
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
function hashString(str: string) {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = Math.imul(31, hash) + str.charCodeAt(i) | 0
  return hash
}

// ── Composables ────────────────────────────────────────────────────────────
export function useArtilleryGame(
  canvas: Ref<HTMLCanvasElement | null>,
  roomId: Ref<string | null>,
  localPlayerId: Ref<string>,
  localNickname: string,
  colorIndex: number,
  soloMode: Ref<boolean>
) {
  // Bot Strategy State
  let botTargetAngle = 0
  let botTargetPower = 0
  let botStartedCharging = false
  let botDelay = 0

  const calculateBotShot = (bot: ArtPlayer, target: ArtPlayer) => {
    const dx = target.x - bot.x
    const dy = target.y - bot.y // y is inverted in canvas
    const g = GRAVITY
    const w = windX.value
    
    // Simple heuristic for Gunbound style:
    // We want to find a power and angle. 
    // Let's fix angle based on distance or use a high-arc (70deg)
    const preferredAngle = dx > 0 ? 45 : 135
    const angleRad = preferredAngle * Math.PI / 180
    
    // Basic projectile motion with wind (simplified)
    // d = (v^2 * sin(2theta)) / g  => v = sqrt( (d * g) / sin(2theta) )
    // This doesn't account for dy or wind perfectly but is a good start for a bot
    const dist = Math.abs(dx)
    const sin2theta = Math.abs(Math.sin(2 * angleRad))
    
    // Compensate for wind: if wind is against us, need more power
    const windEffect = w * (dx > 0 ? -1 : 1) * 0.5
    let power = Math.sqrt((dist * g) / (sin2theta || 0.1)) / 10 // scale to 0-100
    power += windEffect * 0.2
    
    // Account for vertical diff
    if (dy < -50) power += 10 // target is higher
    if (dy > 50) power -= 5   // target is lower

    // Add some random error (±5 deg, ±10 power)
    const errorAngle = (Math.random() - 0.5) * 10
    const errorPower = (Math.random() - 0.5) * 15

    return {
      angle: preferredAngle + errorAngle,
      power: Math.min(100, Math.max(20, power + errorPower))
    }
  }
  // ── Sync ─────────────────────────────────────────────────────────────────
  const sync = useArtillerySync(roomId.value || 'solo', localPlayerId.value)
  let lastSyncTime = 0

  const handleRemoteJoin = (id: string, nickname: string) => {
    if (!players.has(id)) {
      players.set(id, {
        id, nickname, color: '#f59e0b',
        x: 100 + Math.random() * 800, y: 100, hp: 1000, maxHp: 1000,
        alive: true, mobileType: 'ARMOR', isLocal: false,
        aimAngle: 45, power: 0, facingRight: true, moveEnergy: 100
      })
      dropPlayerToGround(players.get(id)!)
      if (!turnQueue.value.includes(id)) turnQueue.value.push(id)
    }
    // Reply back
    sync.broadcastJoin(localNickname)
    sync.broadcastState(getPlayerSyncState(localPlayer.value!))
  }

  const handleRemoteState = (s: ArtSyncPlayerState) => {
    const p = players.get(s.id)
    if (p && !p.isLocal) {
      p.x = s.x; p.y = s.y; p.hp = s.hp; p.alive = s.alive;
      p.aimAngle = s.aimAngle; p.power = s.power; p.facingRight = s.facingRight
    }
  }

  const handleRemoteFire = (evt: ArtSyncFireEvent) => {
    const p = players.get(evt.playerId)
    if (p) {
      p.aimAngle = evt.angle
      p.power = evt.power
      windX.value = evt.windX
      fireProjectile(p)
    }
  }

  const handleRemoteTurnEnd = (evt: ArtSyncTurnEndEvent) => {
    // Only accept if we are not the active player (active player sends this)
    if (currentTurnPlayerId.value !== localPlayerId.value) {
      windX.value = evt.windX
      const idx = turnQueue.value.indexOf(evt.nextTurnId)
      if (idx > -1) {
         // Cycle queue to make nextTurnId the first
         const removed = turnQueue.value.splice(0, idx)
         turnQueue.value.push(...removed)
      }
      nextTurn()
    }
  }

  const getPlayerSyncState = (p: ArtPlayer): ArtSyncPlayerState => ({
    id: p.id, nickname: p.nickname, color: p.color, x: p.x, y: p.y,
    hp: p.hp, alive: p.alive, mobileType: p.mobileType,
    aimAngle: p.aimAngle, power: p.power, facingRight: p.facingRight
  })

  // State
  const gameState = ref<GameState>('WAITING')
  const players = reactive<Map<string, ArtPlayer>>(new Map())
  const activeProjectiles = reactive<Projectile[]>([])
  const particles = reactive<Particle[]>([])
  const windX = ref(0) // -100 to 100
  
  // Turn System
  const turnQueue = ref<string[]>([])
  const currentTurnPlayerId = ref<string | null>(null)
  const turnTimeLeft = ref(20) // 20s per turn

  const localPlayer = computed(() => players.get(localPlayerId.value) || null)

  const input: ArtInputState = reactive({ left: false, right: false, up: false, down: false, space: false })
  
  const gameRunning = ref(false)
  let animFrameId: number
  let lastTime = 0
  
  let boundKeyDown: ((e: KeyboardEvent) => void) | null = null
  let boundKeyUp: ((e: KeyboardEvent) => void) | null = null
  
  // ── Terrain System ───────────────────────────────────────────────────────
  const terrainMask = new Uint8Array(ARENA_W * ARENA_H)
  let terrainCanvas: HTMLCanvasElement
  let tCtx: CanvasRenderingContext2D

  const T_GRASS = '#4ade80' // Grass

  const initTerrain = () => {
    if (!terrainCanvas) {
      terrainCanvas = document.createElement('canvas')
      terrainCanvas.width = ARENA_W
      terrainCanvas.height = ARENA_H
      tCtx = terrainCanvas.getContext('2d', { willReadFrequently: true })!
    }
    tCtx.clearRect(0, 0, ARENA_W, ARENA_H)

    // Generate deterministic terrain
    const rand = mulberry32(hashString(roomId.value || 'solo'))
    
    // Smooth random heights
    const heights = new Float32Array(ARENA_W)
    let h = 300 + rand() * 100
    for (let x=0; x<ARENA_W; x++) {
      h += (rand() - 0.5) * 4
      if (h < 200) h += 2
      if (h > 500) h -= 2
      heights[x] = h
    }

    // Apply multiple passes of smoothing
    for (let pass=0; pass<10; pass++) {
      for (let x=1; x<ARENA_W-1; x++) heights[x] = (heights[x-1] + heights[x] + heights[x+1]) / 3
    }

    for (let x = 0; x < ARENA_W; x++) {
      const surfaceY = Math.floor(heights[x])
      for (let y = 0; y < ARENA_H; y++) {
        if (y >= surfaceY) {
          terrainMask[y * ARENA_W + x] = 1
        } else {
          terrainMask[y * ARENA_W + x] = 0
        }
      }
      
      // Draw vertical column for visual
      tCtx.fillStyle = T_GRASS
      tCtx.fillRect(x, surfaceY, 1, 6)
      
      // Dirt with dithering/noise
      for (let y = surfaceY + 6; y < ARENA_H; y++) {
        const noise = (rand() - 0.5) * 20
        const r = 133 + noise, g = 77 + noise, b = 14 + noise
        tCtx.fillStyle = `rgb(${r},${g},${b})`
        tCtx.fillRect(x, y, 1, 1)
        
        // Occasional darker "rocks"
        if (rand() < 0.005) {
          tCtx.fillStyle = '#451a03'
          tCtx.fillRect(x, y, 2, 2)
        }
      }

      // Add small grass tufts on surface
      if (x % 15 === 0 && rand() > 0.4) {
        tCtx.fillStyle = '#22c55e'
        const gh = 3 + rand() * 5
        tCtx.fillRect(x - 1, surfaceY - gh, 3, gh)
      }
    }
  }

  const checkTerrainCollision = (x: number, y: number): boolean => {
    const px = Math.floor(x)
    const py = Math.floor(y)
    if (px < 0 || px >= ARENA_W || py >= ARENA_H) return false // Out of bounds horizontally or below map? No wait, below map is death, not terrain piece.
    if (py < 0) return false // High in the sky
    return terrainMask[py * ARENA_W + px] === 1
  }

  const destroyTerrain = (ex: number, ey: number, radius: number) => {
    for (let y = ey - radius; y <= ey + radius; y++) {
      for (let x = ex - radius; x <= ex + radius; x++) {
        const px = Math.floor(x), py = Math.floor(y)
        if (px >= 0 && px < ARENA_W && py >= 0 && py < ARENA_H) {
          if ((px - ex)**2 + (py - ey)**2 <= radius*radius) {
            terrainMask[py * ARENA_W + px] = 0
          }
        }
      }
    }
    
    if (tCtx) {
      tCtx.globalCompositeOperation = 'destination-out'
      tCtx.beginPath()
      tCtx.arc(ex, ey, radius, 0, Math.PI * 2)
      tCtx.fill()
      tCtx.globalCompositeOperation = 'source-over'
    }
  }

  // ── Physics & Logic ──────────────────────────────────────────────────────
  let powerCharging = false
  let powerChargeDir = 1 // 1 for up, -1 for down

  const GRAVITY = 400

  const dropPlayerToGround = (p: ArtPlayer) => {
    // Basic gravity drop until hits solid
    while (!checkTerrainCollision(p.x, p.y + 10) && p.y < ARENA_H + 50) {
      p.y += 1
    }
    // Snap up if inside terrain
    while (checkTerrainCollision(p.x, p.y + 5) && p.y > 0) {
      p.y -= 1
    }
  }

  const initializePlayers = () => {
    players.clear()
    const spX = 100 + Math.random() * 800
    players.set(localPlayerId.value, {
      id: localPlayerId.value,
      nickname: localNickname,
      color: '#ef4444',
      x: spX, y: 100, // will fall to ground
      hp: 1000, maxHp: 1000,
      alive: true, mobileType: 'ARMOR',
      isLocal: true,
      aimAngle: 45, power: 0,
      facingRight: true, moveEnergy: 100
    })

    if (soloMode.value) {
      players.set('bot_1', {
        id: 'bot_1', nickname: 'Bot', color: '#10b981',
        x: Math.random() * 800 + 100, y: 100,
        hp: 1000, maxHp: 1000, alive: true, mobileType: 'MAGE',
        isLocal: false, aimAngle: 135, power: 0, facingRight: false, moveEnergy: 100
      })
    }

    players.forEach(p => dropPlayerToGround(p))
    turnQueue.value = Array.from(players.keys())
  }

  const nextTurn = () => {
    if (turnQueue.value.length === 0) return
    const id = turnQueue.value.shift()!
    turnQueue.value.push(id)
    currentTurnPlayerId.value = id
    
    // Reset player states
    const p = players.get(currentTurnPlayerId.value!)
    if (p) p.moveEnergy = 100
    
    powerCharging = false
    if (p) p.power = 0

    // Only set random wind if it's OUR turn, and we broadcast it, OR if solo mode
    if (currentTurnPlayerId.value === localPlayerId.value || soloMode.value) {
      windX.value = (Math.random() - 0.5) * 150
    }
    
    // Reset Bot State
    botTargetAngle = 0
    botTargetPower = 0
    botDelay = 1.0 // wait 1 sec before thinking
    botStartedCharging = false

    gameState.value = 'TURN_START'
    setTimeout(() => {
      gameState.value = 'PLAYING'
    }, 1500)
    turnTimeLeft.value = 20
  }

  const doTurnEnd = () => {
    if (currentTurnPlayerId.value === localPlayerId.value && !soloMode.value) {
      const nextId = turnQueue.value[0]
      const nextWind = (Math.random() * 200) - 100
      sync.broadcastTurnEnd({ nextTurnId: nextId, windX: nextWind })
      windX.value = nextWind // Local set
    }
    setTimeout(nextTurn, 1000)
    gameState.value = 'TURN_END'
  }

  const fireProjectile = (p: ArtPlayer) => {
    if (gameState.value !== 'PLAYING') return
    gameState.value = 'FIRING'
    
    // Broadcast if ours
    if (p.id === localPlayerId.value && !soloMode.value) {
      sync.broadcastFire({ playerId: p.id, angle: p.aimAngle, power: p.power, windX: windX.value })
    }

    const rad = p.aimAngle * Math.PI / 180
    // Gunbound style: power (0-100) translates to initial velocity
    // Assuming max velocity 800 px/s
    const V_MAX = 800
    const vInit = (p.power / 100) * V_MAX

    activeProjectiles.push({
      id: Math.random().toString(36),
      ownerId: p.id,
      x: p.x, y: p.y - 15, // offset from center
      vx: Math.cos(rad) * vInit,
      vy: -Math.sin(rad) * vInit,
      type: p.mobileType === 'ARMOR' ? 'STANDARD' : 'MAGIC',
      radius: p.mobileType === 'ARMOR' ? 60 : 40,
      damage: p.mobileType === 'ARMOR' ? 200 : 250,
      active: true,
      trail: []
    })

    gameState.value = 'PROJECTILE_FLIGHT'
  }

  // ── Engine Loop ──────────────────────────────────────────────────────────
  const loop = (timestamp: number) => {
    if (!gameRunning.value) return
    if (!lastTime) lastTime = timestamp
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05)
    lastTime = timestamp

    const p = localPlayer.value

    if (gameState.value === 'PLAYING' && currentTurnPlayerId.value === localPlayerId.value && p) {
      // Turn Timer
      turnTimeLeft.value -= dt
      if (turnTimeLeft.value <= 0) {
         nextTurn() // Timeout
      } else {
        // Input logic (Mobile aim/move)
        if (input.left && p.moveEnergy > 0) {
          p.x -= 50 * dt
          p.moveEnergy -= 20 * dt
          p.facingRight = false
          dropPlayerToGround(p)
        }
        if (input.right && p.moveEnergy > 0) {
          p.x += 50 * dt
          p.moveEnergy -= 20 * dt
          p.facingRight = true
          dropPlayerToGround(p)
        }
        if (input.up) p.aimAngle = Math.min(180, p.aimAngle + 60 * dt)
        if (input.down) p.aimAngle = Math.max(0, p.aimAngle - 60 * dt)
        
        // Power charge
        if (input.space) {
          powerCharging = true
          p.power += powerChargeDir * 100 * dt
          if (p.power >= 100) { p.power = 100; powerChargeDir = -1 }
          if (p.power <= 0) { p.power = 0; powerChargeDir = 1 }
        } else if (powerCharging) {
          // Release space = FIRE
          fireProjectile(p)
          powerCharging = false
        }
        
        // Sync State
        if (!soloMode.value && timestamp - lastSyncTime > 100) {
           sync.broadcastState(getPlayerSyncState(p))
           lastSyncTime = timestamp
        }
      }
    } else if (soloMode.value && gameState.value === 'PLAYING' && currentTurnPlayerId.value === 'bot_1') {
       // Strategic Bot Logic
       const bot = players.get('bot_1')
       const target = localPlayer.value
       if (bot && target) {
         turnTimeLeft.value -= dt
         if (botDelay > 0) {
           botDelay -= dt
         } else {
           // 1. Calculate target shot once
           if (botTargetAngle === 0) {
             const shot = calculateBotShot(bot, target)
             botTargetAngle = shot.angle
             botTargetPower = shot.power
             botStartedCharging = false
           }

           // 2. Animate Angle Adjustment
           const angleDiff = botTargetAngle - bot.aimAngle
           if (Math.abs(angleDiff) > 2) {
             bot.aimAngle += Math.sign(angleDiff) * 60 * dt
           } else {
             // 3. Charge Power
             botStartedCharging = true
             powerCharging = true // Set global charging for UI pulse
             bot.power += 80 * dt
             if (bot.power >= botTargetPower) {
               fireProjectile(bot)
               // Reset for next turn
               botTargetAngle = 0
               botTargetPower = 0
               botDelay = 0
               botStartedCharging = false
               powerCharging = false
             }
           }
         }
       }
    }

    // Process Projectiles
    if (gameState.value === 'PROJECTILE_FLIGHT') {
       let allDone = true
       for (let i = activeProjectiles.length - 1; i >= 0; i--) {
         const proj = activeProjectiles[i]
         if (!proj.active) continue
         allDone = false

         // Physics step
         proj.vy += GRAVITY * dt
         proj.vx += windX.value * dt

         const steps = 3 // Substepping for fast projectiles
         for (let s=0; s<steps; s++) {
           proj.x += (proj.vx * dt) / steps
           proj.y += (proj.vy * dt) / steps
           proj.trail.push({x: proj.x, y: proj.y})
           if (proj.trail.length > 20) proj.trail.shift()
         
           if (checkTerrainCollision(proj.x, proj.y) || proj.y > ARENA_H + 100) {
             // Detonate
             destroyTerrain(proj.x, proj.y, proj.radius)
             
             // Check Player damage
             for(const [, vp] of players) {
               const dist = Math.sqrt((vp.x - proj.x)**2 + (vp.y - proj.y)**2)
               if (dist < proj.radius + 15) {
                 vp.hp -= proj.damage * (1 - dist/(proj.radius+15))
                 if (vp.hp <= 0) vp.alive = false
               }
             }

              // Spawn high-fidelity explosion
              // Circle Flash
              particles.push({
                x: proj.x, y: proj.y, vx: 0, vy: 0, life: 0.3,
                color: proj.type === 'MAGIC' ? '#60a5fa' : '#fef08a',
                type: 'FLASH', size: proj.radius * 1.5
              })

              // Fire/Smoke Particles
              for(let k=0; k<25; k++) {
                 const angle = Math.random() * Math.PI * 2
                 const speed = Math.random() * 400
                 particles.push({
                    x: proj.x, y: proj.y,
                    vx: Math.cos(angle) * speed, 
                    vy: Math.sin(angle) * speed - 100,
                    life: 0.5 + Math.random() * 0.5, 
                    color: Math.random() > 0.5 ? '#f97316' : '#94a3b8',
                    type: 'PIXEL', size: 4 + Math.random() * 4
                 })
              }

             proj.active = false
             break
           }
         }
       }
       if (allDone) {
         activeProjectiles.splice(0, activeProjectiles.length)
         // Apply gravity to all players
         players.forEach(vp => dropPlayerToGround(vp))
         
         // Broadcast state to sync HP changes and crater drops
         if (currentTurnPlayerId.value === localPlayerId.value && !soloMode.value) {
            sync.broadcastState(getPlayerSyncState(localPlayer.value!))
         }
         
         doTurnEnd()
       }
    }

    // Process particles
    for (let i=particles.length-1; i>=0; i--) {
      const p = particles[i]
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += GRAVITY * dt
      if (p.life <= 0) particles.splice(i, 1)
    }

    render()
    animFrameId = requestAnimationFrame(loop)
  }

  // ── Render ───────────────────────────────────────────────────────────────
  const render = () => {
    if (!canvas.value) return
    const ctx = canvas.value.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!ctx) return

    // Background Sky (Twilight/Night style)
    const bgGradient = ctx.createLinearGradient(0, 0, 0, ARENA_H)
    bgGradient.addColorStop(0, '#0f172a') // slate-900
    bgGradient.addColorStop(1, '#1e293b') // slate-800
    ctx.fillStyle = bgGradient
    ctx.fillRect(0, 0, ARENA_W, ARENA_H)
    
    // Moon
    ctx.fillStyle = '#f8fafc'
    ctx.beginPath()
    ctx.arc(ARENA_W * 0.8, 100, 40, 0, Math.PI*2)
    ctx.fill()
    ctx.fillStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.arc(ARENA_W * 0.78, 90, 10, 0, Math.PI*2)
    ctx.fill()

    // Parallax Mountains (Distant)
    ctx.fillStyle = '#1e293b'
    ctx.beginPath()
    ctx.moveTo(0, 400); ctx.lineTo(150, 300); ctx.lineTo(300, 400); ctx.closePath(); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(250, 400); ctx.lineTo(450, 250); ctx.lineTo(650, 400); ctx.closePath(); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(550, 400); ctx.lineTo(750, 320); ctx.lineTo(950, 400); ctx.closePath(); ctx.fill()

    // Stars
    ctx.fillStyle = '#ffffff'
    const rand = mulberry32(1234)
    for(let i=0; i<60; i++) {
        const sx = rand() * ARENA_W
        const sy = rand() * 350
        const sa = rand() * 0.6 + 0.1
        ctx.globalAlpha = sa
        ctx.fillRect(sx, sy, 2, 2)
    }
    ctx.globalAlpha = 1.0

    // Terrain
    if (terrainCanvas) {
      ctx.drawImage(terrainCanvas, 0, 0)
    }

    // Particles
    for (const p of particles) {
      if (p.type === 'FLASH') {
        const opacity = p.life / 0.3
        ctx.fillStyle = p.color
        ctx.globalAlpha = opacity * 0.6
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size! * (1 - p.life/0.3), 0, Math.PI*2)
        ctx.fill()
      } else {
        ctx.fillStyle = p.color
        ctx.globalAlpha = Math.min(1, p.life * 2)
        ctx.fillRect(p.x - p.size!/2, p.y - p.size!/2, p.size!, p.size!)
      }
    }
    ctx.globalAlpha = 1.0

    // Players
    for (const [, p] of players) {
      if (!p.alive) continue
      
      const isCurrent = currentTurnPlayerId.value === p.id && gameState.value === 'PLAYING'

      // HP Bar - Styled Retro
      ctx.fillStyle = '#000'
      ctx.fillRect(p.x - 22, p.y - 42, 44, 10)
      ctx.fillStyle = '#444'
      ctx.fillRect(p.x - 20, p.y - 40, 40, 6)
      ctx.fillStyle = p.hp < 300 ? '#ef4444' : '#22c55e'
      ctx.fillRect(p.x - 20, p.y - 40, Math.max(0, 40 * (p.hp / p.maxHp)), 6)

      // Active Pulse Effect
      const isCharging = (isCurrent && !soloMode.value && powerCharging) || (isCurrent && soloMode.value && (powerCharging || botStartedCharging))
      
      if (isCurrent && isCharging) {
        const pulse = Math.abs(Math.sin(Date.now()/100))
        ctx.strokeStyle = `rgba(255, 255, 0, ${0.3 + pulse * 0.5})`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(p.x, p.y - 15, 30 + pulse * 10, 0, Math.PI*2)
        ctx.stroke()
      }

      // Mobile Vehicles Pixel Art
      ctx.save()
      ctx.translate(p.x, p.y)
      if (!p.facingRight) ctx.scale(-1, 1)

      if (p.mobileType === 'ARMOR') {
        // Treads
        ctx.fillStyle = '#1e293b'
        ctx.fillRect(-14, -6, 28, 8)
        ctx.fillStyle = '#334155'
        for(let i=-12; i<12; i+=6) ctx.fillRect(i, -5, 4, 6)
        
        // Chassis
        ctx.fillStyle = p.color
        ctx.fillRect(-12, -14, 24, 10)
        ctx.fillStyle = 'rgba(255,255,255,0.3)' // Highlight
        ctx.fillRect(-10, -12, 18, 3)
        
        // Turret Mounting
        ctx.fillStyle = '#1e293b'
        ctx.fillRect(-4, -18, 12, 6)

        // Gun Barrel
        const rad = (p.facingRight ? p.aimAngle : 180 - p.aimAngle) * Math.PI / 180
        ctx.save()
        ctx.translate(2, -15)
        ctx.rotate(-rad)
        ctx.fillStyle = '#475569'
        ctx.fillRect(0, -3, 25, 6)
        ctx.fillStyle = p.color
        ctx.fillRect(20, -4, 6, 8) // Muzzle
        ctx.restore()
      } else {
        // MAGE Mobile
        // Levitation Glow
        const floatY = Math.sin(Date.now()/200) * 3
        ctx.translate(0, floatY)
        
        const grad = ctx.createRadialGradient(0, -15, 5, 0, -15, 25)
        grad.addColorStop(0, 'rgba(147, 197, 253, 0.8)')
        grad.addColorStop(1, 'rgba(59, 130, 246, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(0, -15, 25, 0, Math.PI*2)
        ctx.fill()

        // Core Orb
        ctx.fillStyle = '#bfdbfe'
        ctx.beginPath()
        ctx.arc(0, -15, 10, 0, Math.PI*2)
        ctx.fill()
        
        // Casing / Wings
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.moveTo(-15, -10); ctx.lineTo(-20, -25); ctx.lineTo(-10, -20); ctx.closePath()
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(15, -10); ctx.lineTo(20, -25); ctx.lineTo(10, -20); ctx.closePath()
        ctx.fill()
        
        // Staff/Emitter
        const rad = (p.facingRight ? p.aimAngle : 180 - p.aimAngle) * Math.PI / 180
        ctx.save()
        ctx.translate(0, -15)
        ctx.rotate(-rad)
        ctx.strokeStyle = '#f8fafc'
        ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(25, 0); ctx.stroke()
        ctx.fillStyle = '#60a5fa'
        ctx.fillRect(22, -4, 8, 8)
        ctx.restore()
      }
      ctx.restore()
      
      // Name
      ctx.fillStyle = 'white'
      ctx.font = 'bold 10px "Press Start 2P", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(p.nickname, p.x, p.y - 50)
      
      // Active Indicator Arrow
      if (isCurrent) {
         ctx.fillStyle = '#fbbf24'
         ctx.beginPath()
         const bounce = Math.sin(Date.now() / 150) * 8
         ctx.moveTo(p.x, p.y - 70 + bounce)
         ctx.lineTo(p.x - 8, p.y - 85 + bounce)
         ctx.lineTo(p.x + 8, p.y - 85 + bounce)
         ctx.fill()
      }
    }

    // Projectiles
    for (const proj of activeProjectiles) {
      if (!proj.active) continue
      // Trail
      if (proj.trail.length > 0) {
        ctx.beginPath()
        ctx.moveTo(proj.trail[0].x, proj.trail[0].y)
        for(let i=1; i<proj.trail.length; i++) ctx.lineTo(proj.trail[i].x, proj.trail[i].y)
        ctx.strokeStyle = proj.type === 'MAGIC' ? 'rgba(96, 165, 250, 0.5)' : 'rgba(255, 255, 255, 0.5)'
        ctx.lineWidth = 4
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.arc(proj.x, proj.y, 6, 0, Math.PI*2)
      ctx.fillStyle = proj.type === 'MAGIC' ? '#3b82f6' : '#1e293b'
      ctx.fill()
    }
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────
  const startGame = () => {
    initTerrain()
    initializePlayers()
    gameRunning.value = true
    
    if (!soloMode.value) {
       sync.initSync(localNickname)
       sync.onRemoteJoin.value = handleRemoteJoin
       sync.onRemoteState.value = handleRemoteState
       sync.onRemoteFire.value = handleRemoteFire
       sync.onRemoteTurnEnd.value = handleRemoteTurnEnd
       // In multiplayer, the creator (localPlayer) might just wait. Who goes first?
       // We can naturally just let the first joined person be nextTurn()
    }
    
    // We force nextTurn initially
    nextTurn()

    lastTime = performance.now()
    animFrameId = requestAnimationFrame(loop)
    
    // Setup inputs
    const handleKey = (e: KeyboardEvent, isDown: boolean) => {
      // Don't capture inputs if not matching state, but input state object is robust
      if (e.code === 'ArrowLeft' || e.code === 'Keya' || e.code === 'KeyA') input.left = isDown
      if (e.code === 'ArrowRight' || e.code === 'Keyd' || e.code === 'KeyD') input.right = isDown
      if (e.code === 'ArrowUp' || e.code === 'Keyw' || e.code === 'KeyW') input.up = isDown
      if (e.code === 'ArrowDown' || e.code === 'Keys' || e.code === 'KeyS') input.down = isDown
      if (e.code === 'Space') {
         if (isDown && !input.space) input.space = true
         if (!isDown && input.space) input.space = false
      }
    }
    boundKeyDown = (e: KeyboardEvent) => handleKey(e, true)
    boundKeyUp = (e: KeyboardEvent) => handleKey(e, false)
    window.addEventListener('keydown', boundKeyDown)
    window.addEventListener('keyup', boundKeyUp)
  }

  const stopGame = () => {
    gameRunning.value = false
    cancelAnimationFrame(animFrameId)
    if (boundKeyDown) window.removeEventListener('keydown', boundKeyDown)
    if (boundKeyUp) window.removeEventListener('keyup', boundKeyUp)
  }

  return {
    startGame, stopGame, localPlayer, players, input,
    gameState, turnTimeLeft, windX, currentTurnPlayerId
  }
}
