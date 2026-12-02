import { Button } from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import PhoneIphoneOutlinedIcon from '@mui/icons-material/PhoneIphoneOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { WHATSAPP_NUMBER } from '../../home/landingAssets';

export const MODULE_PRICE = 'R$ 19,90';

export const ACTIVATION_MESSAGE = 'Olá! Tenho interesse em habilitar o módulo de WhatsApp na minha loja da Weper.';

export function activationLink() {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(ACTIVATION_MESSAGE)}`;
}

const GAINS = [
  {
    icon: NotificationsActiveOutlinedIcon,
    title: 'Cliente avisado sem você digitar nada',
    text: 'Pedido confirmado, em produção, saiu para entrega e entregue: cada etapa chega sozinha no WhatsApp do cliente. Menos ligações perguntando "cadê meu pedido?".',
  },
  {
    icon: EventRepeatOutlinedIcon,
    title: 'Lembrete no dia em que ele costuma pedir',
    text: 'A Weper aprende o dia e o horário habituais de cada cliente e manda um lembrete pouco antes, com o link do seu delivery.',
  },
  {
    icon: PersonSearchOutlinedIcon,
    title: 'Recupera quem parou de comprar',
    text: 'Clientes sem pedir há 7, 14 ou 30 dias recebem uma mensagem para voltar. Você escolhe os prazos e o texto.',
  },
  {
    icon: PhoneIphoneOutlinedIcon,
    title: 'No número da sua loja',
    text: 'As mensagens saem do WhatsApp da própria loja. O cliente responde direto para você, como numa conversa normal.',
  },
  {
    icon: InsightsOutlinedIcon,
    title: 'Resultado medido no painel',
    text: 'Veja quantos clientes voltaram a comprar, quantos pedidos vieram das mensagens e a receita atribuída a elas.',
  },
  {
    icon: VerifiedUserOutlinedIcon,
    title: 'Sem incomodar o cliente',
    text: 'Ofertas só para quem autorizou. Limite por dia e por semana, horário de funcionamento respeitado e opção de sair com um "SAIR".',
  },
];

const STEPS = [
  'Fale com a Weper pelo WhatsApp.',
  'Liberamos o módulo na sua loja.',
  'Você escaneia o QR Code com o celular da loja e pronto.',
];

export default function WhatsAppModuleOffer() {
  return (
    <div className="wa-offer">
      <section className="wa-offer-hero">
        <div className="wa-offer-copy">
          <p className="wa-offer-tag">Módulo adicional</p>
          <h2>Venda mais pelo WhatsApp da sua loja</h2>
          <p>
            Avisos automáticos de pedido, lembretes de recompra e mensagens para trazer de volta quem sumiu,
            tudo pelo número da sua loja e sem trabalho manual.
          </p>
        </div>
        <div className="wa-phone wa-offer-phone" aria-label="Exemplo de mensagem que o cliente recebe">
          <p className="wa-bubble">
            Oi, Ana! Já é quinta, seu dia de açaí 😋 Peça em 1 minuto: weper.com.br/delivery/sua-loja
            <span className="wa-bubble-time">17:15</span>
          </p>
          <p className="wa-bubble">
            Seu pedido #128 saiu para entrega! 🛵
            <span className="wa-bubble-time">19:42</span>
          </p>
        </div>
      </section>

      <section aria-labelledby="wa-offer-gains">
        <h3 id="wa-offer-gains" className="wa-offer-title">O que sua loja ganha</h3>
        <ul className="wa-offer-gains">
          {GAINS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon className="wa-offer-icon" aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                <span>{text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="wa-offer-plan" aria-labelledby="wa-offer-price">
        <div className="wa-offer-price">
          <p id="wa-offer-price">Módulo WhatsApp</p>
          <strong>{MODULE_PRICE}<small>/mês</small></strong>
        </div>
        <div className="wa-offer-explain">
          <p>
            <strong>A Weper não cobra pela integração.</strong> O WhatsApp funciona por um servidor externo,
            dedicado só a manter a conexão do número da sua loja. O valor desse serviço é repassado
            para a sua loja, sem acréscimo.
          </p>
          <p className="wa-offer-small">Você precisa de um número de WhatsApp da loja. Recomendamos o WhatsApp Business.</p>
        </div>
      </section>

      <section aria-labelledby="wa-offer-steps">
        <h3 id="wa-offer-steps" className="wa-offer-title">Como habilitar</h3>
        <ol className="wa-offer-steps">
          {STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <Button
          className="wa-offer-cta"
          variant="contained"
          size="large"
          startIcon={<WhatsAppIcon />}
          href={activationLink()}
          target="_blank"
          rel="noopener noreferrer"
        >
          Quero habilitar pelo WhatsApp
        </Button>
      </section>
    </div>
  );
}
