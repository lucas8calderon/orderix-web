import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { formatPrice } from '../../config/pricingTiers';
import { calculateSavings, EXAMPLE, maskMoney, parseMoney, parsePercent, salesBand } from './savings';

const cleanPercent = (value) => value.replace(/[^\d.,]/g, '').slice(0, 5);

function Field({ id, label, hint, prefix, suffix, ...input }) {
  return (
    <div className="wc-field">
      <label htmlFor={id}>{label}</label>
      <div className="vd-input">
        {prefix ? <span aria-hidden="true">{prefix}</span> : null}
        <input id={id} className="wc-input" type="text" autoComplete="off" aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
        {suffix ? <span aria-hidden="true">{suffix}</span> : null}
      </div>
      {hint ? <p className="wc-field-hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}

/**
 * onUse(faixa): primeira interação e troca de faixa. onPlan(plano): plano sugerido pela conta.
 */
export default function SavingsCalculator({ connectPrice = 0, connect = false, onConnectChange, onPlan, onUse }) {
  const [sales, setSales] = useState(maskMoney(EXAMPLE.appSales));
  const [commission, setCommission] = useState(String(EXAMPLE.commission));
  const [migration, setMigration] = useState(EXAMPLE.migration);
  const [total, setTotal] = useState('');
  const [fee, setFee] = useState('');
  const [delivery, setDelivery] = useState('');
  const [touched, setTouched] = useState(false);
  const callbacks = useRef({});
  callbacks.current = { onPlan, onUse };

  const appSales = parseMoney(sales);
  const result = calculateSavings({
    appSales,
    commission: parsePercent(commission),
    migration,
    totalRevenue: parseMoney(total),
    connectPrice: connect ? connectPrice : 0,
    paymentFee: parsePercent(fee),
    deliveryCost: parseMoney(delivery),
  });
  const band = salesBand(appSales);
  const planCode = result.plan.code;

  // O exemplo inicial não escolhe plano nem conta como uso.
  useEffect(() => { if (touched) callbacks.current.onPlan?.(planCode); }, [touched, planCode]);
  useEffect(() => { if (touched) callbacks.current.onUse?.(band); }, [touched, band]);

  const edit = (set, format = (value) => value) => (event) => {
    setTouched(true);
    set(format(event.target.value));
  };

  const left = [!fee && 'a tarifa de pagamento', !delivery && 'o custo de entrega'].filter(Boolean).join(' nem ');

  return (
    <div className="vd-calc">
      <div className="vd-calc-fields">
        <Field id="calc-sales" label="Quanto você vende por mês nos aplicativos?" prefix="R$" inputMode="numeric" value={sales} onChange={edit(setSales, maskMoney)} />
        <Field id="calc-commission" label="Qual comissão você paga?" hint="Veja no seu contrato ou no extrato do aplicativo." suffix="%" inputMode="decimal" value={commission} onChange={edit(setCommission, cleanPercent)} />
        <div className="wc-field">
          <label htmlFor="calc-migration">Quanto dessas vendas poderia vir pelo seu delivery?</label>
          <div className="vd-range">
            <input id="calc-migration" type="range" min="0" max="100" step="5" value={migration} aria-valuetext={`${migration}%`} onChange={edit(setMigration, Number)} />
            <output htmlFor="calc-migration">{migration}%</output>
          </div>
        </div>
        {connectPrice > 0 ? (
          <label className="vd-check">
            <input type="checkbox" checked={connect} onChange={(event) => { setTouched(true); onConnectChange?.(event.target.checked); }} />
            <span>Incluir o Weper Connect na conta ({formatPrice(connectPrice)}/mês)</span>
          </label>
        ) : null}
        <details className="vd-refine">
          <summary>Refinar a conta</summary>
          <div className="vd-refine-fields">
            <Field id="calc-total" label="Faturamento total da loja por mês" hint="Define o plano. Em branco, usamos as vendas nos aplicativos." prefix="R$" inputMode="numeric" value={total} onChange={edit(setTotal, maskMoney)} />
            <Field id="calc-fee" label="Tarifa de Pix ou cartão no seu delivery" suffix="%" inputMode="decimal" value={fee} onChange={edit(setFee, cleanPercent)} />
            <Field id="calc-delivery" label="Custo extra de entrega por mês" prefix="R$" inputMode="numeric" value={delivery} onChange={edit(setDelivery, maskMoney)} />
          </div>
        </details>
      </div>

      <div className="wc-ticket vd-calc-result">
        {touched ? null : <p className="wc-note">Exemplo. Troque pelos seus números.</p>}
        <p className="vd-calc-label">{result.net < 0 ? 'Diferença estimada por mês' : 'Economia estimada por mês'}</p>
        <p className="vd-calc-net" data-testid="calc-net">{formatPrice(result.net)}</p>
        <dl className="wc-ticket-lines">
          <div className="wc-leader"><dt>Comissão que você paga hoje</dt><dd data-testid="calc-current">{formatPrice(result.currentCommission)}</dd></div>
          <div className="wc-leader"><dt>Comissão que deixa de pagar</dt><dd data-testid="calc-gross">{formatPrice(result.gross)}</dd></div>
          <div className="wc-leader"><dt>Plano {result.plan.name}</dt><dd data-testid="calc-plan">− {formatPrice(result.plan.monthlyPrice)}</dd></div>
          {result.connect > 0 ? <div className="wc-leader"><dt>Weper Connect</dt><dd>− {formatPrice(result.connect)}</dd></div> : null}
          {result.paymentCost > 0 ? <div className="wc-leader"><dt>Tarifa de pagamento</dt><dd>− {formatPrice(result.paymentCost)}</dd></div> : null}
          {result.delivery > 0 ? <div className="wc-leader"><dt>Entrega</dt><dd>− {formatPrice(result.delivery)}</dd></div> : null}
        </dl>
        <p className="wc-sr" aria-live="polite">{touched ? `Resultado estimado: ${formatPrice(result.net)} por mês.` : ''}</p>
        {result.net < 0 ? (
          <p className="wc-note">Com esses números, a mensalidade custa mais do que a comissão economizada. Veja se os outros recursos compensam para a sua loja.</p>
        ) : (
          <p className="wc-note">Em 12 meses, são {formatPrice(result.grossYear)} a menos em comissão, antes dos custos.</p>
        )}
        <a className="wc-button wc-button--block" href="#plans">Quero economizar com meu delivery<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></a>
        <p className="wc-note">
          Estimativa com os números que você informou. Não é garantia de resultado.
          {left ? ` Não inclui ${left}.` : ''}
        </p>
      </div>
    </div>
  );
}
