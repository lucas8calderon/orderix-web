import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { CHANNELS } from './connectContent';

/** Símbolo do iFood: simple-icons (CC0). 99Food e Keeta seguem a mesma marca de Sistema > Integrações. */
function IfoodSymbol() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M8.428 1.67c-4.65 0-7.184 4.149-7.184 6.998 0 2.294 2.2 3.299 4.25 3.299l-.006-.006c4.244 0 7.184-3.854 7.184-6.998 0-2.29-2.175-3.293-4.244-3.293zm11.328 0c-4.65 0-7.184 4.149-7.184 6.998 0 2.294 2.2 3.299 4.25 3.299l-.006-.006C21.061 11.96 24 8.107 24 4.963c0-2.29-2.18-3.293-4.244-3.293zM14.172 14.52l2.435 1.834c-2.17 2.07-6.124 3.525-9.353 3.17A8.913 8.913 0 01.23 14.541H0a9.598 9.598 0 008.828 7.758c3.814.24 7.323-.905 9.947-3.13l-.004.007 1.08 2.988 1.555-7.623-7.234-.02Z" />
    </svg>
  );
}

const SYMBOLS = {
  whatsapp: <WhatsAppIcon aria-hidden="true" />,
  ifood: <IfoodSymbol />,
  food99: <span>99</span>,
  keeta: <span>Keeta</span>,
};

export function BrandMark({ id }) {
  return <span className={`cx-mark cx-mark--${id}`} aria-hidden="true">{SYMBOLS[id]}</span>;
}

export function BrandRow({ only, label = 'Canais do Weper Connect' }) {
  const items = only ? CHANNELS.filter((item) => only.includes(item.id)) : CHANNELS;
  return (
    <ul className="cx-brands" aria-label={label}>
      {items.map((item) => (
        <li key={item.id}><BrandMark id={item.id} />{item.name}</li>
      ))}
    </ul>
  );
}
