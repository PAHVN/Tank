import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// === LOADING SCREEN ===
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
let progress = 0;
const loadInterval = setInterval(() => {
  progress += 20;
  loadingBar.style.width = progress + '%';
  if (progress >= 100) {
    clearInterval(loadInterval);
    setTimeout(() => loadingScreen.classList.add('hide'), 300);
  }
}, 200);

// === KHỞI TẠO 3D ===
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
// Trời sáng hơn
scene.background = new THREE.Color(0x87CEEB);
scene.fog = new THREE.Fog(0x87CEEB, 40, 90);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

const light = new THREE.DirectionalLight(0xffffff, 2.2);
light.position.set(20, 40, 15);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.85));

// === MAP 70x40 ===
const MAP_W = 70, MAP_H = 40;
const HALF_W = MAP_W / 2, HALF_H = MAP_H / 2;

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(MAP_W, MAP_H),
  new THREE.MeshStandardMaterial({ color: 0x4caf50 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const gridHelper = new THREE.GridHelper(Math.max(MAP_W, MAP_H), Math.max(MAP_W, MAP_H), 0x2e7d32, 0x388e3c);
scene.add(gridHelper);

const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(MAP_W, 0.2, MAP_H));
const borderLine = new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: 0xff3333 }));
borderLine.position.y = 0.1;
scene.add(borderLine);

// Vật cản
const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
const obstacles = [
  { x: -15, z: -8, w: 4, h: 2, d: 4 },
  { x: 20, z: 10, w: 5, h: 3, d: 5 },
  { x: 5, z: -12, w: 6, h: 1.5, d: 3 }
];
obstacles.forEach(o => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), obstacleMat);
  mesh.position.set(o.x, o.h / 2, o.z);
  scene.add(mesh);
});

// === XE TĂNG LT-1 ===
const tank = new THREE.Group();
const TANK_RADIUS = 1.8;

const body = new THREE.Mesh(
  new THREE.BoxGeometry(2, 1, 3),
  new THREE.MeshStandardMaterial({ color: 0x556b2f })
);
body.position.y = 0.5;
tank.add(body);

const turret = new THREE.Mesh(
  new THREE.CylinderGeometry(0.6, 0.6, 0.5, 16),
  new THREE.MeshStandardMaterial({ color: 0x6b8e23 })
);
turret.position.y = 1.25;
tank.add(turret);

const barrel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.15, 0.15, 2, 12),
  new THREE.MeshStandardMaterial({ color: 0x333333 })
);
barrel.rotation.x = Math.PI / 2;
barrel.position.set(0, 1.25, 1.5);
tank.add(barrel);

scene.add(tank);

// === CHỈ SỐ XE TĂNG ===
let tankHP = 200;
let trackHP = 100;
let turretHP = 100;

function updateHUD() {
  document.getElementById('hp-bar').style.width = (tankHP / 200 * 100) + '%';
  document.getElementById('hp-text').textContent = `${tankHP} / 200`;
  document.getElementById('mod-track').style.width = trackHP + '%';
  document.getElementById('mod-turret').style.width = turretHP + '%';
}
updateHUD();

// Chạm 2 ngón để test giảm HP
let touchStartTime = 0;
window.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2 && performance.now() - touchStartTime > 500) {
    touchStartTime = performance.now();
    tankHP = Math.max(0, tankHP - 20);
    trackHP = Math.max(0, trackHP - 10);
    updateHUD();
  }
});

// === ÂM THANH ===
let audioCtx = null;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}
function playShootSound() {
  initAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.18);
  gain.gain.setValueAtTime(0.6, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(now); osc.stop(now + 0.22);
}

// === ĐIỀU KHIỂN ===
const keys = { up: false, down: false, left: false, right: false };
function bindButton(id, key) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); keys[key] = true; initAudio(); });
  el.addEventListener('pointerup', e => { e.preventDefault(); keys[key] = false; });
  el.addEventListener('pointerleave', e => { e.preventDefault(); keys[key] = false; });
  el.addEventListener('pointercancel', e => { e.preventDefault(); keys[key] = false; });
}
bindButton('btn-up', 'up'); bindButton('btn-down', 'down');
bindButton('btn-left', 'left'); bindButton('btn-right', 'right');

window.addEventListener('keydown', e => {
  if (['ArrowUp','w'].includes(e.key)) keys.up = true;
  if (['ArrowDown','s'].includes(e.key)) keys.down = true;
  if (['ArrowLeft','a'].includes(e.key)) keys.left = true;
  if (['ArrowRight','d'].includes(e.key)) keys.right = true;
  if (e.key === ' ') { initAudio(); fire(); }
});
window.addEventListener('keyup', e => {
  if (['ArrowUp','w'].includes(e.key)) keys.up = false;
  if (['ArrowDown','s'].includes(e.key)) keys.down = false;
  if (['ArrowLeft','a'].includes(e.key)) keys.left = false;
  if (['ArrowRight','d'].includes(e.key)) keys.right = false;
});

// === ĐẠN ===
const bullets = [];
const bulletGeo = new THREE.SphereGeometry(0.18, 8, 8);
const bulletMat = new THREE.MeshStandardMaterial({ color: 0xffff00, emissive: 0xaa8800 });
function fire() {
  playShootSound();
  const bullet = new THREE.Mesh(bulletGeo, bulletMat);
  const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(tank.quaternion);
  bullet.position.copy(tank.position).add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(dir, 2.2);
  bullet.userData.dir = dir;
  scene.add(bullet);
  bullets.push(bullet);
}
document.getElementById('btn-fire').addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); fire();
});

// === VÒNG LẶP ===
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (keys.left) tank.rotation.y += 2.2 * dt;
  if (keys.right) tank.rotation.y -= 2.2 * dt;

  const speed = trackHP > 0 ? 7 : 2; // Nếu xích hỏng thì chạy chậm
  if (keys.up) {
    tank.position.x += Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z += Math.cos(tank.rotation.y) * speed * dt;
  }
  if (keys.down) {
    tank.position.x -= Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z -= Math.cos(tank.rotation.y) * speed * dt;
  }

  const maxX = HALF_W - TANK_RADIUS, maxZ = HALF_H - TANK_RADIUS;
  tank.position.x = Math.max(-maxX, Math.min(maxX, tank.position.x));
  tank.position.z = Math.max(-maxZ, Math.min(maxZ, tank.position.z));

  // Camera sau lưng
  const camOffset = new THREE.Vector3(0, 6, -11).applyQuaternion(tank.quaternion);
  const desiredCamPos = tank.position.clone().add(camOffset);
  camera.position.lerp(desiredCamPos, 1 - Math.pow(0.001, dt));

  const lookTarget = tank.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  const lookAhead = new THREE.Vector3(0, 0, 3).applyQuaternion(tank.quaternion).add(lookTarget);
  camera.lookAt(lookAhead);

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.addScaledVector(b.userData.dir, 25 * dt);
    if (b.position.distanceTo(tank.position) > 80 ||
        Math.abs(b.position.x) > HALF_W + 5 ||
        Math.abs(b.position.z) > HALF_H + 5) {
      scene.remove(b); bullets.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
