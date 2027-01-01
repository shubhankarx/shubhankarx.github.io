// Blocks: the plan for a wall of falling pieces. No page here, only arithmetic, so it can be tested on its own.
//
// The board is cols x rows cells, and y counts up from the floor. A piece may only fall straight down, and the wall
// must end without a hole. Both hold exactly when every piece lands flush: in each column it covers, its lowest cell
// sits on the top of what is already there. So the only thing to remember about the pieces already dropped is the
// height of each column, and the plan is made in the order the pieces fall.
//
// The search is plain backtracking (Erickson, Algorithms, ch. 2): fill the lowest cell of the wall, leftmost first,
// with every piece that can land flush on it, and take a step back when nothing fits. It does not find every wall
// there is. check() is the proof that the one it found is sound, and it never looks at how the plan was made.

const turn = cells => cells.map(([x, y]) => [-y, x]);
function settle(cells) {
  const left = Math.min(...cells.map(c => c[0])), floor = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - left, y - floor]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
// Every way a shape can lie, each once.
function ways(cells) {
  const seen = new Map();
  for (let i = 0, now = cells; i < 4; i++, now = turn(now)) {
    const lying = settle(now);
    seen.set(lying.join(' '), lying);
  }
  return [...seen.values()];
}
// Four-cell pieces for pictures, without the straight one: a picture does not survive a strip one cell wide.
const four = [
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 1], [1, 1], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1]],
].flatMap(ways);
// A clip keeps its whole frame: three cells wide, two high.
const six = [settle([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]])];

// A small seeded generator (mulberry32), so one number gives one wall.
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 >>> 0;
    let t = Math.imul(a ^ a >>> 15, a | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// The columns a lying shape covers: for each, its lowest cell and how many cells it has there.
const columns = cells => {
  const found = [];
  for (const [x, y] of cells) {
    found[x] ||= {low: y, count: 0};
    found[x].low = Math.min(found[x].low, y);
    found[x].count++;
  }
  return found;
};
const lying = [...six.map(cells => ({wide: true, cells, columns: columns(cells)})), ...four.map(cells => ({wide: false, cells, columns: columns(cells)}))];

// One try with one seed. Returns the pieces in the order they fall, or null when the budget runs out.
function attempt(cols, rows, wide, small, random, budget) {
  const heights = new Array(cols).fill(0), dropped = [];
  let steps = 0;
  function next() {
    const low = Math.min(...heights);
    if (low === rows) return wide === 0 && small === 0;
    if (++steps > budget) return false;
    const at = heights.indexOf(low);
    const fits = [];
    for (const shape of lying) {
      if (shape.wide ? !wide : !small) continue;
      // The cell to fill is the lowest cell of one of the shape's columns.
      for (let own = 0; own < shape.columns.length; own++) {
        const dx = at - own, dy = low - shape.columns[own].low;
        if (dx < 0 || dx + shape.columns.length > cols) continue;
        if (shape.columns.every((column, x) => heights[x + dx] === column.low + dy && heights[x + dx] + column.count <= rows)) fits.push([shape, dx, dy]);
      }
    }
    for (const [shape, dx, dy] of shuffle(fits, random)) {
      shape.columns.forEach((column, x) => heights[x + dx] += column.count);
      shape.wide ? wide-- : small--;
      dropped.push({wide: shape.wide, cells: shape.cells.map(([x, y]) => [x + dx, y + dy])});
      if (next()) return true;
      dropped.pop();
      shape.wide ? wide++ : small++;
      shape.columns.forEach((column, x) => heights[x + dx] -= column.count);
    }
    return false;
  }
  return next() ? dropped : null;
}

// A wall of cols x rows cells holding `wide` clips of six cells, and pictures of four cells in the rest.
export function pack(cols, rows, wide, seed = 1) {
  const small = (cols * rows - wide * 6) / 4;
  if (!Number.isInteger(small) || small < 0) throw new RangeError(`${cols} x ${rows} cells do not divide into ${wide} clips and whole pictures`);
  for (let again = 0; again < 200; again++) {
    const dropped = attempt(cols, rows, wide, small, dice(seed + again * 7919), 4000);
    if (dropped) return dropped;
  }
  throw new Error(`no wall found for ${cols} x ${rows} with ${wide} clips`);
}

// Which piece rests directly on which: [lower, upper], by place in the list.
export function rests(pieces) {
  const owner = new Map();
  pieces.forEach((piece, i) => piece.cells.forEach(([x, y]) => owner.set(x + ',' + y, i)));
  const pairs = new Set();
  pieces.forEach((piece, i) => piece.cells.forEach(([x, y]) => {
    const under = owner.get(x + ',' + (y - 1));
    if (under !== undefined && under !== i) pairs.add(under + ',' + i);
  }));
  return [...pairs].map(pair => pair.split(',').map(Number));
}

// The proof, from the finished list alone. Returns [held, what was found].
export function check(cols, rows, pieces) {
  const owner = new Map();
  for (const [i, piece] of pieces.entries()) {
    if (piece.cells.length !== (piece.wide ? 6 : 4)) return [false, `piece ${i} has ${piece.cells.length} cells`];
    for (const [x, y] of piece.cells) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= cols || y >= rows) return [false, `piece ${i} leaves the board at ${x},${y}`];
      if (owner.has(x + ',' + y)) return [false, `pieces ${owner.get(x + ',' + y)} and ${i} both cover ${x},${y}`];
      owner.set(x + ',' + y, i);
    }
    // One piece, not two that happen to share a picture.
    const reached = new Set([piece.cells[0].join()]), todo = [piece.cells[0]];
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (owner.get(u + ',' + v) === i && !reached.has(u + ',' + v)) { reached.add(u + ',' + v); todo.push([u, v]); }
      }
    }
    if (reached.size !== piece.cells.length) return [false, `piece ${i} is in two parts`];
  }
  if (owner.size !== cols * rows) return [false, `${cols * rows - owner.size} cells are left empty`];
  // Drop them again in order. Each must meet the wall flush, with nothing in its way and nothing empty beneath it.
  const heights = new Array(cols).fill(0);
  for (const [i, piece] of pieces.entries()) {
    const span = columns(piece.cells);
    for (const x in span) {
      if (span[x].low !== heights[x]) return [false, `piece ${i} would ${span[x].low > heights[x] ? 'leave a hole' : 'pass through the wall'} in column ${x}`];
    }
    for (const x in span) heights[x] += span[x].count;
  }
  // Said once more as an order: nothing falls before the piece it rests on.
  const late = rests(pieces).find(([lower, upper]) => lower > upper);
  if (late) return [false, `piece ${late[1]} falls before piece ${late[0]}, which it rests on`];
  return [true, `${pieces.length} pieces fill ${cols} x ${rows} cells, each landing flush, ${rests(pieces).length} resting pairs in order`];
}
