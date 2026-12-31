import { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RemoveIcon from '@mui/icons-material/Remove';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import { formatCurrency } from '../../../../services/accessControl';
import MenuImage from '../../../../commons/menuPlaceholder/MenuImage';
import { productNeedsCustomization } from './catalogView';
import { lineDetails, lineTotal, lineUnitPrice } from './cartMath';

/**
 * Carrinho do PDV: cabeçalho fixo, itens com rolagem própria e rodapé fixo com cliente,
 * observação, total e a ação principal (sempre visível). O rascunho é salvo sozinho.
 */
export function OrderCart({
  title = 'Pedido balcão',
  lines,
  totals,
  saving,
  error,
  notice,
  hasDraft,
  customer,
  observation,
  onObservation,
  primary,
  secondary,
  draftHint,
  onChangeQty,
  onObservationLine,
  onRemove,
  onEdit,
  onClear,
  /** Atalhos de teclado mostrados no rodapé ([{ key, label }]). */
  shortcuts = null,
  showImages = true,
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  // Observação do item fica recolhida até o operador pedir (ou já ter texto).
  const [openNotes, setOpenNotes] = useState(() => new Set());
  const openNote = (key) => setOpenNotes((current) => new Set(current).add(key));

  const requestClear = () => {
    if (!hasDraft || saving) return;
    setConfirmClear(true);
  };

  const customerFields = customer ? (
    <Box sx={{ display: 'grid', gap: 1, mb: 'var(--pos-gap, 12px)' }}>
      <TextField
        size="small"
        label={customer.label}
        placeholder={customer.placeholder}
        value={customer.name}
        onChange={(event) => customer.onName(event.target.value)}
        disabled={customer.locked || saving}
        required={customer.required}
        error={Boolean(customer.error)}
        helperText={customer.error || undefined}
        inputRef={customer.inputRef}
        FormHelperTextProps={customer.error ? { role: 'alert' } : undefined}
      />
      {customer.onNote ? (
        <TextField
          size="small"
          label="Identificação visual (opcional)"
          placeholder="Ex.: camiseta azul, mesa da janela"
          value={customer.note}
          onChange={(event) => customer.onNote(event.target.value.slice(0, 120))}
          disabled={saving}
        />
      ) : null}
      <TextField
        size="small"
        label="Observação do pedido (opcional)"
        placeholder="Ex.: para viagem"
        value={observation}
        onChange={(event) => onObservation(event.target.value)}
        disabled={saving}
      />
    </Box>
  ) : null;

  return (
    <Box
      component="section"
      aria-label={title}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
        borderRadius: '16px',
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 'calc(var(--pos-gap, 12px) * 0.75)', borderBottom: '1px solid var(--color-border)' }}>
        <ShoppingCartOutlinedIcon sx={{ color: 'var(--color-primary)' }} />
        <Typography sx={{ fontWeight: 800, lineHeight: 1.2, flex: 1, minWidth: 0 }} noWrap>{title}</Typography>
        <Button
          color="error"
          size="small"
          startIcon={<DeleteOutlineIcon />}
          onClick={requestClear}
          disabled={!hasDraft || saving}
          sx={{ textTransform: 'none' }}
        >
          Limpar
        </Button>
      </Box>

      <Box className="order-cart__items" sx={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', px: 2, py: 'var(--pos-gap, 12px)' }}>
        {notice}
        {customer && !customer.afterItems ? customerFields : null}
        {lines.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            Toque nos produtos para adicionar.
          </Typography>
        ) : (
          <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {lines.map((line) => {
              const details = lineDetails(line);
              const name = line.product?.name || 'Item';
              return (
                <Box component="li" key={line.key} sx={{ display: 'flex', gap: 1.25, py: 'calc(var(--pos-gap, 12px) * 0.75)', borderBottom: '1px solid var(--color-border)' }}>
                  {showImages ? (
                    <MenuImage
                      image={line.product?.image}
                      categoryName={line.product?.categoryName}
                      productName={name}
                      sx={{ flex: '0 0 auto', width: 'var(--pos-cart-line-media, 44px)', height: 'var(--pos-cart-line-media, 44px)', borderRadius: '10px', objectFit: 'cover', bgcolor: 'var(--color-surface-muted, #f8fafc)' }}
                    />
                  ) : null}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Typography sx={{ fontWeight: 700, flex: 1 }} noWrap title={name}>{name}</Typography>
                      <IconButton aria-label={`Remover ${name}`} size="small" onClick={() => onRemove?.(line.key)} disabled={saving}>
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Box>
                    <Typography variant="body2" color="text.secondary">
                      {formatCurrency(lineUnitPrice(line))}
                    </Typography>
                    {details.length > 0 ? (
                      <Typography variant="body2">{details.join(' · ')}</Typography>
                    ) : null}
                    {line.observation || openNotes.has(line.key) ? (
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="Observação do item"
                        value={line.observation || ''}
                        autoFocus={!line.observation}
                        onChange={(event) => onObservationLine?.(line.key, event.target.value.slice(0, 180))}
                        inputProps={{ 'aria-label': `Observação de ${name}`, maxLength: 180 }}
                        sx={{ mt: 0.5 }}
                      />
                    ) : null}
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <IconButton size="small" aria-label={`Diminuir ${name}`} onClick={() => onChangeQty?.(line.key, -1)} disabled={saving} sx={{ border: '1px solid var(--color-border)' }}>
                          <RemoveIcon fontSize="small" />
                        </IconButton>
                        <Typography aria-label={`Quantidade de ${name}`} sx={{ minWidth: 24, textAlign: 'center', fontWeight: 700 }}>{line.quantity}</Typography>
                        <IconButton size="small" aria-label={`Aumentar ${name}`} onClick={() => onChangeQty?.(line.key, 1)} disabled={saving} sx={{ border: '1px solid var(--color-border)' }}>
                          <AddIcon fontSize="small" />
                        </IconButton>
                        {!line.observation && !openNotes.has(line.key) ? (
                          <Button
                            size="small"
                            onClick={() => openNote(line.key)}
                            disabled={saving}
                            aria-label={`Adicionar observação em ${name}`}
                            sx={{ textTransform: 'none', minWidth: 0, px: 1, ml: 0.5, fontWeight: 600 }}
                          >
                            Observação
                          </Button>
                        ) : null}
                      </Box>
                      <Typography fontWeight={700}>{formatCurrency(lineTotal(line))}</Typography>
                    </Box>
                    {productNeedsCustomization(line.product) ? (
                      <Button size="small" onClick={() => onEdit?.(line)} disabled={saving} sx={{ textTransform: 'none', px: 0 }}>
                        Alterar opções
                      </Button>
                    ) : null}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      <Box className="order-cart__footer" sx={{ flex: '0 0 auto', px: 2, py: 'var(--pos-gap, 12px)', borderTop: '1px solid var(--color-border)' }}>
        {customer?.afterItems ? customerFields : null}
        {error ? (
          <Typography role="alert" color="error" sx={{ mb: 1 }}>{error}</Typography>
        ) : null}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 'var(--pos-gap, 12px)' }}>
          <Typography sx={{ fontWeight: 800 }}>
            Total
            <Typography component="span" color="text.secondary" sx={{ fontWeight: 400, ml: 1, fontSize: 14 }}>
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'itens'}
            </Typography>
          </Typography>
          <Typography sx={{ fontWeight: 800, fontSize: 22 }}>{formatCurrency(totals.total)}</Typography>
        </Box>
        <Button
          fullWidth
          variant="contained"
          disabled={saving || primary.disabled}
          onClick={primary.onClick}
          aria-keyshortcuts={primary.shortcut ? `${primary.shortcut} Control+Enter` : 'Control+Enter'}
          sx={{
            textTransform: 'none',
            fontWeight: 800,
            fontSize: 16,
            borderRadius: '12px',
            minHeight: 'calc(var(--pos-control-h, 40px) + 6px)',
            py: 1,
            '&:not(.Mui-disabled)': {
              backgroundColor: 'var(--color-success)',
              color: '#fff',
            },
            '&:hover:not(.Mui-disabled)': {
              backgroundColor: 'var(--color-success)',
              filter: 'brightness(0.92)',
            },
          }}
        >
          {saving ? 'Enviando...' : primary.label}
        </Button>
        {primary.hint ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, textAlign: 'center' }}>
            {primary.hint}
          </Typography>
        ) : null}
        {secondary ? (
          <>
            <Button
              fullWidth
              variant="outlined"
              disabled={saving || secondary.disabled}
              onClick={secondary.onClick}
              sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '12px', py: 1.1, mt: 1 }}
            >
              {secondary.label}
            </Button>
            {secondary.hint ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, textAlign: 'center' }}>
                {secondary.hint}
              </Typography>
            ) : null}
          </>
        ) : null}
        {shortcuts?.length ? (
          <Box className="order-cart__shortcuts" aria-hidden="true">
            {shortcuts.map((shortcut) => (
              <span key={shortcut.key}><kbd>{shortcut.key}</kbd>{shortcut.label}</span>
            ))}
          </Box>
        ) : null}
        {draftHint && hasDraft ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, textAlign: 'center' }}>
            {draftHint}
          </Typography>
        ) : null}
      </Box>

      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)} aria-labelledby="clear-cart-title">
        <DialogTitle id="clear-cart-title">Limpar pedido?</DialogTitle>
        <DialogContent>
          <Typography>
            Os itens ainda não enviados serão descartados. Pedidos já enviados não são cancelados.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)}>Voltar</Button>
          <Button
            color="error"
            onClick={() => {
              setConfirmClear(false);
              onClear?.();
            }}
          >
            Limpar pedido
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
