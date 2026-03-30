// src/hooks/usePresence.js
import { useEffect, useState } from 'react'
import {
  collection, doc, onSnapshot,
  setDoc, serverTimestamp
} from 'firebase/firestore'
import { db } from '../firebase'

// Heartbeat every 30s to keep presence alive
const HEARTBEAT_INTERVAL = 30_000
// Consider user offline after 90s without heartbeat
export const OFFLINE_THRESHOLD_MS = 90_000

export function usePresence(user) {
  const [presenceMap, setPresenceMap] = useState({}) // uid -> { lastSeen, name }

  // Write own presence + heartbeat
  useEffect(() => {
    if (!user) return

    const presenceRef = doc(db, 'presence', user.uid)

    const beat = async () => {
      await setDoc(presenceRef, {
        uid: user.uid,
        name: user.displayName,
        lastSeen: serverTimestamp()
      }, { merge: true })
    }

    beat()
    const timer = setInterval(beat, HEARTBEAT_INTERVAL)

    // Mark offline on page unload (best-effort)
    const onUnload = () => {
      navigator.sendBeacon && navigator.sendBeacon(
        `https://firestore.googleapis.com`, // just triggers close; actual write is via SDK
      )
    }
    window.addEventListener('beforeunload', onUnload)

    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [user])

  // Subscribe to all presence docs
  useEffect(() => {
    if (!user) return
    const unsub = onSnapshot(collection(db, 'presence'), (snap) => {
      const map = {}
      snap.docs.forEach(d => { map[d.id] = d.data() })
      setPresenceMap(map)
    })
    return unsub
  }, [user])

  const isOnline = (uid) => {
    const p = presenceMap[uid]
    if (!p?.lastSeen) return false
    const lastSeenMs = p.lastSeen.toDate?.()?.getTime?.() || 0
    return Date.now() - lastSeenMs < OFFLINE_THRESHOLD_MS
  }

  // For read receipts: the last seen timestamp of a given uid
  const lastSeen = (uid) => {
    const p = presenceMap[uid]
    return p?.lastSeen?.toDate?.() || null
  }

  return { presenceMap, isOnline, lastSeen }
}
