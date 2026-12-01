import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Paper, Typography } from '@mui/material';
import { Ticket } from 'lucide-react';
import { PATHS } from '../../../services/accessControl';
import { getFirstPurchaseCampaign } from '../../../services/firstPurchaseService';

const KEY = 'weper.firstPurchase.suggestion.dismissed';

/**
 * Sugestão opcional no início do painel: só para loja sem campanha salva e com delivery pronto.
 * Não ativa nada nem bloqueia o uso da plataforma.
 */
export default function FirstPurchaseSuggestion() {
  const navigate = useNavigate();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try { dismissed = window.localStorage.getItem(KEY) === '1'; } catch (error) { dismissed = false; }
    if (dismissed) return undefined;
    let cancelled = false;
    Promise.resolve().then(getFirstPurchaseCampaign)
      .then((r) => { if (!cancelled && r?.data && !r.data.saved && r.data.store?.slug) setShow(true); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (!show) return null;
  const later = () => {
    try { window.localStorage.setItem(KEY, '1'); } catch (error) { /* ok */ }
    setShow(false);
  };
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mb: 3, display: 'flex', gap: 2, alignItems: { sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' } }}>
      <Box sx={{ width: 48, height: 48, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: '#fff', flex: '0 0 auto' }}><Ticket aria-hidden="true" /></Box>
      <Box sx={{ flex: 1 }}>
        <Typography fontWeight={800}>Seu delivery está pronto. Vamos conquistar seus primeiros clientes?</Typography>
        <Typography color="text.secondary" fontSize={14}>Crie uma promoção de primeira compra e receba materiais personalizados para divulgar seu novo delivery nas redes sociais.</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={later}>Configurar mais tarde</Button>
        <Button variant="contained" onClick={() => navigate(`${PATHS.APP_PRIMEIRA_COMPRA}?sugestao=1`)}>Criar minha primeira campanha</Button>
      </Box>
    </Paper>
  );
}
