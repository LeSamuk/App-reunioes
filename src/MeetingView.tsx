import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { analyzeMeeting, applyAnalysis, describeError } from './ai'
import { Icon } from './Icon'
import { formatDate, hms, reportText, textToTranscript, transcriptToText } from './format'
import { hasAiKey, newId } from './storage'
import type { Meeting, Task } from './types'

type Part = 'tudo' | 'tarefas' | 'resumo' | 'detalhado'

interface Props {
  meeting: Meeting
  onChange: (m: Meeting) => void
  onDelete: () => void
}

export function MeetingView({ meeting: m, onChange, onDelete }: Props) {
  const [busy, setBusy] = useState<Part | null>(null)
  const [error, setError] = useState<string | null>(null)
  const autoRan = useRef(false)
  const latest = useRef(m)
  latest.current = m

  const run = async (part: Part) => {
    setBusy(part)
    setError(null)
    try {
      const a = await analyzeMeeting(m)
      onChange(applyAnalysis(latest.current, a, part))
    } catch (err) {
      setError(describeError(err))
    } finally {
      setBusy(null)
    }
  }

  // primeira análise automática logo depois de gravar
  useEffect(() => {
    if (autoRan.current) return
    autoRan.current = true
    if (!m.analisadaEm && hasAiKey() && m.transcricao.length) run('tudo')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rename = () => {
    const t = prompt('Título da reunião', m.titulo)
    if (t && t.trim()) onChange({ ...m, titulo: t.trim() })
  }

  const setTasks = (tarefas: Task[]) => onChange({ ...m, tarefas })

  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn light" aria-label="Voltar" onClick={() => (location.hash = '#/')}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title clamp" onClick={rename}>
          {m.titulo}
        </h1>
        <button className="icon-btn light" aria-label="Renomear" onClick={rename}>
          <Icon name="edit" size={18} />
        </button>
        <button
          className="icon-btn light"
          aria-label="Excluir reunião"
          onClick={() => confirm('Excluir esta reunião?') && onDelete()}
        >
          <Icon name="trash" size={20} />
        </button>
      </header>

      <main className="content">
        <div className="meta-chips">
          <span>{formatDate(m.criadaEm)}</span>
          {m.duracao > 0 && <span>⏱ {hms(m.duracao)}</span>}
          {m.tarefas.length > 0 && (
            <span>
              ✓ {m.tarefas.filter((t) => t.feita).length}/{m.tarefas.length}
            </span>
          )}
        </div>

        {error && (
          <div className="card notice small">
            {error}{' '}
            {!hasAiKey() && <a href="#/config">Abrir Configurações</a>}
          </div>
        )}

        {busy === 'tudo' && (
          <div className="card loading">
            <span className="spinner" /> Preparando resumo e tarefas…
          </div>
        )}

        {!m.analisadaEm && busy !== 'tudo' && (
          <div className="card">
            <p className="small center">Esta reunião ainda não tem resumo.</p>
            {hasAiKey() ? (
              <button className="btn primary block" onClick={() => run('tudo')}>
                Gerar resumo
              </button>
            ) : (
              <a className="btn primary block" href="#/config">
                Configurar a IA (grátis)
              </a>
            )}
          </div>
        )}

        {m.analisadaEm && (
          <>
            <TasksCard
              tasks={m.tarefas}
              onChange={setTasks}
              onRegenerate={() => confirmRegen('tarefas', run)}
              busy={busy === 'tarefas'}
            />

            <Card
              title="Resumo"
              icon="summary"
              soft
              busy={busy === 'resumo'}
              onRegenerate={() => confirmRegen('resumo', run)}
              editable={{
                value: m.resumo ?? '',
                onSave: (v) => onChange({ ...m, resumo: v }),
              }}
            >
              <Listen text={m.resumo ?? ''} />
              <p className="prose">{m.resumo}</p>
            </Card>

            <Card title="Detalhes" icon="list" busy={busy === 'detalhado'} onRegenerate={() => confirmRegen('detalhado', run)}>
              <Listen
                text={[
                  ...(m.resumoDetalhado ?? []).map((s) => `${s.titulo}. ${s.itens.join('. ')}`),
                  m.decisoes?.length ? `Decisões. ${m.decisoes.join('. ')}` : '',
                ].join('. ')}
              />
              <Expandable title="Detalhes">
                {(m.resumoDetalhado ?? []).map((s, i) => (
                  <div key={i} className="section">
                    <h3 className="section-title">{s.titulo}</h3>
                    <ul>
                      {s.itens.map((it, j) => (
                        <li key={j}>{it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                {!!m.decisoes?.length && (
                  <div className="section">
                    <h3 className="section-title">Decisões</h3>
                    <ul>
                      {m.decisoes.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Expandable>
            </Card>
          </>
        )}

        <Card
          title="Transcrição"
          icon="text"
          soft
          editable={{
            value: transcriptToText(m.transcricao),
            onSave: (v) => onChange({ ...m, transcricao: textToTranscript(v) }),
          }}
        >
          <Expandable title="Transcrição">
            {m.transcricao.length === 0 && <p className="muted small">Vazia.</p>}
            {m.transcricao.map((s, i) => (
              <p key={i} className="transcript-line">
                <span className="ts">{hms(s.t)}</span> {s.text}
              </p>
            ))}
          </Expandable>
        </Card>

        {m.analisadaEm && <ReportCard meeting={m} />}
      </main>

      <PrintReport meeting={m} />
    </div>
  )
}

function confirmRegen(part: Part, run: (p: Part) => void) {
  const what = part === 'tarefas' ? 'as tarefas' : part === 'resumo' ? 'o resumo' : 'o resumo detalhado'
  if (confirm(`Gerar ${what} de novo? As edições feitas nessa parte serão substituídas.`)) run(part)
}

/* ---------- componentes ---------- */

function Card(props: {
  title: string
  icon?: string
  soft?: boolean
  children: ReactNode
  busy?: boolean
  onRegenerate?: () => void
  onAdd?: () => void
  editable?: { value: string; onSave: (v: string) => void }
}) {
  const [open, setOpen] = useState(true)
  const [editing, setEditing] = useState<string | null>(null)

  return (
    <section className={props.soft ? 'card soft' : 'card'}>
      <div className="card-head">
        <h2 className="card-title">
          {props.icon && (
            <span className="card-badge">
              <Icon name={props.icon} size={19} />
            </span>
          )}
          {props.title}
        </h2>
        <div className="card-actions">
          {props.onAdd && (
            <button className="icon-btn" aria-label="Adicionar" onClick={props.onAdd}>
              <Icon name="plus" />
            </button>
          )}
          {props.editable && editing === null && (
            <button className="icon-btn" aria-label="Editar" onClick={() => setEditing(props.editable!.value)}>
              <Icon name="edit" size={20} />
            </button>
          )}
          {props.onRegenerate && (
            <button className="icon-btn" aria-label="Gerar de novo" onClick={props.onRegenerate} disabled={props.busy}>
              <span className={props.busy ? 'spin' : ''}>
                <Icon name="refresh" />
              </span>
            </button>
          )}
          <button className="icon-btn" aria-label={open ? 'Recolher' : 'Expandir'} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'up' : 'down'} />
          </button>
        </div>
      </div>
      {open && (
        <div className="card-body">
        {editing !== null ? (
          <div>
            <textarea
              className="input textarea"
              rows={12}
              value={editing}
              onChange={(e) => setEditing(e.target.value)}
            />
            <div className="row gap">
              <button
                className="btn primary"
                onClick={() => {
                  props.editable!.onSave(editing)
                  setEditing(null)
                }}
              >
                Salvar
              </button>
              <button className="btn" onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          props.children
        )}
        </div>
      )}
    </section>
  )
}

function TasksCard(props: { tasks: Task[]; onChange: (t: Task[]) => void; onRegenerate: () => void; busy: boolean }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const { tasks, onChange } = props

  const update = (t: Task) => onChange(tasks.map((x) => (x.id === t.id ? t : x)))

  const add = () => {
    const t: Task = { id: newId(), descricao: '', responsavel: null, prazo: null, momento: null, feita: false }
    onChange([...tasks, t])
    setEditingId(t.id)
  }

  return (
    <Card title="Tarefas" icon="check" onAdd={add} onRegenerate={props.onRegenerate} busy={props.busy}>
      {tasks.length === 0 && <p className="muted small">Nenhuma tarefa foi identificada.</p>}
      <ul className="tasks">
        {tasks.map((t) =>
          editingId === t.id ? (
            <TaskEditor
              key={t.id}
              task={t}
              onSave={(nt) => {
                if (!nt.descricao.trim()) onChange(tasks.filter((x) => x.id !== t.id))
                else update(nt)
                setEditingId(null)
              }}
              onDelete={() => {
                onChange(tasks.filter((x) => x.id !== t.id))
                setEditingId(null)
              }}
            />
          ) : (
            <li key={t.id} className={`task ${t.feita ? 'done' : ''}`}>
              <button
                className={`checkbox ${t.feita ? 'on' : ''}`}
                aria-label={t.feita ? 'Marcar como pendente' : 'Marcar como feita'}
                onClick={() => update({ ...t, feita: !t.feita })}
              >
                {t.feita && <Icon name="check" size={18} />}
              </button>
              <div className="task-body">
                <div className="task-text">
                  {t.descricao}
                </div>
                <div className="chips">
                  <span className={`chip ${t.responsavel ? '' : 'none'}`}>
                    <Icon name="person" size={14} /> {t.responsavel ?? 'Sem responsável'}
                  </span>
                  <span className={`chip ${t.prazo ? 'when' : 'none'}`}>
                    <Icon name="calendar" size={14} /> {t.prazo ?? 'Sem prazo'}
                  </span>
                </div>
              </div>
              <button className="icon-btn subtle" aria-label="Editar tarefa" onClick={() => setEditingId(t.id)}>
                <Icon name="edit" size={18} />
              </button>
            </li>
          ),
        )}
      </ul>
    </Card>
  )
}

function TaskEditor({ task, onSave, onDelete }: { task: Task; onSave: (t: Task) => void; onDelete: () => void }) {
  const [d, setD] = useState(task.descricao)
  const [r, setR] = useState(task.responsavel ?? '')
  const [p, setP] = useState(task.prazo ?? '')
  return (
    <li className="task-editor">
      <label className="small">Tarefa</label>
      <textarea className="input" rows={2} value={d} autoFocus onChange={(e) => setD(e.target.value)} />
      <label className="small">Responsável</label>
      <input className="input" value={r} placeholder="Não definido" onChange={(e) => setR(e.target.value)} />
      <label className="small">Prazo</label>
      <input className="input" value={p} placeholder="Não definido" onChange={(e) => setP(e.target.value)} />
      <div className="row gap">
        <button
          className="btn primary"
          onClick={() => onSave({ ...task, descricao: d.trim(), responsavel: r.trim() || null, prazo: p.trim() || null })}
        >
          Salvar
        </button>
        <button className="btn danger-text" onClick={onDelete}>
          Excluir
        </button>
      </div>
    </li>
  )
}

function Listen({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => () => { if (speaking) speechSynthesis.cancel() }, [speaking])

  if (!supported || !text.trim()) return null

  const toggle = () => {
    if (speaking) {
      speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'pt-BR'
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('pt-br'))
    if (voice) u.voice = voice
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    speechSynthesis.speak(u)
    setSpeaking(true)
  }

  return (
    <div className="listen">
      <span className="listen-icon">
        <Icon name="headphones" size={20} />
      </span>
      <span>{speaking ? 'Lendo…' : 'Ouvir texto'}</span>
      <button className="listen-btn" aria-label={speaking ? 'Parar' : 'Ouvir'} onClick={toggle}>
        <Icon name={speaking ? 'stop' : 'play'} size={20} />
      </button>
    </div>
  )
}

function Expandable({ children, title }: { children: ReactNode; title: string }) {
  const [full, setFull] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const innerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = innerRef.current
    if (el && !full) setOverflows(el.scrollHeight > 270)
  })

  // trava a rolagem por trás e faz o botão "voltar" do celular fechar a tela cheia
  useEffect(() => {
    if (!full) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    history.pushState({ telaCheia: true }, '')
    const onPop = () => setFull(false)
    window.addEventListener('popstate', onPop)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('popstate', onPop)
    }
  }, [full])

  const close = () => {
    if (history.state?.telaCheia) history.back()
    else setFull(false)
  }

  return (
    <>
      <div ref={innerRef} className={overflows ? 'expand-inner clipped' : 'expand-inner'}>
        {children}
      </div>
      {overflows && (
        <div className="row end">
          <button className="link-btn small" onClick={() => setFull(true)}>
            Ver tudo
          </button>
        </div>
      )}
      {full &&
        // renderizado direto no <body> para ocupar a tela inteira, fora do cartão
        createPortal(
          <div className="fullscreen" role="dialog" aria-label={title}>
            <header className="topbar">
              <button className="icon-btn light" aria-label="Fechar" onClick={close}>
                <Icon name="close" />
              </button>
              <h1 className="topbar-title">{title}</h1>
            </header>
            <div className="fullscreen-body">{children}</div>
          </div>,
          document.body,
        )}
    </>
  )
}

function ReportCard({ meeting }: { meeting: Meeting }) {
  const [msg, setMsg] = useState<string | null>(null)
  const text = reportText(meeting)

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: meeting.titulo, text })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    await copy()
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setMsg('Copiado ✓')
    } catch {
      setMsg('Não foi possível copiar.')
    }
  }

  return (
    <Card title="Relatório" icon="share">
            <div className="btn-grid">
        <button className="btn primary" onClick={share}>
          <Icon name="share" size={18} /> Enviar
        </button>
        <button className="btn" onClick={() => window.print()}>
          <Icon name="print" size={18} /> PDF
        </button>
        <button className="btn" onClick={copy}>
          <Icon name="copy" size={18} /> Copiar
        </button>
      </div>
      {msg && <p className="muted small">{msg}</p>}
    </Card>
  )
}

/** Versão só para impressão / PDF (escondida na tela). */
function PrintReport({ meeting: m }: { meeting: Meeting }) {
  return (
    <div className="print-only">
      <h1>{m.titulo}</h1>
      <p>
        {formatDate(m.criadaEm)}
        {m.duracao > 0 && ` · duração ${hms(m.duracao)}`}
      </p>
      {m.resumo && (
        <>
          <h2>Resumo</h2>
          <p>{m.resumo}</p>
        </>
      )}
      {!!m.tarefas.length && (
        <>
          <h2>Tarefas</h2>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Tarefa</th>
                <th>Responsável</th>
                <th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              {m.tarefas.map((t) => (
                <tr key={t.id}>
                  <td>{t.feita ? '☑' : '☐'}</td>
                  <td>{t.descricao}</td>
                  <td>{t.responsavel ?? '—'}</td>
                  <td>{t.prazo ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {!!m.decisoes?.length && (
        <>
          <h2>Decisões</h2>
          <ul>
            {m.decisoes.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </>
      )}
      {!!m.resumoDetalhado?.length && (
        <>
          <h2>Resumo detalhado</h2>
          {m.resumoDetalhado.map((s, i) => (
            <div key={i}>
              <h3>{s.titulo}</h3>
              <ul>
                {s.itens.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
