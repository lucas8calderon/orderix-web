import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import { Alert, Badge, Fab, Snackbar, Tooltip } from '@mui/material';
import { useDraggablePosition } from './useDraggablePosition';

function ordersLabel(count) {
  return count === 1 ? '1 pedido novo' : `${count} pedidos novos`;
}

export function NewOrderAlertButton({ count, toastOpen, onOpen, onDismissToast }) {
  const { position, consumeDrag, reset, handlers } = useDraggablePosition();
  const handleClick = () => {
    if (!consumeDrag()) onOpen();
  };
  return (
    <>
      {count > 0 ? (
        <Badge
          badgeContent={count}
          color="error"
          overlap="circular"
          sx={{
            position: 'fixed',
            right: position.right,
            bottom: position.bottom,
            zIndex: 1200,
            // O Fab tem z-index próprio (theme.zIndex.fab) e cobria o número.
            '& .MuiBadge-badge': {
              zIndex: (theme) => theme.zIndex.fab + 1,
              border: '2px solid #fff',
            },
          }}
        >
          <Tooltip title="Pedidos novos. Arraste para mudar de lugar; duplo clique volta ao canto.">
            <Fab
              aria-label={ordersLabel(count)}
              onClick={handleClick}
              onDoubleClick={reset}
              {...handlers}
              sx={{
                touchAction: 'none',
                cursor: 'grab',
                '&:active': { cursor: 'grabbing' },
                bgcolor: 'var(--color-primary, #2563EB)',
                color: '#fff',
                '&:hover': { bgcolor: 'var(--color-primary-dark, #1D4ED8)' },
              }}
            >
              <NotificationsNoneOutlinedIcon />
            </Fab>
          </Tooltip>
        </Badge>
      ) : null}
      <Snackbar
        open={Boolean(toastOpen)}
        autoHideDuration={2500}
        onClose={onDismissToast}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity="info" variant="filled" onClose={onDismissToast} sx={{ width: '100%' }}>
          Novo pedido
        </Alert>
      </Snackbar>
    </>
  );
}
