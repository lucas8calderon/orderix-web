import { act, fireEvent, render, screen } from '@testing-library/react';
import { IfoodDisputeBox } from './IfoodDisputeBox';
import { answerIfoodDispute } from '../../../services/ifoodConnect';

jest.mock('../../../services/ifoodConnect', () => {
  const actual = jest.requireActual('../../../services/ifoodConnect');
  return { ...actual, answerIfoodDispute: jest.fn() };
});

const inMinutes = (minutes) => new Date(Date.now() + minutes * 60000).toISOString().replace('Z', '');

const dispute = (overrides = {}) => ({
  id: 7,
  status: 'PENDING',
  action: 'CANCELLATION',
  actionLabel: 'Cliente pede o cancelamento do pedido por atraso',
  message: 'Cliente fictício: o pedido está demorando.',
  expiresAt: inMinutes(5),
  timeoutLabel: 'Sem resposta, o iFood cancela o pedido',
  evidences: 2,
  items: [],
  acceptReasons: [{ code: 'LATE_DELIVERY', label: 'Entrega atrasada' }],
  rejectReasons: [{ code: 'HIGH_STORE_DEMAND', label: 'Loja com muitos pedidos' }],
  alternatives: [
    { type: 'ADDITIONAL_TIME', label: 'Mais tempo de entrega', allowedMinutes: [10, 20], allowedReasons: [{ code: 'HIGH_STORE_DEMAND', label: 'Loja com muitos pedidos' }] },
    { type: 'REFUND', label: 'Reembolso parcial', maxAmount: 20, allowedMinutes: [], allowedReasons: [] },
  ],
  ...overrides,
});

beforeEach(() => answerIfoodDispute.mockReset());

test('mostra o pedido do cliente, o prazo e a ação automática', () => {
  render(<IfoodDisputeBox dispute={dispute()} />);
  expect(screen.getByText('Cliente pede o cancelamento do pedido por atraso')).toBeInTheDocument();
  expect(screen.getByText(/o pedido está demorando/)).toBeInTheDocument();
  expect(screen.getByText(/faltam 5 min/)).toBeInTheDocument();
  expect(screen.getByText('Sem resposta, o iFood cancela o pedido')).toBeInTheDocument();
  expect(screen.getByText(/enviou 2 fotos/)).toBeInTheDocument();
});

test('contraproposta de reembolso respeita o valor máximo e envia a resposta', async () => {
  answerIfoodDispute.mockResolvedValue({ status: 'SETTLED' });
  const onAnswered = jest.fn();
  render(<IfoodDisputeBox dispute={dispute()} onAnswered={onAnswered} />);

  fireEvent.click(screen.getByRole('button', { name: 'Reembolso parcial' }));
  fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '25' } });
  expect(screen.getByRole('button', { name: 'Enviar resposta' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '15,50' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Enviar resposta' }));
  });
  expect(answerIfoodDispute).toHaveBeenCalledWith(7, { answer: 'ALTERNATIVE', alternativeType: 'REFUND', amount: 15.5 });
  expect(onAnswered).toHaveBeenCalled();
});

test('recusa pede o motivo', async () => {
  answerIfoodDispute.mockResolvedValue({ status: 'ANSWERED' });
  render(<IfoodDisputeBox dispute={dispute()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
  expect(screen.getByRole('button', { name: 'Enviar resposta' })).toBeDisabled();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Motivo da recusa' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Loja com muitos pedidos' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Enviar resposta' }));
  });
  expect(answerIfoodDispute).toHaveBeenCalledWith(7, { answer: 'REJECT', reason: 'HIGH_STORE_DEMAND' });
});

test('prazo vencido some com os botões; respondida e encerrada mostram o estado', () => {
  const { rerender } = render(<IfoodDisputeBox dispute={dispute({ expiresAt: inMinutes(-1) })} />);
  expect(screen.getByText(/Prazo esgotado/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Aceitar' })).not.toBeInTheDocument();

  rerender(<IfoodDisputeBox dispute={dispute({ status: 'ANSWERED' })} />);
  expect(screen.getByText(/Aguardando o resultado/)).toBeInTheDocument();

  rerender(<IfoodDisputeBox dispute={dispute({ status: 'SETTLED', settlementLabel: 'Contraproposta aceita' })} />);
  expect(screen.getByText('Contraproposta aceita')).toBeInTheDocument();
});
