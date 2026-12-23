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
  const mat = new THREE.MeshLambertMaterial({ color, map });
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
  const mat = new THREE.MeshBasicMaterial({
    visible: false,
  });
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

  root.scale.setScalar(kind === 'boss_tree' ? 0.78 : scale);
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
  const skinColor = variant === 'fast' ? 0x7ea37b : variant === 'large' ? 0x5c7559 : 0x6f916c;
  const coatColor = variant === 'fast' ? 0x3b4859 : variant === 'large' ? 0x452b2b : 0x464e45;
  const skinMat = makeMat(skinColor, flashMats, baseColors);
  const coatMat = makeMat(coatColor, flashMats, baseColors, textures.zombieCloth);
  const pantMat = makeMat(0x2d3036, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({
    color: variant === 'fast' ? 0xffdd33 : variant === 'large' ? 0xff2222 : 0xc6ff42,
  });

  const body = new THREE.Group();
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(variant === 'large' ? 0.68 : 0.48, 0.66, 0.3),
    coatMat
  );
  torso.position.y = 1.12;
  body.add(torso);

  // Torn winter collar / scarf accent
  const scarf = new THREE.Mesh(
    new THREE.BoxGeometry(variant === 'large' ? 0.72 : 0.52, 0.14, 0.34),
    makeMat(0x7a2a2a, flashMats, baseColors)
  );
  scarf.position.y = 1.4;
  body.add(scarf);

  const head = new THREE.Group();
  head.position.set(0, 1.56, 0.03);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.34), skinMat);
  head.add(skull);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.28), makeMat(0x4f694d, flashMats, baseColors));
  jaw.position.set(0, -0.14, 0.06);
  head.add(jaw);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), eyeMat);
  eyeL.position.set(-0.08, 0.05, 0.16);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  head.add(eyeL, eyeR);
  // Beanie hat on normal/large zombies
  if (variant !== 'fast') {
    const hat = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.15, 0.37),
      makeMat(0x283548, flashMats, baseColors)
    );
    hat.position.set(0, 0.18, -0.01);
    head.add(hat);
  }
  body.add(head);

  // Articulated arms
  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (variant === 'large' ? 0.44 : 0.32), 1.38, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.16), coatMat);
    upper.position.set(0, -0.16, 0.06);
    upper.rotation.x = -0.9;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.13), skinMat);
    fore.position.set(0, -0.26, 0.34);
    fore.rotation.x = -1.25;
    pivot.add(upper, fore);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Articulated legs
  const makeLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), pantMat);
    leg.position.y = -0.34;
    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.14, 0.28),
      makeMat(0x1f1916, flashMats, baseColors)
    );
    boot.position.set(0, -0.71, 0.06);
    pivot.add(leg, boot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 0.9, 1.9, 0.8, 0.95, hitMeshes);

  return { root, hitMeshes, body, head, leftArm, rightArm, leftLeg, rightLeg, flashMaterials: flashMats, baseColors, height: 1.9, width: 0.9 };
}

function buildFoxRig(
  enemyId: number,
  variant: EnemyVariant,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const furColor = variant === 'fast' ? 0xe05824 : 0xcc4e1c;
  const furMat = makeMat(furColor, flashMats, baseColors);
  const creamMat = makeMat(0xf0e4d2, flashMats, baseColors);
  const darkMat = makeMat(0x261d19, flashMats, baseColors);

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.82), furMat);
  torso.position.y = 0.48;
  body.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.24), creamMat);
  chest.position.set(0, 0.44, 0.34);
  body.add(chest);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.48);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.32), furMat);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.04, 0.24);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), darkMat);
  nose.position.set(0, -0.03, 0.37);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 4), darkMat);
  earL.position.set(-0.09, 0.18, -0.02);
  const earR = earL.clone();
  earR.position.x = 0.09;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe033 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.04), eyeMat);
  eyeL.position.set(-0.09, 0.04, 0.15);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  head.add(cranium, snout, nose, earL, earR, eyeL, eyeR);
  body.add(head);

  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.4);
  const tCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.52), furMat);
  tCore.position.z = -0.24;
  const tTip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.18), creamMat);
  tTip.position.z = -0.52;
  tail.add(tCore, tTip);
  body.add(tail);

  const makePawLeg = (x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.38, z);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), darkMat);
    l.position.y = -0.17;
    p.add(l);
    return p;
  };
  const leftLeg = makePawLeg(-0.14, 0.28);
  const rightLeg = makePawLeg(0.14, 0.28);
  const rearLeftLeg = makePawLeg(-0.14, -0.28);
  const rearRightLeg = makePawLeg(0.14, -0.28);

  root.add(body, leftLeg, rightLeg, rearLeftLeg, rearRightLeg);
  addHitVolume(root, enemyId, 0.9, 0.95, 1.35, 0.48, hitMeshes);

  return {
    root, hitMeshes, body, head, tail,
    leftLeg, rightLeg, rearLeftLeg, rearRightLeg,
    flashMaterials: flashMats, baseColors, height: 0.8, width: 0.85,
  };
}

function buildHedgehogRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const bellyMat = makeMat(0xb89c82, flashMats, baseColors);
  const spineMat = makeMat(0x4a392d, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

  const body = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.56), bellyMat);
  core.position.y = 0.2;
  body.add(core);

  // Dense spiky quills
  for (let z = -0.2; z <= 0.15; z += 0.12) {
    for (let x = -0.16; x <= 0.16; x += 0.11) {
      const q = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), spineMat);
      q.position.set(x, 0.38, z);
      q.rotation.x = -0.55;
      q.rotation.z = -x * 1.4;
      body.add(q);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 0.18, 0.32);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 5), bellyMat);
  snout.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.05, 0.05),
    makeMat(0x1f1916, flashMats, baseColors)
  );
  nose.position.z = 0.13;
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), eyeMat);
  eL.position.set(-0.07, 0.06, 0.04);
  const eR = eL.clone();
  eR.position.x = 0.07;
  head.add(snout, nose, eL, eR);
  body.add(head);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.12), spineMat);
  leftLeg.position.set(-0.16, 0.06, 0.12);
  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.16, 0.06, -0.12);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 0.8, 0.72, 0.9, 0.32, hitMeshes);

  return { root, hitMeshes, body, head, leftLeg, rightLeg, flashMaterials: flashMats, baseColors, height: 0.55, width: 0.7 };
}

function buildBirdRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const featherMat = makeMat(0x282d38, flashMats, baseColors);
  const wingTipMat = makeMat(0x3f4759, flashMats, baseColors);
  const beakMat = makeMat(0xd99b26, flashMats, baseColors);

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.54), featherMat);
  body.add(torso);
  const tailF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.26), featherMat);
  tailF.position.set(0, 0.04, -0.36);
  body.add(tailF);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), featherMat);
  head.position.set(0, 0.08, 0.32);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.05, 0.48);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), eyeMat);
  eL.position.set(-0.1, 0.11, 0.36);
  const eR = eL.clone();
  eR.position.x = 0.1;
  body.add(head, beak, eL, eR);

  const makeWing = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.14, 0.06, 0.02);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.26), featherMat);
    inner.position.x = side * 0.25;
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.18), wingTipMat);
    outer.position.set(side * 0.62, 0, -0.04);
    p.add(inner, outer);
    return p;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  body.add(leftWing, rightWing);
  root.add(body);
  addHitVolume(root, enemyId, 1.35, 0.78, 1.0, 0, hitMeshes);

  return { root, hitMeshes, body, leftWing, rightWing, flashMaterials: flashMats, baseColors, height: 0.65, width: 1.1 };
}

function buildQuadcopterRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const hullMat = makeMat(0x2f353d, flashMats, baseColors);
  const trimMat = makeMat(0x9ea7b0, flashMats, baseColors);
  const ledRed = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const ledGreen = new THREE.MeshBasicMaterial({ color: 0x33ff66 });

  const body = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.48), hullMat);
  body.add(chassis);
  const gimbal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), trimMat);
  gimbal.position.set(0, -0.14, 0.18);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), ledRed);
  lens.position.set(0, -0.14, 0.27);
  body.add(gimbal, lens);

  const rotors: THREE.Object3D[] = [];
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < 4; i++) {
    const a = armAngles[i];
    const ax = Math.cos(a) * 0.44;
    const az = Math.sin(a) * 0.44;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.07), trimMat);
    arm.position.set(ax * 0.65, 0.02, az * 0.65);
    arm.rotation.y = -a;
    body.add(arm);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 6), hullMat);
    pod.position.set(ax, 0.06, az);
    body.add(pod);

    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), i < 2 ? ledRed : ledGreen);
    led.position.set(ax, -0.02, az);
    body.add(led);

    const rotor = new THREE.Group();
    rotor.position.set(ax, 0.13, az);
    const blade1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.02, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xc2ccd6 })
    );
    const blade2 = blade1.clone();
    blade2.rotation.y = Math.PI / 2;
    rotor.add(blade1, blade2);
    body.add(rotor);
    rotors.push(rotor);
  }

  root.add(body);
  addHitVolume(root, enemyId, 1.35, 0.8, 1.35, 0, hitMeshes);

  return { root, hitMeshes, body, rotors, flashMaterials: flashMats, baseColors, height: 0.65, width: 1.15 };
}

function buildSnowmanRig(
  enemyId: number,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const snowMat = makeMat(0xecf4fc, flashMats, baseColors);
  const coalMat = makeMat(0x1f2226, flashMats, baseColors);
  const twigMat = makeMat(0x4a3321, flashMats, baseColors);
  const bucketMat = makeMat(0x4a5562, flashMats, baseColors);

  const seg1 = new THREE.Group();
  const baseBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), snowMat);
  baseBall.position.y = 0.52;
  seg1.add(baseBall);

  const seg2 = new THREE.Group();
  const midBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), snowMat);
  midBall.position.y = 1.24;
  seg2.add(midBall);
  const btn1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), coalMat);
  btn1.position.set(0, 1.3, 0.39);
  const btn2 = btn1.clone();
  btn2.position.y = 1.14;
  seg2.add(btn1, btn2);
  // Twig arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), twigMat);
  armL.position.set(-0.62, 1.32, 0.04);
  armL.rotation.z = 0.35;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), twigMat);
  armR.position.set(0.62, 1.32, 0.04);
  armR.rotation.z = -0.35;
  seg2.add(armL, armR);

  const seg3 = new THREE.Group();
  const headBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), snowMat);
  headBall.position.y = 1.82;
  seg3.add(headBall);
  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.34, 5),
    makeMat(0xf07218, flashMats, baseColors)
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 1.82, 0.36);
  seg3.add(carrot);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 7), bucketMat);
  bucket.position.set(0, 2.2, 0);
  bucket.rotation.z = 0.08;
  seg3.add(bucket);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), eyeMat);
  eyeL.position.set(-0.1, 1.9, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  seg3.add(eyeL, eyeR);

  const extrasGroup = [eyeL, eyeR];
  root.add(seg1, seg2, seg3);
  addHitVolume(root, enemyId, 1.25, 2.35, 1.25, 1.15, hitMeshes);

  return {
    root, hitMeshes,
    body: seg2, head: seg3, leftArm: armL, rightArm: armR,
    snowmanSegments: [seg1, seg2, seg3],
    snowmanExtras: extrasGroup,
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
  const furMat = makeMat(0x472f1e, flashMats, baseColors);
  const snoutMat = makeMat(0x6e4f38, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 1.45), furMat);
  torso.position.y = 0.92;
  body.add(torso);
  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.65), furMat);
  hump.position.set(0, 1.32, 0.34);
  body.add(hump);

  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.88);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.5, 0.52), furMat);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.34), snoutMat);
  snout.position.set(0, -0.08, 0.32);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.08), makeMat(0x1a1412, flashMats, baseColors));
  nose.position.set(0, -0.02, 0.48);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.1), furMat);
  earL.position.set(-0.22, 0.28, -0.05);
  const earR = earL.clone();
  earR.position.x = 0.22;
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
  eL.position.set(-0.14, 0.08, 0.26);
  const eR = eL.clone();
  eR.position.x = 0.14;
  head.add(skull, snout, nose, earL, earR, eL, eR);
  body.add(head);

  const makeLeg = (x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.62, z);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.28), furMat);
    l.position.y = -0.31;
    p.add(l);
    return p;
  };
  const leftLeg = makeLeg(-0.34, 0.48);
  const rightLeg = makeLeg(0.34, 0.48);
  const rearLeftLeg = makeLeg(-0.34, -0.48);
  const rearRightLeg = makeLeg(0.34, -0.48);

  root.add(body, leftLeg, rightLeg, rearLeftLeg, rearRightLeg);
  addHitVolume(root, enemyId, 1.35, 1.7, 2.0, 0.85, hitMeshes);

  return {
    root, hitMeshes, body, head,
    leftLeg, rightLeg, rearLeftLeg, rearRightLeg,
    flashMaterials: flashMats, baseColors, height: 1.65, width: 1.3,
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
  const barkMat = makeMat(0x473020, flashMats, baseColors, textures.bark);
  const needleMat = makeMat(0x214a2b, flashMats, baseColors, textures.pineNeedles);
  const snowMat = makeMat(0xe4eff9, flashMats, baseColors);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2626 });

  const body = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.2, 6), barkMat);
  trunk.position.y = 0.95;
  body.add(trunk);

  // Glowing hostile eyes carved into bark
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.08), eyeMat);
  eL.position.set(-0.11, 1.12, 0.24);
  const eR = eL.clone();
  eR.position.x = 0.11;
  body.add(eL, eR);

  for (let i = 0; i < 3; i++) {
    const r = 1.05 - i * 0.24;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.05, 6), needleMat);
    cone.position.y = 1.55 + i * 0.56;
    body.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.65, 0.28, 6), snowMat);
    cap.position.y = 1.88 + i * 0.56;
    body.add(cap);
  }

  const makeBranchArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.45, 1.4, 0.05);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.18), needleMat);
    b.position.x = side * 0.38;
    p.add(b);
    return p;
  };
  const leftArm = makeBranchArm(-1);
  const rightArm = makeBranchArm(1);
  body.add(leftArm, rightArm);

  const makeRootLeg = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.28, 0.55, 0);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.28), barkMat);
    l.position.y = -0.27;
    p.add(l);
    return p;
  };
  const leftLeg = makeRootLeg(-1);
  const rightLeg = makeRootLeg(1);

  root.add(body, leftLeg, rightLeg);
  addHitVolume(root, enemyId, 1.65, 2.95, 1.65, 1.45, hitMeshes);

  return { root, hitMeshes, body, leftArm, rightArm, leftLeg, rightLeg, flashMaterials: flashMats, baseColors, height: 2.85, width: 1.45 };
}

function buildBossTreeRig(
  enemyId: number,
  textures: PS1Textures,
  root: THREE.Group,
  flashMats: THREE.MeshLambertMaterial[],
  baseColors: number[],
  hitMeshes: THREE.Object3D[]
): EnemyRig {
  const barkMat = makeMat(0x4a2f1e, flashMats, baseColors, textures.bark);
  const needleMat = makeMat(0x1b4727, flashMats, baseColors, textures.pineNeedles);
  const tinselMat = new THREE.MeshBasicMaterial({ color: 0xffe46b });
  const bossCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.52),
    new THREE.MeshBasicMaterial({ color: 0xff3b22 })
  );
  bossCore.position.set(0, 1.95, 0.56);

  const body = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 2.4, 7), barkMat);
  trunk.position.y = 1.6;
  body.add(trunk);
  body.add(bossCore);

  // Fierce eyes & jagged mouth
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffee33 });
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.16), eyeMat);
  eL.position.set(-0.32, 2.65, 0.62);
  eL.rotation.z = -0.25;
  const eR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.16), eyeMat);
  eR.position.set(0.32, 2.65, 0.62);
  eR.rotation.z = 0.25;
  body.add(eL, eR);

  // 4 giant festive tiers
  const tierColors = [0xff2222, 0x33a6ff, 0xffd83b, 0x4dff6e, 0xff44d4];
  const bossOrnaments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = 2.45 - i * 0.48;
    const h = 2.0 - i * 0.18;
    const y = 2.6 + i * 1.1;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), needleMat);
    cone.position.y = y;
    body.add(cone);

    // Tinsel ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, 0.08, 4, 10), tinselMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y - h * 0.18;
    body.add(ring);

    // Glowing ornaments that shatter as boss loses HP
    const count = 6 - i;
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + i * 0.6;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: tierColors[(i + k) % tierColors.length] })
      );
      orb.position.set(Math.cos(ang) * r * 0.86, y - h * 0.24, Math.sin(ang) * r * 0.86);
      body.add(orb);
      bossOrnaments.push(orb);
    }
  }

  // Blazing golden star crown (sized to sit cleanly below the icicles)
  const bossStar = new THREE.Group();
  bossStar.position.set(0, 6.25, 0);
  const star1 = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe44d })
  );
  const star2 = star1.clone();
  star2.rotation.z = Math.PI / 4;
  star2.scale.setScalar(0.84);
  bossStar.add(star1, star2);
  body.add(bossStar);

  // Boss self-illumination so it towers dramatically through the winter night
  const bossGlow = new THREE.PointLight(0xffaa38, 6.5, 18, 1.3);
  bossGlow.position.set(0, 3.2, 2.2);
  body.add(bossGlow);

  // Massive branch arms
  const makeBossArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 1.15, 2.75, 0.2);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.42), needleMat);
    seg.position.x = side * 0.85;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 5), barkMat);
    claw.rotation.z = -side * Math.PI * 0.5;
    claw.position.x = side * 1.95;
    p.add(seg, claw);
    return p;
  };
  const leftArm = makeBossArm(-1);
  const rightArm = makeBossArm(1);
  body.add(leftArm, rightArm);

  // Giant stomping root legs
  const makeRootLeg = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.65, 1.0, 0);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.0, 0.72), barkMat);
    l.position.y = -0.5;
    p.add(l);
    return p;
  };
  const leftLeg = makeRootLeg(-1);
  const rightLeg = makeRootLeg(1);

  root.add(body, leftLeg, rightLeg);
  // Generous hit volume covering whole tree silhouette
  addHitVolume(root, enemyId, 4.4, 7.2, 4.0, 3.6, hitMeshes);

  return {
    root, hitMeshes, body, leftArm, rightArm, leftLeg, rightLeg,
    bossOrnaments, bossCore, bossStar,
    flashMaterials: flashMats, baseColors, height: 6.8, width: 3.6,
  };
}

export function animateEnemy(e: EnemyEntity, dt: number): void {
  const { rig } = e;
  e.animTime += dt;
  const t = e.animTime;

  // Hit flash decay
  if (e.hitFlash > 0) {
    e.hitFlash = Math.max(0, e.hitFlash - dt * 9);
    const mix = e.hitFlash;
    for (let i = 0; i < rig.flashMaterials.length; i++) {
      rig.flashMaterials[i].emissive.setRGB(mix * 0.85, mix * 0.28, mix * 0.22);
    }
  } else {
    for (let i = 0; i < rig.flashMaterials.length; i++) {
      rig.flashMaterials[i].emissive.setRGB(0, 0, 0);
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
        rig.root.position.y = e.pos.y + Math.abs(waddle) * 0.12;
        if (rig.leftArm) rig.leftArm.rotation.z = 0.35 + waddle * 0.3;
        if (rig.rightArm) rig.rightArm.rotation.z = -0.35 - waddle * 0.3;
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

      // Visual damage progression: shatter ornaments & pulse core brighter as HP falls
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
