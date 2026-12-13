import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DesktopUpdateNotice } from './DesktopUpdateNotice';
import { AboutDesktopSection } from './AboutDesktopSection';
import { IDLE_MS } from './RequiredUpdateDialog';
import { setOperation, useOperationGuard } from '../operationGuard';
import { startOperationReporter } from '../operationReporter';
import { isValidSettingsSection, settingsGroups } from '../../routes/dashboard/settings/settingsSections';
import { saveSession, clearSession } from '../../services/session';
import { writeCounterDraft, clearCounterDraft } from '../../routes/dashboard/atendimento/pos/counterDraft';

const base = { state: 'idle', version: '1.0.0', available: null, notes: null, installedNotes: null, updatedFrom: null, progress: null, lastCheckAt: null, postponed: false, error: null };

function bridge(initial) {
  let status = { ...base, ...initial };
  const listeners = new Set();
  const api = {
    push(patch) { status = { ...status, ...patch }; act(() => listeners.forEach((listener) => listener(status))); },
    listeners,
    updates: {
      status: jest.fn(async () => status),
      check: jest.fn(async () => status),
      download: jest.fn(async () => status),
      postpone: jest.fn(async () => { api.push({ postponed: true }); return status; }),
      install: jest.fn(async () => ({ started: true, pending: [] })),
    },
    operations: { report: jest.fn(async () => true) },
  };
  window.weperDesktop = {
    apiVersion: 1,
    isDesktop: true,
    app: { info: async () => ({ version: '1.0.0', deviceLabel: 'CAIXA-01', environmentLabel: 'Produção', apiBaseUrl: 'https://api.test' }) },
    logs: { export: jest.fn(async () => ({ saved: true })) },
    updates: api.updates,
    operations: api.operations,
    on: (name, listener) => {
      if (name !== 'update-status') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return api;
}

let now;
beforeEach(() => {
  localStorage.clear();
  // App já aberto há 10 min: a caixa obrigatória só entra por inatividade.
  now = jest.spyOn(performance, 'now').mockReturnValue(600000);
});

afterEach(() => {
  now.mockRestore();
  delete window.weperDesktop;
  clearSession();
});

test('aviso percorre disponível, download e pronta, e libera o ouvinte ao sair', async () => {
  const api = bridge({ state: 'available', available: '1.0.1' });
  const { unmount } = render(<DesktopUpdateNotice />);
  expect(await screen.findByText('Uma nova versão está disponível')).toBeInTheDocument();
  expect(screen.getByText('Versão disponível: 1.0.1')).toBeInTheDocument();
  api.push({ state: 'downloading', progress: { percent: 42, transferred: 62914560, total: 149946368, bytesPerSecond: 2097152 } });
  expect(screen.getByText('Baixando atualização')).toBeInTheDocument();
  expect(screen.getByText('42% · 60,0 MB de 143,0 MB · 2,0 MB/s')).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42');
  api.push({ state: 'ready', progress: null });
  expect(screen.getByText('Sua Weper está pronta para atualizar!')).toBeInTheDocument();
  expect(api.listeners.size).toBe(1);
  unmount();
  expect(api.listeners.size).toBe(0);
});

test('operação pendente: explica e não reinicia', async () => {
  const api = bridge({ state: 'ready', available: '1.0.2' });
  api.updates.install.mockResolvedValue({ started: false, pending: ['cart', 'printing'] });
  render(<DesktopUpdateNotice />);
  fireEvent.click(await screen.findByRole('button', { name: 'Atualizar e reiniciar' }));
  expect(await screen.findByText('Há um carrinho com itens que ainda não foram enviados.')).toBeInTheDocument();
  expect(screen.getByText('Há comandas na fila de impressão.')).toBeInTheDocument();
});

test('reiniciar depois esconde o aviso', async () => {
  const api = bridge({ state: 'ready', available: '1.0.3' });
  render(<DesktopUpdateNotice />);
  fireEvent.click(await screen.findByRole('button', { name: 'Reiniciar depois' }));
  await waitFor(() => expect(screen.queryByText('Sua Weper está pronta para atualizar!')).not.toBeInTheDocument());
  expect(api.updates.install).not.toHaveBeenCalled();
});

test.each(['idle', 'checking', 'up-to-date', 'error', 'disabled'])('estado %s não mostra aviso sobre a operação', async (state) => {
  const api = bridge({ state, error: state === 'error' ? 'Falhou' : null });
  const { container } = render(<DesktopUpdateNotice />);
  await waitFor(() => expect(api.updates.status).toHaveBeenCalled());
  await waitFor(() => expect(api.listeners.size).toBe(1));
  expect(container).toBeEmptyDOMElement();
});

test('Sobre a Weper: versão, verificação manual e já atualizada', async () => {
  const api = bridge({ installedNotes: 'Primeira novidade' });
  render(<AboutDesktopSection />);
  expect(await screen.findByText('Versão 1.0.0')).toBeInTheDocument();
  expect(screen.getByText('Novidades da versão 1.0.0')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Verificar atualizações' }));
  expect(api.updates.check).toHaveBeenCalledWith();
  api.push({ state: 'up-to-date', lastCheckAt: '2026-12-12T15:00:00Z' });
  expect(await screen.findByText('Você está utilizando a versão mais recente da Weper.')).toBeInTheDocument();
  api.push({ state: 'error', error: 'Sem conexão para buscar atualizações.' });
  expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled();
});

test('atualização desligada explica e não oferece botão', async () => {
  bridge({ state: 'disabled', error: 'As atualizações automáticas ainda não estão ativas nesta versão.' });
  render(<AboutDesktopSection />);
  expect(await screen.findByText(/ainda não estão ativas/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /verificar/i })).not.toBeInTheDocument();
});

test('no navegador não existe aviso, tela nem aba', () => {
  const { container } = render(<><DesktopUpdateNotice /><AboutDesktopSection /></>);
  expect(container).toBeEmptyDOMElement();
  expect(isValidSettingsSection('sobre')).toBe(false);
  expect(settingsGroups().some((group) => group.id === 'sobre')).toBe(false);
  expect(startOperationReporter(null)).toEqual(expect.any(Function));
});

test('na Desktop a aba Sobre a Weper existe', () => {
  bridge();
  expect(isValidSettingsSection('sobre')).toBe(true);
  expect(settingsGroups().map((group) => group.label)).toContain('Sobre a Weper');
});

function Guarded({ open }) {
  useOperationGuard('payment', open);
  return null;
}

test('a janela informa pagamento, rascunho do balcão e formulário digitado, e limpa ao terminar', async () => {
  jest.useFakeTimers();
  saveSession('t', { storeId: 7, role: 'ADMIN' });
  writeCounterDraft({ customerName: 'Ana', observation: '', lines: [] });
  const api = bridge();
  const stop = startOperationReporter(window.weperDesktop);
  const last = () => api.operations.report.mock.calls.at(-1)[0];
  expect(last()).toEqual(['cart']);
  const { rerender, unmount } = render(<><Guarded open /><div role="dialog"><input aria-label="Nome" /></div></>);
  expect(last()).toEqual(['cart', 'payment']);
  fireEvent.input(screen.getByLabelText('Nome'), { target: { value: 'x' } });
  expect(last()).toEqual(['cart', 'form', 'payment']);
  clearCounterDraft();
  rerender(<Guarded open={false} />);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(last()).toEqual([]);
  unmount();
  setOperation('x', 'cash');
  expect(last()).toEqual(['cash']);
  setOperation('x', null);
  stop();
  jest.useRealTimers();
});

const NOTES = 'Novidades\n- Tela nova\nCorreções\n- <b>Alarme</b> corrigido';

test('ao abrir o app: caixa obrigatória com as novidades, sem fechar por Esc', async () => {
  now.mockReturnValue(5000);
  const api = bridge({ state: 'ready', available: '2.0.0', notes: NOTES });
  render(<DesktopUpdateNotice />);
  const dialog = await screen.findByRole('dialog');
  expect(screen.getByText('Novidades')).toBeInTheDocument();
  expect(screen.getByText('<b>Alarme</b> corrigido')).toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar e reiniciar' }));
  await waitFor(() => expect(localStorage.getItem('weper.desktop.updateAttempt')).toBe('2.0.0'));
  expect(api.updates.install).toHaveBeenCalledTimes(1);
});

test('operação em outra janela: a caixa deixa voltar para concluir', async () => {
  now.mockReturnValue(5000);
  const api = bridge({ state: 'ready', available: '2.0.1', notes: NOTES });
  api.updates.install.mockResolvedValue({ started: false, pending: ['payment'] });
  render(<DesktopUpdateNotice />);
  fireEvent.click(await screen.findByRole('button', { name: 'Atualizar e reiniciar' }));
  expect(await screen.findByText('Há um pagamento aberto.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Voltar e concluir' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(localStorage.getItem('weper.desktop.updateAttempt')).toBeNull();
});

test('instalação que já falhou não prende a loja', async () => {
  now.mockReturnValue(5000);
  localStorage.setItem('weper.desktop.updateAttempt', '2.0.2');
  bridge({ state: 'ready', available: '2.0.2', notes: NOTES });
  render(<DesktopUpdateNotice />);
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar usando' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('com o app em uso só aparece após 2 min parado e sem venda aberta', async () => {
  jest.useFakeTimers('modern');
  jest.spyOn(performance, 'now').mockReturnValue(600000);
  bridge({ state: 'ready', available: '2.0.3', notes: NOTES });
  render(<DesktopUpdateNotice />);
  await screen.findByText('Sua Weper está pronta para atualizar!');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => setOperation('venda', 'cart'));
  act(() => { jest.advanceTimersByTime(IDLE_MS * 2); });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => setOperation('venda', null));
  fireEvent.pointerDown(document.body);
  act(() => { jest.advanceTimersByTime(IDLE_MS - 10000); });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(20000); });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  jest.useRealTimers();
});
