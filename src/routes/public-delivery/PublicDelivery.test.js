import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicDelivery from './PublicDelivery';
import { createDeliveryOrder, getDeliveryCatalog, quoteDeliveryDistance } from '../../services/deliveryService';
import { readCart } from '../../services/deliveryCart';
import { createDeliveryCustomerAddress, listDeliveryCustomerAddresses } from '../../services/deliveryCustomerService';
import { listPublicNeighborhoods } from '../../services/deliveryNeighborhoodService';
import { lookupCep } from '../../services/viaCepService';
import { getStoreWhatsAppChannel } from '../../services/whatsappService';
import {
  productHighlightBadge,
  productTags,
  storeInitials,
} from './utils/resolveDeliveryImage';

jest.mock('../../services/deliveryService', () => ({
  getDeliveryCatalog: jest.fn(),
  createDeliveryOrder: jest.fn(),
  quoteDeliveryDistance: jest.fn(),
}));

jest.mock('../../services/deliveryCustomerService', () => ({
  listDeliveryCustomerAddresses: jest.fn().mockResolvedValue({ data: [] }),
  createDeliveryCustomerAddress: jest.fn(),
  loginDeliveryCustomer: jest.fn(),
  registerDeliveryCustomer: jest.fn(),
}));

jest.mock('../../services/viaCepService', () => ({
  CEP_NOT_FOUND: 'CEP_NOT_FOUND',
  lookupCep: jest.fn(),
}));

jest.mock('../../services/whatsappService', () => ({
  getStoreWhatsAppChannel: jest.fn().mockResolvedValue({ data: { promotionalConsentAvailable: false } }),
}));

jest.mock('../../services/deliveryNeighborhoodService', () => ({
  listPublicNeighborhoods: jest.fn().mockResolvedValue({ data: [] }),
}));

function seedCustomerSession() {
  window.localStorage.setItem('weper.delivery.customer.session', JSON.stringify({
    token: 'customer-token',
    id: 1,
    name: 'Ana Cliente',
    email: 'ana@test.com',
    phone: '11988888888',
  }));
}

async function openCheckoutFromMenu() {
  await userEvent.click(await screen.findByRole('button', { name: /adicionar pão francês/i }));
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
  await userEvent.click(await screen.findByRole('button', { name: /finalizar pedido/i }));
}

function renderDelivery() {
  return render(
    <MemoryRouter initialEntries={['/delivery/padaria']}>
      <Routes>
        <Route path="/delivery/:slug" element={<PublicDelivery />} />
      </Routes>
    </MemoryRouter>
  );
}

const closedCatalog = {
  storeName: 'Padaria Belas Artes',
  storeAddress: 'Rua das Flores, 100',
  open: false,
  acceptingOrders: false,
  estimatedMinutes: 40,
  schedule: [
    { weekday: 1, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 2, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 3, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 4, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 5, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 6, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
    { weekday: 7, enabled: true, intervals: [{ open: '08:00', close: '22:00' }] },
  ],
  deliveryFee: 5,
  minOrder: 0,
  categories: [
    {
      id: 1,
      name: 'Pães',
      products: [
        { id: 10, name: 'Pão francês', value: 1.5, isAvailable: true, extras: [] },
        { id: 11, name: 'Bolo', value: 12, isAvailable: false, extras: [] },
      ],
    },
    {
      id: 2,
      name: 'Bebidas',
      products: [
        { id: 20, name: 'Suco', value: 8, isAvailable: true, extras: [] },
      ],
    },
  ],
};

describe('PublicDelivery', () => {
  beforeEach(() => {
    getStoreWhatsAppChannel.mockResolvedValue({ data: { promotionalConsentAvailable: false } });
    window.localStorage.clear();
    window.sessionStorage.clear();
    lookupCep.mockReset();
    listDeliveryCustomerAddresses.mockReset();
    listDeliveryCustomerAddresses.mockResolvedValue({ data: [] });
    window.HTMLElement.prototype.scrollTo = jest.fn();
    class MockIntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    window.IntersectionObserver = MockIntersectionObserver;
  });

  it('mostra loja fechada, busca e impede checkout', async () => {
    getDeliveryCatalog.mockResolvedValue({ data: closedCatalog });

    renderDelivery();

    expect(await screen.findByTestId('delivery-open-badge')).toHaveTextContent('Fechado');
    expect(screen.getByRole('button', { name: /^entrar$/i })).toBeInTheDocument();
    expect(screen.getByText(/não é possível enviar pedido/i)).toBeInTheDocument();
    expect(screen.queryByText('Segunda-feira')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /loja fechada/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByText('Pão francês')).toBeInTheDocument();
    expect(screen.getByText('Indisponível')).toBeInTheDocument();
    expect(screen.getByText('previsão: 40min')).toBeInTheDocument();
    expect(screen.getByRole('heading', {
      name: /Seu estabelecimento também pode ter pedidos online/i,
    })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Conhecer a Weper/i })).toHaveAttribute('href', 'https://weper.com.br');
    expect(screen.getByText(/Os pedidos são atendidos pelo estabelecimento/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /loja fechada/i }));
    expect(screen.getByText('Segunda-feira')).toBeInTheDocument();
    expect(screen.getAllByText('08:00 às 22:00').length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: /ver endereço/i }));
    expect(screen.getByText('Rua das Flores, 100')).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText(/buscar no cardápio/i), 'bolo');
    expect(screen.queryByText('Pão francês')).not.toBeInTheDocument();
    expect(screen.getByText('Bolo')).toBeInTheDocument();
  });

  it('mostra o aviso de item adicionado no topo da tela', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();
    await userEvent.click(await screen.findByRole('button', { name: /adicionar pão francês/i }));
    await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));

    const message = await screen.findByText('Adicionado ao carrinho');
    expect(message.closest('.MuiSnackbar-root')).toHaveClass('MuiSnackbar-anchorOriginTopCenter');
  });

  it('renderiza categorias e cardápio aberto', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();

    expect(await screen.findByTestId('delivery-open-badge')).toHaveTextContent('Aberto agora');
    expect(screen.getByRole('navigation', { name: /categorias/i })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: /categorias/i })).getByText('Pães')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pães' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /adicionar pão francês/i })).toBeInTheDocument();
  });

  it('mostra estado vazio quando a API falha', async () => {
    getDeliveryCatalog.mockRejectedValue({ response: { data: { message: 'Delivery não encontrado' } } });
    renderDelivery();
    expect(await screen.findByText('Delivery indisponível')).toBeInTheDocument();
    expect(screen.getByText('Delivery não encontrado')).toBeInTheDocument();
  });

  it('mostra skeleton enquanto carrega', () => {
    getDeliveryCatalog.mockReturnValue(new Promise(() => {}));
    renderDelivery();
    expect(screen.getByLabelText(/carregando cardápio/i)).toBeInTheDocument();
  });

  it('mostra CTA do último pedido quando há token no localStorage', async () => {
    window.localStorage.setItem(
      'weper.delivery.lastOrder.padaria',
      JSON.stringify({ token: 'tok-last', orderId: 7, createdAt: '2026-09-20T12:00:00.000Z' })
    );
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();

    expect(await screen.findByRole('button', { name: /Ver meu último pedido/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /navegação do delivery/i })).toBeInTheDocument();
  });

  it('abre o login pelo Entrar mesmo sem itens no carrinho', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();
    await userEvent.click(await screen.findByRole('button', { name: /^entrar$/i }));

    expect(await screen.findByRole('heading', { name: /seus dados/i })).toBeInTheDocument();
    expect(screen.getByLabelText('WhatsApp')).toBeInTheDocument();
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument();
  });

  it('pede login antes de preencher o endereço no checkout', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByRole('heading', { name: /quem está pedindo/i })).toBeInTheDocument();
    expect(screen.getByText(/não precisa de senha/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^CEP/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^entrega$/i })).not.toBeInTheDocument();
  });

  it('mostra endereço salvo depois do login', async () => {
    seedCustomerSession();
    listDeliveryCustomerAddresses.mockResolvedValue({
      data: [{
        id: 9,
        street: 'Avenida Paulista',
        number: '1000',
        neighborhood: 'Bela Vista',
        postalCode: '01310100',
        city: 'São Paulo',
        state: 'SP',
        isDefault: true,
      }],
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();

    // Endereço padrão já escolhido: cartão compacto, como no protótipo.
    expect(await screen.findByText('Avenida Paulista, 1000 — Bela Vista', { selector: '.delivery-saved-address__line' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^CEP/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /cadastrar outro endereço/i })).not.toBeInTheDocument();

    // "Trocar" abre a lista com o salvo marcado e a opção de cadastrar outro.
    await userEvent.click(screen.getByRole('button', { name: 'Trocar endereço' }));
    expect(screen.getByRole('radio', { name: /Avenida Paulista, 1000 — Bela Vista/i })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /cadastrar outro endereço/i }));
    expect(screen.getByLabelText(/^CEP/i)).toBeInTheDocument();
  });

  it('preenche o endereço ao informar um CEP válido', async () => {
    seedCustomerSession();
    lookupCep.mockResolvedValue({
      postalCode: '01310-100',
      street: 'Avenida Paulista',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();
    await userEvent.type(await screen.findByLabelText(/^CEP/i), '01310100');

    expect(await screen.findByDisplayValue('Avenida Paulista')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bela Vista')).toBeInTheDocument();
    expect(screen.getByDisplayValue('São Paulo')).toBeInTheDocument();
    expect(screen.getByDisplayValue('SP')).toBeInTheDocument();
    expect(lookupCep).toHaveBeenCalledWith('01310100', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('não mostra CTA do último pedido sem token salvo', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
      },
    });

    renderDelivery();

    expect(await screen.findByTestId('delivery-open-badge')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ver meu último pedido/i })).not.toBeInTheDocument();
  });

  it('mostra Pix online, meios na entrega e seletor de fulfillment no checkout autenticado', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        onlinePixEnabled: true,
        fulfillmentModes: ['DELIVERY', 'PICKUP'],
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByText('Pagar online')).toBeInTheDocument();
    expect(screen.getByText('Pagar na entrega')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^entrega$/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^retirada$/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^CEP/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Pix online' })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^pix$/i })).not.toBeChecked();
  });

  it('avisa sobre ofertas pelo WhatsApp só quando a loja tem WhatsApp conectado, sem nada para marcar', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({ data: { ...closedCatalog, open: true, acceptingOrders: true } });
    getStoreWhatsAppChannel.mockResolvedValueOnce({ data: { promotionalConsentAvailable: false } });
    const view = renderDelivery();
    await openCheckoutFromMenu();
    await screen.findByLabelText(/^Telefone/i);
    expect(screen.queryByText(/receber ofertas/i)).not.toBeInTheDocument();
    view.unmount();

    getStoreWhatsAppChannel.mockResolvedValueOnce({ data: {
      promotionalConsentAvailable: true,
      promotionalNotice: 'Você poderá receber ofertas deste estabelecimento pelo WhatsApp.',
    } });
    renderDelivery();
    await openCheckoutFromMenu();
    expect(await screen.findByText(/receber ofertas deste estabelecimento pelo WhatsApp/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /ofertas/i })).not.toBeInTheDocument();
    expect(getStoreWhatsAppChannel).toHaveBeenCalledWith('padaria');
  });

  it('omite escolha de fulfillment quando a loja só faz retirada', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        fulfillmentModes: ['PICKUP'],
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByLabelText(/^Nome/i)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^entrega$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^retirada$/i })).not.toBeInTheDocument();
    expect(screen.getByText(/^Retirada no balcão/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^CEP/i)).not.toBeInTheDocument();
  });

  it('respeita pagamento diferente na entrega e na retirada', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        onlinePixEnabled: true,
        fulfillmentModes: ['DELIVERY', 'PICKUP'],
        acceptPayOnDelivery: false,
        acceptPrepaidDelivery: true,
        acceptPayOnPickup: true,
        acceptPrepaidPickup: false,
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByText('Pagar online')).toBeInTheDocument();
    expect(screen.queryByText('Pagar na entrega')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: /^retirada$/i }));

    expect(screen.getByText('Pagar na retirada')).toBeInTheDocument();
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
    expect(screen.queryByText('Pagar na entrega')).not.toBeInTheDocument();
  });

  it('mostra o endereço da loja quando o cliente escolhe retirada', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        fulfillmentModes: ['DELIVERY', 'PICKUP'],
        storeAddress: 'Rua das Flores, 100\nCentro, São Paulo',
      },
    });

    renderDelivery();
    expect(await screen.findByText('Pão francês')).toBeInTheDocument();
    expect(screen.queryByText(/informe o endereço para saber se entregamos/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^retirada$/i })).not.toBeInTheDocument();

    await openCheckoutFromMenu();

    expect(await screen.findByRole('radio', { name: /^entrega$/i })).toBeInTheDocument();
    expect(screen.queryByText(/retirada na loja/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: /^retirada$/i }));

    expect(screen.getByText(/^Retirada no balcão/)).toBeInTheDocument();
    expect(screen.getByText(/rua das flores, 100/i)).toBeInTheDocument();
    expect(screen.getByText(/centro, são paulo/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^CEP/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: /^entrega$/i }));
    expect(screen.queryByText(/^Retirada no balcão/)).not.toBeInTheDocument();
  });

  it('mantém o aviso de retirada quando a loja não cadastrou endereço', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        fulfillmentModes: ['DELIVERY', 'PICKUP'],
        storeAddress: '   ',
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();
    await userEvent.click(await screen.findByRole('radio', { name: /^retirada$/i }));
    expect(screen.getByText(/^Retirada no balcão/)).toBeInTheDocument();
    expect(screen.getByText(/retirada no local não precisa de bairro/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^CEP/i)).not.toBeInTheDocument();
  });

  it('na entrega por bairro adiciona o item e oferece continuar comprando ou finalizar com login', async () => {
    listPublicNeighborhoods.mockResolvedValue({
      data: [{ id: 4, name: 'Centro', city: 'São Paulo', state: 'SP', effectiveFee: 8.5 }],
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        phone: '11988887777',
        storeName: 'Padaria Belas Artes',
      },
    });

    renderDelivery();
    expect(await screen.findByText('Pão francês')).toBeInTheDocument();
    expect(screen.queryByText(/informe o endereço para saber se entregamos/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^entrega$/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /adicionar pão francês/i }));
    await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));

    expect(screen.queryByRole('heading', { name: /onde você quer receber/i })).not.toBeInTheDocument();
    expect(readCart('padaria').items).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /continuar comprando/i })).not.toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
    expect(screen.getByRole('button', { name: /continuar comprando/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /finalizar pedido/i }));
    expect(await screen.findByRole('heading', { name: /quem está pedindo/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /onde você quer receber/i })).not.toBeInTheDocument();
  });

  it('com conta logada, finalizar mostra entrega ou retirada e o endereço salvo', async () => {
    seedCustomerSession();
    listDeliveryCustomerAddresses.mockResolvedValue({
      data: [{
        id: 9,
        street: 'Avenida Paulista',
        number: '1000',
        neighborhood: 'Centro',
        neighborhoodId: 4,
        postalCode: '01310100',
        city: 'São Paulo',
        state: 'SP',
        isDefault: true,
      }],
    });
    listPublicNeighborhoods.mockResolvedValue({
      data: [{ id: 4, name: 'Centro', city: 'São Paulo', state: 'SP', effectiveFee: 8.5 }],
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        phone: '11988887777',
      },
    });

    renderDelivery();
    expect(await screen.findByText('Pão francês')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^entrega$/i })).not.toBeInTheDocument();
    await openCheckoutFromMenu();

    expect(await screen.findByRole('radio', { name: /^entrega$/i })).toBeInTheDocument();
    expect(await screen.findByText(/Avenida Paulista/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /onde você quer receber/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /trocar endereço/i }));
    expect(await screen.findByRole('heading', { name: /onde você quer receber/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /não encontrou seu bairro/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /^bairro$/i })).toBeInTheDocument();
  });

  describe('frete do iFood', () => {
    beforeEach(() => {
      seedCustomerSession();
      quoteDeliveryDistance.mockReset();
      createDeliveryOrder.mockReset();
      listDeliveryCustomerAddresses.mockResolvedValue({
        data: [{
          id: 9, street: 'Avenida Paulista', number: '1000', neighborhood: 'Centro', neighborhoodId: 4,
          effectiveFee: 8.5, postalCode: '01310100', city: 'São Paulo', state: 'SP', isDefault: true,
        }],
      });
      listPublicNeighborhoods.mockResolvedValue({
        data: [{ id: 4, name: 'Centro', city: 'São Paulo', state: 'SP', effectiveFee: 8.5 }],
      });
      getDeliveryCatalog.mockResolvedValue({
        data: {
          ...closedCatalog, open: true, acceptingOrders: true, usesNeighborhoodPricing: true, ifoodFreight: true,
        },
      });
    });

    it('soma o preço do iFood ao total e envia a cotação; se o preço muda, mostra o novo', async () => {
      quoteDeliveryDistance
        .mockResolvedValueOnce({ data: { quoteId: 'q1', status: 'AVAILABLE', deliveryFee: 13.99 } })
        .mockResolvedValueOnce({ data: { quoteId: 'q2', status: 'AVAILABLE', deliveryFee: 16.49 } });
      createDeliveryOrder.mockRejectedValue({
        response: { status: 400, data: { message: 'A taxa de entrega mudou.' } },
      });
      renderDelivery();
      await openCheckoutFromMenu();
      expect(await screen.findByText(/Frete para este endereço: R\$\s13,99/, {}, { timeout: 4000 })).toBeInTheDocument();
      expect(screen.queryByText(/8,50/)).not.toBeInTheDocument();
      expect(screen.getAllByText(/R\$\s15,49/).length).toBeGreaterThan(0);

      await userEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
      await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
      expect(createDeliveryOrder.mock.calls[0][1]).toMatchObject({
        quoteId: 'q1', expectedDeliveryFee: 13.99, neighborhoodId: 4,
      });
      expect(await screen.findByText('A taxa de entrega mudou.')).toBeInTheDocument();
      expect(await screen.findByText(/Frete para este endereço: R\$\s16,49/, {}, { timeout: 4000 })).toBeInTheDocument();
    });

    it('na entrega só oferece pagamento online', async () => {
      getDeliveryCatalog.mockResolvedValue({
        data: {
          ...closedCatalog, open: true, acceptingOrders: true, usesNeighborhoodPricing: true, ifoodFreight: true,
          acceptPayOnDelivery: false, acceptPrepaidDelivery: true, onlinePixEnabled: true,
        },
      });
      quoteDeliveryDistance.mockResolvedValue({ data: { quoteId: 'q4', status: 'AVAILABLE', deliveryFee: 13.99 } });
      createDeliveryOrder.mockRejectedValue({ response: { status: 500, data: {} } });
      renderDelivery();
      await openCheckoutFromMenu();
      expect(await screen.findByText(/Frete para este endereço: R\$\s13,99/, {}, { timeout: 4000 })).toBeInTheDocument();
      expect(screen.queryByText('Dinheiro')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
      await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
      expect(createDeliveryOrder.mock.calls[0][1]).toMatchObject({ onlinePayment: true, paymentMethod: 'PIX' });
    });

    it('sem resposta do iFood, cobra a taxa da loja', async () => {
      quoteDeliveryDistance.mockResolvedValue({ data: { quoteId: 'q3', status: 'STORE_FEE' } });
      createDeliveryOrder.mockRejectedValue({ response: { status: 500, data: {} } });
      renderDelivery();
      await openCheckoutFromMenu();
      expect(await screen.findByText(/Frete para este endereço: R\$\s8,50/, {}, { timeout: 4000 })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
      await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
      expect(createDeliveryOrder.mock.calls[0][1]).toMatchObject({ quoteId: 'q3', expectedDeliveryFee: 8.5 });
    });
  });

  it('mostra a taxa única e aceita bairro fora da lista', async () => {
    seedCustomerSession();
    createDeliveryCustomerAddress.mockResolvedValue({
      data: { id: 15, neighborhood: 'Jardim Europa', city: 'Campinas', state: 'SP' },
    });
    createDeliveryOrder.mockResolvedValue({
      data: { id: 90, publicToken: 'tok-90', total: 11.5, deliveryFee: 10 },
    });
    lookupCep.mockResolvedValue({
      postalCode: '13010-000',
      street: 'Rua Exemplo',
      city: 'Campinas',
      state: 'SP',
      neighborhood: 'Jardim Europa',
    });
    listPublicNeighborhoods.mockResolvedValue({
      data: [{ id: 4, name: 'Centro', city: 'Campinas', state: 'SP', effectiveFee: 8.5 }],
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        feeMode: 'ALL_NEIGHBORHOODS',
        allNeighborhoodsFee: 10,
        deliveryFee: 4,
        phone: '11988887777',
        storeName: 'Padaria Belas Artes',
      },
    });

    renderDelivery();
    expect(await screen.findByText('Pão francês')).toBeInTheDocument();
    expect(screen.queryByText(/entregamos em qualquer bairro\. taxa de entrega: r\$ 10,00/i)).not.toBeInTheDocument();
    expect(screen.queryByText('R$ 4,00')).not.toBeInTheDocument();

    await openCheckoutFromMenu();
    await userEvent.click(await screen.findByRole('button', { name: /cadastrar endereço de entrega/i }));
    expect(await screen.findByRole('heading', { name: /onde você quer receber/i })).toBeInTheDocument();
    expect(screen.getByText(/entregamos em qualquer bairro\. taxa de entrega: r\$ 10,00/i)).toBeInTheDocument();
    expect(screen.queryByText(/não encontrou seu bairro/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^CEP/i), { target: { value: '13010000' } });
    expect(await screen.findByDisplayValue('Rua Exemplo')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^número$/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/bairro fora da lista/i), { target: { value: 'Jardim Europa' } });
    await userEvent.click(screen.getByRole('button', { name: /usar este endereço/i }));

    expect(await screen.findByText(/entregamos em jardim europa • taxa de entrega: r\$ 10,00/i)).toBeInTheDocument();
    expect(await screen.findByText('Ana Cliente', { selector: '.delivery-contact-summary__name' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /confirmar pedido/i }));

    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
    const payload = createDeliveryOrder.mock.calls[0][1];
    // Sem aviso na tela, o pedido não autoriza ofertas.
    expect(payload.promotionalNoticeShown).toBe(false);
    expect(payload.neighborhood).toBe('Jardim Europa');
    expect(payload.neighborhoodId).toBeNull();
    expect(payload.expectedDeliveryFee).toBe(10);
    expect(payload.city).toBe('Campinas');
    expect(payload.state).toBe('SP');
  }, 20000);

  it('mostra entrega grátis no modo que atende qualquer bairro com taxa zero', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        feeMode: 'ALL_NEIGHBORHOODS',
        allNeighborhoodsFee: 0,
        usesNeighborhoodPricing: false,
        deliveryFee: 9,
      },
    });

    renderDelivery();
    expect(await screen.findByText('Grátis')).toBeInTheDocument();
    expect(screen.queryByText('R$ 9,00')).not.toBeInTheDocument();
  });

  it('retirada não pede bairro mesmo com entrega por bairro configurada', async () => {
    seedCustomerSession();
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...closedCatalog,
        open: true,
        acceptingOrders: true,
        usesNeighborhoodPricing: true,
        fulfillmentModes: ['PICKUP'],
      },
    });

    renderDelivery();
    await openCheckoutFromMenu();
    expect(await screen.findByText(/^Retirada no balcão/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /onde você quer receber/i })).not.toBeInTheDocument();
  });
});

const pickupBase = {
  ...closedCatalog,
  open: true,
  acceptingOrders: true,
  fulfillmentModes: ['PICKUP'],
};

function installInstantPaint() {
  const previous = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => {
    callback();
    return 0;
  };
  return () => {
    window.requestAnimationFrame = previous;
  };
}

async function confirmPickupCheckout() {
  await openCheckoutFromMenu();
  expect(await screen.findByText('Ana Cliente', { selector: '.delivery-contact-summary__name' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
}

describe('carrinho no pagamento online', () => {
  beforeEach(() => {
    getStoreWhatsAppChannel.mockResolvedValue({ data: { promotionalConsentAvailable: false } });
    window.localStorage.clear();
    window.sessionStorage.clear();
    lookupCep.mockReset();
    listDeliveryCustomerAddresses.mockReset();
    listDeliveryCustomerAddresses.mockResolvedValue({ data: [] });
    createDeliveryOrder.mockReset();
    axios.post.mockReset();
    window.HTMLElement.prototype.scrollTo = jest.fn();
    class MockIntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    window.IntersectionObserver = MockIntersectionObserver;
    seedCustomerSession();
  });

  afterEach(() => {
    delete window.PagSeguro;
    axios.post.mockReset();
  });

  it('não limpa o carrinho nem o checkout quando o cartão é recusado ou a criptografia falha', async () => {
    const restorePaint = installInstantPaint();
    createDeliveryOrder.mockResolvedValue({
      data: { id: 77, publicToken: 'tok-77', total: 1.5 },
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...pickupBase,
        onlineCardEnabled: true,
        onlinePaymentProvider: 'PAGBANK',
        pagbankPublicKey: 'chave-publica',
      },
    });
    window.PagSeguro = {
      encryptCard: () => {
        throw new Error('criptografia');
      },
    };

    try {
      renderDelivery();
      await confirmPickupCheckout();
      expect(await screen.findByLabelText(/Nome impresso no cartão/i)).toBeInTheDocument();
      expect(readCart('padaria').items).toHaveLength(1);

      fireEvent.change(screen.getByLabelText(/Nome impresso no cartão/i), { target: { value: 'Cliente' } });
      fireEvent.change(screen.getByLabelText(/Número do cartão/i), { target: { value: '0000' } });
      fireEvent.change(screen.getByLabelText(/Mês/i), { target: { value: '12' } });
      fireEvent.change(screen.getByLabelText(/Ano/i), { target: { value: '2030' } });
      fireEvent.change(screen.getByLabelText(/CVV/i), { target: { value: '000' } });
      fireEvent.submit(screen.getByRole('button', { name: 'Pagar à vista' }).closest('form'));

      expect(await screen.findByText('Não foi possível carregar o PagBank.')).toBeInTheDocument();
      expect(readCart('padaria').items).toHaveLength(1);

      window.PagSeguro = {
        encryptCard: () => ({ encryptedCard: 'tok-recusado', hasErrors: false }),
      };
      axios.post.mockResolvedValue({ data: { status: 'DECLINED', statusMessage: 'Recusado' } });
      fireEvent.submit(screen.getByRole('button', { name: 'Pagar à vista' }).closest('form'));

      expect(await screen.findByRole('heading', { name: 'Pagamento não aprovado' })).toBeInTheDocument();
      expect(readCart('padaria').items).toHaveLength(1);
      expect(readCart('padaria').items[0].productId).toBe(10);

      await userEvent.click(screen.getByRole('button', { name: /escolher outra forma de pagamento/i }));
      expect(await screen.findByText('Ana Cliente', { selector: '.delivery-contact-summary__name' })).toBeInTheDocument();
      expect(screen.getByText('(11) 98888-8888')).toBeInTheDocument();
      expect(screen.getByText(/^Retirada no balcão/)).toBeInTheDocument();
    } finally {
      restorePaint();
    }
  });

  it('cobra a taxa de serviço só no pagamento online e confirma o novo total se ela mudar', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...pickupBase,
        onlinePixEnabled: true,
        onlinePaymentProvider: 'MERCADOPAGO',
        platformServiceFee: { eligible: true, amount: 0.5 },
      },
    });
    createDeliveryOrder.mockResolvedValue({ data: { id: 77, publicToken: 'token-do-pedido-77', total: 1.5 } });
    const post = axios.post;
    post.mockReset();
    post.mockRejectedValueOnce({
        response: {
          status: 409,
          data: { code: 'SERVICE_FEE_CHANGED', message: 'O total do pedido mudou.', storeAmount: 1.5, feeAmount: 0.75, total: 2.25 },
        },
      })
      .mockResolvedValue({ data: { id: 5, status: 'PENDING', amount: 2.25, qrCode: 'pix' } });

    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByText('Ana Cliente', { selector: '.delivery-contact-summary__name' })).toBeInTheDocument();
    expect(await screen.findByText('Taxa de serviço')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /dinheiro/i }));
    // 1º clique em forma presencial: incentivo ao online; o cliente mantém o dinheiro.
    const nudge = await screen.findByRole('dialog', { name: 'Quer agilizar seu pedido?' });
    await userEvent.click(within(nudge).getByRole('button', { name: 'Pagar na retirada' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quer agilizar seu pedido?' })).not.toBeInTheDocument());
    expect(screen.queryByText('Taxa de serviço')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Pix online' }));
    expect(screen.getByText('Taxa de serviço')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: /confirmar pedido/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Confira o novo total' });
    expect(within(dialog).getByText(/R\$\s*2,25/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toEqual({ displayedServiceFee: 0.5 });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toEqual({ displayedServiceFee: 0.75 });
  });

  it('incentivo: aceitar pagar online volta ao Pix, mostra a taxa no resumo e no topo e não cria pedido', async () => {
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...pickupBase,
        onlinePixEnabled: true,
        onlinePaymentProvider: 'MERCADOPAGO',
        platformServiceFee: { eligible: true, amount: 0.5 },
      },
    });
    createDeliveryOrder.mockClear();
    renderDelivery();
    await openCheckoutFromMenu();
    expect(await screen.findByText('Taxa de serviço')).toBeInTheDocument();
    const title = document.querySelector('.delivery-checkout-title-total');
    const withFee = title.textContent;

    await userEvent.click(screen.getByRole('radio', { name: 'Débito' }));
    const nudge = await screen.findByRole('dialog', { name: 'Quer agilizar seu pedido?' });
    expect(within(nudge).getByText(/sem precisar pagar no balcão/)).toBeInTheDocument();
    await userEvent.click(within(nudge).getByRole('button', { name: 'Pagar online' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quer agilizar seu pedido?' })).not.toBeInTheDocument());

    expect(screen.getByRole('radio', { name: 'Pix online' })).toBeChecked();
    expect(screen.getByText('Taxa de serviço')).toBeInTheDocument();
    expect(document.querySelector('.delivery-checkout-title-total').textContent).toBe(withFee);
    expect(createDeliveryOrder).not.toHaveBeenCalled();

    // Já mostrado nesta abertura: trocar para presencial não repete e tira a taxa do total.
    await userEvent.click(screen.getByRole('radio', { name: 'Débito' }));
    expect(screen.queryByRole('dialog', { name: 'Quer agilizar seu pedido?' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Débito' })).toBeChecked();
    expect(screen.queryByText('Taxa de serviço')).not.toBeInTheDocument();
    expect(document.querySelector('.delivery-checkout-title-total').textContent).not.toBe(withFee);
  });

  it('cliente logado com nome e telefone: mostra o resumo no lugar dos campos e manda os dados da conta', async () => {
    getDeliveryCatalog.mockResolvedValue({ data: { ...pickupBase } });
    createDeliveryOrder.mockClear();
    createDeliveryOrder.mockResolvedValue({ data: { id: 90, publicToken: 'tok-90', total: 1.5 } });
    renderDelivery();
    await openCheckoutFromMenu();

    expect(await screen.findByText('Ana Cliente', { selector: '.delivery-contact-summary__name' })).toBeInTheDocument();
    expect(screen.getByText('(11) 98888-8888')).toBeInTheDocument();
    expect(screen.queryByText('Seus dados')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Nome/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Telefone/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
    await waitFor(() => expect(createDeliveryOrder).toHaveBeenCalled());
    const payload = createDeliveryOrder.mock.calls[0][1];
    expect(payload.customerName).toBe('Ana Cliente');
    expect(payload.customerPhone).toBe('11988888888');
  });

  it('cliente logado: "Alterar" abre os campos com os dados da conta para pedir em outro nome', async () => {
    getDeliveryCatalog.mockResolvedValue({ data: { ...pickupBase } });
    renderDelivery();
    await openCheckoutFromMenu();
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar nome e telefone' }));
    expect(screen.getByText('Seus dados')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nome/i)).toHaveValue('Ana Cliente');
    expect(screen.getByLabelText(/^Telefone/i)).toHaveValue('(11) 98888-8888');
  });

  it('cliente logado sem telefone na conta continua vendo os campos', async () => {
    window.localStorage.setItem('weper.delivery.customer.session', JSON.stringify({
      token: 'customer-token', id: 1, name: 'Ana Cliente', email: 'ana@test.com', phone: '',
    }));
    getDeliveryCatalog.mockResolvedValue({ data: { ...pickupBase } });
    renderDelivery();
    await openCheckoutFromMenu();
    expect(await screen.findByLabelText(/^Telefone/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nome/i)).toBeInTheDocument();
    expect(screen.getByText('Seus dados')).toBeInTheDocument();
    expect(document.querySelector('.delivery-contact-summary')).toBeNull();
  });

  it('limpa o carrinho só depois que o cartão é aprovado', async () => {
    const restorePaint = installInstantPaint();
    createDeliveryOrder.mockResolvedValue({
      data: { id: 78, publicToken: 'tok-78', total: 1.5 },
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...pickupBase,
        onlineCardEnabled: true,
        onlinePaymentProvider: 'PAGBANK',
        pagbankPublicKey: 'chave-publica',
      },
    });
    window.PagSeguro = {
      encryptCard: () => ({ encryptedCard: 'tok-ok', hasErrors: false }),
    };
    axios.post.mockResolvedValue({ data: { status: 'APPROVED', id: 1 } });

    try {
      renderDelivery();
      await confirmPickupCheckout();
      expect(await screen.findByLabelText(/Nome impresso no cartão/i)).toBeInTheDocument();
      expect(readCart('padaria').items).toHaveLength(1);

      fireEvent.change(screen.getByLabelText(/Nome impresso no cartão/i), { target: { value: 'Cliente' } });
      fireEvent.change(screen.getByLabelText(/Número do cartão/i), { target: { value: '0000' } });
      fireEvent.change(screen.getByLabelText(/Mês/i), { target: { value: '12' } });
      fireEvent.change(screen.getByLabelText(/Ano/i), { target: { value: '2030' } });
      fireEvent.change(screen.getByLabelText(/CVV/i), { target: { value: '000' } });
      fireEvent.submit(screen.getByRole('button', { name: 'Pagar à vista' }).closest('form'));

      expect(await screen.findByRole('heading', { name: 'Pagamento aprovado' })).toBeInTheDocument();
      expect(readCart('padaria').items).toHaveLength(1);

      await userEvent.click(screen.getByRole('button', { name: /acompanhar pedido/i }));
      expect(readCart('padaria').items).toEqual([]);
    } finally {
      restorePaint();
    }
  });

  it('não limpa o carrinho se o Pix falha ou ainda está aguardando', async () => {
    createDeliveryOrder.mockResolvedValue({
      data: { id: 79, publicToken: 'tok-79', total: 1.5 },
    });
    getDeliveryCatalog.mockResolvedValue({
      data: {
        ...pickupBase,
        onlinePixEnabled: true,
      },
    });
    axios.post.mockRejectedValueOnce({ response: { data: { message: 'Não foi possível gerar o Pix.' } } });

    renderDelivery();
    await confirmPickupCheckout();

    expect(await screen.findByText('Não foi possível gerar o Pix.')).toBeInTheDocument();
    expect(readCart('padaria').items).toHaveLength(1);
    expect(readCart('padaria').items[0].productId).toBe(10);

    axios.post.mockResolvedValueOnce({
      data: { id: 3, status: 'PENDING', qrCode: '000201pix', amount: 1.5 },
    });
    await userEvent.click(screen.getByRole('button', { name: /gerar novo pix/i }));

    expect(await screen.findByText('000201pix')).toBeInTheDocument();
    expect(readCart('padaria').items).toHaveLength(1);
  });
});

describe('resolveDeliveryImage helpers', () => {
  it('gera iniciais e tags/badges só com dados reais', () => {
    expect(storeInitials('Minions Burger')).toBe('MB');
    expect(productTags({ tags: ['Cheddar', 'Bacon'] })).toEqual(['Cheddar', 'Bacon']);
    expect(productTags({ observation: 'com cheddar' })).toEqual([]);
    expect(productHighlightBadge({ featured: true })).toBe('Destaque');
    expect(productHighlightBadge({ badgeLabel: 'Mais pedido' })).toBe('Mais pedido');
    expect(productHighlightBadge({})).toBeNull();
  });
});
