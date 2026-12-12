import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { isChunkLoadError, reloadOnceForNewVersion } from './chunkReload';

/**
 * Segura o erro de uma tela para o resto do app continuar de pé. Sem isso, o React desmonta tudo:
 * a página fica branca e, na Weper Desktop, a impressão automática para junto.
 *
 * `resetKey`: ao mudar (ex.: a pessoa abriu outra tela), tenta renderizar de novo.
 * `fullPage`: usado em volta do app inteiro, quando não sobrou menu para navegar.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, reloading: false };
    this.retry = () => this.setState({ error: null });
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (isChunkLoadError(error) && (this.props.onChunkError || reloadOnceForNewVersion)()) {
      this.setState({ reloading: true });
    }
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.retry();
  }

  render() {
    const { error, reloading } = this.state;
    const { children, fullPage = false } = this.props;
    if (!error) return children;
    if (reloading) return null;

    const outdated = isChunkLoadError(error);
    return (
      <Box
        role="alert"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: 2,
          maxWidth: 560,
          mx: 'auto',
          px: 2,
          py: 8,
          minHeight: fullPage ? '100vh' : 'auto',
        }}
      >
        <Box>
          <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.35 }}>
            {outdated ? 'Não foi possível carregar esta tela' : 'Esta tela parou de funcionar'}
          </Typography>
          <Typography sx={{ mt: 1, color: 'text.secondary' }}>
            {outdated
              ? 'Confira a internet e recarregue a página.'
              : 'O que você já salvou continua guardado. Tente abrir de novo e, se o erro voltar, recarregue a página ou fale com o suporte.'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {outdated ? null : (
            <Button variant="contained" disableElevation onClick={this.retry} sx={{ textTransform: 'none' }}>
              Tentar de novo
            </Button>
          )}
          <Button
            variant={outdated ? 'contained' : 'outlined'}
            disableElevation
            onClick={() => window.location.reload()}
            sx={{ textTransform: 'none' }}
          >
            Recarregar a página
          </Button>
        </Box>
      </Box>
    );
  }
}

export default ErrorBoundary;
