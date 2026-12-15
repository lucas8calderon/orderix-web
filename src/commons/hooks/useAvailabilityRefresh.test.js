import { renderHook } from '@testing-library/react';
import { useAvailabilityRefresh } from './useAvailabilityRefresh';

describe('useAvailabilityRefresh', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-18T14:59:00-03:00'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('recarrega uma vez logo depois da virada', () => {
    const refresh = jest.fn();
    renderHook(() => useAvailabilityRefresh('2026-12-18T18:00:00Z', refresh));
    jest.advanceTimersByTime(59 * 1000);
    expect(refresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(3 * 1000);
    expect(refresh).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(60 * 60 * 1000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('aceita a data em segundos', () => {
    const refresh = jest.fn();
    renderHook(() => useAvailabilityRefresh(Date.parse('2026-12-18T18:00:00Z') / 1000, refresh));
    jest.advanceTimersByTime(62 * 1000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('não faz nada sem programação', () => {
    const refresh = jest.fn();
    renderHook(() => useAvailabilityRefresh(null, refresh));
    jest.advanceTimersByTime(24 * 60 * 60 * 1000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('recarrega ao voltar para a aba depois da virada', () => {
    const refresh = jest.fn();
    renderHook(() => useAvailabilityRefresh('2026-12-25T14:00:00Z', refresh));
    jest.setSystemTime(new Date('2026-12-25T15:00:00Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
