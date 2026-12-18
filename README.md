# App de Reuniões

Web app para celular que:

1. **Transcreve a reunião ao vivo** com o reconhecimento de voz gratuito do navegador (Web Speech API), em português.
2. **Faz o resumo** (resumo curto, resumo detalhado por tema e decisões) com IA: **Gemini (grátis)** ou Claude (pago).
3. **Lista as tarefas** com **responsável** e **prazo**, quando forem ditos na reunião.

Também dá para marcar tarefas como feitas, editar tudo, ouvir o resumo em voz alta, colar uma transcrição pronta e compartilhar ou salvar o relatório em PDF.

## Como usar no iPhone

1. Abra o link do app no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Em **Configurações** no app, crie uma chave grátis do Gemini em https://aistudio.google.com/apikey e cole no app (uma vez só). Para configurar outro celular, use **Enviar link de configuração**.
4. Ative o Ditado do iPhone: **Ajustes → Geral → Teclado → Ativar Ditado**.
5. Toque em **Nova reunião → Começar**. Deixe o app aberto e a tela ligada até o fim e toque em **Encerrar**.

## Limitações da transcrição gratuita

- Funciona só **ao vivo**: não transcreve arquivos de áudio gravados antes.
- **Não separa quem está falando.** O responsável pela tarefa é identificado pelo contexto ("João, você fica com isso"). Diga o nome ao combinar.
- Precisa de internet, e o app precisa ficar aberto na tela durante a reunião.
- A qualidade depende do microfone e do barulho no ambiente.

## Privacidade

As reuniões e a chave da API ficam salvas **só no aparelho** (armazenamento local do navegador). O texto da transcrição é enviado ao Google (Gemini) ou à Anthropic (Claude) apenas para gerar o resumo. No plano grátis do Gemini, o Google pode usar os dados para melhorar os produtos dele. No iPhone, o áudio passa pelo reconhecimento de voz da Apple; no Chrome, pelo do Google.

## Desenvolvimento

```bash
npm install
npm run dev      # servidor local
npm run build    # gera a pasta dist/
```

O deploy no GitHub Pages é feito pelo workflow `.github/workflows/deploy.yml` a cada push na branch `main`.
