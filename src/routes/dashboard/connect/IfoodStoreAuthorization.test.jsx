import { act, fireEvent, render, screen } from '@testing-library/react';
import { IfoodStoreAuthorization } from './IfoodStoreAuthorization';
import {
  completeIfoodAuthorization,
  removeIfoodAuthorization,
  startIfoodAuthorization,
} from '../../../services/ifoodConnect';

jest.mock('../../../services/ifoodConnect', () => {
  const actual = jest.requireActual('../../../services/ifoodConnect');
  return {
    ...actual,
    startIfoodAuthorization: jest.fn(),
    completeIfoodAuthorization: jest.fn(),
    removeIfoodAuthorization: jest.fn(),
  };
});

const base = { storeAuthorizationAvailable: true, authMode: 'APP' };

test('fica escondida enquanto o app distribuído não está ligado', () => {
  const { container } = render(<IfoodStoreAuthorization connection={{ storeAuthorizationAvailable: false }} />);
  expect(container).toBeEmptyDOMElement();
});

test('gera o código de vínculo e conclui com o código do Portal', async () => {
  startIfoodAuthorization.mockResolvedValue({
    userCode: 'ABCD-EFGH',
    verificationUrl: 'https://portal.ifood.com.br/apps/code',
    verificationUrlComplete: 'https://portal.ifood.com.br/apps/code?c=ABCD-EFGH',
    expiresAt: '2026-12-10T15:10:00',
  });
  const next = { ...base, authMode: 'STORE', authorizedAt: '2026-12-10T15:05:00', merchantName: 'Loja fictícia' };
  completeIfoodAuthorization.mockResolvedValue(next);
  const onChange = jest.fn();
  render(<IfoodStoreAuthorization connection={base} onChange={onChange} />);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Gerar código de vínculo' }));
  });
  expect(screen.getByText('ABCD-EFGH')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Abrir o Portal do Parceiro' }))
    .toHaveAttribute('href', 'https://portal.ifood.com.br/apps/code?c=ABCD-EFGH');

  fireEvent.change(screen.getByLabelText('Código de autorização'), { target: { value: ' codigo-123 ' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Concluir autorização' }));
  });
  expect(completeIfoodAuthorization).toHaveBeenCalledWith(' codigo-123 ');
  expect(onChange).toHaveBeenCalledWith(next);
});

test('loja autorizada vê a data e remove com confirmação', async () => {
  removeIfoodAuthorization.mockResolvedValue(base);
  const onChange = jest.fn();
  render(
    <IfoodStoreAuthorization
      connection={{ ...base, authMode: 'STORE', authorizedAt: '2026-12-10T15:05:00', merchantName: 'Loja fictícia' }}
      onChange={onChange}
    />,
  );
  expect(screen.getByText(/Weper autorizada no iFood/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remover autorização' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
  });
  expect(removeIfoodAuthorization).toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledWith(base);
});
