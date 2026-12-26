// World War Z-style Scary Huge Zombies + Proper Colonial Kolkata Map Assets
import * as THREE from 'three';
import { createSignTexture } from './textures.js';

const mc = new Map();
function fm(color, roughness = 0.85, metalness = 0.08, emissive = 0x000000, emInt = 0) {
  const k = `${color}_${roughness}_${metalness}_${emissive}_${emInt}`;
  if (!mc.has(k)) {
    mc.set(k, new THREE.MeshStandardMaterial({
      color, roughness, metalness, emissive, emissiveIntensity: emInt, flatShading: true
    }));
  }
  return mc.get(k);
}

// Scary hunched WWZ-style zombies (Shambler, Fast Sprinter, Huge Armored Brute/Boss!)
export function createScaryZombie(x, z, type, diff, bossName = null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const isBoss = type === 'boss';
  const isRunner = type === 'runner';
  const isBrute = type === 'brute';
  const scale = isBoss ? 2.15 : isBrute ? 1.62 : isRunner ? 0.96 : 1.08;
  g.scale.setScalar(scale);

  const skinColor = isBoss ? 0x3b2c2a : isBrute ? 0x453532 : isRunner ? 0x526b48 : 0x5c6958;
  const clothColor = isBoss ? 0xded9cb : isBrute ? 0x26292e : isRunner ? 0x282e24 : 0x2e3136;
  const eyeColor = isBoss ? 0xff1e14 : isBrute ? 0xff6200 : isRunner ? 0xc8ff2e : 0xff3b30;

  const skinMat = fm(skinColor, 0.92, 0.04);
  const clothMat = fm(clothColor, 0.95, 0.02);
  const bloodMat = fm(0x6e1414, 0.7, 0.08);
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });

  // Hunched torso leaning menacingly forward!
  const pivot = new THREE.Group();
  pivot.rotation.x = isRunner ? 0.38 : isBoss ? 0.16 : 0.22;
  g.add(pivot);

  const body = new THREE.Mesh(new THREE.BoxGeometry(isBoss || isBrute ? 0.96 : 0.68, 0.92, 0.44), clothMat);
  body.position.y = 1.25;
  body.castShadow = true;
  pivot.add(body);

  // Bloodied ribs / torn shirt chest streak
  const tear = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.46), bloodMat);
  tear.position.set(0.05, 1.26, 0.01);
  pivot.add(tear);

  // Satirical Boss Kurta Sash + Dark Shades + Shoulder Armor
  if (isBoss) {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.12, 0.5), fm(0xc92020));
    sash.position.set(0, 1.28, 0);
    sash.rotation.z = 0.52;
    pivot.add(sash);
    // Glowing cracked monster spine spikes on back
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), fm(0xff422b, 0.5, 0.2, 0xff2200, 0.8));
      spike.position.set(0, 1.1 + s * 0.28, -0.32);
      spike.rotation.x = -0.9;
      pivot.add(spike);
    }
  }
  if (isBrute || isBoss) {
    const pL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), fm(0x282120));
    pL.position.set(-0.56, 1.62, 0);
    const pR = pL.clone();
    pR.position.x = 0.56;
    pivot.add(pL, pR);
  }

  // Scary angular head + gaping bloodied jaw + glowing eyes
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), skinMat);
  head.position.set(0, 1.94, 0.14);
  head.castShadow = true;
  pivot.add(head);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.24), bloodMat);
  jaw.position.set(0, 1.72, 0.22);
  pivot.add(jaw);

  const eyeL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), eyeMat);
  eyeL.position.set(-0.11, 1.97, 0.38);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  pivot.add(eyeL, eyeR);

  // Extended claw arms reaching toward player!
  const armL = new THREE.Group();
  armL.position.set(isBoss || isBrute ? -0.58 : -0.44, 1.56, 0.1);
  armL.rotation.x = isRunner ? -1.45 : -1.2;
  const al = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), skinMat);
  al.position.y = -0.32;
  const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), bloodMat);
  clawL.position.y = -0.74;
  clawL.rotation.x = Math.PI;
  armL.add(al, clawL);
  pivot.add(armL);

  const armR = armL.clone();
  armR.position.x = isBoss || isBrute ? 0.58 : 0.44;
  pivot.add(armR);

  // Legs
  const legL = new THREE.Group();
  legL.position.set(-0.18, 0.82, 0);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.22), fm(0x1b1d20));
  ll.position.y = -0.41;
  legL.add(ll);
  g.add(legL);

  const legR = legL.clone();
  legR.position.x = 0.18;
  g.add(legR);

  // Glowing ground ring under huge bosses so they look terrifying & unmistakable
  if (isBoss) {
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 20),
      new THREE.MeshBasicMaterial({ color: 0xff2b20, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    g.add(aura);
  }

  const baseHp = isBoss ? 680 : isBrute ? 210 : isRunner ? 48 : 72;
  const baseSpeed = isBoss ? 2.4 : isBrute ? 2.6 : isRunner ? 5.6 : 2.9;
  const baseDmg = isBoss ? 28 : isBrute ? 18 : isRunner ? 10 : 12;

  g.userData = {
    type,
    bossName: bossName || 'THE WARD TITAN',
    hp: Math.round(baseHp * diff.hpMult),
    maxHp: Math.round(baseHp * diff.hpMult),
    speed: baseSpeed * diff.speedMult,
    damage: Math.round(baseDmg * diff.dmgMult),
    clothMat,
    body,
    legL,
    legR,
    armL,
    armR,
    attackCd: 0,
    flashTimer: 0,
    phase: Math.random() * Math.PI * 2,
    weaveAmp: isRunner ? 1.6 : 0.45,
    dead: false,
    knockX: 0,
    knockZ: 0
  };
  return g;
}

// Proper Colonial Red-Brick Kolkata Building with green louvered shutters & verandas
export function buildColonialBuilding(x, z, w, d, h, rotY, isNeon, signPair) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const brick = fm(isNeon ? 0x3b2c40 : [0x78392f, 0x874436, 0x6e322a, 0x80513f][Math.abs(Math.floor(z)) % 4], 0.92);
  const plaster = fm(isNeon ? 0x262838 : 0x5c5349, 0.95);
  const shutter = fm(isNeon ? 0x1d404f : 0x234a39, 0.78);
  const iron = fm(0x1b1e22, 0.6, 0.4);

  // Main facade block
  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brick);
  main.position.y = h / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  // Ornate colonial roof cornice + parapet
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.45, d + 0.7), plaster);
  cornice.position.y = h + 0.12;
  g.add(cornice);

  // Recessed arched ground shopfronts + green louvered shutters on upper floors
  const floors = Math.max(2, Math.floor(h / 3.4));
  for (let f = 1; f < floors; f++) {
    const yy = 2.0 + f * 3.3;
    const cols = Math.max(2, Math.floor(w / 3.1));
    for (let c = 0; c < cols; c++) {
      const xx = -w * 0.34 + c * ((w * 0.68) / Math.max(1, cols - 1));
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.85, 0.18), plaster);
      winFrame.position.set(xx, yy, d / 2 + 0.06);
      const winSh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.6, 0.14), shutter);
      winSh.position.set(xx, yy, d / 2 + 0.12);
      g.add(winFrame, winSh);

      // Colonial balcony ledge + iron railing
      if ((c + f) % 2 === 0) {
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 0.95), plaster);
        ledge.position.set(xx, yy - 0.98, d / 2 + 0.45);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 0.08), iron);
        rail.position.set(xx, yy - 0.62, d / 2 + 0.88);
        g.add(ledge, rail);
      }
    }
  }

  // Tin shop awning + shuttered ground floor
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.2, 1.6), fm(isNeon ? 0xff4f9a : 0x264d3e, 0.7));
  awning.position.set(0, 2.75, d / 2 + 0.72);
  awning.rotation.x = 0.22;
  g.add(awning);

  if (signPair) {
    const tex = createSignTexture(
      signPair[0],
      signPair[1],
      isNeon ? '#1a0f26' : '#18344c',
      '#fff8e7',
      isNeon ? '#ff4f9a' : '#f5b82e'
    );
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.35), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(0, 4.15, d / 2 + 0.22);
    g.add(sign);
  }
  return g;
}

// Sandbag WWZ Defensive Barricade + Burning Barrel Fire
export function buildSandbagWall(x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const bag = fm(0x8a7d65, 0.95);
  for (let row = 0; row < 2; row++) {
    for (let i = -2; i <= 2; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.56), bag);
      m.position.set(i * 0.9 + (row % 2) * 0.25, 0.21 + row * 0.36, 0);
      m.castShadow = true;
      g.add(m);
    }
  }
  return g;
}

export function buildBurningBarrel(x, z, withLight = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.05, 8), fm(0x4a2f24, 0.8, 0.3));
  drum.position.y = 0.52;
  g.add(drum);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.95, 6),
    new THREE.MeshBasicMaterial({ color: 0xff7b24 })
  );
  flame.position.y = 1.38;
  g.add(flame);
  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xff6b21, 5.5, 22);
    light.position.y = 2.0;
    g.add(light);
  }
  g.userData = { flame, light };
  return g;
}

// Abandoned Flashing Ambulance / Police Vehicle (huge WWZ mood boost!)
export function buildEmergencyVan(x, z, rotY = 0.2) {
  const g = new THREE.Group();
  g.position.set(x, 0.14, z);
  g.rotation.y = rotY;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.85, 4.9), fm(0xe8e6de, 0.55));
  body.position.y = 1.2;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 4.92), fm(0xd92b24));
  stripe.position.y = 1.1;
  const redLight = new THREE.PointLight(0xff2626, 6, 20);
  redLight.position.set(-0.6, 2.55, 0.4);
  const blueLight = new THREE.PointLight(0x2e8eff, 6, 20);
  blueLight.position.set(0.6, 2.55, 0.4);
  const rCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
  rCap.position.set(-0.55, 2.24, 0.4);
  const bCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0x3b9aff }));
  bCap.position.set(0.55, 2.24, 0.4);
  g.add(body, stripe, rCap, bCap, redLight, blueLight);
  g.userData = { redLight, blueLight };
  return g;
}

// 3D Atmospheric Ash / Drizzle Particle Field drifting through the whole city
export function createAtmosphereField(count = 220, spread = 60) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 1] = Math.random() * 18;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffd8b0, size: 0.22, transparent: true, opacity: 0.45 });
  return new THREE.Points(geo, mat);
}
