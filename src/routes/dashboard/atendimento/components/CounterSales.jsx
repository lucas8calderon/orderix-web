import { useEffect, useState } from 'react';
import { Alert, Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { isBlockingDialogOpen } from '../../../../commons/dom/isBlockingDialogOpen';
import { CounterPos } from '../pos/CounterPos';
import { OpenCounterOrders } from '../pos/OpenCounterOrders';

export { isOpenCounterOrder } from '../pos/counterOrders';

function ModeToggle({ mode, onChange, openCount }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={mode}
      onChange={(_event, value) => {
        if (value) onChange(value);
      }}
      aria-label="Balcão"
      className="counter-mode-toggle"
    >
      <ToggleButton value="sale" aria-keyshortcuts="F2">Nova venda</ToggleButton>
      <ToggleButton value="orders" aria-keyshortcuts="F4">
        Pedidos abertos
        {openCount > 0 ? <Box component="span" className="counter-mode-toggle__count">{openCount}</Box> : null}
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

export function CounterSales({ onOpenAccount, onCountChange, floorVersion = 0, active = true, cashClosed = false, cashBlocked = false, cashOpenedAt = null, openOrdersToken = 0 }) {
  const [mode, setMode] = useState('sale');
  const [openCount, setOpenCount] = useState(0);
  const [sentVersion, setSentVersion] = useState(0);

  useEffect(() => {
    if (openOrdersToken > 0) setMode('orders');
  }, [openOrdersToken]);

  // F2: nova venda (e foco na busca). F4: pedidos abertos. Só com o balcão na tela e sem diálogo aberto.
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key !== 'F2' && event.key !== 'F4') return;
      if (isBlockingDialogOpen()) return;
      event.preventDefault();
      if (event.key === 'F4') {
        setMode('orders');
        return;
      }
      setMode('sale');
      window.requestAnimationFrame(() => {
        const search = document.querySelector('.counter-sales .counter-pos__search input');
        search?.focus();
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const handleCount = (count) => {
    setOpenCount(count);
    onCountChange?.(count);
  };

  const toggle = <ModeToggle mode={mode} onChange={setMode} openCount={openCount} />;

  return (
    <Box className="counter-sales">
      {cashClosed && !cashBlocked ? (
        <Alert severity="info" className="counter-sales__notice">
          O caixa está fechado. Abra o caixa no topo da tela para as vendas entrarem no controle do dia.
        </Alert>
      ) : null}
      <div hidden={mode !== 'sale'} className="counter-sales__panel">
        <CounterPos
          active={active && mode === 'sale'}
          launchBlocked={cashBlocked}
          floorVersion={floorVersion}
          onOpenAccount={onOpenAccount}
          onSent={() => setSentVersion((version) => version + 1)}
          toolbarAddon={toggle}
        />
      </div>
      <div hidden={mode !== 'orders'} className="counter-sales__panel counter-sales__panel--orders">
        <Box className="counter-sales__toolbar">{toggle}</Box>
        <Box className="counter-sales__orders">
          <OpenCounterOrders
            visible
            cashOpenedAt={cashOpenedAt}
            floorVersion={floorVersion + sentVersion}
            onCountChange={handleCount}
            onOpenAccount={onOpenAccount}
          />
        </Box>
      </div>
    </Box>
  );
}
