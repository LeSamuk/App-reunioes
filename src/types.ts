export interface Segment {
  /** segundos desde o início da gravação */
  t: number
  text: string
}

export interface Task {
  id: string
  descricao: string
  responsavel: string | null
  prazo: string | null
  /** momento da reunião em que foi citada, ex: 00:15:00 */
  momento: string | null
  feita: boolean
}

export interface DetailSection {
  titulo: string
  itens: string[]
}

export interface Meeting {
  id: string
  titulo: string
  criadaEm: string // ISO
  duracao: number // segundos
  transcricao: Segment[]
  resumo: string | null
  resumoDetalhado: DetailSection[] | null
  decisoes: string[] | null
  tarefas: Task[]
  analisadaEm: string | null
}
