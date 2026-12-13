import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ServiceFeeLine, { SERVICE_FEE_HELP } from './ServiceFeeLine';
import { useServiceFeeConfirm } from './useServiceFeeConfirm';

it('mostra o valor e explica a taxa no toque', () => {
  render(<ServiceFeeLine amount={0.5} />);
  expect(screen.getByText(/R\$\s*0,50/)).toBeInTheDocument();
  const button = screen.getByRole('button', { name: 'O que é a taxa de serviço?' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(SERVICE_FEE_HELP)).toBeInTheDocument();
});

function Harness({ onAnswer }) {
  const [confirm, dialog] = useServiceFeeConfirm();
  return (
    <>
      <button type="button" onClick={() => confirm({ message: 'O total mudou.', storeAmount: 50, feeAmount: 0.75, total: 50.75 }).then(onAnswer)}>
        abrir
      </button>
      {dialog}
    </>
  );
}

it('pede a confirmação do novo total e devolve a resposta', async () => {
  const onAnswer = jest.fn();
  render(<Harness onAnswer={onAnswer} />);
  fireEvent.click(screen.getByText('abrir'));
  expect(screen.getByText(/R\$\s*50,75/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(true));
});
