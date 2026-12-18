import type { Meeting, Segment } from './types'

export function hms(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':')
}

export function transcriptToText(segments: Segment[]): string {
  return segments.map((s) => `[${hms(s.t)}] ${s.text}`).join('\n')
}

/** Converte o texto editado de volta em segmentos. Linhas sem [hh:mm:ss] herdam o tempo anterior. */
export function textToTranscript(text: string): Segment[] {
  const out: Segment[] = []
  let last = 0
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const m = trimmed.match(/^\[(\d{1,2}):(\d{2}):(\d{2})\]\s*(.*)$/)
    if (m) {
      last = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
      if (m[4]) out.push({ t: last, text: m[4] })
    } else {
      out.push({ t: last, text: trimmed })
    }
  }
  return out
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function reportText(m: Meeting): string {
  const lines: string[] = []
  lines.push(m.titulo)
  lines.push(`${formatDate(m.criadaEm)} · duração ${hms(m.duracao)}`)
  lines.push('')
  if (m.resumo) {
    lines.push('RESUMO', m.resumo, '')
  }
  if (m.decisoes?.length) {
    lines.push('DECISÕES')
    m.decisoes.forEach((d) => lines.push(`• ${d}`))
    lines.push('')
  }
  if (m.tarefas.length) {
    lines.push('TAREFAS')
    m.tarefas.forEach((t) => {
      const extra = [
        t.responsavel ? `Responsável: ${t.responsavel}` : 'Responsável: não definido',
        t.prazo ? `Prazo: ${t.prazo}` : 'Prazo: não definido',
      ].join(' · ')
      lines.push(`${t.feita ? '☑' : '☐'} ${t.descricao}`, `   ${extra}`)
    })
    lines.push('')
  }
  if (m.resumoDetalhado?.length) {
    lines.push('RESUMO DETALHADO')
    m.resumoDetalhado.forEach((s) => {
      lines.push(s.titulo.toUpperCase())
      s.itens.forEach((i) => lines.push(`• ${i}`))
      lines.push('')
    })
  }
  return lines.join('\n').trim()
}
