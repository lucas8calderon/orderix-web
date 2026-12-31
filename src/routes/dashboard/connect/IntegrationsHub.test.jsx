import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import IntegrationsHub, { PLATFORMS as REAL_PLATFORMS, integrationState } from './IntegrationsHub';

function platform(id, name, connection) {
  return {
    id,
    group: 'marketplaces',
    name,
    kind: 'Marketplace de delivery',
    description: `Pedidos da ${name}.`,
    logo: { background: '#000', color: '#fff', text: name },
    load: () => (connection instanceof Error ? Promise.reject(connection) : Promise.resolve(connection)),
    Panel: () => <p>Painel {name}</p>,
  };
}

const PLATFORMS = [
  platform('ifood', 'iFood', { merchantId: 'm1', receivingEnabled: true, environment: 'SANDBOX' }),
  platform('food99', '99Food', { merchantId: 'm2', receivingEnabled: true, environment: 'MOCK' }),
  platform('keeta', 'Keeta', new Error('404')),
];

test('situação de cada plataforma: simulador nunca aparece como conectado', () => {
  expect(integrationState(null)).toMatchObject({ connected: false, label: 'Não conectado' });
  expect(integrationState({ merchantId: 'm', receivingEnabled: false, environment: 'SANDBOX' }).connected).toBe(false);
  expect(integrationState({ merchantId: 'm', receivingEnabled: true, environment: 'MOCK' })).toMatchObject({ connected: false, label: 'Simulador' });
  expect(integrationState({ merchantId: 'm', receivingEnabled: true, environment: 'SANDBOX' })).toMatchObject({ connected: true, label: 'Conectado · teste' });
  expect(integrationState({ merchantId: 'm', receivingEnabled: true, environment: 'PRODUCTION' })).toMatchObject({ connected: true, label: 'Conectado' });
  // A 99Food informa o ambiente em "mode".
  expect(integrationState({ merchantId: 'm', receivingEnabled: true, mode: 'SANDBOX' })).toMatchObject({ connected: true, label: 'Conectado · teste' });
});

test('mostra as plataformas, os contadores e abre o painel da integração', async () => {
  render(<IntegrationsHub platforms={PLATFORMS} />);

  const ifood = await screen.findByRole('article', { name: 'iFood' });
  expect(await within(ifood).findByText('Conectado · teste')).toBeInTheDocument();
  expect(within(ifood).getByText('Sincronização ativa')).toBeInTheDocument();
  // Plataforma cujo endpoint falhou (ainda não publicado) aparece como não conectada, sem derrubar a tela.
  expect(within(screen.getByRole('article', { name: 'Keeta' })).getByText('Não conectado')).toBeInTheDocument();
  expect(within(screen.getByRole('article', { name: '99Food' })).getByText('Simulador')).toBeInTheDocument();

  expect(screen.getByRole('group', { name: 'Disponíveis' })).toHaveTextContent('3');
  expect(screen.getByRole('group', { name: 'Conectadas' })).toHaveTextContent('1');
  expect(screen.getByRole('group', { name: 'Desconectadas' })).toHaveTextContent('2');

  fireEvent.click(within(ifood).getByRole('button', { name: 'Gerenciar integração' }));
  expect(await screen.findByText('Painel iFood')).toBeInTheDocument();
});

test('99Food e Keeta aparecem como "Em breve", sem botão, até serem ligadas no servidor', async () => {
  const off = { enabled: false, connectionStatus: 'NOT_CONFIGURED' };
  const { unmount } = render(
    <IntegrationsHub platforms={REAL_PLATFORMS.map((item) => ({ ...item, load: () => Promise.resolve(off) }))} />,
  );
  expect(await screen.findAllByText('Em breve')).toHaveLength(2);
  ['99Food', 'Keeta'].forEach((name) => {
    expect(within(screen.getByRole('article', { name })).queryByRole('button')).not.toBeInTheDocument();
  });
  expect(within(screen.getByRole('article', { name: 'iFood' })).getByRole('button', { name: 'Conectar plataforma' })).toBeEnabled();
  expect(screen.getByRole('group', { name: 'Disponíveis' })).toHaveTextContent('1');
  expect(screen.queryByText(/fase de testes/)).not.toBeInTheDocument();
  unmount();

  render(
    <IntegrationsHub platforms={REAL_PLATFORMS.map((item) => ({ ...item, load: () => Promise.resolve({ enabled: true, mode: 'MOCK' }) }))} />,
  );
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Conectar plataforma' })).toHaveLength(3));
  expect(screen.queryByText('Em breve')).not.toBeInTheDocument();
});

test('aba Conectadas mostra só quem está conectado', async () => {
  render(<IntegrationsHub platforms={PLATFORMS} />);
  await screen.findByText('Conectado · teste');

  fireEvent.click(screen.getByRole('tab', { name: 'Conectadas' }));

  expect(screen.getByRole('article', { name: 'iFood' })).toBeInTheDocument();
  expect(screen.queryByRole('article', { name: 'Keeta' })).not.toBeInTheDocument();
});
