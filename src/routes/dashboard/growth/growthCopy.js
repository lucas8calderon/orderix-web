import { PATHS } from '../../../services/accessControl';
import { formatMoney } from '../../billing/subscriptionBillingModel';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro',
  'novembro', 'dezembro'];

export function monthName(value) {
  const month = Array.isArray(value) ? value[1] : Number(String(value || '').slice(5, 7));
  return MONTHS[month - 1] || 'mês passado';
}

export function formatPercent(value) {
  return `${Number(value || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

function closingTitle(percent) {
  if (percent < 30) return 'Vamos construir novas oportunidades de venda!';
  if (percent < 70) return 'Vamos acelerar seus resultados neste novo mês?';
  if (percent < 90) return 'Você está no caminho certo. Vamos ainda mais longe?';
  return 'Faltou muito pouco! Vamos superar a próxima meta?';
}

/** Os marcos são configuráveis no Master: o texto segue a faixa, não um número fixo. */
export function promptCopy(prompt) {
  if (prompt.type === 'MONTH_CLOSED') {
    return {
      kind: 'closing',
      title: closingTitle(Number(prompt.percent)),
      text: `Um novo mês, novas oportunidades. Veja como foi ${monthName(prompt.month)}.`,
    };
  }
  const { milestone } = prompt;
  const remaining = formatMoney(prompt.remaining);
  if (milestone > 100) {
    return {
      kind: 'beyond',
      title: 'Você foi além!',
      text: `Você passou ${formatMoney(prompt.surplus)} da sua meta. Parabéns por conquistar resultados ainda maiores!`,
    };
  }
  if (milestone === 100) {
    return { kind: 'goal', title: 'Parabéns! Meta alcançada!', text: 'Todo o seu esforço valeu a pena. Você conquistou sua meta mensal!' };
  }
  if (milestone >= 90) {
    return { kind: 'final', title: 'Você está na reta final!', text: `Faltam apenas ${remaining} para conquistar sua meta mensal. Seu objetivo está cada vez mais perto!` };
  }
  if (milestone >= 75) {
    return { kind: 'close', title: 'Falta pouco!', text: `Faltam apenas ${remaining} para bater sua meta mensal.` };
  }
  if (milestone >= 50) {
    return {
      kind: 'half',
      title: milestone === 50 ? 'Você chegou à metade!' : 'Você já passou da metade!',
      text: 'Seu esforço está dando resultado. Continue assim!',
    };
  }
  return { kind: 'start', title: 'Seu mês começou bem!', text: 'Cada pedido é mais um passo em direção ao seu objetivo. Continue assim!' };
}

/** Aviso leve, sem interromper: começo do mês e reta final. */
export function isLight(prompt) {
  const { kind } = promptCopy(prompt);
  return !prompt.offer && !prompt.tip && (kind === 'start' || kind === 'final');
}

/** Só cita o que já funciona. Recompra aparece quando o servidor libera (INACTIVE_CUSTOMERS). */
export function offerCopy(prompt) {
  const { offer } = prompt;
  const { kind } = promptCopy(prompt);
  const labels = {
    goal: ['Quero crescer ainda mais', 'Continuar comemorando'],
    close: ['Quero impulsionar minhas vendas', 'Agora não'],
    half: ['Conhecer o Weper Connect', 'Continuar vendendo'],
  }[kind] || ['Conhecer o Weper Connect', 'Agora não'];
  const automation = 'O Weper Connect responde quem chama no WhatsApp, envia o link do seu cardápio e avisa cada etapa do pedido.';
  const copy = {
    INACTIVE_CUSTOMERS: {
      title: `${offer.inactiveCustomers} ${Number(offer.inactiveCustomers) === 1 ? 'cliente não compra' : 'clientes não compram'} há mais de 14 dias`,
      text: 'Que tal convidá-los a comprar novamente de forma automática, pelo WhatsApp?',
    },
    CHANNELS: {
      title: 'Se você chegou até aqui, imagine até onde pode chegar!',
      text: 'Com o Weper Connect, os pedidos do iFood entram no mesmo painel e o WhatsApp responde seus clientes por você.',
    },
    GOAL_GAP: { title: 'Mais tempo para vender neste mês', text: automation },
  }[offer.reason] || { title: 'Que tal acelerar seus resultados?', text: automation };
  // Com teste A/B em andamento, o servidor manda o texto da versão desta loja.
  return { title: offer.title || copy.title, text: offer.text || copy.text, primary: labels[0], secondary: labels[1] };
}

export const TIPS = {
  CONNECT_WHATSAPP: { title: 'Conecte seu WhatsApp', text: 'Seu Weper Connect já está ativo. Conecte o número da loja para automatizar o atendimento.', action: 'Conectar WhatsApp', path: PATHS.APP_WHATSAPP },
  ENABLE_AUTO_REPLY: { title: 'Ative a resposta automática', text: 'Quem chamar no WhatsApp recebe o link do seu cardápio na hora.', action: 'Ativar resposta', path: PATHS.APP_WHATSAPP },
  CONNECT_CHANNELS: { title: 'Receba os pedidos do iFood aqui', text: 'Seu Weper Connect inclui a integração. Configure o canal e acompanhe tudo em um painel.', action: 'Configurar integração', path: PATHS.APP_INTEGRACOES },
  NEW_GOAL: { title: 'Pronto para o próximo objetivo?', text: 'Sua meta continua a mesma até você decidir mudar.', action: 'Definir nova meta' },
};
