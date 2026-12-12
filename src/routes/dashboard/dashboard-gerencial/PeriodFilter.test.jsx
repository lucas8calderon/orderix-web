import { fireEvent, render, screen, within } from '@testing-library/react';
import { PeriodFilter } from './PeriodFilter';
import { comparisonKind, monthOptions, monthSelection, previousLabel, rangeError, storeToday } from './dashboardPeriod';

const TODAY = '2027-01-11';

beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2027-01-11T15:00:00Z')));
afterEach(() => jest.useRealTimers());

function setup(props = {}) {
  const onChange = jest.fn();
  render(<PeriodFilter selection={{ kind: 'DAYS_7', period: 'DAYS_7' }} onChange={onChange} firstOrderDate="2026-11-20" shownFrom="2027-01-05" shownTo="2027-01-11" {...props} />);
  return onChange;
}

it('lists the months from the first order to the current one', () => {
  expect(monthOptions('2026-11-20', TODAY)).toEqual(['2027-01', '2026-12', '2026-11']);
  expect(monthOptions(undefined, TODAY)).toEqual(['2027-01']);
});

it('sends the whole month, leap February included', () => {
  expect(monthSelection('2026-11')).toMatchObject({ period: 'CUSTOM', from: '2026-11-01', to: '2026-11-30' });
  expect(monthSelection('2028-02').to).toBe('2028-02-29');
});

it('uses the store day, not the UTC day', () => {
  expect(storeToday(new Date('2027-01-01T01:30:00Z'))).toBe('2026-12-31');
});

it('rejects invalid ranges', () => {
  expect(rangeError('', TODAY, TODAY)).toMatch(/Informe/);
  expect(rangeError('2027-01-10', '2027-01-09', TODAY)).toMatch(/depois/);
  expect(rangeError('2027-01-10', '2027-01-12', TODAY)).toMatch(/até hoje/);
  expect(rangeError('2026-01-10', '2027-01-11', TODAY)).toMatch(/366/);
  expect(rangeError('2026-01-11', '2027-01-11', TODAY)).toBe('');
});

it('labels the comparison of each kind of period', () => {
  expect(previousLabel('MONTH_PICK')).toBe('vs mês anterior');
  expect(previousLabel('CUSTOM')).toBe('vs período anterior');
  expect(previousLabel('MONTH')).toBe('vs mesmos dias do mês anterior');
  expect(comparisonKind(monthSelection('2027-01'), TODAY)).toBe('MONTH');
  expect(comparisonKind(monthSelection('2026-12'), TODAY)).toBe('MONTH_PICK');
});

it('picks a month by name', () => {
  const onChange = setup();
  fireEvent.mouseDown(screen.getByText('Escolher mês'));
  const options = within(screen.getByRole('listbox')).getAllByRole('option').map((item) => item.textContent);
  expect(options).toEqual(['janeiro/2027', 'dezembro/2026', 'novembro/2026']);
  fireEvent.click(screen.getByRole('option', { name: 'novembro/2026' }));
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from: '2026-11-01', to: '2026-11-30' }));
});

it('applies a custom range only after confirming', () => {
  const onChange = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Personalizado' }));
  expect(screen.getByLabelText('De')).toHaveValue('2027-01-05');
  fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-20' } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  expect(onChange).toHaveBeenCalledWith({ kind: 'CUSTOM', period: 'CUSTOM', from: '2026-12-20', to: '2027-01-11' });
});

it('blocks an inverted range', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Personalizado' }));
  fireEvent.change(screen.getByLabelText('De'), { target: { value: '2027-01-12' } });
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled();
});
