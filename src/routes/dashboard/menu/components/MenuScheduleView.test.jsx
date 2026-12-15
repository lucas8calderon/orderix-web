import { fireEvent, render, screen, within } from '@testing-library/react';
import { MenuScheduleView } from './MenuScheduleView';

const lunch = {
  id: 1,
  name: 'Almoço executivo',
  active: true,
  availability: {
    mode: 'SCHEDULED',
    schedule: {
      followStoreHours: false,
      days: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, enabled: true, intervals: [{ open: '11:00', close: '15:00' }] })),
    },
  },
  availabilityNow: { status: 'OUT_OF_SCHEDULE', scheduled: true, message: 'Disponível amanhã a partir das 11h' },
};
const drinks = { id: 2, name: 'Bebidas', active: true };
const feijoada = {
  id: 10,
  name: 'Feijoada',
  categoryId: 2,
  categoryName: 'Bebidas',
  isAvailable: true,
  availability: {
    mode: 'SCHEDULED',
    schedule: { followStoreHours: false, days: [{ weekday: 5, enabled: true, intervals: [{ open: '11:30', close: '15:00' }, { open: '18:00', close: '22:00' }] }] },
  },
};
const prato = { id: 11, name: 'Prato do dia', categoryId: 1, isAvailable: true };
const suco = { id: 12, name: 'Suco', categoryId: 2, isAvailable: true };

describe('Programação do cardápio', () => {
  it('mostra só os itens programados, dia a dia', () => {
    const onEditProduct = jest.fn();
    render(
      <MenuScheduleView
        categories={[lunch, drinks]}
        products={[feijoada, prato, suco]}
        onEditProduct={onEditProduct}
        today={5}
      />
    );

    expect(screen.getByText('Programação do cardápio')).toBeInTheDocument();
    expect(screen.queryByText('Suco')).not.toBeInTheDocument();
    expect(screen.queryByText('Bebidas', { selector: 'button' })).not.toBeInTheDocument();

    const lunchRow = screen.getByText('Almoço executivo').closest('tr');
    expect(within(lunchRow).getByText('Categoria · 1 produto herda')).toBeInTheDocument();
    expect(within(lunchRow).getAllByText('11h–15h')).toHaveLength(5);
    expect(within(lunchRow).getByText('Fora do horário')).toBeInTheDocument();
    expect(within(lunchRow).getByText('Programado')).toBeInTheDocument();

    const feijoadaRow = screen.getByText('Feijoada').closest('tr');
    expect(within(feijoadaRow).getByText(/11h30–15h\s+18h–22h/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Feijoada'));
    expect(onEditProduct).toHaveBeenCalledWith(feijoada);
  });

  it('explica quando nada está programado', () => {
    render(<MenuScheduleView categories={[drinks]} products={[suco]} />);
    expect(screen.getByText('Nenhum item programado')).toBeInTheDocument();
  });
});
