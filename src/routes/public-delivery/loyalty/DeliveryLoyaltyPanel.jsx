import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoyaltyCard from '../../../commons/loyalty/LoyaltyCard';
import { consumeNewStamp } from '../../../commons/loyalty/loyaltyCopy';
import { getDeliveryLoyaltyAccount } from '../../../services/loyaltyService';
import { useDeliveryLoyalty, writeSelectedReward } from './useDeliveryLoyalty';
import LoyaltyRewardsSection from './LoyaltyRewardsSection';
import LoyaltyHowItWorksDialog from './LoyaltyHowItWorksDialog';
import './LoyaltyDelivery.css';

// A experiência de brinde (animações, sons, CSS próprio) só é baixada quando o cliente pode usá-la.
const loadExperience = () => import('./LoyaltyRewardExperience');
const LoyaltyRewardExperience = lazy(loadExperience);

/**
 * Bloco de fidelidade de Meus pedidos: o cartão da loja atual primeiro, os cartões de outras
 * lojas (nunca somados) e Meus brindes.
 */
export default function DeliveryLoyaltyPanel({ slug, sessionToken, autoOpenClaim = false }) {
  const navigate = useNavigate();
  const { program, progress, loading, reload } = useDeliveryLoyalty(slug, sessionToken);
  const [account, setAccount] = useState(null);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [freshStamp, setFreshStamp] = useState(false);
  const [accountVersion, setAccountVersion] = useState(0);

  useEffect(() => {
    if (!sessionToken) { setAccount(null); return undefined; }
    let cancelled = false;
    getDeliveryLoyaltyAccount()
      .then((response) => !cancelled && setAccount(response.data))
      .catch(() => !cancelled && setAccount(null));
    return () => { cancelled = true; };
  }, [sessionToken, accountVersion]);

  useEffect(() => {
    if (progress?.program?.storeId && progress?.lastEarnedTransactionId) {
      setFreshStamp(consumeNewStamp(progress.program.storeId, progress.lastEarnedTransactionId));
    }
  }, [progress?.program?.storeId, progress?.lastEarnedTransactionId]);

  useEffect(() => {
    if (autoOpenClaim && progress?.canClaim) setExperienceOpen(true);
  }, [autoOpenClaim, progress?.canClaim]);

  // Cliente com brinde liberado: pré-carrega a experiência num momento ocioso (sem imagens nem áudio).
  const [experienceMounted, setExperienceMounted] = useState(false);
  useEffect(() => { if (experienceOpen) setExperienceMounted(true); }, [experienceOpen]);
  useEffect(() => {
    if (!progress?.canClaim) return undefined;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const handle = idle(() => { loadExperience().catch(() => {}); });
    return () => cancel(handle);
  }, [progress?.canClaim]);

  const otherPrograms = useMemo(
    () => (account?.programs || []).filter((entry) => entry.program?.storeSlug !== slug && (entry.availableStamps > 0 || entry.program?.enabled)),
    [account, slug],
  );

  if (!sessionToken) return null;
  if (loading && !program) return <div className="loyalty-skeleton" aria-label="Carregando cartão de fidelidade" />;

  const showCurrent = program?.enabled || (progress?.availableStamps || 0) > 0;
  const rewards = account?.rewards || progress?.rewards || [];

  const applyReward = (reward) => {
    const target = reward.storeSlug || slug;
    writeSelectedReward(target, reward.id);
    navigate(`/delivery/${encodeURIComponent(target)}`, { state: { openCart: true } });
  };

  return (
    <div className="loyalty-orders" id="fidelidade">
      {showCurrent ? (
        <LoyaltyCard
          storeName={program?.storeName}
          program={program}
          stamps={progress?.availableStamps || 0}
          freshStamp={freshStamp}
          onClaim={() => setExperienceOpen(true)}
          onHowItWorks={() => setHowOpen(true)}
        />
      ) : null}
      {progress?.pendingStampOrders > 0 ? (
        <p className="loyalty-note" role="status">
          Você conquistará mais {progress.pendingStampOrders === 1 ? '1 selo' : `${progress.pendingStampOrders} selos`} quando {progress.pendingStampOrders === 1 ? 'o pedido em andamento for finalizado' : 'os pedidos em andamento forem finalizados'}.
        </p>
      ) : null}

      {otherPrograms.length ? (
        <div className="loyalty-other-cards" aria-label="Cartões em outras lojas">
          {otherPrograms.map((entry) => (
            <LoyaltyCard
              key={entry.program.storeId}
              storeName={entry.program.storeName}
              program={entry.program}
              stamps={entry.availableStamps}
              compactHeader
              onClaim={() => navigate(`/delivery/${encodeURIComponent(entry.program.storeSlug)}/conta/pedidos`, { state: { openClaim: true } })}
            />
          ))}
        </div>
      ) : null}

      <LoyaltyRewardsSection rewards={rewards} currentSlug={slug} onUse={applyReward} />

      <LoyaltyHowItWorksDialog open={howOpen} onClose={() => setHowOpen(false)} program={program} storeName={program?.storeName} />
      {experienceMounted ? (
        <Suspense fallback={null}>
          <LoyaltyRewardExperience
            open={experienceOpen}
            slug={slug}
            storeName={program?.storeName}
            program={program}
            onClose={() => { setExperienceOpen(false); reload(); setAccountVersion((v) => v + 1); }}
            onClaimed={() => { /* o brinde já está salvo; recarregamos ao fechar */ }}
            onOrderAgain={(reward) => {
              setExperienceOpen(false);
              writeSelectedReward(slug, reward.id);
              navigate(`/delivery/${encodeURIComponent(slug)}`, { state: { openCart: true } });
            }}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
