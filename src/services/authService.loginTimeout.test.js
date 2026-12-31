import { buildLoginPayload, resolveLoginTimeoutMs } from './authService';

test('o login de homologação espera a API gratuita acordar', () => {
  expect(resolveLoginTimeoutMs('https://weper-staging-api.onrender.com')).toBe(120000);
});

test('o login dos outros ambientes mantém o timeout de 15 segundos', () => {
  expect(resolveLoginTimeoutMs('https://api.weper.com.br')).toBe(15000);
  expect(resolveLoginTimeoutMs('https://weper-production-api.onrender.com')).toBe(15000);
  expect(resolveLoginTimeoutMs('http://localhost:8080')).toBe(15000);
});

test('com Lembrar de mim o login pede a sessão longa', () => {
  expect(buildLoginPayload('loja@x.com', 'senha', true)).toEqual({
    email: 'loja@x.com',
    password: 'senha',
    rememberMe: true,
  });
});

test('sem Lembrar de mim o corpo do login fica igual ao de antes', () => {
  expect(buildLoginPayload('loja@x.com', 'senha', false)).toEqual({ email: 'loja@x.com', password: 'senha' });
  expect(buildLoginPayload('loja@x.com', 'senha')).toEqual({ email: 'loja@x.com', password: 'senha' });
});
