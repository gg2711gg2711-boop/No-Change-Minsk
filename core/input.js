import { Raycaster, Vector2 } from 'three';

const center = new Vector2();
const ray = new Raycaster();
ray.far = 2;
export function aim(camera, surfaces) {
  camera.updateMatrixWorld();
  ray.setFromCamera(center, camera);
  const hit = ray.intersectObjects(surfaces, false)[0];
  return hit?.object.userData.action ?? null;
}
export function move(x, z, dx, dz, walls, bounds) {
  const free = (a, b) => a >= bounds[0] && a <= bounds[1] && b >= bounds[2] && b <= bounds[3] &&
    !walls.some(([l, r, back, front]) => a > l && a < r && b > back && b < front);
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .1));
  for (let i = 0; i < n; i++) {
    if (free(x + dx / n, z)) x += dx / n;
    if (free(x, z + dz / n)) z += dz / n;
  }
  return [x, z];
}
export function controls(canvas, active, command, blur) {
  const held = new Set();
  let dragging = false, camera;
  function clear() { held.clear(); dragging = false; }
  function release() {
    clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  window.addEventListener('blur', () => { clear(); blur(); });
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (active() && /^Key[WASD]$/.test(e.code)) held.add(e.code);
    if (command(e.code, e.repeat)) e.preventDefault();
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  canvas.addEventListener('mousedown', async e => {
    if (!active() || e.button !== 0) return;
    dragging = true;
    try { await canvas.requestPointerLock?.(); }
    catch (error) { console.warn('Доступен обзор с зажатой кнопкой', error); }
  });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', e => {
    if (!active() || !camera || !(dragging || document.pointerLockElement === canvas)) return;
    camera.rotation.y -= e.movementX * .003;
    camera.rotation.x = Math.max(-1.42, Math.min(1.42, camera.rotation.x - e.movementY * .003));
  });
  function walk(world, dt) {
    camera = world.camera;
    const side = Number(held.has('KeyD')) - Number(held.has('KeyA'));
    const forward = Number(held.has('KeyW')) - Number(held.has('KeyS'));
    const speed = 2.55 * dt / (Math.hypot(side, forward) || 1);
    const sin = Math.sin(camera.rotation.y), cos = Math.cos(camera.rotation.y);
    const pos = camera.position;
    const [x, z] = move(pos.x, pos.z, (side * cos - forward * sin) * speed,
      (-side * sin - forward * cos) * speed, world.walls, world.bounds);
    const distance = Math.hypot(pos.x - x, pos.z - z);
    pos.set(x, world.height(z), z);
    return distance;
  }
  return { walk, release };
}
