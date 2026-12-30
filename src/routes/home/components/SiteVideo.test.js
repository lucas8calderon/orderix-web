import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react';
import { CHANNEL_NOTE } from '../../billing/addons/weperConnectModel';
import ConnectSection from './ConnectSection';
import { SITE_VIDEOS, VideoPlayer } from './SiteVideo';

const open = (video) => fireEvent.click(screen.getByRole('button', { name: new RegExp(video.title) }));

test('o vídeo só entra na página depois do toque na capa', () => {
  const { container } = render(<VideoPlayer video={SITE_VIDEOS.operacao} />);
  expect(container.querySelector('video')).toBeNull();
  open(SITE_VIDEOS.operacao);
  const video = container.querySelector('video');
  expect(video).toHaveAttribute('src', '/media/site/operacao-completa.mp4');
  expect(video).toHaveAttribute('controls');
  expect(video).toHaveFocus();
});

test('ao tocar um vídeo, os outros param', () => {
  const pause = jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const { container } = render(<><VideoPlayer video={SITE_VIDEOS.pedido} /><VideoPlayer video={SITE_VIDEOS.conquista} /></>);
  open(SITE_VIDEOS.pedido);
  open(SITE_VIDEOS.conquista);
  const [first, second] = container.querySelectorAll('video');
  fireEvent.play(second);
  expect(pause.mock.instances).toEqual([first]);
  pause.mockRestore();
});

test('todo vídeo tem arquivo e capa publicados', () => {
  Object.values(SITE_VIDEOS).forEach(({ file }) => ['mp4', 'webp'].forEach((type) => {
    expect(fs.existsSync(path.join(process.cwd(), 'public/media/site', `${file}.${type}`))).toBe(true);
  }));
});

test('o Weper Connect mostra os vídeos do WhatsApp e do Multicanal, com a observação de liberação', () => {
  render(<ConnectSection offer={null} />);
  [SITE_VIDEOS.whatsapp, SITE_VIDEOS.multicanal].forEach(({ title }) => {
    expect(screen.getByRole('button', { name: new RegExp(title) })).toBeInTheDocument();
  });
  expect(screen.getByText(/liberados loja a loja/)).toBeInTheDocument();
  expect(screen.getAllByText(CHANNEL_NOTE)).toHaveLength(2);
});
