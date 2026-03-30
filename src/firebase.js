// src/firebase.js
// ⚠️  REPLACE all values below with YOUR project's config from:
//     Firebase Console → Project Settings → Your apps → Web → SDK setup
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getMessaging, isSupported } from 'firebase/messaging'

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBFQFW0YZ0z1ALgyzjY4wmrQRqfsRMc8Uk",
  authDomain: "squad-chat-lassi.firebaseapp.com",
  projectId: "squad-chat-lassi",
  storageBucket: "squad-chat-lassi.firebasestorage.app",
  messagingSenderId: "484044298987",
  appId: "1:484044298987:web:dc3e464f7af5cb28b0bcae",
  measurementId: "G-FNSMHL9T7R"
};

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

// FCM is only available in secure contexts (https) and supported browsers
export const getMessagingInstance = async () => {
  const supported = await isSupported()
  if (!supported) return null
  return getMessaging(app)
}
