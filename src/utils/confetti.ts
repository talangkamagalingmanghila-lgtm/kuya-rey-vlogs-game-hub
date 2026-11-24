import confetti from 'canvas-confetti';

const CELEBRATION_COLORS = [
  '#E11D48',
  '#F5B800',
  '#06B6D4',
  '#7C3AED',
  '#10B981',
  '#EA580C',
  '#FDE047',
  '#FFFFFF',
];

export function fireVictoryConfetti() {
  void confetti({
    particleCount: 95,
    spread: 85,
    origin: { y: 0.58 },
    colors: CELEBRATION_COLORS,
  });

  setTimeout(() => {
    void confetti({
      particleCount: 55,
      angle: 60,
      spread: 60,
      origin: { x: 0.08, y: 0.65 },
      colors: CELEBRATION_COLORS,
    });
    void confetti({
      particleCount: 55,
      angle: 120,
      spread: 60,
      origin: { x: 0.92, y: 0.65 },
      colors: CELEBRATION_COLORS,
    });
  }, 200);
}

/**
 * Multi-wave fireworks + side confetti cannons for the Grand "CONGRATS!" Winner Modal.
 */
export function fireGrandWinnerCelebration() {
  // Center big blast
  void confetti({
    particleCount: 125,
    spread: 115,
    startVelocity: 48,
    origin: { x: 0.5, y: 0.52 },
    colors: CELEBRATION_COLORS,
    zIndex: 9999,
  });

  // Left & Right side cannons
  setTimeout(() => {
    void confetti({
      particleCount: 75,
      angle: 55,
      spread: 72,
      startVelocity: 58,
      origin: { x: 0.04, y: 0.72 },
      colors: CELEBRATION_COLORS,
      zIndex: 9999,
    });
    void confetti({
      particleCount: 75,
      angle: 125,
      spread: 72,
      startVelocity: 58,
      origin: { x: 0.96, y: 0.72 },
      colors: CELEBRATION_COLORS,
      zIndex: 9999,
    });
  }, 180);

  // Star-shaped sky fireworks bursts
  setTimeout(() => {
    void confetti({
      particleCount: 55,
      spread: 360,
      ticks: 90,
      gravity: 0.65,
      decay: 0.93,
      startVelocity: 32,
      shapes: ['star'],
      origin: { x: 0.25, y: 0.28 },
      colors: ['#FDE047', '#F5B800', '#FFFFFF', '#FF0033'],
      zIndex: 9999,
    });
    void confetti({
      particleCount: 55,
      spread: 360,
      ticks: 90,
      gravity: 0.65,
      decay: 0.93,
      startVelocity: 32,
      shapes: ['star'],
      origin: { x: 0.75, y: 0.26 },
      colors: ['#06B6D4', '#FDE047', '#E11D48', '#FFFFFF'],
      zIndex: 9999,
    });
  }, 440);

  // High shower finale
  setTimeout(() => {
    void confetti({
      particleCount: 90,
      spread: 145,
      startVelocity: 36,
      origin: { x: 0.5, y: 0.2 },
      colors: CELEBRATION_COLORS,
      zIndex: 9999,
    });
  }, 760);
}

export function fireGoldenIntroConfetti() {
  const goldPalette = ['#F5B800', '#FDE047', '#FEF08A', '#FFFFFF', '#FF0033'];

  void confetti({
    particleCount: 120,
    spread: 110,
    startVelocity: 48,
    origin: { x: 0.5, y: 0.52 },
    colors: goldPalette,
  });

  setTimeout(() => {
    void confetti({
      particleCount: 65,
      angle: 55,
      spread: 75,
      startVelocity: 55,
      origin: { x: 0.05, y: 0.72 },
      colors: goldPalette,
    });
    void confetti({
      particleCount: 65,
      angle: 125,
      spread: 75,
      startVelocity: 55,
      origin: { x: 0.95, y: 0.72 },
      colors: goldPalette,
    });
  }, 180);

  setTimeout(() => {
    void confetti({
      particleCount: 75,
      spread: 140,
      startVelocity: 38,
      origin: { x: 0.5, y: 0.25 },
      colors: goldPalette,
    });
  }, 420);
}
