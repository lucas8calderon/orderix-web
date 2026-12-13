import { chargeWithFeeConfirmation, serviceFeeAdjustment } from './deliveryPaymentService';

const changed = {
  response: {
    status: 409,
    data: { code: 'SERVICE_FEE_CHANGED', message: 'Mudou', storeAmount: 50, feeAmount: 0.75, total: 50.75 },
  },
};
const fallback = {
  response: {
    status: 409,
    data: { code: 'SERVICE_FEE_FALLBACK_REQUIRED', message: 'Sem taxa', storeAmount: 50, totalWithoutFee: 50 },
  },
};

describe('taxa de serviço na cobrança', () => {
  it('traduz os dois avisos do backend', () => {
    expect(serviceFeeAdjustment(changed)).toEqual({
      message: 'Mudou', storeAmount: 50, feeAmount: 0.75, total: 50.75, options: { displayedServiceFee: 0.75 },
    });
    expect(serviceFeeAdjustment(fallback)).toEqual({
      message: 'Sem taxa', storeAmount: 50, feeAmount: 0, total: 50, options: { acceptServiceFeeFallback: true },
    });
    expect(serviceFeeAdjustment({ response: { status: 409, data: {} } })).toBeNull();
    expect(serviceFeeAdjustment(new Error('rede'))).toBeNull();
  });

  it('cobra de novo com o valor confirmado pelo cliente', async () => {
    const charge = jest.fn().mockRejectedValueOnce(changed).mockRejectedValueOnce(fallback).mockResolvedValueOnce('ok');
    const confirm = jest.fn().mockResolvedValue(true);

    const result = await chargeWithFeeConfirmation(charge, { displayedServiceFee: 0.5 }, confirm);

    expect(result).toEqual({ response: 'ok', options: { acceptServiceFeeFallback: true }, total: 50 });
    expect(charge.mock.calls.map(([options]) => options)).toEqual([
      { displayedServiceFee: 0.5 },
      { displayedServiceFee: 0.75 },
      { acceptServiceFeeFallback: true },
    ]);
  });

  it('não cobra quando o cliente recusa o novo total', async () => {
    const charge = jest.fn().mockRejectedValue(changed);
    await expect(chargeWithFeeConfirmation(charge, {}, () => Promise.resolve(false))).rejects.toBe(changed);
    expect(charge).toHaveBeenCalledTimes(1);
  });

  it('erro comum não abre confirmação', async () => {
    const failure = new Error('rede');
    const confirm = jest.fn();
    await expect(chargeWithFeeConfirmation(() => Promise.reject(failure), {}, confirm)).rejects.toBe(failure);
    expect(confirm).not.toHaveBeenCalled();
  });
});
