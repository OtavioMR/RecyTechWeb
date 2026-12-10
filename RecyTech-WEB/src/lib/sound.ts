const RADAR_SOUND_KEY = 'recytech_radar_sound';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function isRadarSoundEnabled(): boolean {
  try {
    const stored = localStorage.getItem(RADAR_SOUND_KEY);
    return stored === null ? true : stored === 'true';
  } catch {
    return true;
  }
}

export function setRadarSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(RADAR_SOUND_KEY, String(enabled));
  } catch {
    // ignora erro de armazenamento
  }
}

/**
 * Toca um alerta sonoro suave (dois tons ascendentes via Web Audio API)
 * ao chegar uma nova coleta no Radar do Catador.
 */
export function playNewPickupChime(): void {
  if (!isRadarSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, duration: 0.14 }, // D5
      { freq: 880, start: 0.13, duration: 0.22 }, // A5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.11, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }
  } catch {
    // Política de autoplay do navegador pode bloquear antes da primeira interação
  }
}
