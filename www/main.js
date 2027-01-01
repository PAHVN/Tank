import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// === CẤU HÌNH ===
const MAP_W = 100;
const MAP_H = 50;
const HALF_W = MAP_W / 2;
const HALF_H = MAP_H / 2;
const RELOAD_TIME = 2.0; // giây
const MAX_SPEED = 60 / 3.6; // 60 km/h => ~16.67 m/s
const ACCEL = 8.0;

// === PERLIN NOISE ĐƠN GIẢN ===
const perm = [];
const p = [151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180];
for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function lerp(a, b, t) { return a + t * (b - a); }
function grad(hash, x, y) {
  const h = hash & 3;
  const u = h < 2 ? x : -x;
  const v = h === 0 || h === 3 ? y : -y;
  return u + v;
}
function perlin2D(x, y) {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y);
  const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1];
  const ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
  return lerp(
    lerp(grad(aa, x, y), grad(ba, x - 1, y), u),
    lerp(grad(ab, x, y - 1), grad(bb, x - 1, y - 1), u),
    v
  );
}

// Hàm lấy độ cao địa hình tại tọa độ (x, z)
function getTerrainHeight(x, z) {
  const nx = x * 0.06;
  const nz = z * 0.06;
  let h = perlin2D(nx, nz) * 2.2 + perlin2D(nx * 2, nz * 2) * 0.7;
  // Làm phẳng khu vực trung tâm một chút để dễ di chuyển ban đầu
  const distCenter = Math.hypot(x, z);
  const flatFactor = Math.min(1, distCenter / 15);
  return h * flatFactor;
}

// === KHỞI TẠO WEBGL ===
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = false; // Dùng fake shadow cho nhẹ máy

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);
scene.fog = new THREE.Fog(0x87CEEB, 45, 95);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3a5f3a, 1.1);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 1.6);
dirLight.position.set(30, 50, 20);
scene.add(dirLight);

// === TẠO ĐỊA HÌNH GỒ GHỀ ===
const terrainGeo = new THREE.PlaneGeometry(MAP_W, MAP_H, 80, 40);
terrainGeo.rotateX(-Math.PI / 2);
const posAttr = terrainGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);
  posAttr.setY(i, getTerrainHeight(x, z));
}
terrainGeo.computeVertexNormals();

const terrainMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, flatShading: false });
const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
scene.add(terrainMesh);

// Viền đỏ giới hạn map
const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(MAP_W, 0.3, MAP_H));
const borderLine = new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: 0xff3333 }));
borderLine.position.y = 0.2;
scene.add(borderLine);

// === TẠO XE TĂNG LT-1 (TÁCH 3 PHẦN) ===
const tank = new THREE.Group();
const TANK_RADIUS = 1.8;

// 1. Thân xe (Hull)
const hullGroup = new THREE.Group();
const hullMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2, 0.9, 3),
  new THREE.MeshStandardMaterial({ color: 0x556b2f })
);
hullMesh.position.y = 0.75;
hullGroup.add(hullMesh);
tank.add(hullGroup);

// Bóng nhẹ dưới gầm
const shadowMesh = new THREE.Mesh(
  new THREE.CircleGeometry(1.6, 16),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.y = 0.15;
tank.add(shadowMesh);

// 2. Xích trái & phải
const trackMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
const trackLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 3.4), trackMat);
trackLeft.position.set(-1.15, 0.4, 0);
tank.add(trackLeft);

const trackRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 3.4), trackMat);
trackRight.position.set(1.15, 0.4, 0);
tank.add(trackRight);

// 3. Tháp pháo + nòng (xoay độc lập)
const turretGroup = new THREE.Group();
turretGroup.position.set(0, 1.2, -0.1);
tank.add(turretGroup);

const turretMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.65, 0.7, 0.5, 16),
  new THREE.MeshStandardMaterial({ color: 0x6b8e23 })
);
turretMesh.position.y = 0.25;
turretGroup.add(turretMesh);

const barrel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.13, 0.13, 2.2, 12),
  new THREE.MeshStandardMaterial({ color: 0x333333 })
);
barrel.rotation.x = Math.PI / 2;
barrel.position.set(0, 0.25, 1.5);
turretGroup.add(barrel);

scene.add(tank);

// === TRẠNG THÁI GAME ===
let inMenu = true;
let isAiming = false;
let tankHP = 200, trackHP = 100, turretHP = 100;
let currentSpeed = 0; // m/s
let reloadTimer = 0; // 0 là sẵn sàng
const keys = { up: false, down: false, left: false, right: false };

// === AUDIO ===
let audioCtx = null;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function playShootSound() {
  initAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
  gain.gain.setValueAtTime(0.65, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(now); osc.stop(now + 0.26);
}

// === ĐẠN ===
const bullets = [];
const bulletGeo = new THREE.SphereGeometry(0.18, 8, 8);
const bulletMat = new THREE.MeshStandardMaterial({ color: 0xffff00, emissive: 0xaa8800 });

function fire() {
  if (reloadTimer > 0) return;
  playShootSound();
  reloadTimer = RELOAD_TIME;

  const bullet = new THREE.Mesh(bulletGeo, bulletMat);
  // Hướng bắn lấy theo hướng tháp pháo
  const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(turretGroup.getWorldQuaternion(new THREE.Quaternion()));
  const spawnPos = turretGroup.localToWorld(new THREE.Vector3(0, 0.25, 2.4));
  bullet.position.copy(spawnPos);
  bullet.userData.dir = dir;
  scene.add(bullet);
  bullets.push(bullet);
}

// === XỬ LÝ VUỐT XOAY THÁP PHÁO ===
let isDraggingTurret = false;
let lastTouchX = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (inMenu) return;
  // Chỉ nhận vuốt ở vùng giữa màn hình, tránh đè lên nút bấm
  if (e.clientX > window.innerWidth * 0.3 && e.clientX < window.innerWidth * 0.7) {
    isDraggingTurret = true;
    lastTouchX = e.clientX;
  }
});
window.addEventListener('pointermove', (e) => {
  if (!isDraggingTurret || inMenu) return;
  const dx = e.clientX - lastTouchX;
  lastTouchX = e.clientX;
  turretGroup.rotation.y -= dx * 0.008;
});
window.addEventListener('pointerup', () => { isDraggingTurret = false; });
window.addEventListener('pointercancel', () => { isDraggingTurret = false; });

// === NÚT ĐIỀU KHIỂN ===
function bindHoldButton(id, key) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); keys[key] = true; initAudio(); });
  el.addEventListener('pointerup', e => { e.preventDefault(); keys[key] = false; });
  el.addEventListener('pointerleave', e => { e.preventDefault(); keys[key] = false; });
  el.addEventListener('pointercancel', e => { e.preventDefault(); keys[key] = false; });
}
bindHoldButton('btn-up', 'up');
bindHoldButton('btn-down', 'down');
bindHoldButton('btn-left', 'left');
bindHoldButton('btn-right', 'right');

document.getElementById('btn-fire').addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); fire();
});

document.getElementById('btn-aim').addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio();
  isAiming = !isAiming;
  document.getElementById('btn-aim').classList.toggle('active', isAiming);
  document.getElementById('crosshair').classList.toggle('hidden', !isAiming);
  document.getElementById('aim-indicator').classList.toggle('hidden', !isAiming);
});

// === HUD ===
function updateHUD() {
  document.getElementById('hp-bar').style.width = (tankHP / 200 * 100) + '%';
  document.getElementById('hp-text').textContent = `${tankHP} / 200`;
  document.getElementById('mod-track').style.width = trackHP + '%';
  document.getElementById('mod-turret').style.width = turretHP + '%';
  const reloadPct = (1 - reloadTimer / RELOAD_TIME) * 100;
  document.getElementById('mod-reload').style.width = reloadPct + '%';
  const kmh = Math.round(Math.abs(currentSpeed) * 3.6);
  document.getElementById('speed-text').textContent = `${kmh} km/h`;
}

// === CHUYỂN CẢNH LOADING -> MENU ===
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const menuScreen = document.getElementById('menu-screen');
const hud = document.getElementById('hud');
const controls = document.getElementById('controls');

let loadProgress = 0;
const loadInt = setInterval(() => {
  loadProgress += 20;
  loadingBar.style.width = loadProgress + '%';
  if (loadProgress >= 100) {
    clearInterval(loadInt);
    setTimeout(() => {
      loadingScreen.classList.add('hide');
      menuScreen.classList.remove('hidden');
      inMenu = true;
    }, 250);
  }
}, 180);

// Khi bấm PLAY
document.getElementById('btn-play').addEventListener('click', () => {
  initAudio();
  inMenu = false;
  menuScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  controls.classList.remove('hidden');
});

// === VÒNG LẶP CHÍNH ===
const clock = new THREE.Clock();
let menuAngle = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (inMenu) {
    // Camera xoay quanh xe tăng trong Garage
    menuAngle += dt * 0.45;
    const r = 9.5;
    camera.position.set(Math.sin(menuAngle) * r, 4.2, Math.cos(menuAngle) * r);
    camera.lookAt(0, 1.2, 0);
  } else {
    // Cập nhật nạp đạn
    if (reloadTimer > 0) {
      reloadTimer = Math.max(0, reloadTimer - dt);
    }

    // Xoay thân xe
    const turnSpeed = 2.0;
    if (keys.left) tank.rotation.y += turnSpeed * dt;
    if (keys.right) tank.rotation.y -= turnSpeed * dt;

    // Tăng/giảm tốc từ từ
    const maxSpd = trackHP > 0 ? MAX_SPEED : MAX_SPEED * 0.3;
    let targetSpeed = 0;
    if (keys.up) targetSpeed = maxSpd;
    else if (keys.down) targetSpeed = -maxSpd * 0.6;

    if (targetSpeed !== 0) {
      const diff = targetSpeed - currentSpeed;
      const step = ACCEL * dt;
      if (Math.abs(diff) <= step) currentSpeed = targetSpeed;
      else currentSpeed += Math.sign(diff) * step;
    } else {
      // Ma sát giảm tốc
      const friction = 6.5 * dt;
      if (Math.abs(currentSpeed) <= friction) currentSpeed = 0;
      else currentSpeed -= Math.sign(currentSpeed) * friction;
    }

    // Di chuyển
    tank.position.x += Math.sin(tank.rotation.y) * currentSpeed * dt;
    tank.position.z += Math.cos(tank.rotation.y) * currentSpeed * dt;

    // Giới hạn map 100x50
    const maxX = HALF_W - TANK_RADIUS;
    const maxZ = HALF_H - TANK_RADIUS;
    tank.position.x = Math.max(-maxX, Math.min(maxX, tank.position.x));
    tank.position.z = Math.max(-maxZ, Math.min(maxZ, tank.position.z));

    // Nghiêng xe theo địa hình (Perlin height)
    const eps = 0.6;
    const hCenter = getTerrainHeight(tank.position.x, tank.position.z);
    const hFront = getTerrainHeight(tank.position.x + Math.sin(tank.rotation.y) * eps, tank.position.z + Math.cos(tank.rotation.y) * eps);
    const hBack = getTerrainHeight(tank.position.x - Math.sin(tank.rotation.y) * eps, tank.position.z - Math.cos(tank.rotation.y) * eps);
    const hRight = getTerrainHeight(tank.position.x + Math.cos(tank.rotation.y) * eps, tank.position.z - Math.sin(tank.rotation.y) * eps);
    const hLeft = getTerrainHeight(tank.position.x - Math.cos(tank.rotation.y) * eps, tank.position.z + Math.sin(tank.rotation.y) * eps);

    tank.position.y = hCenter;

    const pitch = Math.atan2(hFront - hBack, eps * 2);
    const roll = Math.atan2(hRight - hLeft, eps * 2);

    // Áp dụng độ nghiêng (dùng rotation trục X/Z cục bộ)
    hullGroup.rotation.x = -pitch * 0.8;
    hullGroup.rotation.z = -roll * 0.8;
    turretGroup.rotation.x = -pitch * 0.4;
    turretGroup.rotation.z = -roll * 0.4;

    // Camera
    if (isAiming) {
      // Góc nhìn sát nòng pháo
      const scopePos = turretGroup.localToWorld(new THREE.Vector3(0, 1.3, -1.2));
      camera.position.lerp(scopePos, 1 - Math.pow(0.0005, dt));
      const lookDir = new THREE.Vector3(0, 0, 20).applyQuaternion(turretGroup.getWorldQuaternion(new THREE.Quaternion()));
      const lookAtPos = scopePos.clone().add(lookDir);
      camera.lookAt(lookAtPos);
    } else {
      // Góc nhìn thứ 3 sau thân xe
      const camOffset = new THREE.Vector3(0, 6.2, -11.5).applyQuaternion(tank.quaternion);
      const desiredCamPos = tank.position.clone().add(camOffset);
      camera.position.lerp(desiredCamPos, 1 - Math.pow(0.001, dt));
      const lookTarget = tank.position.clone().add(new THREE.Vector3(0, 1.5, 0));
      const lookAhead = new THREE.Vector3(0, 0, 4).applyQuaternion(tank.quaternion).add(lookTarget);
      camera.lookAt(lookAhead);
    }

    // Cập nhật đạn
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.position.addScaledVector(b.userData.dir, 35 * dt);
      if (b.position.distanceTo(tank.position) > 110 ||
          Math.abs(b.position.x) > HALF_W + 5 ||
          Math.abs(b.position.z) > HALF_H + 5) {
        scene.remove(b);
        bullets.splice(i, 1);
      }
    }

    updateHUD();
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
