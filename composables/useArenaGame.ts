// composables/useArenaGame.ts
// Self-contained game engine: physics, rendering, bot AI, house layout.
// Supabase is used only for sync — no physics data goes to DB.

import { useArenaSync, type RemotePlayerState, type BulletSpawnEvent } from './useArenaSync'

// ── Constants ──────────────────────────────────────────────────────────────
export const ARENA_W = 800
export const ARENA_H = 560
const PLAYER_SIZE = 28
const BULLET_SIZE = 7
const PLAYER_SPEED = 200
const BULLET_SPEED = 420
const BOT_SPEED = 140
const MAX_BULLET_BOUNCES = 6
export const PLAYER_MAX_HP = 3
const RESPAWN_DELAY = 3000
const BROADCAST_HZ = 20
const FIRE_COOLDOWN = 400
const BOT_FIRE_COOLDOWN = 900

const COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'
]

// ── House wall map ─────────────────────────────────────────────────────────
// Each wall: [x, y, width, height] in arena units
export type Wall = { x: number; y: number; w: number; h: number }

export const HOUSE_WALLS: Wall[] = [
  // ── Top-left room ──
  { x: 0,   y: 0,   w: 280, h: 16 },   // top outer (left)
  { x: 0,   y: 0,   w: 16,  h: 220 },  // left outer (top)
  { x: 0,   y: 204, w: 120, h: 16 },   // bottom of top-left room (left part)
  { x: 200, y: 204, w: 80,  h: 16 },   // bottom of top-left room (right part, gap=80)
  { x: 264, y: 0,   w: 16,  h: 130 },  // right wall of top-left room (with door gap)
  { x: 264, y: 200, w: 16,  h: 20 },   // bottom continued

  // ── Top-right room ──
  { x: 520,  y: 0,   w: 280, h: 16 },  // top outer (right)
  { x: 784,  y: 0,   w: 16,  h: 220 }, // right outer (top)
  { x: 534,  y: 0,   w: 16,  h: 130 }, // left wall of top-right room
  { x: 534,  y: 200, w: 16,  h: 20 },  // continued
  { x: 680,  y: 204, w: 120, h: 16 },  // bottom (right part)
  { x: 534,  y: 204, w: 80,  h: 16 },  // bottom (left part, gap=80)

  // ── Corridor top center ──
  { x: 280,  y: 0,   w: 240, h: 16 },  // bridge between rooms
  { x: 280,  y: 16,  w: 16,  h: 60 },  // left pillar
  { x: 504,  y: 16,  w: 16,  h: 60 },  // right pillar

  // ── Center divider (horizontal) ──
  { x: 60,   y: 280, w: 200, h: 16 },  // left center wall
  { x: 540,  y: 280, w: 200, h: 16 },  // right center wall (gap in middle for passage)

  // ── Bottom rooms ──
  { x: 0,    y: 204, w: 16,  h: 356 }, // left outer (bottom)
  { x: 784,  y: 204, w: 16,  h: 356 }, // right outer (bottom)
  { x: 0,    y: 544, w: 800, h: 16 },  // bottom outer

  // ── Bottom-left alcove ──
  { x: 16,   y: 400, w: 140, h: 16 },
  { x: 140,  y: 400, w: 16,  h: 144 },

  // ── Bottom-right alcove ──
  { x: 644,  y: 400, w: 140, h: 16 },
  { x: 644,  y: 400, w: 16,  h: 144 },

  // ── Center bottom obstacle ──
  { x: 340,  y: 380, w: 120, h: 16 },
  { x: 340,  y: 380, w: 16,  h: 80 },
  { x: 444,  y: 380, w: 16,  h: 80 },
]

// ── Types ──────────────────────────────────────────────────────────────────
export type GamePlayer = {
  id: string
  nickname: string
  color: string
  x: number
  y: number
  angle: number
  hp: number
  alive: boolean
  kills: number
  deaths: number
  isLocal: boolean
  isBot?: boolean
  targetX?: number
  targetY?: number
  targetAngle?: number
  respawnTimer?: number
  hitFlash?: number
  // bot state
  botMoveTimer?: number
  botMoveAngle?: number
  botLastFire?: number
}

type Bullet = {
  id: string
  ownerId: string
  x: number
  y: number
  dx: number
  dy: number
  bounces: number
  age: number
}

type InputState = {
  up: boolean; down: boolean; left: boolean; right: boolean
  joyX: number; joyY: number
  aimAngle: number
  shoot: boolean
}

// ── AABB collision helper ─────────────────────────────────────────────────
function rectOverlap(ax: number, ay: number, aw: number, ah: number,
                     bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

function playerHitsWall(px: number, py: number): boolean {
  const half = PLAYER_SIZE / 2
  return HOUSE_WALLS.some(w => rectOverlap(px - half, py - half, PLAYER_SIZE, PLAYER_SIZE, w.x, w.y, w.w, w.h))
}

function bulletHitsWall(bx: number, by: number): boolean {
  const half = BULLET_SIZE / 2
  return HOUSE_WALLS.some(w => rectOverlap(bx - half, by - half, BULLET_SIZE, BULLET_SIZE, w.x, w.y, w.w, w.h))
}

// Random spawn inside a valid spot
function randomSpawn(): { x: number; y: number } {
  let x = 0, y = 0, attempts = 0
  do {
    x = 60 + Math.random() * (ARENA_W - 120)
    y = 60 + Math.random() * (ARENA_H - 120)
    attempts++
  } while (playerHitsWall(x, y) && attempts < 100)
  return { x, y }
}

function hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const dist = Math.hypot(x2 - x1, y2 - y1)
  const steps = Math.ceil(dist / 10)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const px = x1 + (x2 - x1) * t
    const py = y1 + (y2 - y1) * t
    if (bulletHitsWall(px, py)) return false
  }
  return true
}

export function useArenaGame(
  canvas: Ref<HTMLCanvasElement | null>,
  roomId: Ref<string | null>,
  localPlayerId: Ref<string>,
  localNickname: string,
  colorIndex: number,
  soloMode: Ref<boolean>
) {
  const players = reactive<Map<string, GamePlayer>>(new Map())
  const bullets = reactive<Map<string, Bullet>>(new Map())
  const gameRunning = ref(false)

  const input: InputState = reactive({
    up: false, down: false, left: false, right: false,
    joyX: 0, joyY: 0, aimAngle: 0, shoot: false
  })

  let lastTime = 0
  let animFrame = 0
  let broadcastInterval: ReturnType<typeof setInterval> | null = null
  let lastFire = 0

  const sync = useArenaSync(roomId)
  const localPlayer = computed(() => players.get(localPlayerId.value))

  // ── Init local player ─────────────────────────────────────────────────────
  const initLocalPlayer = () => {
    const pos = randomSpawn()
    players.set(localPlayerId.value, {
      id: localPlayerId.value, nickname: localNickname,
      color: COLORS[colorIndex % COLORS.length],
      x: pos.x, y: pos.y, angle: 0,
      hp: PLAYER_MAX_HP, alive: true,
      kills: 0, deaths: 0, isLocal: true
    })
  }

  // ── Spawn AI bots ─────────────────────────────────────────────────────────
  const BOT_NAMES = ['⚡ Volt', '💀 Sombra', '🔥 Fénix']
  const BOT_COLORS = ['#ef4444', '#8b5cf6', '#f59e0b']

  const spawnBots = () => {
    BOT_NAMES.forEach((name, i) => {
      const pos = randomSpawn()
      const botId = `bot_${i}`
      players.set(botId, {
        id: botId, nickname: name,
        color: BOT_COLORS[i],
        x: pos.x, y: pos.y, angle: 0,
        hp: PLAYER_MAX_HP, alive: true,
        kills: 0, deaths: 0,
        isLocal: false, isBot: true,
        botMoveTimer: 0, botMoveAngle: Math.random() * Math.PI * 2,
        botLastFire: 0
      })
    })
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp','w','W'].includes(e.key)) input.up = true
    if (['ArrowDown','s','S'].includes(e.key)) input.down = true
    if (['ArrowLeft','a','A'].includes(e.key)) input.left = true
    if (['ArrowRight','d','D'].includes(e.key)) input.right = true
    if (e.key === ' ') { e.preventDefault(); input.shoot = true }
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (['ArrowUp','w','W'].includes(e.key)) input.up = false
    if (['ArrowDown','s','S'].includes(e.key)) input.down = false
    if (['ArrowLeft','a','A'].includes(e.key)) input.left = false
    if (['ArrowRight','d','D'].includes(e.key)) input.right = false
    if (e.key === ' ') input.shoot = false
  }

  const onMouseMove = (e: MouseEvent) => {
    if (!canvas.value || !localPlayer.value) return
    const rect = canvas.value.getBoundingClientRect()
    const scaleX = ARENA_W / rect.width
    const scaleY = ARENA_H / rect.height
    input.aimAngle = Math.atan2(
      (e.clientY - rect.top) * scaleY - localPlayer.value.y,
      (e.clientX - rect.left) * scaleX - localPlayer.value.x
    )
  }
  const onMouseDown = (e: MouseEvent) => { if (e.button === 0) input.shoot = true }
  const onMouseUp   = (e: MouseEvent) => { if (e.button === 0) input.shoot = false }

  type JoyTouch = { id: number; startX: number; startY: number }
  let joyTouch: JoyTouch | null = null
  let aimTouch: number | null = null

  const onTouchStart = (e: TouchEvent) => {
    e.preventDefault()
    if (!canvas.value) return
    const rect = canvas.value.getBoundingClientRect()
    for (const t of Array.from(e.changedTouches)) {
      if (t.clientX < rect.left + rect.width / 2 && !joyTouch) {
        joyTouch = { id: t.identifier, startX: t.clientX, startY: t.clientY }
      } else if (!aimTouch) {
        aimTouch = t.identifier
        if (localPlayer.value) {
          input.aimAngle = Math.atan2(
            (t.clientY - rect.top) * (ARENA_H / rect.height) - localPlayer.value.y,
            (t.clientX - rect.left) * (ARENA_W / rect.width) - localPlayer.value.x
          )
        }
        input.shoot = true
      }
    }
  }

  const onTouchMove = (e: TouchEvent) => {
    e.preventDefault()
    if (!canvas.value) return
    const rect = canvas.value.getBoundingClientRect()
    for (const t of Array.from(e.changedTouches)) {
      if (joyTouch && t.identifier === joyTouch.id) {
        const dx = t.clientX - joyTouch.startX
        const dy = t.clientY - joyTouch.startY
        const dist = Math.hypot(dx, dy)
        input.joyX = dx / Math.max(dist, 50)
        input.joyY = dy / Math.max(dist, 50)
      }
      if (aimTouch !== null && t.identifier === aimTouch && localPlayer.value) {
        input.aimAngle = Math.atan2(
          (t.clientY - rect.top) * (ARENA_H / rect.height) - localPlayer.value.y,
          (t.clientX - rect.left) * (ARENA_W / rect.width) - localPlayer.value.x
        )
      }
    }
  }

  const onTouchEnd = (e: TouchEvent) => {
    e.preventDefault()
    for (const t of Array.from(e.changedTouches)) {
      if (joyTouch && t.identifier === joyTouch.id) { joyTouch = null; input.joyX = 0; input.joyY = 0 }
      if (aimTouch !== null && t.identifier === aimTouch) { aimTouch = null; input.shoot = false }
    }
  }

  // ── Bullet spawn ──────────────────────────────────────────────────────────
  const spawnBullet = (ownerId: string, x: number, y: number, angle: number, broadcast = true) => {
    const id = `${ownerId}_${Date.now()}_${Math.random().toString(36).slice(2)}`
    const bx = x + Math.cos(angle) * (PLAYER_SIZE / 2 + 6)
    const by = y + Math.sin(angle) * (PLAYER_SIZE / 2 + 6)
    bullets.set(id, { id, ownerId, x: bx, y: by, dx: Math.cos(angle) * BULLET_SPEED, dy: Math.sin(angle) * BULLET_SPEED, bounces: 0, age: 0 })
    if (broadcast && !soloMode.value) {
      sync.broadcastBullet({ bullet_id: id, owner_id: ownerId, x: bx, y: by, dx: Math.cos(angle) * BULLET_SPEED, dy: Math.sin(angle) * BULLET_SPEED })
    }
  }

  // ── Respawn ───────────────────────────────────────────────────────────────
  const respawnPlayer = (id: string) => {
    const p = players.get(id)
    if (!p) return
    const pos = randomSpawn()
    p.x = pos.x; p.y = pos.y
    p.hp = PLAYER_MAX_HP; p.alive = true; p.respawnTimer = undefined
    if (p.isBot) { p.botMoveTimer = 0; p.botMoveAngle = Math.random() * Math.PI * 2 }
  }

  // ── Bot AI ────────────────────────────────────────────────────────────────
  const updateBot = (bot: GamePlayer, dt: number, now: number) => {
    if (!bot.alive) {
      if (bot.respawnTimer !== undefined) {
        bot.respawnTimer -= dt * 1000
        if (bot.respawnTimer <= 0) respawnPlayer(bot.id)
      }
      return
    }

    // Periodically change direction or chase player
    bot.botMoveTimer = (bot.botMoveTimer ?? 0) - dt * 1000
    if (bot.botMoveTimer <= 0) {
      const lp = localPlayer.value
      const dirs = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
      if (lp && lp.alive && Math.random() < 0.7) {
        // Chase local player (4-way restricted)
        const dx = lp.x - bot.x
        const dy = lp.y - bot.y
        if (Math.abs(dx) > Math.abs(dy)) {
          bot.botMoveAngle = dx > 0 ? 0 : Math.PI
        } else {
          bot.botMoveAngle = dy > 0 ? Math.PI / 2 : Math.PI * 1.5
        }
      } else {
        bot.botMoveAngle = dirs[Math.floor(Math.random() * dirs.length)]
      }
      bot.botMoveTimer = 400 + Math.random() * 800
    }

    // Move in current angle
    const moveAngle = bot.botMoveAngle ?? 0
    const vx = Math.cos(moveAngle) * BOT_SPEED * dt
    const vy = Math.sin(moveAngle) * BOT_SPEED * dt
    const nx = Math.max(20, Math.min(ARENA_W - 20, bot.x + vx))
    const ny = Math.max(20, Math.min(ARENA_H - 20, bot.y + vy))

    let hitWall = false
    if (!playerHitsWall(nx, bot.y)) bot.x = nx
    else hitWall = true

    if (!playerHitsWall(bot.x, ny)) bot.y = ny
    else hitWall = true

    if (hitWall) {
      const dirs = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
      bot.botMoveAngle = dirs[Math.floor(Math.random() * dirs.length)]
    }

    // Aim and shoot at local player
    const lp = localPlayer.value
    if (lp && lp.alive) {
      const angleToPlayer = Math.atan2(lp.y - bot.y, lp.x - bot.x)
      bot.angle = angleToPlayer
      const lastFired = bot.botLastFire ?? 0
      if (now - lastFired > BOT_FIRE_COOLDOWN) {
        if (hasLineOfSight(bot.x, bot.y, lp.x, lp.y)) {
          bot.botLastFire = now
          const spread = (Math.random() - 0.5) * 0.2  // slight inaccuracy
          spawnBullet(bot.id, bot.x, bot.y, angleToPlayer + spread, false)
        }
      }
    }
  }

  // ── Update bullets ─────────────────────────────────────────────────────────
  const updateBullets = (dt: number) => {
    for (const [id, b] of bullets) {
      b.x += b.dx * dt
      b.y += b.dy * dt
      b.age += dt * 1000

      // Bounce off outer walls
      if (b.x - BULLET_SIZE / 2 <= 0)        { b.x = BULLET_SIZE / 2;         b.dx = Math.abs(b.dx);  b.bounces++ }
      if (b.x + BULLET_SIZE / 2 >= ARENA_W)  { b.x = ARENA_W - BULLET_SIZE/2; b.dx = -Math.abs(b.dx); b.bounces++ }
      if (b.y - BULLET_SIZE / 2 <= 0)        { b.y = BULLET_SIZE / 2;         b.dy = Math.abs(b.dy);  b.bounces++ }
      if (b.y + BULLET_SIZE / 2 >= ARENA_H)  { b.y = ARENA_H - BULLET_SIZE/2; b.dy = -Math.abs(b.dy); b.bounces++ }

      // Bounce off house walls (simple axis-aligned bounce)
      if (bulletHitsWall(b.x, b.y)) {
        // Try X-only bounce
        if (!bulletHitsWall(b.x - b.dx * dt, b.y)) { b.dx *= -1 }
        // Try Y-only bounce
        else if (!bulletHitsWall(b.x, b.y - b.dy * dt)) { b.dy *= -1 }
        else { b.dx *= -1; b.dy *= -1 }
        b.bounces++
      }

      if (b.bounces > MAX_BULLET_BOUNCES || b.age > 6000) { bullets.delete(id); continue }

      // Collision with players
      for (const [, p] of players) {
        if (!p.alive || b.ownerId === p.id) continue
        // Don't allow bots to hit each other (optional: allow for chaos)
        if (p.isBot && players.get(b.ownerId)?.isBot) continue
        const dist = Math.hypot(b.x - p.x, b.y - p.y)
        if (dist < PLAYER_SIZE * 0.6) {
          bullets.delete(id)
          p.hp = Math.max(0, p.hp - 1)
          p.hitFlash = 500
          if (p.hp <= 0) {
            p.alive = false; p.deaths++
            p.respawnTimer = RESPAWN_DELAY
            const attacker = players.get(b.ownerId)
            if (attacker) attacker.kills++
            // broadcast if multiplayer
            if (!soloMode.value && p.id === localPlayerId.value) {
              sync.broadcastHit({ player_id: p.id, attacker_id: b.ownerId, hp_left: 0 })
            }
          } else if (!soloMode.value && p.id === localPlayerId.value) {
            sync.broadcastHit({ player_id: p.id, attacker_id: b.ownerId, hp_left: p.hp })
          }
          break
        }
      }
    }
  }

  // ── Update local player ────────────────────────────────────────────────────
  const updateLocalPlayer = (dt: number, now: number) => {
    const p = players.get(localPlayerId.value)
    if (!p) return

    if (p.hitFlash !== undefined) { p.hitFlash -= dt * 1000; if (p.hitFlash <= 0) p.hitFlash = undefined }

    if (!p.alive) {
      if (p.respawnTimer !== undefined) {
        p.respawnTimer -= dt * 1000
        if (p.respawnTimer <= 0) respawnPlayer(p.id)
      }
      return
    }

    let vx = 0, vy = 0
    if (input.up    || input.joyY < -0.3) vy = -1
    else if (input.down  || input.joyY >  0.3) vy = 1
    else if (input.left  || input.joyX < -0.3) vx = -1
    else if (input.right || input.joyX >  0.3) vx = 1

    if (vx !== 0 || vy !== 0) {
      const sx = vx * PLAYER_SPEED * dt
      const sy = vy * PLAYER_SPEED * dt
      const nx = Math.max(20, Math.min(ARENA_W - 20, p.x + sx))
      const ny = Math.max(20, Math.min(ARENA_H - 20, p.y + sy))
      if (!playerHitsWall(nx, p.y)) p.x = nx
      if (!playerHitsWall(p.x, ny)) p.y = ny
    }

    if (aimTouch === null && (Math.abs(input.joyX) > 0.2 || Math.abs(input.joyY) > 0.2))
      input.aimAngle = Math.atan2(input.joyY, input.joyX)

    p.angle = input.aimAngle

    if (input.shoot && now - lastFire > FIRE_COOLDOWN) {
      lastFire = now
      spawnBullet(p.id, p.x, p.y, p.angle, true)
    }
  }

  const updateRemotePlayers = (dt: number) => {
    for (const [id, p] of players) {
      if (id === localPlayerId.value || p.isBot) continue
      if (p.hitFlash !== undefined) { p.hitFlash -= dt * 1000; if (p.hitFlash <= 0) p.hitFlash = undefined }
      if (p.targetX !== undefined) p.x += (p.targetX - p.x) * Math.min(1, dt * 12)
      if (p.targetY !== undefined) p.y += (p.targetY - p.y) * Math.min(1, dt * 12)
      if (p.targetAngle !== undefined) {
        const da = p.targetAngle - p.angle
        p.angle += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 18)
      }
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  const drawPixelPlayer = (ctx: CanvasRenderingContext2D, p: GamePlayer, scale: number) => {
    ctx.save()
    ctx.translate(p.x * scale, p.y * scale)
    ctx.rotate(p.angle + Math.PI / 2)

    const s = PLAYER_SIZE * scale
    const isFlash = (p.hitFlash ?? 0) > 0
    const color = isFlash ? '#ef4444' : p.color
    const cell = s / 3

    ;[[0,1,0],[1,1,1],[1,0,1]].forEach((row, ry) => row.forEach((v, rx) => {
      if (!v) return
      ctx.fillStyle = color
      ctx.fillRect((rx - 1) * cell, (ry - 1) * cell, cell - 1, cell - 1)
    }))

    ctx.fillStyle = isFlash ? '#fca5a5' : '#e2e8f0'
    ctx.fillRect(-2 * scale, -s / 2 - 6 * scale, 4 * scale, 8 * scale)
    ctx.restore()

    // HP pips
    const pipW = 6 * scale, pipGap = 3 * scale
    const totalW = PLAYER_MAX_HP * pipW + (PLAYER_MAX_HP - 1) * pipGap
    for (let i = 0; i < PLAYER_MAX_HP; i++) {
      ctx.fillStyle = i < p.hp ? '#22c55e' : '#475569'
      ctx.fillRect(p.x * scale - totalW / 2 + i * (pipW + pipGap), (p.y + PLAYER_SIZE / 2 + 6) * scale, pipW, 3 * scale)
    }

    // Name
    ctx.font = `bold ${Math.round(9 * scale)}px Inter,sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = p.isLocal ? '#ffffff' : (p.isBot ? '#fbbf24' : '#cbd5e1')
    ctx.fillText(p.nickname, p.x * scale, (p.y - PLAYER_SIZE / 2 - 8) * scale)
  }

  const render = () => {
    if (!canvas.value) return
    const ctx = canvas.value.getContext('2d')
    if (!ctx) return
    const cw = canvas.value.width, ch = canvas.value.height
    const scale = Math.min(cw / ARENA_W, ch / ARENA_H)
    const offX = (cw - ARENA_W * scale) / 2
    const offY = (ch - ARENA_H * scale) / 2

    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, cw, ch)

    ctx.save()
    ctx.translate(offX, offY)

    // Floor
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, ARENA_W * scale, ARENA_H * scale)

    // Floor tiles
    ctx.strokeStyle = '#263348'
    ctx.lineWidth = 0.5
    for (let gx = 0; gx <= ARENA_W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx * scale, 0); ctx.lineTo(gx * scale, ARENA_H * scale); ctx.stroke() }
    for (let gy = 0; gy <= ARENA_H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy * scale); ctx.lineTo(ARENA_W * scale, gy * scale); ctx.stroke() }

    // House walls
    for (const wall of HOUSE_WALLS) {
      // Shadow
      ctx.fillStyle = '#0f172a'
      ctx.fillRect((wall.x + 3) * scale, (wall.y + 3) * scale, wall.w * scale, wall.h * scale)
      // Wall face
      ctx.fillStyle = '#475569'
      ctx.fillRect(wall.x * scale, wall.y * scale, wall.w * scale, wall.h * scale)
      // Top highlight
      ctx.fillStyle = '#64748b'
      ctx.fillRect(wall.x * scale, wall.y * scale, wall.w * scale, 3 * scale)
    }

    // Bullets
    for (const [, b] of bullets) {
      const owner = players.get(b.ownerId)
      const bColor = owner?.color ?? '#fbbf24'
      ctx.shadowColor = bColor; ctx.shadowBlur = 10 * scale
      ctx.fillStyle = bColor
      ctx.fillRect((b.x - BULLET_SIZE / 2) * scale, (b.y - BULLET_SIZE / 2) * scale, BULLET_SIZE * scale, BULLET_SIZE * scale)
      ctx.shadowBlur = 0
    }

    // Players
    for (const [, p] of players) { if (p.alive) drawPixelPlayer(ctx, p, scale) }

    ctx.restore()
  }

  // ── Game loop ──────────────────────────────────────────────────────────────
  const loop = (timestamp: number) => {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05)
    lastTime = timestamp
    updateLocalPlayer(dt, timestamp)
    if (soloMode.value) {
      for (const [, p] of players) { if (p.isBot) updateBot(p, dt, timestamp) }
    } else {
      updateRemotePlayers(dt)
    }
    updateBullets(dt)
    render()
    animFrame = requestAnimationFrame(loop)
  }

  // ── Sync handlers (multiplayer only) ──────────────────────────────────────
  sync.onRemoteState.value = (state: RemotePlayerState) => {
    if (soloMode.value || state.player_id === localPlayerId.value) return
    const p = players.get(state.player_id)
    if (p) {
      p.targetX = state.x; p.targetY = state.y; p.targetAngle = state.angle
      p.hp = state.hp; p.alive = state.alive
    } else {
      players.set(state.player_id, { id: state.player_id, nickname: state.nickname, color: state.color, x: state.x, y: state.y, angle: state.angle, hp: state.hp, alive: state.alive, kills: 0, deaths: 0, isLocal: false, targetX: state.x, targetY: state.y, targetAngle: state.angle })
    }
  }
  sync.onBulletSpawn.value = (b: BulletSpawnEvent) => {
    if (soloMode.value || b.owner_id === localPlayerId.value) return
    bullets.set(b.bullet_id, { id: b.bullet_id, ownerId: b.owner_id, x: b.x, y: b.y, dx: b.dx, dy: b.dy, bounces: 0, age: 0 })
  }
  sync.onPlayerHit.value = (hit) => {
    if (soloMode.value || hit.player_id === localPlayerId.value) return
    const p = players.get(hit.player_id)
    if (!p) return
    p.hp = hit.hp_left; p.hitFlash = 400
    if (p.hp <= 0) { p.alive = false; const att = players.get(hit.attacker_id); if (att?.id === localPlayerId.value) att.kills++ }
  }
  sync.onPlayerLeft.value = (player_id: string) => { players.delete(player_id) }

  // ── Start / Stop ──────────────────────────────────────────────────────────
  const startGame = () => {
    if (gameRunning.value || !canvas.value) return
    gameRunning.value = true
    initLocalPlayer()
    if (soloMode.value) spawnBots()
    else sync.subscribe()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    canvas.value.addEventListener('mousemove', onMouseMove)
    canvas.value.addEventListener('mousedown', onMouseDown)
    canvas.value.addEventListener('mouseup', onMouseUp)
    canvas.value.addEventListener('touchstart', onTouchStart, { passive: false })
    canvas.value.addEventListener('touchmove', onTouchMove, { passive: false })
    canvas.value.addEventListener('touchend', onTouchEnd, { passive: false })

    lastTime = performance.now()
    animFrame = requestAnimationFrame(loop)

    if (!soloMode.value) {
      broadcastInterval = setInterval(() => {
        const p = localPlayer.value
        if (!p || !p.alive) return
        sync.broadcastState({ player_id: p.id, nickname: p.nickname, color: p.color, x: p.x, y: p.y, angle: p.angle, hp: p.hp, alive: p.alive })
      }, 1000 / BROADCAST_HZ)
    }
  }

  const stopGame = () => {
    gameRunning.value = false
    cancelAnimationFrame(animFrame)
    if (broadcastInterval) { clearInterval(broadcastInterval); broadcastInterval = null }
    if (!soloMode.value) { sync.broadcastLeave(localPlayerId.value); sync.unsubscribe() }
    players.clear(); bullets.clear()
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    if (canvas.value) {
      canvas.value.removeEventListener('mousemove', onMouseMove)
      canvas.value.removeEventListener('mousedown', onMouseDown)
      canvas.value.removeEventListener('mouseup', onMouseUp)
      canvas.value.removeEventListener('touchstart', onTouchStart)
      canvas.value.removeEventListener('touchmove', onTouchMove)
      canvas.value.removeEventListener('touchend', onTouchEnd)
    }
  }

  return { players, bullets, localPlayer, gameRunning, startGame, stopGame }
}
