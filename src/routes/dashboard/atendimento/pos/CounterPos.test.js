import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { CounterPos } from './CounterPos';
import { POS_PREFS_KEY } from './posPreferences';
import { getAllCategories } from '../../menu/category/service/categoryService';
import { getAllProducts } from '../../menu/product/service/productService';
import { createFloorOrder } from '../service/accountService';
import { confirmExternalPayment, getStorePaymentConfig } from '../../../../services/paymentConfigService';

jest.mock('../../menu/product/service/productService', () => ({
  getAllProducts: jest.fn(),
}));

jest.mock('../../menu/category/service/categoryService', () => ({
  getAllCategories: jest.fn(),
}));

jest.mock('../service/accountService', () => ({
  createFloorOrder: jest.fn(),
  resolveOperatorWaiterId: jest.fn(),
}));

jest.mock('../../../../services/paymentConfigService', () => ({
  ...jest.requireActual('../../../../services/paymentConfigService'),
  getStorePaymentConfig: jest.fn(() => Promise.resolve({ data: {} })),
  confirmExternalPayment: jest.fn(),
}));

const cafe = {
  id: 4,
  name: 'Café',
  sku: 'CAF-1',
  value: 5,
  categoryId: 1,
  categoryName: 'Bebidas',
  isAvailable: true,
  sellable: true,
  mandatoryGroups: [],
  extras: [],
  variations: [],
};

const batata = {
  id: 1,
  name: 'Barca de Batata',
  value: 18.9,
  categoryId: 10,
  categoryName: 'Porções',
  isAvailable: true,
  sellable: true,
  mandatoryGroups: [],
  extras: [{ productExtraId: 9, name: 'Cheddar', price: 3 }],
  variations: [],
};

const marmita = {
  id: 9,
  name: 'Strogonoff',
  value: 14,
  categoryId: 10,
  categoryName: 'Porções',
  isAvailable: true,
  sellable: true,
  mandatoryGroups: [],
  extras: [],
  variations: [
    { id: 1, name: 'Pequeno', price: 14, available: true },
    { id: 2, name: 'Grande', price: 22, available: true },
  ],
};

const esgotado = {
  id: 8,
  name: 'Doce esgotado',
  value: 7,
  categoryId: 1,
  categoryName: 'Bebidas',
  isAvailable: false,
  sellable: false,
  mandatoryGroups: [],
  extras: [],
  variations: [],
};

const menu = [cafe, batata, marmita, esgotado];

async function openCategory(name) {
  fireEvent.click(await screen.findByRole('button', { name: `Ver produtos de ${name}` }));
}

/** Venda balcão: escolhe a forma no modal obrigatório e confirma. */
function payWith(label) {
  const dialog = screen.getByRole('dialog', { name: 'Forma de pagamento' });
  fireEvent.click(within(dialog).getByRole('button', { name: label }));
  fireEvent.click(within(dialog).getByRole('button', { name: /^Confirmar e enviar/ }));
}

function findNotice(text) {
  // O modal deixa o resto da tela oculto para leitor de tela enquanto fecha.
  return within(screen.getByRole('region', { name: 'Pedido balcão', hidden: true })).findByText(text);
}

function renderPos(props = {}) {
  return render(<CounterPos onOpenAccount={jest.fn()} {...props} />);
}

describe('PDV de balcão', () => {
  beforeAll(() => {
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    // A maior parte dos cenários navega pelos cards de categoria.
    localStorage.setItem(POS_PREFS_KEY, JSON.stringify({ categoryView: 'cards' }));
    getAllProducts.mockResolvedValue({ data: menu });
    getAllCategories.mockResolvedValue({
      data: [
        { id: 10, name: 'Porções', sortOrder: 2 },
        { id: 1, name: 'Bebidas', sortOrder: 1 },
      ],
    });
    createFloorOrder.mockResolvedValue({ data: { orders: [{ id: 55 }] } });
    getStorePaymentConfig.mockResolvedValue({ data: {} });
    confirmExternalPayment.mockResolvedValue({ data: { status: 'PAID_EXTERNALLY' } });
  });

  it('adiciona produto simples, mantém o carrinho ao filtrar e altera a quantidade', async () => {
    renderPos();

    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    expect(screen.getByRole('status')).toHaveTextContent('Café adicionado ao pedido');
    expect(screen.getByLabelText('Quantidade de Café')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Ver produtos de Porções' }));
    expect(screen.queryByRole('button', { name: 'Adicionar Café' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade de Café')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Café' }));
    expect(screen.getByLabelText('Quantidade de Café')).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: /^Enviar pedido/ })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Diminuir Café' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir Café' }));
    expect(screen.queryByLabelText('Quantidade de Café')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Enviar pedido/ })).toBeDisabled();
  });

  it('mostra categoria inativa com tag e não deixa adicionar os produtos', async () => {
    getAllCategories.mockResolvedValue({
      data: [
        { id: 10, name: 'Porções', sortOrder: 2, active: true },
        { id: 1, name: 'Bebidas', sortOrder: 1, active: false },
      ],
    });
    renderPos();

    const bebidas = await screen.findByRole('button', { name: 'Ver produtos de Bebidas, indisponível' });
    expect(bebidas).toHaveTextContent('Indisponível');
    fireEvent.click(bebidas);

    expect(await screen.findByRole('button', { name: 'Café indisponível' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Doce esgotado indisponível' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Café indisponível' }));
    expect(screen.queryByLabelText('Quantidade de Café')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Chips PDV' }));
    expect(screen.getByRole('button', { name: 'Bebidas indisponível' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar produto'), { target: { value: 'cafe' } });
    expect(screen.getByRole('button', { name: 'Café indisponível' })).toBeDisabled();
  });

  it('busca por SKU, indica indisponível e não inclui o produto', async () => {
    renderPos();
    await openCategory('Bebidas');
    expect(await screen.findByRole('button', { name: 'Doce esgotado indisponível' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Buscar produto'), { target: { value: 'caf-1' } });
    expect(screen.getByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar Barca de Batata' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar produto'), { target: { value: 'inexistente' } });
    expect(screen.getByText('Nenhum produto encontrado para “inexistente”.')).toBeInTheDocument();
  });

  it('abre personalização para variação e adicional e distingue os itens', async () => {
    renderPos();
    await openCategory('Porções');
    fireEvent.click(await screen.findByRole('button', { name: 'Personalizar Strogonoff' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao pedido' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha uma variação de Strogonoff');

    fireEvent.click(screen.getByLabelText(/Grande/));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao pedido' }));
    expect(screen.getByText('Grande')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Personalizar Barca de Batata' }));
    fireEvent.click(screen.getByLabelText(/Cheddar/));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao pedido' }));
    const cart = screen.getByRole('region', { name: 'Pedido balcão' });
    expect(within(cart).getByText('Cheddar')).toBeInTheDocument();
    expect(within(cart).getByText('Grande')).toBeInTheDocument();
  });

  it('pede a forma de pagamento antes de criar, envia uma vez e mantém o carrinho se a rede falhar', async () => {
    const onOpenAccount = jest.fn();
    let resolveRequest;
    createFloorOrder.mockImplementation(() => new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    renderPos({ onOpenAccount });

    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));

    // Sem forma de pagamento nada é criado.
    const dialog = await screen.findByRole('dialog', { name: 'Forma de pagamento' });
    expect(createFloorOrder).not.toHaveBeenCalled();
    const confirm = within(dialog).getByRole('button', { name: /^Confirmar e enviar/ });
    expect(confirm).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'PIX' }));
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(createFloorOrder).toHaveBeenCalledTimes(1);

    resolveRequest({ data: { orders: [{ id: 55 }] } });
    expect(await findNotice('Pedido 55 pago em PIX e enviado.')).toBeInTheDocument();
    expect(confirmExternalPayment).toHaveBeenCalledWith(expect.objectContaining({
      orderId: 55,
      paymentMethod: 'PIX',
      clientPaymentId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    }), expect.any(String));
    expect(onOpenAccount).not.toHaveBeenCalled();
    expect(createFloorOrder).toHaveBeenCalledWith(999, expect.objectContaining({
      tableId: 999,
      waiterId: 999,
      customerName: 'Ana',
      products: [expect.objectContaining({ id: 4, quantity: 1, observation: null })],
    }), expect.any(String));
    expect(screen.queryByLabelText('Quantidade de Café')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Forma de pagamento' })).not.toBeInTheDocument();
    });

    createFloorOrder.mockRejectedValue({ response: { data: { message: 'Sem estoque' } } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    payWith('PIX');
    const failed = await screen.findByRole('dialog', { name: 'Forma de pagamento' });
    expect(await within(failed).findByText('Sem estoque')).toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade de Café')).toBeInTheDocument();
    expect(confirmExternalPayment).toHaveBeenCalledTimes(1);
    expect(onOpenAccount).not.toHaveBeenCalled();
  });

  it('se o pagamento falhar, tenta de novo só o pagamento, sem criar outro pedido', async () => {
    confirmExternalPayment
      .mockRejectedValueOnce({ response: { data: { message: 'Falha de rede' } } })
      .mockResolvedValueOnce({ data: { status: 'PAID_EXTERNALLY' } });
    renderPos();
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    payWith('PIX');

    const dialog = await screen.findByRole('dialog', { name: 'Forma de pagamento' });
    expect(await within(dialog).findByText(/Pedido 55 criado, mas o pagamento não foi registrado/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^Confirmar e enviar · R\$\s5,00/ })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Confirmar e enviar/ }));
    expect(await findNotice('Pedido 55 pago em PIX e enviado.')).toBeInTheDocument();
    expect(createFloorOrder).toHaveBeenCalledTimes(1);
    expect(confirmExternalPayment).toHaveBeenCalledTimes(2);
    const [first] = confirmExternalPayment.mock.calls[0];
    const [second] = confirmExternalPayment.mock.calls[1];
    expect(second.clientPaymentId).toBe(first.clientPaymentId);
  });

  it('ao desistir depois da falha do pagamento, avisa que o pedido ficou para cobrar', async () => {
    const onOpenAccount = jest.fn();
    confirmExternalPayment.mockRejectedValue({ response: { data: { message: 'Falha de rede' } } });
    renderPos({ onOpenAccount });
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    payWith('PIX');

    const dialog = await screen.findByRole('dialog', { name: 'Forma de pagamento' });
    await within(dialog).findByText(/Pedido 55 criado/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    expect(await findNotice('Pedido 55 sem pagamento registrado. Cobre em Pedidos abertos.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Forma de pagamento' })).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cobrar' }));
    expect(onOpenAccount).toHaveBeenCalledWith({ kind: 'counter', id: 55, number: '55' });
  });

  it('em loja só de lançamento, guarda a forma escolhida sem registrar pagamento', async () => {
    getStorePaymentConfig.mockResolvedValue({ data: { counterPaymentMode: 'ORDER_ONLY' } });
    renderPos();
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    await waitFor(() => expect(getStorePaymentConfig).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    payWith('PIX');
    expect(await findNotice('Pedido 55 enviado. Forma de pagamento: PIX.')).toBeInTheDocument();
    expect(confirmExternalPayment).not.toHaveBeenCalled();
  });

  it('recupera o rascunho da loja e não mistura com outro estabelecimento', async () => {
    localStorage.setItem('weper.user', JSON.stringify({ storeId: 4 }));
    const view = renderPos();
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    expect(screen.getByLabelText('Quantidade de Café')).toBeInTheDocument();
    expect(screen.getByText('Rascunho salvo automaticamente neste caixa.')).toBeInTheDocument();
    view.unmount();

    localStorage.setItem('weper.user', JSON.stringify({ storeId: 8 }));
    renderPos();
    await openCategory('Bebidas');
    expect(await screen.findByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Quantidade de Café')).not.toBeInTheDocument();

    localStorage.setItem('weper.user', JSON.stringify({ storeId: 4 }));
    renderPos();
    expect(await screen.findByLabelText('Quantidade de Café')).toHaveTextContent('1');
  });

  it('tem um botão só: pede o pagamento, mostra o troco e o atalho para imprimir', async () => {
    const onOpenAccount = jest.fn();
    renderPos({ onOpenAccount });
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });
    expect(screen.queryByRole('button', { name: 'Enviar sem cobrar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Cobrar ·/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Forma de pagamento' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dinheiro' }));
    fireEvent.change(within(dialog).getByLabelText('Valor recebido (opcional)'), { target: { value: '2' } });
    expect(within(dialog).getByText(/Faltam R\$\s3,00/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^Confirmar e enviar/ })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Valor recebido (opcional)'), { target: { value: '50' } });
    expect(within(dialog).getByText(/Troco: R\$\s45,00/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Confirmar e enviar/ }));

    expect(await findNotice(/Pedido 55 pago em Dinheiro e enviado\. Troco R\$\s45,00\./)).toBeInTheDocument();
    expect(confirmExternalPayment).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'CASH', orderId: 55 }), expect.any(String));
    expect(onOpenAccount).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Forma de pagamento' })).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(onOpenAccount).toHaveBeenCalledWith({ kind: 'counter', id: 55, number: '55' });
  });

  it('abre na primeira categoria, sem o card Todas', async () => {
    renderPos();
    expect(await screen.findByRole('button', { name: 'Ver produtos de Bebidas' })).toHaveTextContent('2 produtos');
    expect(screen.getByRole('button', { name: 'Ver produtos de Bebidas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Ver produtos de Todas' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bebidas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();

    await openCategory('Porções');
    expect(screen.getByRole('heading', { name: 'Porções' })).toBeInTheDocument();
    expect(screen.getByText('2 itens encontrados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver produtos de Porções' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Adicionar Café' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar produto'), { target: { value: 'cafe' } });
    expect(screen.getByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();
  });

  it('sem preferência salva, abre as categorias em chips', async () => {
    localStorage.removeItem(POS_PREFS_KEY);
    renderPos();
    expect(await screen.findByRole('toolbar', { name: 'Categorias' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chips PDV' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('alterna entre cards e chips e lembra a escolha no aparelho', async () => {
    const view = renderPos();
    expect(await screen.findByRole('button', { name: 'Cards' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('toolbar', { name: 'Categorias' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Chips PDV' }));
    expect(screen.getByRole('button', { name: 'Chips PDV' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Ver produtos de Bebidas' })).not.toBeInTheDocument();
    const toolbar = screen.getByRole('toolbar', { name: 'Categorias' });
    expect(within(toolbar).getAllByRole('button').map((chip) => chip.getAttribute('aria-label')))
      .toEqual(['Bebidas', 'Porções']);
    expect(JSON.parse(localStorage.getItem(POS_PREFS_KEY)).categoryView).toBe('chips');

    fireEvent.click(within(toolbar).getByRole('button', { name: 'Bebidas' }));
    expect(screen.getByRole('heading', { name: 'Bebidas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar Barca de Batata' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cards' }));
    expect(screen.getByRole('button', { name: 'Ver produtos de Bebidas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Adicionar Café' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(POS_PREFS_KEY)).categoryView).toBe('cards');

    fireEvent.click(screen.getByRole('button', { name: 'Chips PDV' }));
    view.unmount();
    renderPos();
    expect(await screen.findByRole('toolbar', { name: 'Categorias' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver produtos de Bebidas' })).not.toBeInTheDocument();
  });

  it('clicar no card adiciona o produto e F8 abre a cobrança', async () => {
    renderPos();
    await openCategory('Bebidas');
    const add = await screen.findByRole('button', { name: 'Adicionar Café' });
    fireEvent.click(add.closest('li'));
    expect(await screen.findByLabelText('Quantidade de Café')).toHaveTextContent('1');
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });

    fireEvent.keyDown(window, { key: 'F8' });
    expect(await screen.findByRole('dialog', { name: 'Forma de pagamento' })).toBeInTheDocument();
    expect(createFloorOrder).not.toHaveBeenCalled();
  });

  it('F8 cobra mesmo com diálogos keepMounted fechados no documento', async () => {
    render(
      <>
        <Dialog open={false} keepMounted>Nova mesa</Dialog>
        <CounterPos onOpenAccount={jest.fn()} />
      </>,
    );
    await openCategory('Bebidas');
    fireEvent.click((await screen.findByRole('button', { name: 'Adicionar Café' })).closest('li'));
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: 'Ana' } });

    fireEvent.keyDown(window, { key: 'F8' });
    expect(await screen.findByRole('dialog', { name: 'Forma de pagamento' })).toBeInTheDocument();
  });

  it('o divisor muda a largura do pedido pelo teclado e salva no aparelho', async () => {
    const view = renderPos();
    const divider = await screen.findByRole('separator', { name: 'Largura do pedido' });
    expect(divider).toHaveAttribute('aria-valuenow', '360');
    fireEvent.keyDown(divider, { key: 'ArrowLeft' });
    expect(divider).toHaveAttribute('aria-valuenow', '370');
    expect(view.container.querySelector('.counter-pos').style.getPropertyValue('--pos-cart-width')).toBe('370px');
    expect(JSON.parse(localStorage.getItem(POS_PREFS_KEY)).cartWidth).toBe(370);
    fireEvent.keyDown(divider, { key: 'Home' });
    expect(divider).toHaveAttribute('aria-valuenow', '280');
  });

  it('exige o nome do cliente e mostra os campos abaixo dos itens', async () => {
    renderPos();
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));

    const cart = screen.getByRole('region', { name: 'Pedido balcão' });
    const item = within(cart).getByText('Café');
    const name = within(cart).getByLabelText(/Nome do cliente/);
    const note = within(cart).getByLabelText('Observação do pedido (opcional)');
    const total = within(cart).getByText(/^Total/);
    expect(within(cart).queryByLabelText('Nome do cliente (opcional)')).not.toBeInTheDocument();
    expect(item.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(name.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    expect(createFloorOrder).not.toHaveBeenCalled();
    expect(screen.getByText('Informe o nome do cliente')).toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade de Café')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Café' }));
    expect(screen.getByLabelText('Quantidade de Café')).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(screen.getByRole('heading', { name: 'Limpar pedido?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Limpar pedido?' })).not.toBeInTheDocument();
    });

    fireEvent.change(name, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(createFloorOrder).not.toHaveBeenCalled();
    expect(screen.getByText('Informe o nome do cliente')).toBeInTheDocument();

    fireEvent.change(name, { target: { value: 'Ana' } });
    expect(screen.queryByText('Informe o nome do cliente')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Enviar pedido/ }));
    expect(createFloorOrder).not.toHaveBeenCalled();
    payWith('PIX');
    await waitFor(() => {
      expect(createFloorOrder).toHaveBeenCalledWith(999, expect.objectContaining({
        customerName: 'Ana',
        observation: null,
      }), expect.any(String));
    });
  });

  it('trava o lançamento do usuário de caixa com o caixa fechado', async () => {
    renderPos({ launchBlocked: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('O caixa está fechado');
    await openCategory('Bebidas');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Café' }));
    expect(screen.getByRole('button', { name: /^Enviar pedido/ })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(createFloorOrder).not.toHaveBeenCalled();
  });
});
