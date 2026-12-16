import { Bell, Download, MonitorSmartphone, MonitorUp, PlugZap, Printer, RefreshCw, ShieldCheck, Wifi } from 'lucide-react';
import { DESKTOP_RELEASE, isDesktopReleaseAvailable } from '../../../config/desktopRelease';
import { openWhatsApp } from '../landingAssets';
import FeaturePageLayout, { FeatureList, FeatureNotes } from './FeaturePageLayout';
import '../styles/DesktopDownload.css';

export const DESKTOP_PAGE_SEO = {
  title: 'Weper Desktop para Windows | Weper',
  description: 'Sua gestão agora no desktop. Mais produtividade, impressão automática e controle completo do seu estabelecimento.',
  canonical: 'https://www.weper.com.br/download',
};

const WHATSAPP_MESSAGE = 'Olá! Quero saber da Weper Desktop para Windows.';

const STEPS = {
  title: 'Instale uma vez,',
  highlight: 'use todo dia.',
  text: 'O instalador coloca a Weper no menu Iniciar e na área de trabalho. Não precisa de administrador.',
  items: [
    { Icon: Download, title: 'Baixe o instalador', text: 'Clique em "Baixar para Windows" e abra o arquivo Weper-Desktop-Setup-x64.exe que foi baixado.' },
    { Icon: MonitorUp, title: 'Siga o instalador', text: 'Escolha a pasta (ou deixe a sugerida) e conclua. A Weper Desktop abre no final.' },
    { Icon: ShieldCheck, title: 'Entre com a sua conta', text: 'Use o mesmo e-mail e senha do painel da Weper. As permissões da equipe são as mesmas.' },
    { Icon: Printer, title: 'Configure as impressoras', text: 'Em Configurações → Weper Desktop, escolha a impressora de cada setor e faça um teste.' },
  ],
};

const BENEFITS = [
  'Todo o painel da Weper: PDV, balcão, mesas, comandas, pedidos, delivery, KDS, estoque e relatórios',
  'Impressão sem a janela do Windows, direto na impressora térmica de cada setor',
  'Impressão automática de pedidos novos por canal de venda, sem duplicar',
  'Impressoras diferentes para caixa, cozinha, expedição e delivery, com número de vias',
  'Notificações do Windows e alarme de pedido novo, mesmo minimizada na bandeja',
  'PDV, KDS e pedidos em janelas separadas para usar mais de um monitor',
];

const REQUIREMENTS = [
  { Icon: MonitorSmartphone, title: 'Windows 10 ou 11, 64 bits', text: 'Processador x64, 4 GB de memória e 500 MB livres em disco. Ainda não há versão para Mac ou Linux.' },
  { Icon: Wifi, title: 'Internet sempre ligada', text: 'A Weper Desktop é online: sem internet, ela avisa e pausa as operações até a conexão voltar.' },
  { Icon: PlugZap, title: 'Impressora instalada no Windows', text: 'USB ou de rede, com o driver do fabricante. Bobinas de 58 mm e 80 mm.' },
];

const FAQS = {
  title: 'Dúvidas sobre a Weper Desktop',
  items: [
    ['Preciso pagar a mais pela versão desktop?', 'Não. A Weper Desktop faz parte da sua assinatura e usa a mesma conta do painel.'],
    ['O painel no navegador continua funcionando?', 'Sim. O navegador segue igual; a Weper Desktop é a mesma Weper com impressão automática e notificações do Windows.'],
    ['A impressão automática imprime pedido ainda não pago?', 'Não. Ela segue as regras da loja: pedido que espera pagamento ou confirmação só imprime quando vai para a produção.'],
    ['Tenho dois computadores. O pedido sai duas vezes?', 'Não. Cada computador marca os setores pelos quais é responsável, e a Weper garante que cada pedido saia uma vez por setor.'],
    ['O Windows mostrou um aviso ao abrir o instalador. É normal?', 'Pode aparecer o aviso do SmartScreen enquanto o instalador não tem assinatura digital. Baixe sempre por esta página e, em caso de dúvida, fale com o suporte.'],
    ['Funciona sem internet?', 'Não. Nesta versão a Weper Desktop é online; vendas sem conexão não fazem parte dela.'],
  ],
};

function DownloadActions() {
  const available = isDesktopReleaseAvailable(DESKTOP_RELEASE);
  if (available) {
    return <>
      <a className="wp-button wp-button--primary" href={DESKTOP_RELEASE.downloadUrl} rel="noopener">
        <Download size={18} aria-hidden="true" /> Baixar para Windows
      </a>
      <span className="wp-download-meta">{DESKTOP_RELEASE.version ? `Versão ${DESKTOP_RELEASE.version}` : 'Versão mais recente'}{DESKTOP_RELEASE.sizeMb ? ` · ${DESKTOP_RELEASE.sizeMb} MB` : ''} · Windows 10 e 11 (64 bits)</span>
    </>;
  }
  return <>
    <button type="button" className="wp-button wp-button--primary" disabled aria-disabled="true" title="O instalador ainda não foi publicado">
      <Download size={18} aria-hidden="true" /> Baixar para Windows
    </button>
    <button type="button" className="wp-button wp-button--outline" onClick={() => openWhatsApp(WHATSAPP_MESSAGE)}>
      <Bell size={18} aria-hidden="true" /> Quero ser avisado
    </button>
    <span className="wp-download-meta">Versão em preparação. O download abre aqui assim que o instalador for publicado.</span>
  </>;
}

export default function DesktopDownloadPage() {
  return <FeaturePageLayout
    seo={DESKTOP_PAGE_SEO}
    path="/download"
    whatsappMessage={WHATSAPP_MESSAGE}
    hero={{
      eyebrow: 'Weper Desktop para Windows',
      title: 'Sua gestão agora',
      highlight: 'no desktop.',
      text: 'Mais produtividade, impressão automática e controle completo do seu estabelecimento.',
      actions: <DownloadActions />,
      assurances: ['Mesma conta do painel', 'Impressão automática', 'Atualizações pelo próprio app'],
    }}
    steps={STEPS}
    faqs={FAQS}
    finalCta={{ kicker: 'SUPORTE', title: 'Ficou alguma dúvida', highlight: 'na instalação?' }}
  >
    <FeatureList kicker="POR QUE USAR" title="O mesmo painel," highlight="com recursos do Windows." items={BENEFITS} />
    <FeatureNotes kicker="REQUISITOS MÍNIMOS" title="Antes de instalar," highlight="confira o computador." notes={REQUIREMENTS} />
    <section className="wp-section"><div className="wp-container wp-download-updates">
      <span className="wp-feature-icon"><RefreshCw size={22} /></span>
      <p>A Weper Desktop avisa quando há versão nova e instala quando você fechar o app ou autorizar. Ela nunca reinicia no meio de uma venda.</p>
    </div></section>
  </FeaturePageLayout>;
}
