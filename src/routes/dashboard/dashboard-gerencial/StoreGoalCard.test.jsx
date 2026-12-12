import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StoreGoalCard } from './StoreGoalCard';

const goal = (current, target = 5000) => ({ current, target });
const openDialog = (name) => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByLabelText('Quanto quer faturar');
};

it('shows how much was done and how much is left', () => {
  render(<StoreGoalCard goal={goal(2500)} />);
  expect(screen.getByText('50%')).toBeInTheDocument();
  expect(screen.getByText(/R\$\s*2\.500,00 de R\$\s*5\.000,00/)).toBeInTheDocument();
  expect(screen.getByText(/Faltam R\$\s*2\.500,00 para bater a meta\./)).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
});

it('starts the month at zero with the same goal', () => {
  render(<StoreGoalCard goal={goal(0)} />);
  expect(screen.getByText('0%')).toBeInTheDocument();
  expect(screen.getByText(/Faltam R\$\s*5\.000,00/)).toBeInTheDocument();
});

it('does not round up to 100% before the goal is reached', () => {
  render(<StoreGoalCard goal={goal(4990)} />);
  expect(screen.getByText('99%')).toBeInTheDocument();
});

it('celebrates the goal and stops the bar at 100', () => {
  render(<StoreGoalCard goal={goal(6250)} />);
  expect(screen.getByText('125%')).toBeInTheDocument();
  expect(screen.getByText(/Meta batida! Você passou em R\$\s*1\.250,00/)).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
});

it('stays hidden when the goal could not be loaded', () => {
  const { container } = render(<StoreGoalCard goal={null} />);
  expect(container).toBeEmptyDOMElement();
});

it('invites the store to set the first goal', async () => {
  const onSave = jest.fn().mockResolvedValue();
  render(<StoreGoalCard goal={goal(2500, null)} onSave={onSave} />);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  const field = openDialog('Definir meta');
  fireEvent.change(field, { target: { value: '0' } });
  expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  fireEvent.change(field, { target: { value: '500000' } });
  expect(field).toHaveValue('5.000,00');
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(5000));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('edits from the saved value and keeps the dialog open when saving fails', async () => {
  const onSave = jest.fn().mockRejectedValue({ response: { data: { message: 'Falha ao gravar.' } } });
  render(<StoreGoalCard goal={goal(2500)} onSave={onSave} />);
  const field = openDialog('Editar meta');
  expect(field).toHaveValue('5.000,00');
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  expect(await screen.findByText('Falha ao gravar.')).toBeInTheDocument();
  expect(onSave).toHaveBeenCalledWith(null);
});
