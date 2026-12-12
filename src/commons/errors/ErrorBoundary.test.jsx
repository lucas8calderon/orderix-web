import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';
import { isChunkLoadError, reloadOnceForNewVersion } from './chunkReload';

let failure = null;
function Tela() {
  if (failure) throw failure;
  return <p>Tela aberta</p>;
}

beforeEach(() => {
  failure = null;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => console.error.mockRestore());

test('o erro de uma tela não derruba o resto, e trocar de tela recupera', () => {
  failure = new Error('quebrou');
  const { rerender } = render(<><nav>Menu</nav><ErrorBoundary resetKey="estoque"><Tela /></ErrorBoundary></>);
  expect(screen.getByText('Menu')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Esta tela parou de funcionar');
  failure = null;
  rerender(<><nav>Menu</nav><ErrorBoundary resetKey="cozinha"><Tela /></ErrorBoundary></>);
  expect(screen.getByText('Tela aberta')).toBeInTheDocument();
});

test('"Tentar de novo" abre a tela outra vez', () => {
  failure = new Error('quebrou');
  render(<ErrorBoundary><Tela /></ErrorBoundary>);
  failure = null;
  fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
  expect(screen.getByText('Tela aberta')).toBeInTheDocument();
});

test('versão antiga aberta: recarrega; se já recarregou, avisa em vez de repetir', () => {
  failure = Object.assign(new Error('Loading chunk 12 failed.'), { name: 'ChunkLoadError' });
  const { unmount } = render(<ErrorBoundary onChunkError={() => true}><Tela /></ErrorBoundary>);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  unmount();
  render(<ErrorBoundary onChunkError={() => false}><Tela /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar esta tela');
});

test('a recarga automática acontece uma vez por minuto, no máximo', () => {
  const data = {};
  const storage = () => ({ getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } });
  const reload = jest.fn();
  expect(reloadOnceForNewVersion({ storage, now: 100000, reload })).toBe(true);
  expect(reloadOnceForNewVersion({ storage, now: 130000, reload })).toBe(false);
  expect(reloadOnceForNewVersion({ storage, now: 170000, reload })).toBe(true);
  expect(reload).toHaveBeenCalledTimes(2);
  expect(reloadOnceForNewVersion({ storage: () => { throw new Error('bloqueado'); }, reload })).toBe(false);
  expect(isChunkLoadError(new Error('Loading CSS chunk 3 failed.'))).toBe(true);
  expect(isChunkLoadError(new Error('outro erro'))).toBe(false);
});
