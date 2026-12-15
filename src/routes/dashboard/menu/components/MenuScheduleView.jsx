import { useMemo } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { EmptyState } from '../../../../commons/components/EmptyState';
import { WEEKDAY_OPTIONS } from '../../../../services/storeHoursService';
import { AvailabilityStatusBadge } from './AvailabilityStatus';
import { buildWeeklySchedule, dayScheduleText } from '../utils/availability';
import './AvailabilitySection.css';

const SHORT_DAY = { 7: 'Dom', 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb' };

/** Dia ISO (1=segunda … 7=domingo) de hoje, no relógio do navegador (só para destacar a coluna). */
function todayIso(date = new Date()) {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

/**
 * "Programação do cardápio": o que cada categoria e produto programado vende em cada dia da semana.
 * Só leitura; a edição continua no formulário do item. Itens sem programação ficam de fora.
 */
export function MenuScheduleView({ categories = [], products = [], onEditCategory, onEditProduct, today = todayIso() }) {
  const rows = useMemo(() => buildWeeklySchedule(categories, products), [categories, products]);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Nenhum item programado"
        description="Programe uma categoria ou um produto (Editar → Disponibilidade programada) para vender só em certos dias e horários, como a feijoada de sexta ou o almoço executivo."
      />
    );
  }

  return (
    <Box className="menu-schedule">
      <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, mb: 0.5 }}>Programação do cardápio</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Fora desses horários o item some do delivery, do cardápio digital e do autoatendimento (ou aparece como indisponível, se você escolheu assim). Garçom, PDV e balcão continuam podendo lançar.
      </Typography>
      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', overflowX: 'auto' }}>
        <Table size="small" aria-label="Programação do cardápio por dia da semana" sx={{ minWidth: 760 }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 200 }}>Item</TableCell>
              {WEEKDAY_OPTIONS.map((day) => (
                <TableCell
                  key={day.id}
                  align="center"
                  aria-label={day.label}
                  className={day.id === today ? 'menu-schedule__today' : undefined}
                  sx={{ fontWeight: day.id === today ? 800 : 600, minWidth: 84 }}
                >
                  {SHORT_DAY[day.id]}
                  {day.id === today ? <Box component="span" sx={{ display: 'block', fontSize: 11, fontWeight: 600 }}>hoje</Box> : null}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const onEdit = row.kind === 'category' ? onEditCategory : onEditProduct;
              const detail = row.kind === 'category'
                ? `Categoria${row.inheritedProducts ? ` · ${row.inheritedProducts} ${row.inheritedProducts === 1 ? 'produto herda' : 'produtos herdam'}` : ''}`
                : `Produto${row.categoryName ? ` · ${row.categoryName}` : ''}`;
              return (
                <TableRow key={row.key} hover>
                  <TableCell>
                    <Typography
                      component={onEdit ? 'button' : 'span'}
                      type={onEdit ? 'button' : undefined}
                      onClick={onEdit ? () => onEdit(row.item) : undefined}
                      sx={{ font: 'inherit', fontWeight: 600, background: 'none', border: 0, p: 0, color: 'inherit', textAlign: 'left', cursor: onEdit ? 'pointer' : 'default' }}
                    >
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="div">{detail}</Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <AvailabilityStatusBadge item={row.item} kind={row.kind} />
                    </Box>
                  </TableCell>
                  {WEEKDAY_OPTIONS.map((day) => {
                    const text = row.schedule ? dayScheduleText(row.schedule, day.id) : '';
                    return (
                      <TableCell
                        key={day.id}
                        align="center"
                        className={day.id === today ? 'menu-schedule__today' : undefined}
                        sx={{ fontSize: 12, whiteSpace: 'pre-line' }}
                      >
                        {text ? (
                          <Box component="span" className="menu-schedule__slot">{text.split(' · ').join('\n')}</Box>
                        ) : (
                          <Box component="span" aria-label="Não disponível" sx={{ color: 'var(--color-text-secondary)' }}>
                            {row.schedule ? '—' : ''}
                          </Box>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
