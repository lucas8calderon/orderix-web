import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DesktopDownloadPage from './DesktopDownloadPage';

it('a página pública não entrega o instalador: leva ao login', () => {
  const { container } = render(
    <MemoryRouter><DesktopDownloadPage /></MemoryRouter>
  );
  expect(screen.getAllByRole('link', { name: /Entrar para baixar/i })[0]).toHaveAttribute('href', '/login');
  expect(container.querySelector('a[href$=".exe"]')).toBeNull();
});
