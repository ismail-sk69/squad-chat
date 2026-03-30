// src/components/Message.jsx
import { useState, useRef } from 'react'
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore'
import { db } from '../firebase'
import VoiceMessage from './VoiceMessage'
import ReactionPicker from './ReactionPicker'

function formatTime(ts) {
  if (!ts?.toDate) return ''
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function Avatar({ name, size = 28 }) {
  const colors = ['#5b8dee','#ee5b9b','#5beeb0','#eeb85b','#9b5bee','#ee5b5b']
  const color  = colors[(name?.charCodeAt(0) || 0) % colors.length]
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: color, display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: size * 0.38, fontWeight: 700,
      color: '#fff', fontFamily: 'Outfit, sans-serif'
    }}>
      {name?.[0]?.toUpperCase() || '?'}
    </div>
  )
}

// Aggregate reactions: { '❤️': ['uid1','uid2'], '👍': ['uid3'] }
function aggregateReactions(reactions = []) {
  const map = {}
  reactions.forEach(({ emoji, uid }) => {
    if (!map[emoji]) map[emoji] = []
    map[emoji].push(uid)
  })
  return map
}

export default function Message({
  msg, isMe, showAvatar, showName,
  onReply, currentUser, readByOthers
}) {
  const [showPicker, setShowPicker] = useState(false)
  const [imgLoaded,  setImgLoaded]  = useState(false)
  const [imgError,   setImgError]   = useState(false)
  const holdTimer = useRef(null)

  const msgRef = doc(db, 'messages', msg.id)

  // Add or toggle reaction
  const handleReaction = async (emoji) => {
    const existing = (msg.reactions || []).find(r => r.uid === currentUser.uid && r.emoji === emoji)
    if (existing) {
      await updateDoc(msgRef, { reactions: arrayRemove(existing) })
    } else {
      // Remove any previous reaction from this user first
      const mine = (msg.reactions || []).filter(r => r.uid === currentUser.uid)
      let ops = updateDoc(msgRef, {
        reactions: arrayUnion({ emoji, uid: currentUser.uid, name: currentUser.displayName })
      })
      if (mine.length > 0) {
        // Remove old ones then add new (chain)
        await updateDoc(msgRef, {
          reactions: (msg.reactions || []).filter(r => r.uid !== currentUser.uid)
        })
      }
      await updateDoc(msgRef, {
        reactions: arrayUnion({ emoji, uid: currentUser.uid, name: currentUser.displayName })
      })
    }
  }

  // Long-press on mobile to open reaction picker
  const handleTouchStart = () => {
    holdTimer.current = setTimeout(() => setShowPicker(true), 500)
  }
  const handleTouchEnd = () => clearTimeout(holdTimer.current)

  const reactionMap = aggregateReactions(msg.reactions)
  const hasReactions = Object.keys(reactionMap).length > 0

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isMe ? 'row-reverse' : 'row',
        alignItems: 'flex-end',
        gap: 8,
        marginBottom: showAvatar ? 12 : 2,
        paddingInline: 4,
        animation: 'fadeUp 0.25s ease forwards',
        position: 'relative'
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchEnd}
    >
      {/* Avatar */}
      <div style={{ visibility: showAvatar ? 'visible' : 'hidden', flexShrink: 0 }}>
        <Avatar name={msg.userName} />
      </div>

      {/* Bubble + meta */}
      <div style={{
        maxWidth: '72%', display: 'flex', flexDirection: 'column',
        alignItems: isMe ? 'flex-end' : 'flex-start', gap: 2,
        position: 'relative'
      }}>
        {/* Sender name */}
        {showName && !isMe && (
          <span style={{ fontSize: 11, color: '#5b8dee', paddingInline: 4, fontWeight: 600 }}>
            {msg.userName}
          </span>
        )}

        {/* Reply preview */}
        {msg.replyTo && (
          <div style={{
            background: isMe ? 'rgba(255,255,255,0.07)' : '#272727',
            borderLeft: `3px solid ${isMe ? 'rgba(255,255,255,0.3)' : '#5b8dee'}`,
            borderRadius: '8px 8px 0 0',
            padding: '6px 10px', fontSize: 12, color: '#a0a0a0',
            maxWidth: '100%', width: '100%'
          }}>
            <span style={{ color: isMe ? 'rgba(255,255,255,0.6)' : '#5b8dee', fontWeight: 600, fontSize: 11 }}>
              {msg.replyTo.userName}
            </span>
            <p style={{ marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {msg.replyTo.type === 'voice'  ? '🎤 Voice message' :
               msg.replyTo.type === 'image'  ? '🖼️ Image' :
               msg.replyTo.text}
            </p>
          </div>
        )}

        {/* Bubble */}
        <div
          style={{
            background: isMe ? '#1e3a6e' : '#1f1f1f',
            borderRadius: isMe
              ? (msg.replyTo ? '4px 18px 18px 18px' : '18px 4px 18px 18px')
              : (msg.replyTo ? '18px 4px 18px 18px' : '4px 18px 18px 18px'),
            overflow: 'hidden',
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
            cursor: 'default',
            position: 'relative'
          }}
          onDoubleClick={() => setShowPicker(v => !v)}
        >
          {/* Image */}
          {msg.type === 'image' && msg.imageUrl && (
            <>
              {!imgLoaded && !imgError && (
                <div style={{ width: 220, height: 160, background: '#272727', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid #2c2c2c', borderTop: '2px solid #5b8dee', animation: 'spin 0.75s linear infinite' }} />
                </div>
              )}
              {!imgError && (
                <img
                  src={msg.imageUrl}
                  alt="shared"
                  onLoad={() => setImgLoaded(true)}
                  onError={() => setImgError(true)}
                  style={{ maxWidth: 240, maxHeight: 320, objectFit: 'cover', display: imgLoaded ? 'block' : 'none' }}
                />
              )}
              {imgError && (
                <div style={{ padding: '12px 16px', color: '#585858', fontSize: 13 }}>Failed to load image</div>
              )}
            </>
          )}

          {/* Voice */}
          {msg.type === 'voice' && msg.voiceUrl && (
            <VoiceMessage url={msg.voiceUrl} duration={msg.duration} isMe={isMe} />
          )}

          {/* Text */}
          {msg.type === 'text' && (
            <p style={{
              padding: '10px 14px', fontSize: 14.5, lineHeight: 1.55,
              color: '#f2f2f2', wordBreak: 'break-word', whiteSpace: 'pre-wrap'
            }}>
              {msg.text}
            </p>
          )}
        </div>

        {/* Reactions */}
        {hasReactions && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, paddingInline: 2, marginTop: 2 }}>
            {Object.entries(reactionMap).map(([emoji, uids]) => {
              const mine = uids.includes(currentUser.uid)
              return (
                <button
                  key={emoji}
                  onClick={() => handleReaction(emoji)}
                  style={{
                    background: mine ? 'rgba(91,141,238,0.2)' : '#1f1f1f',
                    border: `1px solid ${mine ? '#5b8dee' : '#2c2c2c'}`,
                    borderRadius: 20, padding: '2px 8px',
                    display: 'flex', alignItems: 'center', gap: 4,
                    fontSize: 13, cursor: 'pointer',
                    animation: 'reactionPop 0.3s ease forwards'
                  }}
                >
                  <span>{emoji}</span>
                  <span style={{ fontSize: 11, color: mine ? '#5b8dee' : '#a0a0a0', fontWeight: 600 }}>
                    {uids.length}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Footer: time + read receipt + action buttons */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          paddingInline: 2, flexDirection: isMe ? 'row-reverse' : 'row'
        }}>
          <span style={{ fontSize: 10, color: '#585858' }}>{formatTime(msg.createdAt)}</span>

          {/* Read receipt (only show on own messages) */}
          {isMe && (
            <span style={{ fontSize: 10, color: readByOthers ? '#5b8dee' : '#585858' }} title={readByOthers ? 'Seen' : 'Delivered'}>
              {readByOthers ? (
                <svg width="14" height="10" viewBox="0 0 16 12" fill="none">
                  <path d="M1 6l4 4 9-9" stroke="#5b8dee" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M5 6l4 4 9-9" stroke="#5b8dee" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ) : (
                <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                  <path d="M1 5l3 4 7-8" stroke="#585858" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </span>
          )}

          {/* Reaction + Reply buttons (show on hover) */}
          <div className="msg-actions" style={{ display: 'flex', gap: 3, opacity: 0, transition: 'opacity 0.15s' }}>
            <button
              onClick={() => setShowPicker(v => !v)}
              title="React"
              style={{ fontSize: 13, padding: '1px 4px', borderRadius: 6, color: '#585858', background: '#1f1f1f', border: '1px solid #2c2c2c' }}
            >
              😊
            </button>
            <button
              onClick={() => onReply(msg)}
              title="Reply"
              style={{ fontSize: 11, padding: '2px 6px', borderRadius: 6, color: '#585858', background: '#1f1f1f', border: '1px solid #2c2c2c' }}
            >
              ↩
            </button>
          </div>
        </div>

        {/* Reaction picker */}
        {showPicker && (
          <div style={{ position: 'relative', zIndex: 50 }}>
            <ReactionPicker
              onSelect={handleReaction}
              onClose={() => setShowPicker(false)}
              position={isMe ? 'right' : 'left'}
            />
          </div>
        )}
      </div>

      {/* CSS hover rule injected once */}
      <style>{`
        div:hover > div > .msg-actions { opacity: 1 !important; }
      `}</style>
    </div>
  )
}
