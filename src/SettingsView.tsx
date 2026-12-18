import { useState } from 'react'
import { Icon } from './Icon'
import {
  getApiKey,
  getGeminiKey,
  getProvider,
  setApiKey,
  setGeminiKey,
  setProvider,
  type Provider,
} from './storage'
import { speechSupported } from './useSpeech'

export function SettingsView() {
  const [provider, setProv] = useState<Provider>(getProvider)
  const [gemini, setGemini] = useState(getGeminiKey)
  const [claude, setClaude] = useState(getApiKey)
  const [msg, setMsg] = useState<string | null>(null)

  const save = () => {
    setProvider(provider)
    setGeminiKey(gemini.trim())
    setApiKey(claude.trim())
    setMsg('Salvo ✓ Agora é só gravar.')
  }

  const setupLink = gemini.trim()
    ? `${location.origin}${location.pathname}#/chave/${encodeURIComponent(gemini.trim())}`
    : ''

  const shareSetup = async () => {
    if (!setupLink) return
    const text = 'Abra este link no celular para deixar o app de reuniões pronto:'
    if (navigator.share) {
      try {
        await navigator.share({ title: 'App de reuniões', text, url: setupLink })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(setupLink)
      setMsg('Link copiado ✓ Mande pelo WhatsApp.')
    } catch {
      setMsg('Não foi possível copiar.')
    }
  }

  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn light" aria-label="Voltar" onClick={() => (location.hash = '#/')}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">Configurações</h1>
      </header>

      <main className="content">
        <section className="card">
          <h2 className="card-title">Inteligência artificial</h2>

          <div className="segmented" style={{ margin: '10px 0' }}>
            <button className={provider === 'gemini' ? 'on' : ''} onClick={() => setProv('gemini')}>
              Gemini (grátis)
            </button>
            <button className={provider === 'claude' ? 'on' : ''} onClick={() => setProv('claude')}>
              Claude (pago)
            </button>
          </div>

          {provider === 'gemini' ? (
            <>
              <p className="small">Faça isso uma vez só:</p>
              <ol className="small steps">
                <li>
                  Toque em{' '}
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                    <strong>criar chave grátis</strong>
                  </a>{' '}
                  e entre com sua conta Google.
                </li>
                <li>
                  Toque em <strong>Create API key</strong> (Criar chave) e copie a chave.
                </li>
                <li>Cole aqui embaixo e toque em Salvar.</li>
              </ol>
              <input
                className="input"
                type="password"
                autoComplete="off"
                placeholder="Cole a chave do Gemini aqui"
                value={gemini}
                onChange={(e) => {
                  setGemini(e.target.value)
                  setMsg(null)
                }}
              />
              <p className="muted small">Grátis, sem cartão.</p>
            </>
          ) : (
            <>
              <p className="muted small">
                Exige créditos pagos na conta da API (platform.claude.com). A assinatura do claude.ai não serve.
              </p>
              <input
                className="input"
                type="password"
                autoComplete="off"
                placeholder="sk-ant-..."
                value={claude}
                onChange={(e) => {
                  setClaude(e.target.value)
                  setMsg(null)
                }}
              />
            </>
          )}

          <button className="btn primary block" onClick={save}>
            Salvar
          </button>
          {msg && <p className="small center" style={{ marginTop: 10 }}>{msg}</p>}
        </section>

        {provider === 'gemini' && setupLink && (
          <section className="card">
            <h2 className="card-title">Configurar outro celular</h2>
            <p className="muted small">Quem abrir o link já recebe o app pronto. Contém sua chave: mande só para quem confia.</p>
            <button className="btn block" onClick={shareSetup}>
              <Icon name="share" size={18} /> Enviar link de configuração
            </button>
          </section>
        )}

        <section className="card soft">
          <h2 className="card-title">Dicas</h2>
          <ul className="small tips">
            <li>
              Transcrição neste aparelho: {speechSupported() ? <strong>funciona ✓</strong> : <strong>use Safari ou Chrome</strong>}
            </li>
            <li>iPhone: ative o Ditado em Ajustes › Geral › Teclado.</li>
            <li>Deixe o app aberto durante a reunião.</li>
            <li>Diga o nome da pessoa ao combinar uma tarefa.</li>
            <li>Instale: Compartilhar › Adicionar à Tela de Início.</li>
          </ul>
        </section>

        <button className="btn block" onClick={() => (location.hash = '#/boas-vindas')}>
          Ver apresentação do app
        </button>
      </main>
    </div>
  )
}
