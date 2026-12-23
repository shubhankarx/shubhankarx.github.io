import { Euler, Quaternion, Vector3, MathUtils } from './vendor/three.module.min.js';

const rad = MathUtils.degToRad;
const deg = MathUtils.radToDeg;
const signed = a => ((a + 180) % 360 + 360) % 360 - 180;

export function seatedHead(inXR, reduced) {
  const pose = { yaw: 0, pitch: 0, x: 0, y: 0 };
  const turn = { yaw: 0, pitch: 0 };
  const sensor = { yaw: 0, pitch: 0 };
  let lastReading, origin, fixed, releaseAt = Infinity, requested = false;

  const button = document.getElementById('motion');
  const axes = new Euler(0, 0, 0, 'YXZ');
  const orientation = new Quaternion();
  const direction = new Vector3();

  function clearTurn() {
    fixed = null;
    turn.yaw = turn.pitch = 0;
    releaseAt = Infinity;
  }

  function centre() {
    clearTurn();
    origin = lastReading;
    sensor.yaw = sensor.pitch = 0;
  }

  function read(event) {
    if (inXR() || ![event.alpha, event.beta, event.gamma].every(Number.isFinite)) return;
    // In the device frame the back camera looks along -Z. Screen rotation
    // about that axis changes the screen edges, but not where it points.
    axes.set(rad(event.beta), rad(event.alpha), -rad(event.gamma), 'YXZ');
    orientation.setFromEuler(axes);
    direction.set(0, -1, 0).applyQuaternion(orientation);
    lastReading = { yaw: deg(Math.atan2(direction.x, -direction.z)), pitch: deg(Math.asin(direction.y)) };
    origin ||= lastReading;
    sensor.yaw = signed(lastReading.yaw - origin.yaw);
    sensor.pitch = lastReading.pitch - origin.pitch;
  }

  async function enable() {
    if (inXR()) return;
    if (requested) { centre(); return; }
    requested = true;
    button.textContent = 'Recentre';
    centre();
    const Device = window.DeviceOrientationEvent;
    function useDrag() {
      button.textContent = 'Drag to look';
      setTimeout(() => { button.textContent = 'Recentre'; }, 2400);
      button.title = 'Drag to look. Tap to recentre.';
      document.getElementById('announce').textContent = button.title;
    }
    try {
      if (!Device || (Device.requestPermission && await Device.requestPermission() !== 'granted')) {
        useDrag(); return;
      }
      addEventListener('deviceorientation', read);
      setTimeout(() => { if (!lastReading) useDrag(); }, 1800);
    } catch { useDrag(); }
  }

  function move(yaw, pitch) {
    fixed = null;
    turn.yaw = signed(turn.yaw + yaw);
    turn.pitch = MathUtils.clamp(turn.pitch + pitch, -50, 50);
    releaseAt = Infinity;
  }

  function update(time, weight, pointer, live) {
    if (fixed) return fixed;
    if (!reduced.matches && time > releaseAt) {
      turn.yaw *= 1 - weight; turn.pitch *= 1 - weight;
    }
    const x = live ? pointer.x : 0, y = live ? pointer.y : 0;
    const k = reduced.matches ? 1 : weight;
    pose.yaw = signed(pose.yaw + signed(turn.yaw + sensor.yaw + 12 * x - pose.yaw) * k);
    pose.pitch = MathUtils.lerp(pose.pitch, MathUtils.clamp(turn.pitch + sensor.pitch + 7 * y, -50, 50), k);
    pose.x = MathUtils.lerp(pose.x, .06 * x, k);
    pose.y = MathUtils.lerp(pose.y, .03 * y, k);
    return pose;
  }

  button.onclick = enable;
  return { centre, clearTurn, enable, update, move,
    release() { releaseAt = performance.now() / 1000 + 3; },
    resetReading() { lastReading = origin = null; centre(); },
    set(yaw, pitch, cm) {
      centre();
      fixed = Object.assign(pose, { yaw: signed(yaw), pitch: MathUtils.clamp(pitch, -50, 50), x: cm / 100, y: 0 });
    },
    resume() { if (fixed) { turn.yaw = fixed.yaw; turn.pitch = fixed.pitch; fixed = null; } }
  };
}
