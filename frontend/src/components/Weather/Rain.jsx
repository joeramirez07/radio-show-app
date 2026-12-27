import { useEffect, useRef } from 'react';

const rand = (a, b) => a + Math.random() * (b - a);

// One water bead, drawn once and reused: dark rim, light pooled at the bottom, a glint on top
function makeBead() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const body = g.createRadialGradient(32, 42, 4, 32, 32, 30);
  body.addColorStop(0, 'rgba(226, 232, 255, 0.62)');
  body.addColorStop(0.6, 'rgba(160, 170, 215, 0.3)');
  body.addColorStop(0.92, 'rgba(22, 20, 44, 0.5)');
  body.addColorStop(1, 'rgba(22, 20, 44, 0)');
  g.fillStyle = body;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  g.beginPath();
  g.ellipse(24, 19, 5, 3.4, -0.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

// Droplets on a window: small beads sit still, bigger ones slide down and leave a trail
export default function Rain() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    const bead = makeBead();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let beads = [];
    let slides = [];
    let frame = 0;
    let last = 0;

    const newBead = () => ({ x: rand(0, w), y: rand(0, h), r: rand(1.5, 5.5), life: 1, fade: 0 });
    const newSlide = (y) => ({ x: rand(0, w), y, r: rand(6, 10), speed: 0, target: rand(20, 90), wait: rand(0, 2), mark: y });
    const draw = (d) => {
      g.globalAlpha = Math.max(0, d.life ?? 1);
      const tall = d.speed ? 1 + Math.min(d.speed / 160, 0.6) : 1.08;
      g.drawImage(bead, d.x - d.r, d.y - d.r * tall, d.r * 2, d.r * 2 * tall);
    };

    const paint = () => {
      g.clearRect(0, 0, w, h);
      beads.forEach(draw);
      slides.forEach(draw);
    };

    const step = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      for (const s of slides) {
        s.wait -= dt;
        if (s.wait <= 0) { // drops stick, then let go again
          s.wait = rand(0.6, 2.4);
          s.target = Math.random() < 0.3 ? 4 : rand(40, 170);
        }
        s.speed += (s.target - s.speed) * dt * 3;
        s.y += s.speed * dt;
        s.x += Math.sin(s.y / 23) * s.speed * dt * 0.06;
        if (s.y - s.mark > 15) {
          s.mark = s.y;
          beads.push({ x: s.x + rand(-1.5, 1.5), y: s.y - s.r * 1.6, r: rand(1.2, 2.8), life: 0.9, fade: 0.22 });
        }
        if (s.y > h + 20) Object.assign(s, newSlide(-20));
      }
      for (const b of beads) b.life -= b.fade * dt;
      beads = beads.filter((b) => b.life > 0);
      paint();
      frame = requestAnimationFrame(step);
    };

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * scale;
      canvas.height = h * scale;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      const area = w * h;
      beads = Array.from({ length: Math.min(260, Math.round(area / 3200)) }, newBead);
      slides = Array.from({ length: Math.min(26, 6 + Math.round(area / 45000)) }, () => newSlide(rand(0, h)));
      paint();
    };

    // Phones fire resize when the address bar hides; only a new width matters
    const onResize = () => { if (window.innerWidth !== w || window.innerHeight > h) resize(); };

    resize();
    window.addEventListener('resize', onResize);
    if (!still) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas ref={ref} className="Sky-rain" />;
}
