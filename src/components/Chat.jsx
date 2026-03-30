// src/components/Chat.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  collection, addDoc, query, orderBy,
  limit, onSnapshot, serverTimestamp,
  doc, updateDoc, setDoc
} from 'firebase/firestore'
import { signOut } from 'firebase/auth'
import { db, auth } from '../firebase'
import { useFCM }      from '../hooks/useFCM'
import { usePresence } from '../hooks/usePresence'
import Message         from './Message'
import ImageUpload     from './ImageUpload'
import VoiceRecorder   from './VoiceRecorder'
import ReplyPreview    from './ReplyPreview'
import NotificationToast from './NotificationToast'

const MESSAGES_LIMIT = 120

// ─── small helpers ────────────────────────────────────────────────────────────
function formatDate(ts) {
  if (!ts?.toDate) return ''
  const d = ts.toDate()
  const today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString())     return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

function shouldShowDateDivider(prev, curr) {
  if (!prev?.createdAt?.toDate || !curr?.createdAt?.toDate) return false
  return prev.createdAt.toDate().toDateString() !== curr.createdAt.toDate().toDateString()
}

// ─── MembersDrawer ────────────────────────────────────────────────────────────
function MembersDrawer({ open, onClose, presenceMap, isOnline, lastSeen }) {
  if (!open) return null
  const members = Object.values(presenceMap)

  return (
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 40, animation: 'fadeIn 0.2s ease' }}
      />
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 280,
        background: '#161616', borderLeft: '1px solid #2c2c2c',
        zIndex: 41, padding: '24px 0', animation: 'slideInRight 0.25s ease',
        display: 'flex', flexDirection: 'column',
        paddingTop: 'max(24px, env(safe-area-inset-top))'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px 16px' }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: 15, fontWeight: 600, color: '#f2f2f2' }}>Squad Members</h3>
          <button onClick={onClose} style={{ color: '#585858', fontSize: 18 }}>✕</button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {members.length === 0 && (
            <p style={{ padding: '0 20px', color: '#585858', fontSize: 13 }}>No members found.</p>
          )}
          {members.map(m => {
            const online = isOnline(m.uid)
            const ls     = lastSeen(m.uid)
            return (
              <div key={m.uid} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px' }}>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%',
                    background: `hsl(${(m.name?.charCodeAt(0) || 0) * 37 % 360},60%,45%)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 15, fontWeight: 700, color: '#fff', fontFamily: 'Outfit, sans-serif'
                  }}>
                    {m.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div style={{
                    position: 'absolute', bottom: 0, right: 0,
                    width: 10, height: 10, borderRadius: '50%',
                    background: online ? '#5beeb0' : '#585858',
                    border: '2px solid #161616'
                  }} />
                </div>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: '#f2f2f2' }}>{m.name}</p>
                  <p style={{ fontSize: 11, color: '#585858' }}>
                    {online ? 'Online' : ls ? `Last seen ${ls.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Offline'}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

// ─── Chat ─────────────────────────────────────────────────────────────────────
export default function Chat({ user }) {
  const [messages,    setMessages]    = useState([])
  const [text,        setText]        = useState('')
  const [sending,     setSending]     = useState(false)
  const [replyTo,     setReplyTo]     = useState(null)
  const [showVoice,   setShowVoice]   = useState(false)
  const [showMembers, setShowMembers] = useState(false)
  const [unread,      setUnread]      = useState(0)
  const [atBottom,    setAtBottom]    = useState(true)

  const bottomRef    = useRef(null)
  const inputRef     = useRef(null)
  const scrollRef    = useRef(null)
  const lastCountRef = useRef(0)

  // Hooks
  useFCM(user)
  const { presenceMap, isOnline, lastSeen } = usePresence(user)

  // ── Subscribe to messages ──────────────────────────────────────────────────
  useEffect(() => {
    const q = query(
      collection(db, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(MESSAGES_LIMIT)
    )
    const unsub = onSnapshot(q, snap => {
      const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      setMessages(msgs)

      // Count new messages for unread badge when not at bottom
      if (!atBottom && msgs.length > lastCountRef.current) {
        setUnread(n => n + (msgs.length - lastCountRef.current))
      }
      lastCountRef.current = msgs.length
    })
    return unsub
  }, []) // eslint-disable-line

  // ── Update last seen (read receipts) ──────────────────────────────────────
  useEffect(() => {
    if (!user || messages.length === 0) return
    const lastMsg = messages[messages.length - 1]
    if (!lastMsg?.createdAt) return

    setDoc(
      doc(db, 'presence', user.uid),
      { lastMessageSeen: lastMsg.createdAt, uid: user.uid, name: user.displayName },
      { merge: true }
    ).catch(() => {})
  }, [messages, user])

  // ── Auto-scroll ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (atBottom) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      setUnread(0)
    }
  }, [messages, atBottom])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const isNearBottom   = distFromBottom < 80
    setAtBottom(isNearBottom)
    if (isNearBottom) setUnread(0)
  }, [])

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    setAtBottom(true)
    setUnread(0)
  }

  // ── Send text message ──────────────────────────────────────────────────────
  const sendText = async (e) => {
    e?.preventDefault()
    const t = text.trim()
    if (!t || sending) return
    setSending(true)
    setText('')

    const payload = {
      type: 'text',
      text: t,
      userId:   user.uid,
      userName: user.displayName,
      createdAt: serverTimestamp(),
      reactions: []
    }
    if (replyTo) {
      payload.replyTo = {
        id:       replyTo.id,
        text:     replyTo.text     || null,
        type:     replyTo.type     || 'text',
        userName: replyTo.userName || '',
        imageUrl: replyTo.imageUrl || null
      }
    }

    try {
      await addDoc(collection(db, 'messages'), payload)
      setReplyTo(null)
    } catch (err) {
      console.error(err)
      setText(t)
    }
    setSending(false)
    inputRef.current?.focus()
  }

  // ── Send image ─────────────────────────────────────────────────────────────
  const sendImage = async (imageUrl) => {
    const payload = {
      type: 'image',
      imageUrl,
      userId:    user.uid,
      userName:  user.displayName,
      createdAt: serverTimestamp(),
      reactions: []
    }
    if (replyTo) {
      payload.replyTo = {
        id: replyTo.id, text: replyTo.text || null,
        type: replyTo.type || 'text', userName: replyTo.userName || ''
      }
    }
    try {
      await addDoc(collection(db, 'messages'), payload)
      setReplyTo(null)
    } catch (err) { console.error(err) }
  }

  // ── Send voice ─────────────────────────────────────────────────────────────
  const sendVoice = async ({ voiceUrl, duration }) => {
    const payload = {
      type: 'voice',
      voiceUrl,
      duration,
      userId:    user.uid,
      userName:  user.displayName,
      createdAt: serverTimestamp(),
      reactions: []
    }
    if (replyTo) {
      payload.replyTo = {
        id: replyTo.id, text: null,
        type: 'voice', userName: replyTo.userName || ''
      }
    }
    try {
      await addDoc(collection(db, 'messages'), payload)
      setReplyTo(null)
    } catch (err) { console.error(err) }
    setShowVoice(false)
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText() }
  }

  // ── Read receipt helper ────────────────────────────────────────────────────
  // A message is "read by others" if at least one other member's lastMessageSeen
  // timestamp is >= the message's createdAt
  const isReadByOthers = useCallback((msg) => {
    if (!msg.createdAt?.toDate) return false
    const msgTime = msg.createdAt.toDate().getTime()
    return Object.entries(presenceMap).some(([uid, p]) => {
      if (uid === user.uid) return false
      const ls = p.lastMessageSeen?.toDate?.()
      return ls && ls.getTime() >= msgTime
    })
  }, [presenceMap, user.uid])

  // ── Grouped messages with date dividers ───────────────────────────────────
  const renderedMessages = []
  messages.forEach((msg, i) => {
    const prev = messages[i - 1]
    const next = messages[i + 1]

    if (i === 0 || shouldShowDateDivider(prev, msg)) {
      renderedMessages.push({ type: 'divider', id: `d-${i}`, label: formatDate(msg.createdAt) })
    }
    renderedMessages.push({
      type:       'message',
      msg,
      showAvatar: !next || next.userId !== msg.userId,
      showName:   !prev || prev.userId !== msg.userId
    })
  })

  // Online members (excluding self) count
  const onlineOthers = Object.keys(presenceMap).filter(uid => uid !== user.uid && isOnline(uid)).length

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', background: '#0d0d0d', position: 'relative' }}>
      <NotificationToast />

      {/* ── Header ── */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px',
        paddingTop: 'max(12px, env(safe-area-inset-top))',
        background: '#0d0d0d',
        borderBottom: '1px solid #1e1e1e',
        flexShrink: 0, zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 12,
            background: 'linear-gradient(135deg, #1e3a6e, #2a1a4e)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid #2c2c2c'
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" fill="url(#hg)"/>
              <defs><linearGradient id="hg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#5b8dee"/><stop offset="100%" stopColor="#ee5b9b"/>
              </linearGradient></defs>
            </svg>
          </div>
          <div>
            <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: 16, fontWeight: 700, color: '#f2f2f2', lineHeight: 1.2 }}>
              Squad Chat
            </h1>
            <p style={{ fontSize: 11, color: onlineOthers > 0 ? '#5beeb0' : '#585858' }}>
              {onlineOthers > 0 ? `${onlineOthers} online` : 'No one else online'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Members button */}
          <button
            onClick={() => setShowMembers(true)}
            style={{
              width: 36, height: 36, borderRadius: 10, color: '#a0a0a0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: '#1a1a1a', border: '1px solid #2c2c2c'
            }}
            title="Squad members"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
            </svg>
          </button>

          {/* Sign out */}
          <button
            onClick={() => signOut(auth)}
            style={{
              width: 36, height: 36, borderRadius: 10, color: '#585858',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: '#1a1a1a', border: '1px solid #2c2c2c'
            }}
            title="Sign out"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        </div>
      </header>

      {/* ── Messages ── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{ flex: 1, overflowY: 'auto', padding: '12px 8px', display: 'flex', flexDirection: 'column' }}
      >
        {messages.length === 0 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, opacity: 0.6 }}>
            <span style={{ fontSize: 48 }}>👋</span>
            <p style={{ color: '#585858', fontSize: 14 }}>Say hi to the squad!</p>
          </div>
        )}

        {renderedMessages.map(item => {
          if (item.type === 'divider') {
            return (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 8px' }}>
                <div style={{ flex: 1, height: 1, background: '#1e1e1e' }} />
                <span style={{ fontSize: 11, color: '#585858', fontWeight: 600, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
                  {item.label}
                </span>
                <div style={{ flex: 1, height: 1, background: '#1e1e1e' }} />
              </div>
            )
          }
          const { msg, showAvatar, showName } = item
          return (
            <Message
              key={msg.id}
              msg={msg}
              isMe={msg.userId === user.uid}
              showAvatar={showAvatar}
              showName={showName}
              onReply={setReplyTo}
              currentUser={user}
              readByOthers={msg.userId === user.uid && isReadByOthers(msg)}
            />
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* ── Scroll-to-bottom FAB ── */}
      {!atBottom && (
        <button
          onClick={scrollToBottom}
          className="scale-in"
          style={{
            position: 'absolute', bottom: 90, right: 16,
            width: 40, height: 40, borderRadius: '50%',
            background: '#1f1f1f', border: '1px solid #2c2c2c',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#a0a0a0', zIndex: 10
          }}
        >
          {unread > 0 && (
            <div style={{
              position: 'absolute', top: -4, right: -4,
              background: '#5b8dee', borderRadius: 10,
              minWidth: 18, height: 18, fontSize: 10, fontWeight: 700,
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px'
            }}>
              {unread > 99 ? '99+' : unread}
            </div>
          )}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>
      )}

      {/* ── Reply preview ── */}
      <ReplyPreview replyTo={replyTo} onCancel={() => setReplyTo(null)} />

      {/* ── Input bar ── */}
      <div style={{
        background: '#0d0d0d', borderTop: '1px solid #1e1e1e',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
        flexShrink: 0
      }}>
        {showVoice ? (
          <div style={{ display: 'flex', alignItems: 'center', padding: '10px 12px', gap: 8 }}>
            <VoiceRecorder
              onSend={sendVoice}
              onCancel={() => setShowVoice(false)}
              disabled={sending}
            />
          </div>
        ) : (
          <form
            onSubmit={sendText}
            style={{ display: 'flex', alignItems: 'center', padding: '10px 12px', gap: 8 }}
          >
            {/* Image upload */}
            <ImageUpload onUpload={sendImage} disabled={sending} />

            {/* Text input */}
            <input
              ref={inputRef}
              style={{
                flex: 1, background: '#161616',
                border: '1px solid #2c2c2c', borderRadius: 14,
                padding: '11px 14px', color: '#f2f2f2', fontSize: 14.5,
                minWidth: 0
              }}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Message the squad…"
              maxLength={2000}
              autoComplete="off"
            />

            {/* Voice / Send button */}
            {text.trim() ? (
              <button
                type="submit"
                disabled={sending}
                style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  background: 'linear-gradient(135deg, #5b8dee, #ee5b9b)',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setShowVoice(true); setTimeout(() => {
                  // Trigger recording immediately
                  document.querySelector('[data-start-recording]')?.click()
                }, 50) }}
                style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  background: '#1a1a1a', border: '1px solid #2c2c2c',
                  color: '#585858', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
                  <path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8"/>
                </svg>
              </button>
            )}
          </form>
        )}
      </div>

      {/* ── Members drawer ── */}
      <MembersDrawer
        open={showMembers}
        onClose={() => setShowMembers(false)}
        presenceMap={presenceMap}
        isOnline={isOnline}
        lastSeen={lastSeen}
      />
    </div>
  )
}
