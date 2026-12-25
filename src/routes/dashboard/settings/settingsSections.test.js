import {
  DEFAULT_SETTINGS_SECTION,
  isValidSettingsSection,
  resolveSettingsSection,
  searchSettings,
  sectionGroup,
  settingsSectionPath,
  SETTINGS_SECTIONS,
} from './settingsSections';
import { PATHS } from '../../../services/accessControl';

describe('settingsSections', () => {
  it('expõe as abas obrigatórias na ordem esperada', () => {
    expect(SETTINGS_SECTIONS.map((s) => s.id)).toEqual([
      'geral',
      'operacao',
      'horarios',
      'encomendas',
      'taxas',
      'cozinha',
      'vendas',
      'pagamentos',
      'canais',
      'delivery',
      'automacao',
      'venda-adicional',
      'cardapio',
      'cardapio-digital',
      'equipe',
      'permissoes',
      'empresa',
      'integracoes',
      'aparencia',
    ]);
  });

  it('monta path canônico por seção', () => {
    expect(settingsSectionPath('delivery')).toBe(`${PATHS.APP_CONFIGURACOES}/delivery`);
    expect(settingsSectionPath('invalida')).toBe(`${PATHS.APP_CONFIGURACOES}/${DEFAULT_SETTINGS_SECTION}`);
  });

  it('resolve seção pelo splat e pelo query legado', () => {
    expect(resolveSettingsSection({ splat: 'horarios' })).toBe('horarios');
    expect(resolveSettingsSection({ splat: 'foo/bar' })).toBe(DEFAULT_SETTINGS_SECTION);
    expect(
      resolveSettingsSection({
        splat: '',
        searchParams: new URLSearchParams('section=pagamentos'),
      })
    ).toBe('pagamentos');
    expect(isValidSettingsSection('empresa')).toBe(true);
    expect(isValidSettingsSection('vendas')).toBe(true);
    expect(isValidSettingsSection('integracoes')).toBe(true);
    expect(isValidSettingsSection('aparencia')).toBe(true);
    expect(isValidSettingsSection('automacao')).toBe(true);
    expect(sectionGroup('automacao')).toBe('canais');
    expect(searchSettings('aceite automático').map((entry) => entry.section)).toContain('automacao');
    expect(isValidSettingsSection('inexistente')).toBe(false);
  });
});
