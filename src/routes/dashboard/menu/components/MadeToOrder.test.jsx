import { fireEvent, render, screen } from '@testing-library/react';
import { ProductFormDialog } from './ProductFormDialog';
import { getOrderScheduling } from '../../../../services/orderSchedule';

jest.mock('../../../../services/orderSchedule', () => ({
  ...jest.requireActual('../../../../services/orderSchedule'),
  getOrderScheduling: jest.fn(),
}));

const product = { id: 5, name: 'Bolo', categoryId: 1, value: 120, isAvailable: true };
const open = (onSave, extra = {}) => render(
  <ProductFormDialog open onClose={jest.fn()} onSave={onSave} product={{ ...product, ...extra }} categories={[{ id: 1, name: 'Doces', active: true }]} />,
);

it('loja só de pronta entrega não vê o bloco nem envia os campos', async () => {
  getOrderScheduling.mockResolvedValue({ mode: 'READY_ONLY' });
  const onSave = jest.fn();
  open(onSave);
  await screen.findByDisplayValue('Bolo');
  expect(screen.queryByLabelText('Produto sob encomenda')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
  expect(onSave.mock.calls[0][0]).not.toHaveProperty('madeToOrder');
});

it('grava prazo próprio e limite, e limpa ao desligar', async () => {
  getOrderScheduling.mockResolvedValue({ mode: 'MIXED' });
  const onSave = jest.fn();
  open(onSave, { madeToOrder: true, madeToOrderLeadMinutes: 4320, madeToOrderDailyLimit: 10 });
  expect(await screen.findByLabelText('Produto sob encomenda')).toBeChecked();
  fireEvent.change(screen.getByLabelText('Prazo deste produto'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ madeToOrder: true, madeToOrderLeadMinutes: 7200, madeToOrderDailyLimit: 10 }));
  fireEvent.click(screen.getByLabelText('Produto sob encomenda'));
  fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ madeToOrder: false, madeToOrderLeadMinutes: null, madeToOrderDailyLimit: null }));
});
