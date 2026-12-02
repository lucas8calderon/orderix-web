import { dataUrlBytes } from './compressImage';

describe('tamanho real da foto comprimida', () => {
  it('conta os bytes da data URL sem o cabeçalho', () => {
    expect(dataUrlBytes('data:image/webp;base64,QUJD')).toBe(3);
    expect(dataUrlBytes('data:image/jpeg;base64,QUI=')).toBe(2);
    expect(dataUrlBytes('data:image/jpeg;base64,QQ==')).toBe(1);
  });

  it('valores inválidos contam zero', () => {
    expect(dataUrlBytes('')).toBe(0);
    expect(dataUrlBytes(null)).toBe(0);
    expect(dataUrlBytes('sem-virgula')).toBe(0);
  });
});
