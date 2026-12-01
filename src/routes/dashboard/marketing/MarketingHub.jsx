import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, Paper, Typography } from '@mui/material';
import { Gift, Megaphone, Ticket } from 'lucide-react';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PATHS } from '../../../services/accessControl';
import { getLoyaltyProgram } from '../../../services/loyaltyService';
import { getFirstPurchaseCampaign } from '../../../services/firstPurchaseService';

const STATUS_LABEL = {
  ACTIVE: ['Ativa', 'success'], SCHEDULED: ['Agendada', 'info'], PAUSED: ['Pausada', 'warning'],
  ENDED: ['Encerrada', 'default'], EXHAUSTED: ['Esgotada', 'warning'], DRAFT: ['Rascunho', 'default'],
};

/** Ferramentas que ainda não existem: listadas como próximas, sem tela nem promessa de prazo. */
const UPCOMING = ['Ofertas programadas', 'Cupons de desconto', 'Venda adicional', 'Benefícios por valor de compra', 'Programa de indicação', 'Cashback', 'Recuperação de vendas'];

/** Marketing e Vendas → Visão geral: o ciclo aquisição (primeira compra) → fidelização. */
export default function MarketingHub() {
  const navigate = useNavigate();
  const [loyalty, setLoyalty] = useState(null);
  const [firstPurchase, setFirstPurchase] = useState(null);

  useEffect(() => {
    Promise.resolve().then(getLoyaltyProgram).then((r) => setLoyalty(r?.data)).catch(() => {});
    Promise.resolve().then(getFirstPurchaseCampaign).then((r) => setFirstPurchase(r?.data)).catch(() => {});
  }, []);

  const fpStatus = firstPurchase?.saved ? STATUS_LABEL[firstPurchase.effectiveStatus] || STATUS_LABEL.DRAFT : ['Não configurada', 'default'];
  const tools = [
    {
      key: 'fp', Icon: Ticket, title: 'Primeira compra', subtitle: 'Conquiste novos consumidores',
      text: 'Benefício no primeiro pedido pelo delivery, com artes prontas para divulgar nas redes sociais.',
      status: fpStatus, to: PATHS.APP_PRIMEIRA_COMPRA, action: firstPurchase?.saved ? 'Ver campanha' : 'Criar campanha',
    },
    {
      key: 'loyalty', Icon: Gift, title: 'Programa de fidelidade', subtitle: 'Weper Fideliza',
      text: 'Cartão de selos: a cada ciclo de pedidos, o cliente escolhe um brinde do seu cardápio.',
      status: loyalty?.enabled ? ['Ativo', 'success'] : ['Desativado', 'default'], to: PATHS.APP_FIDELIZACAO, action: 'Abrir programa',
    },
  ];

  return (
    <Box>
      <PageHeader title="Marketing e Vendas" description="Ferramentas para conquistar novos clientes e fazer eles voltarem: primeira compra → primeiro selo → novas compras → recompensas." />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        {tools.map(({ key, Icon, title, subtitle, text, status, to, action }) => (
          <Paper key={key} variant="outlined" sx={{ p: 3, borderRadius: 3, display: 'grid', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ width: 44, height: 44, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: '#fff' }}><Icon size={22} aria-hidden="true" /></Box>
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={800}>{title}</Typography>
                <Typography color="text.secondary" fontSize={13}>{subtitle}</Typography>
              </Box>
              <Chip size="small" label={status[0]} color={status[1]} />
            </Box>
            <Typography fontSize={14} color="text.secondary">{text}</Typography>
            <Button variant="contained" sx={{ justifySelf: 'start' }} onClick={() => navigate(to)}>{action}</Button>
          </Paper>
        ))}
      </Box>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Megaphone size={18} aria-hidden="true" />
          <Typography fontWeight={700}>Próximas ferramentas</Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {UPCOMING.map((name) => <Chip key={name} label={name} variant="outlined" />)}
        </Box>
      </Paper>
    </Box>
  );
}
