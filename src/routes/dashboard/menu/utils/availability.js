/**
 * Cardápio Inteligente: estado do formulário de disponibilidade e conversão de/para a API.
 * A regra de quando o item está disponível fica no backend (CatalogAvailabilityService);
 * aqui só se monta o que a loja configurou.
 */

export const MODE_ALWAYS = 'ALWAYS';
export const MODE_INHERIT = 'INHERIT';
export const MODE_SCHEDULED = 'SCHEDULED';
/** Só no formulário: vira active=false (categoria) ou isAvailable=false (produto). */
export const MODE_INACTIVE = 'INACTIVE';

export const BEHAVIOR_HIDE = 'HIDE';
export const BEHAVIOR_SHOW_UNAVAILABLE = 'SHOW_UNAVAILABLE';

/** Intervalo sugerido quando a loja liga um dia (almoço). */
export const DEFAULT_ITEM_INTERVAL = { open: '11:00', close: '15:00' };

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

export function emptyWeek() {
  return WEEKDAYS.map((weekday) => ({ weekday, enabled: false, intervals: [] }));
}

function unscheduledMode(kind) {
  return kind === 'category' ? MODE_ALWAYS : MODE_INHERIT;
}

/** Dia marcado sem intervalo (programação "horário da loja") ganha um intervalo só para o editor manter o dia ligado. */
function editableDays(days) {
  const byDay = new Map((Array.isArray(days) ? days : []).map((day) => [Number(day?.weekday), day]));
  return WEEKDAYS.map((weekday) => {
    const day = byDay.get(weekday);
    if (!day?.enabled) return { weekday, enabled: false, intervals: [] };
    const intervals = Array.isArray(day.intervals) && day.intervals.length
      ? day.intervals.map((interval) => ({ open: interval.open, close: interval.close }))
      : [{ ...DEFAULT_ITEM_INTERVAL }];
    return { weekday, enabled: true, intervals };
  });
}

/**
 * `availability` da API → estado do formulário.
 * `active` é o status manual atual (categoria.active / produto.isAvailable).
 */
export function availabilityFormFromApi(availability, kind, active = true) {
  const scheduled = availability?.mode === MODE_SCHEDULED && availability?.schedule;
  const savedMode = scheduled ? MODE_SCHEDULED : unscheduledMode(kind);
  return {
    mode: active === false ? MODE_INACTIVE : savedMode,
    savedMode,
    followStoreHours: Boolean(scheduled && availability.schedule.followStoreHours),
    days: scheduled ? editableDays(availability.schedule.days) : emptyWeek(),
    outsideBehavior: availability?.outsideBehavior || BEHAVIOR_HIDE,
  };
}

/** Mensagem de erro do formulário, ou '' quando pode salvar. */
export function validateAvailabilityForm(form) {
  if (!form || form.mode !== MODE_SCHEDULED) return '';
  const enabledDays = (form.days || []).filter((day) => day.enabled);
  if (!enabledDays.length) return 'Marque ao menos um dia na programação.';
  if (!form.followStoreHours && enabledDays.some((day) => !day.intervals?.length)) {
    return 'Informe ao menos um horário para cada dia marcado.';
  }
  return '';
}

/**
 * Estado do formulário → `availability` do payload.
 * "Indisponível" não mexe na programação: só desliga o status manual, e a programação volta ao reativar.
 */
export function availabilityPayload(form, kind) {
  if (!form) return undefined;
  const mode = form.mode === MODE_INACTIVE ? form.savedMode || unscheduledMode(kind) : form.mode;
  if (mode !== MODE_SCHEDULED) {
    return { mode: unscheduledMode(kind), outsideBehavior: form.outsideBehavior || BEHAVIOR_HIDE };
  }
  return {
    mode: MODE_SCHEDULED,
    outsideBehavior: form.outsideBehavior || BEHAVIOR_HIDE,
    schedule: {
      followStoreHours: Boolean(form.followStoreHours),
      days: (form.days || []).map((day) => ({
        weekday: day.weekday,
        enabled: Boolean(day.enabled),
        intervals: day.enabled && !form.followStoreHours ? day.intervals : [],
      })),
    },
  };
}

/** Só os campos que a API aceita na escrita (a resposta traz também campos de leitura). */
export function writableAvailability(availability) {
  if (!availability) return undefined;
  const { mode, schedule, outsideBehavior } = availability;
  return { mode, schedule, outsideBehavior };
}

export const SUSPEND_END_OF_DAY = 'END_OF_DAY';
export const SUSPEND_NEXT_OCCURRENCE = 'NEXT_OCCURRENCE';
export const SUSPEND_MANUAL = 'MANUAL';

/** A suspensão é do próprio item (a herdada da categoria se reativa na categoria). */
export function isOwnSuspension(item) {
  return Boolean(item?.availability?.suspensionMode);
}

/** O item ou a categoria dele tem programação: "até a próxima ocorrência" faz sentido. */
export function hasSchedule(item) {
  return item?.availability?.mode === MODE_SCHEDULED || Boolean(item?.availabilityNow?.scheduled);
}

/**
 * Indicador da situação agora, calculado no backend (availabilityNow). Null quando não há nada a mostrar
 * além do "Ativo" de sempre. `kind`: 'product' ou 'category' (concordância: suspenso/suspensa).
 */
export function availabilityBadge(item, kind = 'product') {
  const feminine = kind === 'category';
  const manualOff = kind === 'category' ? item?.active === false : item?.isAvailable === false;
  if (manualOff) {
    return { label: feminine ? 'Inativa' : 'Inativo', tone: 'neutral', title: '' };
  }
  const now = item?.availabilityNow;
  if (!now?.status) return null;
  const title = now.message || item?.availability?.summary || '';
  switch (now.status) {
    case 'SUSPENDED':
      return {
        label: now.inherited ? 'Categoria suspensa' : `Temporariamente ${feminine ? 'suspensa' : 'suspenso'}`,
        tone: 'warning',
        title,
      };
    case 'OUT_OF_SCHEDULE':
      return { label: now.inherited ? 'Categoria fora do horário' : 'Fora do horário', tone: 'info', title };
    case 'INACTIVE':
      return now.inherited ? { label: 'Categoria inativa', tone: 'neutral', title: '' } : null;
    case 'AVAILABLE':
      return { label: 'Disponível agora', tone: 'success', title: item?.availability?.summary || '' };
    default:
      return null;
  }
}

/** Programado: aparece junto do status quando o item (ou a categoria) tem programação. */
export function isScheduled(item) {
  return Boolean(item?.availabilityNow?.scheduled);
}

/** "11:00" → "11h", "11:30" → "11h30". */
export function shortHour(value) {
  const [h, m] = String(value || '').split(':');
  if (!h) return '';
  const hour = String(Number(h));
  return !m || m === '00' ? `${hour}h` : `${hour}h${m}`;
}

/** Texto de um dia na visão semanal: "11h–15h · 18h–23h", "Horário da loja" ou '' (não disponível). */
export function dayScheduleText(schedule, weekday) {
  const day = (schedule?.days || []).find((item) => Number(item.weekday) === weekday);
  if (!day?.enabled) return '';
  if (schedule.followStoreHours) return 'Horário da loja';
  return (day.intervals || [])
    .map((interval) => `${shortHour(interval.open)}–${shortHour(interval.close)}`)
    .join(' · ');
}

/**
 * Linhas da visão "Programação do cardápio": categorias e produtos com programação própria ou
 * suspensão. Produto que herda aparece na contagem da categoria. Ordem: categorias, depois produtos.
 */
export function buildWeeklySchedule(categories = [], products = []) {
  const relevant = (item) => item?.availability?.mode === MODE_SCHEDULED || isOwnSuspension(item);
  const inheritedCount = {};
  products.forEach((product) => {
    if (product?.categoryId == null || relevant(product)) return;
    const key = String(product.categoryId);
    inheritedCount[key] = (inheritedCount[key] || 0) + 1;
  });
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
  const rows = [];
  categories.filter(relevant).sort(byName).forEach((category) => {
    rows.push({
      key: `category-${category.id}`,
      kind: 'category',
      name: category.name,
      item: category,
      schedule: category.availability?.mode === MODE_SCHEDULED ? category.availability.schedule : null,
      inheritedProducts: inheritedCount[String(category.id)] || 0,
    });
  });
  products.filter(relevant).sort(byName).forEach((product) => {
    rows.push({
      key: `product-${product.id}`,
      kind: 'product',
      name: product.name,
      item: product,
      schedule: product.availability?.mode === MODE_SCHEDULED ? product.availability.schedule : null,
      categoryName: product.categoryName || '',
      inheritedProducts: 0,
    });
  });
  return rows;
}
