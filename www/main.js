import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2a3a);
scene.fog = new THREE.Fog(0x1a2a3a, 25, 50); // Sương mù nhẹ tạo chiều sâu

// Camera góc nhìn thứ 3 sau lưng xe
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

const light = new THREE.DirectionalLight(0xffffff, 1.5);
light.position.set(15, 30, 15);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.65));

// === MAP 70 x 40 BLOCK (1 block = 1 đơn vị) ===
const MAP_W = 70;
const MAP_H = 40;
const HALF_W = MAP_W / 2;
const HALF_H = MAP_H / 2;

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(MAP_W, MAP_H),
  new THREE.MeshStandardMaterial({ color: 0x3a5f3a })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Lưới chia block 1x1
const grid = new THREE.GridHelper(1, 1, 0x000000, 0x000000); // placeholder, ta tự tạo lưới chuẩn bên dưới
scene.remove(grid);

const gridHelper = new THREE.GridHelper(Math.max(MAP_W, MAP_H), Math.max(MAP_W, MAP_H), 0x224422, 0x2f4f2f);
// GridHelper hình vuông, nên ta vẽ thêm viền chữ nhật chuẩn xác
scene.add(gridHelper);

// Viền đỏ báo giới hạn map
const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(MAP_W, 0.2, MAP_H));
const borderLine = new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: 0xff3333 }));
borderLine.position.y = 0.1;
scene.add(borderLine);

// Vài khối hộp trang trí (chướng ngại vật) để dễ cảm nhận không gian
const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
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

// === XE TĂNG ===
const tank = new THREE.Group();
const TANK_RADIUS = 1.8; // Bán kính va chạm để chặn biên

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

// === ÂM THANH BẮN (Web Audio API) ===
let audioCtx = null;
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playShootSound() {
  initAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const now = audioCtx.currentTime;

  // Tiếng nổ trầm (Sine + Sawtooth)
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.18);

  gain.gain.setValueAtTime(0.6, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.22);

  // Tiếng "xẹt" nhiễu trắng tạo cảm giác nòng pháo
  const bufferSize = audioCtx.sampleRate * 0.08;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.35, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  noise.connect(noiseGain);
  noiseGain.connect(audioCtx.destination);
  noise.start(now);
}

// === ĐIỀU KHIỂN ===
const keys = { up: false, down: false, left: false, right: false };

function bindButton(id, key) {
  const el = document.getElementById(id);
  const start = (e) => { e.preventDefault(); keys[key] = true; initAudio(); };
  const end = (e) => { e.preventDefault(); keys[key] = false; };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointerleave', end);
  el.addEventListener('pointercancel', end);
}

bindButton('btn-up', 'up');
bindButton('btn-down', 'down');
bindButton('btn-left', 'left');
bindButton('btn-right', 'right');

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') keys.up = true;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
  if (e.key === ' ') { initAudio(); fire(); }
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') keys.up = false;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = false;
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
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

document.getElementById('btn-fire').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  initAudio();
  fire();
});

// === VÒNG LẶP GAME ===
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05); // Chống nhảy vọt khi lag

  // Xoay xe
  if (keys.left) tank.rotation.y += 2.2 * dt;
  if (keys.right) tank.rotation.y -= 2.2 * dt;

  // Tiến/lùi
  const speed = 7;
  if (keys.up) {
    tank.position.x += Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z += Math.cos(tank.rotation.y) * speed * dt;
  }
  if (keys.down) {
    tank.position.x -= Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z -= Math.cos(tank.rotation.y) * speed * dt;
  }

  // === CHẶN KHÔNG CHO RA KHỎI MAP 70x40 ===
  const maxX = HALF_W - TANK_RADIUS;
  const maxZ = HALF_H - TANK_RADIUS;
  tank.position.x = Math.max(-maxX, Math.min(maxX, tank.position.x));
  tank.position.z = Math.max(-maxZ, Math.min(maxZ, tank.position.z));

  // === CAMERA XOAY THEO PLAYER (góc nhìn sau lưng) ===
  const camOffset = new THREE.Vector3(0, 6, -11).applyQuaternion(tank.quaternion);
  const desiredCamPos = tank.position.clone().add(camOffset);
  camera.position.lerp(desiredCamPos, 1 - Math.pow(0.001, dt)); // Mượt mà

  const lookTarget = tank.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  // Hướng nhìn hơi chếch lên trước theo xe
  const lookAhead = new THREE.Vector3(0, 0, 3).applyQuaternion(tank.quaternion).add(lookTarget);
  camera.lookAt(lookAhead);

  // Cập nhật đạn
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.addScaledVector(b.userData.dir, 25 * dt);
    if (b.position.distanceTo(tank.position) > 80 ||
        Math.abs(b.position.x) > HALF_W + 5 ||
        Math.abs(b.position.z) > HALF_H + 5) {
      scene.remove(b);
      bullets.splice(i, 1);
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
