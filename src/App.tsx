import { useCallback, useEffect, useState } from 'react'
import { MeetingView } from './MeetingView'
import { RecordView } from './RecordView'
import { SettingsView } from './SettingsView'
import { formatDate, hms } from './format'
import { hasAiKey, loadMeetings, saveMeetings, setGeminiKey, setProvider } from './storage'
import type { Meeting } from './types'
import { Icon } from './Icon'

type Route = { name: 'list' } | { name: 'record' } | { name: 'settings' } | { name: 'meeting'; id: string }

/** Link de configuração: #/chave/<chave do Gemini> salva a chave e abre o app pronto. */
function consumeSetupLink() {
  const m = location.hash.match(/^#\/chave\/(.+)$/)
  if (!m) return
  setGeminiKey(decodeURIComponent(m[1]).trim())
  setProvider('gemini')
  history.replaceState(null, '', location.pathname + '#/')
}
consumeSetupLink()

function parseHash(): Route {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === 'gravar') return { name: 'record' }
  if (h === 'config') return { name: 'settings' }
  if (h.startsWith('reuniao/')) return { name: 'meeting', id: h.slice('reuniao/'.length) }
  return { name: 'list' }
}

export function go(path: string) {
  location.hash = path ? `#/${path}` : '#/'
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseHash)
  const [meetings, setMeetings] = useState<Meeting[]>(loadMeetings)

  useEffect(() => {
    const onHash = () => {
      consumeSetupLink()
      setRoute(parseHash())
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const upsert = useCallback((m: Meeting) => {
    setMeetings((prev) => {
      const exists = prev.some((x) => x.id === m.id)
      const next = exists ? prev.map((x) => (x.id === m.id ? m : x)) : [m, ...prev]
      saveMeetings(next)
      return next
    })
  }, [])

  const remove = useCallback((id: string) => {
    setMeetings((prev) => {
      const next = prev.filter((x) => x.id !== id)
      saveMeetings(next)
      return next
    })
  }, [])

  if (route.name === 'record') {
    return (
      <RecordView
        onSave={(m) => {
          upsert(m)
          history.replaceState(null, '', `#/reuniao/${m.id}`)
          setRoute({ name: 'meeting', id: m.id })
        }}
      />
    )
  }
  if (route.name === 'settings') return <SettingsView />
  if (route.name === 'meeting') {
    const m = meetings.find((x) => x.id === route.id)
    if (m) return <MeetingView meeting={m} onChange={upsert} onDelete={() => { remove(m.id); go('') }} />
  }

  const pending = meetings.reduce((n, m) => n + m.tarefas.filter((t) => !t.feita).length, 0)

  return (
    <div className="screen">
      <header className="topbar">
        <h1 className="topbar-title">Reuniões</h1>
        <button className="icon-btn light" aria-label="Configurações" onClick={() => go('config')}>
          <Icon name="settings" />
        </button>
      </header>

      <main className="content">
        {!hasAiKey() && (
          <div className="card notice" onClick={() => go('config')}>
            <strong>Falta um passo (só uma vez):</strong> toque aqui para ativar o resumo automático gratuito.
          </div>
        )}

        {meetings.length === 0 ? (
          <div className="empty">
            <Icon name="mic" size={48} />
            <p>Nenhuma reunião ainda.</p>
            <p className="muted">Toque em “Nova reunião” para gravar e transcrever.</p>
          </div>
        ) : (
          <>
            {pending > 0 && <p className="muted small">{pending} tarefa(s) pendente(s) no total</p>}
            <ul className="meeting-list">
              {meetings.map((m) => {
                const open = m.tarefas.filter((t) => !t.feita).length
                return (
                  <li key={m.id}>
                    <button className="card meeting-item" onClick={() => go(`reuniao/${m.id}`)}>
                      <span className="meeting-title">{m.titulo}</span>
                      <span className="muted small">
                        {formatDate(m.criadaEm)} · {hms(m.duracao)}
                        {m.analisadaEm ? ` · ${open} tarefa(s) aberta(s)` : ' · sem resumo'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </main>

      <button className="fab" onClick={() => go('gravar')}>
        <Icon name="mic" /> Nova reunião
      </button>
    </div>
  )
}
