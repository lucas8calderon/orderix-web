import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import '../styles/SiteVideo.css';

const BASE = '/media/site';

/** Vídeos verticais (720x1280) com legenda gravada na imagem. */
export const SITE_VIDEOS = {
  operacao: { file: 'operacao-completa', title: 'Conheça a Weper', duration: '1min08' },
  pedido: { file: 'pedido-ao-resultado', title: 'Do pedido ao resultado', duration: '1min01' },
  conquista: { file: 'conquista-fidelizacao', title: 'Primeira compra e fidelidade', duration: '1min15' },
  multicanal: { file: 'multicanal', title: 'Weper Multicanal', duration: '53 s' },
  whatsapp: { file: 'whatsapp-fidelizacao', title: 'WhatsApp e fidelização', duration: '44 s' },
};

/** Capa com botão. O arquivo do vídeo só é baixado depois do toque. */
export function VideoPlayer({ video }) {
  const [open, setOpen] = useState(false);
  const player = useRef(null);
  useEffect(() => { if (open) player.current?.focus(); }, [open]);

  // Um vídeo por vez: ao tocar este, os outros da página param.
  const pauseOthers = (event) => {
    document.querySelectorAll('.site-video video').forEach((item) => { if (item !== event.currentTarget) item.pause(); });
  };

  return (
    <div className="site-video">
      {open ? (
        <video
          ref={player}
          src={`${BASE}/${video.file}.mp4`}
          poster={`${BASE}/${video.file}.webp`}
          aria-label={video.title}
          tabIndex={0}
          controls
          autoPlay
          playsInline
          onPlay={pauseOthers}
        />
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Assistir ao vídeo: ${video.title} (${video.duration})`}>
          <img src={`${BASE}/${video.file}.webp`} alt="" width={640} height={1138} loading="lazy" decoding="async" />
          <span className="site-video-play" aria-hidden="true"><Play size={28} fill="currentColor" strokeWidth={0} /></span>
          <span className="site-video-time" aria-hidden="true">{video.duration}</span>
        </button>
      )}
    </div>
  );
}

/** Vídeo de um lado, texto do outro. Serve à home e às páginas de funcionalidade. */
export function VideoSection({ id, video, title, text, points = [], actions, reverse = false }) {
  return (
    <section id={id} className="wp-section site-video-section" aria-labelledby={`${id}-title`}>
      <div className={`wp-container site-video-row${reverse ? ' site-video-row--reverse' : ''}`}>
        <VideoPlayer video={video} />
        <div className="site-video-copy">
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{text}</p>
          {points.length ? <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul> : null}
          {actions ? <div className="site-video-actions">{actions}</div> : null}
        </div>
      </div>
    </section>
  );
}
