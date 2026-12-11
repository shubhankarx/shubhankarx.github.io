// Adapted from AlignmentLaw, SeparationLaw, CohesionLaw and Bird::computeLaws
// in Life of Boids (Apache 2.0). Changes for this browser version include
// a wraparound field, omnidirectional neighbors, adjustable weights and canvas rendering.
function createFlock(canvas, {count = 96, worldHeight = 340, tick = 1000 / 30} = {}) {
  const ctx = canvas.getContext('2d');
  const weights = {alignment: 0.18, separation: 2.5, cohesion: 0.012};
  let worldWidth = 800;
  let birds = [];
  let playing = false;
  let frame = 0;
  let lastTime = 0;
  let remainder = 0;
  let steps = 0;

  function resetFlock() {
    resize();
    let seed = 2025;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    birds = Array.from({length: count}, () => {
      const heading = random() * 2 * Math.PI;
      return {x: random() * worldWidth, y: random() * worldHeight,
        vx: 2 * Math.cos(heading), vy: 2 * Math.sin(heading), phase: random() * Math.PI * 2};
    });
    steps = remainder = lastTime = 0;
    draw();
  }

  function advance() {
    for (const bird of birds) {
      let count = 0, alignX = 0, alignY = 0, separateX = 0, separateY = 0, cohereX = 0, cohereY = 0;
      for (const other of birds) {
        if (other === bird) continue;
        let dx = other.x - bird.x, dy = other.y - bird.y;
        dx -= Math.round(dx / worldWidth) * worldWidth;
        dy -= Math.round(dy / worldHeight) * worldHeight;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared > 50 * 50) continue;
        count++;
        alignX += other.vx;
        alignY += other.vy;
        if (distanceSquared > 0) {
          separateX -= dx / distanceSquared;
          separateY -= dy / distanceSquared;
        }
        if (distanceSquared > 30 * 30) {
          cohereX += dx;
          cohereY += dy;
        }
      }
      const divisor = count || 1;
      let ax = (weights.alignment * alignX + weights.cohesion * cohereX) / divisor + weights.separation * separateX;
      let ay = (weights.alignment * alignY + weights.cohesion * cohereY) / divisor + weights.separation * separateY;
      const force = Math.hypot(ax, ay);
      if (force > 5) { ax /= force; ay /= force; }
      bird.nextX = bird.vx + ax;
      bird.nextY = bird.vy + ay;
      const scale = Math.max(1, Math.hypot(bird.nextX, bird.nextY) / 5);
      bird.nextX /= scale;
      bird.nextY /= scale;
    }
    // Commit the new velocities together so every bird sees the same flock snapshot.
    for (const bird of birds) {
      bird.vx = bird.nextX;
      bird.vy = bird.nextY;
      bird.x = (bird.x + bird.vx + worldWidth) % worldWidth;
      bird.y = (bird.y + bird.vy + worldHeight) % worldHeight;
    }
    steps++;
  }

  function draw() {
    ctx.setTransform(canvas.width / worldWidth, 0, 0, canvas.height / worldHeight, 0, 0);
    ctx.clearRect(0, 0, worldWidth, worldHeight);
    ctx.fillStyle = '#243f49';
    for (const bird of birds) {
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(Math.atan2(bird.vy, bird.vx));
      const wing = 4.8 + 1.4 * Math.sin(steps * 0.26 + bird.phase);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(1.6, -1.3, -2.8, -wing);
      ctx.quadraticCurveTo(-2.5, -2.4, -0.8, -0.6);
      ctx.lineTo(-3.6, 0);
      ctx.lineTo(-0.8, 0.6);
      ctx.quadraticCurveTo(-2.5, 2.4, -2.8, wing);
      ctx.quadraticCurveTo(1.6, 1.3, 4, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = worldHeight * rect.width / rect.height;
    for (const bird of birds) bird.x *= width / worldWidth;
    worldWidth = width;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    draw();
  }

  function animate(now) {
    remainder += lastTime ? Math.min(now - lastTime, 100) : 0;
    lastTime = now;
    if (remainder >= tick) {
      while (remainder >= tick) { advance(); remainder -= tick; }
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    if (playing && !document.hidden) frame = requestAnimationFrame(animate);
  }

  function setPlaying(value) {
    playing = value;
    updatePlayback();
  }

  resetFlock();
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', updatePlayback);
  return {weights, resetFlock, setPlaying};
}
