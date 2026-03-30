// functions/index.js  — uses 1st gen (no Eventarc, no permission issues)
const functions = require('firebase-functions/v1')
const { initializeApp }  = require('firebase-admin/app')
const { getFirestore }   = require('firebase-admin/firestore')
const { getMessaging }   = require('firebase-admin/messaging')

initializeApp()

exports.onNewMessage = functions.firestore
  .document('messages/{msgId}')
  .onCreate(async (snap) => {
    const msg = snap.data()
    if (!msg) return null

    const db        = getFirestore()
    const messaging = getMessaging()

    const usersSnap = await db.collection('allowedUsers').get()

    const tokens = []
    usersSnap.forEach(doc => {
      const data = doc.data()
      if (doc.id === msg.userId) return   // skip sender
      if (data.fcmToken) tokens.push(data.fcmToken)
    })

    if (tokens.length === 0) return null

    const senderName = msg.userName || 'Someone'
    const body =
      msg.type === 'image' ? '📷 Sent an image' :
      msg.type === 'voice' ? '🎤 Sent a voice message' :
      (msg.text?.slice(0, 100) || 'New message')

    const results = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: `${senderName} · Squad Chat`,
        body
      },
      android: {
        priority: 'high',
        notification: { sound: 'default' }
      },
      apns: {
        payload: { aps: { sound: 'default', badge: 1, contentAvailable: true } }
      },
      webpush: {
        headers: { Urgency: 'high' },
        notification: {
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png'
        },
        fcmOptions: { link: '/' }
      }
    })

    // Clean up dead tokens
    const invalidTokens = []
    results.responses.forEach((resp, i) => {
      if (!resp.success) {
        const code = resp.error?.code
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) invalidTokens.push(tokens[i])
      }
    })

    if (invalidTokens.length > 0) {
      const batch = db.batch()
      usersSnap.forEach(doc => {
        if (invalidTokens.includes(doc.data().fcmToken))
          batch.update(doc.ref, { fcmToken: null })
      })
      await batch.commit()
    }

    return null
  })