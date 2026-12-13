import React from 'react';
import { Box, Typography } from '@mui/material';

/** Linha com "- " é item; as demais são títulos (Novidades, Melhorias, Correções) ou parágrafos. */
export function parseNotes(text) {
  const groups = [];
  String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).forEach((line) => {
    if (line.startsWith('- ')) {
      if (!groups.length) groups.push({ title: '', items: [] });
      groups[groups.length - 1].items.push(line.slice(2));
    } else {
      groups.push({ title: line, items: [] });
    }
  });
  return groups;
}

/** O texto vem do arquivo da versão e é mostrado sempre como texto, nunca como HTML. */
export function ReleaseNotes({ text }) {
  return (
    <Box sx={{ maxWidth: '68ch', display: 'grid', gap: 2 }}>
      {parseNotes(text).map((group, index) => (
        <Box key={`${index}-${group.title}`}>
          {group.title ? <Typography sx={{ fontWeight: group.items.length ? 600 : 400 }}>{group.title}</Typography> : null}
          {group.items.length ? (
            <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, color: 'text.secondary', '& li + li': { mt: 0.5 } }}>
              {group.items.map((item) => <li key={item}>{item}</li>)}
            </Box>
          ) : null}
        </Box>
      ))}
    </Box>
  );
}
