let audioCtx: AudioContext | null = null;
let unlocked = false;
const unlockListeners = new Set<(state: boolean) => void>();

function notifyUnlock(state: boolean) {
  unlocked = state;
  unlockListeners.forEach((cb) => {
    try {
      cb(state);
    } catch {
      // ignore listener errors
    }
  });
}

function getOrCreateContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isAudioUnlocked(): boolean {
  if (unlocked) return true;
  if (audioCtx && audioCtx.state === 'running') {
    unlocked = true;
    return true;
  }
  return false;
}

export function subscribeAudioUnlock(cb: (state: boolean) => void): () => void {
  unlockListeners.add(cb);
  return () => {
    unlockListeners.delete(cb);
  };
}

/**
 * Must be called from a user gesture (tap / click) to unlock Web Audio in
 * browsers and Android WebView before automatic alert chimes can play.
 */
export async function unlockAudio(): Promise<boolean> {
  const ctx = getOrCreateContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Play a tiny silent buffer so iOS/Android WebView permanently unlocks audio
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);

    if (ctx.state === 'running') {
      notifyUnlock(true);
      return true;
    }
    notifyUnlock(true);
    return true;
  } catch {
    return false;
  }
}

/** Crisp 3-note ascending chime when a new Pending order arrives */
export function playNewOrderChime(forceUnlock = false) {
  if (!forceUnlock && !isAudioUnlocked()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    if (!forceUnlock) return;
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = [880, 1108.73, 1318.51]; // A5, C#6, E6

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.11);

    gain.gain.setValueAtTime(0.001, now + idx * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.11);
    osc.stop(now + idx * 0.11 + 0.3);
  });
}

/** Crisp supermarket barcode scanner confirmation beep */
export function playScanSuccessBeep() {
  const ctx = getOrCreateContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(1480, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.25, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

/** Short low double buzz when scanned barcode is not in the order */
export function playScanErrorBeep() {
  const ctx = getOrCreateContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;

  [0, 0.14].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now + offset);

    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.11);
  });
}
