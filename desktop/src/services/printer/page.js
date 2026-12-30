'use strict';

const PAPER_WIDTH_MICRONS = { 58: 58000, 80: 80000 };
const NARROW_WIDTH_MICRONS = 48000;

/**
 * Alguns drivers da bobina de 58 mm só aceitam página de até 48 mm, que é a área que a cabeça imprime.
 * Com 58 mm eles recebem a comanda, não dão erro e não imprimem nada. O texto já cabe em 44 mm:
 * sai só a folga da direita, que na página de 58 mm existe para a mesma cabeça de 48 mm.
 */
const NARROW_STYLE = '<style>@page{size:48mm auto;margin:0}html,body{width:48mm!important}body{padding:1.5mm 2mm!important}</style>';

function pageFor({ html, paper, narrowPage }) {
  if (paper !== '58' || !narrowPage) return { html, width: PAPER_WIDTH_MICRONS[paper] || PAPER_WIDTH_MICRONS[80] };
  const styled = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${NARROW_STYLE}</head>`) : `${NARROW_STYLE}${html}`;
  return { html: styled, width: NARROW_WIDTH_MICRONS };
}

module.exports = { pageFor };
