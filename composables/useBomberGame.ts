// composables/useBomberGame.ts
import { useBomberSync } from './useBomberSync'

// ── Constants ──────────────────────────────────────────────────────────────
export const COLS = 15
export const ROWS = 11
export const TILE_SIZE = 48
export const ARENA_W = COLS * TILE_SIZE
export const ARENA_H = ROWS * TILE_SIZE

const PLAYER_SPEED = 150
const BOT_SPEED = 120
export const PLAYER_MAX_HP = 1 // 1 hit kill in classic bomberman
const RESPAWN_DELAY = 3000

const BOMB_FUSE_TIME = 2500
const EXPLOSION_TIME = 500
const BROADCAST_HZ = 20

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#ec4899', '#06b6d4', '#f97316']

// ── Types ──────────────────────────────────────────────────────────────────
export enum Tile { EMPTY = 0, SOLID = 1, BRICK = 2, BOMB = 3 }

export type BomberPlayer = {
  id: string; nickname: string; color: string
  x: number; y: number
  hp: number; alive: boolean
  kills: number; deaths: number
  isLocal: boolean; isBot?: boolean
  targetX?: number; targetY?: number
  respawnTimer?: number
  maxBombs: number
  bombRange: number
  speed: number
  invulnerableUntil: number
  invulnerable?: boolean // Sync flag
  
  // Bot AI state
  botTargetNode?: { x: number, y: number } | null
  botState?: 'FLEE' | 'HUNT' | 'ROAM'
  botPath?: {x: number, y: number}[]
  botWaitTimer?: number
}

export type PowerUpType = 'BOMB_UP' | 'FIRE_UP' | 'SPEED_UP'
export type PowerUp = {
  id: string
  gridX: number
  gridY: number
  type: PowerUpType
}

export type BombParams = {
  id: string; ownerId: string
  gridX: number; gridY: number
  range: number; timer: number
}

export type Explosion = {
  id: string
  gridX: number; gridY: number
  timer: number
  cells: { x: number, y: number, isCenter: boolean, isEnd: boolean, dirX: number, dirY: number }[]
}

type InputState = { up: boolean; down: boolean; left: boolean; right: boolean; joyX: number; joyY: number; bomb: boolean }

// ── Deterministic Random ───────────────────────────────────────────────────
// Pseudo-random generator based on a seed (string) to ensure all clients build the same map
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

// ── Rendering Helpers ──────────────────────────────────────────────────────
function drawPixelSprite(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, sprite: string[], palette: Record<string, string>, alpha: number = 1.0) {
  const h = sprite.length
  const w = sprite[0].length
  const pxW = size / w
  const pxH = size / h
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(cx - size/2, cy - size/2)
  for (let r=0; r<h; r++) {
    for (let c=0; c<w; c++) {
       const char = sprite[r][c]
       if (char !== ' ' && palette[char]) {
          ctx.fillStyle = palette[char]
          ctx.fillRect(c * pxW, r * pxH, pxW + 0.5, pxH + 0.5) // +0.5 to prevent seams
       }
    }
  }
  ctx.restore()
}

const SPRITES = {
  BOMB: [
    "  11  ",
    "  22  ",
    " 3333 ",
    "303303",
    "333333",
    " 3333 "
  ],
  ITEM_BOMB: [
    "  00  ",
    " 1001 ",
    " 1111 ",
    " 1111 ",
    "  11  "
  ],
  ITEM_FIRE: [
    "  0   ",
    " 101  ",
    "21012 ",
    "21112 ",
    " 222  "
  ],
  ITEM_SPEED: [
    "  11  ",
    " 1 1  ",
    " 2222 ",
    "202022",
    "222222"
  ],
  PLAYER: [
    " 1111 ",
    "121121",
    "111111",
    " 1111 ",
    " 0000 ",
    " 3  3 "
  ]
}

// ── Game Engine ────────────────────────────────────────────────────────────
export function useBomberGame(
  canvas: Ref<HTMLCanvasElement | null>,
  roomId: Ref<string | null>,
  localPlayerId: Ref<string>,
  localNickname: string,
  colorIndex: number,
  soloMode: Ref<boolean>
) {
  const sync = useBomberSync(roomId)
  
  const grid = reactive<number[][]>(Array.from({ length: ROWS }, () => Array(COLS).fill(Tile.EMPTY)))
  const players = reactive<Map<string, BomberPlayer>>(new Map())
  const bombs = reactive<Map<string, BombParams>>(new Map())
  const explosions = reactive<Map<string, Explosion>>(new Map())
  const items = reactive<Map<string, PowerUp>>(new Map())
  
  const gameRunning = ref(false)
  const matchTimeLeft = ref(180) // 3 minutes Default
  const input: InputState = reactive({ up: false, down: false, left: false, right: false, joyX: 0, joyY: 0, bomb: false })
  
  let lastTime = 0
  let animFrame = 0
  let broadcastInterval: ReturnType<typeof setInterval> | null = null
  let bombCooldown = false

  const localPlayer = computed(() => players.get(localPlayerId.value))

  // ── Utils ────────────────────────────────────────────────────────────────
  const getTile = (gx: number, gy: number) => {
    if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) return Tile.SOLID
    return grid[gy][gx]
  }
  const setTile = (gx: number, gy: number, val: number) => {
    if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) grid[gy][gx] = val
  }

  // ── Map Generation ───────────────────────────────────────────────────────
  const generateMap = () => {
    const seedStr = roomId.value || 'solo'
    const rand = mulberry32(hashString(seedStr))
    
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        // Place solid unbreakable pillars
        if (x % 2 !== 0 && y % 2 !== 0) {
          grid[y][x] = Tile.SOLID
        } else {
          // 70% chance of a breakable brick, slightly tweaked by random
          grid[y][x] = rand() < 0.7 ? Tile.BRICK : Tile.EMPTY
        }
      }
    }
    
    // Clear corners for safe spawns (Top-Left, Top-Right, Bottom-Left, Bottom-Right)
    const clears = [
      [0,0], [1,0], [0,1],
      [COLS-1,0], [COLS-2,0], [COLS-1,1],
      [0,ROWS-1], [1,ROWS-1], [0,ROWS-2],
      [COLS-1,ROWS-1], [COLS-2,ROWS-1], [COLS-1,ROWS-2]
    ]
    clears.forEach(([cx, cy]) => { setTile(cx, cy, Tile.EMPTY) })
  }

  // ── Spawns ───────────────────────────────────────────────────────────────
  const spawnPoints = [
    { x: 0, y: 0 },
    { x: COLS - 1, y: ROWS - 1 },
    { x: COLS - 1, y: 0 },
    { x: 0, y: ROWS - 1 }
  ]

  const initLocalPlayer = () => {
    const sp = spawnPoints[0]
    players.set(localPlayerId.value, {
      id: localPlayerId.value, nickname: localNickname, color: COLORS[colorIndex % COLORS.length],
      x: sp.x * TILE_SIZE + TILE_SIZE/2, y: sp.y * TILE_SIZE + TILE_SIZE/2,
      hp: PLAYER_MAX_HP, alive: true, kills: 0, deaths: 0, isLocal: true,
      maxBombs: 1, bombRange: 2, speed: 1.0, invulnerableUntil: 0
    })
  }

  const spawnBots = () => {
    const BOT_NAMES = ['⚡ Spark', '💀 Doom', '🔥 Blaze']
    BOT_NAMES.forEach((name, i) => {
      const sp = spawnPoints[i + 1]
      const botId = `bot_${i}`
      players.set(botId, {
        id: botId, nickname: name, color: COLORS[(colorIndex + i + 1) % COLORS.length],
        x: sp.x * TILE_SIZE + TILE_SIZE/2, y: sp.y * TILE_SIZE + TILE_SIZE/2,
        hp: 1, alive: true, kills: 0, deaths: 0, isLocal: false, isBot: true,
        maxBombs: 1, bombRange: 2, speed: 1.0, invulnerableUntil: 0, botState: 'ROAM'
      })
    })
  }

  const respawnLocal = () => {
    const p = localPlayer.value
    if (!p) return
    const sp = spawnPoints[Math.floor(Math.random() * spawnPoints.length)]
    p.x = sp.x * TILE_SIZE + TILE_SIZE/2
    p.y = sp.y * TILE_SIZE + TILE_SIZE/2
    p.alive = true; p.hp = PLAYER_MAX_HP
    p.invulnerableUntil = Date.now() + 3000
    p.maxBombs = 1
    p.bombRange = 2
    p.speed = 1.0
  }

  // ── Input ────────────────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp','w','W'].includes(e.key)) input.up = true
    if (['ArrowDown','s','S'].includes(e.key)) input.down = true
    if (['ArrowLeft','a','A'].includes(e.key)) input.left = true
    if (['ArrowRight','d','D'].includes(e.key)) input.right = true
    if (e.key === ' ') { e.preventDefault(); input.bomb = true }
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (['ArrowUp','w','W'].includes(e.key)) input.up = false
    if (['ArrowDown','s','S'].includes(e.key)) input.down = false
    if (['ArrowLeft','a','A'].includes(e.key)) input.left = false
    if (['ArrowRight','d','D'].includes(e.key)) input.right = false
    if (e.key === ' ') input.bomb = false
  }

  let joyTouchId: number | null = null
  let bombTouchId: number | null = null

  const onTouchStart = (e: TouchEvent) => {
    e.preventDefault()
    if (!canvas.value) return
    const rect = canvas.value.getBoundingClientRect()
    for (const t of Array.from(e.changedTouches)) {
      if (t.clientX < rect.left + rect.width / 2 && joyTouchId === null) {
        joyTouchId = t.identifier
      } else if (bombTouchId === null) {
        bombTouchId = t.identifier
        input.bomb = true
      }
    }
  }
  const onTouchMove = (e: TouchEvent) => {
    e.preventDefault()
    if (!canvas.value) return
    const rect = canvas.value.getBoundingClientRect()
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === joyTouchId) {
        // Simple 4-way classification based on start (actually just treating center of left half as center)
        const centerX = rect.left + rect.width / 4
        const centerY = rect.top + rect.height / 2
        input.joyX = (t.clientX - centerX) / 50
        input.joyY = (t.clientY - centerY) / 50
      }
    }
  }
  const onTouchEnd = (e: TouchEvent) => {
    e.preventDefault()
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === joyTouchId) { joyTouchId = null; input.joyX = 0; input.joyY = 0 }
      if (t.identifier === bombTouchId) { bombTouchId = null; input.bomb = false }
    }
  }

  // ── Physics & Collision ──────────────────────────────────────────────────
  function canMoveTo(px: number, py: number, currentGridX: number, currentGridY: number): boolean {
    const half = (TILE_SIZE / 2) * 0.7 // allow slight wiggle room
    
    const corners = [
      { x: px - half, y: py - half },
      { x: px + half, y: py - half },
      { x: px - half, y: py + half },
      { x: px + half, y: py + half }
    ]

    for (const c of corners) {
      const gX = Math.floor(c.x / TILE_SIZE)
      const gY = Math.floor(c.y / TILE_SIZE)
      const t = getTile(gX, gY)
      if (t === Tile.SOLID || t === Tile.BRICK) return false
      // Treat bomb as solid ONLY if we are not currently standing on it
      if (t === Tile.BOMB && (gX !== currentGridX || gY !== currentGridY)) return false
    }
    return true
  }

  const updateLocalMovement = (dt: number) => {
    const p = localPlayer.value
    if (!p || !p.alive) return

    let vx = 0, vy = 0
    // Strictly 4-way
    if (input.up || input.joyY < -0.3) vy = -1
    else if (input.down || input.joyY > 0.3) vy = 1
    else if (input.left || input.joyX < -0.3) vx = -1
    else if (input.right || input.joyX > 0.3) vx = 1

    if (vx !== 0 || vy !== 0) {
      const curSpeed = PLAYER_SPEED * (p.speed || 1.0)
      const sx = vx * curSpeed * dt
      const sy = vy * curSpeed * dt
      const nx = p.x + sx
      const ny = p.y + sy

      const cgX = Math.floor(p.x / TILE_SIZE)
      const cgY = Math.floor(p.y / TILE_SIZE)

      // X movement
      if (vx !== 0) {
        if (canMoveTo(nx, p.y, cgX, cgY)) {
          p.x = nx
          // Auto-center vertically if slightly off
          const cy = cgY * TILE_SIZE + TILE_SIZE / 2
          if (Math.abs(p.y - cy) < 10) p.y += (cy - p.y) * 10 * dt
        }
      }
      // Y movement
      if (vy !== 0) {
        if (canMoveTo(p.x, ny, cgX, cgY)) {
          p.y = ny
          // Auto-center horizontally if slightly off
          const cx = cgX * TILE_SIZE + TILE_SIZE / 2
          if (Math.abs(p.x - cx) < 10) p.x += (cx - p.x) * 10 * dt
        }
      }
    }

    // Item Pickup
    const currentGridX = Math.floor(p.x / TILE_SIZE)
    const currentGridY = Math.floor(p.y / TILE_SIZE)
    const itemKey = `${currentGridX}_${currentGridY}`
    const item = items.get(itemKey)
    if (item) {
      if (item.type === 'BOMB_UP') p.maxBombs = Math.min(8, p.maxBombs + 1)
      if (item.type === 'FIRE_UP') p.bombRange = Math.min(8, p.bombRange + 1)
      if (item.type === 'SPEED_UP') p.speed = Math.min(1.5, (p.speed || 1) + 0.15)
      items.delete(itemKey)
      if (!soloMode.value) sync.broadcastItemPickup({ grid_x: currentGridX, grid_y: currentGridY, player_id: p.id, item_type: item.type })
    }

    // Placing bomb
    if (input.bomb && !bombCooldown) {
      bombCooldown = true
      const gX = Math.floor(p.x / TILE_SIZE)
      const gY = Math.floor(p.y / TILE_SIZE)
      
      // Check max bombs count
      let activeMyBombs = 0
      for (const [,b] of bombs) if (b.ownerId === p.id) activeMyBombs++
      
      if (activeMyBombs < p.maxBombs && getTile(gX, gY) === Tile.EMPTY) {
        const bombId = `b_${p.id}_${Date.now()}`
        setTile(gX, gY, Tile.BOMB)
        bombs.set(bombId, { id: bombId, ownerId: p.id, gridX: gX, gridY: gY, range: p.bombRange, timer: BOMB_FUSE_TIME })
        if (!soloMode.value) sync.broadcastBomb({ bomb_id: bombId, owner_id: p.id, grid_x: gX, grid_y: gY })
      }
      setTimeout(() => { bombCooldown = false }, 300)
    }
  }

  // ── Explosions ───────────────────────────────────────────────────────────
  const triggerExplosion = (bombId: string) => {
    const b = bombs.get(bombId)
    if (!b) return
    
    bombs.delete(bombId)
    setTile(b.gridX, b.gridY, Tile.EMPTY)
    
    const expId = `exp_${bombId}`
    const cells: Explosion['cells'] = []
    cells.push({ x: b.gridX, y: b.gridY, isCenter: true, isEnd: false, dirX: 0, dirY: 0 })
    
    const dirs = [[1,0], [-1,0], [0,1], [0,-1]]
    
    dirs.forEach(([dx, dy]) => {
      for (let i = 1; i <= b.range; i++) {
        const nx = b.gridX + dx * i
        const ny = b.gridY + dy * i
        const t = getTile(nx, ny)
        
        if (t === Tile.SOLID) break // Stop completely
        
        cells.push({ x: nx, y: ny, isCenter: false, isEnd: i === b.range || t === Tile.BRICK || t === Tile.BOMB, dirX: dx, dirY: dy })
        
        if (t === Tile.BRICK) {
          setTile(nx, ny, Tile.EMPTY)
          
          // Deterministic item drop 35%
          const pRand = mulberry32(hashString((roomId.value || 'solo') + '-' + nx + '-' + ny))()
          if (pRand < 0.35) {
             const types: PowerUpType[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP']
             const dropType = types[Math.floor(pRand * 100) % 3]
             items.set(`${nx}_${ny}`, { id: `${nx}_${ny}`, gridX: nx, gridY: ny, type: dropType })
          }

          if (!soloMode.value && b.ownerId === localPlayerId.value) {
            sync.broadcastBlockDestroy({ grid_x: nx, grid_y: ny })
          }
          break // Stop after destroying brick
        }
        
        if (t === Tile.BOMB) {
          // Chain reaction: find and trigger immediately
          for (const [, ob] of bombs) {
            if (ob.gridX === nx && ob.gridY === ny) { ob.timer = 0; break }
          }
          break // Stop beam at bomb, it will clear itself
        }
      }
    })
    
    explosions.set(expId, { id: expId, gridX: b.gridX, gridY: b.gridY, timer: EXPLOSION_TIME, cells })
  }

  // ── Bot AI ───────────────────────────────────────────────────────────────
  // Very simplistic AI for demonstration: Random wandering, avoiding bombs.
  const updateBots = (dt: number) => {
    for (const [, p] of players) {
      if (!p.isBot || !p.alive) continue
      
      const gX = Math.floor(p.x / TILE_SIZE)
      const gY = Math.floor(p.y / TILE_SIZE)

      // Evaluate danger (is there a bomb affecting my tile?)
      let inDanger = false
      for (const [, b] of bombs) {
        if (b.gridX === gX && Math.abs(b.gridY - gY) <= b.range) inDanger = true
        if (b.gridY === gY && Math.abs(b.gridX - gX) <= b.range) inDanger = true
      }

      p.botWaitTimer = (p.botWaitTimer || 0) - dt*1000
      
      // If we don't have a target or hit target, pick a new one
      if (!p.botTargetNode || Math.hypot(p.x - p.botTargetNode.x * TILE_SIZE - TILE_SIZE/2, p.y - p.botTargetNode.y * TILE_SIZE - TILE_SIZE/2) < 5) {
        if (p.botTargetNode) {
          p.x = p.botTargetNode.x * TILE_SIZE + TILE_SIZE/2
          p.y = p.botTargetNode.y * TILE_SIZE + TILE_SIZE/2
        }
        
        // Randomly drop bomb if stuck
        if (Math.random() < 0.05 && !inDanger) {
          const bombId = `b_${p.id}_${Date.now()}`
          if (getTile(gX, gY) === Tile.EMPTY) {
            setTile(gX, gY, Tile.BOMB)
            bombs.set(bombId, { id: bombId, ownerId: p.id, gridX: gX, gridY: gY, range: p.bombRange, timer: BOMB_FUSE_TIME })
          }
        }

        // Pick 4-way adjacent free tile
        const dirs = [[1,0], [-1,0], [0,1], [0,-1]].sort(() => Math.random() - 0.5)
        let found = false
        for (const [dx, dy] of dirs) {
          const nx = gX + dx, ny = gY + dy
          if (getTile(nx, ny) === Tile.EMPTY && (!inDanger || Math.random() < 0.8)) {
            p.botTargetNode = { x: nx, y: ny }
            found = true
            break
          }
        }
        if (!found) p.botTargetNode = { x: gX, y: gY }
      }

      // Move toward target node
      if (p.botTargetNode) {
        const tx = p.botTargetNode.x * TILE_SIZE + TILE_SIZE/2
        const ty = p.botTargetNode.y * TILE_SIZE + TILE_SIZE/2
        const vx = tx > p.x ? 1 : tx < p.x ? -1 : 0
        const vy = ty > p.y ? 1 : ty < p.y ? -1 : 0
        
        p.x += vx * BOT_SPEED * dt
        p.y += vy * BOT_SPEED * dt
      }
    }
  }

  // ── Game Loop ────────────────────────────────────────────────────────────
  const loop = (time: number) => {
    const dt = Math.min((time - lastTime) / 1000, 0.05)
    lastTime = time

    // Bomb fuse countdown
    for (const [id, b] of bombs) {
      b.timer -= dt * 1000
      if (b.timer <= 0) triggerExplosion(id)
    }

    // Explosion decay and player hits
    for (const [id, exp] of explosions) {
      exp.timer -= dt * 1000
      if (exp.timer <= 0) { explosions.delete(id); continue }
      
      // Check kill
      for (const [pid, p] of players) {
        if (!p.alive) continue
        if (Date.now() < (p.invulnerableUntil || 0)) continue
        const cgX = Math.floor(p.x / TILE_SIZE)
        const cgY = Math.floor(p.y / TILE_SIZE)
        if (exp.cells.some(c => c.x === cgX && c.y === cgY)) {
          p.alive = false
          p.deaths++
          p.respawnTimer = RESPAWN_DELAY
          if (!soloMode.value && pid === localPlayerId.value) {
            sync.broadcastHit({ player_id: pid, attacker_id: 'bomb' })
          }
        }
      }
    }

    updateLocalMovement(dt)
    if (soloMode.value) updateBots(dt)
    
    // Respawn players/bots
    for (const [, p] of players) {
      if (p.isLocal || (soloMode.value && p.isBot)) {
        if (!p.alive && p.respawnTimer !== undefined) {
          p.respawnTimer -= dt * 1000
          if (p.respawnTimer <= 0) {
            if (p.isLocal) respawnLocal()
            else {
               const sp = spawnPoints[Math.floor(Math.random() * spawnPoints.length)]
               p.x = sp.x * TILE_SIZE + TILE_SIZE/2
               p.y = sp.y * TILE_SIZE + TILE_SIZE/2
               p.alive = true; p.hp = PLAYER_MAX_HP
               p.invulnerableUntil = Date.now() + 3000
               p.maxBombs = 1; p.bombRange = 2; p.speed = 1.0
            }
          }
        }
      }
    }

    // Match timer
    if (matchTimeLeft.value > 0) {
       matchTimeLeft.value -= dt
       if (matchTimeLeft.value <= 0) stopGame() // END game logic to be done in UI
    }

    // Remote interpolations
    if (!soloMode.value) {
      for (const [id, rp] of players) {
        if (id === localPlayerId.value || rp.isBot) continue
        if (rp.targetX !== undefined) rp.x += (rp.targetX - rp.x) * Math.min(1, dt * 12)
        if (rp.targetY !== undefined) rp.y += (rp.targetY - rp.y) * Math.min(1, dt * 12)
      }
    }

    render()
    animFrame = requestAnimationFrame(loop)
  }

  // ── Render ───────────────────────────────────────────────────────────────
  const render = () => {
    if (!canvas.value) return
    const ctx = canvas.value.getContext('2d')
    if (!ctx) return

    const cw = canvas.value.width, ch = canvas.value.height
    const scale = Math.min(cw / ARENA_W, ch / ARENA_H)
    const offX = (cw - ARENA_W * scale) / 2
    const offY = (ch - ARENA_H * scale) / 2

    // Background
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, cw, ch)
    ctx.save(); ctx.translate(offX, offY); ctx.scale(scale, scale)

    // Floor Dark Grid
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, ARENA_W, ARENA_H)

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = grid[y][x]
        const px = x * TILE_SIZE, py = y * TILE_SIZE
        
        ctx.strokeStyle = '#334155'
        ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE)

        if (t === Tile.SOLID) {
          ctx.fillStyle = '#475569'
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE)
          ctx.fillStyle = '#64748b' // highlight
          ctx.fillRect(px, py, TILE_SIZE, 6)
        } else if (t === Tile.BRICK) {
          ctx.fillStyle = '#d97706' // orange/brown brick
          ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2)
          ctx.fillStyle = '#f59e0b'
          ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, 4)
        } else if (t === Tile.BOMB) {
          // Pixel Art Bomb
          const pulse = Math.sin(Date.now() / 150) > 0 ? 'red' : '#fb923c'
          drawPixelSprite(ctx, px + TILE_SIZE/2, py + TILE_SIZE/2, TILE_SIZE * 0.7, SPRITES.BOMB, {
            '1': pulse,
            '2': '#94a3b8',
            '3': '#1e293b',
            '0': '#475569'
          })
        }
      }
    }

    // Items
    for (const [, item] of items) {
      const cx = item.gridX * TILE_SIZE + TILE_SIZE/2
      const cy = item.gridY * TILE_SIZE + TILE_SIZE/2
      
      const bounce = Math.sin(Date.now() / 200) * 3
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
      ctx.beginPath(); ctx.ellipse(cx, cy + 12, 10, 4, 0, 0, Math.PI*2); ctx.fill()

      if (item.type === 'BOMB_UP') {
        drawPixelSprite(ctx, cx, cy + bounce, 24, SPRITES.ITEM_BOMB, { '0': '#fcd34d', '1': '#1e293b' })
      } else if (item.type === 'FIRE_UP') {
        drawPixelSprite(ctx, cx, cy + bounce, 24, SPRITES.ITEM_FIRE, { '0': '#fef08a', '1': '#f97316', '2': '#ef4444' })
      } else if (item.type === 'SPEED_UP') {
        drawPixelSprite(ctx, cx, cy + bounce, 24, SPRITES.ITEM_SPEED, { '1': '#60a5fa', '2': '#3b82f6', '0': 'white' })
      }
    }

    // Explosions
    for (const [, exp] of explosions) {
      if (exp.timer <= 0) continue
      const alpha = exp.timer / EXPLOSION_TIME
      ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`
      ctx.shadowColor = '#facc15'
      ctx.shadowBlur = 10
      for (const c of exp.cells) {
        ctx.fillRect(c.x * TILE_SIZE, c.y * TILE_SIZE, TILE_SIZE, TILE_SIZE)
      }
      ctx.shadowBlur = 0
    }

    // Players
    for (const [, p] of players) {
      if (!p.alive) continue
      
      let alpha = 1.0
      const invulnTime = (p.invulnerableUntil || 0) - Date.now()
      if (invulnTime > 0) {
        // Flicker effect if invulnerable
        alpha = Math.floor(Date.now() / 100) % 2 === 0 ? 0.3 : 1.0
      }

      ctx.fillStyle = 'rgba(0,0,0,0.3)'
      ctx.beginPath(); ctx.ellipse(p.x, p.y + TILE_SIZE*0.35, TILE_SIZE*0.25, TILE_SIZE*0.1, 0, 0, Math.PI*2); ctx.fill()

      // Pixel Art Player
      drawPixelSprite(ctx, p.x, p.y, TILE_SIZE * 0.7, SPRITES.PLAYER, {
        '1': p.color,
        '2': 'white',
        '0': '#475569',
        '3': p.color
      }, alpha)
      
      ctx.globalAlpha = alpha
      ctx.font = 'bold 10px sans-serif'
      ctx.fillStyle = 'white'
      ctx.textAlign = 'center'
      ctx.fillText(p.nickname, p.x, p.y - TILE_SIZE / 2 - 2)
      ctx.globalAlpha = 1.0
    }

    ctx.restore()
  }

  // ── Sync Handlers ────────────────────────────────────────────────────────
  sync.onRemoteState.value = (s) => {
    if (soloMode.value || s.player_id === localPlayerId.value) return
    const p = players.get(s.player_id)
    if (p) { p.targetX = s.x; p.targetY = s.y; p.alive = s.alive; p.invulnerable = s.invulnerable }
    else {
      players.set(s.player_id, {
        id: s.player_id, nickname: s.nickname, color: s.color, x: s.x, y: s.y, hp: 1, alive: s.alive, kills: 0, deaths: 0,
        isLocal: false, targetX: s.x, targetY: s.y, maxBombs: 1, bombRange: 2, speed: 1.0, invulnerableUntil: 0, invulnerable: s.invulnerable
      })
    }
  }
  sync.onBombSpawn.value = (b) => {
    if (soloMode.value) return
    setTile(b.grid_x, b.grid_y, Tile.BOMB)
    bombs.set(b.bomb_id, { id: b.bomb_id, ownerId: b.owner_id, gridX: b.grid_x, gridY: b.grid_y, range: 2, timer: BOMB_FUSE_TIME })
  }
  sync.onBlockDestroy.value = (b) => {
    if (soloMode.value) return
    setTile(b.grid_x, b.grid_y, Tile.EMPTY)
  }
  sync.onPlayerHit.value = (h) => {
    if (soloMode.value || h.player_id === localPlayerId.value) return
    const p = players.get(h.player_id)
    if (p) { p.alive = false; p.deaths++ }
  }
  sync.onPlayerLeft.value = (id) => players.delete(id)
  sync.onItemPickup.value = (pickup) => {
    if (soloMode.value) return
    const itemKey = `${pickup.grid_x}_${pickup.grid_y}`
    items.delete(itemKey)
    const p = players.get(pickup.player_id)
    if (p) {
      if (pickup.item_type === 'BOMB_UP') p.maxBombs = Math.min(8, p.maxBombs + 1)
      if (pickup.item_type === 'FIRE_UP') p.bombRange = Math.min(8, p.bombRange + 1)
      if (pickup.item_type === 'SPEED_UP') p.speed = Math.min(1.5, (p.speed || 1) + 0.15)
    }
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────
  const startGame = () => {
    if (gameRunning.value || !canvas.value) return
    gameRunning.value = true
    generateMap()
    initLocalPlayer()
    
    if (soloMode.value) spawnBots()
    else sync.subscribe()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    canvas.value.addEventListener('touchstart', onTouchStart, { passive: false })
    canvas.value.addEventListener('touchmove', onTouchMove, { passive: false })
    canvas.value.addEventListener('touchend', onTouchEnd, { passive: false })

    lastTime = performance.now()
    animFrame = requestAnimationFrame(loop)

    if (!soloMode.value) {
      broadcastInterval = setInterval(() => {
        const p = localPlayer.value
        if (!p || !p.alive) return
        sync.broadcastState({ 
          player_id: p.id, nickname: p.nickname, color: p.color, 
          x: p.x, y: p.y, alive: p.alive, 
          invulnerable: p.invulnerableUntil > Date.now() 
        })
      }, 1000 / BROADCAST_HZ)
    }
  }

  const stopGame = () => {
    gameRunning.value = false
    cancelAnimationFrame(animFrame)
    if (broadcastInterval) { clearInterval(broadcastInterval); broadcastInterval = null }
    if (!soloMode.value) { sync.broadcastLeave(localPlayerId.value); sync.unsubscribe() }
    players.clear(); bombs.clear(); explosions.clear()
    
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    if (canvas.value) {
      canvas.value.removeEventListener('touchstart', onTouchStart)
      canvas.value.removeEventListener('touchmove', onTouchMove)
      canvas.value.removeEventListener('touchend', onTouchEnd)
    }
  }

  return { startGame, stopGame, localPlayer, players, matchTimeLeft }
}
