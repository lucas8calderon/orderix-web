/**
 * Diálogo realmente aberto na tela. O Atendimento mantém montados os formulários
 * de mesa e comanda (`keepMounted`): fechados, eles continuam no DOM com
 * `role="dialog"` dentro de um modal `aria-hidden`. `querySelector('[role="dialog"]')`
 * encontrava esses nós e bloqueava F2, F4, F8, Ctrl+K e Ctrl+Enter no balcão.
 */
export function isBlockingDialogOpen(root = document) {
  const dialogs = root.querySelectorAll('[role="dialog"], [role="alertdialog"]');
  for (const dialog of dialogs) {
    if (dialog.closest('[aria-hidden="true"], [hidden]')) continue;
    if (typeof window !== 'undefined' && window.getComputedStyle) {
      const style = window.getComputedStyle(dialog);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
    }
    return true;
  }
  return false;
}
