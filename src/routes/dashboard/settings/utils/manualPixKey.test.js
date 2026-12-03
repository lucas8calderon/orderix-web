import { manualPixSaveError, maskPixKey, pixKeyError } from './manualPixKey';

function cpfWithDigits(base) {
  const digit = (value, length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(value[i]) * (length + 1 - i);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const first = digit(base, 9);
  const withFirst = `${base}${first}`;
  return `${withFirst}${digit(withFirst, 10)}`;
}

describe('chave Pix manual', () => {
  it('aceita CPF, e-mail, telefone e UUID e rejeita formato inválido', () => {
    const cpf = cpfWithDigits('529982247');
    expect(pixKeyError('CPF', cpf)).toBe('');
    expect(pixKeyError('CPF', '111.111.111-11')).toBe('CPF inválido.');
    expect(pixKeyError('EMAIL', 'financeiro@loja.com.br')).toBe('');
    expect(pixKeyError('EMAIL', 'sem-arroba')).toBe('E-mail inválido.');
    expect(pixKeyError('PHONE', '(11) 98888-7777')).toBe('');
    expect(pixKeyError('PHONE', '123')).toBe('Telefone inválido. Use DDD e número.');
    expect(pixKeyError('RANDOM', 'e89c1c4c-8648-4089-901d-fd9ec1f3d1e2')).toBe('');
    expect(pixKeyError('RANDOM', 'e89c1c4c86484089901dfd9ec1f3d1e2')).toBe('');
    expect(pixKeyError('RANDOM', 'nao-e-uuid')).toBe('A chave aleatória precisa ser um UUID.');
    expect(maskPixKey('RANDOM', 'E89C1C4C86484089901DFD9EC1F3D1E2'))
      .toBe('e89c1c4c-8648-4089-901d-fd9ec1f3d1e2');
    expect(maskPixKey('CPF', '52998224725')).toBe('529.982.247-25');
    expect(maskPixKey('PHONE', '11988887777')).toBe('(11) 98888-7777');
  });

  it('exige aceite quando a modalidade manual está selecionada', () => {
    expect(manualPixSaveError({
      deliveryCheckoutMode: 'MANUAL_PIX',
      manualPixKeyType: 'EMAIL',
      manualPixKey: 'financeiro@loja.com.br',
      manualPixBeneficiaryName: 'Loja',
      manualPixTermsAccepted: false,
    })).toMatch(/Estou ciente/);
    expect(manualPixSaveError({
      deliveryCheckoutMode: 'MANUAL_PIX',
      manualPixKeyType: 'EMAIL',
      manualPixKey: 'financeiro@loja.com.br',
      manualPixBeneficiaryName: 'Loja',
      manualPixTermsAccepted: true,
    })).toBe('');
    expect(manualPixSaveError({ deliveryCheckoutMode: 'ONLINE' })).toBe('');
  });
});
