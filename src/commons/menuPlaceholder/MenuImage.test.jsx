/* eslint-disable testing-library/no-container, testing-library/no-node-access */
// O ícone é decorativo (aria-hidden), então o teste confere o DOM direto.
import { fireEvent, render } from '@testing-library/react';
import MenuImage, { hasMenuPhoto } from './MenuImage';

describe('hasMenuPhoto', () => {
  it('ignora vazio e a imagem padrão', () => {
    expect(hasMenuPhoto('')).toBe(false);
    expect(hasMenuPhoto('   ')).toBe(false);
    expect(hasMenuPhoto(null)).toBe(false);
    expect(hasMenuPhoto('/images/sem-imagem.jpg')).toBe(false);
    expect(hasMenuPhoto('https://api.weper.com.br/images/sem-imagem.jpg')).toBe(false);
  });

  it('aceita foto cadastrada', () => {
    expect(hasMenuPhoto('https://img.weper.com.br/produto.webp')).toBe(true);
  });
});

describe('MenuImage', () => {
  it('mostra a foto quando existe', () => {
    const { container } = render(<MenuImage image="https://img.weper.com.br/x.webp" categoryName="Bebidas" />);
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://img.weper.com.br/x.webp');
    expect(container.querySelector('.menu-item-placeholder')).toBeNull();
  });

  it('mostra o ícone da categoria quando não há foto', () => {
    const { container } = render(<MenuImage image="/images/sem-imagem.jpg" categoryName="Pratos do Dia" productName="Galinha" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.menu-item-placeholder')).toHaveAttribute('data-icon', 'meal');
  });

  it('troca pelo ícone se a foto não carregar', () => {
    const { container } = render(<MenuImage image="https://img.weper.com.br/quebrada.webp" categoryName="Refrigerantes" />);
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.menu-item-placeholder')).toHaveAttribute('data-icon', 'soda');
  });
});
/* eslint-enable testing-library/no-container, testing-library/no-node-access */
