// src/hooks/useVoiceRecorder.js
import { useState, useRef, useCallback } from 'react'

export function useVoiceRecorder() {
  const [recording,   setRecording]   = useState(false)
  const [duration,    setDuration]    = useState(0)
  const [audioBlob,   setAudioBlob]   = useState(null)
  const [audioUrl,    setAudioUrl]    = useState(null)
  const [error,       setError]       = useState(null)

  const mediaRecorderRef = useRef(null)
  const chunksRef        = useRef([])
  const timerRef         = useRef(null)
  const startTimeRef     = useRef(null)

  const start = useCallback(async () => {
    setError(null)
    setAudioBlob(null)
    setAudioUrl(null)
    setDuration(0)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      // Prefer opus in webm; fall back to whatever browser supports
      const mimeType = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4'
      ].find(t => MediaRecorder.isTypeSupported(t)) || ''

      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : {})
      mediaRecorderRef.current = mr
      chunksRef.current = []

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        // Stop all tracks to release microphone
        stream.getTracks().forEach(t => t.stop())
      }

      mr.start(200) // collect data every 200ms
      setRecording(true)
      startTimeRef.current = Date.now()

      // Update duration counter
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000))
      }, 500)

    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('Microphone permission denied.')
      } else if (err.name === 'NotFoundError') {
        setError('No microphone found.')
      } else {
        setError('Could not start recording: ' + err.message)
      }
    }
  }, [])

  const stop = useCallback(() => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      setRecording(false)
      clearInterval(timerRef.current)
    }
  }, [recording])

  const cancel = useCallback(() => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stream?.getTracks().forEach(t => t.stop())
      try { mediaRecorderRef.current.stop() } catch {}
    }
    setRecording(false)
    setAudioBlob(null)
    setAudioUrl(null)
    setDuration(0)
    clearInterval(timerRef.current)
    chunksRef.current = []
  }, [])

  const reset = useCallback(() => {
    setAudioBlob(null)
    setAudioUrl(null)
    setDuration(0)
    setError(null)
  }, [])

  return { recording, duration, audioBlob, audioUrl, error, start, stop, cancel, reset }
}
