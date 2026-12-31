import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CrossSellingSection } from './CrossSellingSection';
import { getCrossSelling, updateCrossSelling } from '../../../../services/crossSelling';

jest.mock('../../../../services/crossSelling', () => ({
  MAX_ITEMS_OPTIONS: [4, 6, 8], getCrossSelling: jest.fn(), updateCrossSelling: jest.fn(),
}));

const OFF = { enabled: false, showInCart: true, showInProduct: true, showInSelfService: true, maxItems: 6 };
const toggle = (name) => screen.getByRole('checkbox', { name });

test('começa desligada e só mostra as opções depois de ligar', async () => {
  getCrossSelling.mockResolvedValue(OFF);
  updateCrossSelling.mockImplementation((value) => Promise.resolve(value));
  render(<CrossSellingSection />);
  await waitFor(() => expect(toggle('Venda adicional no carrinho')).not.toBeChecked());
  expect(screen.queryByText('Exibir no carrinho')).not.toBeInTheDocument();
  fireEvent.click(toggle('Venda adicional no carrinho'));
  expect(await screen.findByText('Alterações salvas.')).toBeInTheDocument();
  expect(updateCrossSelling).toHaveBeenCalledWith({ ...OFF, enabled: true });
  fireEvent.click(toggle('Exibir no autoatendimento'));
  await waitFor(() => expect(updateCrossSelling).toHaveBeenLastCalledWith({ ...OFF, enabled: true, showInSelfService: false }));
});

test('falha ao salvar volta ao que estava', async () => {
  getCrossSelling.mockResolvedValue(OFF);
  updateCrossSelling.mockRejectedValue(new Error('rede'));
  render(<CrossSellingSection />);
  await waitFor(() => expect(toggle('Venda adicional no carrinho')).toBeEnabled());
  fireEvent.click(toggle('Venda adicional no carrinho'));
  expect(await screen.findByText(/Não foi possível salvar/)).toBeInTheDocument();
  expect(toggle('Venda adicional no carrinho')).not.toBeChecked();
});
