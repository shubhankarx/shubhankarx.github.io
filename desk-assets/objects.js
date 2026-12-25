import * as THREE from './vendor/three.module.min.js';
import { group, matte, box, surface, plane, contact, serif, sans, wrapped,
  fitImage, radians, roundedShape, tableHeight as top } from './surfaces.js';

export const pianoNotes = ['C4', 'C♯4', 'D4', 'D♯4', 'E4', 'F4', 'F♯4', 'G4', 'G♯4',
  'A4', 'A♯4', 'B4', 'C5', 'C♯5', 'D5', 'D♯5', 'E5'];

function sampleBinding(img) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, 4, 4);
  const pixels = ctx.getImageData(0, 0, 4, 4).data;
  // Sample the jacket near the spine, avoiding the title in its centre.
  return 'rgb(' + [0, 1, 2].map(c => Math.round((pixels[16 + c] + pixels[32 + c]) / 2)).join(',') + ')';
}

export function prepareCover(book, imageMap) {
  const cloth = book.id.endsWith('edge') ? '#655448' : '#53685e';
  book.binding = imageMap ? sampleBinding(imageMap.image) : cloth;
  book.map = imageMap || surface(150, 230, ctx => {
    ctx.fillStyle = book.binding;
    ctx.fillRect(0, 0, 150, 230);
    ctx.fillStyle = 'rgba(255,247,220,.045)';
    for (let x = 0; x < 150; x += 2) ctx.fillRect(x, 0, .55, 230);
    for (let y = 0; y < 230; y += 2.5) ctx.fillRect(0, y, 150, .6);
    ctx.fillStyle = '#fff1d7';
    ctx.font = '20px ' + sans;
    wrapped(ctx, book.title, 124).forEach((line, i) => ctx.fillText(line, 13, 54 + i * 23));
    ctx.font = '12px ' + sans;
    wrapped(ctx, book.credit, 122).forEach((line, i) => ctx.fillText(line, 13, 170 + i * 14));
  });
}

const pageEdges = matte('#f0e8d9', surface(96, 48, ctx => {
  ctx.fillStyle = '#fffcf4';
  ctx.fillRect(0, 0, 96, 48);
  ctx.fillStyle = '#c2bdae';
  for (let y = 1; y < 48; y += 2.4) ctx.fillRect(0, y, 96, .45);
}));

function buildBook(parent, book, index) {
  const jacket = book.map.image;
  const h = .222 + (index % 3) * .005;
  const w = THREE.MathUtils.clamp(h * jacket.width / jacket.height, .135, .169);
  const d = .025 + (index % 4) * .003;
  const root = group(parent, 0, 0, 0);
  const cover = matte('#ffffff', surface(240, Math.round(240 * h / w), (ctx, cw, ch) => {
    ctx.fillStyle = book.binding;
    ctx.fillRect(0, 0, cw, ch);
    fitImage(ctx, jacket, 0, 0, cw, ch);
  }));
  const spine = surface(54, 360, (ctx, cw, ch) => {
    ctx.fillStyle = book.binding;
    ctx.fillRect(0, 0, cw, ch);
    const lightness = new THREE.Color(book.binding).getHSL({}).l;
    const ink = lightness > .31 ? '#312b27' : '#f5ecdc';
    ctx.fillStyle = ink;
    ctx.globalAlpha = .55;
    ctx.fillRect(8, ch - 22, cw - 16, 1.5);
    ctx.fillRect(8, 12, cw - 16, 1.5);
    ctx.globalAlpha = 1;
    ctx.translate(0, 24);
    ctx.rotate(Math.PI / 2);
    ctx.font = '20px ' + sans;
    ctx.fillText(book.title, 0, -23, 245);
    ctx.font = '12px ' + sans;
    ctx.fillText(book.credit, 0, -8, 245);
  });
  const binding = matte(book.binding);
  root.userData.bookTag = book.tag;
  const board = .0017;
  box(root, w - .004, h - .004, d - 2 * board, pageEdges, -.0008, 0, 0);
  box(root, w, h, board, [binding, binding, binding, binding, cover, binding],
    0, 0, (d - board) / 2);
  box(root, w, h, board, binding, 0, 0, -(d - board) / 2);
  // The rounded back wraps around the signatures without folding the jacket image onto the sides.
  const geometry = new THREE.PlaneGeometry(1, 1, 14, 1);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const angle = Math.PI * (uv.getX(i) - .5);
    position.setXYZ(i, -w / 2 - .003 * Math.cos(angle), (uv.getY(i) - .5) * h, d / 2 * Math.sin(angle));
  }
  geometry.computeVertexNormals();
  const back = new THREE.Mesh(geometry, matte('#ffffff', spine));
  back.castShadow = back.receiveShadow = true;
  root.add(back);
  return { root, w, h, d };
}

function bookGroups(scene, books) {
  const row = group(scene, -.55, top, -1.09);
  row.rotation.y = radians(60);
  const selected = books.slice(0, 8);
  let offset = .12;
  for (const [i, book] of selected.entries()) {
    const b = buildBook(row, book, i);
    b.root.position.set(0, b.h / 2, offset - b.d / 2);
    offset -= b.d + .001;
  }
  const bronze = new THREE.MeshStandardMaterial({ color: 0x95816b, roughness: .49, metalness: .65 });
  box(row, .183, .003, .106, bronze, -.012, .0015, offset - .013);
  box(row, .183, .128, .003, bronze, -.012, .065, offset - .004);
  const stack = group(scene, .205, top, -.888);
  let stackH = 0;
  const stacked = ['book-rich-dad-poor-dad', 'book-naval', 'book-capital'];
  for (const [i, book] of books.filter(book => stacked.includes(book.id)).entries()) {
    const b = buildBook(stack, book, i);
    const turn = group(stack, 0, stackH + b.d / 2, 0);
    turn.rotation.y = radians([10, 4, -5][i]);
    turn.add(b.root);
    b.root.rotation.x = -Math.PI / 2;
    stackH += b.d;
  }
  row.attach(contact(scene, .41, .29, -.55, -1.08));
  stack.attach(contact(scene, .26, .33, .205, -.888));
  row.userData.open = stack.userData.open = 'books';
  return { row, stack };
}

function buildFrames(scene, photos) {
  const frames = group(scene, .51, top, -1.205);
  photos.forEach((map, i) => {
    const frame = group(frames, i ? .19 : -.029, 0, i ? .02 : 0);
    frame.rotation.y = radians(i ? -23 : -14);
    const frameBody = group(frame, 0, .001, 0);
    frameBody.rotation.x = radians(-10);
    const w = i ? .165 : .204;
    const h = (w - .028) * map.image.height / map.image.width + .031;
    const trim = matte(i ? '#484238' : '#9e8870');
    box(frameBody, w, h, .012, trim, 0, h / 2, 0);
    const mount = matte('#f3eadb');
    box(frameBody, w - .009, h - .009, .001, mount, 0, h / 2, .0062);
    plane(frameBody, w - .028, h - .031, matte('#ffffff', map), 0, h / 2, .0073);
    const foot = box(frame, .028, h * .76, .008, trim, 0, h * .34, -.038);
    foot.rotation.x = radians(30);
    frames.attach(contact(scene, w * 1.2, .09, frames.position.x + frame.position.x,
      frames.position.z + frame.position.z));
  });
  frames.userData.open = 'photos';
  return frames;
}

function buildPapers(scene, pages) {
  const papers = group(scene, .402, top, -.55);
  for (const [i, map] of pages.entries()) {
    const sheet = group(papers, i ? -.014 : .017, .0011 + i * .0011, 0);
    sheet.rotation.y = radians(i ? 9 : -10);
    const paperStock = new THREE.MeshPhysicalMaterial({
      color: i ? 0xf2f2eb : 0xdfe0d9, map, roughness: .95, specularIntensity: .06
    });
    paperStock.name = 'Printed paper';
    paperStock.onBeforeCompile = shader => {
      // Preserve small black letterforms as the reader page is minified at a grazing angle.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.48));');
    };
    const page = plane(sheet, .21, .297, paperStock, 0, 0, 0);
    page.rotation.x = -Math.PI / 2;
    page.receiveShadow = page.castShadow = true;
  }
  papers.userData.open = 'papers';
  papers.attach(contact(scene, .32, .37, .402, -.55));
  return papers;
}

function buildNotebook(scene, quote) {
  const notebook = group(scene, -.407, top + .001, -.55);
  notebook.rotation.y = radians(9);
  box(notebook, .315, .006, .208, matte('#4b564c'), 0, .003);
  box(notebook, .308, .009, .201, pageEdges, 0, .010);
  const ink = surface(620, 404, ctx => {
    ctx.fillStyle = '#f9f1dd';
    ctx.fillRect(0, 0, 620, 404);
    ctx.fillStyle = '#d7cdb6';
    for (let y = 68; y < 360; y += 30) ctx.fillRect(20, y, 580, 1);
    const fold = ctx.createLinearGradient(280, 0, 340, 0);
    fold.addColorStop(0, '#e9dec500'); fold.addColorStop(.49, '#85745888');
    fold.addColorStop(.53, '#fff8e7'); fold.addColorStop(1, '#fff8e700');
    ctx.fillStyle = fold;
    ctx.fillRect(270, 0, 78, 404);
    ctx.font = 'italic 30px ' + serif;
    ctx.fillStyle = '#282a26';
    const lines = wrapped(ctx, quote.verse, 243);
    lines.forEach((line, i) => ctx.fillText(line, 37, 101 + 36 * i));
    ctx.font = '18px ' + sans;
    ctx.fillText(quote.credit.split(',')[0], 38, 133 + 36 * lines.length);
  });
  // Several shallow signatures make each half rise gently away from the sewn binding.
  const geometry = new THREE.PlaneGeometry(.308, .201, 48, 6);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const across = Math.abs(pos.getX(i)) / .154;
    const lift = .0075 * Math.sin(Math.PI * across) + .004 * Math.min(1, across / .11);
    pos.setY(i, .0142 + lift + .00065 * Math.cos(pos.getZ(i) * 23));
  }
  geometry.computeVertexNormals();
  const stock = new THREE.MeshPhysicalMaterial({
    color: 0xf9f5e8, map: ink, roughness: .92, specularIntensity: .08
  });
  const spread = new THREE.Mesh(geometry, stock);
  spread.castShadow = spread.receiveShadow = true;
  notebook.add(spread);
  const ribbon = box(notebook, .008, .0014, .045, matte('#717f6e'), .031, .006, .101);
  ribbon.rotation.y = -.14;
  notebook.userData.open = 'quotes';
  notebook.attach(contact(scene, .40, .27, -.407, -.55));
  return notebook;
}

function roundedCase(parent, w, h, d, radius, material, x, y, z) {
  // Build the shallow casing in plan so its corners catch a small highlight.
  const geometry = new THREE.ExtrudeGeometry(roundedShape(w - .002, d - .002, radius), {
    depth: h - .002, bevelSize: .001, bevelThickness: .001, bevelSegments: 3, curveSegments: 6
  });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + .001, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildPiano(scene) {
  const piano = group(scene, -.006, top, -.466);
  const shell = matte('#454943');
  roundedCase(piano, .37, .023, .152, .009, shell, 0, .001, 0);
  roundedCase(piano, .37, .004, .152, .009, matte('#272c2a'), 0, .002, 0);
  const natural = new THREE.MeshPhysicalMaterial({
    color: 0xecebe4, roughness: .38, clearcoat: .24, clearcoatRoughness: .33
  });
  const accidental = new THREE.MeshPhysicalMaterial({ color: 0x282d2c, roughness: .47 });
  const keyWidth = .028;
  let whites = 0;
  for (const [i, note] of pianoNotes.entries()) {
    const black = note.includes('♯');
    const width = black ? keyWidth * .55 : keyWidth - .00095;
    const x = -.111 + keyWidth * (whites + (black ? 0 : .5));
    const key = roundedCase(piano, width, black ? .013 : .010, black ? .074 : .129,
      .0018, (black ? accidental : natural).clone(), x, black ? .034 : .0235, black ? -.030 : -.002);
    key.userData.note = i;
    if (!black) whites++;
  }
  const controls = surface(120, 270, (ctx, w, h) => {
    ctx.fillStyle = '#454943';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#262b29';
    for (let row = 0; row < 9; row++) {
      for (let column = 0; column < 9; column++) {
        ctx.beginPath(); ctx.arc(19 + column * 10, 22 + row * 9, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#d5d6cb';
    ctx.font = '17px ' + sans;
    ctx.fillText('Volume', 23, 221);
  });
  plane(piano, .058, .13, matte('#ffffff', controls), -.148, .0243, 0).rotation.x = -Math.PI / 2;
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.012, .0125, .009, 32),
    new THREE.MeshStandardMaterial({ color: 0x878b80, roughness: .35, metalness: .52 }));
  wheel.position.set(-.148, .029, .019);
  wheel.castShadow = true;
  piano.add(wheel);
  box(piano, .0013, .001, .006, matte('#333632'), -.148, .034, .012);
  piano.userData.open = 'piano';
  piano.attach(contact(scene, .44, .21, 0, -.466));
  return piano;
}

export async function buildObjects(scene, books, quotes, photo) {
  const [wood, graduation, florida, sources, search] = await Promise.all([
    photo('desk-assets/materials/white-oak.jpg'),
    photo('images/gallery/graduation-01.jpg'), photo('images/gallery/florida-01.jpg'),
    photo('reader-pages/sources/1.jpg'), photo('reader-pages/search/1.jpg')
  ]);
  wood.center.set(.5, .5);
  wood.rotation = Math.PI / 2;
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(.8, 1.65);
  const oak = matte('#e2e8ea', wood);
  oak.name = 'White oak';
  oak.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float luminance = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
      diffuseColor.rgb = mix(vec3(luminance), diffuseColor.rgb, .54);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.78, .64, .49), .74 * duskAmount);
      #include <opaque_fragment>
    `);
  };
  const desk = box(scene, 1.96, .044, 1.02, oak, 0, top - .022, -.76);
  desk.castShadow = true;
  // All joinery is local to the top so portrait resizing also moves the feet.
  const timber = matte('#796752', wood);
  const legHeight = top - .044;
  for (const x of [-.81, .81]) {
    for (const z of [-.42, .42]) {
      box(desk, .052, legHeight, .052, timber, x, legHeight / 2 - desk.position.y, z);
      const foot = contact(desk, .20, .18, x, z);
      foot.position.y = .002 - desk.position.y;
    }
    box(desk, .045, .08, .84, timber, x, -.062, 0);
  }
  for (const z of [-.42, .42]) box(desk, 1.62, .075, .041, timber, 0, -.059, z);
  const shade = contact(desk, 2.28, 1.53, 0, 0, .54);
  shade.position.y = .001 - desk.position.y;
  const { row, stack } = bookGroups(scene, books);
  const photos = buildFrames(scene, [graduation, florida]);
  const papers = buildPapers(scene, [sources, search]);
  const notebook = buildNotebook(scene, quotes[0]);
  const piano = buildPiano(scene);
  return { desk, row, stack, photos, papers, notebook, piano };
}
