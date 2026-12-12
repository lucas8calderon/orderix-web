import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PATHS } from '../../services/accessControl';
import { WHATSAPP_NUMBER } from '../home/landingAssets';

export const SUPPORT_MESSAGE =
  'Olá! Acabei de contratar a Weper e preciso de ajuda para acessar minha conta. Meu pagamento já foi confirmado. Podem me ajudar?';

/** Link oficial de suporte, com o número centralizado da landing. Sem dados pessoais na mensagem. */
export function supportWhatsAppUrl() {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(SUPPORT_MESSAGE)}`;
}

const INVITE_COPY = {
  SENT: {
    title: 'Convite de acesso por e-mail',
    tone: 'info',
  },
  PENDING: {
    title: 'Estamos preparando seu acesso',
    text: 'O pagamento foi confirmado. Você receberá as instruções por e-mail assim que seu convite estiver pronto.',
    tone: 'info',
  },
  FAILED: {
    title: 'Não conseguimos enviar seu convite',
    text: 'Seu pagamento foi confirmado, mas houve um problema no envio das instruções de acesso. Nossa equipe poderá ajudar.',
    tone: 'warning',
  },
};

/**
 * Última etapa do checkout. Só é exibida com o pagamento confirmado pelo backend (poll de status).
 * O estado do convite vem do backend; sem ele, mostra "preparando" em vez de afirmar que foi enviado.
 */
export default function SignupConfirmation({ inviteStatus, maskedEmail, headingRef }) {
  const status = INVITE_COPY[inviteStatus] ? inviteStatus : 'PENDING';
  const copy = INVITE_COPY[status];

  return (
    <section className="co-done" data-testid="signup-paid">
      <div className="co-done-head">
        <CheckCircle2 className="co-done-mark" size={40} strokeWidth={1.5} aria-hidden="true" />
        <h1 className="wc-title" ref={headingRef} tabIndex={-1}>Pagamento confirmado</h1>
        <p className="wc-lead">Sua assinatura da Weper está ativa.</p>
      </div>

      <div className={`co-invite co-invite--${copy.tone}`} aria-live="polite" data-testid={`invite-${status.toLowerCase()}`}>
        <h2>{copy.title}</h2>
        {status === 'SENT' ? (
          <>
            <p>
              {maskedEmail
                ? <>Enviamos as instruções de acesso para <strong>{maskedEmail}</strong>.</>
                : 'Enviamos as instruções de acesso para o e-mail informado na contratação.'}
            </p>
            <p>Verifique sua caixa de entrada ou spam, aceite o convite e crie sua senha para começar a usar a Weper.</p>
          </>
        ) : (
          <p>{copy.text}</p>
        )}
      </div>

      <Link className="wc-button" to={PATHS.LOGIN}>
        Acessar Weper
        <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      <p className="wc-note">
        Precisa de ajuda?{' '}
        <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer" className="wc-link">
          Suporte via WhatsApp<span className="wc-sr"> (abre em nova aba)</span>
        </a>
      </p>
    </section>
  );
}
