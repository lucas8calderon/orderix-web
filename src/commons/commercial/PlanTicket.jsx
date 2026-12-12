import { formatPrice } from '../../config/pricingTiers';

/**
 * Comanda do plano: nome, faixa, valor e condições em linhas.
 * É a mesma peça na página de planos e na contratação, para a jornada ser uma só.
 */
export default function PlanTicket({ plan, aside, action, lines = [], children, titleAs: Title = 'h3', className = '' }) {
  return (
    <div className={`wc-ticket ${className}`.trim()}>
      <div className="wc-ticket-head">
        <Title className="wc-ticket-name">Plano {plan.name}</Title>
        {aside}
      </div>
      <p className="wc-ticket-band">{plan.isTestPlan ? plan.label : `Faturamento mensal: ${plan.label.charAt(0).toLowerCase()}${plan.label.slice(1)}`}</p>
      <p className="wc-ticket-price" aria-live="polite" data-testid="plan-price">
        <strong>{formatPrice(plan.monthlyPrice)}</strong>
        <span>/mês</span>
      </p>
      {action ? <div className="wc-ticket-action">{action}</div> : null}
      {lines.length ? (
        <dl className="wc-ticket-lines">
          {lines.map(([term, detail]) => (
            <div className="wc-leader" key={term}><dt>{term}</dt><dd>{detail}</dd></div>
          ))}
        </dl>
      ) : null}
      {children ? <div className="wc-ticket-foot">{children}</div> : null}
    </div>
  );
}
