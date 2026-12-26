import { render } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { isBlockingDialogOpen } from './isBlockingDialogOpen';

describe('isBlockingDialogOpen', () => {
  it('ignora diálogo keepMounted fechado que permanece no DOM', () => {
    render(<Dialog open={false} keepMounted>Mesa</Dialog>);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(isBlockingDialogOpen()).toBe(false);
  });

  it('reconhece diálogo aberto', () => {
    render(<Dialog open keepMounted>Cobrar</Dialog>);
    expect(isBlockingDialogOpen()).toBe(true);
  });

  it('reconhece alertdialog visível', () => {
    const node = document.createElement('div');
    node.setAttribute('role', 'alertdialog');
    document.body.appendChild(node);
    expect(isBlockingDialogOpen()).toBe(true);
    node.remove();
  });
});
