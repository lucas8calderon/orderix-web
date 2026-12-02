# 11 — Fluxo da cozinha / KDS

O KDS **não é um app separado**. É a rota web `/app/cozinha` (`Kitchen.js`), permitida a `KITCHEN`, `ADMIN` e `STORE_ADMIN`.

## Como o KDS obtém pedidos

**Polling HTTP a cada 12 segundos** + refresh manual. Sem WebSocket, SSE ou push.

```text
Kitchen.js
  setInterval(loadOrders, 12000)
  → kitchenService.getKitchenOrders({ period })
  → GET /kitchen/orders?period=TODAY|LAST_24H|LAST_7_DAYS
  → KitchenController
  → KitchenService.listActiveKitchenOrders
       OrderRepository.findActiveOrdersForKitchen   (todos os ativos, sem corte de data)
       + findFinalizedKitchenOrders(início do período)
```

O período corta só os pedidos já encerrados. `TODAY` usa o início do dia em America/Sao_Paulo. Sem o parâmetro, o backend mantém as últimas 24 h. A tela manda o período escolhido e guarda a escolha em `localStorage` (`kitchen.period`); o padrão da tela é Hoje.

A visualização do card (`COMPACT` ou `DETAILED`) vem de `GET /kitchen/settings`, da loja do token, e é relida a cada 60 s. Falha na leitura cai em compacto. `PUT /kitchen/settings` é só gestão da loja; o papel Cozinha lê e não grava. A coluna é `tb_store.kds_card_display_mode` (V104, default `COMPACT`).

Security: `GET /kitchen/**` exige role KITCHEN ou admins. **WAITER não lista o KDS**, embora possa PATCH status.

## Status reais (`KitchenStatus`)

```text
NEW → IN_PREPARATION → READY → DELIVERED → FINALIZED
```

Enum backend: `NEW`, `IN_PREPARATION`, `READY`, `DELIVERED`, `FINALIZED`.

Mapeamento na UI web (`Kitchen.js`):

| UI | Enum |
|----|------|
| `novo` | NEW |
| `em_producao` | IN_PREPARATION |
| `feito` | READY |
| `entregue` | DELIVERED ou FINALIZED |
| `finalizado` (coluna opcional; pedido com `Order.status=CLOSED`) | o `kitchenStatus` não muda a coluna |

Mudança:

```text
PATCH /kitchen/orders/{orderId}/status
  body KitchenStatusRequest { kitchenStatus }
  → KitchenService.updateKitchenStatus
  → StoreAccess.owned(order)
  → recusa se Order.status != ACTIVE
  → setKitchenStatus
  → IN_PREPARATION grava kitchenPreparingAt; READY, DELIVERED ou FINALIZED gravam kitchenReadyAt; DELIVERED ou FINALIZED gravam kitchenDispatchedAt (só se o campo ainda estiver vazio)
  → entrega ou retirada que conta como venda vai para Order.status = CLOSED
```

`FINALIZED` no enum continua mapeado para a coluna `entregue`, salvo quando o pedido já está `CLOSED`, que cai em `finalizado`. A tela impede arrastar para `finalizado` e avançar um pedido `CLOSED`; a API segue sem validar a ordem das transições.

Não há máquina de estados rígida: o service aceita qualquer valor do enum (`valueOf`), sem impedir pular etapas ou voltar.

## Android e cozinha

Não há tela KDS. O garçom:

- Vê pedidos prontos via `GET /home/shift` (polling 12s em `MainActivity` → `ShiftAttentionStore` alerta sonoro/vibração)
- Pode `UpdateKitchenStatusUseCase` → `KitchenAPI PATCH /kitchen/orders/{id}/status` a partir de `GroupOrderViewModel`

## Diagrama

```mermaid
flowchart LR
    Android[Android POST /tables/.../orders]
    OS[Order kitchenStatus=NEW status=ACTIVE]
    Poll[Kitchen.js polling 12s]
    GET[GET /kitchen/orders?period]
    PATCH[PATCH /kitchen/orders/id/status]
    Cols[novo → em_producao → feito → entregue]

    Android --> OS
    Poll --> GET --> OS
    Cols --> PATCH --> OS
```

## Relação com fechamento de conta

Fechar mesa/comanda **não** muda `kitchenStatus`. Um pedido pode estar `Order.status=CLOSED` (pago) e ainda `kitchenStatus=IN_PREPARATION`, ou o inverso (pronto na cozinha, conta aberta).

Exceção: pedido de entrega ou retirada que conta como venda fecha o `Order`. `FINALIZED` fecha os dois; `DELIVERED` fecha só a retirada. Mesa, comanda e balcão não fecham por mudança de status da cozinha.

Pedido já `CLOSED` **não** aceita mais PATCH de cozinha (`COUNTER_ORDER_ALREADY_CLOSED`).
