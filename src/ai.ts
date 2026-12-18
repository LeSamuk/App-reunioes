import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { formatDate, hms, transcriptToText } from './format'
import { getApiKey, getGeminiKey, getProvider, newId } from './storage'
import type { Meeting } from './types'

const MODEL = 'claude-opus-5-5'

const AnalysisSchema = z.object({
  titulo: z.string().describe('Título curto e descritivo da reunião'),
  resumo: z.string().describe('Resumo em 1 a 3 parágrafos'),
  resumoDetalhado: z
    .array(
      z.object({
        titulo: z.string().describe('Tema da seção, ex: Processos de avaliação'),
        itens: z.array(z.string()),
      }),
    )
    .describe('Pontos discutidos, agrupados por tema'),
  decisoes: z.array(z.string()).describe('Decisões tomadas na reunião'),
  tarefas: z.array(
    z.object({
      descricao: z.string().describe('O que precisa ser feito, começando com verbo'),
      responsavel: z
        .string()
        .nullable()
        .describe('Quem ficou responsável, somente se foi dito ou fica claro na reunião; senão null'),
      prazo: z
        .string()
        .nullable()
        .describe('Prazo, somente se foi informado na reunião; senão null'),
      momento: z
        .string()
        .nullable()
        .describe('Marca de tempo hh:mm:ss em que a tarefa foi mencionada, se houver'),
    }),
  ),
})

export type Analysis = z.infer<typeof AnalysisSchema>

const SYSTEM = `Você analisa transcrições de reuniões em português do Brasil e produz um resumo e a lista de tarefas.

A transcrição vem do reconhecimento de voz do navegador: não separa quem está falando, não tem pontuação confiável e pode ter palavras trocadas. Interprete pelo contexto e corrija erros óbvios de reconhecimento nos textos que você escrever, sem inventar fatos.

Tarefas:
- Inclua apenas ações combinadas ou atribuídas na reunião, não temas genéricos.
- "responsavel": preencha somente se um nome, cargo ou pessoa for indicado ("o João vai...", "fica com você, Maria", "eu faço isso" quando der para saber quem fala). Se não der para saber, use null. Nunca chute.
- "prazo": preencha somente se um prazo foi dito. Mantenha como foi falado e, quando for relativo ("sexta que vem", "dia 15"), acrescente entre parênteses a data provável calculada a partir da data da reunião, ex: "dia 15 (15/01/2027)". Se não houve prazo, use null.
- "momento": a marca [hh:mm:ss] da linha onde a tarefa aparece.

Escreva tudo em português do Brasil, de forma objetiva. Se a transcrição for curta ou sem conteúdo útil, diga isso no resumo e devolva listas vazias.`

function client() {
  const apiKey = getApiKey()
  if (!apiKey) throw new Error('Configure sua chave da API do Claude em Configurações.')
  // App pessoal: a chave fica só no aparelho do usuário e é enviada direto para a Anthropic.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
}

function userPrompt(m: Meeting, transcript: string) {
  return `Data da reunião: ${formatDate(m.criadaEm)}\nDuração: ${hms(m.duracao)}\n\n<transcricao>\n${transcript}\n</transcricao>`
}

export async function analyzeMeeting(m: Meeting): Promise<Analysis> {
  const transcript = transcriptToText(m.transcricao)
  if (!transcript.trim()) throw new Error('A transcrição está vazia.')
  return getProvider() === 'claude' ? analyzeWithClaude(m, transcript) : analyzeWithGemini(m, transcript)
}

/* ---------- Gemini (gratuito) ---------- */

class FriendlyError extends Error {}

// aliases mantidos pelo Google; se o primeiro não existir mais, tenta o seguinte
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash']

const S = (type: string, extra: Record<string, unknown> = {}) => ({ type, ...extra })
const GEMINI_SCHEMA = S('OBJECT', {
  properties: {
    titulo: S('STRING'),
    resumo: S('STRING'),
    resumoDetalhado: S('ARRAY', {
      items: S('OBJECT', {
        properties: { titulo: S('STRING'), itens: S('ARRAY', { items: S('STRING') }) },
        required: ['titulo', 'itens'],
      }),
    }),
    decisoes: S('ARRAY', { items: S('STRING') }),
    tarefas: S('ARRAY', {
      items: S('OBJECT', {
        properties: {
          descricao: S('STRING'),
          responsavel: S('STRING', { nullable: true }),
          prazo: S('STRING', { nullable: true }),
          momento: S('STRING', { nullable: true }),
        },
        required: ['descricao', 'responsavel', 'prazo', 'momento'],
      }),
    }),
  },
  required: ['titulo', 'resumo', 'resumoDetalhado', 'decisoes', 'tarefas'],
  propertyOrdering: ['titulo', 'resumo', 'resumoDetalhado', 'decisoes', 'tarefas'],
})

async function analyzeWithGemini(m: Meeting, transcript: string): Promise<Analysis> {
  const key = getGeminiKey()
  if (!key) throw new FriendlyError('Configure sua chave gratuita do Gemini em Configurações.')

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt(m, transcript) }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: GEMINI_SCHEMA },
  })

  let lastError = ''
  for (const model of GEMINI_MODELS) {
    let res: Response
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body,
      })
    } catch {
      throw new FriendlyError('Sem conexão com a internet.')
    }
    const data = await res.json().catch(() => ({}))
    if (res.status === 404) {
      lastError = data?.error?.message ?? 'modelo não encontrado'
      continue
    }
    if (!res.ok) {
      const msg: string = data?.error?.message ?? ''
      if (res.status === 400 && /api key/i.test(msg)) throw new FriendlyError('Chave do Gemini inválida. Confira em Configurações.')
      if (res.status === 403) throw new FriendlyError('Chave do Gemini sem permissão. Crie uma nova em aistudio.google.com.')
      if (res.status === 429) {
        throw new FriendlyError('Limite gratuito do Gemini atingido por hoje (ou por agora). Espere um pouco e tente de novo.')
      }
      throw new FriendlyError(`Erro do Gemini (${res.status}): ${msg || 'desconhecido'}`)
    }
    const text: string | undefined = data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('')
    if (!text) throw new FriendlyError('O Gemini não devolveu resposta. Tente de novo.')
    try {
      return AnalysisSchema.parse(JSON.parse(text))
    } catch {
      throw new FriendlyError('Não foi possível ler a resposta do Gemini. Tente de novo.')
    }
  }
  throw new FriendlyError(`Nenhum modelo do Gemini disponível: ${lastError}`)
}

/* ---------- Claude (pago) ---------- */

async function analyzeWithClaude(m: Meeting, transcript: string): Promise<Analysis> {
  const response = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(AnalysisSchema) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: userPrompt(m, transcript),
      },
    ],
  })

  if (response.stop_reason === 'refusal') {
    throw new Error('O Claude não conseguiu analisar esta transcrição.')
  }
  if (response.stop_reason === 'max_tokens') {
    throw new Error('A resposta ficou longa demais. Tente de novo.')
  }
  if (!response.parsed_output) throw new Error('Não foi possível ler a resposta do Claude.')
  return response.parsed_output
}

export function applyAnalysis(
  m: Meeting,
  a: Analysis,
  part: 'tudo' | 'tarefas' | 'resumo' | 'detalhado' = 'tudo',
): Meeting {
  const next = { ...m, analisadaEm: new Date().toISOString() }
  if (part === 'tudo' || part === 'resumo') next.resumo = a.resumo
  if (part === 'tudo' || part === 'detalhado') {
    next.resumoDetalhado = a.resumoDetalhado
    next.decisoes = a.decisoes
  }
  if (part === 'tudo' || part === 'tarefas') {
    next.tarefas = a.tarefas.map((t) => ({ ...t, id: newId(), feita: false }))
  }
  if (part === 'tudo' && (!m.titulo || m.titulo.startsWith('Reunião de '))) next.titulo = a.titulo
  return next
}

export function describeError(err: unknown): string {
  if (err instanceof FriendlyError) return err.message
  if (err instanceof Anthropic.AuthenticationError) return 'Chave da API inválida. Confira em Configurações.'
  if (err instanceof Anthropic.PermissionDeniedError) return 'Sua chave não tem permissão para usar este modelo.'
  if (err instanceof Anthropic.RateLimitError) return 'Limite de uso atingido. Espere um pouco e tente de novo.'
  if (err instanceof Anthropic.APIConnectionError) return 'Sem conexão com a internet.'
  if (err instanceof Anthropic.APIError) {
    const msg = err.message.toLowerCase()
    if (msg.includes('credit')) return 'Sua conta da API está sem créditos.'
    return `Erro da API (${err.status ?? '?'}): ${err.message}`
  }
  return err instanceof Error ? err.message : String(err)
}
