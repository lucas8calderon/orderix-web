import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MasterPlatformServiceFee from './MasterPlatformServiceFee';
import {
  getPlatformServiceFeeSettings,
  updatePlatformServiceFeeGlobal,
  updateStorePlatformServiceFee,
} from '../service/platformServiceFeeAdminService';

jest.mock('./MasterServiceFeeRevenue', () => () => null);

jest.mock('../service/platformServiceFeeAdminService', () => ({
  getPlatformServiceFeeSettings: jest.fn(),
  updatePlatformServiceFeeGlobal: jest.fn(),
  updateStorePlatformServiceFee: jest.fn(),
}));

const baseSettings = {
  envEnabled: true,
  globallyEnabled: false,
  defaultFeeAmount: 0.5,
  enabledStores: 0,
  readyStores: 1,
  eligibleProviders: ['MERCADOPAGO'],
  updatedAt: '2026-12-12T20:28:00',
  updatedByName: 'Weper',
  stores: [{
    storeId: 7,
    name: 'Mega Dogão da VJ',
    slug: 'mega-dogao',
    enabled: false,
    configured: false,
    feeAmount: 0.5,
    customFee: false,
    gateway: 'MERCADOPAGO',
    splitStatus: 'READY',
    splitProven: false,
    updatedAt: '2026-12-12T22:20:00',
    updatedByName: 'Weper',
  }],
};

describe('MasterPlatformServiceFee', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getPlatformServiceFeeSettings.mockResolvedValue({ ...baseSettings, stores: [{ ...baseSettings.stores[0] }] });
    updatePlatformServiceFeeGlobal.mockResolvedValue({ globallyEnabled: true, defaultFeeAmount: 0.5, envEnabled: true });
    updateStorePlatformServiceFee.mockResolvedValue({ storeId: 7, enabled: true, feeAmount: null });
  });

  it('abre o diálogo ao clicar na chave geral e mantém o switch na posição pedida', async () => {
    render(<MasterPlatformServiceFee />);
    const globalSwitch = await screen.findByLabelText('Chave geral da cobrança');
    expect(globalSwitch).not.toBeChecked();

    fireEvent.click(globalSwitch);

    expect(await screen.findByText('Ligar a cobrança?')).toBeInTheDocument();
    expect(globalSwitch).toBeChecked();
    expect(updatePlatformServiceFeeGlobal).not.toHaveBeenCalled();
  });

  it('grava a chave geral só depois de confirmar no diálogo', async () => {
    getPlatformServiceFeeSettings
      .mockResolvedValueOnce({ ...baseSettings, stores: [{ ...baseSettings.stores[0] }] })
      .mockResolvedValueOnce({
        ...baseSettings,
        globallyEnabled: true,
        stores: [{ ...baseSettings.stores[0] }],
      });

    render(<MasterPlatformServiceFee />);
    fireEvent.click(await screen.findByLabelText('Chave geral da cobrança'));
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar' }));

    await waitFor(() => {
      expect(updatePlatformServiceFeeGlobal).toHaveBeenCalledWith({
        globallyEnabled: true,
        defaultFeeAmount: 0.5,
      });
      expect(updateStorePlatformServiceFee).toHaveBeenCalledWith(7, {
        enabled: true,
        feeAmount: null,
      });
    });
    expect(await screen.findByText(/Cobrança ligada nos estabelecimentos com Mercado Pago conectado/)).toBeInTheDocument();
  });

  it('ativa a loja e a chave geral no mesmo clique, sem outro diálogo', async () => {
    getPlatformServiceFeeSettings
      .mockResolvedValueOnce({ ...baseSettings, stores: [{ ...baseSettings.stores[0] }] })
      .mockResolvedValueOnce({
        ...baseSettings,
        enabledStores: 1,
        stores: [{ ...baseSettings.stores[0], enabled: true }],
      });

    render(<MasterPlatformServiceFee />);
    const storeSwitch = await screen.findByLabelText('Cobrar taxa em Mega Dogão da VJ');
    fireEvent.click(storeSwitch);

    await waitFor(() => {
      expect(updateStorePlatformServiceFee).toHaveBeenCalledWith(7, {
        enabled: true,
        feeAmount: null,
      });
      expect(updatePlatformServiceFeeGlobal).toHaveBeenCalledWith({
        globallyEnabled: true,
        defaultFeeAmount: 0.5,
      });
    });
    expect(screen.queryByText('Ligar a cobrança?')).not.toBeInTheDocument();
    expect(await screen.findByText(/Mega Dogão da VJ: cobrança ativada/)).toBeInTheDocument();
  });
});
