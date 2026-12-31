import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from './AppShell';

function renderMenu(items) {
  return render(
    <MemoryRouter>
      <AppShell groups={[{ label: 'Menu', items: items.map((item) => ({ key: item.title, to: '/', ...item })) }]} />
    </MemoryRouter>,
  );
}

const item = (name) => within(screen.getByRole('link', { name }));

describe('selo do menu lateral', () => {
  it('mostra o selo ao lado do cadeado quando o item pede', () => {
    renderMenu([{ title: 'WhatsApp', badge: 'Novo', badgeWhenLocked: true, locked: true }]);
    expect(item(/WhatsApp, módulo adicional/).getByText('Novo')).toHaveClass('weper-nav-badge');
  });

  it('esconde o selo dos demais itens bloqueados', () => {
    renderMenu([{ title: 'Integrações', badge: 'Novo', locked: true }]);
    expect(item(/Integrações, módulo adicional/).queryByText('Novo')).not.toBeInTheDocument();
  });

  it('mantém o selo no item liberado', () => {
    renderMenu([{ title: 'WhatsApp', badge: 'Novo', badgeWhenLocked: true }]);
    expect(item(/WhatsApp/).getByText('Novo')).toBeInTheDocument();
  });
});
