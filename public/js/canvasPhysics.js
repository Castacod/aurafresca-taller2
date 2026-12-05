/**
 * Campo de partículas flotantes interactivo inspirado en la estética de Google Antigravity.
 * Reacciona suavemente al puntero y adapta su paleta cromática al tema claro/oscuro.
 */

export function initAntigravityCanvas(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pointer = { x: -9999, y: -9999, active: false };
  let particles = [];
  let width = 0;
  let height = 0;
  let frameId = null;

  const paletteLight = ['#2563eb', '#0ea5e9', '#10b981', '#6366f1', '#f59e0b'];
  const paletteDark = ['#38bdf8', '#34d399', '#818cf8', '#22d3ee', '#fbbf24'];

  function getPalette() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return isDark ? paletteDark : paletteLight;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(54, Math.max(22, Math.floor((width * height) / 14000)));
    const colors = getPalette();

    particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45 - 0.12,
      radius: 2 + Math.random() * 3.4,
      colorIndex: idx % colors.length,
      alpha: 0.22 + Math.random() * 0.4
    }));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);
    const colors = getPalette();

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];

      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 130) {
          const force = (130 - dist) / 130;
          p.vx += (dx / dist) * force * 0.12;
          p.vy += (dy / dist) * force * 0.12;
        }
      }

      // Fricción suave + leve flotación ascendente (antigravedad)
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 - 0.004;
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < -12) p.x = width + 12;
      if (p.x > width + 12) p.x = -12;
      if (p.y < -12) p.y = height + 12;
      if (p.y > height + 12) p.y = -12;

      // Conexiones geométricas sutiles entre partículas cercanas
      for (let j = i + 1; j < particles.length; j += 1) {
        const q = particles[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 105) {
          ctx.beginPath();
          ctx.strokeStyle = colors[p.colorIndex];
          ctx.globalAlpha = (1 - d / 105) * 0.14;
          ctx.lineWidth = 1;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.fillStyle = colors[p.colorIndex];
      ctx.globalAlpha = p.alpha;
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    frameId = window.requestAnimationFrame(tick);
  }

  const hero = canvas.parentElement;
  if (hero) {
    hero.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
    });
    hero.addEventListener('pointerleave', () => {
      pointer.active = false;
    });
  }

  window.addEventListener('resize', resize);
  resize();
  tick();

  return () => {
    if (frameId) window.cancelAnimationFrame(frameId);
    window.removeEventListener('resize', resize);
  };
}
