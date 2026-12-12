import { formatPrice } from '../../config/pricingTiers';

/** Planos como um cardápio de preços. Os dados vêm do catálogo; nada é fixado aqui. */
export default function PlanPicker({
  plans, value, onChange, name, legend = 'Quanto o seu estabelecimento fatura por mês?', disabled = false, error = '',
}) {
  return (
    <fieldset className="wc-plans" disabled={disabled} aria-describedby={error ? `${name}-error` : undefined}>
      <legend>{legend}</legend>
      <div className="wc-plans-list">
        {plans.map((plan) => {
          const selected = plan.code === value;
          return (
            <label key={plan.code} className={`wc-plan${selected ? ' is-selected' : ''}`}>
              <input type="radio" name={name} value={plan.code} checked={selected} onChange={() => onChange(plan)} />
              <span className="wc-plan-body">
                <span className="wc-leader">
                  <span>{plan.label}</span>
                  <span>{formatPrice(plan.monthlyPrice)}<small>/mês</small></span>
                </span>
                <span className="wc-plan-meta">
                  Plano {plan.name}{plan.description ? ` · ${plan.description}` : ''}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {error ? <p className="wc-field-error" id={`${name}-error`} style={{ marginTop: 8 }}>{error}</p> : null}
    </fieldset>
  );
}
