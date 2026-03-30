// src/components/Login.jsx
import { useState } from 'react'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'

const ERROR_MAP = {
  'auth/user-not-found':         'No account found with this email.',
  'auth/wrong-password':         'Incorrect password.',
  'auth/email-already-in-use':   'This email is already registered.',
  'auth/weak-password':          'Password must be at least 6 characters.',
  'auth/invalid-email':          'Please enter a valid email address.',
  'auth/invalid-credential':     'Wrong email or password.',
  'auth/too-many-requests':      'Too many attempts. Please try again later.',
  'auth/network-request-failed': 'Network error. Check your connection.'
}

// Global flag — tells App.jsx to ignore onAuthStateChanged during signup
export let isSigningUp = false

export default function Login() {
  const [view,        setView]        = useState('signin')
  const [email,       setEmail]       = useState('')
  const [password,    setPassword]    = useState('')
  const [name,        setName]        = useState('')
  const [refCode,     setRefCode]     = useState('')
  const [showPass,    setShowPass]    = useState(false)
  const [error,       setError]       = useState('')
  const [loading,     setLoading]     = useState(false)
  const [successName, setSuccessName] = useState('')

  const handleSignIn = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (err) {
      setError(ERROR_MAP[err.code] || err.message)
      setLoading(false)
    }
    // don't setLoading(false) on success — App.jsx takes over
  }

  const handleSignUp = async (e) => {
    e.preventDefault()
    setError('')
    if (!name.trim())   { setError('Please enter your name.'); return }
    if (!refCode.trim()) { setError('Please enter a referral code.'); return }

    setLoading(true)
    try {
      // 1. Validate referral code BEFORE creating auth account (user is not logged in yet)
      const codeSnap = await getDoc(doc(db, 'referralCodes', refCode.trim().toUpperCase()))
      if (!codeSnap.exists()) {
        setError('Invalid referral code.')
        setLoading(false)
        return
      }
      if (codeSnap.data().active === false) {
        setError('This referral code has been disabled.')
        setLoading(false)
        return
      }

      // 2. Block App.jsx listener BEFORE creating account
      isSigningUp = true

      // 3. Create auth account
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
      const uid  = cred.user.uid

      // 4. Write allowedUsers doc immediately while still authenticated
      await setDoc(doc(db, 'allowedUsers', uid), {
        name:      name.trim(),
        email:     email.trim(),
        joinedAt:  new Date().toISOString(),
        addedVia:  'referral',
        refCode:   refCode.trim().toUpperCase()
      })

      // 5. Sign out
      await signOut(auth)

      // 6. Now safe to unblock and show success
      isSigningUp = false
      setSuccessName(name.trim())
      setView('success')
    } catch (err) {
      isSigningUp = false
      if (auth.currentUser) await auth.currentUser.delete().catch(() => {})
      setError(ERROR_MAP[err.code] || err.message)
    }
    setLoading(false)
  }

  // ── SUCCESS ───────────────────────────────────────────────────────────────
  if (view === 'success') {
    return (
      <div style={s.page}>
        <div style={s.grain} />
        <div className="scale-in" style={s.card}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
          <h2 style={{ ...s.title, fontSize: 22, marginBottom: 8 }}>Welcome, {successName}!</h2>
          <p style={{ color: '#8a8a8a', fontSize: 14, lineHeight: 1.6, marginBottom: 32 }}>
            Your account is ready. Sign in below to join the squad.
          </p>
          <button style={s.btn} onClick={() => {
            setView('signin'); setPassword(''); setRefCode(''); setName(''); setError('')
          }}>
            Go to Sign In →
          </button>
        </div>
      </div>
    )
  }

  // ── SIGN UP ───────────────────────────────────────────────────────────────
  if (view === 'signup') {
    return (
      <div style={s.page}>
        <div style={s.grain} />
        <div className="fade-up" style={s.card}>
          <div style={s.logoWrap}><div style={s.logoIcon}><ChatIcon /></div></div>
          <h1 style={s.title}>Join the Squad</h1>
          <p style={s.sub}>You'll need a referral code from a member.</p>
          <form onSubmit={handleSignUp} style={s.form}>
            <Field label="Your Name">
              <input style={s.input} type="text" placeholder="What should we call you?"
                value={name} onChange={e => setName(e.target.value)} required autoComplete="name" />
            </Field>
            <Field label="Email">
              <input style={s.input} type="email" placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Password">
              <div style={s.passwordWrap}>
                <input style={s.passwordInput} type={showPass ? 'text' : 'password'}
                  placeholder="Min. 6 characters" value={password}
                  onChange={e => setPassword(e.target.value)} required autoComplete="new-password" />
                <EyeBtn show={showPass} toggle={() => setShowPass(v => !v)} eyeBtn={s.eyeBtn} />
              </div>
            </Field>
            <Field label="Referral Code">
              <input style={{ ...s.input, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 600 }}
                type="text" placeholder="e.g. SQUAD2025"
                value={refCode} onChange={e => setRefCode(e.target.value.toUpperCase())}
                required autoComplete="off" maxLength={20} />
            </Field>
            {error && <ErrorBox msg={error} />}
            <button style={{ ...s.btn, opacity: loading ? 0.6 : 1 }} disabled={loading}>
              {loading ? <Spinner16 /> : 'Create Account'}
            </button>
          </form>
          <button style={s.toggleBtn} onClick={() => { setView('signin'); setError('') }}>
            Already have an account? Sign in →
          </button>
        </div>
      </div>
    )
  }

  // ── SIGN IN ───────────────────────────────────────────────────────────────
  return (
    <div style={s.page}>
      <div style={s.grain} />
      <div className="fade-up" style={s.card}>
        <div style={s.logoWrap}><div style={s.logoIcon}><ChatIcon /></div></div>
        <h1 style={s.title}>Squad Chat</h1>
        <p style={s.sub}>Private. Encrypted. Just us.</p>
        <form onSubmit={handleSignIn} style={s.form}>
          <Field label="Email">
            <input style={s.input} type="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
          </Field>
          <Field label="Password">
            <div style={s.passwordWrap}>
              <input style={s.passwordInput} type={showPass ? 'text' : 'password'}
                placeholder="••••••••" value={password}
                onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
              <EyeBtn show={showPass} toggle={() => setShowPass(v => !v)} eyeBtn={s.eyeBtn} />
            </div>
          </Field>
          {error && <ErrorBox msg={error} />}
          <button style={{ ...s.btn, opacity: loading ? 0.6 : 1 }} disabled={loading}>
            {loading ? <Spinner16 /> : 'Sign In'}
          </button>
        </form>
        <button style={s.toggleBtn} onClick={() => { setView('signup'); setError('') }}>
          Don't have an account? Sign up →
        </button>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 11, fontWeight: 600, color: '#8a8a8a', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</label>
      {children}
    </div>
  )
}
function EyeBtn({ show, toggle, eyeBtn }) {
  return (
    <button type="button" onClick={toggle} style={eyeBtn}>
      {show
        ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22"/></svg>
        : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      }
    </button>
  )
}
function ErrorBox({ msg }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'rgba(238,91,91,0.07)', borderRadius: 10, border: '1px solid rgba(238,91,91,0.2)' }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ee5b5b" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <span style={{ color: '#ee5b5b', fontSize: 13 }}>{msg}</span>
    </div>
  )
}
function Spinner16() {
  return <div style={{ width: 18, height: 18, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', animation: 'spin 0.75s linear infinite' }} />
}
function ChatIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" fill="url(#lg2)" stroke="none"/>
      <defs><linearGradient id="lg2" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5b8dee"/><stop offset="100%" stopColor="#ee5b9b"/>
      </linearGradient></defs>
    </svg>
  )
}

const s = {
  page: { display:'flex', alignItems:'center', justifyContent:'center', height:'100dvh', padding:24, background:'#0d0d0d', position:'relative', overflow:'hidden' },
  grain: { position:'absolute', inset:0, opacity:0.03, pointerEvents:'none', backgroundImage:'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\'/%3E%3C/svg%3E")' },
  card: { width:'100%', maxWidth:380, textAlign:'center', position:'relative', zIndex:1 },
  logoWrap: { display:'flex', justifyContent:'center', marginBottom:20 },
  logoIcon: { width:60, height:60, borderRadius:18, background:'#161616', border:'1px solid #2c2c2c', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 40px rgba(91,141,238,0.15)' },
  title: { fontFamily:'Outfit, sans-serif', fontSize:26, fontWeight:700, color:'#f2f2f2', marginBottom:6, letterSpacing:'-0.02em' },
  sub: { color:'#8a8a8a', fontSize:13, marginBottom:32, letterSpacing:'0.02em' },
  form: { display:'flex', flexDirection:'column', gap:14, textAlign:'left' },
  input: { background:'#1c1c1c', border:'1px solid #333', borderRadius:12, padding:'13px 14px', color:'#f2f2f2', fontSize:15, width:'92%', transition:'border-color 0.2s', colorScheme:'dark', WebkitTextFillColor:'#f2f2f2' },
  passwordWrap: { position:'relative', display:'flex', alignItems:'center' },
  passwordInput: { background:'#1c1c1c', border:'1px solid #333', borderRadius:12, padding:'13px 44px 13px 14px', color:'#f2f2f2', fontSize:15, width:'100%', transition:'border-color 0.2s', colorScheme:'dark', WebkitTextFillColor:'#f2f2f2' },
  eyeBtn: { position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#6a6a6a', padding:4, display:'flex', alignItems:'center', justifyContent:'center', background:'none', border:'none', cursor:'pointer', lineHeight:0 },
  btn: { background:'linear-gradient(135deg, #5b8dee, #ee5b9b)', color:'#fff', borderRadius:12, padding:'14px', fontSize:15, fontWeight:600, marginTop:4, fontFamily:'Outfit, sans-serif', display:'flex', alignItems:'center', justifyContent:'center', gap:8, border:'none', cursor:'pointer', width:'100%', letterSpacing:'-0.01em', transition:'opacity 0.2s, transform 0.1s' },
  toggleBtn: { color:'#9a9a9a', fontSize:13, marginTop:24, display:'block', width:'100%', textAlign:'center', background:'none', border:'none', cursor:'pointer', fontFamily:'Manrope, sans-serif', padding:'8px 0', transition:'color 0.2s' }
}