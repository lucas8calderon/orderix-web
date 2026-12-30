import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import WhatsAppModuleOffer from './WhatsAppModuleOffer';
import './WhatsAppPanel.css';

const TABS = [
  { value: 'overview', label: 'Visão geral' },
  { value: 'connection', label: 'Conexão' },
  { value: 'autoReply', label: 'Resposta automática' },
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

const AUTO_REPLY = 'AUTO_REPLY';
const ORDER_REMINDER = 'ORDER_REMINDER';
const CLOSED_NOTE = 'No momento estamos fechados, mas você já pode conferir o cardápio.';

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

const VARIABLES = ['cliente', 'loja', 'pedido', 'link_delivery', 'produto_favorito', 'dias_sem_comprar', 'total_pedidos', 'ticket_medio', 'beneficios'];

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
  const [templateCode, setTemplateCode] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  // null = consultando; false = módulo não liberado (mostra a apresentação no lugar das abas).
  const [available, setAvailable] = useState(null);

  useEffect(() => {
    let active = true;
    getWhatsAppConnection()
      .then((response) => { if (active) setAvailable(response.data?.integrationEnabled !== false); })
      .catch(() => { if (active) setAvailable(true); });
    return () => { active = false; };
  }, []);

  if (available === false) {
    return (
      <section className="wa-panel">
        <header className="wa-heading">
          <div>
            <p className="wa-kicker">Comunicação</p>
            <h1>WhatsApp</h1>
          </div>
          <WhatsAppIcon className="wa-mark" />
        </header>
        <WhatsAppModuleOffer />
      </section>
    );
  }

  if (available === null) {
    return <section className="wa-panel"><Skeleton variant="rounded" height={260} /></section>;
  }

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
      <PageTabs id="whatsapp" label="WhatsApp" value={tab} onChange={(next) => { setTemplateCode(''); setTab(next); }} tabs={TABS} />
      {tab === 'overview' && <Overview />}
      {tab === 'connection' && <Connection onNotice={setNotice} onError={setError} />}
      {tab === 'autoReply' && <AutoReply onError={setError} onEdit={(code) => { setTemplateCode(code); setTab('templates'); }} />}
      {tab === 'notifications' && <Notifications onError={setError} />}
      {tab === 'triggers' && <Triggers onNotice={setNotice} onError={setError} />}
      {tab === 'contacts' && <Contacts />}
      {tab === 'templates' && <Templates initialCode={templateCode} onNotice={setNotice} onError={setError} />}
      {tab === 'history' && <History onNotice={setNotice} onError={setError} />}
    </section>
  );
}

function isoDay(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function money(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function Overview() {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState('7');
  const [range, setRange] = useState(() => ({ from: isoDay(-6), to: isoDay(0) }));
  const params = useMemo(() => (period === 'custom' ? { from: range.from, to: range.to } : { days: period }), [period, range]);
  useEffect(() => {
    let active = true;
    if (period === 'custom' && (!range.from || !range.to || range.from > range.to)) return undefined;
    setData(null);
    getWhatsAppOverview(params).then((response) => {
      if (active) setData(response.data);
    }).catch(() => {
      if (active) setData({ empty: true });
    });
    return () => { active = false; };
  }, [params, period, range]);
  const periodField = (
    <TextField select size="small" label="Período" value={period} onChange={(event) => setPeriod(event.target.value)}>
      <MenuItem value="1">Hoje</MenuItem>
      <MenuItem value="7">Últimos 7 dias</MenuItem>
      <MenuItem value="30">Últimos 30 dias</MenuItem>
      <MenuItem value="custom">Período personalizado</MenuItem>
    </TextField>
  );
  if (!data) return <div className="wa-stack"><div className="wa-toolbar">{periodField}</div><Skeleton variant="rounded" height={180} /></div>;
  const series = data.series || [];
  const hasSends = series.some((item) => item.sent + item.failed > 0);
  const max = Math.max(1, ...series.map((item) => item.sent + item.failed));
  return (
    <div className="wa-stack">
      <div className="wa-toolbar">
        {periodField}
        {period === 'custom' ? (
          <>
            <TextField size="small" type="date" label="De" InputLabelProps={{ shrink: true }} value={range.from}
              onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} />
            <TextField size="small" type="date" label="Até" InputLabelProps={{ shrink: true }} value={range.to}
              onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} />
          </>
        ) : null}
        <Chip className={data.connection === 'CONNECTED' ? 'wa-chip-ok' : ''} label={STATUS_LABEL[data.connection] || data.connection || 'Não conectado'} />
      </div>
      {data.dryRun ? <p className="wa-note">Modo simulado: as mensagens são calculadas e registradas, mas nenhuma sai de verdade. Os números abaixo contam só envios reais.</p> : null}
      <dl className="wa-metrics">
        <div><dt>Contatos</dt><dd>{data.contacts || 0}</dd></div>
        <div><dt>Autorizados</dt><dd>{data.authorized || 0}</dd></div>
        <div><dt>Enviadas</dt><dd>{data.sent || 0}</dd></div>
        <div><dt>Entregues</dt><dd>{data.delivered || 0}</dd></div>
        <div><dt>Falhas</dt><dd>{data.failed || 0}</dd></div>
        <div><dt>Próximos envios</dt><dd>{(data.upcoming || []).length}</dd></div>
        <div><dt>Clientes recuperados</dt><dd>{data.recoveredCustomers || 0}</dd></div>
        <div><dt>Pedidos atribuídos</dt><dd>{data.recoveredOrders || 0}</dd></div>
        <div>
          <dt>
            <Tooltip title={`Pedidos feitos pelo link de uma mensagem em até ${data.attributionDays || 7} dias. Cada compra conta para uma campanha só. Não é receita incremental comprovada: parte desses clientes compraria de qualquer jeito.`}>
              <span>Receita atribuída</span>
            </Tooltip>
          </dt>
          <dd>{money(data.attributedRevenue)}</dd>
        </div>
      </dl>
      {!hasSends ? <Empty text="Ainda não há envios neste período." /> : (
        <div className="wa-chart" role="img" aria-label="Envios por dia: enviadas e falhas">
          {series.map((item) => (
            <div key={item.day} className="wa-bar" title={`${item.day}: ${item.sent} enviadas, ${item.failed} falhas`}>
              <span style={{ height: `${(item.sent / max) * 100}%` }} />
              {item.failed ? <span className="is-failed" style={{ height: `${(item.failed / max) * 100}%` }} /> : null}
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

function AutoReply({ onError, onEdit }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([getWhatsAppNotifications(), getWhatsAppTemplates()])
      .then(([settings, templates]) => {
        if (!active) return;
        const read = (code) => {
          const setting = settings.data.find((row) => row.eventCode === code);
          const template = templates.data.find((row) => row.code === code);
          return setting && template ? { enabled: Boolean(setting.enabled), body: template.body || '' } : null;
        };
        setData({ [AUTO_REPLY]: read(AUTO_REPLY), [ORDER_REMINDER]: read(ORDER_REMINDER) });
      })
      .catch((err) => { if (active) onError(message(err, 'Não foi possível carregar a resposta automática.')); });
    return () => { active = false; };
  }, [onError]);
  if (!data) return <Skeleton variant="rounded" height={220} />;
  const reply = data[AUTO_REPLY];
  const reminder = data[ORDER_REMINDER];
  if (!reply) return <Alert severity="info">A resposta automática ainda não está disponível para esta loja.</Alert>;
  const change = (code) => (enabled) => setData((current) => ({ ...current, [code]: { ...current[code], enabled } }));
  return (
    <div className="wa-stack">
      <AutoMessage code={AUTO_REPLY} data={reply} onChange={change(AUTO_REPLY)} onError={onError} onEdit={onEdit}
        title="Responder com o link do delivery"
        description="Quem mandar mensagem para a loja recebe o link do cardápio em poucos segundos."
        tip="Se o WhatsApp Business do celular tiver mensagem de saudação ou de ausência ligada, desligue para o cliente não receber duas respostas."
        rulesTitle="Quando a resposta não sai"
        rules={[
          'O cliente já recebeu essa resposta nas últimas 12 horas.',
          'Alguém da loja escreveu para ele nas últimas 12 horas.',
          'Ele tem pedido em andamento ou recebeu um aviso de pedido há menos de 2 horas.',
          'Ele mandou só áudio, foto, figurinha ou reação, ou pediu para SAIR.',
          'O delivery da loja está desligado.',
        ]}
        note={`Com a loja fechada, a resposta sai com o link e termina com: “${CLOSED_NOTE}”`} />
      {reminder ? (
        <AutoMessage code={ORDER_REMINDER} data={reminder} onChange={change(ORDER_REMINDER)} onError={onError} onEdit={onEdit}
          title="Lembrar quem não fez o pedido"
          description="15 minutos depois do link, quem ainda não pediu recebe um lembrete para finalizar a compra."
          tip={reply.enabled ? '' : 'O lembrete só sai depois da resposta com o link. Ligue também a opção de cima.'}
          rulesTitle="Quando o lembrete não sai"
          rules={[
            'O cliente fez qualquer pedido depois do link, mesmo que ainda não tenha pago.',
            'Alguém da loja escreveu para ele depois do link.',
            'Ele já recebeu um lembrete nas últimas 24 horas ou pediu para SAIR.',
            'A loja fechou ou o delivery foi desligado.',
          ]}
          note="{beneficios} fala de descontos só com a Primeira Compra ativa e para quem nunca comprou, e de selos só com o Fideliza ligado. O pedido é reconhecido pelo telefone: se o cliente comprar com outro número, o lembrete sai mesmo assim." />
      ) : null}
    </div>
  );
}

function AutoMessage({ code, data, title, description, tip, rulesTitle, rules, note, onChange, onError, onEdit }) {
  const [saving, setSaving] = useState(false);
  const toggle = async (enabled) => {
    setSaving(true);
    onChange(enabled);
    try {
      await updateWhatsAppNotification(code, enabled);
    } catch (err) {
      onChange(!enabled);
      onError(message(err, 'Não foi possível salvar.'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="wa-stack wa-auto-message" aria-label={title}>
      <ul className="wa-list">
        <li>
          <div>
            <strong>{title}</strong>
            <span>{description}</span>
          </div>
          <Switch checked={data.enabled} disabled={saving} inputProps={{ 'aria-label': title }}
            onChange={(event) => toggle(event.target.checked)} />
        </li>
      </ul>
      {!data.body.includes('{link_delivery}') ? <Alert severity="warning">O texto está sem o link. Inclua {'{link_delivery}'} para o cliente conseguir pedir.</Alert> : null}
      {data.enabled && tip ? <Alert severity="info">{tip}</Alert> : null}
      <div className="wa-editor-grid">
        <div className="wa-stack">
          <h2 className="wa-rules-title">{rulesTitle}</h2>
          <ul className="wa-rules">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
          <p className="wa-note">{note}</p>
          <div className="wa-actions"><Button variant="outlined" onClick={() => onEdit(code)}>Editar texto</Button></div>
        </div>
        <div className="wa-phone" aria-label="Prévia no WhatsApp">
          <div className="wa-bubble">{renderSample(data.body)}<span className="wa-bubble-time">18:02</span></div>
          <p className="wa-note">Prévia com dados fictícios.</p>
        </div>
      </div>
    </section>
  );
}

function Notifications({ onError }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    getWhatsAppNotifications().then((response) => setRows(response.data.filter((row) => ![AUTO_REPLY, ORDER_REMINDER].includes(row.eventCode)))).catch((err) => onError(message(err, 'Não foi possível carregar as notificações.')));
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

const LEAD_OPTIONS = [15, 30, 60, 120, 180];
const WEEKDAYS = [['1', 'Seg'], ['2', 'Ter'], ['3', 'Qua'], ['4', 'Qui'], ['5', 'Sex'], ['6', 'Sáb'], ['7', 'Dom']];

function NumberSetting({ label, value, min, max, suffix, tooltip, onSave }) {
  const [draft, setDraft] = useState(String(value ?? ''));
  useEffect(() => { setDraft(String(value ?? '')); }, [value]);
  const commit = () => {
    const number = Number(draft);
    if (!Number.isInteger(number) || number < min || number > max) {
      setDraft(String(value ?? ''));
      return;
    }
    if (number !== value) onSave(number);
  };
  const field = (
    <TextField size="small" type="number" label={label} value={draft} onChange={(event) => setDraft(event.target.value)}
      onBlur={commit} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
      inputProps={{ min, max }} InputProps={suffix ? { endAdornment: <span className="wa-suffix">{suffix}</span> } : undefined} />
  );
  return tooltip ? <Tooltip title={tooltip}>{field}</Tooltip> : field;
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
  const saveAutomation = async (code, patch, fallback) => {
    try {
      await updateWhatsAppAutomation(code, patch);
      load();
    } catch (err) {
      onError(message(err, fallback));
    }
  };
  const weekdays = String(data.allowedWeekdays || '1,2,3,4,5,6,7').split(',').filter(Boolean);
  const toggleWeekday = (day) => {
    const next = weekdays.includes(day) ? weekdays.filter((item) => item !== day) : [...weekdays, day];
    if (next.length === 0) return;
    savePolicy({ allowedWeekdays: next.sort().join(',') });
  };
  return (
    <div className="wa-stack">
      <p className="wa-note">Os gatilhos começam desligados e valem para pedidos concluídos depois de serem ligados. Não há disparo retroativo. Só recebem clientes que viram o aviso de ofertas ao pedir, não responderam SAIR e já conversaram com este WhatsApp.</p>
      <div className="wa-actions">
        <Tooltip title="Interrompe os envios promocionais desta loja e cancela os que ainda não saíram.">
          <Button color={data.suspended ? 'primary' : 'inherit'} onClick={() => savePolicy({ suspended: !data.suspended })}>{data.suspended ? 'Retomar automações' : 'Suspender automações'}</Button>
        </Tooltip>
        <Tooltip title="Botão “Acompanhar pedido pelo WhatsApp” na tela do pedido do delivery.">
          <Button onClick={() => savePolicy({ trackingButtonEnabled: !data.trackingButtonEnabled })}>
            {data.trackingButtonEnabled ? 'Ocultar botão no delivery' : 'Mostrar botão no delivery'}
          </Button>
        </Tooltip>
      </div>
      {data.suspended ? <Alert severity="warning">Automações suspensas nesta loja. Nenhuma mensagem promocional sai até retomar.</Alert> : null}
      <ul className="wa-list">
        {(data.items || []).map((item) => {
          const custom = item.code === 'WEEKLY_REORDER' && !LEAD_OPTIONS.includes(item.leadMinutes);
          return (
            <li key={item.code} className="wa-trigger">
              <div className="wa-trigger-main">
                <strong>{TRIGGER_LABEL[item.code] || item.code}</strong>
                <div className="wa-trigger-fields">
                  {item.code === 'WEEKLY_REORDER' ? (
                    <>
                      <TextField select size="small" label="Antecedência" value={custom ? 'custom' : item.leadMinutes ?? 60}
                        onChange={(event) => {
                          if (event.target.value === 'custom') {
                            setData((current) => ({ ...current, items: current.items.map((row) => (row.code === item.code ? { ...row, leadMinutes: 45 } : row)) }));
                            return;
                          }
                          saveAutomation(item.code, { leadMinutes: Number(event.target.value) }, 'Não foi possível atualizar a antecedência.');
                        }}>
                        <MenuItem value={15}>15 minutos</MenuItem>
                        <MenuItem value={30}>30 minutos</MenuItem>
                        <MenuItem value={60}>1 hora</MenuItem>
                        <MenuItem value={120}>2 horas</MenuItem>
                        <MenuItem value={180}>3 horas</MenuItem>
                        <MenuItem value="custom">Personalizado</MenuItem>
                      </TextField>
                      {custom ? (
                        <NumberSetting label="Minutos antes" value={item.leadMinutes} min={0} max={1440}
                          onSave={(value) => saveAutomation(item.code, { leadMinutes: value }, 'Antecedência inválida.')} />
                      ) : null}
                    </>
                  ) : (
                    <>
                      <NumberSetting label="Dias sem comprar" value={item.inactivityDays} min={3} max={90} suffix="dias"
                        tooltip="Ao mudar os dias, revise o texto do modelo, que cita o tempo sem comprar."
                        onSave={(value) => saveAutomation(item.code, { inactivityDays: value }, 'Dias de inatividade inválidos.')} />
                      <TextField size="small" type="time" label="Horário de envio" InputLabelProps={{ shrink: true }} value={item.sendTime || '11:00'}
                        onChange={(event) => saveAutomation(item.code, { sendTime: event.target.value }, 'Não foi possível atualizar o horário.')} />
                    </>
                  )}
                </div>
              </div>
              <Switch checked={item.enabled} inputProps={{ 'aria-label': `Ativar ${TRIGGER_LABEL[item.code] || item.code}` }}
                onChange={(event) => saveAutomation(item.code, { enabled: event.target.checked }, 'Não foi possível atualizar o gatilho.')} />
            </li>
          );
        })}
      </ul>

      <h2>Limites e horários</h2>
      <div className="wa-policy">
        <NumberSetting label="Intervalo mínimo" value={data.minIntervalHours} min={1} max={168} suffix="horas"
          tooltip="Tempo mínimo entre duas mensagens promocionais para o mesmo cliente."
          onSave={(value) => savePolicy({ minIntervalHours: value })} />
        <NumberSetting label="Máximo por dia" value={data.dailyLimit} min={1} max={5}
          onSave={(value) => savePolicy({ dailyLimit: value })} />
        <NumberSetting label="Máximo por semana" value={data.weeklyLimit} min={1} max={10}
          onSave={(value) => savePolicy({ weeklyLimit: value })} />
        <label className="wa-inline">
          <Switch checked={data.respectBusinessHours !== false} onChange={(event) => savePolicy({ respectBusinessHours: event.target.checked })} />
          <Tooltip title="Com a loja fechada no horário calculado, a mensagem vai para a abertura do mesmo dia, sem passar do horário em que o cliente costuma pedir. Se não abrir a tempo, ela não sai.">
            <span>Respeitar horário de funcionamento</span>
          </Tooltip>
        </label>
      </div>
      <div className="wa-toolbar" role="group" aria-label="Dias da semana permitidos">
        {WEEKDAYS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={weekdays.includes(value)} className={weekdays.includes(value) ? 'is-active' : ''} onClick={() => toggleWeekday(value)}>{label}</button>
        ))}
      </div>
      <p className="wa-note">Os limites são uma regra de experiência do cliente, não uma garantia contra restrições do WhatsApp. Quando dois gatilhos caem no mesmo dia, só o mais relevante sai (recompra semanal, depois 7, 14 e 30 dias).</p>

      <h2>Simulação</h2>
      <p className="wa-note">Exemplo de um cliente que comprou terça às 18h. Não usa dados reais da base.</p>
      <ul className="wa-list">
        {(data.preview || []).map((item) => (
          <li key={item.code}><span>{TRIGGER_LABEL[item.code] || item.code}</span><span>{formatWhen(item.exampleAt)}</span></li>
        ))}
      </ul>
    </div>
  );
}

const PROMO_LABEL = { GRANTED: 'Autorizado', REVOKED: 'Cancelou', NONE: 'Sem autorização' };

function Contacts() {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => { setPage(0); setQuery(search.trim()); }, 350);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let active = true;
    setData(null);
    getWhatsAppContacts({ filter, page, q: query || undefined })
      .then((response) => { if (active) setData(response.data); })
      .catch(() => { if (active) setData({ items: [], total: 0 }); });
    return () => { active = false; };
  }, [filter, page, query]);
  return (
    <div className="wa-stack">
      <TextField size="small" label="Buscar por nome ou telefone" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="wa-toolbar">
        {FILTERS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={value === filter} className={value === filter ? 'is-active' : ''} onClick={() => { setPage(0); setFilter(value); }}>{label}</button>
        ))}
      </div>
      {!data ? <Skeleton variant="rounded" height={160} /> : (data.items || []).length === 0 ? <Empty text="Nenhum contato neste filtro." /> : (
        <ul className="wa-list wa-contacts">
          {data.items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.name || 'Sem nome'}</strong>
                <span>{item.phone} · <span className={item.promoStatus === 'GRANTED' ? 'wa-ok' : ''}>{PROMO_LABEL[item.promoStatus] || 'Sem autorização'}</span></span>
                <dl className="wa-facts">
                  <div><dt>Última compra</dt><dd>{item.lastPurchaseAt ? `${formatWhen(item.lastPurchaseAt)} · ${item.daysWithoutPurchase} dias` : '—'}</dd></div>
                  <div><dt>Pedidos</dt><dd>{item.completedOrders ?? 0}</dd></div>
                  <div><dt>Total gasto</dt><dd>{item.totalSpent != null ? money(item.totalSpent) : '—'}</dd></div>
                  <div><dt>Ticket médio</dt><dd>{item.averageTicket != null ? money(item.averageTicket) : '—'}</dd></div>
                  <div><dt>Costuma pedir</dt><dd>{item.habitualWeekday ? `${item.habitualWeekday}${item.habitualTime ? ` às ${item.habitualTime}` : ''}` : '—'}</dd></div>
                  <div><dt>Mais pedido</dt><dd>{item.favoriteProduct || '—'}</dd></div>
                  <div><dt>WhatsApp</dt><dd>{item.firstInboundAt ? `${formatWhen(item.firstInboundAt)} a ${formatWhen(item.lastInboundAt)}` : 'Ainda não conversou'}</dd></div>
                  <div><dt>Última oferta</dt><dd>{formatWhen(item.lastPromoAt)}</dd></div>
                  <div><dt>Próxima automação</dt><dd>{formatWhen(item.nextAutomationAt)}</dd></div>
                </dl>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} total={data?.total} onPage={setPage} />
    </div>
  );
}

function Pager({ page, total, onPage }) {
  if (!total || total <= 20) return null;
  return (
    <div className="wa-actions">
      <Button disabled={page === 0} onClick={() => onPage(page - 1)}>Anterior</Button>
      <span className="wa-note">{page * 20 + 1}–{Math.min(total, (page + 1) * 20)} de {total}</span>
      <Button disabled={(page + 1) * 20 >= total} onClick={() => onPage(page + 1)}>Próxima</Button>
    </div>
  );
}

const SAMPLE = {
  cliente: 'Ana', loja: 'Sua loja', pedido: '1042', link_delivery: 'https://www.weper.com.br/delivery/sua-loja',
  produto_favorito: 'Açaí 500 ml', dias_sem_comprar: '7', total_pedidos: '4', ticket_medio: 'R$ 42,00',
  beneficios: 'Finalize sua compra agora e ganhe descontos e selos exclusivos! 🎁',
};

export function renderSample(body) {
  return String(body || '').replace(/\{([a-z0-9_]+)\}/g, (match, name) => (SAMPLE[name] ? SAMPLE[name] : match));
}

export function unknownVariables(body) {
  return [...String(body || '').matchAll(/\{([a-z0-9_]+)\}/g)].map((match) => match[1]).filter((name) => !VARIABLES.includes(name));
}

function Templates({ initialCode, onNotice, onError }) {
  const [rows, setRows] = useState(null);
  const [selected, setSelected] = useState('');
  const [body, setBody] = useState('');
  const [phone, setPhone] = useState('');
  const editor = useRef(null);
  useEffect(() => {
    getWhatsAppTemplates().then((response) => {
      setRows(response.data);
      const first = response.data.find((row) => row.code === initialCode) || response.data[0];
      if (first) {
        setSelected(first.code);
        setBody(first.body);
      }
    }).catch((err) => onError(message(err, 'Não foi possível carregar os modelos.')));
  }, [onError, initialCode]);
  const current = useMemo(() => (rows || []).find((row) => row.code === selected), [rows, selected]);
  if (!rows) return <Skeleton variant="rounded" height={220} />;
  const promotional = current?.kind === 'PROMOTIONAL';
  const unknown = unknownVariables(body);
  const missingOptOut = promotional && !body.toUpperCase().includes('SAIR');
  const insert = (name) => {
    const token = `{${name}}`;
    const field = editor.current;
    if (!field) {
      setBody((value) => `${value}${token}`);
      return;
    }
    const start = field.selectionStart ?? body.length;
    const end = field.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${token}${body.slice(end)}`.slice(0, 1000);
    setBody(next);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + token.length, start + token.length);
    });
  };
  return (
    <div className="wa-editor">
      <TextField select size="small" label="Modelo" value={selected} onChange={(event) => {
        const next = rows.find((row) => row.code === event.target.value);
        setSelected(event.target.value);
        setBody(next?.body || '');
      }}>
        {rows.map((row) => <MenuItem key={row.code} value={row.code}>{TRIGGER_LABEL[row.code] || EVENT_LABEL[row.code] || TEMPLATE_LABEL[row.code] || row.code}</MenuItem>)}
      </TextField>
      <div className="wa-editor-grid">
        <div className="wa-stack">
          <div className="wa-variables" aria-label="Inserir variável">
            {VARIABLES.filter((name) => (name !== 'pedido' || EVENT_LABEL[selected]) && (name !== 'beneficios' || selected === ORDER_REMINDER)).map((name) => (
              <button key={name} type="button" onClick={() => insert(name)}>{`{${name}}`}</button>
            ))}
          </div>
          <textarea ref={editor} value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} aria-label="Texto da mensagem" />
          <p className="wa-note">{body.length}/1000{promotional ? ' · promocional: mantenha a instrução para responder SAIR' : ''}</p>
          {unknown.length ? <Alert severity="warning">Variável que não existe: {unknown.map((name) => `{${name}}`).join(', ')}. Ela não pode ser salva.</Alert> : null}
          {missingOptOut ? <Alert severity="warning">Mensagem promocional precisa dizer como parar de receber (responda SAIR).</Alert> : null}
        </div>
        <div className="wa-phone" aria-label="Prévia no WhatsApp">
          <div className="wa-bubble">{renderSample(body) || 'Escreva a mensagem.'}<span className="wa-bubble-time">18:02</span></div>
          <p className="wa-note">Prévia com dados fictícios.</p>
        </div>
      </div>
      <div className="wa-actions">
        <Button variant="contained" disabled={!body.trim() || unknown.length > 0 || missingOptOut} onClick={async () => {
          try {
            await saveWhatsAppTemplate(selected, body);
            setRows((list) => list.map((row) => (row.code === selected ? { ...row, body } : row)));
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
            onNotice('Mensagem padrão restaurada.');
          } catch (err) {
            onError(message(err, 'Não foi possível restaurar.'));
          }
        }}>Restaurar padrão</Button>
      </div>
      <div className="wa-actions">
        <Tooltip title="Só números cadastrados pela Weper na lista de testes recebem. O modelo salvo é o que vai.">
          <TextField size="small" label="Número autorizado para teste" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Tooltip>
        <Button disabled={!phone.trim()} onClick={async () => {
          try {
            await testWhatsAppTemplate(selected, phone);
            onNotice('Teste agendado para um número autorizado.');
          } catch (err) {
            onError(message(err, 'O teste não foi agendado.'));
          }
        }}>Testar mensagem</Button>
      </div>
    </div>
  );
}

const MESSAGE_STATUS = {
  SCHEDULED: 'Agendada', PROCESSING: 'Enviando', SENT: 'Enviada', DELIVERED: 'Entregue', READ: 'Lida',
  FAILED: 'Falhou', RETRY_PENDING: 'Nova tentativa', CANCELLED: 'Cancelada', SUPPRESSED: 'Não enviada', EXPIRED: 'Expirada', UNKNOWN: 'Resultado desconhecido',
};

const REASON_LABEL = {
  INTEGRATION_DISABLED: 'Integração desligada', STALE: 'Passou do horário', AUTOMATIONS_DISABLED: 'Automações desligadas na Weper',
  AUTOMATION_DISABLED: 'Gatilho desligado', STORE_SUSPENDED: 'Automações suspensas na loja', SUBSCRIPTION: 'Assinatura inativa',
  OPT_OUT: 'Cliente pediu para sair', NO_CONSENT: 'Sem autorização', PURCHASE_INVALIDATED: 'Compra cancelada ou estornada',
  ORDER_IN_PROGRESS: 'Cliente com pedido em andamento', NO_INTERACTION: 'Cliente ainda não conversou', STORE_CLOSED: 'Loja fechada',
  WEEKDAY: 'Dia da semana não permitido', FREQUENCY: 'Limite de frequência', DISCONNECTED: 'WhatsApp desconectado',
  PROVIDER_REJECTED: 'Recusada pelo provedor', PROVIDER_TEMPORARY: 'Falha temporária do provedor', PROVIDER_STATUS: 'Erro informado pelo WhatsApp',
  UNKNOWN_RESULT: 'Sem confirmação do provedor', PROCESSING_INTERRUPTED: 'Envio interrompido', TEMPLATE: 'Modelo inválido',
  LINK_UNAVAILABLE: 'Link do delivery indisponível', MANUAL: 'Cancelada pela loja', NEW_PURCHASE: 'Cliente fez um pedido', STORE_REPLIED: 'A loja já estava conversando',
  CANCELLED: 'Pedido cancelado', REFUNDED: 'Pedido estornado', AWAITING_INTERACTION: 'Aguardando o cliente conversar', RECONCILED: 'Confirmada depois',
};

const TEMPLATE_LABEL = { OPT_OUT_CONFIRMATION: 'Confirmação de cancelamento', AUTO_REPLY: 'Resposta automática', ORDER_REMINDER: 'Lembrete de pedido' };

function messageType(item) {
  if (item.kind === 'PROMOTIONAL') return TRIGGER_LABEL[item.automationCode] || 'Promocional';
  if (item.eventCode === 'TEST') return 'Teste';
  return EVENT_LABEL[item.eventCode] || TEMPLATE_LABEL[item.eventCode] || 'Pedido';
}

function History({ onNotice, onError }) {
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [range, setRange] = useState(() => ({ from: isoDay(-29), to: isoDay(0) }));
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => {
    if (!range.from || !range.to || range.from > range.to) return;
    setData(null);
    getWhatsAppMessages({ status: status || undefined, kind: kind || undefined, from: range.from, to: range.to, page })
      .then((response) => setData(response.data)).catch(() => setData({ items: [] }));
  }, [status, kind, range, page]);
  useEffect(() => { load(); }, [load]);
  const filter = (setter) => (event) => { setPage(0); setter(event.target.value); };
  return (
    <div className="wa-stack">
      <div className="wa-toolbar">
        <TextField select size="small" label="Status" value={status} onChange={filter(setStatus)}>
          <MenuItem value="">Todos</MenuItem>
          {Object.entries(MESSAGE_STATUS).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Tipo" value={kind} onChange={filter(setKind)}>
          <MenuItem value="">Todos</MenuItem>
          <MenuItem value="TRANSACTIONAL">Pedido</MenuItem>
          <MenuItem value="PROMOTIONAL">Promocional</MenuItem>
        </TextField>
        <TextField size="small" type="date" label="De" InputLabelProps={{ shrink: true }} value={range.from}
          onChange={(event) => { setPage(0); setRange((current) => ({ ...current, from: event.target.value })); }} />
        <TextField size="small" type="date" label="Até" InputLabelProps={{ shrink: true }} value={range.to}
          onChange={(event) => { setPage(0); setRange((current) => ({ ...current, to: event.target.value })); }} />
      </div>
      {!data ? <Skeleton variant="rounded" height={160} /> : (data.items || []).length === 0 ? <Empty text="Nenhum envio encontrado." /> : (
        <ul className="wa-list">
          {data.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="wa-row-button" onClick={() => setOpen(item)}>
                <strong>{item.customerName || item.phone}</strong>
                <span>
                  {item.customerName ? `${item.phone} · ` : ''}{messageType(item)} · <span className={`wa-status-tag is-${String(item.status).toLowerCase()}`}>{MESSAGE_STATUS[item.status] || item.status}</span>
                  {item.failureReason || item.cancelReason ? ` · ${REASON_LABEL[item.cancelReason || item.failureReason] || item.cancelReason || item.failureReason}` : ''}
                </span>
              </button>
              <span>{formatWhen(item.sentAt || item.scheduledAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} total={data?.total} onPage={setPage} />
      {open ? (
        <div className="wa-detail" role="dialog" aria-label="Detalhe do envio">
          <dl className="wa-facts">
            <div><dt>Cliente</dt><dd>{open.customerName || '—'} · {open.phone}</dd></div>
            <div><dt>Tipo</dt><dd>{messageType(open)}</dd></div>
            <div><dt>Status</dt><dd>{MESSAGE_STATUS[open.status] || open.status}{open.deliveryMode === 'DRY_RUN' ? ' (simulado)' : ''}</dd></div>
            <div><dt>Agendada</dt><dd>{formatWhen(open.scheduledAt)}</dd></div>
            <div><dt>Enviada</dt><dd>{formatWhen(open.sentAt)}</dd></div>
            {open.failureReason || open.cancelReason ? <div><dt>Motivo</dt><dd>{REASON_LABEL[open.cancelReason || open.failureReason] || open.cancelReason || open.failureReason}</dd></div> : null}
          </dl>
          <p className="wa-bubble">{open.body || 'Conteúdo indisponível (ainda não gerado ou já apagado pela retenção).'}</p>
          <div className="wa-actions">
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
            <Button color="inherit" onClick={() => setOpen(null)}>Fechar</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Empty({ text }) {
  return <p className="wa-empty">{text}</p>;
}
