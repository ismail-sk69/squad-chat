// src/components/ReplyPreview.jsx
export default function ReplyPreview({ replyTo, onCancel }) {
  if (!replyTo) return null

  const preview =
    replyTo.type === 'voice' ? '🎤 Voice message' :
    replyTo.type === 'image' ? '🖼️ Image' :
    replyTo.text

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '8px 16px',
      background: '#161616',
      borderTop: '1px solid #2c2c2c',
      borderLeft: '3px solid #5b8dee',
      animation: 'fadeUp 0.2s ease forwards'
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 11, color: '#5b8dee', fontWeight: 600, marginBottom: 2 }}>
          Replying to {replyTo.userName}
        </p>
        <p style={{
          fontSize: 12, color: '#a0a0a0',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
        }}>
          {preview}
        </p>
      </div>
      <button
        onClick={onCancel}
        style={{ color: '#585858', padding: 4, fontSize: 16, flexShrink: 0 }}
        title="Cancel reply"
      >
        ✕
      </button>
    </div>
  )
}
