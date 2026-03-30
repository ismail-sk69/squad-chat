// src/components/VoiceRecorder.jsx
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../firebase'
import { useState } from 'react'

function formatDuration(s) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
}

export default function VoiceRecorder({ onSend, onCancel, disabled }) {
  const { recording, duration, audioBlob, audioUrl, error, start, stop, cancel, reset } = useVoiceRecorder()
  const [uploading, setUploading] = useState(false)
  const [progress,  setProgress]  = useState(0)

  const handleSend = async () => {
    if (!audioBlob) return
    setUploading(true)
    try {
      const ext = audioBlob.type.includes('ogg') ? 'ogg' : audioBlob.type.includes('mp4') ? 'm4a' : 'webm'
      const path = `voice-messages/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const storageRef = ref(storage, path)
      const task = uploadBytesResumable(storageRef, audioBlob, { contentType: audioBlob.type })

      await new Promise((resolve, reject) => {
        task.on(
          'state_changed',
          (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
          reject,
          resolve
        )
      })
      const url = await getDownloadURL(task.snapshot.ref)
      onSend({ voiceUrl: url, duration })
      reset()
    } catch (err) {
      console.error('Voice upload failed:', err)
    }
    setUploading(false)
  }

  const handleCancel = () => {
    cancel()
    onCancel()
  }

  // --- RECORDING STATE ---
  if (recording) {
    return (
      <div style={s.wrap}>
        <button onClick={handleCancel} style={s.cancelBtn} title="Cancel">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>

        <div style={s.recordingIndicator}>
          <div style={s.redDot} />
          <span style={s.timer}>{formatDuration(duration)}</span>
        </div>

        {/* Animated waveform bars */}
        <div style={s.liveBars}>
          {Array.from({ length: 16 }).map((_, i) => (
            <div
              key={i}
              style={{
                ...s.bar,
                animationDuration: `${0.5 + (i % 4) * 0.15}s`,
                animationDelay: `${i * 0.05}s`
              }}
            />
          ))}
        </div>

        <button onClick={stop} style={s.stopBtn} title="Stop recording">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="4" y="4" width="16" height="16" rx="2"/>
          </svg>
        </button>
      </div>
    )
  }

  // --- PREVIEW STATE ---
  if (audioBlob && audioUrl) {
    return (
      <div style={s.wrap}>
        <button onClick={handleCancel} style={s.cancelBtn} title="Discard">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
          </svg>
        </button>

        <audio controls src={audioUrl} style={{ flex: 1, height: 32, minWidth: 0 }} />

        <span style={{ fontSize: 11, color: '#a0a0a0', flexShrink: 0 }}>{formatDuration(duration)}s</span>

        <button
          onClick={handleSend}
          disabled={uploading}
          style={{ ...s.sendVoiceBtn, opacity: uploading ? 0.6 : 1 }}
          title="Send voice message"
        >
          {uploading ? (
            <span style={{ fontSize: 10, color: '#fff', fontWeight: 700 }}>{progress}%</span>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          )}
        </button>
      </div>
    )
  }

  // --- IDLE / ERROR STATE (start button rendered by parent) ---
  if (error) {
    return (
      <div style={s.wrap}>
        <span style={{ fontSize: 12, color: '#ee5b5b', flex: 1 }}>{error}</span>
        <button onClick={onCancel} style={s.cancelBtn}>✕</button>
      </div>
    )
  }

  // Trigger start immediately when component mounts (parent shows this component on mic press)
  return null
}

const s = {
  wrap: {
    display: 'flex', alignItems: 'center', gap: 10,
    flex: 1, padding: '0 4px'
  },
  cancelBtn: {
    color: '#ee5b5b', width: 32, height: 32, borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(238,91,91,0.1)', flexShrink: 0
  },
  recordingIndicator: {
    display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0
  },
  redDot: {
    width: 8, height: 8, borderRadius: '50%', background: '#ee5b5b',
    animation: 'recordPulse 1.2s ease-in-out infinite'
  },
  timer: {
    fontFamily: 'Outfit, sans-serif', fontSize: 15,
    fontWeight: 600, color: '#f2f2f2', minWidth: 36
  },
  liveBars: {
    flex: 1, display: 'flex', alignItems: 'center', gap: 2, height: 28
  },
  bar: {
    flex: 1, background: '#5b8dee', borderRadius: 2, height: '100%',
    animation: 'waveform 0.5s ease-in-out infinite',
    transformOrigin: 'center'
  },
  stopBtn: {
    width: 36, height: 36, borderRadius: '50%',
    background: '#ee5b5b', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  sendVoiceBtn: {
    width: 36, height: 36, borderRadius: '50%',
    background: 'linear-gradient(135deg, #5b8dee, #ee5b9b)',
    color: '#fff', display: 'flex', alignItems: 'center',
    justifyContent: 'center', flexShrink: 0
  }
}
