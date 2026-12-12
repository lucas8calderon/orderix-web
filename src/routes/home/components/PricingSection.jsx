import { forwardRef } from 'react';
import { ArrowRight } from 'lucide-react';
import PlanPicker from '../../../commons/commercial/PlanPicker';
import PlanTicket from '../../../commons/commercial/PlanTicket';
import '../../../commons/commercial/commercial.css';
import './PricingSection.css';

/** Só entra o que está pronto no produto (docs/weper-context/12). Vale para todos os planos. */
const INCLUDED = [
  ['Salão', 'Mesas, comandas e app do garçom no Android. O pedido sai da mesa direto para a cozinha.'],
  ['Balcão', 'PDV com abertura e fechamento de caixa e impressão de pedidos.'],
  ['Delivery', 'Cardápio digital e delivery próprio, com a sua marca e sem comissão da Weper.'],
  ['Cozinha', 'Painel KDS com os pedidos de todos os canais, separados por etapa do preparo.'],
  ['Autoatendimento', 'O cliente monta o pedido no tablet da loja.'],
  ['Gestão', 'Estoque que baixa a cada venda, faturamento, ticket médio e produtos mais vendidos.'],
  ['Clientes', 'Programa de fidelidade com selos e brinde para quem pede no seu delivery.'],
  ['Implantação', 'Montagem do cardápio e configuração com a nossa equipe. Suporte humanizado 24 horas.'],
];

const STEPS = [
  ['Escolha o plano e pague', 'No cartão, a renovação é automática. No Pix, você paga uma cobrança nova a cada mês.'],
  ['Receba o acesso por e-mail', 'O convite sai depois que o pagamento é confirmado. Você cria a senha e entra no painel.'],
  ['Monte a loja com a equipe', 'Produtos, mesas e delivery configurados com a nossa ajuda, para você começar a lançar pedidos.'],
];

const PricingSection = forwardRef(function PricingSection({ plans, plan, onPlanChange, onSubscribe }, ref) {
  return (
    <section id="plans" ref={ref} className="wp-section wc pricing">
      <div className="wp-container">
        <header className="pricing-head">
          <h2 className="wc-title">Salão, balcão, delivery e cozinha em uma só mensalidade</h2>
          <p className="wc-lead">
            Todos os planos têm todos os recursos. O que muda é o valor, que acompanha o faturamento do
            seu estabelecimento. A Weper não cobra comissão por pedido.
          </p>
        </header>

        <div className="pricing-offer" data-plans-sentinel="">
          <PlanPicker plans={plans} value={plan.code} onChange={onPlanChange} name="home-plan" />
          <PlanTicket
            plan={plan}
            action={(
              <button type="button" className="wc-button wc-button--block" onClick={onSubscribe}>
                Contratar o plano {plan.name}
                <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            lines={[
              ['Recursos', 'Todos incluídos'],
              ['Comissão por pedido', 'Nenhuma'],
              ['Pagamento', 'Cartão ou Pix'],
              ['Cobrança', 'Mensal'],
            ]}
          >
            <p className="wc-note">
              Se o movimento crescer, os pedidos continuam entrando. A mudança de plano é combinada com a nossa equipe.
            </p>
          </PlanTicket>
        </div>

        <div className="pricing-included">
          <h3 className="wc-title pricing-included-title">O que vem em todos os planos</h3>
          <dl className="pricing-list">
            {INCLUDED.map(([place, text]) => (
              <div key={place}><dt>{place}</dt><dd>{text}</dd></div>
            ))}
          </dl>
        </div>

        <div className="pricing-steps">
          <h3 className="wc-subtitle">Da contratação ao primeiro pedido</h3>
          <ol>
            {STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><p className="wc-note">{text}</p></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
});

export default PricingSection;
