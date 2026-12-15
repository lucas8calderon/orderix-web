import { fireEvent, render, screen } from '@testing-library/react';
import { AvailabilitySection } from './AvailabilitySection';
import { availabilityFormFromApi } from '../utils/availability';

describe('AvailabilitySection', () => {
  it('mostra as três opções da categoria e abre a semana na programada', () => {
    const onChange = jest.fn();
    const value = availabilityFormFromApi(undefined, 'category');
    const { rerender } = render(<AvailabilitySection kind="category" value={value} onChange={onChange} />);

    expect(screen.getByText('Disponibilidade da categoria')).toBeInTheDocument();
    expect(screen.getByText('Sempre disponível')).toBeInTheDocument();
    expect(screen.getByText('Indisponível')).toBeInTheDocument();
    expect(screen.queryByText('Quarta-feira')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Disponibilidade programada/));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ mode: 'SCHEDULED' }));

    rerender(
      <AvailabilitySection kind="category" value={{ ...value, mode: 'SCHEDULED' }} onChange={onChange} />
    );
    expect(screen.getByText('Quarta-feira')).toBeInTheDocument();
    expect(screen.getByText('Disponível durante todo o horário de funcionamento da loja')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Quarta-feira' }));
    const next = onChange.mock.calls.at(-1)[0];
    expect(next.days.find((day) => day.weekday === 3)).toEqual({
      weekday: 3, enabled: true, intervals: [{ open: '11:00', close: '15:00' }],
    });
  });

  it('produto herda da categoria por padrão', () => {
    render(
      <AvailabilitySection kind="product" value={availabilityFormFromApi(undefined, 'product')} onChange={jest.fn()} />
    );
    expect(screen.getByLabelText(/Herdar disponibilidade da categoria/)).toBeChecked();
    expect(screen.getByText('Indisponível manualmente')).toBeInTheDocument();
  });
});
