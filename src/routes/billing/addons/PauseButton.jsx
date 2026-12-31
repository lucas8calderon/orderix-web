import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';

export function PauseButton({ paused, onChange }) {
  return (
    <button type="button" className="cx-pause" onClick={() => onChange(!paused)}>
      {paused ? <PlayArrowIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
      {paused ? 'Continuar demonstração' : 'Pausar demonstração'}
    </button>
  );
}
