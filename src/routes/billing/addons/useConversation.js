import { useState } from 'react';
import { useFrames } from './useFrames';

const TYPING_MS = 1400;
const WRITE_MS_PER_CHAR = 55;
const PAUSE_MS = 5000;

/**
 * Quadros de uma conversa: cada mensagem do cliente é escrita no campo e enviada; cada mensagem da loja passa por
 * "digitando...", chega e fica lida. No fim há uma pausa e a conversa recomeça.
 */
export function buildFrames(messages) {
  const frames = [{ shown: 0, read: 0, ms: 700 }];
  messages.forEach((message, index) => {
    if (message.from === 'client') {
      frames.push({ shown: index, read: index, writing: message.text, ms: Math.max(900, message.text.length * WRITE_MS_PER_CHAR) });
      frames.push({ shown: index + 1, read: index + 1, ms: 700 });
    } else {
      frames.push({ shown: index, read: index, typing: true, ms: TYPING_MS });
      frames.push({ shown: index + 1, read: index, ms: 700 });
      frames.push({ shown: index + 1, read: index + 1, ms: message.hold || 1300 });
    }
  });
  frames.push({ shown: messages.length, read: messages.length, ms: PAUSE_MS });
  frames.push({ shown: messages.length, read: messages.length, leaving: true, ms: 400 });
  return frames;
}

/** Sem animação no aparelho, mostra a conversa completa e parada. */
export function useConversation(messages, playing) {
  const [frames] = useState(() => buildFrames(messages));
  return useFrames(frames, playing, { shown: messages.length, read: messages.length, ms: 0 });
}
