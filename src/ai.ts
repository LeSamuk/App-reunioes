import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { formatDate, hms, transcriptToText } from './format'
import { getApiKey, newId } from './storage'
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

export async function analyzeMeeting(m: Meeting): Promise<Analysis> {
  const transcript = transcriptToText(m.transcricao)
  if (!transcript.trim()) throw new Error('A transcrição está vazia.')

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
        content: `Data da reunião: ${formatDate(m.criadaEm)}\nDuração: ${hms(m.duracao)}\n\n<transcricao>\n${transcript}\n</transcricao>`,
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
