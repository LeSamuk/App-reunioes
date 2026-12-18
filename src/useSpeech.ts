import { useCallback, useEffect, useRef, useState } from 'react'
import type { Segment } from './types'

// Tipos mínimos da Web Speech API (não fazem parte do lib DOM do TypeScript)
interface SRAlternative {
  transcript: string
}
interface SRResult {
  isFinal: boolean
  0: SRAlternative
}
interface SREvent {
  resultIndex: number
  results: ArrayLike<SRResult>
}
interface SRErrorEvent {
  error: string
}
interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SREvent) => void) | null
  onerror: ((e: SRErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SRConstructor = new () => SpeechRecognitionLike

function getSR(): SRConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: SRConstructor
    webkitSpeechRecognition?: SRConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const speechSupported = () => getSR() !== null

export type SpeechStatus = 'idle' | 'recording' | 'paused'

const ERRORS: Record<string, string> = {
  'not-allowed':
    'O acesso ao microfone ou ao reconhecimento de voz foi negado. No iPhone, ative em Ajustes › Safari › Microfone e em Ajustes › Siri › "Ditado".',
  'service-not-allowed':
    'O reconhecimento de voz não está disponível. No iPhone, ative o Ditado em Ajustes › Geral › Teclado.',
  'audio-capture': 'Nenhum microfone encontrado.',
  network: 'O reconhecimento de voz precisa de internet. Verifique sua conexão.',
  'language-not-supported': 'Português do Brasil não é suportado neste navegador.',
}

/**
 * Transcrição ao vivo com a Web Speech API.
 * O navegador encerra o reconhecimento sozinho depois de pausas ou alguns minutos,
 * então reiniciamos automaticamente enquanto o usuário estiver gravando.
 */
export function useSpeech() {
  const [status, setStatus] = useState<SpeechStatus>('idle')
  const [segments, setSegments] = useState<Segment[]>([])
  const [interim, setInterim] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const wantRef = useRef(false) // usuário quer continuar gravando
  const accRef = useRef(0) // segundos acumulados antes da sessão atual
  const sessionStartRef = useRef(0)
  const pendingStartRef = useRef<number | null>(null) // início do trecho em andamento
  const wakeRef = useRef<{ release(): Promise<void> } | null>(null)
  const segRef = useRef<Segment[]>([])
  const interimRef = useRef('')

  const pushSegments = (items: Segment[]) => {
    segRef.current = [...segRef.current, ...items]
    setSegments(segRef.current)
  }
  const updateInterim = (txt: string) => {
    interimRef.current = txt
    setInterim(txt)
  }
  /** guarda o texto provisório que não chegou a virar final */
  const flushInterim = (fallbackT: number) => {
    const txt = interimRef.current.trim()
    if (txt) pushSegments([{ t: pendingStartRef.current ?? fallbackT, text: txt }])
    pendingStartRef.current = null
    updateInterim('')
  }

  const now = useCallback(() => {
    if (!wantRef.current) return accRef.current
    return accRef.current + (performance.now() - sessionStartRef.current) / 1000
  }, [])

  useEffect(() => {
    if (status !== 'recording') return
    const id = setInterval(() => setElapsed(now()), 500)
    return () => clearInterval(id)
  }, [status, now])

  const lockScreen = async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> }
      }
      wakeRef.current = (await nav.wakeLock?.request('screen')) ?? null
    } catch {
      /* sem suporte: tudo bem */
    }
  }
  const unlockScreen = () => {
    wakeRef.current?.release().catch(() => {})
    wakeRef.current = null
  }

  // Ao voltar para o app, o wake lock é perdido: pede de novo
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && wantRef.current) lockScreen()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const startRecognition = useCallback(() => {
    const SR = getSR()
    if (!SR) return
    const rec = new SR()
    rec.lang = 'pt-BR'
    rec.continuous = true
    rec.interimResults = true

    rec.onresult = (e) => {
      let interimText = ''
      const finals: Segment[] = []
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        const text = r[0].transcript.trim()
        if (!text) continue
        if (pendingStartRef.current === null) pendingStartRef.current = now()
        if (r.isFinal) {
          finals.push({ t: pendingStartRef.current, text })
          pendingStartRef.current = null
        } else {
          interimText += (interimText ? ' ' : '') + text
        }
      }
      if (finals.length) pushSegments(finals)
      updateInterim(interimText)
    }

    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      const fatal = ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported']
      setError(ERRORS[e.error] ?? `Erro no reconhecimento de voz: ${e.error}`)
      if (fatal.includes(e.error)) {
        wantRef.current = false
      }
    }

    rec.onend = () => {
      if (recRef.current === rec || recRef.current === null) flushInterim(now())
      if (wantRef.current) {
        setTimeout(() => {
          if (!wantRef.current) return
          try {
            startRecognition()
          } catch {
            /* tenta de novo no próximo onend */
          }
        }, 250)
      } else if (recRef.current === rec) {
        recRef.current = null
        setStatus((s) => (s === 'recording' ? 'idle' : s))
        unlockScreen()
      }
    }

    recRef.current = rec
    rec.start()
  }, [now])

  const start = useCallback(() => {
    setError(null)
    wantRef.current = true
    sessionStartRef.current = performance.now()
    setStatus('recording')
    lockScreen()
    try {
      startRecognition()
    } catch (err) {
      setError(String(err))
      wantRef.current = false
      setStatus('idle')
    }
  }, [startRecognition])

  const pause = useCallback(() => {
    accRef.current = now()
    wantRef.current = false
    setElapsed(accRef.current)
    setStatus('paused')
    recRef.current?.stop()
    unlockScreen()
  }, [now])

  /** Para de vez e devolve a transcrição final (inclui texto provisório). */
  const stop = useCallback((): { segments: Segment[]; duration: number } => {
    const duration = now()
    accRef.current = duration
    wantRef.current = false
    const rec = recRef.current
    recRef.current = null
    rec?.abort()
    unlockScreen()
    flushInterim(duration)
    setStatus('idle')
    return { segments: segRef.current, duration }
  }, [now])

  const reset = useCallback(() => {
    accRef.current = 0
    segRef.current = []
    setSegments([])
    updateInterim('')
    setElapsed(0)
    setError(null)
  }, [])

  useEffect(
    () => () => {
      wantRef.current = false
      recRef.current?.abort()
      unlockScreen()
    },
    [],
  )

  return { status, segments, interim, elapsed, error, start, pause, stop, reset }
}
