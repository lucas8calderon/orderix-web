import {
  Autocomplete, Checkbox, FormControlLabel, FormHelperText, MenuItem, TextField, Typography,
} from '@mui/material';

/** Valor do formulário a partir do que a API devolve. */
export function recommendationFields(data) {
  return {
    enabled: data?.enabled === true,
    priority: data?.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
    categoryIds: data?.categoryIds || [],
  };
}

/** Bloco "Recomendações de venda" do cadastro, no mesmo formato do controle de estoque. */
export function RecommendationFields({ value, onChange, categoryTree }) {
  const options = categoryTree.flatMap((root) => [
    { id: Number(root.id), label: root.name },
    ...(root.children || []).map((child) => ({ id: Number(child.id), label: `${root.name} › ${child.name}` })),
  ]);
  const selected = value.categoryIds.map((id) => (
    options.find((option) => option.id === Number(id)) || { id: Number(id), label: 'Categoria inativa' }
  ));
  return (
    <>
      <Typography component="h3" variant="subtitle2" sx={{ mt: 1, mb: 1 }}>Recomendações de venda</Typography>
      <FormControlLabel
        control={(
          <Checkbox
            checked={value.enabled}
            onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
            color="primary"
          />
        )}
        label="Recomendar este produto"
      />
      <FormHelperText sx={{ mb: value.enabled ? 1.5 : 2, ml: 0 }}>
        Exiba este produto como uma sugestão complementar durante a compra.
      </FormHelperText>
      {value.enabled ? (
        <>
          <TextField
            select
            fullWidth
            label="Prioridade de recomendação"
            value={value.priority}
            onChange={(event) => onChange({ ...value, priority: event.target.value })}
            helperText="Produtos com prioridade alta aparecem primeiro."
            sx={{ mb: 2 }}
          >
            <MenuItem value="NORMAL">Normal</MenuItem>
            <MenuItem value="HIGH">Alta</MenuItem>
          </TextField>
          <Autocomplete
            multiple
            disableCloseOnSelect
            options={options}
            value={selected}
            onChange={(_, next) => onChange({ ...value, categoryIds: next.map((option) => option.id) })}
            isOptionEqualToValue={(option, current) => option.id === current.id}
            noOptionsText="Nenhuma categoria encontrada"
            clearText="Limpar"
            openText="Abrir"
            closeText="Fechar"
            sx={{ mb: 2 }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Categorias relacionadas (opcional)"
                helperText="Recomende quando o carrinho tiver itens destas categorias. Sem categoria, o produto pode aparecer em qualquer pedido."
              />
            )}
          />
        </>
      ) : null}
    </>
  );
}
