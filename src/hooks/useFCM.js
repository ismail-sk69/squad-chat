// src/hooks/useFCM.js
import { useEffect } from 'react'
import { getToken, onMessage } from 'firebase/messaging'
import { doc, updateDoc } from 'firebase/firestore'
import { getMessagingInstance, db } from '../firebase'

// ⚠️  Replace with YOUR VAPID key:
// Firebase Console → Project Settings → Cloud Messaging → Web Push certificates → Key pair
const VAPID_KEY = 'BI75Y6_2i_iXveyTNMIMn-uIYCK6uAoi2cWxbA488q7wEsLPbEcY9GGnjf8F4gIfO0GP_xO1BIx0R6cgp-O8mpg'

export function useFCM(user) {
  useEffect(() => {
    if (!user) return

    let unsub = null

    const setup = async () => {
      try {
        // Must be HTTPS — skip on localhost
        if (location.protocol !== 'https:' && location.hostname !== 'localhost') return

        const messaging = await getMessagingInstance()
        if (!messaging) return

        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          console.warn('Notification permission denied')
          return
        }

        // Manually register firebase-messaging-sw.js so FCM uses it for background push
        // This is required — vite-plugin-pwa generates its own SW and would conflict
        let swReg = null
        try {
          swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
            scope: '/'
          })
          console.log('Firebase SW registered:', swReg.scope)
        } catch (swErr) {
          console.warn('Firebase SW registration failed:', swErr)
          // Fall back to default SW registration
        }

        // Get FCM token — pass swReg if we registered one
        const tokenOptions = { vapidKey: VAPID_KEY }
        if (swReg) tokenOptions.serviceWorkerRegistration = swReg

        const token = await getToken(messaging, tokenOptions)

        if (token) {
          await updateDoc(doc(db, 'allowedUsers', user.uid), { fcmToken: token })
          console.log('FCM token saved')
        } else {
          console.warn('No FCM token returned — check VAPID key')
        }

        // Foreground message handler → dispatch custom event for in-app toast
        unsub = onMessage(messaging, (payload) => {
          const { title, body } = payload.notification || {}
          if (!title) return
          window.dispatchEvent(new CustomEvent('fcm-foreground', {
            detail: { title, body, data: payload.data }
          }))
        })

      } catch (err) {
        console.warn('FCM setup skipped:', err.message)
      }
    }

    setup()
    return () => { if (unsub) unsub() }
  }, [user])
}