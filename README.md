<div align="center">

<img src="public/icons/icon-512.png" alt="Squad Chat Logo" width="80" height="80" style="border-radius:20px" />

# Squad Chat

**A private, real-time group chat PWA built for your inner circle.**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.3-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Firebase](https://img.shields.io/badge/Firebase-10.12-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com)
[![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

[Features](#-features) · [Architecture](#-architecture) · [Quick Start](#-quick-start) · [Deployment](#-deployment) · [Security](#-security)

</div>

---

## ✨ Features

| Feature | Details |
|---|---|
| 💬 **Real-time messaging** | Firestore `onSnapshot` — zero-latency message delivery |
| 🖼️ **Image sharing** | Upload & preview images up to 10MB via Firebase Storage |
| 🎤 **Voice messages** | Record, preview, and send audio using the MediaRecorder API |
| 😂 **Emoji reactions** | Double-tap or hover any message — 8 reaction types, togglable |
| ↩️ **Reply threading** | Reply to any message type (text, image, voice) with inline preview |
| 👁️ **Read receipts** | Double-tick turns blue when any squad member has seen the message |
| 🟢 **Presence indicators** | Real-time online/offline status with 30s heartbeat |
| 🔔 **Push notifications** | FCM-powered — works when app is backgrounded or phone is locked |
| 🔒 **Invite-only access** | Referral code gate + Firestore whitelist — no uninvited guests |
| 📱 **Installable PWA** | Add to home screen on iOS (Safari) and Android (Chrome) |
| 🌙 **Dark-first UI** | Polished dark theme with custom typography and micro-animations |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (PWA)                          │
│                                                             │
│  React 18 + Vite 5          vite-plugin-pwa + Workbox       │
│  ┌──────────┐ ┌──────────┐  ┌───────────────────────────┐  │
│  │  Chat.jsx│ │Login.jsx │  │  firebase-messaging-sw.js │  │
│  │  (main)  │ │(referral)│  │  (background push handler)│  │
│  └────┬─────┘ └──────────┘  └───────────────────────────┘  │
│       │  hooks                                               │
│  ┌────▼──────────────────────────────────┐                  │
│  │ useFCM  usePresence  useVoiceRecorder │                  │
│  └────┬──────────────────────────────────┘                  │
└───────┼─────────────────────────────────────────────────────┘
        │ Firebase SDK
┌───────▼─────────────────────────────────────────────────────┐
│                     FIREBASE (Backend)                       │
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────────┐  │
│  │  Firestore  │  │   Storage   │  │  Authentication    │  │
│  │  messages/  │  │chat-images/ │  │  Email/Password    │  │
│  │  allowedU.. │  │voice-msg/   │  │                    │  │
│  │  presence/  │  └─────────────┘  └────────────────────┘  │
│  │  referral.. │                                            │
│  └──────┬──────┘                                            │
│         │ onDocumentCreated trigger                         │
│  ┌──────▼──────────────────┐  ┌──────────────────────────┐  │
│  │   Cloud Function        │  │  Cloud Messaging (FCM)   │  │
│  │   onNewMessage          ├──►  sendEachForMulticast     │  │
│  │   (Node 18, 1st gen)    │  │  → device push           │  │
│  └─────────────────────────┘  └──────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Firestore Data Model

```
allowedUsers/{uid}
  ├── name:        string
  ├── email:       string
  ├── fcmToken:    string        ← refreshed on every login
  ├── joinedAt:    string
  ├── addedVia:    "referral" | "admin"
  └── refCode:     string

messages/{msgId}
  ├── type:        "text" | "image" | "voice"
  ├── text:        string                      (text only)
  ├── imageUrl:    string                      (image only)
  ├── voiceUrl:    string                      (voice only)
  ├── duration:    number                      (voice only, seconds)
  ├── userId:      string
  ├── userName:    string
  ├── createdAt:   Timestamp
  ├── reactions:   Array<{ emoji, uid, name }>
  └── replyTo:     { id, text, type, userName } | null

presence/{uid}
  ├── uid:               string
  ├── name:              string
  ├── lastSeen:          Timestamp             ← heartbeat every 30s
  └── lastMessageSeen:   Timestamp             ← read receipt anchor

referralCodes/{CODE}
  └── active:    boolean
```

---

## 📁 Project Structure

```
squad-chat/
├── public/
│   ├── firebase-messaging-sw.js   ← FCM background push service worker
│   └── icons/
│       ├── icon-192.png
│       ├── icon-512.png
│       └── apple-touch-icon.png
│
├── src/
│   ├── firebase.js                ← Firebase app init (Auth, Firestore, Storage, FCM)
│   ├── main.jsx
│   ├── App.jsx                    ← Auth gate + whitelist check
│   ├── index.css                  ← Global dark theme + animations
│   │
│   ├── components/
│   │   ├── Chat.jsx               ← Main chat view (messages, input, header)
│   │   ├── Message.jsx            ← Bubble with reactions, reply, read receipt
│   │   ├── Login.jsx              ← Sign in / sign up with referral code
│   │   ├── VoiceRecorder.jsx      ← Record → preview → send flow
│   │   ├── VoiceMessage.jsx       ← Playback with waveform + seek
│   │   ├── ImageUpload.jsx        ← Upload with circular progress
│   │   ├── ReactionPicker.jsx     ← 8-emoji popup picker
│   │   ├── ReplyPreview.jsx       ← Reply banner above input
│   │   └── NotificationToast.jsx  ← In-app FCM foreground banner
│   │
│   └── hooks/
│       ├── useFCM.js              ← FCM token registration + foreground handler
│       ├── usePresence.js         ← Online status + read receipt tracking
│       └── useVoiceRecorder.js    ← MediaRecorder wrapper
│
├── functions/
│   ├── index.js                   ← Cloud Function: send push on new message
│   └── package.json
│
├── firestore.rules                ← Security rules
├── storage.rules
├── firebase.json                  ← Hosting + functions + rules config
├── vite.config.js                 ← Vite + PWA plugin
└── package.json
```

---

## ⚡ Quick Start

### Prerequisites

```bash
node --version   # >= 18
npm --version    # >= 9
```

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/squad-chat.git
cd squad-chat
npm install
```

### 2. Create Firebase Project

1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project**
2. Enable **Authentication** → Email/Password
3. Create **Firestore Database** → Production mode
4. Enable **Storage**
5. **Project Settings → Your apps → Web** → copy `firebaseConfig`
6. **Project Settings → Cloud Messaging → Web Push certificates** → generate VAPID key

### 3. Configure Environment

Edit `src/firebase.js` — replace all `YOUR_*` values:

```js
const firebaseConfig = {
  apiKey:            'AIzaSy...',
  authDomain:        'your-project.firebaseapp.com',
  projectId:         'your-project',
  storageBucket:     'your-project.appspot.com',
  messagingSenderId: '123456789',
  appId:             '1:123456789:web:abc123'
}
```

Edit `src/hooks/useFCM.js`:

```js
const VAPID_KEY = 'BHxyz...'   // your Web Push certificate key pair
```

Edit `public/firebase-messaging-sw.js` — paste the same `firebaseConfig`.

### 4. Deploy Firestore Rules

Firebase Console → **Firestore → Rules** → paste contents of `firestore.rules` → **Publish**

Firebase Console → **Storage → Rules** → paste contents of `storage.rules` → **Publish**

### 5. Create Referral Codes

Firebase Console → **Firestore → Data** → New collection: `referralCodes`

| Document ID | Fields |
|---|---|
| `SQUAD2025` | `active: true` |
| `HOMIES24` | `active: true` |

Share these codes privately with friends.

### 6. Run Locally

```bash
npm run dev
# → http://localhost:5173
```

> **Note:** Push notifications require HTTPS. Use the deployed URL for testing FCM.

---

## 🚀 Deployment

### Deploy Frontend + Rules

```bash
npm run build

firebase init hosting   # first time only
# public dir: dist | SPA: yes | overwrite index.html: no

firebase deploy --only hosting,firestore:rules,storage
```

### Deploy Cloud Functions (Push Notifications)

> Requires **Blaze (pay-as-you-go)** plan. Free tier covers ~2M invocations/month — effectively free for a friend group.

```bash
cd functions && npm install && cd ..
firebase deploy --only functions
```

Your app will be live at `https://your-project.web.app` 🎉

---

## 📱 Installing as PWA

### Android
Chrome → **⋮ menu → Add to Home Screen → Install**

### iOS
Safari → **Share button → Add to Home Screen → Add**

> iOS 16.4+ required for push notifications on PWA.

---

## 🔒 Security

### Firestore Rules Summary

| Collection | Read | Write |
|---|---|---|
| `messages` | Whitelisted members only | Own messages only; reactions field only for updates |
| `allowedUsers` | Own doc only | Own doc (fcmToken update only); create via referral |
| `presence` | Whitelisted members | Own doc only |
| `referralCodes` | Public (unauthenticated) | Never (admin only) |

### How the Invite Gate Works

```
User enters referral code
        ↓
Check referralCodes/{CODE}.active === true
        ↓
Create Firebase Auth account
        ↓
Auto-write allowedUsers/{uid} doc
        ↓
Sign out → show success screen
        ↓
User signs in → passes whitelist gate → enters chat
```

Non-whitelisted accounts are detected in `App.jsx` on every auth state change and immediately signed out with the Denied screen showing their UID for the admin to review.

---

## 💡 Feature Deep Dives

### Push Notifications Flow

```
1. User opens app → useFCM requests permission
2. FCM token saved to allowedUsers/{uid}.fcmToken
3. Any squad member sends a message
4. Firestore onCreate trigger fires Cloud Function
5. Function reads all fcmTokens from allowedUsers (excluding sender)
6. messaging.sendEachForMulticast() delivers to all devices
7. Foreground: NotificationToast banner in-app
8. Background/locked: System push notification via firebase-messaging-sw.js
9. Invalid tokens auto-cleaned from Firestore
```

### Read Receipts Flow

```
1. Each user writes lastMessageSeen timestamp to presence/{uid} on every render
2. Message component checks: any other member's lastMessageSeen >= message.createdAt?
3. Yes → blue double-tick  |  No → grey single tick
```

### Voice Message Flow

```
MediaRecorder API → webm/ogg/m4a blob
        ↓
uploadBytesResumable → Firebase Storage
        ↓
Download URL saved in messages/{msgId}.voiceUrl
        ↓
VoiceMessage component: Web Audio API playback
+ animated waveform bars + seek-by-click
```

---

## 🧱 Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| UI Framework | React 18 + Vite 5 | Component rendering, HMR |
| Styling | Inline styles + CSS variables | Dark theme, zero bundle overhead |
| Fonts | Outfit + Manrope (Google Fonts) | Display + body typography |
| Database | Firebase Firestore | Real-time messages + presence |
| Auth | Firebase Authentication | Email/password sign-in |
| File Storage | Firebase Storage | Images + voice messages |
| Push | Firebase Cloud Messaging | Background notifications |
| Functions | Firebase Cloud Functions v1 (Node 18) | Server-side push trigger |
| PWA | vite-plugin-pwa + Workbox | Offline cache, installable |
| Hosting | Firebase Hosting | CDN-backed HTTPS deployment |

---

## 📊 Firebase Free Tier Usage

| Resource | Free Limit | Typical Usage (10 friends) |
|---|---|---|
| Firestore reads | 50,000 / day | ~5,000 / day |
| Firestore writes | 20,000 / day | ~1,000 / day |
| Storage | 5 GB | < 1 GB |
| Functions invocations | 2,000,000 / month | < 10,000 / month |
| FCM | Unlimited | — |
| Hosting bandwidth | 360 MB / day | < 50 MB / day |

---

## 🛠️ Troubleshooting

| Problem | Fix |
|---|---|
| `Missing or insufficient permissions` | Publish Firestore rules in Firebase Console |
| `Invalid referral code` | Create document in `referralCodes` collection with `active: true` |
| FCM token not saving | Must be on HTTPS. Check VAPID key is set in `useFCM.js` |
| Push not received on iOS | Requires iOS 16.4+ and app installed as PWA via Safari |
| Functions deploy fails (Eventarc) | Wait 5 min, retry. First-time permission propagation delay |
| Functions deploy fails (Node version) | Ensure `"engines": { "node": "18" }` in `functions/package.json` |
| Voice recording fails | Grant microphone permission in browser settings |
| Success screen flashes on signup | Ensure `isSigningUp` flag is imported correctly in `App.jsx` |

---

## 📄 License

MIT © 2025 — built with ❤️ for the squad.

---

<div align="center">
  <sub>Built with React · Firebase · Vite · PWA</sub>
</div>