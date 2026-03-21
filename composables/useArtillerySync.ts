import { ref, onUnmounted } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type ArtSyncPlayerState = {
  id: string
  nickname: string
  color: string
  x: number
  y: number
  hp: number
  alive: boolean
  mobileType: string
  aimAngle: number
  power: number
  facingRight: boolean
}

export type ArtSyncFireEvent = {
  playerId: string
  angle: number
  power: number
  windX: number // Dictator of wind for this turn
}

export type ArtSyncTurnEndEvent = {
  nextTurnId: string
  windX: number // Next turn's wind
}

export function useArtillerySync(roomId: string, localPlayerId: string) {
  const supabase = useSupabaseClient()
  let channel: RealtimeChannel | null = null

  const onRemoteJoin = ref<((playerId: string, nickname: string) => void) | null>(null)
  const onRemoteState = ref<((state: ArtSyncPlayerState) => void) | null>(null)
  const onRemoteFire = ref<((evt: ArtSyncFireEvent) => void) | null>(null)
  const onRemoteTurnEnd = ref<((evt: ArtSyncTurnEndEvent) => void) | null>(null)

  const initSync = (nickname: string) => {
    channel = supabase.channel(`artillery_${roomId}`)

    channel
      .on('broadcast', { event: 'join' }, ({ payload }) => {
        if (payload.id !== localPlayerId && onRemoteJoin.value) onRemoteJoin.value(payload.id, payload.nickname)
      })
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (payload.id !== localPlayerId && onRemoteState.value) onRemoteState.value(payload)
      })
      .on('broadcast', { event: 'fire' }, ({ payload }) => {
        if (payload.playerId !== localPlayerId && onRemoteFire.value) onRemoteFire.value(payload)
      })
      .on('broadcast', { event: 'turn_end' }, ({ payload }) => {
        if (onRemoteTurnEnd.value) onRemoteTurnEnd.value(payload)
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          // Announce presence
          channel?.send({
            type: 'broadcast',
            event: 'join',
            payload: { id: localPlayerId, nickname }
          })
        }
      })
  }

  const broadcastJoin = (nickname: string) => {
     channel?.send({ type: 'broadcast', event: 'join', payload: { id: localPlayerId, nickname } })
  }

  const broadcastState = (state: ArtSyncPlayerState) => {
    channel?.send({ type: 'broadcast', event: 'state', payload: state })
  }

  const broadcastFire = (evt: ArtSyncFireEvent) => {
    channel?.send({ type: 'broadcast', event: 'fire', payload: evt })
  }

  const broadcastTurnEnd = (evt: ArtSyncTurnEndEvent) => {
     channel?.send({ type: 'broadcast', event: 'turn_end', payload: evt })
  }

  onUnmounted(() => {
    if (channel) supabase.removeChannel(channel)
  })

  return {
    initSync,
    broadcastJoin,
    broadcastState,
    broadcastFire,
    broadcastTurnEnd,
    onRemoteJoin,
    onRemoteState,
    onRemoteFire,
    onRemoteTurnEnd
  }
}
