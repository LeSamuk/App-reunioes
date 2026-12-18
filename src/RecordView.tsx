import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { hms, textToTranscript } from './format'
import { newId } from './storage'
import type { Meeting, Segment } from './types'
import { speechSupported, useSpeech } from './useSpeech'

function makeMeeting(segments: Segment[], duration: number): Meeting {
  const now = new Date()
  return {
    id: newId(),
    titulo: `Reunião de ${now.toLocaleDateString('pt-BR')}`,
    criadaEm: now.toISOString(),
    duracao: Math.round(duration),
    transcricao: segments,
    resumo: null,
    resumoDetalhado: null,
    decisoes: null,
    tarefas: [],
    analisadaEm: null,
  }
}

export function RecordView({ onSave }: { onSave: (m: Meeting) => void }) {
  const sp = useSpeech()
  const [mode, setMode] = useState<'gravar' | 'colar'>(speechSupported() ? 'gravar' : 'colar')
  const [pasted, setPasted] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [sp.segments.length, sp.interim])

  // aviso ao sair com gravação em andamento
  useEffect(() => {
    if (sp.status === 'idle' && sp.segments.length === 0) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [sp.status, sp.segments.length])

  const hasContent = sp.segments.length > 0 || sp.interim.trim().length > 0
  const started = sp.status !== 'idle' || hasContent

  const finish = () => {
    const { segments, duration } = sp.stop()
    if (segments.length === 0) {
      alert('Nada foi transcrito ainda.')
      return
    }
    onSave(makeMeeting(segments, duration))
  }

  const leave = () => {
    if (started && !confirm('Descartar esta gravação?')) return
    sp.stop()
    history.back()
  }

  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn light" aria-label="Voltar" onClick={leave}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">Nova reunião</h1>
      </header>

      <main className="content record">
        {!started && (
          <div className="segmented">
            <button className={mode === 'gravar' ? 'on' : ''} onClick={() => setMode('gravar')}>
              Gravar agora
            </button>
            <button className={mode === 'colar' ? 'on' : ''} onClick={() => setMode('colar')}>
              Colar transcrição
            </button>
          </div>
        )}

        {mode === 'colar' ? (
          <section className="card">
            {!speechSupported() && (
              <p className="notice small">
                Este navegador não tem reconhecimento de voz. No iPhone use o Safari; no Android ou computador, o
                Chrome. Você ainda pode colar uma transcrição pronta abaixo.
              </p>
            )}
            <p className="muted small">Cole o texto de uma reunião pronta.</p>
            <textarea
              className="input textarea"
              rows={14}
              placeholder="Cole a transcrição aqui…"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
            <button
              className="btn primary block"
              disabled={!pasted.trim()}
              onClick={() => onSave(makeMeeting(textToTranscript(pasted), 0))}
            >
              Continuar
            </button>
          </section>
        ) : (
          <>
            <div className="recorder">
              <div className={`pulse ${sp.status === 'recording' ? 'on' : ''}`}>
                <Icon name="mic" size={40} />
              </div>
              <div className="timer">{hms(sp.elapsed)}</div>
              {sp.status === 'recording' ? (
                <div className="bars" aria-label="Ouvindo">
                  <span /><span /><span /><span /><span />
                </div>
              ) : (
                <div className="muted small">{sp.status === 'paused' ? 'Pausado' : 'Pronto para gravar'}</div>
              )}
              {sp.status === 'recording' && <div className="muted small">Mantenha o app aberto</div>}
            </div>

            {sp.error && <div className="card notice small">{sp.error}</div>}

            <div className="card live" ref={listRef}>
              {!hasContent && <p className="muted small center">O texto aparece aqui enquanto você fala.</p>}
              {sp.segments.map((s, i) => (
                <p key={i}>
                  <span className="ts">{hms(s.t)}</span> {s.text}
                </p>
              ))}
              {sp.interim && <p className="interim">{sp.interim}</p>}
            </div>

            <div className="controls">
              {sp.status === 'recording' ? (
                <button className="btn round" onClick={sp.pause} aria-label="Pausar">
                  <Icon name="pause" /> Pausar
                </button>
              ) : (
                <button className="btn round primary" onClick={sp.start}>
                  <Icon name={started ? 'play' : 'mic'} /> {started ? 'Continuar' : 'Começar'}
                </button>
              )}
              {started && (
                <button className="btn round danger" onClick={finish}>
                  <Icon name="stop" /> Encerrar
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
