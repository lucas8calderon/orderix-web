import { createAppTheme } from './createAppTheme';

describe('createAppTheme', () => {
  it.each(['light', 'dark'])('mantém a área clicável do Switch fora do limite global de input (%s)', (mode) => {
    // index.css aplica max-width: 100% a todo input; sem isso, o Switch desligado não recebe o clique.
    expect(createAppTheme(mode).components.MuiSwitch.styleOverrides.input).toEqual({ maxWidth: 'none' });
  });
});
