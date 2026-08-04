# Tarefas do Dia

App desktop nativo para Windows para registrar as tarefas e eventos do dia, com
visualização em **cards** e **calendário**, **lembretes** com antecedência configurável e
**abertura automática** no primeiro desbloqueio do computador pela manhã. Os dados ficam
salvos localmente — **sem login e sem nuvem**.

## Recursos

- **Duas visualizações**: cards agrupados por dia e calendário mensal.
- **Lembretes**: notificação nativa do Windows antes do evento. Presets de 5, 10, 15, 30,
  60 e 120 minutos, ou um valor personalizado em minutos.
- **Abertura automática matinal**: no primeiro desbloqueio do PC dentro da janela de
  horário configurada (padrão 05:00–12:00), o app abre sozinho maximizado — uma vez por dia.
- **Fica na bandeja**: fechar a janela (X) apenas esconde o app na bandeja do sistema, para
  os lembretes e a abertura automática continuarem funcionando. Para encerrar de vez, use
  "Sair" no menu da bandeja.
- **Inicia com o Windows** (configurável).
- **Persistência local**: tudo é salvo em arquivos JSON na pasta de dados do usuário.

## Requisitos

- Windows 10/11
- Node.js 20+ e npm (apenas para desenvolvimento/build)

## Desenvolvimento

```bash
npm install
npm run dev
```

`npm run dev` abre o app em modo desenvolvimento (Electron + recarregamento do renderer).

> Dica: a interface também pode ser aberta em um navegador comum apontando para a URL do
> Vite mostrada no terminal. Fora do Electron, o app usa um armazenamento de teste em
> `localStorage` (sem lembretes nativos e sem abertura automática) — útil só para ajustes
> visuais.

## Build e instalador

```bash
npm run build      # compila main, preload e renderer
npm run dist:win   # gera o instalador NSIS em release/
```

O instalador (`.exe`) é gerado em `release/`. Ele cria atalhos no Menu Iniciar e na área de
trabalho e, ao instalar, pode iniciar o app automaticamente.

> **Aviso sobre o SmartScreen:** o instalador não é assinado digitalmente, então na
> primeira execução o Windows pode exibir "O Windows protegeu o computador". Clique em
> **Mais informações → Executar assim mesmo**. Isso acontece uma vez por instalação e é
> esperado para um app pessoal sem certificado de código.

## Onde os dados ficam salvos

Arquivos JSON em `%APPDATA%\tarefas-do-dia`:

- `tasks.json` — as tarefas
- `settings.json` — as configurações

As gravações são atômicas (arquivo temporário + rename), evitando corrupção se o app for
encerrado no meio de uma escrita.

## Configurações

Abra pela engrenagem no canto superior direito:

- **Abrir automaticamente de manhã** (liga/desliga) e a **janela de horário** (início/fim).
- **Lembrete padrão** para novas tarefas.
- **Iniciar com o Windows**.

## Como testar os recursos nativos (na sua máquina)

Alguns comportamentos dependem do Windows e do app instalado/rodando de verdade:

1. **Lembrete/notificação**: crie uma tarefa com horário para daqui a ~2 minutos e lembrete
   de 1 minuto. Em cerca de 1 minuto deve aparecer a notificação nativa do Windows.
2. **Fechar vai para a bandeja**: clique no X — a janela some, mas o ícone continua na
   bandeja (perto do relógio). Clique duas vezes no ícone para reabrir; use "Sair" para
   encerrar.
3. **Abertura automática matinal**: em Configurações, ajuste a janela da manhã para conter
   o horário atual (ex.: início = agora - 5 min, fim = agora + 30 min), deixe o app rodando
   na bandeja, bloqueie o Windows (tecla Windows + L) e desbloqueie. O app deve abrir
   maximizado. Só acontece uma vez por dia.
4. **Iniciar com o Windows**: ative a opção, reinicie a sessão e confira em
   *Configurações do Windows → Aplicativos → Inicialização* que "Tarefas do Dia" aparece
   listado.

## Estrutura do projeto

```
src/
  shared/         Tipos e constantes compartilhados entre processos
  main/           Processo principal do Electron
    index.ts        Bootstrap, instância única, ciclo de vida
    window.ts       Janela principal (X esconde na bandeja, abrir maximizado)
    tray.ts         Ícone e menu da bandeja
    store.ts        Persistência JSON local (escrita atômica)
    scheduler.ts    Agenda a próxima notificação de lembrete
    notifications.ts Notificações nativas do Windows
    unlock-watcher.ts Detecção do desbloqueio + abertura automática matinal
    auto-launch.ts  Iniciar com o Windows
    ipc.ts          Handlers IPC (validam toda entrada do renderer)
  preload/        Ponte segura (contextBridge) entre main e renderer
  renderer/       Interface (React + Tailwind + shadcn/ui + Framer Motion)
```

## Tecnologias

Electron, React, TypeScript, electron-vite, Tailwind CSS v4, shadcn/ui, Framer Motion,
react-hook-form + zod, date-fns, electron-builder.
