const COLOURS = ['#7f1625', '#ff7ec0', '#ffcfda', '#c3c8ff', '#d5d342', '#ffa67d'];
const PIECES = 140;
const LIFETIME_MS = 4000;

/** A burst of candy confetti over the page. Skipped for people who ask for less motion. */
export function celebrate() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < PIECES; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = COLOURS[i % COLOURS.length]!;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    piece.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    piece.style.setProperty('--drift', `${Math.random() * 240 - 120}px`);
    piece.style.setProperty('--spin', `${Math.random() * 1440 - 720}deg`);
    // A mix of round sweets and paper strips.
    if (i % 3 === 0) piece.className = 'round';
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), LIFETIME_MS);
}
