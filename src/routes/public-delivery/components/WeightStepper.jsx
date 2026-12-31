import { IconButton } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import './WeightStepper.css';

/** Peso com − e +. Cada degrau é uma variação do produto, com o preço dela. */
export default function WeightStepper({ steps, value, onChange, formatCurrency }) {
  const { options, stepLabel, stepPrice } = steps;
  const index = Math.max(0, options.findIndex((option) => String(option.id) === String(value)));
  const current = options[index];
  const go = (next) => onChange(String(options[next].id));
  return (
    <div className="delivery-weight" role="group" aria-label="Peso">
      <div className="delivery-weight-info">
        <strong>Peso</strong>
        <span>{stepPrice == null ? `Ajuste de ${stepLabel} em ${stepLabel}` : `+ ${formatCurrency(stepPrice)} a cada ${stepLabel}`}</span>
      </div>
      <div className="delivery-weight-control">
        <IconButton aria-label="Diminuir peso" disabled={index === 0} onClick={() => go(index - 1)}>
          <RemoveIcon />
        </IconButton>
        <div className="delivery-weight-value" aria-live="polite">
          <strong>{current.name}</strong>
          <span>{formatCurrency(current.price)}</span>
        </div>
        <IconButton aria-label="Aumentar peso" disabled={index === options.length - 1} onClick={() => go(index + 1)}>
          <AddIcon />
        </IconButton>
      </div>
    </div>
  );
}
