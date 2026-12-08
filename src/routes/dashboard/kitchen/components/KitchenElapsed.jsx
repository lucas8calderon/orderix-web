import React from 'react';
import { AccessTime as TimeIcon, ErrorOutlineRounded as LateIcon } from '@mui/icons-material';
import { useKitchenNow } from '../hooks/useKitchenNow';
import { describeKitchenTime, KITCHEN_TONE_LABELS } from '../utils/kitchenTime';

/** Único trecho do card que re-renderiza com o relógio compartilhado. */
function asDecorridos(text) {
  return text.startsWith('Há ') ? `${text.slice(3)} decorridos` : text;
}

export function KitchenElapsed({ order, neutral = false, decorridos = false }) {
  const now = useKitchenNow();
  const described = describeKitchenTime(order, now);
  const tone = neutral ? 'neutral' : described.tone;
  const text = decorridos ? asDecorridos(described.text) : described.text;
  const toneLabel = KITCHEN_TONE_LABELS[tone];
  const Icon = tone === 'late' ? LateIcon : TimeIcon;
  return (
    <span className={`kds-elapsed kds-elapsed--${tone}`} title={toneLabel || undefined}>
      <Icon className="kds-elapsed__icon" aria-hidden />
      <span>{text}</span>
      {toneLabel ? <span className="kds-sr-only">{` · ${toneLabel}`}</span> : null}
    </span>
  );
}
