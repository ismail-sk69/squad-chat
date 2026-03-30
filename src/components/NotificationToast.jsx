// src/components/NotificationToast.jsx
import { useState, useEffect } from 'react'

export default function NotificationToast() {
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const handler = (e) => {
      setToast(e.detail)
      // Auto-dismiss after 4s
      setTimeout(() => setToast(null), 4000)
    }
    window.addEventListener('fcm-foreground', handler)
    return () => window.removeEventListener('fcm-foreground', handler)
  }, [])

  if (!toast) return null

  return (
    <div
      className="fade-up"
      style={{
        position: 'fixed', top: 'max(16px, env(safe-area-inset-top))',
        left: '50%', transform: 'translateX(-50%)',
        background: '#1f1f1f', border: '1px solid #2c2c2c',
        borderRadius: 14, padding: '12px 16px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        zIndex: 9999, maxWidth: 320, width: 'calc(100vw - 32px)',
        display: 'flex', gap: 10, alignItems: 'flex-start'
      }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: 10, flexShrink: 0,
        background: 'linear-gradient(135deg, #5b8dee, #ee5b9b)',
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
        </svg>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: '#f2f2f2', marginBottom: 2 }}>{toast.title}</p>
        {toast.body && <p style={{ fontSize: 12, color: '#a0a0a0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{toast.body}</p>}
      </div>
      <button onClick={() => setToast(null)} style={{ color: '#585858', flexShrink: 0, fontSize: 14 }}>✕</button>
    </div>
  )
}
