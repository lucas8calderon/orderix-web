import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicDelivery from './PublicDelivery';
import { createDeliveryOrder, getDeliveryCatalog } from '../../services/deliveryService';
import { getScheduleAvailability } from '../../services/orderSchedule';

jest.mock('../../services/deliveryService', () => ({ getDeliveryCatalog: jest.fn(), createDeliveryOrder: jest.fn() }));
jest.mock('../../services/deliveryCustomerService', () => ({ listDeliveryCustomerAddresses: jest.fn(), createDeliveryCustomerAddress: jest.fn() }));
jest.mock('../../services/whatsappService', () => ({ getStoreWhatsAppChannel: jest.fn() }));
jest.mock('../../services/deliveryNeighborhoodService', () => ({ listPublicNeighborhoods: jest.fn() }));
jest.mock('../../services/orderSchedule', () => ({
  ...jest.requireActual('../../services/orderSchedule'),
  getScheduleAvailability: jest.fn(),
}));

const catalog = {
  storeName: 'Doces da Lu',
  open: true,
  acceptingOrders: true,
  deliveryEnabled: true,
  fulfillmentModes: ['PICKUP'],
  acceptPayOnPickup: true,
  schedule: [],
  deliveryFee: 0,
  minOrder: 0,
  scheduling: { mode: 'MIXED', defaultLeadMinutes: 2880, acceptOutsideHours: true, maxQuantity: 999 },
  categories: [{
    id: 1,
    name: 'Doces',
    products: [
      { id: 10, name: 'Bolo', value: 120, isAvailable: true, extras: [], scheduleLeadMinutes: 2880 },
      { id: 11, name: 'Suco', value: 8, isAvailable: true, extras: [] },
    ],
  }],
};

const availability = {
  required: true,
  leadMinutes: 2880,
  timezone: 'America/Sao_Paulo',
  today: '2026-12-24',
  days: [
    { date: '2026-12-25', available: false, reason: 'BLOCKED', times: [] },
    { date: '2026-12-26', available: true, times: [{ time: '13:00', available: false }, { time: '14:00', available: true }] },
    { date: '2026-12-27', available: false, reason: 'FULL', times: [] },
  ],
};

function open(data = catalog) {
  getDeliveryCatalog.mockResolvedValue({ data });
  return render(
    <MemoryRouter initialEntries={['/delivery/lu']}>
      <Routes>
        <Route path="/delivery/:slug" element={<PublicDelivery />} />
        <Route path="/delivery/pedido/:token" element={<p>Pedido enviado</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function add(name) {
  await userEvent.click(await screen.findByRole('button', { name: `Adicionar ${name}` }));
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  await waitFor(() => expect(screen.queryByRole('button', { name: /adicionar ao carrinho/i })).not.toBeInTheDocument());
}

async function checkout() {
  await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
  await userEvent.click(await screen.findByRole('button', { name: /finalizar pedido/i }));
}

jest.setTimeout(15000);

describe('Encomendas no cardápio público', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('weper.delivery.customer.session', JSON.stringify({ token: 't', id: 1, name: 'Maria Silva', phone: '11988888888' }));
    require('../../services/deliveryCustomerService').listDeliveryCustomerAddresses.mockResolvedValue({ data: [] });
    require('../../services/whatsappService').getStoreWhatsAppChannel.mockResolvedValue({ data: {} });
    createDeliveryOrder.mockReset();
    createDeliveryOrder.mockResolvedValue({ data: { id: 1, publicToken: 'abc' } });
    getScheduleAvailability.mockReset();
    getScheduleAvailability.mockResolvedValue(availability);
    window.HTMLElement.prototype.scrollTo = jest.fn();
    window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  });

  it('identifica o produto e filtra o cardápio', async () => {
    open();
    expect(await screen.findByText(/Sob encomenda · 48h de antecedência/)).toBeInTheDocument();
    const filters = screen.getByRole('group', { name: 'Filtrar por disponibilidade' });
    await userEvent.click(within(filters).getByRole('button', { name: 'Pronta entrega' }));
    expect(screen.queryByRole('button', { name: 'Adicionar Bolo' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar Suco' })).toBeInTheDocument();
  });

  it('exige data e horário e envia o que o cliente escolheu', async () => {
    open();
    await add('Bolo');
    await checkout();
    const confirm = await screen.findByRole('button', { name: 'Confirmar pedido' });
    expect(await screen.findByRole('button', { name: /^Sexta-feira, 25 de dezembro.*indisponível/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /27 de dezembro.*agenda cheia/ })).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(confirm);
    const notice = await screen.findByRole('alertdialog', { name: 'Confira seu pedido' });
    expect(notice).toHaveTextContent('Escolha a data e o horário da sua encomenda.');
    expect(createDeliveryOrder).not.toHaveBeenCalled();
    await userEvent.click(within(notice).getByRole('button', { name: 'Entendi' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Sábado, 26 de dezembro de 2026' }));
    expect(screen.getByRole('button', { name: '13:00' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '14:00' }));
    // Na seção e no resumo final.
    expect(screen.getAllByText('Retirada agendada')).toHaveLength(2);
    expect(screen.getAllByText('Horário: 14:00')).toHaveLength(2);
    await userEvent.click(confirm);
    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
    expect(createDeliveryOrder.mock.calls[0][1]).toMatchObject({ scheduledDate: '2026-12-26', scheduledTime: '14:00' });
  });

  it('lista de uma vez tudo o que falta e só acende o botão com tudo certo', async () => {
    const scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
    open({ ...catalog, onlinePixEnabled: false });
    await add('Bolo');
    await checkout();
    const confirm = await screen.findByRole('button', { name: 'Confirmar pedido' });
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Sábado, 26 de dezembro de 2026' });
    await userEvent.click(await screen.findByRole('radio', { name: /Dinheiro/ }));
    await userEvent.type(screen.getByRole('textbox', { name: /troco/i }), '10000');
    await userEvent.click(confirm);
    const notice = await screen.findByRole('alertdialog', { name: 'Falta completar o pedido' });
    expect(within(notice).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Escolha a data e o horário da sua encomenda.',
      'O troco precisa ser maior que o total.',
    ]);
    scrollIntoView.mockClear();
    await userEvent.click(within(notice).getByRole('button', { name: 'Entendi' }));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView.mock.contexts?.[0] ?? scrollIntoView.mock.instances[0]).toHaveAttribute('data-checkout-section', 'schedule');

    await userEvent.click(screen.getByRole('button', { name: 'Sábado, 26 de dezembro de 2026' }));
    await userEvent.click(screen.getByRole('button', { name: '14:00' }));
    expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('radio', { name: /Débito/ }));
    expect(confirm).toHaveAttribute('aria-disabled', 'false');
    expect(createDeliveryOrder).not.toHaveBeenCalled();
    await userEvent.click(confirm);
    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalledTimes(1));
  });

  it('avisa quando a vaga se perde e busca os horários de novo', async () => {
    createDeliveryOrder.mockRejectedValue({ response: { status: 409, data: { message: 'O horário selecionado não está mais disponível. Por favor, escolha outro horário para sua encomenda.' } } });
    open();
    await add('Bolo');
    await checkout();
    await userEvent.click(await screen.findByRole('button', { name: 'Sábado, 26 de dezembro de 2026' }));
    await userEvent.click(screen.getByRole('button', { name: '14:00' }));
    getScheduleAvailability.mockResolvedValue({ ...availability, days: [{ ...availability.days[1], times: [{ time: '14:00', available: false }, { time: '15:00', available: true }] }] });
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByText(/não está mais disponível/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Entendi' }));
    expect(await screen.findByRole('button', { name: '15:00' })).toBeEnabled();
    expect(screen.queryByText('Retirada agendada')).not.toBeInTheDocument();
  });

  it('avisa do carrinho misto e volta ao fluxo normal sem a encomenda', async () => {
    open();
    await add('Bolo');
    await add('Suco');
    await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
    expect(await screen.findByText(/Seu carrinho contém produtos sob encomenda/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Remover' })[0]);
    expect(screen.queryByText(/Seu carrinho contém produtos sob encomenda/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /finalizar pedido/i }));
    await screen.findByText('Pedido em nome de');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
    expect(createDeliveryOrder.mock.calls[0][1]).not.toHaveProperty('scheduledDate');
    expect(getScheduleAvailability).not.toHaveBeenCalled();
  });

  it('loja fechada recebe só encomenda, e só quando permite', async () => {
    const closed = { ...catalog, open: false, acceptingOrders: false };
    const view = open(closed);
    expect(await screen.findByRole('button', { name: 'Adicionar Bolo' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Adicionar Suco' })).toBeDisabled();
    view.unmount();
    open({ ...closed, scheduling: { ...catalog.scheduling, acceptOutsideHours: false } });
    expect(await screen.findByRole('button', { name: 'Adicionar Bolo' })).toBeDisabled();
  });

  it('ajusta o peso com − e + e envia a variação escolhida', async () => {
    const weights = [['500 g', 45], ['1 kg', 90], ['1,5 kg', 135]].map(([name, price], index) => ({ id: 20 + index, name, price, available: true }));
    const [category] = catalog.categories;
    open({ ...catalog, categories: [{ ...category, products: [{ ...category.products[0], value: 45, variations: weights }] }] });
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Bolo' }));
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Diminuir peso' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /adicionar ao carrinho/i })).toHaveTextContent('45,00');
    const more = screen.getByRole('button', { name: 'Aumentar peso' });
    await userEvent.click(more);
    await userEvent.click(more);
    expect(more).toBeDisabled();
    const submit = screen.getByRole('button', { name: /adicionar ao carrinho/i });
    expect(submit).toHaveTextContent('135,00');
    await userEvent.click(submit);
    await waitFor(() => expect(submit).not.toBeInTheDocument());
    await checkout();
    await userEvent.click(await screen.findByRole('button', { name: 'Sábado, 26 de dezembro de 2026' }));
    await userEvent.click(screen.getByRole('button', { name: '14:00' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
    expect(JSON.stringify(createDeliveryOrder.mock.calls[0])).toContain('"variationId":22');
  });

  it('aceita quantidade digitada em produto sob encomenda', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Bolo' }));
    const input = screen.getByRole('textbox', { name: 'Quantidade' });
    await userEvent.clear(input);
    await userEvent.type(input, '100');
    expect(screen.getByRole('button', { name: /adicionar ao carrinho.*12\.000,00/i })).toBeInTheDocument();
  });
});
