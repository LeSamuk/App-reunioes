import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/**
 * Atualização automática: o GitHub Pages guarda a página por alguns minutos.
 * Ao abrir ou voltar para o app, confere se há versão nova e recarrega.
 */
async function checkForUpdate() {
  try {
    const res = await fetch(`./index.html?t=${Date.now()}`, { cache: 'no-store' })
    const html = await res.text()
    const latest = html.match(/assets\/index-[\w-]+\.js/)?.[0]
    const current = document.querySelector<HTMLScriptElement>('script[src*="assets/index-"]')?.src
    if (!latest || !current || current.includes(latest)) return
    // tenta uma vez por versão, num endereço novo (fora do cache)
    if (sessionStorage.getItem('reunioes.updateTried') === latest) return
    sessionStorage.setItem('reunioes.updateTried', latest)
    const v = latest.replace(/\W/g, '').slice(-10)
    location.replace(`${location.pathname}?v=${v}${location.hash}`)
  } catch {
    /* offline: segue com a versão atual */
  }
}

if (import.meta.env.PROD) {
  checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  })
}
