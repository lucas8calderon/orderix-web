import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { RecommendationFields, recommendationFields } from './RecommendationFields';

const tree = [{ id: 1, name: 'Lanches', children: [{ id: 3, name: 'Artesanais' }] }, { id: 2, name: 'Bebidas' }];
let value;
function Form({ initial }) {
  const [state, setState] = useState(recommendationFields(initial));
  value = state;
  return <RecommendationFields value={state} onChange={setState} categoryTree={tree} />;
}

test('produto novo começa sem recomendar e sem mostrar as opções', () => {
  render(<Form />);
  expect(screen.getByRole('checkbox', { name: 'Recomendar este produto' })).not.toBeChecked();
  expect(screen.queryByLabelText('Prioridade de recomendação')).not.toBeInTheDocument();
});

test('escolhe prioridade e várias categorias', () => {
  render(<Form />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Recomendar este produto' }));
  fireEvent.mouseDown(screen.getByLabelText('Prioridade de recomendação'));
  fireEvent.click(screen.getByRole('option', { name: 'Alta' }));
  fireEvent.mouseDown(screen.getByLabelText('Categorias relacionadas (opcional)'));
  fireEvent.click(screen.getByRole('option', { name: 'Lanches › Artesanais' }));
  fireEvent.click(screen.getByRole('option', { name: 'Bebidas' }));
  expect(value).toEqual({ enabled: true, priority: 'HIGH', categoryIds: [3, 2] });
});
