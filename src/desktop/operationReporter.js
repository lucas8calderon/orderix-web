import axios from 'axios';
import { readCounterDraft } from '../routes/dashboard/atendimento/pos/counterDraft';
import { currentOperations, onOperationsChange, setOperation } from './operationGuard';

const WRITES = new Set(['post', 'put', 'patch', 'delete']);
/** Chamada de fundo da própria Desktop: a fila de impressão já é conferida no processo principal. */
const BACKGROUND = ['/kitchen/print-claims'];
const CHECK_MS = 1000;

const draftHasContent = () => {
  const draft = readCounterDraft();
  return Boolean(draft && (draft.lines.length || draft.customerName.trim() || draft.observation.trim()));
};

/**
 * Leva ao processo principal as operações em andamento desta janela. Além do que as telas marcam:
 * - rascunho do balcão, que fica em sessionStorage e se perderia ao fechar o app;
 * - gravação em andamento na API;
 * - diálogo com algo digitado (cobre os formulários sem marcação própria).
 */
export function startOperationReporter(desktop) {
  if (!desktop?.operations) return () => {};
  let last = '';
  const send = () => {
    const kinds = currentOperations();
    const key = kinds.join();
    if (key === last) return;
    last = key;
    desktop.operations.report(kinds).catch(() => { last = null; });
  };
  const off = onOperationsChange(send);

  const writing = new Set();
  const track = () => setOperation('api-write', writing.size ? 'saving' : null);
  const finish = (config) => {
    if (writing.delete(config)) track();
  };
  const request = axios.interceptors?.request?.use((config) => {
    const isWrite = WRITES.has(String(config.method || 'get').toLowerCase());
    if (isWrite && !BACKGROUND.some((path) => String(config.url || '').includes(path))) {
      writing.add(config);
      track();
    }
    return config;
  });
  const response = axios.interceptors?.response?.use(
    (value) => { finish(value.config); return value; },
    (error) => { finish(error?.config); return Promise.reject(error); },
  );

  const dirtyDialogs = new Set();
  const onInput = (event) => {
    const dialog = event.target?.closest?.('[role="dialog"]');
    if (dialog) {
      dirtyDialogs.add(dialog);
      setOperation('dialog-input', 'form');
    }
  };
  document.addEventListener('input', onInput, true);

  const check = () => {
    dirtyDialogs.forEach((dialog) => { if (!dialog.isConnected) dirtyDialogs.delete(dialog); });
    setOperation('dialog-input', dirtyDialogs.size ? 'form' : null);
    setOperation('counter-draft', draftHasContent() ? 'cart' : null);
  };
  check();
  send();
  const timer = window.setInterval(check, CHECK_MS);

  return () => {
    window.clearInterval(timer);
    document.removeEventListener('input', onInput, true);
    if (request != null) axios.interceptors.request.eject(request);
    if (response != null) axios.interceptors.response.eject(response);
    ['api-write', 'dialog-input', 'counter-draft'].forEach((id) => setOperation(id, null));
    send();
    off();
  };
}
