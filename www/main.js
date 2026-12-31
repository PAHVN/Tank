import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x223344);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 7, 12);
camera.lookAt(0, 0, 0);

const light = new THREE.DirectionalLight(0xffffff, 1.5);
light.position.set(5, 10, 7);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));

// Mặt đất
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x3a5f3a })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Tạo lưới nhẹ để dễ nhìn hướng di chuyển
const grid = new THREE.GridHelper(100, 50, 0x224422, 0x224422);
grid.position.y = 0.01;
scene.add(grid);

// Xe tăng
const tank = new THREE.Group();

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

// Trạng thái điều khiển
const keys = { up: false, down: false, left: false, right: false };

function bindButton(id, key) {
  const el = document.getElementById(id);
  const start = (e) => { e.preventDefault(); keys[key] = true; };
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

// Hỗ trợ bàn phím (nếu test trên PC)
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') keys.up = true;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
  if (e.key === ' ') fire();
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') keys.up = false;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = false;
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
});

// Đạn
const bullets = [];
const bulletGeo = new THREE.SphereGeometry(0.15, 8, 8);
const bulletMat = new THREE.MeshStandardMaterial({ color: 0xffff00 });

function fire() {
  const bullet = new THREE.Mesh(bulletGeo, bulletMat);
  const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(tank.quaternion);
  bullet.position.copy(tank.position).add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(dir, 2.2);
  bullet.userData.dir = dir;
  scene.add(bullet);
  bullets.push(bullet);
}

document.getElementById('btn-fire').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  fire();
});

// Vòng lặp game
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  // Xoay xe
  if (keys.left) tank.rotation.y += 2 * dt;
  if (keys.right) tank.rotation.y -= 2 * dt;

  // Tiến/lùi
  const speed = 6;
  if (keys.up) {
    tank.position.x += Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z += Math.cos(tank.rotation.y) * speed * dt;
  }
  if (keys.down) {
    tank.position.x -= Math.sin(tank.rotation.y) * speed * dt;
    tank.position.z -= Math.cos(tank.rotation.y) * speed * dt;
  }

  // Camera bám theo xe tăng
  camera.position.x = tank.position.x;
  camera.position.z = tank.position.z + 12;
  camera.position.y = 7;
  camera.lookAt(tank.position.x, 1, tank.position.z);

  // Cập nhật đạn
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.addScaledVector(b.userData.dir, 20 * dt);
    if (b.position.distanceTo(tank.position) > 60) {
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
