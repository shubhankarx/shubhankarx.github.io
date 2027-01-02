// The homepage trains a small classifier on saved photo features. Only the
// examples in the training strip are ever passed to trainRound.
(function () {
  'use strict';
  const STEPS = [
    { name: 'Give examples', theory: 'People should be able to produce their data to teach the system', cite: 'Caramiaux 2023, p. 55', ours: 'Start with two expressions. Each photo supplies seven detector scores and one label for training.' },
    { name: 'Train', theory: 'the model gets updated immediately in response to user input', cite: 'Amershi and others 2014', ours: 'A round uses every training photo once. Lower loss means the scores fit those labels better. Watch how many new photos match.' },
    { name: 'Read the predictions', theory: 'People should receive immediate feedback about the model\u2019s predictions and uncertainty', cite: 'Caramiaux 2023, p. 55', ours: 'Compare the detector and the model. What happens when the detector’s top label has no training examples?' },
    { name: 'Adjust the input', theory: 'interactively examine the impact of their actions and adapt subsequent inputs to obtain desired behaviors', cite: 'Amershi and others 2014', ours: 'Find the expression with the most misses. Add a different example and check the same photos again.' }
  ];

  const inputs = ['neutral', 'happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised'];
  const labels = ['Happy', 'Neutral', 'Surprised', 'Angry', 'Sad', 'Fearful', 'Disgusted'];
  const positions = [[.74,.82], [.50,.50], [.74,.18], [.26,.18], [.26,.82], [.85,.50], [.15,.50]];
  const distance2 = (x, y, [px, py]) => (x - px) ** 2 + ((y - py) * .75) ** 2;
  const src = row => '/home/data/emoplay/' + row.id + '.jpg';
  const features = row => inputs.map(key => row.reading.ex[key]);
  const best = scores => scores.indexOf(Math.max(...scores));
  const percent = n => Math.round(n * 100) + '%';
  const rounds = 20;

  function lesson(rows, M) {
    const byId = id => rows.find(row => row.id === id);
    const one = [0, 27, 'new-p373', 40].map(byId);
    const anchors = one.concat([41, 43, 'new-10'].map(byId));
    const sets = {
      initial: one.slice(0, 3),
      one,
      skew: one.concat(['new-1', 'new-8', 'new-6', 'new-0'].map(byId)),
      even: one.concat(['new-1', 'new-4', 'new-16', 'new-7'].map(byId))
    };
    const challenge = byId(39);
    const labelOf = row => labels.findIndex(name => name.toLowerCase() === row.label);
    // Lock the comparison across every preset, including other photos of a training subject.
    const people = new Set([...Object.values(sets).flat(), ...anchors].map(row => row.who));
    const check = rows.filter(row => !people.has(row.who) && row.reading.found && labelOf(row) >= 0 && labelOf(row) < one.length);
    const tests = ['new-2', 'new-12', 37].map(byId);
    // Include the three expressions outside the fixed four-label benchmark
    // on the first pass, before the second look at the challenge photo.
    const extras = anchors.slice(one.length);
    const remaining = rows.filter(row => row !== challenge && !one.includes(row) && !tests.includes(row));

    // At a pin, use its exact detector scores. Elsewhere weight nearby photos
    // more strongly. Blends are only for probing, never training or scoring.
    const vectors = anchors.map(features);
    function blend(x, y) {
      const sums = inputs.map(() => 0);
      let total = 0;
      for (let i = 0; i < positions.length; i++) {
        const d = distance2(x, y, positions[i]);
        if (!d) return vectors[i];
        const weight = 1 / (d * d);
        total += weight;
        for (let j = 0; j < inputs.length; j++) sums[j] += weight * vectors[i][j];
      }
      return sums.map(v => v / total);
    }
    function run(key) {
      const model = M.createModel(labels.length, { inputs: inputs.length });
      const group = Array.isArray(key) ? key : sets[key];
      const data = group.map(row => ({ features: features(row), label: labelOf(row) }));
      const scores = row => row.reading.found ? M.predict(model, features(row)) : null;
      const losses = [];
      function train(n) {
        let info;
        for (let r = 0; r < n; r++) {
          info = M.trainRound(model, data);
          losses.push(info.loss);
        }
        const groups = one.map(() => ({ hits: 0, total: 0 }));
        let hits = 0;
        for (const row of check) {
          const index = labelOf(row);
          groups[index].total++;
          if (best(scores(row)) === index) { hits++; groups[index].hits++; }
        }
        return { fit: Math.round(info.accuracy * data.length), size: data.length, loss: info.loss,
          hits, total: check.length, groups, losses: losses.slice() };
      }
      return { train, scores, at: (x, y) => M.predict(model, blend(x, y)) };
    }
    return { sets, anchors, positions, extras, check, challenge, tests, remaining, run };
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = lesson;
    return;
  }
  const root = document.getElementById('iml-home');
  if (!root || !window.ImlModel) return;
  const M = window.ImlModel;
  const $ = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('.ih-tab')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = Number(new URLSearchParams(location.search).get('imlstill'));

  function start(rows) {
    const { sets, anchors, extras, check, challenge, tests, remaining, run } = lesson(rows, M);
    const training = sets.one;
    const photos = window.ImlPhotos;
    const viewButtons = [...root.querySelectorAll('[data-layout]')];
    let layout = 'auto', learning = [], sample = [], hasScores = false;
    function tiles(selector, n) {
      return Array.from({ length: n }, () => {
        const card = photos.tile();
        $(selector).append(card);
        return card;
      });
    }
    const slots = tiles('.ih-examples', sets.even.length + anchors.length - training.length);
    const testSlots = tiles('.ih-tests', 4);
    for (const row of rows) {
      const item = document.createElement('li'), link = document.createElement('a');
      link.href = row.page;
      link.textContent = row.who + ' · ' + row.licence;
      item.append(link, ' · ' + row.author);
      $('details ol').append(item);
    }

    const photo = $('.ih-photo img'), box = $('.ih-photo span');
    let current;
    function frame() {
      box.hidden = true;
      photo.style.visibility = photo.complete ? '' : 'hidden';
      if (!photo.complete) return;
      if (!current?.reading.found || !photo.naturalWidth) return;
      // Account for the letterbox around a landscape photo in the portrait slot.
      const scale = Math.min(photo.width / photo.naturalWidth, photo.height / photo.naturalHeight);
      const w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
      const [x,y,bw,bh] = current.reading.box;
      Object.assign(box.style, {
        left: ((photo.width - w) / 2 + x * w) + 'px', top: ((photo.height - h) / 2 + y * h) + 'px',
        width: bw * w + 'px', height: bh * h + 'px'
      });
      box.hidden = false;
    }
    photo.onload = frame;
    new ResizeObserver(frame).observe(photo);
    function show(row, role, caption, story) {
      if (current !== row) {
        current = row;
        box.hidden = true;
        photo.alt = row.who;
        photo.src = src(row);
      }
      $('.ih-report .ih-lbl').textContent = role;
      $('.ih-verdict').textContent = row.who;
      $('.ih-sub').textContent = caption;
      photos.badge($('.ih-sub'), row.label || '');
      $('.ih-story').textContent = story;
    }

    let model, before, cycle = 0;
    let custom = false, testPhoto = challenge, pool = anchors;
    let mix = 'one', duration = rounds, comparing = false;
    const mixButtons = [...root.querySelectorAll('[data-set]')];
    const roundButtons = [...root.querySelectorAll('[data-rounds]')];
    function metrics(info) {
      hasScores = !!info;
      mapDirty = true;
      $('.ih-fit').textContent = info ? info.fit + ' / ' + info.size : '—';
      $('.ih-test').textContent = (info ? info.hits : '—') + ' / ' + check.length;
      $('.ih-loss').textContent = info ? info.loss.toFixed(2) : '—';
      const losses = info?.losses || [];
      const initial = losses[0] || 1;
      $('.ih-curve').setAttribute('points', losses.map((loss, i) =>
        (i * 60 / Math.max(1, losses.length - 1)) + ',' + (20 - 18 * loss / initial)).join(' '));
    }
    function setExamples(n, active, group = training) {
      learning = group.slice(0, n);
      $('.ih-count').textContent = n + (n === 1 ? ' example' : ' examples');
      $('.ih-examples').classList.toggle('double', n > 4);
      slots.forEach((slot, i) => {
        slot.hidden = i >= Math.max(n, 4);
        slot.toggleAttribute('data-added', i < n);
        slot.toggleAttribute('data-current', i === active);
      });
    }
    function drawTile(card, row, withScores) {
      const img = card.firstChild;
      if (!row) {
        photos.assign(card, '+');
        photos.predict(card);
        return;
      }
      if (img.getAttribute('src') !== src(row)) {
        img.alt = row.who;
        img.onload = () => { img.style.visibility = ''; };
        img.src = src(row);
        img.style.visibility = img.complete ? '' : 'hidden';
        const [x,y,w,h] = row.reading.box || [0,0,1,1];
        img.style.objectPosition = percent(x + w / 2) + ' ' + percent(y + h / 2);
      }
      const given = row.label || '';
      photos.assign(card, given.charAt(0).toUpperCase() + given.slice(1));
      const values = withScores && model.scores(row);
      if (values) photos.predict(card, labels[best(values)], Math.max(...values));
      else photos.predict(card);
      if (withScores && !values) {
        const result = card.querySelector('.iml-guess');
        result.hidden = false;
        result.textContent = 'No face';
        photos.tag(result, '');
        result.style.setProperty('--strength', '0%');
      }
    }
    const field = $('.ih-field'), plot = $('.ih-field > canvas'), probe = $('.ih-probe');
    const ctx = plot.getContext('2d');
    const pixels = ctx.createImageData(plot.width, plot.height);
    let mapDirty = true, point;
    const pins = labels.map((name, i) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'ih-pin';
      pin.style.left = percent(positions[i][0]);
      pin.style.top = percent(positions[i][1]);
      pin.innerHTML = '<span class="ih-disc"><span><img alt=""></span><b></b></span><span class="ih-name"></span>';
      photos.badge(pin.querySelector('.ih-disc'), name);
      photos.tag(pin, name);
      pin.onclick = () => toggleExample(i);
      $('.ih-pins').append(pin);
      return pin;
    });
    // The same palette as the prediction bars. Sample the classifier at grid
    // resolution, then let the browser interpolate between adjacent cells.
    function paintMap() {
      if (!mapDirty) return;
      mapDirty = false;
      if (!hasScores) { ctx.clearRect(0, 0, plot.width, plot.height); return; }
      const colors = pins.map(pin => {
        const hex = getComputedStyle(pin).getPropertyValue('--expression').trim();
        return hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
      });
      let offset = 0;
      for (let y = 0; y < plot.height; y++) {
        for (let x = 0; x < plot.width; x++) {
          const scores = model.at(x / (plot.width - 1), y / (plot.height - 1));
          const top = best(scores);
          let second = 0;
          for (let j = 0; j < scores.length; j++) if (j !== top) second = Math.max(second, scores[j]);
          pixels.data.set(colors[top], offset);
          pixels.data[offset + 3] = 55 + 164 * (scores[top] - second);
          offset += 4;
        }
      }
      ctx.putImageData(pixels, 0, 0);
    }
    function inspect(x, y) {
      if (!hasScores) return;
      point = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))];
      const scores = model.at(...point), top = best(scores);
      probe.hidden = false;
      probe.style.left = percent(point[0]);
      probe.style.top = percent(point[1]);
      $('.ih-guide').textContent = 'At this point · ' + labels[top] + ' ' + percent(scores[top]) + ' · Tap a face to retrain.';
    }
    plot.onclick = event => {
      const x = event.offsetX / plot.clientWidth, y = event.offsetY / plot.clientHeight;
      if (!hasScores) {
        const distances = positions.map(pos => distance2(x, y, pos));
        toggleExample(distances.indexOf(Math.min(...distances)));
        return;
      }
      paused = true;
      schedule();
      inspect(x, y);
    };
    plot.onkeydown = event => {
      const delta = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[event.key];
      if (!delta || !hasScores) return;
      event.preventDefault();
      paused = true;
      schedule();
      const [x, y] = point || [.5, .5];
      inspect(x + delta[0] * .05, y + delta[1] * .05);
    };
    const choices = [...tests, challenge, ...extras].map((row, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      const text = document.createElement('span');
      text.textContent = labels[i];
      photos.badge(button, row.label);
      button.append(text);
      button.title = labels[i] + ' · ' + row.who;
      button.setAttribute('aria-label', 'Read ' + button.title);
      button.onclick = () => {
        testPhoto = row;
        trySet(3);
      };
      $('.ih-choices').append(button);
      return { button, row };
    });
    function drawMap(step) {
      paintMap();
      point = null;
      probe.hidden = true;
      plot.tabIndex = hasScores ? 0 : -1;
      field.classList.toggle('trained', hasScores);
      pins.forEach((pin, i) => {
        const row = anchors[i], included = learning.includes(row);
        const total = learning.filter(r => r.label === row.label).length;
        const img = pin.querySelector('img');
        if (included && !img.hasAttribute('src')) {
          img.src = src(row);
          const [x, y, w, h] = row.reading.box;
          img.style.width = percent(.7 / w);
          img.style.transform = 'translate(-' + percent(x + w / 2) + ', -' + percent(y + h / 2) + ')';
        }
        img.hidden = !included;
        pin.setAttribute('aria-pressed', included);
        pin.setAttribute('aria-label', (included ? 'Remove ' : 'Add ') + row.who + ' · ' + labels[i]);
        pin.toggleAttribute('data-current', current === row);
        pin.querySelector('b').textContent = included ? '−' : '+';
        pin.querySelector('.ih-name').textContent = labels[i] + (total > 1 ? ' × ' + total : '');
      });
      $('.ih-guide').textContent = hasScores ?
        'Tap a face to retrain. Tap a color to test a point.' :
        'Tap the map to add or remove a face. Choose at least two, then press Train.';
      $('.ih-choices').hidden = !hasScores || step < 3;
      for (const {button, row} of choices) button.setAttribute('aria-pressed', current === row);
    }
    function drawView() {
      const step = frames[index].step;
      const grid = layout === 'grid' || (layout === 'auto' && comparing);
      const map = !grid && layout !== 'single';
      root.classList.toggle('ih-mapped', map);
      $('.ih-map').hidden = !map;
      $('.ih-examples').hidden = map && learning.every(row => anchors.includes(row));
      $('.ih-choices').hidden = true;
      if (map) drawMap(step);
      root.classList.toggle('ih-grid', grid);
      $('.ih-reader').hidden = grid || !learning.length;
      $('.ih-group').hidden = !grid;
      viewButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
      slots.forEach((card, i) => {
        if (!card.hidden && !$('.ih-examples').hidden) drawTile(card, learning[i], grid && hasScores);
      });
      if (!grid) { frame(); return; }
      // During comparisons the extra examples can include photos from other passes.
      // Always show the same four held-out people beside those presets.
      let shown = [...tests, challenge];
      if (step === 3 && !custom) {
        shown = sample.length <= 4 ? sample : [...(extras.includes(current) ? extras : tests), challenge];
      }
      $('.ih-sample').textContent = shown.every(row => check.includes(row)) ?
        shown.length + ' of ' + check.length + ' test photos' : 'Other photos';
      testSlots.forEach((card, i) => {
        card.hidden = i >= shown.length;
        if (card.hidden) return;
        card.toggleAttribute('data-current', shown[i] === current);
        drawTile(card, shown[i], hasScores);
      });
      $('.ih-key').textContent = hasScores ?
        'The face icon shows the label. The bar shows the prediction. ✓ Match · × Miss' :
        'The strips show the labels. Predictions appear when training starts.';
    }
    viewButtons.forEach(button => button.onclick = () => {
      layout = button.dataset.layout;
      drawView();
    });
    function train(key, n) {
      model = run(key);
      const info = model.train(n);
      metrics(info);
      return info;
    }
    function prediction(row) {
      const values = model.scores(row);
      return labels[best(values)] + ' ' + percent(Math.max(...values));
    }
    const meters = labels.map(name => {
      const line = document.createElement('div');
      line.className = 'm';
      photos.tag(line, name);
      const detector = document.createElement('span'), score = document.createElement('b');
      line.append(name, detector, score);
      $('.ih-meters').append(line);
      return {line, detector, score};
    });
    function bars(values) {
      const ex = current.reading.ex;
      const top = values ? best(values) : -1;
      meters.forEach(({line, detector, score}, i) => {
        const raw = ex?.[line.dataset.expression];
        const learned = values && learning.some(r => r.label === line.dataset.expression);
        line.classList.toggle('best', i === top);
        detector.textContent = raw == null ? '—' : percent(raw);
        detector.style.setProperty('--score', percent(raw || 0));
        score.textContent = learned ? percent(values[i]) : '—';
        score.style.setProperty('--score', learned ? percent(values[i]) : '0%');
      });
      const n = new Set(learning.map(row => row.label)).size;
      $('.ih-score-key').textContent = !current.reading.found ? 'No face detected.' :
        !values ? 'Train to see model scores.' : n === labels.length ? 'All 7 labels trained.' :
        n + ' of 7 labels trained · — Untrained';
    }

    // Only change the training mix or the number of rounds. The test group stays fixed.
    function compare(key, n) {
      mix = key;
      duration = n;
      const info = train(key, n);
      const batch = sets[key];
      setExamples(batch.length, -1, batch);
      mixButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.set === key));
      roundButtons.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.rounds) === n));
      $('.ih-line').textContent = n + ' rounds';
      $('.ih-breakdown').replaceChildren(...info.groups.map(({ hits, total }, i) => {
        const item = document.createElement('div'), score = document.createElement('b');
        score.textContent = hits + ' / ' + total;
        photos.tag(item, labels[i]);
        item.append(labels[i], score);
        return item;
      }));
      const desc = key === 'skew' ? 'Five smiles, one of each other expression.' :
        key === 'even' ? 'Two photos per expression.' : 'One photo per expression.';
      const angry = info.groups[3];
      const reference = n === 50 ? run(key).train(20) : null;
      const story = reference ?
        'At 20 rounds, ' + reference.hits + ' of ' + info.total + ' new photos matched. At 50 rounds, ' + info.hits + ' matched.' :
        desc + ' The model matched ' + angry.hits + ' of ' + angry.total + ' angry labels.';
      show(challenge, 'Same test photo', 'Label · Angry', story);
      bars(model.scores(challenge));
      $('.ih-ours').textContent = 'At 20 rounds, switch from Five smiles to Two each. Both sets have eight photos. Which expressions improve?';
    }

    // The illustrated photos rotate. Only members of the fixed group count in the score.

    function sequence() {
      const frames = [];
      const add = (step, ms, run, pictures) => frames.push({ step, ms, run, pictures });
      training.slice(0, 3).forEach((row, i) => add(1, 2000, () => {
        setExamples(i + 1, i);
        metrics(null);
        $('.ih-line').textContent = 'Training photos';
        show(row, 'Give examples', 'Label · ' + labels[i], [
          'Start with a smile. Give this photo the label “happy”.',
          'Add a second expression. This one is labelled “neutral”.',
          'A third photo teaches “surprised”. Keep the other photos for testing.'
        ][i]);
        bars(null);
      }, [row]));
      function fit(stage, n) {
        for (let r = 1; r <= rounds; r++) add(stage, r === rounds ? 1300 : 220, () => {
          if (r === 1) model = run(stage === 2 ? 'initial' : 'one');
          const info = model.train(1);
          metrics(info);
          const i = stage === 2 ? Math.floor((r - 1) * n / rounds) : n - 1;
          setExamples(n, i);
          $('.ih-line').textContent = 'Round ' + r + ' / ' + rounds;
          show(training[i], stage === 2 ? 'Training' : 'Retraining', 'Label · ' + labels[i],
            stage === 2 ? 'Can it recognise a new face? The 14 comparison photos stay out of training.' :
              'The model now knows four of seven labels. Will it change its prediction for Boris Karloff?');
          bars(model.scores(training[i]));
        }, r === 1 ? [...tests, challenge] : null);
      }
      fit(2, 3);
      const batch = cycle % (1 + Math.ceil(remaining.length / 3));
      const heldOut = batch === 0 ? [...tests, ...extras] : remaining.slice((batch - 1) * 3, batch * 3);
      sample = [...heldOut, challenge];
      for (const row of sample) add(3, row === challenge ? 4200 : 3000, () => {
        setExamples(3);
        const values = model.scores(row);
        const answer = values ? labels[best(values)] : '';
        const label = row.label ? 'Label · ' + row.label[0].toUpperCase() + row.label.slice(1) : 'No comparison label';
        $('.ih-line').textContent = check.includes(row) ? 'In the test group' : 'Outside the test group';
        let story = 'No face found. The model skips this photo.';
        if (values) {
          story = 'Prediction · ' + answer + ' ' + percent(Math.max(...values)) + '.';
          if (row === challenge) {
            before = prediction(row);
            story += ' It hasn’t learned “angry” yet.';
          } else if (row.label && !learning.some(r => r.label === row.label)) {
            story += ' There’s no “' + row.label + '” option yet.';
          } else if (row.label) {
            story += answer.toLowerCase() === row.label ? ' A match on a new photo.' : ' The suggested label differs.';
          }
        }
        show(row, 'Unseen photo', label, story);
        bars(values);
      }, [row]);
      add(4, 3400, () => {
        setExamples(4, 3);
        metrics(null);
        $('.ih-line').textContent = 'New training photo';
        show(training[3], 'Add a label', 'Label · Angry', 'Teach “angry” with a different face. Keep Boris Karloff for the test.');
        bars(null);
      }, [training[3]]);
      fit(4, 4);
      add(4, 5300, () => {
        setExamples(4);
        const values = model.scores(challenge);
        $('.ih-line').textContent = 'Same test photo';
        show(challenge, 'Test again', 'Label · Angry', 'Before · ' + before + ' → After · ' + prediction(challenge) + '. Same photo, new prediction.');
        bars(values);
      });
      for (const [key, n] of [['one', 20], ['one', 50], ['skew', 20], ['even', 20]]) {
        frames.push({ step: 4, ms: 5200, comparison: true, run: () => compare(key, n), pictures: sets[key].slice(4) });
      }
      return frames;
    }

    let frames = sequence(), index = 0, timer, visible = false;
    let paused = motion.matches || (still >= 1 && still <= 4);
    function render(action = frames[index].run) {
      const step = frames[index].step;
      const source = STEPS[step - 1];
      tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(step === i + 1)));
      $('.ih-theory').textContent = source.theory;
      $('.ih-cite').textContent = source.cite;
      $('.ih-ours').textContent = source.ours;
      comparing = !!frames[index].comparison;
      $('.ih-compare').hidden = !comparing;
      $('.ih-experiment').textContent = comparing ? 'Replay four steps' : 'Compare training sets';
      action();
      drawView();
    }
    function schedule() {
      clearTimeout(timer);
      timer = null;
      $('.ih-status').textContent = custom ? 'your turn' : paused ? 'paused' : 'watching';
      $('.ih-play').textContent = custom ? 'Replay demo' : paused ? 'Play the demo' : 'Pause';
      if (paused || !visible || document.hidden) return;
      // Prepare only the next scene while the current one plays. A pause or manual
      // step invalidates the timer even if the image is still decoding.
      const next = frames[index + 1] || frames[0];
      const ready = Promise.all((next.pictures || []).map(row => {
        const image = new Image();
        image.fetchPriority = 'high';
        image.src = src(row);
        return image.decode().catch(() => {});
      }));
      const scheduled = setTimeout(async () => {
        await ready;
        if (timer !== scheduled) return;
        if (++index === frames.length) { cycle++; frames = sequence(); index = 0; }
        render();
        schedule();
      }, frames[index].ms);
      timer = scheduled;
    }
    // Taking over freezes the tour. Keep the same examples and test subject
    // across the four tabs until the visitor replays or chooses a preset.
    function toggleExample(i) {
      const step = frames[index].step;
      const row = anchors[i];
      if (!custom) {
        pool = comparing ? sets[mix].concat(extras) : anchors;
        testPhoto = check.includes(current) || extras.includes(current) ? current : challenge;
      }
      const previous = hasScores ? prediction(testPhoto) : '';
      const selected = new Set(learning.map(r => r.label));
      if (selected.has(row.label)) selected.delete(row.label);
      else selected.add(row.label);
      learning = pool.filter(r => selected.has(r.label));
      trySet(step === 1 ? 1 : 4, row, previous);
    }
    function trySet(target, changed, previous) {
      if (!changed && comparing) pool = sets[mix].concat(extras);
      paused = custom = true;
      const enough = new Set(learning.map(r => r.label)).size >= 2;
      if (!enough) target = 1;
      index = frames.findIndex(f => f.step === target);
      render(() => {
        const row = changed || learning[learning.length - 1];
        const selected = learning.includes(row);
        setExamples(learning.length, learning.indexOf(row), learning);
        if (target === 1) {
          metrics(null);
          $('.ih-line').textContent = enough ? 'Ready to train' : 'Choose two labels';
          const tip = enough ? 'Press Train to see how your examples divide the map.' :
            'Choose photos with at least two different labels to train.';
          if (row) {
            show(row, selected ? 'Your example' : 'Removed', 'Label · ' + row.label, tip);
            bars(null);
          }
          else $('.ih-story').textContent = tip;
          return;
        }
        if (changed || !hasScores || target === 2) train(learning, rounds);
        const focus = target === 2 ? row : testPhoto;
        const role = learning.includes(focus) ? 'Training photo' : check.includes(focus) ? 'Test photo' : 'Other photo';
        $('.ih-line').textContent = target === 2 ? '20 rounds' : check.includes(focus) ? 'In the test group' : 'Outside the test group';
        const answer = prediction(testPhoto);
        const story = previous ? 'Same photo. Before · ' + previous + ' → After · ' + answer :
          target === 2 ? 'Your model has trained for 20 rounds. Press Read it to test a photo.' :
          'Prediction · ' + answer + '. Change a training photo to test this face again.';
        show(focus, role, 'Label · ' + focus.label[0].toUpperCase() + focus.label.slice(1), story);
        bars(model.scores(focus));
      });
      schedule();
    }
    function jump(target) {
      // Rebuild only the model state required by the chosen scene.
      if (target >= 3) {
        train('initial', rounds);
        before = prediction(challenge);
      }
      index = frames.findIndex(f => f.step === target);
      if (paused && target === 4) {
        train('one', rounds);
        index = frames.findIndex(f => f.comparison) - 1;
      } else if (paused && target === 2) {
        train('initial', rounds - 1);
        index += rounds - 1;
      } else if (paused && target === 1) index += 2;
      render();
      schedule();
    }
    function experiment(key, n) {
      custom = false;
      pool = anchors;
      paused = true;
      index = frames.findIndex(f => f.comparison);
      render(() => compare(key, n));
      schedule();
    }
    mixButtons.forEach(b => b.onclick = () => experiment(b.dataset.set, duration));
    roundButtons.forEach(b => b.onclick = () => experiment(mix, Number(b.dataset.rounds)));
    function replay() {
      custom = false;
      pool = anchors;
      testPhoto = challenge;
      paused = motion.matches;
      cycle = 0;
      frames = sequence();
      jump(1);
    }
    $('.ih-experiment').onclick = () => comparing ? replay() : experiment('one', rounds);
    tabs.forEach((tab, i) => tab.onclick = () => custom ? trySet(i + 1) : jump(i + 1));
    $('.ih-play').onclick = () => {
      if (custom) { replay(); return; }
      paused = !paused;
      schedule();
    };
    $('details').ontoggle = () => {
      if ($('details').open) { paused = true; schedule(); }
    };
    motion.onchange = () => { paused = custom || motion.matches; schedule(); };
    document.addEventListener('visibilitychange', schedule);
    root.hidden = false;
    jump(still >= 1 && still <= 4 ? still : 1);
    new IntersectionObserver(entries => {
      visible = entries.some(e => e.isIntersecting);
      schedule();
    }, { threshold: 0.3 }).observe($('.ih-stage'));
  }

  async function load() {
    try {
      const response = await fetch('/home/data/emoplay/photos.json');
      if (!response.ok) throw Error(response.status);
      start(await response.json());
    } catch {
      root.textContent = 'The photo demo couldn’t load. Try the face playground below.';
      root.hidden = false;
    }
  }
  if (location.hash === '#in-emoplay') load();
  else {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '900px' });
    observer.observe(root.closest('.term'));
  }
})();
