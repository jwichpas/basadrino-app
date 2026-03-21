// composables/useArenaSync.ts
// Handles all Supabase Realtime communication for the arena game.
// Physics are never synced — only input state and bullet spawns.

export type RemotePlayerState = {
  player_id: string
  nickname: string
  color: string
  x: number
  y: number
  angle: number
  hp: number
  alive: boolean
}

export type BulletSpawnEvent = {
  bullet_id: string
  owner_id: string
  x: number
  y: number
  dx: number
  dy: number
}

export type PlayerHitEvent = {
  player_id: string
  attacker_id: string
  hp_left: number
}

export function useArenaSync(roomId: Ref<string | null>) {
  const supabase = useSupabaseClient()
  let channel: ReturnType<typeof supabase.channel> | null = null

  // Callbacks
  const onRemoteState = ref<((s: RemotePlayerState) => void) | null>(null)
  const onBulletSpawn = ref<((b: BulletSpawnEvent) => void) | null>(null)
  const onPlayerHit = ref<((h: PlayerHitEvent) => void) | null>(null)
  const onPlayerLeft = ref<((player_id: string) => void) | null>(null)

  const subscribe = () => {
    if (!roomId.value) return
    channel = supabase.channel(`arena:${roomId.value}`, {
      config: { broadcast: { self: false } }
    })

    channel
      .on('broadcast', { event: 'player_state' }, ({ payload }) => {
        onRemoteState.value?.(payload as RemotePlayerState)
      })
      .on('broadcast', { event: 'bullet_spawn' }, ({ payload }) => {
        onBulletSpawn.value?.(payload as BulletSpawnEvent)
      })
      .on('broadcast', { event: 'player_hit' }, ({ payload }) => {
        onPlayerHit.value?.(payload as PlayerHitEvent)
      })
      .on('broadcast', { event: 'player_left' }, ({ payload }) => {
        onPlayerLeft.value?.((payload as { player_id: string }).player_id)
      })
      .subscribe()
  }

  const broadcastState = (state: RemotePlayerState) => {
    channel?.send({ type: 'broadcast', event: 'player_state', payload: state })
  }

  const broadcastBullet = (bullet: BulletSpawnEvent) => {
    channel?.send({ type: 'broadcast', event: 'bullet_spawn', payload: bullet })
  }

  const broadcastHit = (hit: PlayerHitEvent) => {
    channel?.send({ type: 'broadcast', event: 'player_hit', payload: hit })
  }

  const broadcastLeave = (player_id: string) => {
    channel?.send({ type: 'broadcast', event: 'player_left', payload: { player_id } })
  }

  const unsubscribe = () => {
    if (channel) {
      supabase.removeChannel(channel)
      channel = null
    }
  }

  return {
    subscribe,
    unsubscribe,
    broadcastState,
    broadcastBullet,
    broadcastHit,
    broadcastLeave,
    onRemoteState,
    onBulletSpawn,
    onPlayerHit,
    onPlayerLeft
  }
}
