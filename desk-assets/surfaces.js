import * as THREE from './vendor/three.module.min.js';

export const tableHeight = .74;
export const serif = '"DM Serif Display", Georgia, serif';
export const sans = 'system-ui, -apple-system, "Outfit", sans-serif';
export const radians = THREE.MathUtils.degToRad;
export const group = (parent, x, y, z) => {
  const object = new THREE.Group();
  parent.add(object);
  object.position.set(x, y, z);
  return object;
};

export function matte(color, map = null) {
  return new THREE.MeshStandardMaterial({ color, map, roughness: .81 });
}

export function box(parent, width, height, depth, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function surface(width, height, paint, density = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  paint(ctx, width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function wrapped(ctx, text, width) {
  const lines = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    const line = current ? current + ' ' + word : word;
    if (current && ctx.measureText(line).width > width) {
      lines.push(current);
      current = word;
    } else current = line;
  }
  if (current) lines.push(current);
  return lines;
}

export function fitImage(ctx, img, x, y, width, height) {
  const scale = Math.min(width / img.width, height / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

export function plane(parent, width, height, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const shadowMap = surface(96, 96, ctx => {
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, 'rgba(32,22,17,.68)');
  gradient.addColorStop(.55, 'rgba(42,30,19,.33)');
  gradient.addColorStop(1, 'rgba(46,33,23,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
});

export function contact(parent, width, depth, x, z, strength = .7) {
  const material = new THREE.MeshBasicMaterial({
    map: shadowMap, transparent: true, opacity: strength, depthWrite: false
  });
  const mesh = plane(parent, width, depth, material, x, tableHeight + .0005, z);
  mesh.rotation.x = -Math.PI / 2;
  mesh.raycast = () => {};
  return mesh;
}

export function roundedShape(width, height, r) {
  const shape = new THREE.Shape();
  const x = -width / 2, y = -height / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(-x - r, y);
  shape.quadraticCurveTo(-x, y, -x, y + r);
  shape.lineTo(-x, -y - r);
  shape.quadraticCurveTo(-x, -y, -x - r, -y);
  shape.lineTo(x + r, -y);
  shape.quadraticCurveTo(x, -y, x, -y - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}
