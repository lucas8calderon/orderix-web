import { cartTrigger, consumeNewStamp, expiryHint, missingLabel, onColor, percent, progressMessage, safeColor } from './loyaltyCopy';

describe('loyaltyCopy', () => {
  it('mensagens seguem o progresso e se adaptam à meta', () => {
    expect(progressMessage(0, 10)).toBe('Seu próximo pedido pode ser o começo de uma recompensa!');
    expect(progressMessage(1, 10)).toBe('Você conquistou seu primeiro selo!');
    expect(progressMessage(5, 10)).toBe('Você está na metade do caminho!');
    expect(progressMessage(8, 10)).toBe('Faltam apenas 2 pedidos para ganhar seu brinde!');
    expect(progressMessage(9, 10)).toBe('Seu próximo pedido elegível desbloqueia um presente!');
    expect(progressMessage(10, 10)).toBe('Parabéns! Você desbloqueou uma recompensa!');
    expect(progressMessage(13, 15)).toBe('Faltam apenas 2 pedidos para ganhar seu brinde!');
    expect(progressMessage(4, 5)).toBe('Seu próximo pedido elegível desbloqueia um presente!');
  });

  it('percentual e selos faltantes', () => {
    expect(percent(7, 10)).toBe(70);
    expect(percent(12, 10)).toBe(100);
    expect(missingLabel(7, 10)).toBe('Faltam 3 selos');
    expect(missingLabel(9, 10)).toBe('Falta 1 selo');
    expect(missingLabel(10, 10)).toBe('');
  });

  it('gatilho do carrinho usa só produtos pagos e respeita programa desligado', () => {
    const program = { enabled: true, minimumOrderAmount: 30, requiredStamps: 10 };
    expect(cartTrigger({ program: { ...program, enabled: false }, progress: null, paidSubtotal: 50 })).toBeNull();
    expect(cartTrigger({ program, progress: { availableStamps: 2 }, paidSubtotal: 28 }).text)
      .toBe('Adicione mais R$ 2,00 em produtos para conquistar um selo.');
    expect(cartTrigger({ program, progress: { availableStamps: 2 }, paidSubtotal: 30 }).text).toBe('Este pedido vale mais 1 selo!');
    expect(cartTrigger({ program, progress: { availableStamps: 9 }, paidSubtotal: 40 }).text)
      .toBe('Finalize este pedido e desbloqueie seu próximo brinde!');
    expect(cartTrigger({ program, progress: { availableStamps: 2 }, paidSubtotal: 0 })).toBeNull();
  });

  it('aviso de vencimento próximo', () => {
    expect(expiryHint({ status: 'AVAILABLE', daysToExpire: 3 })).toBe('Seu brinde expira em 3 dias.');
    expect(expiryHint({ status: 'AVAILABLE', daysToExpire: 20 })).toBe('');
    expect(expiryHint({ status: 'USED', daysToExpire: 1 })).toBe('');
  });

  it('cor da campanha validada e contraste automático', () => {
    expect(safeColor('#FACC15')).toBe('#FACC15');
    expect(safeColor('red')).toBeNull();
    expect(onColor('#FACC15')).toBe('#111827');
    expect(onColor('#1E3A8A')).toBe('#ffffff');
  });

  it('animação de selo novo roda uma vez por transação', () => {
    window.localStorage.clear();
    expect(consumeNewStamp(1, 10)).toBe(false); // primeira visita: só registra
    expect(consumeNewStamp(1, 10)).toBe(false); // recarregar a página não repete
    expect(consumeNewStamp(1, 11)).toBe(true); // selo novo de verdade
    expect(consumeNewStamp(1, 11)).toBe(false);
    expect(consumeNewStamp(2, 5)).toBe(false); // outra loja, contagem própria
  });
});
