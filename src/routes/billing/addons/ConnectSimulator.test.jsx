import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import { ConnectSimulator, project } from './ConnectSimulator';
import { shouldOfferOnRenewal } from './weperConnectModel';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

test('projeta com o ticket real e avisa que é simulação', async () => {
  axios.get.mockResolvedValue({ data: { goal: 5000, revenue: 2500, averageTicket: 30 } });
  render(<ConnectSimulator />);
  expect(axios.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Simular/ }));
  expect(await screen.findByRole('slider')).toBeInTheDocument();
  expect(screen.getByText(/62% da sua meta/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('slider'), { target: { value: 50 } });
  expect(screen.getByText(/80% da sua meta/)).toBeInTheDocument();
  expect(screen.getByText(/Não é lucro nem garantia/)).toBeInTheDocument();
});

test('sem ticket não simula; sem meta não mostra percentual', async () => {
  axios.get.mockResolvedValue({ data: { goal: null, revenue: 0, averageTicket: null } });
  render(<ConnectSimulator />);
  fireEvent.click(screen.getByRole('button', { name: /Simular/ }));
  expect(await screen.findByRole('status')).toHaveTextContent('depois das primeiras vendas');
  expect(project({ goal: null, revenue: 10, averageTicket: 5 }, 2)).toEqual({ extra: 10, total: 20, percent: null });
});

test('o Master desliga a oferta da renovação', () => {
  const addon = { offerAvailable: true, renewal: { available: true }, contract: null };
  expect(shouldOfferOnRenewal(addon)).toBe(true);
  expect(shouldOfferOnRenewal({ ...addon, renewalOfferEnabled: false })).toBe(false);
});
