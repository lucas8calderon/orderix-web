import { PATHS } from '../../../services/accessControl';
import { formatMoney } from '../../billing/subscriptionBillingModel';
import { formatPercent, monthName, offerCopy, TIPS } from './growthCopy';

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const CHANNELS = { IFOOD: 'iFood', FOOD99: '99Food', KEETA: 'Keeta' };

export function count(value, one, many) {
  return `${Number(value).toLocaleString('pt-BR')} ${Number(value) === 1 ? one : many}`;
}

/** Datas chegam como AAAA-MM-DD: contas em UTC para o fuso do aparelho não mudar o dia. */
export function weekdayName(date) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

export function shortDay(date) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function dayInWords(date) {
  return `${Number(date.slice(8, 10))} de ${monthName(date)}`;
}

export function recapTitle({ kind, from, to }) {
  return kind === 'WEEK' ? `Semana de ${shortDay(from)} a ${shortDay(to)}` : `${monthName(from)} de ${from.slice(0, 4)}`;
}

/** Condição da conquista. O alvo é configurável no Master, então o texto sai do número. */
export function achievementText({ metric }, value) {
  switch (metric) {
    case 'ORDERS': return count(value, 'pedido realizado', 'pedidos realizados');
    case 'REVENUE': return `${formatMoney(value)} em faturamento acumulado`;
    case 'RETURNING_CUSTOMERS': return `${count(value, 'cliente recorrente', 'clientes recorrentes')}`;
    case 'GOAL_PERCENT': return `${formatPercent(value)} da meta mensal`;
    case 'GOAL_STREAK': return `${count(value, 'mês', 'meses')} seguidos alcançando a meta`;
    default: return `${formatMoney(value)} em um único dia`;
  }
}

function changeText(change, period) {
  if (change == null) return null;
  if (Number(change) > 0) return `Você faturou ${formatPercent(change)} a mais que ${period}.`;
  if (Number(change) === 0) return `O mesmo faturamento de ${period}.`;
  return `Foram ${formatPercent(Math.abs(change))} a menos que ${period}. Cada mês traz novas oportunidades, e agora você sabe onde focar.`;
}

function connectSlide(view, month) {
  const { connect } = view.recap;
  if (view.offer) {
    // O mesmo texto do aviso de fechamento, para as duas ofertas nunca prometerem coisas diferentes.
    const offer = offerCopy({ type: 'MONTH_CLOSED', percent: 0, offer: view.offer });
    return {
      key: 'offer', title: 'Seu próximo mês pode ser ainda melhor! 🚀', strong: offer.title, text: offer.text,
      note: `Weper Connect por ${formatMoney(view.offer.monthlyPrice)}/mês`,
      action: { label: offer.primary, path: PATHS.APP_WHATSAPP, event: 'OFFER_CLICKED' },
    };
  }
  if (!view.connectAllowed) return null;
  if (connect) {
    const rows = (connect.marketplaces || []).map((row) => [CHANNELS[row.origin] || row.origin,
      `${count(row.orders, 'pedido', 'pedidos')} · ${formatMoney(row.revenue)}`]);
    if (connect.messages > 0) rows.unshift(['WhatsApp', count(connect.messages, 'mensagem automática', 'mensagens automáticas')]);
    return { key: 'connect', title: 'Seu Weper Connect em ação! ⚡', text: `O que ele fez por você em ${month}.`, rows };
  }
  const tip = TIPS[view.tip];
  return tip?.path ? {
    key: 'tip', title: tip.title, text: tip.text, action: { label: tip.action, path: tip.path, event: 'TIP_CLICKED' },
  } : null;
}

/** Stories do mês. Indicador ausente ou zerado simplesmente não gera story. */
export function monthSlides(view) {
  const { recap } = view;
  const month = monthName(recap.from);
  const previous = monthName(`2000-${String((Number(recap.from.slice(5, 7)) + 10) % 12 + 1).padStart(2, '0')}-01`);
  const { product, bestDay, peak, customers, goal, achievements } = recap;
  const reached = goal && Number(goal.percent) >= 100;
  return [
    { key: 'opening', tone: 'brand', title: 'Olha só o que você conquistou! 🎉', text: `Confira tudo o que seu estabelecimento realizou durante ${month}.` },
    Number(recap.revenue) > 0 && {
      key: 'revenue', title: 'Seu esforço virou resultado! 💰', value: Number(recap.revenue), format: formatMoney,
      caption: `faturados em ${month}`, text: changeText(recap.change, previous),
    },
    {
      key: 'orders', title: 'Sua cozinha não parou! 🛍️', value: recap.orders, format: (value) => Math.round(value).toLocaleString('pt-BR'),
      caption: `${recap.orders === 1 ? 'pedido realizado' : 'pedidos realizados'} durante o mês`,
      text: recap.averageTicket ? `Ticket médio de ${formatMoney(recap.averageTicket)}.` : null,
    },
    product && {
      key: 'product', title: 'O favorito dos seus clientes! 🍔', image: view.productImage, strong: product.name,
      caption: count(product.quantity, 'unidade vendida', 'unidades vendidas'),
      text: Number(product.revenue) > 0 ? `${formatMoney(product.revenue)} em vendas.` : null,
    },
    bestDay && {
      key: 'bestDay', title: 'Um dia para ficar na memória! 📅', strong: `${weekdayName(bestDay.date)}, ${dayInWords(bestDay.date)}`,
      caption: `${count(bestDay.orders, 'pedido', 'pedidos')} e ${formatMoney(bestDay.revenue)}`, text: 'Foi o dia de maior faturamento do mês.',
    },
    peak && {
      key: 'peak', title: 'Hora de preparar a equipe! ⏰', strong: `Das ${peak.fromHour}h às ${peak.toHour}h`,
      bar: Number(peak.percent), barLabel: 'Pedidos no horário de pico', text: `${formatPercent(peak.percent)} dos pedidos aconteceram nesse intervalo.`,
    },
    customers?.returning > 0 && {
      key: 'customers', title: 'Seus clientes voltaram! ❤️', value: customers.returning, format: (value) => Math.round(value).toLocaleString('pt-BR'),
      caption: `${customers.returning === 1 ? 'cliente comprou' : 'clientes compraram'} novamente durante o mês`,
      text: customers.fresh > 0 ? `E ${count(customers.fresh, 'cliente comprou', 'clientes compraram')} pela primeira vez.` : null,
    },
    goal && {
      key: 'goal', tone: reached ? 'brand' : undefined, celebrate: reached,
      title: reached ? 'Você conquistou seu objetivo! 🏆' : 'Um novo mês, novas oportunidades! 💪',
      value: Number(goal.percent), format: (value) => formatPercent(value), caption: 'da meta mensal', bar: Number(goal.percent),
      rows: [['Meta', formatMoney(goal.goal)], ['Faturamento', formatMoney(goal.revenue)],
        ...(reached ? [] : [['Faltaram', formatMoney(goal.remaining)]])],
    },
    achievements?.length > 0 && {
      key: 'achievements', celebrate: true, title: achievements.length === 1 ? 'Você desbloqueou uma conquista! 🏅' : 'Suas conquistas do mês! 🏅',
      rows: achievements.map((row) => [row.title, achievementText(row, row.amount)]),
    },
    connectSlide(view, month),
    {
      key: 'end', tone: 'brand', title: 'Obrigado por fazer parte dessa história! 💚',
      text: 'Estamos juntos para conquistar resultados ainda maiores.', note: 'Weper — Do pedido ao resultado.',
    },
  ].filter(Boolean);
}

/** Resumo compacto: de quatro a seis indicadores, em uma tela. */
export function weekRows(recap) {
  const { product, bestDay, goal } = recap;
  return [
    ['Pedidos', Number(recap.orders).toLocaleString('pt-BR')],
    recap.averageTicket && ['Ticket médio', formatMoney(recap.averageTicket)],
    product && ['Mais vendido', product.name, count(product.quantity, 'unidade', 'unidades')],
    bestDay && ['Melhor dia', weekdayName(bestDay.date), formatMoney(bestDay.revenue)],
    goal && [`Meta de ${monthName(goal.month)}`, formatPercent(goal.percent),
      Number(goal.percent) > Number(goal.percentBefore) ? `era ${formatPercent(goal.percentBefore)} antes da semana` : null],
  ].filter(Boolean);
}

export function weekChange(change) {
  if (change == null || Number(change) === 0) return null;
  return `${formatPercent(Math.abs(change))} ${Number(change) > 0 ? 'a mais' : 'a menos'} que na semana anterior`;
}

export function suggestionText({ suggestion, bestDay }) {
  if (!suggestion) return null;
  if (suggestion.type === 'GOAL_GAP') {
    const orders = suggestion.orders ? `, cerca de ${count(suggestion.orders, 'pedido', 'pedidos')} com o seu ticket médio` : '';
    return `Faltavam ${formatMoney(suggestion.amount)} para a meta do mês${orders}. Divida esse valor pelos dias que restam e acompanhe no painel.`;
  }
  if (suggestion.type === 'COMBO') return `${suggestion.name} foi o mais pedido. Que tal criar um combo com ele nesta semana?`;
  return bestDay ? `${weekdayName(bestDay.date)} foi seu melhor dia. Prepare estoque e equipe para repetir.` : null;
}

const CATALOG = { label: 'Abrir catálogo', path: PATHS.APP_PRODUTOS };

export function insightCopy({ type, data }) {
  switch (type) {
    case 'GOAL_NEAR':
      return { title: 'Sua meta está perto', text: `Faltam apenas ${formatMoney(data.amount)} para alcançar sua meta mensal.` };
    case 'GROWTH':
      return { title: 'Você está crescendo', text: `Seu faturamento está ${formatPercent(data.percent)} acima do mesmo período do mês passado.` };
    case 'TOP_PRODUCT':
      return { title: 'Produto em destaque', text: `${data.name} representa ${formatPercent(data.percent)} das suas vendas neste mês. Que tal criar um combo especial com ele?`, action: CATALOG };
    case 'BEST_WEEKDAY':
      return { title: 'Seu melhor dia da semana', text: `${WEEKDAYS[data.weekday % 7]} é o dia com maior média de vendas (${formatMoney(data.amount)}). Aproveite para organizar estoque e equipe.` };
    case 'INACTIVE_CUSTOMERS':
      return { title: 'Clientes para reconquistar', text: `${count(data.customers, 'cliente não compra', 'clientes não compram')} há mais de 14 dias. Que tal dar um motivo para voltarem?`, action: { label: 'Ver programa de fidelidade', path: PATHS.APP_FIDELIZACAO } };
    case 'AVERAGE_TICKET':
      return { title: 'Aumente cada pedido', text: `Seu ticket médio é de ${formatMoney(data.amount)}. Experimente oferecer combos, bebidas e acompanhamentos.`, action: CATALOG };
    case 'CHANNELS':
      return data.action === 'CONNECT_SETUP'
        ? { title: TIPS.CONNECT_CHANNELS.title, text: TIPS.CONNECT_CHANNELS.text, action: { label: TIPS.CONNECT_CHANNELS.action, path: TIPS.CONNECT_CHANNELS.path } }
        : {
          title: 'Venda em mais canais', text: 'Com o Weper Connect, os pedidos do iFood entram no mesmo painel e o WhatsApp responde seus clientes por você.',
          action: { label: 'Conhecer o Weper Connect', path: PATHS.APP_WHATSAPP, trigger: 'INSIGHT_CHANNELS' },
        };
    default: return null;
  }
}
