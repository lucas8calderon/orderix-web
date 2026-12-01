import { CupSoda, Gift, Hamburger, IceCreamBowl, IceCreamCone, Pizza, Star, Store } from 'lucide-react';

/* Ícones de traço no mesmo estilo do lucide, para itens que a biblioteca não tem. */
function FriesIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M7 10 5.5 21h13L17 10" />
      <path d="M6.6 10h10.8" />
      <path d="M8 10 7.2 3.5" />
      <path d="M10.6 10V2.5" />
      <path d="M13.4 10V3" />
      <path d="M16 10l.8-6" />
      <path d="M9 15.5a3 3 0 0 0 6 0" />
    </svg>
  );
}

function HotDogIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.5 14.5a3.5 3.5 0 0 1 0-5L9.5 4.5a3.5 3.5 0 0 1 5 5l-5 5" transform="rotate(0)" />
      <path d="M19.5 9.5a3.5 3.5 0 0 1 0 5l-5 5a3.5 3.5 0 0 1-5-5l5-5" />
      <path d="M7 17 17 7" />
      <path d="M9.5 12.5c.8-.4 1.2-1.2 2-1.6s1.6-.4 2.4-.8" />
    </svg>
  );
}

export const STAMP_ICON_OPTIONS = [
  { value: 'BURGER', label: 'Hambúrguer', Icon: Hamburger },
  { value: 'PIZZA', label: 'Pizza', Icon: Pizza },
  { value: 'ACAI', label: 'Açaí', Icon: IceCreamBowl },
  { value: 'HOTDOG', label: 'Hot dog', Icon: HotDogIcon },
  { value: 'SODA', label: 'Refrigerante', Icon: CupSoda },
  { value: 'FRIES', label: 'Batata frita', Icon: FriesIcon },
  { value: 'ICECREAM', label: 'Sorvete', Icon: IceCreamCone },
  { value: 'STAR', label: 'Estrela', Icon: Star },
  { value: 'GIFT', label: 'Presente', Icon: Gift },
  { value: 'LOGO', label: 'Logomarca', Icon: Store },
  { value: 'CUSTOM', label: 'Imagem própria', Icon: Gift },
];

export function stampIconFor(value) {
  return (STAMP_ICON_OPTIONS.find((option) => option.value === value) || STAMP_ICON_OPTIONS[0]).Icon;
}
