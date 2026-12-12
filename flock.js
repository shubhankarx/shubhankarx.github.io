// Adapted from AlignmentLaw, SeparationLaw, CohesionLaw and Bird::computeLaws
// in Life of Boids (Apache 2.0). Changes for this browser version include
// a wraparound field, omnidirectional neighbors, adjustable weights and canvas rendering.
const birdShapes = {
  classic: null,
  swallow: new Path2D('M5 0 Q3 -1.6 1 -1.3 L-5 -8 Q-4 -3 -1.9 -1.1 L-7 -2.6 L-4.1 0 L-7 2.6 L-1.9 1.1 Q-4 3 -5 8 L1 1.3 Q3 1.6 5 0Z'),
  gull: new Path2D('M5.6 0 Q4 -1.4 2 -1.4 Q1 -4.7 -1.2 -6.2 L-5.8 -9 Q-4.8 -6.4 -2.8 -4.7 Q-2 -2.5 -2.6 -1 L-5.6 -1.4 L-5.2 1.4 L-2.6 1 Q-2 2.5 -2.8 4.7 Q-4.8 6.4 -5.8 9 L-1.2 6.2 Q1 4.7 2 1.4 Q4 1.4 5.6 0Z'),
  crane: new Path2D('M9 0 L7.1 -.7 Q6 -1.1 5.4 -.5 L2 -.7 Q.1 -4 -2.6 -7.7 L-3.8 -8.2 L-3.6 -6.9 L-5.2 -7.7 L-4.7 -6.1 L-6 -6.5 Q-5 -3 -2.6 -1.1 L-8.7 -1 L-8.7 -.4 L-3 0 L-8.7 .5 L-8.7 1.2 L-2.6 1.1 Q-5 3 -6 6.5 L-4.7 6.1 L-5.2 7.7 L-3.6 6.9 L-3.8 8.2 L-2.6 7.7 Q.1 4 2 .7 L5.4 .5 Q6 1.1 7.1 .7Z')
};
const birdStyles = Object.keys(birdShapes);
const birdPalettes = {
  ink: ['#243f49'],
  lagoon: ['#19798c', '#2350a0', '#319d96', '#6283bb'],
  sunset: ['#d04e36', '#ec9750', '#9e4876', '#c57049'],
  wildflower: ['#7850a7', '#d06a9d', '#477d5f', '#c6a031']
};
const defaultBirds = {style: 'classic', palette: 'ink', color: '#267ab1'};

function validBirds(value) {
  return {
    style: value?.style === 'mixed' || birdStyles.includes(value?.style) ? value.style : defaultBirds.style,
    palette: value?.palette === 'custom' || Object.hasOwn(birdPalettes, value?.palette) ? value.palette : defaultBirds.palette,
    color: /^#[0-9a-f]{6}$/i.test(value?.color) ? value.color : defaultBirds.color
  };
}

function birdInks(appearance) {
  const colors = appearance.palette === 'custom' ? [appearance.color] : birdPalettes[appearance.palette];
  return colors.map(fill => {
    const rgb = parseInt(fill.slice(1), 16);
    const brightness = .299 * (rgb >> 16) + .587 * (rgb >> 8 & 255) + .114 * (rgb & 255);
    return {fill, edge: brightness > 145 ? '#28343c' : '#f3ece0'};
  });
}

// All silhouettes face right. The flock and the enlarged options sample share this drawing.
function paintBird(ctx, appearance, inks, index, beat) {
  const style = appearance.style === 'mixed' ? birdStyles[index % birdStyles.length] : appearance.style;
  const ink = inks[(index + Math.floor(index / birdStyles.length)) % inks.length];
  ctx.fillStyle = ink.fill;
  const shape = birdShapes[style];
  if (shape) {
    ctx.scale(1, .90 + .15 * beat);
  } else {
    const wing = 4.8 + 1.4 * beat;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.quadraticCurveTo(1.6, -1.3, -2.8, -wing);
    ctx.quadraticCurveTo(-2.5, -2.4, -0.8, -0.6);
    ctx.lineTo(-3.6, 0);
    ctx.lineTo(-0.8, 0.6);
    ctx.quadraticCurveTo(-2.5, 2.4, -2.8, wing);
    ctx.quadraticCurveTo(1.6, 1.3, 4, 0);
  }
  if (appearance.palette !== 'ink') {
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = .7;
    ctx.lineJoin = 'round';
    if (shape) ctx.stroke(shape); else ctx.stroke();
  }
  if (shape) ctx.fill(shape); else ctx.fill();
}

function mountBirdOptions(host, onChange) {
  const key = 'flock-appearance';
  let value = {...defaultBirds};
  try { value = validBirds(JSON.parse(localStorage.getItem(key))); } catch {}
  host.innerHTML = '<legend>Bird appearance</legend><div class="bird-options-grid">' +
    '<canvas class="bird-sample" width="480" height="100" aria-label="Bird appearance preview" role="img"></canvas>' +
    '<label>Bird style<select name="bird-style"></select></label><label>Color palette<select name="bird-palette"></select></label>' +
    '<label class="bird-custom" hidden>Custom color<input type="color" name="bird-color"></label></div>';
  const [style, palette] = host.querySelectorAll('select');
  const picker = host.querySelector('input');
  const sample = host.querySelector('canvas');
  for (const name of [...birdStyles, 'mixed']) {
    style.add(new Option(name === 'mixed' ? 'Mixed flock' : name[0].toUpperCase() + name.slice(1), name));
  }
  for (const name of [...Object.keys(birdPalettes), 'custom']) {
    palette.add(new Option(name === 'custom' ? 'Custom color' : name[0].toUpperCase() + name.slice(1), name));
  }
  function display() {
    style.value = value.style;
    palette.value = value.palette;
    picker.value = value.color;
    picker.parentElement.hidden = value.palette !== 'custom';
    const ctx = sample.getContext('2d');
    ctx.clearRect(0, 0, sample.width, sample.height);
    const inks = birdInks(value);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(60 + i * 120, 52);
      ctx.rotate(-.55 + i * .09);
      ctx.scale(4.7, 4.7);
      paintBird(ctx, value, inks, i, .4);
      ctx.restore();
    }
    onChange(value);
  }
  function apply(next) {
    value = validBirds(next);
    display();
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  function edit() { apply({style: style.value, palette: palette.value, color: picker.value}); }
  style.addEventListener('change', edit);
  palette.addEventListener('change', edit);
  picker.addEventListener('input', edit);
  display();
  host.hidden = false;
  return {get value() { return value; }, reset() { apply(defaultBirds); }};
}

function createFlock(canvas, {count = 96, worldHeight = 340, tick = 1000 / 30, appearance = defaultBirds} = {}) {
  const ctx = canvas.getContext('2d');
  const weights = {alignment: 0.18, separation: 2.5, cohesion: 0.012};
  let look = validBirds(appearance);
  let inks = birdInks(look);
  canvas.dataset.birdPalette = look.palette;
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
    for (let i = 0; i < birds.length; i++) {
      const bird = birds[i];
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(Math.atan2(bird.vy, bird.vx));
      paintBird(ctx, look, inks, i, Math.sin(steps * .26 + bird.phase));
      ctx.restore();
    }
  }

  function setAppearance(next) {
    look = validBirds(next);
    inks = birdInks(look);
    canvas.dataset.birdPalette = look.palette;
    draw();
  }

  // A tap in the Lab preview gives nearby birds an outward kick. Paint the
  // first step immediately so a paused or reduced-motion flock responds too.
  function scatter(xFraction, yFraction) {
    const radius = worldHeight * .72;
    for (const bird of birds) {
      const dx = bird.x - xFraction * worldWidth;
      const dy = bird.y - yFraction * worldHeight;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius) continue;
      const angle = distance ? Math.atan2(dy, dx) : bird.phase;
      const strength = 1 - distance / radius;
      bird.vx = Math.cos(angle) * (2 + 3 * strength);
      bird.vy = Math.sin(angle) * (2 + 3 * strength);
      bird.x = (worldWidth + bird.x + 4 * strength * bird.vx) % worldWidth;
      bird.y = (worldHeight + bird.y + 4 * strength * bird.vy) % worldHeight;
    }
    draw();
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
  return {weights, resetFlock, setPlaying, setAppearance, scatter};
}
