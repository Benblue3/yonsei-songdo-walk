// 모든 방문자가 쓰는 사람 모양 아바타 (옷 색만 다름). +z 방향을 바라본다.
import * as THREE from 'three';

const skin = new THREE.MeshStandardMaterial({ color: '#f1c9a5', roughness: 0.8 });
const pants = new THREE.MeshStandardMaterial({ color: '#2c3442', roughness: 0.9 });
const hairMat = new THREE.MeshStandardMaterial({ color: '#2a1f1a', roughness: 0.9 });
const shoeMat = new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.7 });
const eyeMat = new THREE.MeshBasicMaterial({ color: '#111111' });

export const HIP_Y = 0.83;

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function makeAvatar(color) {
  const cloth = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85 });
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  body.add(mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.62, 12), cloth, 0, 1.13, 0));
  body.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), skin, 0, 1.63, 0));
  body.add(mesh(new THREE.SphereGeometry(0.215, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.65, -0.015));
  for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat, s * 0.07, 1.65, 0.185));

  const limb = (x, y, len, r, mat, parent) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8), mat, 0, -len / 2, 0));
    parent.add(pivot);
    return pivot;
  };
  const armL = limb(-0.31, 1.4, 0.6, 0.065, cloth, body);
  const armR = limb(0.31, 1.4, 0.6, 0.065, cloth, body);
  for (const a of [armL, armR]) a.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), skin, 0, -0.63, 0));
  const legL = limb(-0.11, HIP_Y, 0.78, 0.085, pants, group);
  const legR = limb(0.11, HIP_Y, 0.78, 0.085, pants, group);
  for (const l of [legL, legR]) l.add(mesh(new THREE.BoxGeometry(0.15, 0.08, 0.26), shoeMat, 0, -0.8, 0.04));

  return { group, body, armL, armR, legL, legR, phase: 0, amp: 0 };
}

// seatY > 0 이면 그 높이의 의자에 앉은 자세
export function animateAvatar(a, dt, moving, run, seatY = 0) {
  if (seatY > 0) {
    a.amp = 0;
    a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2 + 0.15;
    a.armL.rotation.x = a.armR.rotation.x = -0.35;
    a.body.position.y = 0;
    a.group.position.y = seatY - HIP_Y + 0.06;
    return;
  }
  a.group.position.y = 0;
  a.amp += ((moving ? 1 : 0) - a.amp) * Math.min(1, dt * 8);
  a.phase += dt * (run ? 13 : 8) * a.amp;
  const s = Math.sin(a.phase) * (run ? 0.8 : 0.55) * a.amp;
  a.legL.rotation.x = s;
  a.legR.rotation.x = -s;
  a.armL.rotation.x = -s * 0.8;
  a.armR.rotation.x = s * 0.8;
  a.body.position.y = Math.abs(Math.cos(a.phase)) * 0.04 * a.amp;
}
