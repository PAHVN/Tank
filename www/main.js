import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x223344);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 10);
camera.lookAt(0, 0, 0);

const light = new THREE.DirectionalLight(0xffffff, 1.5);
light.position.set(5, 10, 7);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

// ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(50, 50),
  new THREE.MeshStandardMaterial({ color: 0x3a5f3a })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// simple tank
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

// render loop
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();

// resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
