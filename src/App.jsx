// src/App.jsx
import { useState, useEffect, useRef } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import Login, { isSigningUp } from './components/Login'
import Chat from './components/Chat'

function Spinner() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100dvh', flexDirection:'column', gap:16, background:'#0d0d0d' }}>
      <div style={{ width:44, height:44, borderRadius:'50%', border:'3px solid #2c2c2c', borderTop:'3px solid #5b8dee', animation:'spin 0.75s linear infinite' }} />
      <span style={{ color:'#585858', fontSize:13, fontFamily:'Manrope, sans-serif', letterSpacing:'0.05em' }}>LOADING</span>
    </div>
  )
}

function Denied({ uid }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100dvh', flexDirection:'column', gap:16, padding:32, background:'#0d0d0d', textAlign:'center' }}>
      <div style={{ fontSize:52 }}>🔒</div>
      <h2 style={{ fontFamily:'Outfit, sans-serif', fontSize:22, color:'#f2f2f2', fontWeight:600 }}>Not on the list</h2>
      <p style={{ color:'#585858', fontSize:14, maxWidth:280, lineHeight:1.6 }}>
        Your account hasn't been approved. Ask the squad admin to add you.
      </p>
      {uid && (
        <div style={{ fontSize:13, wordBreak:'break-all', background:'#181818', padding:'8px 14px', borderRadius:8 }}>
          <span style={{ color:'#a0a0a0' }}>Your UID: </span>
          <span style={{ color:'#5b8dee' }}>{uid}</span>
        </div>
      )}
      <button onClick={() => auth.signOut()} style={{ marginTop:8, padding:'11px 28px', background:'#1f1f1f', color:'#a0a0a0', borderRadius:12, fontSize:14, border:'1px solid #2c2c2c', fontFamily:'Manrope, sans-serif', cursor:'pointer' }}>
        Sign out
      </button>
    </div>
  )
}

export default function App() {
  const [appUser,   setAppUser]   = useState(null)
  const [checking,  setChecking]  = useState(true)
  const [deniedUid, setDeniedUid] = useState(null)
  const processingRef = useRef(false)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      // Skip entirely during signup flow — Login.jsx manages its own state
      if (isSigningUp) return
      if (processingRef.current) return
      processingRef.current = true

      if (!firebaseUser) {
        setAppUser(false)
        setDeniedUid(null)
        setChecking(false)
        processingRef.current = false
        return
      }

      try {
        const snap = await getDoc(doc(db, 'allowedUsers', firebaseUser.uid))
        if (snap.exists()) {
          const data = snap.data()
          await setDoc(doc(db, 'presence', firebaseUser.uid),
            { lastSeen: serverTimestamp(), uid: firebaseUser.uid, name: data.name || firebaseUser.email },
            { merge: true }
          )
          setDeniedUid(null)
          setAppUser({
            uid:         firebaseUser.uid,
            email:       firebaseUser.email,
            displayName: data.name || firebaseUser.email.split('@')[0],
            avatar:      data.avatar || null,
            fcmToken:    data.fcmToken || null
          })
        } else {
          setDeniedUid(firebaseUser.uid)
          setAppUser(false)
          await auth.signOut()
        }
      } catch (err) {
        console.error('Auth check error:', err)
        setAppUser(false)
        setDeniedUid(null)
        await auth.signOut()
      }

      setChecking(false)
      processingRef.current = false
    })
    return unsub
  }, [])

  if (checking)               return <Spinner />
  if (deniedUid)              return <Denied uid={deniedUid} />
  if (appUser && appUser.uid) return <Chat user={appUser} />
  return <Login />
}