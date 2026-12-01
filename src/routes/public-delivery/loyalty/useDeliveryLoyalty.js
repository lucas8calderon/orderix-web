import { useCallback, useEffect, useState } from 'react';
import { getDeliveryLoyaltyProgram, getDeliveryLoyaltyProgress } from '../../../services/loyaltyService';

/**
 * Programa (público) e progresso (consumidor logado) do Weper Fideliza para uma loja.
 * Falhas são silenciosas: a fidelidade nunca atrapalha o cardápio ou o checkout.
 */
export function useDeliveryLoyalty(slug, sessionToken) {
  const [program, setProgram] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    setLoading(true);
    const safe = (call) => Promise.resolve().then(call).then((r) => r?.data ?? null).catch(() => null);
    const requests = [safe(() => getDeliveryLoyaltyProgram(slug))];
    requests.push(sessionToken ? safe(() => getDeliveryLoyaltyProgress(slug)) : Promise.resolve(null));
    Promise.all(requests).then(([programData, progressData]) => {
      if (cancelled) return;
      setProgram(progressData?.program || programData);
      setProgress(progressData);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [slug, sessionToken, version]);

  return { program, progress, loading, reload };
}

const rewardKey = (slug) => `weper.loyalty.reward.${slug}`;

export function readSelectedReward(slug) {
  try {
    const raw = window.sessionStorage.getItem(rewardKey(slug));
    return raw ? Number(raw) : null;
  } catch (error) {
    return null;
  }
}

export function writeSelectedReward(slug, rewardId) {
  try {
    if (rewardId) window.sessionStorage.setItem(rewardKey(slug), String(rewardId));
    else window.sessionStorage.removeItem(rewardKey(slug));
  } catch (error) {
    // sessionStorage indisponível: o brinde só não sobrevive à recarga.
  }
}

export function usableRewards(progress) {
  return (progress?.rewards || []).filter((reward) => reward.status === 'AVAILABLE' && reward.usable);
}
