import * as THREE from 'three';
import type { EnemyEntity, EnemyKind, EnemyRig, EnemyVariant } from '../game/types';
import { ENEMY_STATS, VARIANT_STATS } from '../game/config';
import type { PS1Textures } from '../graphics/textures';

function makeMat(
  color: number,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  map?: THREE.Texture
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color,
    map,
    flatShading: true,
  });
  flashMats.push(mat);
  baseColors.push(color);
  return mat;
}

function addHitVolume(
  root: THREE.Group,
  enemyId: number,
  w: number,
  h: number,
  d: number,
  yCenter: number,
  hitMeshes: THREE.Object3D[]
): void {
  const mat = new THREE.MeshBasicMaterial({ visible: false });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  box.position.y = yCenter;
  box.userData.enemyId = enemyId;
  root.add(box);
  hitMeshes.push(box);
}

function tagRecursive(obj: THREE.Object3D, enemyId: number): void {
  obj.userData.enemyId = enemyId;
  for (const ch of obj.children) {
    tagRecursive(ch, enemyId);
  }
}

export function buildEnemyRig(
  enemyId: number,
  kind: EnemyKind,
  variant: EnemyVariant,
  textures: PS1Textures
): EnemyRig {
  const root = new THREE.Group();
  const flashMaterials: THREE.MeshLambertMaterial[] = [];
  const baseColors: number[] = [];
  const hitMeshes: THREE.Object3D[] = [];
  const stats = ENEMY_STATS[kind];
  const vStats = VARIANT_STATS[variant];
  const scale = kind === 'boss_tree' || kind === 'snowman' ? 1.0 : vStats.scale;

  let rig: EnemyRig;

  switch (kind) {
    case 'zombie':
      rig = buildZombieRig(enemyId, variant, textures, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'fox':
      rig = buildFoxRig(enemyId, variant, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'hedgehog':
      rig = buildHedgehogRig(enemyId, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'bird':
      rig = buildBirdRig(enemyId, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'quadcopter':
      rig = buildQuadcopterRig(enemyId, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'snowman':
      rig = buildSnowmanRig(enemyId, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'bear':
      rig = buildBearRig(enemyId, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'spruce':
      rig = buildSpruceRig(enemyId, textures, root, flashMaterials, baseColors, hitMeshes);
      break;
    case 'boss_tree':
      rig = buildBossTreeRig(enemyId, textures, root, flashMaterials, baseColors, hitMeshes);
      break;
    default:
      rig = buildZombieRig(enemyId, variant, textures, root, flashMaterials, baseColors, hitMeshes);
  }

  root.scale.setScalar(kind === 'boss_tree' ? 0.8 : scale);
  rig.height = stats.height * scale;
  rig.width = stats.width * scale;
  tagRecursive(root, enemyId);
  return rig;
}

function buildZombieRig(
  enemyId: number,
  variant: EnemyVariant,
  textures: PS1Textures,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const skinColor = variant === 'fast' ? 0xa9cfa2 : variant === 'large' ? 0x8ea883 : 0x9ec296;
  const coatColor = variant === 'fast' ? 0xc45642 : variant === 'large' ? 0xa89268 : 0x5c8aa1;
  const pantColor = variant === 'large' ? 0x4f4638 : 0x4a5260;
  const skinMat = makeMat(skinColor, flashMats, baseColors);
  const coatMat = makeMat(coatColor, flashMats, baseColors, textures.zombieCloth);
  const pantMat = makeMat(pantColor, flashMats, baseColors);
  const bootMat = makeMat(0x3a2f28, flashMats, baseColors);
  const scarfMat = makeMat(variant === 'fast' ? 0x403538 : 0xb53c3c, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({
    color: variant === 'fast' ? 0xffee55 : variant === 'large' ? 0xff4433 : 0xd8ff55,
  });

  const isLarge = variant === 'large';
  const body = new THREE.Group();

  // Tapered pelvis + chest torso (faceted PS1 humanoid silhouette)
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(isLarge ? 0.3 : 0.22, isLarge ? 0.26 : 0.18, 0.22, 6),
    pantMat
  );
  pelvis.position.y = 0.82;
  body.add(pelvis);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(isLarge ? 0.42 : 0.3, isLarge ? 0.3 : 0.21, 0.62, 6),
    coatMat
  );
  torso.position.y = 1.22;
  torso.scale.set(1, 1, 0.72);
  body.add(torso);

  // Broad shoulder mantle / winter jacket collar
  const shoulders = new THREE.Mesh(
    new THREE.CylinderGeometry(isLarge ? 0.48 : 0.34, isLarge ? 0.4 : 0.29, 0.18, 7),
    coatMat
  );
  shoulders.position.y = 1.44;
  shoulders.scale.set(1, 1, 0.64);
  body.add(shoulders);

  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(isLarge ? 0.22 : 0.17, 0.06, 4, 7),
    scarfMat
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.52;
  body.add(scarf);

  // Faceted skull + jaw + knit beanie
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0.05);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(isLarge ? 0.24 : 0.21, 0), skinMat);
  skull.scale.set(0.95, 1.08, 0.98);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 5), skinMat);
  jaw.position.set(0, -0.15, 0.09);
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.21);
  head.add(nose);

  const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), eyeMat);
  eyeL.position.set(-0.08, 0.04, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  head.add(eyeL, eyeR);

  if (variant !== 'fast') {
    const beanie = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.22, 0.2, 7),
      makeMat(isLarge ? 0x5c3c3c : 0x3f5b78, flashMats, baseColors)
    );
    beanie.position.set(0, 0.15, -0.02);
    head.add(beanie);
  } else {
    // Torn hood ridge on fast sprinter
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.28, 6), coatMat);
    hood.position.set(0, 0.14, -0.07);
    hood.rotation.x = -0.35;
    head.add(hood);
  }
  body.add(head);

  // Two-segment tapered PS1 arms reaching forward
  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isLarge ? 0.44 : 0.31), 1.44, 0.02);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.36, 5), coatMat);
    upper.position.set(0, -0.14, 0.11);
    upper.rotation.x = -0.95;
    const elbow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.072, 0), coatMat);
    elbow.position.set(0, -0.25, 0.25);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.048, 0.34, 5), skinMat);
    fore.position.set(0, -0.3, 0.42);
    fore.rotation.x = -1.25;
    const hand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), skinMat);
    hand.position.set(0, -0.34, 0.58);
    pivot.add(upper, elbow, fore, hand);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Two-segment tapered legs + angled boots
  const makeLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isLarge ? 0.19 : 0.14), 0.78, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.088, 0.38, 6), pantMat);
    thigh.position.y = -0.19;
    const knee = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), pantMat);
    knee.position.y = -0.38;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.34, 5), pantMat);
    shin.position.y = -0.55;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.14, 5), bootMat);
    boot.scale.set(0.95, 1, 1.45);
    boot.position.set(0, -0.71, 0.06);
    pivot.add(thigh, knee, shin, boot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 1.0, 2.0, 0.9, 1.0, hitMeshes);

  return {
    root, hitMeshes, body, head, leftArm, rightArm, leftLeg, rightLeg,
    flashMaterials: flashMats, baseColors, height: 1.95, width: 0.95,
  };
}

function buildFoxRig(
  enemyId: number,
  variant: EnemyVariant,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const furColor = variant === 'fast' ? 0xff7e33 : 0xf0702a;
  const furMat = makeMat(furColor, flashMats, baseColors);
  const creamMat = makeMat(0xfaf0e0, flashMats, baseColors);
  const darkMat = makeMat(0x3a2820, flashMats, baseColors);

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.78, 6), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.48;
  body.add(torso);

  const rump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), furMat);
  rump.position.set(0, 0.48, -0.34);
  body.add(rump);

  const chestRuff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), creamMat);
  chestRuff.position.set(0, 0.46, 0.34);
  chestRuff.scale.set(0.95, 0.9, 0.85);
  body.add(chestRuff);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.5);
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), furMat);
  cranium.scale.set(1.02, 0.9, 1.08);
  const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 5), creamMat);
  cheek.rotation.x = Math.PI / 2;
  cheek.position.set(0, -0.05, 0.11);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 5), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.03, 0.28);
  const nose = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), darkMat);
  nose.position.set(0, -0.02, 0.41);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.2, 4), furMat);
  earL.position.set(-0.1, 0.18, -0.02);
  earL.rotation.z = 0.18;
  const earR = earL.clone();
  earR.position.x = 0.1;
  earR.rotation.z = -0.18;
  const earTipL = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), darkMat);
  earTipL.position.set(-0.12, 0.27, -0.02);
  const earTipR = earTipL.clone();
  earTipR.position.x = 0.12;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
  const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), eyeMat);
  eyeL.position.set(-0.08, 0.04, 0.16);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  head.add(cranium, cheek, snout, nose, earL, earR, earTipL, earTipR, eyeL, eyeR);
  body.add(head);

  // Tapered bushy tail with bright cream tip
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.44);
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.48, 6), furMat);
  tBase.rotation.x = Math.PI / 2 - 0.15;
  tBase.position.set(0, 0.04, -0.22);
  const tTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), creamMat);
  tTip.rotation.x = -Math.PI / 2 - 0.15;
  tTip.position.set(0, 0.08, -0.52);
  tail.add(tBase, tTip);
  body.add(tail);

  const makePawLeg = (x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.4, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.24, 5), furMat);
    upper.position.y = -0.12;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.2, 5), darkMat);
    lower.position.y = -0.3;
    p.add(upper, lower);
    return p;
  };
  const leftLeg = makePawLeg(-0.14, 0.26);
  const rightLeg = makePawLeg(0.14, 0.26);
  const rearLeftLeg = makePawLeg(-0.14, -0.26);
  const rearRightLeg = makePawLeg(0.14, -0.26);

  root.add(body, leftLeg, rightLeg, rearLeftLeg, rearRightLeg);
  addHitVolume(root, enemyId, 0.9, 0.95, 1.4, 0.48, hitMeshes);

  return {
    root, hitMeshes, body, head, tail,
    leftLeg, rightLeg, rearLeftLeg, rearRightLeg,
    flashMaterials: flashMats, baseColors, height: 0.85, width: 0.85,
  };
}

function buildHedgehogRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const bellyMat = makeMat(0xe2c7a8, flashMats, baseColors);
  const spineMat = makeMat(0x8a694e, flashMats, baseColors);
  const tipMat = makeMat(0xcfb594, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4040 });

  const body = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), bellyMat);
  core.scale.set(0.95, 0.78, 1.25);
  core.position.y = 0.24;
  body.add(core);

  // Sculpted arched quill mantle
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.29, 7, 5), spineMat);
  mantle.scale.set(1.0, 0.76, 1.15);
  mantle.position.set(0, 0.28, -0.06);
  body.add(mantle);

  for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 4);
    const col = (i % 4) - 1.5;
    const q = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), i % 3 === 0 ? tipMat : spineMat);
    q.position.set(col * 0.12, 0.42 - Math.abs(col) * 0.04, 0.06 - row * 0.11);
    q.rotation.x = -0.65 - row * 0.15;
    q.rotation.z = -col * 0.4;
    body.add(q);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.22, 0.3);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 6), bellyMat);
  snout.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), makeMat(0x2b1f1a, flashMats, baseColors));
  nose.position.z = 0.14;
  const eL = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), eyeMat);
  eL.position.set(-0.08, 0.05, 0.05);
  const eR = eL.clone();
  eR.position.x = 0.08;
  head.add(snout, nose, eL, eR);
  body.add(head);

  const footMat = makeMat(0x6e533e, flashMats, baseColors);
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 5), footMat);
  leftLeg.position.set(-0.16, 0.07, 0.12);
  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.16, 0.07, -0.12);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 0.85, 0.72, 0.95, 0.32, hitMeshes);

  return {
    root, hitMeshes, body, head, leftLeg, rightLeg,
    flashMaterials: flashMats, baseColors, height: 0.58, width: 0.72,
  };
}

function buildBirdRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const featherMat = makeMat(0x667892, flashMats, baseColors);
  const chestMat = makeMat(0xa5b6cc, flashMats, baseColors);
  const wingTipMat = makeMat(0xc4d2e4, flashMats, baseColors);
  const beakMat = makeMat(0xf0b232, flashMats, baseColors);

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 6), featherMat);
  torso.rotation.x = Math.PI / 2;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), chestMat);
  chest.position.set(0, -0.02, 0.14);
  chest.scale.set(0.95, 0.85, 1.1);
  body.add(chest);

  const tailF = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.32, 4), featherMat);
  tailF.rotation.x = Math.PI / 2;
  tailF.scale.set(1, 1, 0.25);
  tailF.position.set(0, 0.02, -0.38);
  body.add(tailF);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), featherMat);
  head.position.set(0, 0.08, 0.32);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.05, 0.48);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4242 });
  const eL = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeMat);
  eL.position.set(-0.08, 0.11, 0.38);
  const eR = eL.clone();
  eR.position.x = 0.08;
  body.add(head, beak, eL, eR);

  const makeWing = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.13, 0.06, 0.02);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.48, 4), featherMat);
    inner.rotation.z = side * Math.PI / 2;
    inner.scale.set(0.32, 1, 1.15);
    inner.position.x = side * 0.24;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 4), wingTipMat);
    outer.rotation.z = -side * Math.PI / 2;
    outer.scale.set(0.28, 1, 1.1);
    outer.position.set(side * 0.62, 0.01, -0.05);
    p.add(inner, outer);
    return p;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  body.add(leftWing, rightWing);
  root.add(body);
  addHitVolume(root, enemyId, 1.4, 0.8, 1.0, 0, hitMeshes);

  return {
    root, hitMeshes, body, leftWing, rightWing,
    flashMaterials: flashMats, baseColors, height: 0.65, width: 1.15,
  };
}

function buildQuadcopterRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const hullMat = makeMat(0xb2bcc8, flashMats, baseColors);
  const stripeMat = makeMat(0xf07828, flashMats, baseColors);
  const frameMat = makeMat(0x525c68, flashMats, baseColors);
  const ledRed = new THREE.MeshBasicMaterial({ color: 0xff3333 });
  const ledGreen = new THREE.MeshBasicMaterial({ color: 0x3dff78 });

  const body = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.16, 8), hullMat);
  chassis.scale.set(0.95, 1, 1.25);
  body.add(chassis);

  const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), stripeMat);
  canopy.scale.set(0.95, 0.55, 1.15);
  canopy.position.set(0, 0.09, 0.02);
  body.add(canopy);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), frameMat);
  dome.position.set(0, -0.13, 0.18);
  const lens = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), ledRed);
  lens.position.set(0, -0.13, 0.27);
  body.add(dome, lens);

  const rotors: THREE.Object3D[] = [];
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < 4; i++) {
    const a = armAngles[i];
    const ax = Math.cos(a) * 0.48;
    const az = Math.sin(a) * 0.48;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.6, 5), frameMat);
    arm.position.set(ax * 0.6, 0.01, az * 0.6);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    body.add(arm);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.12, 6), hullMat);
    pod.position.set(ax, 0.05, az);
    body.add(pod);

    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 4, 8), stripeMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(ax, 0.11, az);
    body.add(guard);

    const led = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), i < 2 ? ledRed : ledGreen);
    led.position.set(ax, -0.04, az);
    body.add(led);

    const rotor = new THREE.Group();
    rotor.position.set(ax, 0.125, az);
    const blade1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.36, 4),
      new THREE.MeshBasicMaterial({ color: 0xe6f0fa })
    );
    blade1.rotation.z = Math.PI / 2;
    blade1.scale.set(0.35, 1, 1);
    const blade2 = blade1.clone();
    blade2.rotation.y = Math.PI / 2;
    rotor.add(blade1, blade2);
    body.add(rotor);
    rotors.push(rotor);
  }

  root.add(body);
  addHitVolume(root, enemyId, 1.4, 0.8, 1.4, 0, hitMeshes);

  return {
    root, hitMeshes, body, rotors,
    flashMaterials: flashMats, baseColors, height: 0.65, width: 1.2,
  };
}

function buildSnowmanRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const snowMat = makeMat(0xf4f9ff, flashMats, baseColors);
  const coalMat = makeMat(0x2d3238, flashMats, baseColors);
  const twigMat = makeMat(0x7d583a, flashMats, baseColors);
  const bucketMat = makeMat(0x7d8b9c, flashMats, baseColors);

  const seg1 = new THREE.Group();
  const baseBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), snowMat);
  baseBall.scale.set(1.06, 0.92, 1.06);
  baseBall.position.y = 0.5;
  seg1.add(baseBall);

  const seg2 = new THREE.Group();
  const midBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.43, 1), snowMat);
  midBall.scale.set(1.02, 0.96, 1.02);
  midBall.position.y = 1.24;
  seg2.add(midBall);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.075, 5, 8), makeMat(0xcc3232, flashMats, baseColors));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.56;
  seg2.add(scarf);

  const btn1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), coalMat);
  btn1.position.set(0, 1.32, 0.41);
  const btn2 = btn1.clone();
  btn2.position.y = 1.13;
  seg2.add(btn1, btn2);

  // Forked twig arms
  const makeTwigArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.4, 1.34, 0.04);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.72, 5), twigMat);
    branch.rotation.z = side * 1.18;
    branch.position.set(side * 0.28, 0.1, 0);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.28, 4), twigMat);
    fork.rotation.z = side * 0.55;
    fork.position.set(side * 0.48, 0.24, 0);
    g.add(branch, fork);
    return g;
  };
  const armL = makeTwigArm(-1);
  const armR = makeTwigArm(1);
  seg2.add(armL, armR);

  const seg3 = new THREE.Group();
  const headBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.31, 1), snowMat);
  headBall.position.y = 1.84;
  seg3.add(headBall);

  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.36, 5),
    makeMat(0xff7d22, flashMats, baseColors)
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 1.83, 0.38);
  seg3.add(carrot);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.36, 7), bucketMat);
  bucket.position.set(0, 2.2, 0);
  bucket.rotation.z = 0.08;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.045, 7), bucketMat);
  brim.position.set(0, 2.04, 0);
  brim.rotation.z = 0.08;
  seg3.add(bucket, brim);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2828 });
  const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), eyeMat);
  eyeL.position.set(-0.1, 1.92, 0.27);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  seg3.add(eyeL, eyeR);

  root.add(seg1, seg2, seg3);
  addHitVolume(root, enemyId, 1.25, 2.35, 1.25, 1.15, hitMeshes);

  return {
    root, hitMeshes,
    body: seg2, head: seg3, leftArm: armL, rightArm: armR,
    snowmanSegments: [seg1, seg2, seg3],
    snowmanExtras: [eyeL, eyeR],
    flashMaterials: flashMats, baseColors, height: 2.25, width: 1.05,
  };
}

function buildBearRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const furMat = makeMat(0x8e6242, flashMats, baseColors);
  const darkFurMat = makeMat(0x6e4a30, flashMats, baseColors);
  const snoutMat = makeMat(0xc49c76, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffbb33 });

  const body = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.25, 7), furMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(1.04, 1, 0.92);
  barrel.position.set(0, 0.96, 0);
  body.add(barrel);

  // Muscular shoulder hump & rounded hindquarters
  const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), furMat);
  hump.scale.set(1.02, 0.85, 0.95);
  hump.position.set(0, 1.22, 0.36);
  const rump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), darkFurMat);
  rump.position.set(0, 0.94, -0.56);
  body.add(hump, rump);

  const head = new THREE.Group();
  head.position.set(0, 1.18, 0.82);
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), furMat);
  skull.scale.set(1.08, 0.94, 1.0);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.34, 6), snoutMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.07, 0.34);
  const nose = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), makeMat(0x281e1a, flashMats, baseColors));
  nose.position.set(0, -0.02, 0.51);
  const earL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), darkFurMat);
  earL.position.set(-0.24, 0.26, -0.05);
  const earR = earL.clone();
  earR.position.x = 0.24;
  const eL = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), eyeMat);
  eL.position.set(-0.14, 0.08, 0.28);
  const eR = eL.clone();
  eR.position.x = 0.14;
  head.add(skull, snout, nose, earL, earR, eL, eR);
  body.add(head);

  const makeLeg = (x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.68, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.38, 6), furMat);
    upper.position.y = -0.19;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.32, 6), darkFurMat);
    lower.position.y = -0.5;
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 6), darkFurMat);
    paw.scale.set(1, 1, 1.35);
    paw.position.set(0, -0.64, 0.05);
    p.add(upper, lower, paw);
    return p;
  };
  const leftLeg = makeLeg(-0.34, 0.44);
  const rightLeg = makeLeg(0.34, 0.44);
  const rearLeftLeg = makeLeg(-0.34, -0.44);
  const rearRightLeg = makeLeg(0.34, -0.44);

  root.add(body, leftLeg, rightLeg, rearLeftLeg, rearRightLeg);
  addHitVolume(root, enemyId, 1.35, 1.75, 2.05, 0.88, hitMeshes);

  return {
    root, hitMeshes, body, head,
    leftLeg, rightLeg, rearLeftLeg, rearRightLeg,
    flashMaterials: flashMats, baseColors, height: 1.7, width: 1.3,
  };
}

function buildSpruceRig(
  enemyId: number,
  textures: PS1Textures,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const barkMat = makeMat(0x7c583c, flashMats, baseColors, textures.bark);
  const needleMat = makeMat(0x3b7a48, flashMats, baseColors, textures.pineNeedles);
  const snowMat = makeMat(0xeef6ff, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3428 });

  const body = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.28, 6), barkMat);
  trunk.position.y = 0.98;
  body.add(trunk);

  const eL = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), eyeMat);
  eL.position.set(-0.11, 1.14, 0.27);
  const eR = eL.clone();
  eR.position.x = 0.11;
  body.add(eL, eR);

  for (let i = 0; i < 4; i++) {
    const r = 1.12 - i * 0.22;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 0.96, 7), needleMat);
    cone.position.y = 1.52 + i * 0.48;
    cone.rotation.y = i * 0.45;
    body.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.68, 0.26, 7), snowMat);
    cap.position.y = 1.82 + i * 0.48;
    cap.rotation.y = i * 0.45;
    body.add(cap);
  }

  const makeBranchArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.48, 1.42, 0.05);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.92, 5), needleMat);
    b.rotation.z = side * Math.PI * 0.46;
    b.position.x = side * 0.4;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), barkMat);
    claw.rotation.z = -side * Math.PI * 0.5;
    claw.position.x = side * 0.88;
    p.add(b, claw);
    return p;
  };
  const leftArm = makeBranchArm(-1);
  const rightArm = makeBranchArm(1);
  body.add(leftArm, rightArm);

  const makeRootLeg = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.28, 0.58, 0);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.58, 5), barkMat);
    l.position.y = -0.29;
    p.add(l);
    return p;
  };
  const leftLeg = makeRootLeg(-1);
  const rightLeg = makeRootLeg(1);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 1.65, 3.0, 1.65, 1.5, hitMeshes);

  return {
    root, hitMeshes, body, leftArm, rightArm, leftLeg, rightLeg,
    flashMaterials: flashMats, baseColors, height: 2.9, width: 1.45,
  };
}

function buildBossTreeRig(
  enemyId: number,
  textures: PS1Textures,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const barkMat = makeMat(0x7c5438, flashMats, baseColors, textures.bark);
  const needleMat = makeMat(0x347542, flashMats, baseColors, textures.pineNeedles);
  const snowMat = makeMat(0xe8f3ff, flashMats, baseColors);
  const tinselMat = new THREE.MeshBasicMaterial({ color: 0xffe86b });
  const bossCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 0),
    new THREE.MeshBasicMaterial({ color: 0xff4222 })
  );
  bossCore.position.set(0, 1.95, 0.65);

  const body = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.88, 2.45, 7), barkMat);
  trunk.position.y = 1.62;
  body.add(trunk);
  body.add(bossCore);

  // Fierce glowing eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffee44 });
  const eL = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 4), eyeMat);
  eL.position.set(-0.34, 2.68, 0.68);
  eL.rotation.z = -1.2;
  const eR = eL.clone();
  eR.position.x = 0.34;
  eR.rotation.z = 1.2;
  body.add(eL, eR);

  // 4 giant festive tiers with snow frost & tinsel
  const tierColors = [0xff2e2e, 0x3db5ff, 0xffde3b, 0x52ff75, 0xff52da];
  const bossOrnaments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = 2.45 - i * 0.48;
    const h = 2.0 - i * 0.18;
    const y = 2.6 + i * 1.08;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), needleMat);
    cone.position.y = y;
    cone.rotation.y = i * 0.35;
    body.add(cone);

    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.64, h * 0.25, 7), snowMat);
    snowCap.position.y = y + h * 0.36;
    snowCap.rotation.y = i * 0.35;
    body.add(snowCap);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.74, 0.08, 4, 10), tinselMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y - h * 0.18;
    body.add(ring);

    const count = 6 - i;
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + i * 0.6;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshBasicMaterial({ color: tierColors[(i + k) % tierColors.length] })
      );
      orb.position.set(Math.cos(ang) * r * 0.88, y - h * 0.24, Math.sin(ang) * r * 0.88);
      body.add(orb);
      bossOrnaments.push(orb);
    }
  }

  // Blazing golden star crown
  const bossStar = new THREE.Group();
  bossStar.position.set(0, 6.22, 0);
  const star1 = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.7, 0),
    new THREE.MeshBasicMaterial({ color: 0xffea55 })
  );
  const star2 = star1.clone();
  star2.rotation.z = Math.PI / 4;
  star2.scale.setScalar(0.84);
  bossStar.add(star1, star2);
  body.add(bossStar);

  // Boss warm self-illumination (decay = 0 so it radiates across the yard!)
  const bossGlow = new THREE.PointLight(0xffb855, 2.8, 22, 0);
  bossGlow.position.set(0, 3.4, 2.5);
  body.add(bossGlow);

  // Sculpted sweeping branch arms
  const makeBossArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 1.15, 2.75, 0.22);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.9, 6), needleMat);
    seg.rotation.z = side * Math.PI * 0.5;
    seg.position.x = side * 0.85;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 5), barkMat);
    claw.rotation.z = -side * Math.PI * 0.5;
    claw.position.x = side * 1.95;
    p.add(seg, claw);
    return p;
  };
  const leftArm = makeBossArm(-1);
  const rightArm = makeBossArm(1);
  body.add(leftArm, rightArm);

  // Tapered stomping root legs
  const makeRootLeg = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.65, 1.0, 0);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 1.05, 6), barkMat);
    l.position.y = -0.5;
    p.add(l);
    return p;
  };
  const leftLeg = makeRootLeg(-1);
  const rightLeg = makeRootLeg(1);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 4.4, 7.2, 4.0, 3.6, hitMeshes);

  return {
    root, hitMeshes, body, leftArm, rightArm, leftLeg, rightLeg,
    bossOrnaments, bossCore, bossStar,
    flashMaterials: flashMats, baseColors, height: 6.4, width: 3.4,
  };
}

export function animateEnemy(e: EnemyEntity, dt: number, isNight = false): void {
  const { rig } = e;
  e.animTime += dt;
  const t = e.animTime;

  // Subtle IR reflection baseline at night so enemies NEVER vanish into shadow
  const irR = isNight ? 0.11 : 0;
  const irG = isNight ? 0.16 : 0;
  const irB = isNight ? 0.14 : 0;

  if (e.hitFlash > 0) {
    e.hitFlash = Math.max(0, e.hitFlash - dt * 9);
    const mix = e.hitFlash;
    for (let i = 0; i < rig.flashMaterials.length; i++) {
      rig.flashMaterials[i].emissive.setRGB(
        Math.min(1, irR + mix * 0.85),
        Math.min(1, irG + mix * 0.28),
        Math.min(1, irB + mix * 0.22)
      );
    }
  } else {
    for (let i = 0; i < rig.flashMaterials.length; i++) {
      rig.flashMaterials[i].emissive.setRGB(irR, irG, irB);
    }
  }

  // Death animation
  if (e.dead) {
    e.deathTimer += dt;
    if (e.flying) {
      e.pos.y = Math.max(0.15, e.pos.y - dt * 6.5);
      rig.root.rotation.x += dt * 7;
      rig.root.rotation.z += dt * 5;
    } else if (e.kind === 'boss_tree') {
      rig.root.rotation.x = -Math.min(Math.PI * 0.5, e.deathTimer * 1.15);
      e.pos.y = -e.deathTimer * 0.4;
    } else {
      rig.root.rotation.x = -Math.min(Math.PI * 0.5, e.deathTimer * 5.2);
      rig.root.scale.multiplyScalar(Math.max(0.86, 1 - dt * 0.9));
    }
    rig.root.position.copy(e.pos);
    return;
  }

  const moveFactor = e.stunTimer > 0 ? 0.15 : 1.0;

  switch (e.kind) {
    case 'zombie': {
      const freq = e.variant === 'fast' ? 14.5 : e.variant === 'large' ? 5.2 : 7.8;
      const swing = Math.sin(t * freq) * moveFactor;
      if (rig.leftLeg) rig.leftLeg.rotation.x = swing * 0.65;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -swing * 0.65;
      if (rig.leftArm) rig.leftArm.rotation.x = -0.25 + swing * 0.28;
      if (rig.rightArm) rig.rightArm.rotation.x = -0.25 - swing * 0.28;
      if (rig.body) {
        rig.body.rotation.z = Math.sin(t * freq * 0.5) * 0.09;
        rig.body.rotation.x = e.variant === 'fast' ? 0.34 : 0.12;
        rig.body.position.y = Math.abs(Math.cos(t * freq)) * 0.07;
      }
      break;
    }
    case 'fox': {
      const freq = 14.0;
      const g = Math.sin(t * freq) * moveFactor;
      if (rig.leftLeg) rig.leftLeg.rotation.x = g * 0.78;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -g * 0.78;
      if (rig.rearLeftLeg) rig.rearLeftLeg.rotation.x = -g * 0.78;
      if (rig.rearRightLeg) rig.rearRightLeg.rotation.x = g * 0.78;
      if (rig.tail) rig.tail.rotation.y = Math.sin(t * 10) * 0.35;
      if (rig.body) rig.body.position.y = Math.abs(g) * 0.09;
      break;
    }
    case 'hedgehog': {
      const sc = Math.sin(t * 20) * moveFactor;
      if (rig.body) {
        rig.body.rotation.z = sc * 0.12;
        rig.body.position.y = Math.abs(sc) * 0.04;
      }
      if (rig.leftLeg) rig.leftLeg.position.z = 0.12 + sc * 0.06;
      if (rig.rightLeg) rig.rightLeg.position.z = -0.12 - sc * 0.06;
      break;
    }
    case 'bird': {
      const flap = Math.sin(t * 14.5) * 0.75;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;
      if (rig.body) rig.body.position.y = Math.sin(t * 7.2) * 0.12;
      break;
    }
    case 'quadcopter': {
      if (rig.rotors) {
        for (let i = 0; i < rig.rotors.length; i++) {
          rig.rotors[i].rotation.y += dt * (i % 2 === 0 ? 34 : -34);
        }
      }
      if (rig.body) {
        rig.body.rotation.x = 0.14;
        rig.body.rotation.z = Math.sin(t * 2.8 + e.swaySeed) * 0.12;
        rig.body.position.y = Math.sin(t * 4.5 + e.swaySeed) * 0.08;
      }
      break;
    }
    case 'snowman': {
      const segs = rig.snowmanSegments ?? [];
      for (let i = 0; i < segs.length; i++) {
        segs[i].visible = i < e.snowmanSegments;
      }
      if (rig.snowmanExtras) {
        for (const ex of rig.snowmanExtras) ex.visible = e.snowmanActive;
      }
      if (e.snowmanActive) {
        const waddle = Math.sin(t * 6.5) * moveFactor;
        rig.root.rotation.z = waddle * 0.14;
        if (rig.leftArm) rig.leftArm.rotation.z = waddle * 0.28;
        if (rig.rightArm) rig.rightArm.rotation.z = -waddle * 0.28;
      } else {
        rig.root.rotation.z = 0;
      }
      break;
    }
    case 'bear': {
      const freq = 5.5;
      const g = Math.sin(t * freq) * moveFactor;
      if (rig.leftLeg) rig.leftLeg.rotation.x = g * 0.52;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -g * 0.52;
      if (rig.rearLeftLeg) rig.rearLeftLeg.rotation.x = -g * 0.52;
      if (rig.rearRightLeg) rig.rearRightLeg.rotation.x = g * 0.52;
      if (rig.head) rig.head.rotation.z = Math.sin(t * 2.8) * 0.12;
      if (rig.body) rig.body.position.y = Math.abs(g) * 0.06;
      break;
    }
    case 'spruce': {
      const freq = 4.6;
      const s = Math.sin(t * freq) * moveFactor;
      if (rig.leftLeg) rig.leftLeg.rotation.x = s * 0.45;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -s * 0.45;
      if (rig.leftArm) rig.leftArm.rotation.z = 0.25 + s * 0.45;
      if (rig.rightArm) rig.rightArm.rotation.z = -0.25 - s * 0.45;
      if (rig.body) rig.body.rotation.z = s * 0.08;
      break;
    }
    case 'boss_tree': {
      const s = Math.sin(t * 3.1) * moveFactor;
      if (rig.leftLeg) rig.leftLeg.rotation.x = s * 0.4;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -s * 0.4;
      if (rig.leftArm) rig.leftArm.rotation.y = Math.sin(t * 2.2) * 0.45;
      if (rig.rightArm) rig.rightArm.rotation.y = -Math.sin(t * 2.2) * 0.45;
      if (rig.bossStar) rig.bossStar.rotation.y += dt * 2.2;
      if (rig.body) rig.body.rotation.z = s * 0.05;

      const hpRatio = Math.max(0, e.hp / e.maxHp);
      if (rig.bossOrnaments) {
        const total = rig.bossOrnaments.length;
        const keep = Math.ceil(hpRatio * total);
        for (let i = 0; i < total; i++) {
          rig.bossOrnaments[i].visible = i < keep;
        }
      }
      if (rig.bossCore) {
        const mat = rig.bossCore.material as THREE.MeshBasicMaterial;
        const pulse = 0.55 + 0.45 * Math.sin(t * (4 + (1 - hpRatio) * 14));
        mat.color.setRGB(1.0, 0.15 + (1 - hpRatio) * 0.55 * pulse, 0.08);
      }
      break;
    }
  }

  rig.root.position.copy(e.pos);
  if (e.kind === 'snowman' && e.snowmanActive) {
    rig.root.position.y = e.pos.y + Math.abs(Math.sin(t * 6.5)) * 0.12;
  }
}
