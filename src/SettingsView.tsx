import { useState } from 'react'
import { Icon } from './Icon'
import { getApiKey, setApiKey } from './storage'
import { speechSupported } from './useSpeech'

export function SettingsView() {
  const [key, setKey] = useState(getApiKey)
  const [saved, setSaved] = useState(false)

  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn light" aria-label="Voltar" onClick={() => history.back()}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">Configurações</h1>
      </header>

      <main className="content">
        <section className="card">
          <h2 className="card-title">Chave da API do Claude</h2>
          <p className="muted small">
            Usada para gerar o resumo e a lista de tarefas. Crie uma em{' '}
            <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
              platform.claude.com
            </a>{' '}
            (é preciso ter créditos na conta). A chave fica salva só neste aparelho e é enviada apenas para a
            Anthropic.
          </p>
          <input
            className="input"
            type="password"
            autoComplete="off"
            placeholder="sk-ant-..."
            value={key}
            onChange={(e) => {
              setKey(e.target.value)
              setSaved(false)
            }}
          />
          <div className="row gap">
            <button
              className="btn primary"
              onClick={() => {
                setApiKey(key.trim())
                setSaved(true)
              }}
            >
              Salvar
            </button>
            {key && (
              <button
                className="btn"
                onClick={() => {
                  setKey('')
                  setApiKey('')
                  setSaved(true)
                }}
              >
                Apagar chave
              </button>
            )}
            {saved && <span className="muted small">Salvo ✓</span>}
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Transcrição</h2>
          <p className="small">
            Status neste navegador:{' '}
            {speechSupported() ? <strong>disponível ✓</strong> : <strong>não disponível ✗</strong>}
          </p>
          <p className="muted small">
            A transcrição usa o reconhecimento de voz gratuito do próprio navegador (Web Speech API), em português.
            Ele funciona ao vivo, enquanto a reunião acontece, e precisa de internet.
          </p>
          <ul className="muted small tips">
            <li>
              <strong>iPhone:</strong> use o Safari e ative o Ditado em Ajustes › Geral › Teclado › Ativar Ditado.
              Permita o microfone quando o app pedir.
            </li>
            <li>
              <strong>Android/computador:</strong> use o Chrome ou o Edge.
            </li>
            <li>Deixe o celular perto de quem fala, com a tela ligada e o app aberto durante toda a reunião.</li>
            <li>Ele não separa quem está falando. Para o responsável aparecer, diga o nome ao combinar a tarefa.</li>
          </ul>
        </section>

        <section className="card">
          <h2 className="card-title">Instalar na tela inicial</h2>
          <p className="muted small">
            No Safari do iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”. O app abre em tela
            cheia, como um aplicativo.
          </p>
        </section>
      </main>
    </div>
  )
}
