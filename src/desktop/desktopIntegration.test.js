import { getDesktop, isDesktop, desktopSilentPrint, setDesktopPrintPrefs } from './desktopBridge';
import { openThermalPrint, thermalEnabled, desktopSectorFor, TEST_ACCOUNT } from '../printing/thermalPrint';
import { isValidSettingsSection, resolveSettingsSection } from '../routes/dashboard/settings/settingsSections';
import { isDesktopReleaseAvailable } from '../config/desktopRelease';
import { saveSession, clearSession } from '../services/session';

function installBridge(overrides = {}) {
  const enqueue = jest.fn(async () => ({ accepted: true, job: { id: 'job-1' } }));
  window.weperDesktop = { apiVersion: 1, isDesktop: true, print: { enqueue }, ...overrides };
  return enqueue;
}

afterEach(() => {
  delete window.weperDesktop;
  setDesktopPrintPrefs({ silent: true });
  clearSession();
});

test('no navegador nada da Desktop existe', () => {
  expect(getDesktop()).toBeNull();
  expect(isDesktop()).toBe(false);
  expect(desktopSilentPrint()).toBe(false);
  expect(isValidSettingsSection('desktop')).toBe(false);
  expect(resolveSettingsSection({ splat: 'desktop' })).toBe('geral');
});

test('ponte falsa sem a marca isDesktop é ignorada', () => {
  window.weperDesktop = { apiVersion: 1, print: {} };
  expect(isDesktop()).toBe(false);
});

test('na Desktop a seção existe e a térmica vale para qualquer loja', () => {
  installBridge();
  saveSession('t', { storeId: 77, role: 'ADMIN' });
  expect(isValidSettingsSection('desktop')).toBe(true);
  expect(thermalEnabled(undefined, '')).toBe(true);
});

test('na Desktop a comanda vai para a fila nativa, sem iframe', async () => {
  const enqueue = installBridge();
  saveSession('t', { storeId: 77, role: 'ADMIN' });
  const before = document.querySelectorAll('iframe').length;
  const result = openThermalPrint(TEST_ACCOUNT, { test: true, paper: '58' });
  expect(result.state).toBe('desktop_queued');
  await result.job;
  expect(document.querySelectorAll('iframe').length).toBe(before);
  expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ kind: 'test', storeId: 77, sector: 'caixa', paper: '58' }));
  expect(enqueue.mock.calls[0][0].html).toMatch(/COMANDA/);
});

test('impressão silenciosa desligada volta ao diálogo do Windows (iframe)', () => {
  const enqueue = installBridge();
  saveSession('t', { storeId: 77, role: 'ADMIN' });
  setDesktopPrintPrefs({ silent: false });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    openThermalPrint(TEST_ACCOUNT, { test: true });
  } catch { /* o jsdom não imprime; o que importa é não usar a fila nativa */ }
  console.error.mockRestore();
  expect(enqueue).not.toHaveBeenCalled();
});

test('setor da impressão manual', () => {
  const delivery = { orders: [{ id: 1, deliveryFulfillment: 'DELIVERY', products: [{}] }] };
  expect(desktopSectorFor({ orders: [{ id: 1 }] })).toBe('caixa');
  expect(desktopSectorFor(delivery, { copy: 'kitchen' })).toBe('cozinha');
  expect(desktopSectorFor(delivery, { copy: 'courier' })).toBe('delivery');
});

test('botão de download só com versão e .exe em https', () => {
  expect(isDesktopReleaseAvailable({ version: '', downloadUrl: '' })).toBe(false);
  expect(isDesktopReleaseAvailable({ version: '0.1.0', downloadUrl: 'http://x/Weper.exe' })).toBe(false);
  expect(isDesktopReleaseAvailable({ version: '0.1.0', downloadUrl: 'https://x/Weper.zip' })).toBe(false);
  expect(isDesktopReleaseAvailable({ version: 'latest', downloadUrl: 'https://x/Weper.exe' })).toBe(false);
  expect(isDesktopReleaseAvailable({ version: '0.1.0', downloadUrl: 'https://downloads.weper.com.br/Weper-Desktop-Setup-x64.exe' })).toBe(true);
  // Link fixo da última versão: a versão no texto é opcional.
  expect(isDesktopReleaseAvailable({ version: '', downloadUrl: 'https://updates.weper.com.br/windows/stable/Weper-Desktop-Setup-x64.exe' })).toBe(true);
  expect(isDesktopReleaseAvailable()).toBe(true);
});
