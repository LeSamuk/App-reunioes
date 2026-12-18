import { useCallback, useEffect, useState } from 'react'
import { MeetingView } from './MeetingView'
import { RecordView } from './RecordView'
import { SettingsView } from './SettingsView'
import { hms } from './format'
import { hasAiKey, loadMeetings, saveMeetings, setGeminiKey, setProvider, setWelcomeSeen, welcomeSeen } from './storage'
import { Welcome } from './Welcome'
import type { Meeting } from './types'
import { Icon } from './Icon'

type Route = { name: 'list' } | { name: 'welcome' } | { name: 'record' } | { name: 'settings' } | { name: 'meeting'; id: string }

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
  if (h === 'boas-vindas') return { name: 'welcome' }
  if (h.startsWith('reuniao/')) return { name: 'meeting', id: h.slice('reuniao/'.length) }
  return { name: 'list' }
}

export function go(path: string) {
  location.hash = path ? `#/${path}` : '#/'
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseHash)
  const [meetings, setMeetings] = useState<Meeting[]>(loadMeetings)
  const [showWelcome, setShowWelcome] = useState(() => !welcomeSeen())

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

  if (showWelcome || route.name === 'welcome') {
    return (
      <Welcome
        onDone={() => {
          setWelcomeSeen(true)
          setShowWelcome(false)
          if (route.name === 'welcome') go('')
        }}
      />
    )
  }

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
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="screen">
      <header className="hero">
        <div className="hero-row">
          <div>
            <p className="hero-kicker">{greeting} 👋</p>
            <h1 className="hero-title">Suas reuniões</h1>
          </div>
          <button className="icon-btn glass" aria-label="Configurações" onClick={() => go('config')}>
            <Icon name="settings" />
          </button>
        </div>
        {meetings.length > 0 && (
          <div className="stats">
            <div className="stat">
              <span className="stat-num">{meetings.length}</span>
              <span className="stat-label">{meetings.length === 1 ? 'reunião' : 'reuniões'}</span>
            </div>
            <div className="stat">
              <span className="stat-num">{pending}</span>
              <span className="stat-label">{pending === 1 ? 'tarefa pendente' : 'tarefas pendentes'}</span>
            </div>
          </div>
        )}
      </header>

      <main className="content">
        {!hasAiKey() && (
          <button className="card notice action" onClick={() => go('config')}>
            <span className="notice-icon">✨</span>
            <span>
              <strong>Falta um passo (só uma vez)</strong>
              <br />
              Toque aqui para ativar o resumo automático gratuito.
            </span>
          </button>
        )}

        {meetings.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">
              <Icon name="mic" size={40} />
            </div>
            <p className="empty-title">Nenhuma reunião ainda</p>
            <p className="muted">Toque em “Nova reunião”, faça sua reunião e, no fim, o resumo e as tarefas aparecem aqui.</p>
          </div>
        ) : (
          <>
            <h2 className="list-heading">Recentes</h2>
            <ul className="meeting-list">
              {meetings.map((m) => {
                const total = m.tarefas.length
                const done = m.tarefas.filter((t) => t.feita).length
                const d = new Date(m.criadaEm)
                return (
                  <li key={m.id}>
                    <button className="card meeting-item" onClick={() => go(`reuniao/${m.id}`)}>
                      <span className="date-badge">
                        <span className="date-day">{d.getDate()}</span>
                        <span className="date-month">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
                      </span>
                      <span className="meeting-main">
                        <span className="meeting-title">{m.titulo}</span>
                        <span className="meeting-meta">
                          {d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          {m.duracao > 0 && ` · ${hms(m.duracao)}`}
                        </span>
                        {m.analisadaEm ? (
                          total > 0 ? (
                            <span className="progress-row">
                              <span className="progress">
                                <span style={{ width: `${(done / total) * 100}%` }} />
                              </span>
                              <span className="progress-label">
                                {done}/{total} tarefas
                              </span>
                            </span>
                          ) : (
                            <span className="meeting-meta">Sem tarefas</span>
                          )
                        ) : (
                          <span className="pill warn">Sem resumo</span>
                        )}
                      </span>
                      <span className="chevron">›</span>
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
