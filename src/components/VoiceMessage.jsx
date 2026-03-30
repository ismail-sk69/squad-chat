// src/components/VoiceMessage.jsx
import { useState, useRef, useEffect } from 'react'

function formatTime(secs) {
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function VoiceMessage({ url, duration: totalDuration, isMe }) {
  const [playing,  setPlaying]  = useState(false)
  const [current,  setCurrent]  = useState(0)
  const [duration, setDuration] = useState(totalDuration || 0)
  const [loaded,   setLoaded]   = useState(false)
  const audioRef = useRef(null)

  useEffect(() => {
    const audio = new Audio(url)
    audioRef.current = audio

    audio.onloadedmetadata = () => {
      if (isFinite(audio.duration)) {
        setDuration(Math.ceil(audio.duration))
      }
      setLoaded(true)
    }
    audio.ontimeupdate = () => setCurrent(audio.currentTime)
    audio.onended = () => { setPlaying(false); setCurrent(0) }
    audio.onerror  = () => setLoaded(false)

    return () => {
      audio.pause()
      audio.src = ''
    }
  }, [url])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      audio.play().then(() => setPlaying(true)).catch(console.error)
    }
  }

  const handleSeek = (e) => {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect  = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    audio.currentTime = ratio * duration
    setCurrent(audio.currentTime)
  }

  const progress = duration ? current / duration : 0
  const barCount = 24

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '10px 14px', minWidth: 200, maxWidth: 260
    }}>
      {/* Play / pause button */}
      <button
        onClick={togglePlay}
        disabled={!loaded}
        style={{
          width: 36, height: 36, borderRadius: '50%',
          background: isMe ? 'rgba(255,255,255,0.15)' : 'rgba(91,141,238,0.15)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, opacity: loaded ? 1 : 0.4
        }}
      >
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#f2f2f2' }}>
            <rect x="6" y="4" width="4" height="16" rx="1"/>
            <rect x="14" y="4" width="4" height="16" rx="1"/>
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#f2f2f2', marginLeft: 2 }}>
            <polygon points="5,3 19,12 5,21"/>
          </svg>
        )}
      </button>

      {/* Waveform bars + seek */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div
          onClick={handleSeek}
          style={{
            display: 'flex', alignItems: 'center', gap: 2,
            height: 28, cursor: 'pointer', userSelect: 'none'
          }}
        >
          {Array.from({ length: barCount }).map((_, i) => {
            const pct = i / barCount
            const filled = pct <= progress
            // Vary bar heights for a waveform look
            const heights = [0.4,0.6,0.8,0.5,1,0.7,0.9,0.5,0.6,0.8,0.4,0.9,0.7,0.5,1,0.6,0.8,0.4,0.7,0.9,0.5,0.6,0.8,0.5]
            const h = (heights[i % heights.length] || 0.6) * 24

            return (
              <div
                key={i}
                style={{
                  flex: 1, height: h,
                  borderRadius: 2,
                  background: filled
                    ? (isMe ? 'rgba(255,255,255,0.8)' : '#5b8dee')
                    : (isMe ? 'rgba(255,255,255,0.2)' : '#2c2c2c'),
                  transition: 'background 0.1s',
                  ...(playing && !filled ? { animation: `waveform ${0.6 + (i % 3) * 0.2}s ease-in-out infinite`, animationDelay: `${i * 0.03}s` } : {})
                }}
              />
            )
          })}
        </div>

        {/* Time */}
        <span style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.5)' : '#585858' }}>
          {playing || current > 0 ? formatTime(current) : formatTime(duration)}
        </span>
      </div>
    </div>
  )
}
