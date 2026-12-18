import { useRef, useState } from 'react'
import { Icon } from './Icon'

const SLIDES = [
  {
    icon: 'mic',
    title: 'Grave a reunião',
    text: 'Toque em gravar e o app transcreve tudo em tempo real.',
  },
  {
    icon: 'summary',
    title: 'Resumo automático',
    text: 'Ao encerrar, o resumo e os pontos principais aparecem sozinhos.',
  },
  {
    icon: 'check',
    title: 'Tarefas organizadas',
    text: 'Cada tarefa com responsável e prazo, quando forem ditos.',
  },
  {
    icon: 'share',
    title: 'Ouça e compartilhe',
    text: 'Ouça o resumo em voz alta e envie o relatório em PDF.',
  },
]

export function Welcome({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const touchX = useRef<number | null>(null)
  const last = i === SLIDES.length - 1
  const s = SLIDES[i]

  const next = () => (last ? onDone() : setI(i + 1))
  const prev = () => setI(Math.max(0, i - 1))

  return (
    <div
      className="welcome"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (dx < -40) next()
        else if (dx > 40) prev()
        touchX.current = null
      }}
    >
      <div className="welcome-top">
        <button className="link-btn light" onClick={onDone} style={{ visibility: last ? 'hidden' : 'visible' }}>
          Pular
        </button>
      </div>

      <div className="welcome-body" key={i}>
        <div className="welcome-icon">
          <Icon name={s.icon} size={56} />
        </div>
        <h1 className="welcome-title">{s.title}</h1>
        <p className="welcome-text">{s.text}</p>
      </div>

      <div className="welcome-bottom">
        <div className="dots">
          {SLIDES.map((_, j) => (
            <button key={j} className={j === i ? 'on' : ''} aria-label={`Tela ${j + 1}`} onClick={() => setI(j)} />
          ))}
        </div>
        <button className="btn welcome-btn" onClick={next}>
          {last ? 'Começar' : 'Próximo'}
        </button>
      </div>
    </div>
  )
}
