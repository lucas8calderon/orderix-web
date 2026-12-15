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
