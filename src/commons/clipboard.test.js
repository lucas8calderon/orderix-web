import { copyText } from './clipboard';

const originalClipboard = navigator.clipboard;
const originalExec = document.execCommand;

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, configurable: true });
  document.execCommand = originalExec;
});

function setClipboard(writeText) {
  Object.defineProperty(navigator, 'clipboard', {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

test('usa a Clipboard API quando ela funciona', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  setClipboard(writeText);
  document.execCommand = jest.fn();

  await expect(copyText('https://www.weper.com.br/delivery/loja')).resolves.toBe(true);
  expect(writeText).toHaveBeenCalledWith('https://www.weper.com.br/delivery/loja');
  expect(document.execCommand).not.toHaveBeenCalled();
});

test('copia pelo campo temporário quando o navegador nega a permissão', async () => {
  setClipboard(jest.fn().mockRejectedValue(new Error('Write permission denied')));
  document.execCommand = jest.fn().mockReturnValue(true);

  await expect(copyText('link')).resolves.toBe(true);
  expect(document.execCommand).toHaveBeenCalledWith('copy');
  expect(document.querySelector('textarea')).toBeNull();
});

test('copia pelo campo temporário quando não há Clipboard API', async () => {
  setClipboard(undefined);
  document.execCommand = jest.fn().mockReturnValue(true);

  await expect(copyText('link')).resolves.toBe(true);
});

test('devolve false quando nenhum caminho copia', async () => {
  setClipboard(jest.fn().mockRejectedValue(new Error('denied')));
  document.execCommand = jest.fn().mockReturnValue(false);
  await expect(copyText('link')).resolves.toBe(false);

  document.execCommand = undefined;
  await expect(copyText('link')).resolves.toBe(false);
});

test('não copia texto vazio', async () => {
  const writeText = jest.fn();
  setClipboard(writeText);
  await expect(copyText('')).resolves.toBe(false);
  expect(writeText).not.toHaveBeenCalled();
});
