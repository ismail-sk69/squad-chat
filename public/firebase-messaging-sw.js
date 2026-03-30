// public/firebase-messaging-sw.js
// This file MUST live in /public so it's served from the root of your domain.
// The browser registers this as a service worker for FCM background messages.

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js')

// ⚠️  Must match your firebaseConfig in src/firebase.js exactly
firebase.initializeApp({
  apiKey: "AIzaSyBFQFW0YZ0z1ALgyzjY4wmrQRqfsRMc8Uk",
  authDomain: "squad-chat-lassi.firebaseapp.com",
  projectId: "squad-chat-lassi",
  storageBucket: "squad-chat-lassi.firebasestorage.app",
  messagingSenderId: "484044298987",
  appId: "1:484044298987:web:dc3e464f7af5cb28b0bcae",
  measurementId: "G-FNSMHL9T7R"
})

const messaging = firebase.messaging()

// Handle background messages (when app is closed / in background)
messaging.onBackgroundMessage((payload) => {
  const { title = 'Squad Chat', body = 'New message' } = payload.notification || {}

  self.registration.showNotification(title, {
    body,
    icon:  '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag:   'squad-chat-message',   // collapses multiple notifications into one
    renotify: true,
    data: payload.data || {},
    actions: [
      { action: 'open',    title: 'Open' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  })
})

// Clicking the notification opens/focuses the app
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  if (event.action === 'dismiss') return

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus()
        }
      }
      return clients.openWindow('/')
    })
  )
})
