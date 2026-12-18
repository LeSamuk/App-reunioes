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
          <h2 className="card-title">Resumo automático</h2>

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
              <p className="muted small">
                Não tem custo e não pede cartão. O plano grátis tem um limite de usos por dia, suficiente para
                algumas reuniões.
              </p>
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
            <p className="muted small">
              Mande este link para outra pessoa. Quando ela abrir, o app já fica pronto, sem ela precisar criar
              chave. Mande só para quem você confia: o link contém a sua chave.
            </p>
            <button className="btn block" onClick={shareSetup}>
              <Icon name="share" size={18} /> Enviar link de configuração
            </button>
          </section>
        )}

        <section className="card">
          <h2 className="card-title">Instalar na tela inicial</h2>
          <ul className="muted small tips">
            <li>
              <strong>iPhone:</strong> no Safari, toque em Compartilhar › “Adicionar à Tela de Início”.
            </li>
            <li>
              <strong>Android:</strong> no Chrome, toque nos três pontinhos › “Adicionar à tela inicial”.
            </li>
          </ul>
        </section>

        <section className="card">
          <h2 className="card-title">Transcrição</h2>
          <p className="small">
            Neste navegador:{' '}
            {speechSupported() ? <strong>funciona ✓</strong> : <strong>não funciona ✗ (use Safari ou Chrome)</strong>}
          </p>
          <ul className="muted small tips">
            <li>Gratuita, feita pelo próprio celular, em português. Precisa de internet.</li>
            <li>
              <strong>iPhone:</strong> ative o Ditado em Ajustes › Geral › Teclado › Ativar Ditado.
            </li>
            <li>Deixe o app aberto e o celular perto de quem fala durante a reunião.</li>
            <li>Para aparecer o responsável pela tarefa, diga o nome da pessoa ao combinar.</li>
          </ul>
        </section>
      </main>
    </div>
  )
}
