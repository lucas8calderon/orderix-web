import { Button } from '@mui/material';
import { formatDay, formatMoney } from '../subscriptionBillingModel';
import { BrandMark } from './ConnectBrands';
import { CHANNELS } from './connectContent';
import { REVIEW_TEXT } from './weperConnectModel';

/** Valor que a loja paga agora: o do Pix já gerado ou o da cotação do dia. */
export function amountToday({ awaitingPix, checkout, quote }) {
  return awaitingPix ? checkout.amount : quote?.amount;
}

export function payNowLabel(state) {
  if (state.busy === 'NOW') return 'Gerando o Pix...';
  if (state.awaitingPix) return `Pagar Pix de ${formatMoney(amountToday(state))}`;
  return `Ativar agora por ${formatMoney(amountToday(state))}`;
}

/** Card de contratação. Só apresenta: cotação, Pix e renovação continuam no servidor. */
export function ConnectPricingCard({ addon, state, onBrowse, headingLevel: Heading = 'h2' }) {
  const { quote, renewal } = state;
  const partial = quote?.available && Number(quote.amount) < Number(addon.monthlyPrice);

  return (
    <aside className="cx-card" aria-label="Contratar o Weper Connect">
      <div>
        <Heading>Weper Connect</Heading>
        <p className="cx-note">Uma contratação. Todas as integrações.</p>
      </div>

      <div>
        <p className="cx-price"><strong>{formatMoney(addon.monthlyPrice)}</strong><span>/mês</span></p>
        <p className="cx-note">Adicional à sua assinatura atual.</p>
        <p className="cx-note">Cerca de {formatMoney(Number(addon.monthlyPrice) / 30)} por dia (mês de 30 dias).</p>
      </div>

      <ul className="cx-card__features">
        {CHANNELS.map((item) => (
          <li key={item.id}><BrandMark id={item.id} />{item.feature}</li>
        ))}
      </ul>

      {state.canPayNow ? (
        <div className="cx-today">
          <div>
            <span>Valor para ativar hoje</span>
            <strong aria-live="polite">{formatMoney(amountToday(state))}</strong>
          </div>
          {partial ? <p>Pague apenas pelos dias restantes da sua assinatura.</p> : null}
          <p>Acesso até {formatDay(quote.cycleEnd)}.</p>
        </div>
      ) : null}

      {state.suspended ? <p className="cx-note">O módulo está suspenso nesta loja. Fale com o suporte da Weper.</p> : null}
      {state.reviewing ? <p className="cx-note" role="status">{REVIEW_TEXT}</p> : null}
      {state.renewalRequested && !state.reviewing ? (
        <p className="cx-note" role="status">
          Agendado: o módulo entra na sua próxima renovação{renewal?.date ? `, em ${formatDay(renewal.date)}` : ''}, e é
          liberado quando ela for paga.
        </p>
      ) : null}
      {quote && !quote.available && !state.suspended && !state.reviewing && !state.renewalRequested && quote.unavailableReason ? (
        <p className="cx-note">{quote.unavailableReason}</p>
      ) : null}
      {state.unknownAmounts && !state.suspended ? (
        <p className="cx-note" role="status">Não foi possível consultar o valor de hoje. Nada foi cobrado.</p>
      ) : null}
      {state.error ? <p className="connect-error" role="alert">{state.error}</p> : null}

      <div className="connect-actions">
        {state.unknownAmounts && !state.suspended ? (
          <Button variant="contained" onClick={state.retry}>Consultar de novo</Button>
        ) : null}
        {state.canPayNow ? (
          <Button variant="contained" size="large" disabled={Boolean(state.busy)} onClick={state.payNow}>
            {payNowLabel(state)}
          </Button>
        ) : null}
        {state.canRenew ? (
          <>
            <Button
              variant={state.canPayNow ? 'outlined' : 'contained'}
              disabled={Boolean(state.busy)}
              onClick={state.includeInRenewal}
            >
              {state.busy === 'RENEWAL' ? 'Incluindo...' : 'Incluir só na próxima renovação'}
            </Button>
            <p className="cx-note">
              Nas próximas renovações, {formatMoney(renewal.addonAmount ?? addon.monthlyPrice)} serão adicionados à sua
              assinatura enquanto o Weper Connect estiver habilitado.
            </p>
          </>
        ) : null}
      </div>

      <p className="cx-note">
        {state.canPayNow ? 'Pagamento por Pix. ' : ''}Sem fidelidade: cancele somente o módulo quando quiser.
      </p>
      {onBrowse ? <Button variant="text" onClick={onBrowse}>Consultar histórico e configurações</Button> : null}
    </aside>
  );
}
