import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentUser } from '../../../services/session';
import { playNewOrderBeep, unlockOrderAlertSound } from './orderAlertSound';
import { fetchStoreSyncSince, fetchStoreSyncStatus, NEW_ORDER_POLL_MS } from './storeSyncClient';
import { publishConnectOrdersReload, publishOrderUpdates, syncEventsNeedReload } from './storeOrderSync';
import { createNewOrderTracker } from './newOrderTracker';
import { startAdaptivePoll } from '../../../services/storeSyncSocket';

export function useNewOrderAlert() {
  const [count, setCount] = useState(0);
  const [toastOpen, setToastOpen] = useState(false);
  const trackerRef = useRef(null);
  const etagRef = useRef(null);
  const storeId = getCurrentUser()?.storeId ?? null;

  useEffect(() => {
    const unlock = () => unlockOrderAlertSound();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (storeId == null) return undefined;

    let stopped = false;
    const tracker = createNewOrderTracker();
    trackerRef.current = tracker;
    etagRef.current = null;
    setCount(0);
    setToastOpen(false);

    const publish = (result) => {
      if (stopped || !result) return;
      setCount(result.count);
      if (result.playSound) {
        playNewOrderBeep();
        setToastOpen(true);
      }
    };

    const prime = async () => {
      const status = await fetchStoreSyncStatus();
      if (stopped) return;
      publish(tracker.prime(status?.cursor ?? 0));
    };

    const poll = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!tracker.snapshot().primed) {
        await prime();
        return;
      }
      const primed = tracker.snapshot().primed;
      const page = await fetchStoreSyncSince(tracker.snapshot().cursor, etagRef.current);
      if (stopped || !page || page.status === 304 || !page.data) return;
      etagRef.current = page.etag;
      publish(tracker.applyEvents(page.data));
      if (primed && syncEventsNeedReload(page.data.events)) {
        publishConnectOrdersReload();
      }
      if (primed) publishOrderUpdates(page.data.events);
    };

    let queue = Promise.resolve();
    const enqueue = (task) => {
      queue = queue.then(task).catch(() => {});
    };

    enqueue(prime);
    // Com o WebSocket conectado, o ping chama o poll na hora e o intervalo vira contingência (60 s).
    const stopPolling = startAdaptivePoll(() => enqueue(poll), { fastMs: NEW_ORDER_POLL_MS });
    const onVisible = () => {
      if (!document.hidden) enqueue(poll);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      stopPolling();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [storeId]);

  const acknowledge = useCallback(() => {
    const result = trackerRef.current?.acknowledge();
    setCount(0);
    setToastOpen(false);
    return {
      id: result?.acknowledgedId ?? null,
      externalOrder: result?.externalOrder === true,
    };
  }, []);

  const dismissToast = useCallback(() => setToastOpen(false), []);

  return { count, toastOpen, acknowledge, dismissToast };
}
