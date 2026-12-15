import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  IconButton,
  Snackbar,
  Switch,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Loading } from '../../../../commons/components/Loading';
import { GenericError } from '../../../../commons/components/GenericError';
import { CategoryFormDialog } from '../components/CategoryFormDialog';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { useGetCategories, usePostCategory } from './hooks/useGetCategories';
import { reorderCategories, resumeCategory, suspendCategory } from './service/categoryService';
import { AvailabilityStatusBadge, SuspendMenuButton } from '../components/AvailabilityStatus';
import { useDeleteCategory } from './hooks/useDeleteCategories';
import { CategoryContext } from './providers/CategoryContext';
import { resolveMenuImage } from '../utils/defaultMenuImage';
import {
  buildCategoryTree,
  productCountForCategory,
} from '../utils/categoryTree';
import './Category.css';

export function CategoryContainer({
  onCategoriesChange,
  onCategoryDeleted,
  onCategoryAvailabilityChanged,
  onAddProduct,
  refreshToken = 0,
  productCounts = {},
}) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [reordering, setReordering] = useState(false);

  const { categories, loading, error, refetch } = useGetCategories(refreshKey + refreshToken);
  const {
    saveCategory,
    saving,
    errorMessage,
    resetSaveState,
  } = usePostCategory();
  const {
    deleteCategoryById,
    successToDeleteCategory,
    errorToDeleteCategory,
    resetDeleteStateCategory,
    errorMessage: deleteErrorMessage,
  } = useDeleteCategory();

  const {
    selectedCategory,
    setSelectedCategory,
    setShowCategories,
    setErrorToLoadCategories,
  } = useContext(CategoryContext);

  useEffect(() => {
    setShowCategories(true);
    setErrorToLoadCategories(false);
    onCategoriesChange?.(categories);
  }, [categories, onCategoriesChange, setShowCategories, setErrorToLoadCategories]);

  useEffect(() => {
    if (categories.length === 0) return;
    const stillExists = selectedCategory?.id
      && categories.some((c) => c.id === selectedCategory.id);
    if (!stillExists) {
      setSelectedCategory(categories.find((c) => c.parentId == null) || categories[0]);
    }
  }, [categories, selectedCategory, setSelectedCategory]);

  useEffect(() => {
    if (successToDeleteCategory) {
      setToast({
        open: true,
        message: 'Categoria excluída',
        severity: 'success',
      });
      setDeleteTarget(null);
      resetDeleteStateCategory();
      setRefreshKey((k) => k + 1);
      setSelectedCategory({});
      onCategoryDeleted?.();
    }
  }, [successToDeleteCategory, resetDeleteStateCategory, setSelectedCategory, onCategoryDeleted]);

  useEffect(() => {
    if (errorToDeleteCategory) {
      setToast({
        open: true,
        message:
          deleteErrorMessage ||
          'Não foi possível excluir a categoria. Verifique se há produtos vinculados.',
        severity: 'error',
      });
      resetDeleteStateCategory();
    }
  }, [errorToDeleteCategory, deleteErrorMessage, resetDeleteStateCategory]);

  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories]);
  const categoryFilters = useMemo(
    () => [
      { id: 'all', label: 'Todas' },
      ...categoryTree.map((root) => ({ id: String(root.id), label: root.name })),
    ],
    [categoryTree]
  );
  const visibleCategoryTree = useMemo(() => {
    if (categoryFilter === 'all') return categoryTree;
    return categoryTree.filter((root) => String(root.id) === String(categoryFilter));
  }, [categoryTree, categoryFilter]);

  useEffect(() => {
    if (categoryFilter === 'all') return;
    const stillExists = categoryTree.some((root) => String(root.id) === String(categoryFilter));
    if (!stillExists) setCategoryFilter('all');
  }, [categoryTree, categoryFilter]);

  const openCreate = (parentId = null) => {
    resetSaveState();
    setEditingCategory(parentId != null ? { parentId } : null);
    setFormOpen(true);
  };

  const openCreateSubcategory = (parent) => {
    openCreate(parent.id);
  };

  const openEdit = (category) => {
    resetSaveState();
    setEditingCategory(category);
    setFormOpen(true);
  };

  const handleSave = async (form) => {
    try {
      await saveCategory({
        ...form,
        parentId: form.parentId || editingCategory?.parentId || '',
      });
      setFormOpen(false);
      setEditingCategory(null);
      setToast({
        open: true,
        message: form.id
          ? 'Categoria atualizada'
          : form.parentId
            ? 'Subcategoria criada'
            : 'Categoria criada',
        severity: 'success',
      });
      setRefreshKey((k) => k + 1);
      if (form.id) onCategoryAvailabilityChanged?.();
    } catch (_) {
      // erro exibido no dialog
    }
  };

  const canReorder = categoryFilter === 'all' && categoryTree.length > 1;

  const applyRootOrder = async (orderedIds) => {
    setReordering(true);
    try {
      await reorderCategories(orderedIds, null);
      setRefreshKey((key) => key + 1);
    } catch (_) {
      setToast({ open: true, message: 'Não foi possível salvar a ordem', severity: 'error' });
    } finally {
      setReordering(false);
    }
  };

  const moveRoot = (categoryId, direction) => {
    if (!canReorder || reordering) return;
    const ids = categoryTree.map((item) => item.id);
    const index = ids.findIndex((id) => String(id) === String(categoryId));
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    applyRootOrder(next);
  };

  const dropRoot = (draggedId, targetId) => {
    if (!canReorder || reordering || String(draggedId) === String(targetId)) return;
    const ids = categoryTree.map((item) => item.id);
    const from = ids.findIndex((id) => String(id) === String(draggedId));
    const to = ids.findIndex((id) => String(id) === String(targetId));
    if (from < 0 || to < 0) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    applyRootOrder(next);
  };

  const handleToggleActive = async (category) => {
    try {
      await saveCategory({
        ...category,
        active: !(category.active !== false),
      });
      setToast({
        open: true,
        message: category.active !== false ? 'Categoria desativada' : 'Categoria ativada',
        severity: 'success',
      });
      setRefreshKey((k) => k + 1);
      onCategoryAvailabilityChanged?.();
    } catch (_) {
      setToast({ open: true, message: 'Erro ao atualizar status', severity: 'error' });
    }
  };

  // Cardápio Inteligente: suspensão temporária. Os produtos herdam, então a lista deles recarrega também.
  const handleSuspend = async (category, mode) => {
    try {
      await suspendCategory(category.id, mode);
      setToast({ open: true, message: 'Categoria suspensa', severity: 'success' });
      setRefreshKey((k) => k + 1);
      onCategoryAvailabilityChanged?.();
    } catch (err) {
      setToast({ open: true, message: err?.response?.data?.message || 'Não foi possível suspender a categoria', severity: 'error' });
    }
  };

  const handleResume = async (category) => {
    try {
      await resumeCategory(category.id);
      setToast({ open: true, message: 'Categoria reativada', severity: 'success' });
      setRefreshKey((k) => k + 1);
      onCategoryAvailabilityChanged?.();
    } catch (err) {
      setToast({ open: true, message: err?.response?.data?.message || 'Não foi possível reativar a categoria', severity: 'error' });
    }
  };

  if (loading) {
    return <Loading loadingMessage="Carregando categorias..." />;
  }

  if (error) {
    return <GenericError onTryAgain={refetch} />;
  }

  return (
    <>
      <CategoryFormDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingCategory(null);
          resetSaveState();
        }}
        onSave={handleSave}
        onDelete={
          editingCategory?.id
            ? () => {
                setFormOpen(false);
                setDeleteTarget(editingCategory);
              }
            : undefined
        }
        category={editingCategory}
        categories={categories}
        saving={saving}
        errorMessage={errorMessage}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteCategoryById(deleteTarget.id)}
        itemType="category"
        itemName={deleteTarget?.name}
      />

      <Box className="category-header">
        <Typography variant="h5" component="h2" className="category-title">
          Categorias
        </Typography>
        <Button
          startIcon={<AddIcon />}
          onClick={() => openCreate()}
          sx={{
            backgroundColor: 'transparent !important',
            color: 'var(--color-primary) !important',
            border: '1px solid var(--color-primary) !important',
            textTransform: 'none',
            '&:hover': {
              backgroundColor: 'var(--color-primary) !important',
              color: '#fff !important',
            },
          }}
        >
          Criar categoria
        </Button>
      </Box>

      {categories.length === 0 ? (
        <Box className="category-empty">
          <Typography sx={{ mb: 2, color: 'text.secondary' }}>
            Nenhuma categoria cadastrada. Crie uma categoria para poder cadastrar produtos.
          </Typography>
          <Button variant="contained" onClick={() => openCreate()} sx={{ backgroundColor: 'var(--color-primary)' }}>
            Criar categoria
          </Button>
        </Box>
      ) : (
        <>
          <Box className="category-filters">
            <Box className="filter-chips-container">
              {categoryFilters.map((filter) => (
                <Box
                  key={`cat-filter-${filter.id}`}
                  component="button" type="button" aria-pressed={categoryFilter === filter.id}
                  className={`filter-chip ${categoryFilter === filter.id ? 'active' : ''}`}
                  onClick={() => {
                    setCategoryFilter(filter.id);
                    if (filter.id !== 'all') {
                      const root = categoryTree.find((item) => String(item.id) === filter.id);
                      if (root) setSelectedCategory(root);
                    }
                  }}
                >
                  {filter.label}
                </Box>
              ))}
            </Box>
          </Box>
          {canReorder ? (
            <Typography className="category-order-hint">
              A ordem desta lista é a ordem do cardápio. Suba, desça ou arraste cada categoria.
            </Typography>
          ) : null}
          <Box className="category-list">
            {visibleCategoryTree.map((root, index) => {
              const children = root.children || [];
              return (
                <CategoryManageCard
                  key={root.id}
                  category={root}
                  isSelected={selectedCategory?.id === root.id}
                  productCount={productCountForCategory(root, productCounts, categories)}
                  subcategories={children}
                  productCounts={productCounts}
                  categories={categories}
                  selectedCategoryId={selectedCategory?.id}
                  canReorder={canReorder}
                  reordering={reordering}
                  canMoveUp={index > 0}
                  canMoveDown={index < visibleCategoryTree.length - 1}
                  onMoveUp={() => moveRoot(root.id, -1)}
                  onMoveDown={() => moveRoot(root.id, 1)}
                  onDropCategory={(draggedId) => dropRoot(draggedId, root.id)}
                  onSelect={() => setSelectedCategory(root)}
                  onToggle={() => handleToggleActive(root)}
                  onSuspend={handleSuspend}
                  onResume={handleResume}
                  onEdit={() => openEdit(root)}
                  onDelete={() => setDeleteTarget(root)}
                  onAddChild={() => openCreateSubcategory(root)}
                  onEditChild={(child) => openEdit(child)}
                  onAddProduct={(child) => onAddProduct?.(child)}
                />
              );
            })}
          </Box>
        </>
      )}

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
}

function CategoryManageCard({
  category,
  isSelected,
  productCount = 0,
  subcategories = [],
  productCounts = {},
  categories = [],
  selectedCategoryId,
  canReorder = false,
  reordering = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  onDropCategory,
  onSelect,
  onToggle,
  onSuspend,
  onResume,
  onEdit,
  onDelete,
  onAddChild,
  onEditChild,
  onAddProduct,
}) {
  const isActive = category.active !== false;
  const details = [
    `${productCount} ${productCount === 1 ? 'produto' : 'produtos'}`,
  ];
  if (subcategories.length > 0) {
    details.push(`${subcategories.length} ${subcategories.length === 1 ? 'subcategoria' : 'subcategorias'}`);
  }

  return (
    <Card
      className={`category-manage-card ${isSelected ? 'selected' : ''} ${!isActive ? 'inactive' : ''}`}
      onClick={onSelect}
      onDragOver={canReorder ? (event) => event.preventDefault() : undefined}
      onDrop={canReorder ? (event) => {
        event.preventDefault();
        onDropCategory?.(event.dataTransfer.getData('text/plain'));
      } : undefined}
    >
      <CardContent>
        <Box className="category-card-top">
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', minWidth: 0, flex: 1 }}>
            <Box
              component="img"
              src={resolveMenuImage(category.image)}
              alt=""
              sx={{
                width: 48,
                height: 48,
                objectFit: 'contain',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                backgroundColor: '#fff',
                flexShrink: 0,
              }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography component="button" type="button" onClick={onSelect} aria-pressed={isSelected} className="category-card-name" sx={{ background: 'none', border: 0, p: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}>
                {category.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {details.join(' · ')}
              </Typography>
              {isActive && category.availabilityNow ? (
                <Box sx={{ mt: 0.5 }}>
                  <AvailabilityStatusBadge item={category} kind="category" />
                </Box>
              ) : null}
            </Box>
          </Box>
          <Chip
            size="small"
            label={isActive ? 'Ativa' : 'Inativa'}
            sx={
              isActive
                ? {
                    backgroundColor: 'var(--color-primary)',
                    color: '#fff',
                    fontWeight: 600,
                  }
                : undefined
            }
          />
        </Box>
        <Box className="category-card-actions" onClick={(e) => e.stopPropagation()}>
          {canReorder ? (
            <Box className="category-order-controls">
              <IconButton
                size="small"
                draggable={!reordering}
                aria-label={'Arrastar ' + category.name}
                disabled={reordering}
                onDragStart={(event) => {
                  event.stopPropagation();
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(category.id));
                }}
                sx={{ cursor: 'grab', color: 'var(--color-text-secondary)' }}
              >
                <DragIndicatorIcon fontSize="small" />
              </IconButton>
              <Tooltip title="Mover para cima">
                <span>
                  <IconButton
                    size="small"
                    aria-label={'Mover ' + category.name + ' para cima'}
                    disabled={reordering || !canMoveUp}
                    onClick={onMoveUp}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Mover para baixo">
                <span>
                  <IconButton
                    size="small"
                    aria-label={'Mover ' + category.name + ' para baixo'}
                    disabled={reordering || !canMoveDown}
                    onClick={onMoveDown}
                  >
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          ) : null}
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={onAddChild}
            sx={{
              textTransform: 'none',
              color: 'var(--color-primary)',
              mr: 'auto',
            }}
          >
            Subcategoria
          </Button>
          <FormControlLabel
            className="category-active-toggle"
            label=""
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            control={(
              <Switch
                size="small"
                checked={isActive}
                onChange={(event) => {
                  event.stopPropagation();
                  onToggle();
                }}
                inputProps={{ 'aria-label': `${isActive ? 'Desativar' : 'Ativar'} ${category.name}` }}
                color="primary"
              />
            )}
          />
          {isActive && onSuspend ? (
            <SuspendMenuButton item={category} name={category.name} onSuspend={onSuspend} onResume={onResume} />
          ) : null}
          <IconButton
            size="small"
            aria-label={'Editar ' + category.name}
            onClick={onEdit}
            sx={{ color: 'var(--color-primary)' }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={'Excluir ' + category.name}
            onClick={onDelete}
            color="error"
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
        {subcategories.length > 0 ? (
          <Box className="subcategory-carousel-wrap" onClick={(e) => e.stopPropagation()}>
            <Typography className="subcategory-carousel-label">
              Subcategorias
            </Typography>
            <Box className="subcategory-carousel">
              {subcategories.map((child) => (
                <SubcategoryCarouselCard
                  key={child.id}
                  category={child}
                  isSelected={selectedCategoryId === child.id}
                  productCount={productCountForCategory(child, productCounts, categories)}
                  onEdit={() => onEditChild(child)}
                  onAddProduct={() => onAddProduct?.(child)}
                  onSuspend={onSuspend}
                  onResume={onResume}
                />
              ))}
            </Box>
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SubcategoryCarouselCard({
  category,
  isSelected,
  productCount = 0,
  onEdit,
  onAddProduct,
  onSuspend,
  onResume,
}) {
  const isActive = category.active !== false;

  return (
    <Card
      className={`subcategory-carousel-card ${isSelected ? 'selected' : ''} ${!isActive ? 'inactive' : ''}`}
      onClick={onEdit}
    >
      <Box
        component="img"
        src={resolveMenuImage(category.image)}
        alt=""
        className="subcategory-carousel-image"
      />
      <Box className="subcategory-carousel-body">
        <Typography component="button" type="button" className="subcategory-carousel-name" onClick={onEdit} sx={{ border: 0, background: 'none', color: 'inherit', p: 0, cursor: 'pointer', textAlign: 'left' }}>{category.name}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            {productCount} {productCount === 1 ? 'produto' : 'produtos'}
          </Typography>
          {isActive && onSuspend ? (
            <Box onClick={(e) => e.stopPropagation()}>
              <SuspendMenuButton item={category} name={category.name} onSuspend={onSuspend} onResume={onResume} />
            </Box>
          ) : null}
        </Box>
        {isActive && category.availabilityNow ? (
          <Box sx={{ mt: 0.5 }}>
            <AvailabilityStatusBadge item={category} kind="category" />
          </Box>
        ) : null}
        <Button
          size="small"
          fullWidth
          startIcon={<AddIcon />}
          onClick={(e) => {
            e.stopPropagation();
            onAddProduct?.();
          }}
          sx={{
            mt: 0.75,
            textTransform: 'none',
            color: 'var(--color-primary)',
            border: '1px solid var(--color-primary)',
            minHeight: 32,
          }}
        >
          Produto
        </Button>
      </Box>
    </Card>
  );
}
