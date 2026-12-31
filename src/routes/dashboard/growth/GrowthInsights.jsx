import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, IconButton } from '@mui/material';
import { X } from 'lucide-react';
import { PATHS } from '../../../services/accessControl';
import { getGrowthInsights, markInsight, trackGrowth } from '../../../services/growthService';
import { insightCopy } from './recapCopy';
import './GrowthCenter.css';

export function InsightCards({ rows, onDismiss }) {
  const navigate = useNavigate();
  const reported = useRef(new Set());
  useEffect(() => {
    rows.forEach((row) => {
      if (reported.current.has(row.id)) return;
      reported.current.add(row.id);
      if (!row.seen) markInsight(row.id, 'SEEN');
      const trigger = insightCopy(row)?.action?.trigger;
      if (trigger) trackGrowth('OFFER_SHOWN', { trigger });
    });
  }, [rows]);

  const open = (row, action) => {
    markInsight(row.id, 'ACTED');
    if (action.trigger) trackGrowth('OFFER_CLICKED', { trigger: action.trigger });
    navigate(action.path, { state: action.trigger ? { growthTrigger: action.trigger } : null });
  };

  return (
    <ul className="growth-insights">
      {rows.map((row) => {
        const copy = insightCopy(row);
        return copy ? (
          <li key={row.id}>
            <h3>{copy.title}</h3>
            <p>{copy.text}</p>
            {copy.action ? <Button size="small" onClick={() => open(row, copy.action)}>{copy.action.label}</Button> : null}
            <IconButton size="small" aria-label={`Dispensar: ${copy.title}`} onClick={() => { markInsight(row.id, 'DISMISSED'); onDismiss(row.id); }}><X size={16} /></IconButton>
          </li>
        ) : null;
      })}
    </ul>
  );
}

/** Sugestões no painel. Falha ou lista vazia deixa só o acesso ao Meu Crescimento. */
export function GrowthInsights() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let alive = true;
    Promise.resolve().then(getGrowthInsights).then((data) => { if (alive) setRows(data); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <section className="growth-panel" aria-labelledby="growth-insights-title">
      <div className="growth-panel__head">
        <h2 id="growth-insights-title">{rows.length ? 'Oportunidades para você' : 'Acompanhe sua evolução'}</h2>
        <Link to={PATHS.APP_CRESCIMENTO}>Ver Meu Crescimento</Link>
      </div>
      {rows.length ? <InsightCards rows={rows} onDismiss={(id) => setRows((current) => current.filter((row) => row.id !== id))} /> : null}
    </section>
  );
}
