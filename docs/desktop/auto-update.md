# Atualizações automáticas da Weper Desktop

A Weper Desktop procura uma versão nova, baixa em segundo plano e **só instala quando o operador clica em "Atualizar e reiniciar"**. Os arquivos saem direto do Cloudflare R2; a API, o Render e o PostgreSQL não participam.

## Situação em 12/12/2026
- O código está pronto na branch `feature/desktop-auto-update`. A versão é a **0.2.0**.
- Nada foi publicado. Faltam o bucket, o domínio, os secrets e a decisão sobre assinatura (seção 5).
- As versões 0.1.x não se atualizam. Quem tem uma delas instala a 0.2.0 à mão, uma última vez.

## 1. Como funciona
```
GitHub Actions ── instalador + blockmap ──► R2 (windows/stable) ◄── HTTPS ── Weper Desktop
              └─ latest.yml, por último ──►
```

| Parte | Onde |
|---|---|
| Regras (verificar, baixar, adiar, instalar) | `desktop/src/services/updates/updateService.js` |
| Operações que impedem o reinício | `desktop/src/services/updates/operationGuard.js` e `src/desktop/operation*.js` |
| Mensagens de erro | `desktop/src/services/updates/updateErrors.js` |
| Validação do endereço | `desktop/src/services/updates/feedUrl.js` |
| Aviso e tela "Sobre a Weper" | `src/desktop/updates/` |
| Ambientes e identidade | `desktop/config/environments.json` |
| Publicação | `desktop/scripts/publish-r2.js` e `.github/workflows/desktop-release.yml` |

- **Quando verifica:** 10 s depois de abrir, a cada 60 min e pelo botão em Configurações → Sobre a Weper.
- **Falha automática** vai só para o log, com 2 novas tentativas. Falha de uma verificação pedida aparece na tela.
- **Mesma versão com 3 falhas** (por exemplo, arquivo corrompido) deixa de ser baixada sozinha até o app reabrir ou o operador pedir.
- **Reiniciar depois** esconde o aviso por 12 h. A versão continua pronta em "Sobre a Weper".
- **Caixa obrigatória:** com a versão baixada, uma caixa mostra o que mudou e só oferece "Atualizar e reiniciar". Ela aparece ao abrir o app ou após 2 min sem uso, e só sem operação em andamento na janela. "Reiniciar depois", na faixa, vale até esse momento.
- **Saída da caixa:** só aparece se houver algo a concluir ou se a instalação já falhou nesta versão. Assim a loja nunca fica presa.
- **Fechar o app não instala** (`autoInstallOnAppQuit = false`).
- **A instalação é silenciosa.** Com janela, o instalador para em "Concluir" e o caixa fica sem a Weper até alguém clicar. No teste, o app voltou em 8 s.
- **Download diferencial:** o app compara os blockmaps e baixa só o que mudou. Se não der, baixa o arquivo inteiro. O R2 precisa manter as versões antigas.

### O que impede o reinício
Carrinho ou rascunho do balcão, produto sendo montado, fechamento de conta aberto, diálogos de caixa, configurações não salvas, diálogo com algo digitado, gravação em andamento na API e comandas na fila de impressão. O app lista o que falta e não oferece "forçar".

**O que o app não detecta:**
- pagamento em andamento na maquininha ou no celular do cliente, quando nenhuma tela da Weper está aberta para ele;
- comanda já entregue ao Windows e ainda parada na impressora;
- texto digitado em uma página fora de diálogo, exceto balcão e Configurações;
- operação em outro computador ou no navegador.

Oriente a loja a atualizar fora do pico.

## 2. Configurar o R2 (uma vez)
1. No Cloudflare, crie o bucket `weper-desktop-releases`, separado do bucket de imagens.
2. Em *Settings → Custom Domains*, ligue `updates.weper.com.br`. Deixe o `r2.dev` desligado.
3. Crie uma *Cache Rule* para `updates.weper.com.br` com caminho terminado em `latest.yml`: **Bypass cache**.
4. Crie um token de API do R2 com *Object Read & Write* **só nesse bucket**.

```
windows/stable/latest.yml                                  ← o que os clientes leem
windows/stable/Weper-Desktop-Setup-0.2.0-x64.exe           ← nunca sobrescrito
windows/stable/Weper-Desktop-Setup-0.2.0-x64.exe.blockmap
windows/stable/metadata/latest-0.2.0.yml                   ← cópia para rollback
windows/homolog/…                                          ← canal de testes
```
Não apague versões antigas: são a base do download diferencial e do rollback.

## 3. Configurar o GitHub (uma vez)
O repositório é **público**: logs e instaladores gerados pelo workflow podem ser vistos por qualquer pessoa.

1. Em *Settings → Environments*, crie `desktop-production` e `desktop-homolog`. **Em `desktop-production`, ative *Required reviewers* antes da primeira tag.** Sem isso, o GitHub publica sem pedir aprovação.
2. Cadastre os **secrets** nos dois ambientes:

| Secret | Conteúdo |
|---|---|
| `R2_ACCOUNT_ID` | ID da conta Cloudflare |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Token do passo 2.4 |
| `R2_DESKTOP_BUCKET` | `weper-desktop-releases` |

3. Cadastre no repositório:

| Nome | Tipo | Conteúdo |
|---|---|---|
| `DESKTOP_UPDATE_URL` | Variável | `https://updates.weper.com.br/windows/stable` |
| `DESKTOP_HOMOLOG_UPDATE_URL` | Variável | `https://updates.weper.com.br/windows/homolog` |
| `CSC_LINK`, `CSC_KEY_PASSWORD` | Secret | Certificado, quando existir |
| `DESKTOP_PUBLISHER` | Variável | Nome exato do titular do certificado |
| `DESKTOP_ALLOW_UNSIGNED_UPDATES` | Variável | Só `true` se a seção 5 for aceita |

O botão *Run workflow* só aparece quando o arquivo está na branch padrão (`main`). A tag funciona sem isso.

## 4. Publicar uma versão
1. Aumente `version` em `desktop/package.json` (e no lock: `npm --prefix desktop version 0.2.1 --no-git-tag-version`).
2. Escreva `desktop/release-notes/0.2.1.md`, para o dono da loja. O texto aparece na caixa de atualização, e a publicação falha sem ele. Use os títulos `Novidades`, `Melhorias` e `Correções`, com itens começando por `- `. Tire o título que não tiver itens.
3. Faça commit e revisão.
4. **Teste no canal de homologação:** *Run workflow*, ambiente `homolog`, com *Publicar* marcado. Atualize uma Homolog instalada.
5. **Produção:** crie a tag e aprove o ambiente no GitHub.

```powershell
git tag desktop-v0.2.1
```
```powershell
git push origin desktop-v0.2.1
```

O workflow testa, gera, confere hash e tamanho, envia o instalador, confere o acesso público e só então troca o `latest.yml`. Ele recusa versão igual ou menor e arquivo já publicado com outro conteúdo. Commit nunca publica.

Uma mudança **só no backend** não precisa de versão nova. Mudança de **tela** precisa: o React vai dentro do instalador.

## 5. Assinatura de código
Hoje não há certificado. Consequências:
- o Windows SmartScreen avisa na instalação manual;
- o app confere o hash do `latest.yml`, mas não quem publicou. Quem controlar o bucket ou o domínio consegue enviar um programa às lojas.

**Decisão de 12/12/2026:** o responsável pela Weper aceitou publicar a 0.2.0 sem assinatura. É temporário: o certificado continua recomendado.

Sem esse aceite (`DESKTOP_ALLOW_UNSIGNED_UPDATES=true`), **produção sem certificado sai com a atualização desligada**. As opções:

| Opção | Resultado |
|---|---|
| **Comprar o certificado antes da 0.2.0** (recomendado) | Cadastre `CSC_LINK`, `CSC_KEY_PASSWORD` e `DESKTOP_PUBLISHER`. O app passa a recusar instalador de outro publicador |
| Publicar sem assinatura | `DESKTOP_ALLOW_UNSIGNED_UPDATES=true`. Temporário. Exige token restrito ao bucket, 2FA no Cloudflare e no GitHub e aprovação em `desktop-production` |
| Publicar a 0.2.0 com a atualização desligada | Os clientes terão de reinstalar à mão outra vez |

Certificados novos costumam exigir token físico ou assinatura em nuvem. Nesse caso `CSC_LINK` não basta, e o passo de assinatura do `electron-builder.config.js` precisa ser adaptado ao fornecedor escolhido.

Ao trocar de sem assinatura para assinado, as versões sem `publisherName` aceitam a assinada normalmente. Depois disso, mudar o nome do titular exige uma versão de transição.

## 6. Suspender e recuperar
**Suspender uma versão ruim:** no R2, copie `metadata/latest-<versão anterior>.yml` por cima de `latest.yml`, com `Cache-Control: no-cache`.
- Quem ainda não instalou deixa de receber a oferta na próxima verificação, mesmo se já tiver baixado.
- Quem já instalou **não volta sozinho**: não há downgrade automático.

**Corrigir:** publique uma versão maior (por exemplo, 0.2.2), mesmo que o conteúdo seja o da antiga.

**Recuperar um computador:** feche a Weper e execute o instalador desejado por cima. Configurações, sessão e impressoras ficam em `%APPDATA%\Weper Desktop` e são preservadas. Se a versão antiga for instalada com a nova ainda no canal, ela volta a ser oferecida.

## 7. Migrar quem instalou pelo Google Drive
1. Publique a 0.2.0 e confira o instalador no R2.
2. Envie o link `https://updates.weper.com.br/windows/stable/Weper-Desktop-Setup-0.2.0-x64.exe`.
3. A loja fecha a Weper e instala por cima, sem desinstalar. O identificador é o mesmo: não cria segunda instalação.
4. Confira em Configurações → Sobre a Weper: versão 0.2.0 e o botão "Verificar atualizações".
5. Retire o arquivo do Drive, para ninguém instalar versão antiga.

## 8. Build e teste no computador
```powershell
npm run desktop:test
```
O build lê `WEPER_DESKTOP_ENV`, `WEPER_DESKTOP_UPDATE_URL`, `WEPER_DESKTOP_ALLOW_UNSIGNED_UPDATES`, `CSC_LINK` e `WEPER_DESKTOP_PUBLISHER`. Gere com `npm run desktop:dist` e confira com `npm --prefix desktop run release:check`.

Teste sempre com `WEPER_DESKTOP_ENV=homolog`. A Homolog tem nome, pasta e identificador próprios, convive com a versão real e aceita canal em `http://127.0.0.1`.

**Roteiro manual:** instale a versão N; publique a N+1 no canal de teste; confira aviso e progresso; monte um carrinho e tente atualizar (deve bloquear); adie; feche e reabra (deve continuar na N e mostrar a caixa com as novidades); atualize; confira versão, login, impressoras e uma só entrada em "Aplicativos instalados".

Não teste a partir de um programa que isole o `AppData` (como terminais embutidos em apps da Microsoft Store): o atalho fica invisível para o Windows e o app não reabre.

## 9. Problemas comuns
O log fica em `%APPDATA%\Weper Desktop\logs`. A loja pode enviá-lo por Sobre a Weper → Exportar diagnóstico.

| Sintoma | Causa provável |
|---|---|
| "Ainda não estão ativas nesta versão" | Build sem URL, ou produção sem assinatura e sem aceite |
| Versão publicada não aparece | `latest.yml` em cache no domínio (passo 2.3) |
| Arquivo chegou incompleto e foi descartado | Hash diferente: rede, proxy ou arquivo trocado no R2 |
| "A atualização não foi concluída" | Antivírus ou falta de permissão. Instale por cima, à mão |
| Workflow: "não parece uma chave do R2" | Secret mal colado. Cadastre de novo e use *Re-run failed jobs* |
| Sempre baixa o arquivo inteiro | Versão antiga apagada do R2 ou primeira atualização do computador |

## 10. O que ficou de fora
API de versões, banco, painel, atualização obrigatória controlada pelo servidor (versão mínima), distribuição por loja, canal Beta e telemetria. O canal já é configuração por ambiente e o serviço recebe suas dependências de fora, então dá para acrescentar sem refazer.
