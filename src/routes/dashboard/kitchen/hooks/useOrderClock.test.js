import { render, act } from '@testing-library/react';
import { orderClockListenerCount, useOrderClock } from './useOrderClock';

describe('useOrderClock', () => {
  function Probe() {
    useOrderClock();
    return null;
  }

  it('usa um intervalo só e não redesenha enquanto o minuto visível não muda', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T21:00:30Z'));
    const spy = jest.spyOn(window, 'setInterval');
    let renders = 0;
    function CountingProbe() {
      useOrderClock();
      renders += 1;
      return null;
    }
    try {
      const { unmount } = render(<><CountingProbe /><Probe /><Probe /></>);
      const first = renders;
      expect(orderClockListenerCount()).toBe(3);
      expect(spy).toHaveBeenCalledTimes(1);
      act(() => { jest.advanceTimersByTime(1000); });
      expect(renders).toBe(first);
      act(() => { jest.advanceTimersByTime(30000); });
      expect(renders).toBeGreaterThan(first);
      unmount();
      expect(orderClockListenerCount()).toBe(0);
    } finally {
      spy.mockRestore();
      jest.useRealTimers();
    }
  });
});
