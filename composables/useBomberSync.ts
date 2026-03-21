import { ref, type Ref } from 'vue'

export type BomberPlayerState = {
  player_id: string
  nickname: string
  color: string
  x: number
  y: number
  alive: boolean
  invulnerable: boolean
}

export type BomberBombEvent = {
  bomb_id: string
  owner_id: string
  grid_x: number
  grid_y: number
}

export type BomberBlockDestroyEvent = {
  grid_x: number
  grid_y: number
}

export type BomberHitEvent = {
  player_id: string
  attacker_id: string
}

export type BomberItemPickupEvent = {
  grid_x: number
  grid_y: number
  player_id: string
  item_type: 'BOMB_UP' | 'FIRE_UP' | 'SPEED_UP'
}

export function useBomberSync(roomId: Ref<string | null>) {
  const supabase = useSupabaseClient()
  let channel: ReturnType<typeof supabase.channel> | null = null

  const onRemoteState = ref<(state: BomberPlayerState) => void>()
  const onBombSpawn = ref<(bomb: BomberBombEvent) => void>()
  const onBlockDestroy = ref<(block: BomberBlockDestroyEvent) => void>()
  const onPlayerHit = ref<(hit: BomberHitEvent) => void>()
  const onPlayerLeft = ref<(playerId: string) => void>()
  const onItemPickup = ref<(pickup: BomberItemPickupEvent) => void>()

  const subscribe = () => {
    if (!roomId.value) return
    channel = supabase.channel(`bomber_room:${roomId.value}`)

    channel
      .on('broadcast', { event: 'player_state' }, (payload) => {
        if (onRemoteState.value) onRemoteState.value(payload.payload as BomberPlayerState)
      })
      .on('broadcast', { event: 'bomb_spawn' }, (payload) => {
        if (onBombSpawn.value) onBombSpawn.value(payload.payload as BomberBombEvent)
      })
      .on('broadcast', { event: 'block_destroy' }, (payload) => {
        if (onBlockDestroy.value) onBlockDestroy.value(payload.payload as BomberBlockDestroyEvent)
      })
      .on('broadcast', { event: 'player_hit' }, (payload) => {
        if (onPlayerHit.value) onPlayerHit.value(payload.payload as BomberHitEvent)
      })
      .on('broadcast', { event: 'player_leave' }, (payload) => {
        if (onPlayerLeft.value) onPlayerLeft.value(payload.payload.player_id)
      })
      .on('broadcast', { event: 'item_pickup' }, (payload) => {
        if (onItemPickup.value) onItemPickup.value(payload.payload as BomberItemPickupEvent)
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') console.warn('BomberSync: No suscrito', status)
      })
  }

  const unsubscribe = () => {
    if (channel) {
      supabase.removeChannel(channel)
      channel = null
    }
  }

  const broadcastState = (state: BomberPlayerState) => {
    if (channel) channel.send({ type: 'broadcast', event: 'player_state', payload: state })
  }
  const broadcastBomb = (bomb: BomberBombEvent) => {
    if (channel) channel.send({ type: 'broadcast', event: 'bomb_spawn', payload: bomb })
  }
  const broadcastBlockDestroy = (block: BomberBlockDestroyEvent) => {
    if (channel) channel.send({ type: 'broadcast', event: 'block_destroy', payload: block })
  }
  const broadcastHit = (hit: BomberHitEvent) => {
    if (channel) channel.send({ type: 'broadcast', event: 'player_hit', payload: hit })
  }
  const broadcastLeave = (playerId: string) => {
    if (channel) channel.send({ type: 'broadcast', event: 'player_leave', payload: { player_id: playerId } })
  }
  const broadcastItemPickup = (pickup: BomberItemPickupEvent) => {
    if (channel) channel.send({ type: 'broadcast', event: 'item_pickup', payload: pickup })
  }

  return {
    subscribe,
    unsubscribe,
    broadcastState,
    broadcastBomb,
    broadcastBlockDestroy,
    broadcastHit,
    broadcastLeave,
    broadcastItemPickup,
    onRemoteState,
    onBombSpawn,
    onBlockDestroy,
    onPlayerHit,
    onPlayerLeft,
    onItemPickup
  }
}
