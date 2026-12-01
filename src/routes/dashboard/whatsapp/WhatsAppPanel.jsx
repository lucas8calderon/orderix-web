import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  MenuItem,
  Skeleton,
  Switch,
  TextField,
  Tooltip,
} from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { PageTabs } from '../../../commons/components/PageTabs';
import {
  cancelWhatsAppMessage,
  connectWhatsApp,
  disconnectWhatsApp,
  getWhatsAppAutomations,
  getWhatsAppConnection,
  getWhatsAppContacts,
  getWhatsAppMessages,
  getWhatsAppNotifications,
  getWhatsAppOverview,
  getWhatsAppTemplates,
  refreshWhatsApp,
  restoreWhatsAppTemplate,
  saveWhatsAppTemplate,
  testWhatsAppConnection,
  testWhatsAppTemplate,
  updateWhatsAppAutomation,
  updateWhatsAppNotification,
  updateWhatsAppPolicy,
} from '../../../services/whatsappService';
import './WhatsAppPanel.css';

const TABS = [
  { value: 'overview', label: 'Visão geral' },
  { value: 'connection', label: 'Conexão' },
  { value: 'notifications', label: 'Notificações de pedidos' },
  { value: 'triggers', label: 'Gatilhos de vendas' },
  { value: 'contacts', label: 'Contatos' },
  { value: 'templates', label: 'Modelos' },
  { value: 'history', label: 'Histórico' },
];

const STATUS_LABEL = {
  NOT_CONNECTED: 'Não conectado',
  GENERATING_QR: 'Gerando QR Code',
  AWAITING_SCAN: 'Aguardando leitura',
  CONNECTING: 'Conectando',
  CONNECTED: 'Conectado',
  DISCONNECTED: 'Desconectado',
  ERROR: 'Erro de conexão',
};

const EVENT_LABEL = {
  ORDER_CONFIRMED: 'Pedido confirmado',
  ORDER_IN_PREPARATION: 'Pedido em produção',
  ORDER_READY_PICKUP: 'Pronto para retirada',
  ORDER_OUT_FOR_DELIVERY: 'Saiu para entrega',
  ORDER_DELIVERED: 'Pedido entregue',
  ORDER_CANCELLED: 'Pedido cancelado',
};

const TRIGGER_LABEL = {
  WEEKLY_REORDER: 'Recompra semanal',
  INACTIVE_7: 'Sem comprar há 7 dias',
  INACTIVE_14: 'Sem comprar há 14 dias',
  INACTIVE_30: 'Sem comprar há 30 dias',
};

const FILTERS = [
  ['all', 'Todos'],
  ['interacted', 'Já interagiram'],
  ['granted', 'Autorizados'],
  ['none', 'Sem autorização'],
  ['inactive7', 'Inativos 7 dias'],
  ['inactive14', 'Inativos 14 dias'],
  ['inactive30', 'Inativos 30 dias'],
  ['revoked', 'Cancelaram'],
];

const VARIABLES = ['cliente', 'loja', 'pedido', 'link_delivery', 'produto_favorito', 'dias_sem_comprar', 'total_pedidos', 'ticket_medio'];

function message(error, fallback) {
  return error?.response?.data?.message || fallback;
}

function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export default function WhatsAppPanel() {
  const [tab, setTab] = useState('overview');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  return (
    <section className="wa-panel">
      <header className="wa-heading">
        <div>
          <p className="wa-kicker">Comunicação</p>
          <h1>WhatsApp</h1>
        </div>
        <WhatsAppIcon className="wa-mark" />
      </header>
      {notice ? <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert> : null}
      {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
      <PageTabs id="whatsapp" label="WhatsApp" value={tab} onChange={setTab} tabs={TABS} />
      {tab === 'overview' && <Overview />}
      {tab === 'connection' && <Connection onNotice={setNotice} onError={setError} />}
      {tab === 'notifications' && <Notifications onError={setError} />}
      {tab === 'triggers' && <Triggers onNotice={setNotice} onError={setError} />}
      {tab === 'contacts' && <Contacts />}
      {tab === 'templates' && <Templates onNotice={setNotice} onError={setError} />}
      {tab === 'history' && <History onNotice={setNotice} onError={setError} />}
    </section>
  );
}

function Overview() {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState('7');
  useEffect(() => {
    let active = true;
    getWhatsAppOverview({ days: period }).then((response) => {
      if (active) setData(response.data);
    }).catch(() => {
      if (active) setData({ empty: true });
    });
    return () => { active = false; };
  }, [period]);
  if (!data) return <Skeleton variant="rounded" height={180} />;
  const max = Math.max(1, ...(data.series || []).map((item) => item.sent + item.failed));
  return (
    <div className="wa-stack">
      <div className="wa-toolbar">
        <TextField select size="small" label="Período" value={period} onChange={(event) => setPeriod(event.target.value)}>
          <MenuItem value="1">Hoje</MenuItem>
          <MenuItem value="7">Últimos 7 dias</MenuItem>
          <MenuItem value="30">Últimos 30 dias</MenuItem>
        </TextField>
        <Chip label={STATUS_LABEL[data.connection] || data.connection || 'Não conectado'} />
      </div>
      <dl className="wa-metrics">
        <div><dt>Contatos</dt><dd>{data.contacts || 0}</dd></div>
        <div><dt>Autorizados</dt><dd>{data.authorized || 0}</dd></div>
        <div><dt>Enviadas</dt><dd>{data.sent || 0}</dd></div>
        <div><dt>Entregues</dt><dd>{data.delivered || 0}</dd></div>
        <div><dt>Falhas</dt><dd>{data.failed || 0}</dd></div>
        <div><dt>Pedidos atribuídos</dt><dd>{data.recoveredOrders || 0}</dd></div>
      </dl>
      <p className="wa-note">Receita atribuída na janela de {data.attributionDays || 7} dias: {Number(data.attributedRevenue || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Esse valor não é receita incremental comprovada.</p>
      {(data.series || []).length === 0 ? <Empty text="Ainda não há envios neste período." /> : (
        <div className="wa-chart" aria-label="Desempenho das automações">
          {data.series.map((item) => (
            <div key={item.day} className="wa-bar" title={`${item.day}: ${item.sent} enviadas`}>
              <span style={{ height: `${Math.max(4, (item.sent / max) * 100)}%` }} />
            </div>
          ))}
        </div>
      )}
      <h2>Próximos envios</h2>
      {(data.upcoming || []).length === 0 ? <Empty text="Nenhum envio promocional agendado." /> : (
        <ul className="wa-list">
          {data.upcoming.map((item) => (
            <li key={item.id}><strong>{TRIGGER_LABEL[item.automationCode] || item.automationCode}</strong><span>{formatWhen(item.scheduledAt)}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Connection({ onNotice, onError }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getWhatsAppConnection().then((response) => setData(response.data)).catch((err) => onError(message(err, 'Não foi possível consultar a conexão.'))), [onError]);
  useEffect(() => { load(); }, [load]);
  const waiting = ['GENERATING_QR', 'AWAITING_SCAN', 'CONNECTING'].includes(data?.status);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => refreshWhatsApp().then((response) => setData(response.data)).catch(() => {}), 3000);
    return () => clearInterval(timer);
  }, [waiting]);
  const run = async (action, success) => {
    setBusy(true);
    onError('');
    try {
      const response = await action();
      setData(response.data);
      if (success) onNotice(success);
    } catch (err) {
      onError(message(err, 'A conexão não pôde ser atualizada.'));
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <Skeleton variant="rounded" height={220} />;
  const qrExpired = data.qrExpiresAt && new Date(data.qrExpiresAt).getTime() < Date.now();
  return (
    <div className="wa-stack">
      <p className="wa-status">{STATUS_LABEL[data.status] || data.status}</p>
      {data.dryRun ? <p className="wa-note">Modo simulado ligado: os gatilhos são calculados, mas nenhuma mensagem real sai.</p> : null}
      {data.status === 'CONNECTED' ? (
        <dl className="wa-metrics">
          <div><dt>Número</dt><dd>{data.phone || '—'}</dd></div>
          <div><dt>Perfil</dt><dd>{data.profileName || '—'}</dd></div>
          <div><dt>Conectado em</dt><dd>{formatWhen(data.connectedAt)}</dd></div>
          <div><dt>Última sincronização</dt><dd>{formatWhen(data.lastSyncAt)}</dd></div>
        </dl>
      ) : null}
      {data.qrCode ? <img className="wa-qr" alt="QR Code para conectar o WhatsApp" src={data.qrCode.startsWith('data:') ? data.qrCode : `data:image/png;base64,${data.qrCode}`} /> : null}
      {qrExpired && data.status === 'AWAITING_SCAN' ? <p className="wa-note">O QR Code expirou. Gere outro.</p> : null}
      {data.lastError ? <p className="wa-note">{data.lastError}</p> : null}
      <ol className="wa-steps">
        <li>Abra o WhatsApp no celular.</li>
        <li>Acesse Aparelhos conectados.</li>
        <li>Selecione Conectar um aparelho.</li>
        <li>Escaneie o QR Code.</li>
      </ol>
      <div className="wa-actions">
        <Button variant="contained" disabled={busy} onClick={() => run(connectWhatsApp)}>Conectar WhatsApp</Button>
        <Button disabled={busy || data.status === 'NOT_CONNECTED'} onClick={() => run(testWhatsAppConnection, 'Conexão consultada.')}>Testar conexão</Button>
        <Button disabled={busy || data.status === 'NOT_CONNECTED'} onClick={() => run(refreshWhatsApp)}>Reconectar</Button>
        <Button color="inherit" disabled={busy || data.status !== 'CONNECTED'} onClick={() => run(disconnectWhatsApp, 'WhatsApp desconectado.')}>Desconectar</Button>
      </div>
    </div>
  );
}

function Notifications({ onError }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    getWhatsAppNotifications().then((response) => setRows(response.data)).catch((err) => onError(message(err, 'Não foi possível carregar as notificações.')));
  }, [onError]);
  if (!rows) return <Skeleton variant="rounded" height={180} />;
  return (
    <div className="wa-stack">
      <p className="wa-note">As notificações de pedido só saem depois que o cliente já conversou com este WhatsApp. Uma falha de envio não altera o status do pedido.</p>
      <ul className="wa-list">
        {rows.map((row) => (
          <li key={row.eventCode}>
            <span>{EVENT_LABEL[row.eventCode] || row.eventCode}</span>
            <Switch checked={row.enabled} onChange={async (event) => {
              const enabled = event.target.checked;
              setRows((current) => current.map((item) => item.eventCode === row.eventCode ? { ...item, enabled } : item));
              try {
                await updateWhatsAppNotification(row.eventCode, enabled);
              } catch (err) {
                onError(message(err, 'Não foi possível salvar.'));
              }
            }} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Triggers({ onNotice, onError }) {
  const [data, setData] = useState(null);
  const load = useCallback(() => getWhatsAppAutomations().then((response) => setData(response.data)).catch((err) => onError(message(err, 'Não foi possível carregar os gatilhos.'))), [onError]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <Skeleton variant="rounded" height={220} />;
  const savePolicy = async (patch) => {
    try {
      await updateWhatsAppPolicy(patch);
      onNotice('Configuração salva.');
      load();
    } catch (err) {
      onError(message(err, 'Não foi possível salvar.'));
    }
  };
  return (
    <div className="wa-stack">
      <p className="wa-note">Os gatilhos começam desligados e valem para pedidos concluídos depois de serem ligados. Não há disparo retroativo.</p>
      <div className="wa-actions">
        <Tooltip title="Interrompe os envios promocionais desta loja e cancela os que ainda não saíram.">
          <Button onClick={() => savePolicy({ suspended: !data.suspended })}>{data.suspended ? 'Retomar automações' : 'Suspender automações'}</Button>
        </Tooltip>
        <Button onClick={() => savePolicy({ trackingButtonEnabled: !data.trackingButtonEnabled })}>
          {data.trackingButtonEnabled ? 'Ocultar botão no delivery' : 'Mostrar botão no delivery'}
        </Button>
      </div>
      <ul className="wa-list">
        {(data.items || []).map((item) => (
          <li key={item.code}>
            <div>
              <strong>{TRIGGER_LABEL[item.code] || item.code}</strong>
              {item.code === 'WEEKLY_REORDER' ? (
                <TextField
                  select
                  size="small"
                  label="Antecedência"
                  value={[15, 30, 60, 120, 180].includes(item.leadMinutes) ? item.leadMinutes : 60}
                  onChange={async (event) => {
                    try {
                      await updateWhatsAppAutomation(item.code, { leadMinutes: Number(event.target.value) });
                      load();
                    } catch (err) {
                      onError(message(err, 'Não foi possível atualizar a antecedência.'));
                    }
                  }}
                >
                  <MenuItem value={15}>15 minutos</MenuItem>
                  <MenuItem value={30}>30 minutos</MenuItem>
                  <MenuItem value={60}>1 hora</MenuItem>
                  <MenuItem value={120}>2 horas</MenuItem>
                  <MenuItem value={180}>3 horas</MenuItem>
                </TextField>
              ) : (
                <TextField
                  size="small"
                  type="time"
                  label="Horário de envio"
                  value={item.sendTime || '11:00'}
                  onChange={async (event) => {
                    try {
                      await updateWhatsAppAutomation(item.code, { sendTime: event.target.value });
                      load();
                    } catch (err) {
                      onError(message(err, 'Não foi possível atualizar o horário.'));
                    }
                  }}
                />
              )}
            </div>
            <Switch checked={item.enabled} onChange={async (event) => {
              try {
                await updateWhatsAppAutomation(item.code, { enabled: event.target.checked });
                load();
              } catch (err) {
                onError(message(err, 'Não foi possível atualizar o gatilho.'));
              }
            }} />
          </li>
        ))}
      </ul>
      <h2>Simulação</h2>
      <p className="wa-note">Exemplo de um cliente que compra terça às 18h. Não usa dados reais da base.</p>
      <ul className="wa-list">
        {(data.preview || []).map((item) => (
          <li key={item.code}><span>{TRIGGER_LABEL[item.code] || item.code}</span><span>{formatWhen(item.exampleAt)}</span></li>
        ))}
      </ul>
    </div>
  );
}

function Contacts() {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  useEffect(() => {
    setData(null);
    getWhatsAppContacts({ filter, page }).then((response) => setData(response.data)).catch(() => setData({ items: [], total: 0 }));
  }, [filter, page]);
  return (
    <div className="wa-stack">
      <div className="wa-toolbar">
        {FILTERS.map(([value, label]) => (
          <button key={value} type="button" className={value === filter ? 'is-active' : ''} onClick={() => { setPage(0); setFilter(value); }}>{label}</button>
        ))}
      </div>
      {!data ? <Skeleton variant="rounded" height={160} /> : (data.items || []).length === 0 ? <Empty text="Nenhum contato neste filtro." /> : (
        <ul className="wa-list">
          {data.items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.name || 'Sem nome'}</strong>
                <span>
                  {item.phone}
                  {' · '}
                  {item.promoStatus === 'GRANTED' ? 'Autorizado' : item.promoStatus === 'REVOKED' ? 'Cancelou' : 'Sem oferta'}
                  {item.completedOrders != null ? ` · ${item.completedOrders} pedidos` : ''}
                  {item.averageTicket != null ? ` · ticket ${item.averageTicket}` : ''}
                  {item.habitualWeekday ? ` · costuma pedir ${item.habitualWeekday}` : ''}
                  {item.habitualTime ? ` às ${item.habitualTime}` : ''}
                  {item.favoriteProduct ? ` · mais pedido: ${item.favoriteProduct}` : ''}
                  {item.lastInboundAt ? ' · já falou no WhatsApp' : ''}
                </span>
              </div>
              <span>{item.daysWithoutPurchase == null ? 'Sem compra' : `${item.daysWithoutPurchase} dias`}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="wa-actions">
        <Button disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Anterior</Button>
        <Button disabled={!data || (page + 1) * 20 >= data.total} onClick={() => setPage((current) => current + 1)}>Próxima</Button>
      </div>
    </div>
  );
}

function Templates({ onNotice, onError }) {
  const [rows, setRows] = useState(null);
  const [selected, setSelected] = useState('');
  const [body, setBody] = useState('');
  const [phone, setPhone] = useState('');
  useEffect(() => {
    getWhatsAppTemplates().then((response) => {
      setRows(response.data);
      if (response.data[0]) {
        setSelected(response.data[0].code);
        setBody(response.data[0].body);
      }
    }).catch((err) => onError(message(err, 'Não foi possível carregar os modelos.')));
  }, [onError]);
  const current = useMemo(() => (rows || []).find((row) => row.code === selected), [rows, selected]);
  if (!rows) return <Skeleton variant="rounded" height={220} />;
  return (
    <div className="wa-editor">
      <TextField select size="small" label="Modelo" value={selected} onChange={(event) => {
        const next = rows.find((row) => row.code === event.target.value);
        setSelected(event.target.value);
        setBody(next?.body || '');
      }}>
        {rows.map((row) => <MenuItem key={row.code} value={row.code}>{TRIGGER_LABEL[row.code] || EVENT_LABEL[row.code] || row.code}</MenuItem>)}
      </TextField>
      <div className="wa-variables">
        {VARIABLES.map((name) => (
          <button key={name} type="button" onClick={() => setBody((currentBody) => `${currentBody}{${name}}`)}>{`{${name}}`}</button>
        ))}
      </div>
      <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} aria-label="Texto da mensagem" />
      <p className="wa-note">{body.length}/1000</p>
      <div className="wa-preview"><strong>Prévia</strong><p>{current?.preview || body}</p></div>
      <div className="wa-actions">
        <Button variant="contained" onClick={async () => {
          try {
            await saveWhatsAppTemplate(selected, body);
            onNotice('Modelo salvo.');
          } catch (err) {
            onError(message(err, 'Não foi possível salvar o modelo.'));
          }
        }}>Salvar</Button>
        <Button onClick={async () => {
          try {
            await restoreWhatsAppTemplate(selected);
            const response = await getWhatsAppTemplates();
            setRows(response.data);
            const next = response.data.find((row) => row.code === selected);
            setBody(next?.body || '');
          } catch (err) {
            onError(message(err, 'Não foi possível restaurar.'));
          }
        }}>Restaurar padrão</Button>
      </div>
      <TextField size="small" label="Número autorizado para teste" value={phone} onChange={(event) => setPhone(event.target.value)} />
      <Button onClick={async () => {
        try {
          await testWhatsAppTemplate(selected, phone);
          onNotice('Teste agendado para um número autorizado.');
        } catch (err) {
          onError(message(err, 'O teste não foi agendado.'));
        }
      }}>Testar mensagem</Button>
    </div>
  );
}

function History({ onNotice, onError }) {
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => {
    getWhatsAppMessages({ status: status || undefined, kind: kind || undefined }).then((response) => setData(response.data)).catch(() => setData({ items: [] }));
  }, [status, kind]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="wa-stack">
      <div className="wa-toolbar">
        <TextField select size="small" label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <MenuItem value="">Todos</MenuItem>
          {['SCHEDULED', 'SENT', 'DELIVERED', 'FAILED', 'CANCELLED', 'SUPPRESSED', 'EXPIRED', 'UNKNOWN'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Tipo" value={kind} onChange={(event) => setKind(event.target.value)}>
          <MenuItem value="">Todos</MenuItem>
          <MenuItem value="TRANSACTIONAL">Pedido</MenuItem>
          <MenuItem value="PROMOTIONAL">Promocional</MenuItem>
        </TextField>
      </div>
      {!data ? <Skeleton variant="rounded" height={160} /> : (data.items || []).length === 0 ? <Empty text="Nenhum envio encontrado." /> : (
        <ul className="wa-list">
          {data.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="wa-row-button" onClick={() => setOpen(item)}>
                <strong>{item.phone}</strong>
                <span>{item.kind === 'PROMOTIONAL' ? 'Promocional' : 'Pedido'} · {item.status}</span>
              </button>
              <span>{formatWhen(item.sentAt || item.scheduledAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="wa-detail">
          <p>{open.body || 'Conteúdo indisponível.'}</p>
          {open.failureReason ? <p className="wa-note">{open.failureReason}</p> : null}
          {open.kind === 'PROMOTIONAL' && (open.status === 'SCHEDULED' || open.status === 'RETRY_PENDING') ? (
            <Button onClick={async () => {
              try {
                await cancelWhatsAppMessage(open.id);
                setOpen(null);
                onNotice('Envio cancelado.');
                load();
              } catch (err) {
                onError(message(err, 'Não foi possível cancelar.'));
              }
            }}>Cancelar envio</Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Empty({ text }) {
  return <p className="wa-empty">{text}</p>;
}
