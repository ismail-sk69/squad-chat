// src/components/ImageUpload.jsx
import { useState, useRef } from 'react'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../firebase'

const MAX_SIZE_MB = 10

export default function ImageUpload({ onUpload, disabled }) {
  const [progress,  setProgress]  = useState(0)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef(null)

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      alert(`Max image size is ${MAX_SIZE_MB}MB`)
      return
    }

    setUploading(true)
    setProgress(0)

    const ext  = file.name.split('.').pop()
    const path = `chat-images/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const storageRef = ref(storage, path)
    const task = uploadBytesResumable(storageRef, file)

    task.on(
      'state_changed',
      (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      (err)  => { console.error(err); setUploading(false) },
      async () => {
        const url = await getDownloadURL(task.snapshot.ref)
        onUpload(url)
        setUploading(false)
        setProgress(0)
        if (inputRef.current) inputRef.current.value = ''
      }
    )
  }

  return (
    <label
      style={{
        cursor: disabled || uploading ? 'default' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: 36, height: 36, flexShrink: 0
      }}
      title="Send image"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleFile}
        disabled={disabled || uploading}
        style={{ display: 'none' }}
      />
      {uploading ? (
        <div style={{ position: 'relative', width: 24, height: 24 }}>
          <svg width="24" height="24" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" stroke="#2c2c2c" strokeWidth="2.5" fill="none"/>
            <circle
              cx="12" cy="12" r="10"
              stroke="#5b8dee" strokeWidth="2.5" fill="none"
              strokeDasharray={`${progress * 0.628} 62.8`}
              strokeLinecap="round"
              transform="rotate(-90 12 12)"
            />
          </svg>
          <span style={{
            position: 'absolute', inset: 0, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: 7, color: '#5b8dee', fontWeight: 700
          }}>
            {progress}
          </span>
        </div>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#585858" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3"/>
          <circle cx="8.5" cy="8.5" r="1.5" fill="#585858" stroke="none"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
      )}
    </label>
  )
}
