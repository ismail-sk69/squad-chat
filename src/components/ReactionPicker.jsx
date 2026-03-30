// src/components/ReactionPicker.jsx
import { useEffect, useRef } from 'react'

const REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍', '🔥', '🎉']

export default function ReactionPicker({ onSelect, onClose, position }) {
  const ref = useRef(null)

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    const timer = setTimeout(() => document.addEventListener('pointerdown', handler), 50)
    return () => { clearTimeout(timer); document.removeEventListener('pointerdown', handler) }
  }, [onClose])

  return (
    <div
      ref={ref}
      className="scale-in"
      style={{
        position: 'absolute',
        bottom: '100%',
        ...(position === 'right' ? { right: 0 } : { left: 0 }),
        marginBottom: 6,
        background: '#1f1f1f',
        border: '1px solid #2c2c2c',
        borderRadius: 28,
        padding: '6px 8px',
        display: 'flex', gap: 4,
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        zIndex: 50,
        whiteSpace: 'nowrap'
      }}
    >
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          onClick={() => { onSelect(emoji); onClose() }}
          style={{
            fontSize: 20, width: 36, height: 36, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background 0.15s, transform 0.1s',
            background: 'transparent'
          }}
          onMouseEnter={e => e.currentTarget.style.background = '#2c2c2c'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}
