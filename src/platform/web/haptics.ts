import type { HapticKind, Haptics } from '../platform';

const DURATION_MS: Record<HapticKind, number> = { light: 10, medium: 20, heavy: 35 };

type Vibrate = (pattern: number) => boolean;
type Tap = () => void;

function defaultVibrate(): Vibrate | null {
  const nav = (globalThis as { navigator?: { vibrate?: Vibrate } }).navigator;
  return nav && typeof nav.vibrate === 'function' ? nav.vibrate.bind(nav) : null;
}

interface NavLike {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}

/** iPhone and iPad Safari (iPadOS reports itself as a Mac with touch). */
export function isIos(nav: NavLike | undefined): boolean {
  if (!nav) return false;
  if (/iP(hone|ad|od)/.test(nav.userAgent ?? '')) return true;
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1;
}

/**
 * iOS Safari has no navigator.vibrate, but since iOS 18 toggling a `<input switch>` plays the
 * system's light keyboard tick. It only fires inside a user gesture (a tap's own handler),
 * which is where the app calls haptics. Elsewhere it does nothing.
 */
function defaultIosTap(): Tap | null {
  const g = globalThis as { document?: Document; navigator?: NavLike };
  const doc = g.document;
  if (!doc || typeof doc.createElement !== 'function' || !isIos(g.navigator)) return null;
  return () => {
    const label = doc.createElement('label');
    label.ariaHidden = 'true';
    label.style.display = 'none';
    const input = doc.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    doc.head.appendChild(label);
    label.click();
    label.remove();
  };
}

export class WebHaptics implements Haptics {
  private readonly vibrate: Vibrate | null;
  private readonly iosTap: Tap | null;

  constructor(
    vibrate: Vibrate | null = defaultVibrate(),
    iosTap: Tap | null = vibrate ? null : defaultIosTap(),
  ) {
    this.vibrate = vibrate;
    this.iosTap = iosTap;
  }

  impact(kind: HapticKind): void {
    try {
      if (this.vibrate) this.vibrate(DURATION_MS[kind]);
      else this.iosTap?.();
    } catch {
      // Some browsers throw before the first user gesture; haptics are optional.
    }
  }
}
