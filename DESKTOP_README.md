# Weper Desktop (Windows)

A Weper Desktop é o painel da Weper empacotado em Electron, com impressão nativa, notificações do Windows, bandeja e janelas para vários monitores.
Ela não é um segundo app React. O build da Desktop sai do mesmo `src/` da web. O que é exclusivo da Desktop só liga quando existe `window.weperDesktop`, e no navegador nada muda.

- Branch: `feature/weper-desktop` no `orderix-web` e no `orderix-backend`.
- Plataforma: Windows 10 e 11, x64. Não há versão para macOS nem para Linux.
- Funcionamento: só online. Não há modo offline, venda offline, banco local de pedidos, TEF, pinpad nem balança.

## Estrutura

```
orderix-web/
├── src/                          # o mesmo React da web
│   ├── desktop/                  # código da Desktop que roda no React
│   │   ├── desktopBridge.js      # isDesktop()/getDesktop(): ponte opcional, null no navegador
│   │   ├── DesktopRuntime.jsx    # roda no /app: impressão automática, notificação, conexão, navegação
│   │   ├── autoPrintEngine.js    # decide o que imprimir (puro, com testes)
│   │   └── DesktopSettingsSection.jsx  # Configurações → Weper Desktop
│   ├── printing/thermalPrint.js  # na Desktop, a comanda vai para a fila nativa (mesmo HTML)
│   ├── config/desktopRelease.js  # versão e URL do instalador para /download (vazio = botão desligado)
│   └── routes/home/features/DesktopDownloadPage.js   # página pública /download
└── desktop/                      # pacote Electron, com package.json próprio
    ├── config/environments.json  # development, homolog e production (só URLs públicas)
    ├── electron-builder.config.js
    ├── resources/                # ícone, .ico, bandeja, splash
    ├── scripts/                  # dev.js, build-renderer.js
    ├── src/
    │   ├── main/                 # processo principal: index, janelas, protocolo weper://, segurança, bandeja
    │   ├── preload/index.js      # contextBridge → window.weperDesktop (sandbox)
    │   ├── ipc/                  # canais permitidos, validação e handlers
    │   └── services/             # printer (fila e impressão), notifications, updates, settings, logging
    └── test/                     # node:test (fila, IPC, configurações, janelas)
```

O Electron fica em `desktop/package.json`, fora das dependências da web. Assim o `npm ci` da web, o CI e o deploy do Render não baixam o Electron.

## Como funciona

### Processos
| Processo | Papel |
|---|---|
| Main (`desktop/src/main`) | Janelas, bandeja, protocolo `weper://app`, fila de impressão, impressão nativa, notificações, atualização e configurações locais |
| Preload (`desktop/src/preload`) | Expõe `window.weperDesktop` com funções fechadas. Não expõe `ipcRenderer`, `require` nem Node |
| Renderer | O React da Weper, servido de `desktop/renderer` (build local, nada remoto com privilégio) |

### Telas
- O build do React é servido por um protocolo próprio, `weper://app`, com fallback para `index.html`. Por isso o `BrowserRouter` funciona sem servidor.
- Cada resposta leva CSP. O script inline do tema entra por hash sha256, sem `unsafe-inline` em script.
- A janela principal abre em `/app`, e o login é o mesmo da web: JWT em `localStorage`, mesmo backend, mesmas permissões e a mesma régua de assinatura.
- Janelas de módulo (PDV, KDS e Pedidos) usam a mesma sessão e guardam a posição por monitor. Só a janela principal imprime e notifica.

### Impressão
1. **Manual.** O botão "Imprimir" de sempre (`ThermalPrintPanel`) monta o mesmo HTML. Na Desktop, `openThermalPrint` manda esse HTML para a fila (`desktop.print.enqueue`) em vez do iframe.
   - Setor: comanda comum vai para o Caixa, a via de cozinha para a Cozinha e a via do motoboy para o Delivery.
   - Com a impressão silenciosa desligada, volta ao diálogo do Windows.
2. **Automática.** O `DesktopRuntime` só roda na janela principal e para papéis com acesso à cozinha. Ele ouve o mesmo WebSocket `/ws/sync` da tela (uma conexão por janela) e, como contingência, um intervalo de 15 s sem WebSocket ou de 60 s com ele. A cada sinal, lê `GET /kitchen/orders`:
   - Só imprime pedido `ACTIVE`. Pedido `HELD`, que espera pagamento ou confirmação, não está nessa lista, então a regra de liberação continua toda no backend.
   - Só imprime pedido "novo": o que apareceu depois que o motor começou a olhar. Na primeira leitura depois de abrir o app, entram só os criados há menos de 10 minutos.
   - Para cada setor marcado neste computador e no canal do pedido, a ordem é:
     1. confere o registro local (`print.check`);
     2. pede a reserva ao servidor (`POST /kitchen/print-claims`);
     3. monta a via (cozinha, ou motoboy com QR) e enfileira.
3. **Fila** (`desktop/src/services/printer/printQueue.js`):
   - Registro (loja, pedido, setor) gravado em disco **antes** de imprimir.
   - Status: Pendente → Processando → Enviado à impressora, ou Falha, ou Cancelado.
   - Só repete sozinha a falha que aconteceu antes de chegar ao spooler, como impressora não encontrada ou comanda que não carregou: até 3 tentativas, com espera de 5, 15 e 45 s.
   - Falha durante o envio, tempo esgotado ou app fechado no meio da impressão viram **Falha incerta**, sem reenvio automático. A reimpressão é um trabalho novo, pedido pelo operador.
   - Pendente com mais de 30 min é cancelado. Troca de loja cancela o que estava pendente da outra.
   - "Enviado à impressora" quer dizer que o Windows recebeu a comanda. Isso não confirma o papel.
   - A comanda enviada é apagada do disco. A que falhou fica até 24 h, para permitir a reimpressão.
4. **Impressão nativa** (`printerService.js`):
   - Janela oculta, em sandbox e numa partição sem rede (só `data:`). A CSP não deixa a comanda carregar nada de fora.
   - Usa `webContents.print({ silent: true, deviceName, margins: none, pageSize })`, com largura de 58 ou 80 mm e altura igual à do cupom.
   - Faz uma chamada por via, porque alguns drivers térmicos ignoram o campo `copies`.

### Duplicidade
| Situação | Proteção |
|---|---|
| Evento repetido, reconexão do WebSocket, mudança de status | Registro local por (loja, pedido, setor) e o conjunto "novo" do motor |
| Reinício do app | Registro em `%APPDATA%\Weper Desktop\print-queue.json`; o que estava "Processando" vira Falha incerta |
| Várias janelas | Só a principal imprime; o IPC recusa `kind: auto` vindo de outra janela |
| Duas instâncias | `requestSingleInstanceLock`: a segunda instância só foca a primeira |
| Vários computadores | Cada um marca os setores pelos quais é responsável, e o servidor reserva (loja, pedido, setor) para o primeiro. Os outros recebem `granted=false` |

### Backend (`orderix-backend`, branch `feature/weper-desktop`)
- `POST /kitchen/print-claims` com `{ orderId, sector: CAIXA|COZINHA|EXPEDICAO|DELIVERY, deviceId, deviceLabel }` devolve `{ granted, holderLabel, claimedAt }`.
  - Fica sob `/kitchen/**`, com os papéis da leitura do KDS.
  - O pedido precisa ser da loja do JWT (`existsByIdAndStore_Id`).
  - A reserva é atômica por `INSERT … ON CONFLICT DO NOTHING` na unique (loja, pedido, setor).
  - O mesmo computador pedindo de novo recebe `granted=true`.
  - Na assinatura em modo limitado essa chamada é liberada, como o status da cozinha, porque não abre operação nova.
- Migração `V114__kitchen_print_claim.sql`: só cria a tabela e o CHECK de setor.
  - A numeração parte da V113, que está em `feature/store-billing-test`, a base desta branch. A `staging` do backend ainda está na V108.
- Sem o endpoint (backend antigo, que responde 404), a Desktop segue com a coordenação só local: cada setor deve ter um único computador responsável.

### Configurações locais
- `%APPDATA%\Weper Desktop\settings.json` guarda o id deste computador, o comportamento do app, as impressoras **por loja** e a posição das janelas.
- Nada disso sobe ao servidor, e os nomes de impressora não passam para outro computador.
- O instalador preserva a pasta nas atualizações, e a desinstalação não a apaga.
- Logs ficam em `%APPDATA%\Weper Desktop\logs`, em rotação de 3 arquivos de 2 MB.
  - Tokens, e-mails, telefones, CPF/CNPJ, endereços e o conteúdo da comanda são removidos antes de gravar.
  - "Exportar diagnóstico" junta os logs e o resumo da fila.

### Segurança
- `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true` em todas as janelas, sem `webview`.
- O IPC tem uma lista fechada de canais. Cada chamada confere a origem (`weper://app`, frame principal) e valida os argumentos.
- A navegação fica presa à origem do app. Link `https`, `mailto` e `tel` abre no navegador padrão; o resto é bloqueado.
- `window.open` só é permitido para a janela em branco que o próprio app preenche (QR em A4).
- Permissões do navegador ficam negadas, exceto copiar e tela cheia.
- A validação de certificado HTTPS é a padrão do Chromium e não há handler de `certificate-error`.
- Nenhum segredo vai no executável. `environments.json` só tem URLs públicas.
- Limitação conhecida: o JWT continua em `localStorage`, como na web. Mover para `safeStorage` exigiria mudar `services/session.js` e o comportamento da web.

### Conexão
- O overlay "Sem internet" ou "Sem conexão com a Weper" bloqueia a tela enquanto não houver conexão.
- O gatilho é o evento `offline` do Windows, ou duas falhas de rede seguidas ao ler a cozinha.
- A reconexão consulta `/health` com espera de 5 a 60 s. Ao voltar, o motor roda de novo.
- A fila local preserva o que já estava Pendente, e o que estiver velho é cancelado.
- Na volta roda o ciclo completo do motor: o pedido que chegou durante a queda imprime, notifica e toca o alarme.
- O aviso (`src/desktop/OfflineNotice.jsx`) prende o foco e mostra a contagem até a próxima tentativa.
- O WebSocket é trocado na hora quando a internet volta ou o computador acorda da suspensão (`storeSyncSocket.js`, vale também para a web).

### Queda de tela
- Erro de uma tela do painel fica contido no `ErrorBoundary` (`src/commons/errors`): o menu e a impressão automática continuam.
- Se o processo da tela cair ou a tela não carregar, a janela recarrega sozinha até 3 vezes em 5 minutos (`crashGuard.js`). Depois disso, pergunta ao operador em vez de recarregar sem fim. Vale para a janela principal e para as de módulo.

### Tamanho da janela
- O mínimo é 1024x640, ou a área útil do menor monitor quando ela for menor (ex.: 1366x768 com escala de 125%).
- Com até 820 px de altura, o painel usa espaçamento compacto (`WorkspaceRebrand.css`).

## Comandos (Windows, PowerShell, dentro de `orderix-web`)

```powershell
npm run desktop:install          # instala Electron e electron-builder em desktop/
npm run desktop:test             # testes do processo principal (node:test)
npm run desktop:dev              # dev server do React + Electron (API: WEPER_DESKTOP_API_URL ou http://localhost:8081)
```

```powershell
$env:WEPER_DESKTOP_ENV = "homolog"; npm run desktop:build   # só o React em desktop/renderer
$env:WEPER_DESKTOP_ENV = "homolog"; npm run desktop:dist    # build + instalador NSIS
```

- O instalador sai em `desktop/dist/Weper-Desktop-Setup-x64.exe`.
- A versão sem instalador, útil para teste rápido, sai em `desktop/dist/win-unpacked/WeperDesktop.exe` (`npm --prefix desktop run pack`).
- `WEPER_DESKTOP_ENV` aceita `homolog` (padrão) ou `production` e define a API embutida no build.
- **Primeiro build no Windows sem Modo de Desenvolvedor.** O electron-builder baixa o pacote `winCodeSign`, que traz dois links simbólicos de macOS. Sem permissão para criar symlink, a extração falha com `Cannot create symbolic link`. Há duas saídas:
  - ligar o Modo de Desenvolvedor do Windows;
  - extrair o pacote uma vez à mão, ignorando os dois links (que não são usados no Windows):

    ```powershell
    cd "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign"
    & "<orderix-web>\desktop\node_modules\7zip-bin\win\x64\7za.exe" x -y (Get-ChildItem *.7z | Select-Object -First 1).Name -owinCodeSign-2.6.0
    ```

### Variáveis do build (nenhuma vai para o repositório)
| Variável | Uso |
|---|---|
| `WEPER_DESKTOP_ENV` | `homolog` ou `production` |
| `WEPER_DESKTOP_UPDATE_URL` | URL do canal de atualização (gera `latest.yml`/`beta.yml`). Sem ela, a atualização automática fica desligada |
| `CSC_LINK`, `CSC_KEY_PASSWORD` | Certificado de assinatura de código (electron-builder). Sem ele o instalador sai sem assinatura |
| `WEPER_DESKTOP_PUBLISHER` | Nome do publicador do certificado (o electron-updater confere a assinatura do instalador baixado) |

## Pré-requisitos de ambiente (ainda não feitos)
1. **CORS e WebSocket.** O app chama a API da origem `weper://app`, então `CORS_ALLOWED_ORIGINS` da homologação e da produção precisa incluir `weper://app`. O mesmo vale para o `/ws/sync`, que usa a mesma lista. É uma mudança de env no Render, a ser feita por quem administra.
2. **Migração V114.** Ela entra com o deploy do backend desta branch. Sem ela, a Desktop funciona só com a coordenação local.
3. **Homologação.** O `weper-staging-db` estava parado (V90) e expira. Validar antes de testar.

## Atualização automática
- Usa `electron-updater` com provedor genérico: `latest.yml` (produção) ou `beta.yml` (homologação), mais o instalador, num storage HTTPS.
- O app só verifica com `WEPER_DESKTOP_UPDATE_URL` ou `updates.url` configurados. Hoje os dois ambientes estão com `url: null`, e a atualização aparece como "Desligada" com o motivo.
- Produção exige instalador assinado (`allowUnsigned: false`). Sem certificado, a atualização automática de produção fica desligada, de propósito.
- O app baixa em segundo plano e instala ao fechar, ou quando o operador clica em "Instalar e reiniciar agora", com confirmação. Ele nunca reinicia sozinho.
- A integridade é conferida pelo sha512 do `latest.yml`. Com certificado, a assinatura do instalador também é conferida.

### Publicação futura
1. Comprar o certificado de assinatura de código.
   - OV custa cerca de R$ 1.000 a 2.500 por ano. EV elimina o aviso do SmartScreen mais rápido.
   - Configurar `CSC_LINK` e `CSC_KEY_PASSWORD` só na máquina ou no CI de build.
2. Criar o storage HTTPS. Uma opção é um bucket R2 público em `downloads.weper.com.br/desktop/{beta,latest}`, que reaproveita o Cloudflare R2 já usado.
3. Rodar `WEPER_DESKTOP_ENV=production WEPER_DESKTOP_UPDATE_URL=https://downloads.weper.com.br/desktop/latest npm run desktop:dist`.
4. Subir para o storage o `Weper-Desktop-Setup-x64.exe`, o `.blockmap` e o `latest.yml`.
5. Preencher `REACT_APP_DESKTOP_VERSION`, `REACT_APP_DESKTOP_DOWNLOAD_URL`, `REACT_APP_DESKTOP_SIZE_MB` e `REACT_APP_DESKTOP_SHA256` no build da web. Só então o botão de `/download` liga.

## Testes

| Suite | Comando |
|---|---|
| Processo principal (fila, IPC, configurações, janelas) | `npm run desktop:test` |
| Web: motor, desvio para a Desktop, seção e download | `npx react-scripts test src/desktop` |
| Web completa (regressão) | `npm test` |
| Backend: reserva de impressão e política de assinatura | `mvnw test -Dtest=KitchenPrintClaimServiceTest,SubscriptionAccessPolicyTest` |

### Medido em 09/12/2026 (Windows 10 Pro, 12 núcleos, build de homologação, tela de login)
- **Início:** 431 a 646 ms do processo até a tela principal carregada.
- **Memória:** 178 MB de memória privada nos 4 processos (principal, GPU, rede e renderer), a métrica do Gerenciador de Tarefas.
- **CPU parada:** 0% em 20 s.
- **Tamanhos:** o instalador `Weper-Desktop-Setup-x64.exe` tem 145 MB; instalado, ocupa 397 MB.
- **Instalação silenciosa por usuário (`/S`):** 6,7 s. Cria o atalho na área de trabalho e no Menu Iniciar e abre o app ao terminar.
- **Instância única:** com o app aberto, uma segunda execução não abre outra instância.
- **Desinstalação:** remove os atalhos e o registro e preserva `settings.json` e `print-queue.json` em `%APPDATA%\Weper Desktop`. Com o app fechado à força segundos antes, o `WeperDesktop.exe` ficou na pasta (arquivo ainda preso) e foi apagado à mão.
- **Impressoras (Electron 45 no Windows):** a lista vem com nome e descrição, mas sem a marca de padrão. Por isso a tela não indica qual é a padrão do Windows. Setor sem impressora imprime na padrão do Windows (comportamento do Chromium com `deviceName` vazio).

O resultado de cada execução, e o que ainda falta testar à mão (impressora física, vários computadores, instalação limpa), está no relatório da entrega. Cenário não testado não conta como validado.

## Extensões futuras
- Impressão por ESC/POS direto (USB ou rede) caberia como outro transporte no `printerService`, sem mudar a fila.
- Integrações fora do escopo desta versão (TEF, pinpad, balança, offline) não têm código nem abstração preparada.
