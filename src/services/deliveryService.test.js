import {
  brandingValueForSave,
  buildDeliveryUrl,
  CLEARED_BRANDING_IMAGE,
  deliveryEstimateForSave,
  formatDeliveryEstimateLabel,
  toDeliverySettingsPayload,
  toDeliverySettingsUi,
} from './deliveryService';
import { CLEARED_STORE_PHONE } from '../utils/phoneInput';
import { neighborhoodWhatsAppUrl } from '../routes/public-delivery/utils/neighborhoodWhatsApp';

describe('deliveryService helpers', () => {
  it('monta URL /delivery/:slug', () => {
    expect(buildDeliveryUrl('padaria', 'https://app.weper.com.br')).toBe(
      'https://app.weper.com.br/delivery/padaria'
    );
    expect(buildDeliveryUrl('', 'https://app.weper.com.br')).toBe('');
  });

  it('converte settings da API para UI e payload', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      slug: 'padaria',
      deliveryFee: 5,
      feeMode: 'PER_NEIGHBORHOOD',
      estimatedMinutes: 40,
      minOrder: 20,
      publicPath: '/delivery/padaria',
      address: 'Rua A, 10',
      logoUrl: 'https://cdn.example.com/logo.png',
      coverUrl: 'https://cdn.example.com/cover.jpg',
    });
    expect(ui.deliveryEnabled).toBe(true);
    expect(ui.deliveryFee).toBe(5);
    expect(ui.storeAddress).toBe('Rua A, 10');
    expect(ui.deliveryLogoUrl).toBe('https://cdn.example.com/logo.png');
    expect(ui.deliveryCoverUrl).toBe('https://cdn.example.com/cover.jpg');
    expect(ui.offersDelivery).toBe(true);
    expect(ui.offersPickup).toBe(true);
    expect(ui.acceptPayOnDelivery).toBe(true);
    expect(ui.acceptPrepaidDelivery).toBe(true);
    expect(ui.acceptPayOnPickup).toBe(true);
    expect(ui.acceptPrepaidPickup).toBe(true);
    expect(ui.acceptPaymentOnDelivery).toBe(true);
    expect(ui.deliveryEstimatedMinutesMin).toBe(40);
    expect(ui.deliveryEstimatedMinutesMax).toBe(40);
    expect(toDeliverySettingsPayload({
      ...ui,
      deliveryEstimatedMinutes: '',
      deliveryEstimatedMinutesMin: '',
      deliveryEstimatedMinutesMax: '',
    })).toEqual({
      enabled: true,
      offersDelivery: true,
      offersPickup: true,
      acceptPayOnDelivery: true,
      acceptPrepaidDelivery: true,
      acceptPayOnPickup: true,
      acceptPrepaidPickup: true,
      acceptPaymentOnDelivery: true,
      deliveryFee: 5,
      feeMode: 'PER_NEIGHBORHOOD',
      allNeighborhoodsFee: 0,
      freeFromEnabled: false, freeFromAmount: 0, minOrder: 20,
      estimatedMinutes: null,
      estimatedMinutesMin: null,
      estimatedMinutesMax: null,
      slaMonitoringEnabled: true,
      slaBorderEnabled: true,
      slaSoundEnabled: false,
      slaPrioritizeEnabled: false,
      slaOverdueAnimationEnabled: false,
      address: 'Rua A, 10',
      logoUrl: 'https://cdn.example.com/logo.png',
      coverUrl: 'https://cdn.example.com/cover.jpg',
      pricingMethod: 'NEIGHBORHOOD',
      roundingMode: 'PROPORTIONAL',
      maxDistanceKm: null,
      pricePerKm: null,
      clearMinimumDeliveryFee: true,
      originPostalCode: '',
      originStreet: '',
      originNumber: '',
      originComplement: '',
      originNeighborhood: '',
      originCity: '',
      originState: '',
    });
  });

  it('omite logo e capa vazios para não apagar o que já está salvo', () => {
    expect(
      toDeliverySettingsPayload({
        deliveryEnabled: false,
        deliveryFee: 0,
        deliveryMinOrder: 0,
        deliveryEstimatedMinutes: '',
        storeAddress: '',
        deliveryLogoUrl: '',
        deliveryCoverUrl: '  ',
      })
    ).toEqual({
      enabled: false,
      offersDelivery: true,
      offersPickup: true,
      acceptPayOnDelivery: true,
      acceptPrepaidDelivery: true,
      acceptPayOnPickup: true,
      acceptPrepaidPickup: true,
      acceptPaymentOnDelivery: true,
      deliveryFee: 0,
      feeMode: 'PER_NEIGHBORHOOD',
      allNeighborhoodsFee: 0,
      minOrder: 0,
      estimatedMinutes: null,
      estimatedMinutesMin: null,
      estimatedMinutesMax: null,
      slaMonitoringEnabled: true,
      slaBorderEnabled: true,
      slaSoundEnabled: false,
      slaPrioritizeEnabled: false,
      slaOverdueAnimationEnabled: false,
      address: null,
      logoUrl: null,
      coverUrl: null,
    });
  });

  it('envia string vazia só quando a imagem foi removida', () => {
    expect(
      toDeliverySettingsPayload({
        deliveryEnabled: true,
        deliveryLogoUrl: CLEARED_BRANDING_IMAGE,
        deliveryCoverUrl: CLEARED_BRANDING_IMAGE,
      })
    ).toEqual(expect.objectContaining({
      logoUrl: '',
      coverUrl: '',
    }));
  });

  it('não reenvia logo nem banner que não mudaram', () => {
    const logo = 'data:image/png;base64,' + 'a'.repeat(80);
    const cover = 'https://cdn.example.com/cover.jpg';
    expect(brandingValueForSave(logo, logo)).toBe('');
    expect(brandingValueForSave(cover, cover)).toBe('');
    expect(brandingValueForSave(`  ${cover}  `, cover)).toBe('');
    const payload = toDeliverySettingsPayload({
      deliveryEnabled: true,
      deliveryLogoUrl: brandingValueForSave(logo, logo),
      deliveryCoverUrl: brandingValueForSave(cover, cover),
    });
    expect(payload.logoUrl).toBeNull();
    expect(payload.coverUrl).toBeNull();
  });

  it('reenvia só a imagem nova e ainda apaga quando o usuário remove', () => {
    const saved = 'https://cdn.example.com/logo.png';
    const next = 'data:image/png;base64,novo';
    expect(brandingValueForSave(next, saved)).toBe(next);
    expect(brandingValueForSave(CLEARED_BRANDING_IMAGE, saved)).toBe(CLEARED_BRANDING_IMAGE);
    expect(toDeliverySettingsPayload({
      deliveryLogoUrl: brandingValueForSave(CLEARED_BRANDING_IMAGE, saved),
    }).logoUrl).toBe('');
  });

  it('inclui data URL curta de logo e capa no payload PUT', () => {
    const logo = 'data:image/png;base64,abc';
    const cover = 'data:image/jpeg;base64,xyz';
    expect(
      toDeliverySettingsPayload({
        deliveryEnabled: true,
        deliveryFee: 3.5,
        deliveryMinOrder: 10,
        deliveryEstimatedMinutes: 30,
        storeAddress: 'Rua B, 2',
        deliveryLogoUrl: logo,
        deliveryCoverUrl: cover,
      })
    ).toEqual({
      enabled: true,
      offersDelivery: true,
      offersPickup: true,
      acceptPayOnDelivery: true,
      acceptPrepaidDelivery: true,
      acceptPayOnPickup: true,
      acceptPrepaidPickup: true,
      acceptPaymentOnDelivery: true,
      deliveryFee: 3.5,
      feeMode: 'PER_NEIGHBORHOOD',
      allNeighborhoodsFee: 0,
      minOrder: 10,
      estimatedMinutes: 30,
      estimatedMinutesMin: 30,
      estimatedMinutesMax: 30,
      slaMonitoringEnabled: true,
      slaBorderEnabled: true,
      slaSoundEnabled: false,
      slaPrioritizeEnabled: false,
      slaOverdueAnimationEnabled: false,
      address: 'Rua B, 2',
      logoUrl: logo,
      coverUrl: cover,
    });
  });

  it('preserva modos de fulfillment da loja', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      offersDelivery: false,
      offersPickup: true,
    });
    expect(ui.offersDelivery).toBe(false);
    expect(ui.offersPickup).toBe(true);
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({
      offersDelivery: false,
      offersPickup: true,
    }));
  });

  it('preserva exigência de pagamento antecipado', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      acceptPaymentOnDelivery: false,
    });
    expect(ui.acceptPayOnDelivery).toBe(false);
    expect(ui.acceptPayOnPickup).toBe(false);
    expect(ui.acceptPrepaidDelivery).toBe(true);
    expect(ui.acceptPrepaidPickup).toBe(true);
    expect(ui.acceptPaymentOnDelivery).toBe(false);
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({
      acceptPayOnDelivery: false,
      acceptPayOnPickup: false,
      acceptPrepaidDelivery: true,
      acceptPrepaidPickup: true,
      acceptPaymentOnDelivery: false,
    }));
  });

  it('separa pagamento na hora e antecipado por canal', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      acceptPayOnDelivery: false,
      acceptPrepaidDelivery: true,
      acceptPayOnPickup: true,
      acceptPrepaidPickup: false,
    });
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({
      acceptPayOnDelivery: false,
      acceptPrepaidDelivery: true,
      acceptPayOnPickup: true,
      acceptPrepaidPickup: false,
      acceptPaymentOnDelivery: true,
    }));
  });

  it('não manda phone vazio no PUT, para a máscara ou o reload não apagarem o número', () => {
    expect(toDeliverySettingsPayload({ storePhone: '', deliveryEnabled: true }).phone).toBeUndefined();
    expect(toDeliverySettingsPayload({ deliveryEnabled: true }).phone).toBeUndefined();
    expect(toDeliverySettingsPayload({ storePhone: CLEARED_STORE_PHONE }).phone).toBe('');
  });

  it('salva o número, o GET seguinte devolve os dígitos e a UI mostra a máscara de novo', () => {
    const payload = toDeliverySettingsPayload({ storePhone: '(11) 98888-7777', deliveryEnabled: true });
    expect(payload.phone).toBe('11988887777');
    expect(toDeliverySettingsUi({ enabled: true, phone: payload.phone }).storePhone).toBe('(11) 98888-7777');
    const edited = toDeliverySettingsPayload({ storePhone: '5511977776666' });
    expect(edited.phone).toBe('11977776666');
    expect(toDeliverySettingsUi({ phone: edited.phone }).storePhone).toBe('(11) 97777-6666');
  });

  it('grava o WhatsApp da loja em dígitos e o bairro abre esse número', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      phone: '5511988887777',
    });
    expect(ui.storePhone).toBe('(11) 98888-7777');
    const payload = toDeliverySettingsPayload({ ...ui, storePhone: '(11) 98888-7777' });
    expect(payload.phone).toBe('11988887777');
    const url = neighborhoodWhatsAppUrl(payload.phone, 'Padaria Sol', 'Centro');
    expect(url.startsWith('https://wa.me/5511988887777?text=')).toBe(true);
    expect(toDeliverySettingsPayload({ storePhone: '123' }).phone).toBe('123');
    expect(neighborhoodWhatsAppUrl('123', 'Padaria Sol', 'Centro')).toBeNull();
  });

  it('leva a taxa única de todos os bairros da API para o payload', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      feeMode: 'ALL_NEIGHBORHOODS',
      allNeighborhoodsFee: 10,
      deliveryFee: 4,
    });
    expect(ui.deliveryFeeMode).toBe('ALL_NEIGHBORHOODS');
    expect(ui.deliveryAllNeighborhoodsFee).toBe(10);
    expect(ui.deliveryFee).toBe(4);
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({
      feeMode: 'ALL_NEIGHBORHOODS',
      allNeighborhoodsFee: 10,
      deliveryFee: 4,
    }));
  });

  it('grava o intervalo de previsão e monta o texto do cliente', () => {
    const ui = toDeliverySettingsUi({
      enabled: true,
      estimatedMinutes: 30,
      estimatedMinutesMin: 30,
      estimatedMinutesMax: 65,
    });
    expect(ui.deliveryEstimatedMinutesMin).toBe(30);
    expect(ui.deliveryEstimatedMinutesMax).toBe(65);
    expect(formatDeliveryEstimateLabel(ui)).toBe('previsão: 30-65min');
    expect(formatDeliveryEstimateLabel({ estimatedMinutes: 30 })).toBe('previsão: 30min');
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({
      estimatedMinutes: 30,
      estimatedMinutesMin: 30,
      estimatedMinutesMax: 65,
    }));
    expect(deliveryEstimateForSave({
      deliveryEstimatedMinutesMin: 65,
      deliveryEstimatedMinutesMax: 30,
    }).error).toBe('O tempo mínimo não pode ser maior que o tempo máximo');
    expect(deliveryEstimateForSave({
      deliveryEstimatedMinutesMin: 0,
      deliveryEstimatedMinutesMax: 30,
    }).error).toBe('Tempo estimado deve ser um número inteiro entre 1 e 240 minutos');
    expect(() => toDeliverySettingsPayload({
      deliveryEstimatedMinutesMin: 10,
      deliveryEstimatedMinutesMax: '',
    })).toThrow('Informe o tempo mínimo e o tempo máximo');
  });
});

describe('frete grátis a partir de um valor', () => {
  it('vai e volta da API, exige valor e não apaga quando a tela não tem o campo', () => {
    const ui = toDeliverySettingsUi({ freeFromEnabled: true, freeFromAmount: 80 });
    expect(toDeliverySettingsPayload(ui)).toEqual(expect.objectContaining({ freeFromEnabled: true, freeFromAmount: 80 }));
    expect(() => toDeliverySettingsPayload({ ...ui, deliveryFreeFromAmount: 0 })).toThrow(/maior que zero/i);
    expect(toDeliverySettingsPayload({ deliveryEnabled: true })).not.toHaveProperty('freeFromEnabled');
  });
});
