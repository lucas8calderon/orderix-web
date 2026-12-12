'use strict';

/**
 * Posição e tamanho das janelas. Pura: recebe a lista de monitores para poder ser testada.
 * Se o monitor salvo não estiver mais ligado, a janela volta para o monitor principal.
 */
const MIN_WIDTH = 1024;
const MIN_HEIGHT = 640;

function intersects(bounds, area) {
  const overlapX = Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
  const overlapY = Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
  // Pelo menos 120x80 px visíveis para o operador conseguir arrastar a janela.
  return overlapX >= 120 && overlapY >= 80;
}

function validBounds(value) {
  return value && ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(value[key]))
    && value.width >= 200 && value.height >= 150;
}

/**
 * Menor tamanho da janela. Em notebook 1366x768 com a escala do Windows em 125%, a área útil tem uns
 * 1093x574: um mínimo fixo de 640 de altura deixaria a base da janela fora da tela.
 */
function minimumSize(displays, primary) {
  const areas = [...(displays || []), primary].map((display) => display?.workArea || display?.bounds).filter(Boolean);
  return {
    minWidth: Math.min(MIN_WIDTH, ...areas.map((area) => area.width)),
    minHeight: Math.min(MIN_HEIGHT, ...areas.map((area) => area.height)),
  };
}

function restoreBounds(saved, displays, primary) {
  const workArea = primary?.workArea || { x: 0, y: 0, width: 1366, height: 768 };
  const fallback = {
    width: Math.min(1440, workArea.width),
    height: Math.min(900, workArea.height),
  };
  fallback.x = workArea.x + Math.round((workArea.width - fallback.width) / 2);
  fallback.y = workArea.y + Math.round((workArea.height - fallback.height) / 2);
  if (!saved || !validBounds(saved.bounds)) return { bounds: fallback, maximized: null, fullScreen: false };
  const onScreen = (displays || []).some((display) => intersects(saved.bounds, display.workArea || display.bounds));
  return {
    bounds: onScreen ? saved.bounds : fallback,
    maximized: typeof saved.maximized === 'boolean' ? saved.maximized : null,
    fullScreen: onScreen && saved.fullScreen === true,
  };
}

module.exports = { restoreBounds, minimumSize, intersects, MIN_WIDTH, MIN_HEIGHT };
