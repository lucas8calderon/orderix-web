import { useEffect, useState } from 'react';
import './DeliverySchedule.css';

/** Quantidade digitável das encomendas: 100 salgados não dá para somar de um em um. */
export default function QuantityInput({ value, max, onChange, label }) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText(String(value)); }, [value]);
  const commit = (raw) => {
    const number = Math.min(max, Number(raw));
    if (number >= 1) onChange(number);
  };
  return (
    <input
      className="delivery-qty-input"
      inputMode="numeric"
      aria-label={label}
      value={text}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        const raw = event.target.value.replace(/\D/g, '').slice(0, 4);
        setText(raw && Number(raw) > max ? String(max) : raw);
        commit(raw);
      }}
      onBlur={() => setText(String(value))}
    />
  );
}
