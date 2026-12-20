import { HatId, SoldierAvatar, TeamId, WEAPONS, WeaponId } from '@shared/types';

export interface DrawSoldierParams {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facing: number; // 1 = right, -1 = left
  grounded: boolean;
  jetpacking: boolean;
  crouching: boolean;
  recoil: number;
  muzzleFlash: number;
  weapon: WeaponId;
  dualWield?: boolean;
  shield?: number;
  team?: TeamId;
  emoteText?: string;
  avatar: SoldierAvatar;
  name: string;
  hp: number;
  maxHp: number;
  reloadingFrac: number; // 0 if not reloading, 0..1 while reloading
  isLocal: boolean;
  isLeader: boolean;
  invuln: boolean;
  elapsed: number;
}

const INK = '#121519';

// Detailed hand-inked military firearm renderer (Mini Militia / Doodle Army 2 style)
export function drawWeaponSilhouette(ctx: CanvasRenderingContext2D, weapon: WeaponId, scale = 1): void {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  if (weapon === 'pistol') {
    // Grip
    ctx.fillStyle = '#23282e';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(7, 0); ctx.lineTo(5, 10); ctx.lineTo(-1, 9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Trigger guard
    ctx.strokeStyle = '#1b2025';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(6, 0, 5, 4);
    // Slide (two-tone brushed steel)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillStyle = '#4f5a64';
    ctx.beginPath();
    ctx.roundRect(-1, -6, 20, 6.5, 1.5);
    ctx.fill(); ctx.stroke();
    // Top slide highlight + ejection port
    ctx.fillStyle = '#8b99a6';
    ctx.fillRect(1, -5, 16, 1.6);
    ctx.fillStyle = '#15181c';
    ctx.fillRect(7, -5.2, 4, 2.2);
  } else if (weapon === 'uzi') {
    // Extended magazine
    ctx.fillStyle = '#1d2228';
    ctx.fillRect(5, 1, 5, 13);
    ctx.strokeRect(5, 1, 5, 13);
    // Rear grip
    ctx.fillStyle = '#2c333b';
    ctx.fillRect(3, 0, 8, 7);
    ctx.strokeRect(3, 0, 8, 7);
    // Stamped receiver body
    ctx.fillStyle = '#384049';
    ctx.beginPath();
    ctx.roundRect(-4, -7, 23, 8, 1.5);
    ctx.fill(); ctx.stroke();
    // Metallic top rail highlight
    ctx.fillStyle = '#6c7782';
    ctx.fillRect(-2, -6, 18, 2);
    // Threaded barrel + suppressor tip
    ctx.fillStyle = '#23282e';
    ctx.fillRect(19, -5.2, 8, 4.2);
    ctx.strokeRect(19, -5.2, 8, 4.2);
    // Iron sights
    ctx.fillStyle = INK;
    ctx.fillRect(-2, -9.5, 2.5, 2.5);
    ctx.fillRect(15, -9.5, 2.5, 2.5);
  } else if (weapon === 'rifle') {
    // M4A1 Carbine with stock, Stanag curved mag, rail optic, ventilated handguard & flash hider
    ctx.fillStyle = '#242a30';
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-2, -4); ctx.lineTo(-2, 3); ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Pistol grip
    ctx.fillStyle = '#1c2126';
    ctx.beginPath();
    ctx.moveTo(2, 1); ctx.lineTo(7, 1); ctx.lineTo(4, 10); ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Curved Stanag magazine
    ctx.fillStyle = '#2e353d';
    ctx.beginPath();
    ctx.moveTo(12, 1); ctx.lineTo(17, 1); ctx.lineTo(19, 12); ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Upper/lower receiver
    ctx.fillStyle = '#3c454e';
    ctx.fillRect(-2, -6.5, 19, 8);
    ctx.strokeRect(-2, -6.5, 19, 8);
    // Ventilated handguard
    ctx.fillStyle = '#2a3037';
    ctx.fillRect(17, -6, 11, 6.5);
    ctx.strokeRect(17, -6, 11, 6.5);
    ctx.fillStyle = '#6b7783';
    for (let vx = 19; vx <= 25; vx += 3) ctx.fillRect(vx, -4, 1.5, 2.5);
    // Barrel + flash hider + front sight post
    ctx.fillStyle = '#1f242a';
    ctx.fillRect(28, -4.5, 9, 3.2);
    ctx.strokeRect(28, -4.5, 9, 3.2);
    ctx.fillRect(28, -8, 2.4, 3.5);
    // Red-dot holo sight on top rail
    ctx.fillStyle = '#1e2329';
    ctx.fillRect(3, -10.5, 9, 4);
    ctx.strokeRect(3, -10.5, 9, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(10, -9.5, 1.6, 2);
  } else if (weapon === 'shotgun') {
    // Tactical Pump Shotgun with weathered wood stock, dual barrel/mag tube & ribbed forend
    ctx.fillStyle = '#5e3a20';
    ctx.beginPath();
    ctx.moveTo(-12, -3); ctx.lineTo(3, -4); ctx.lineTo(3, 3); ctx.lineTo(-12, 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Receiver
    ctx.fillStyle = '#353d46';
    ctx.fillRect(2, -6.5, 12, 7.5);
    ctx.strokeRect(2, -6.5, 12, 7.5);
    ctx.fillStyle = '#8b99a6';
    ctx.fillRect(5, -4.5, 5, 2.2); // shell ejection port
    // Long barrel + under-barrel mag tube
    ctx.fillStyle = '#2a3138';
    ctx.fillRect(14, -6.2, 20, 3.8);
    ctx.strokeRect(14, -6.2, 20, 3.8);
    ctx.fillStyle = '#47515c';
    ctx.fillRect(14, -2.2, 16, 2.8);
    ctx.strokeRect(14, -2.2, 16, 2.8);
    // Ribbed pump forend
    ctx.fillStyle = '#6c4425';
    ctx.fillRect(16, -2.5, 11, 5.5);
    ctx.strokeRect(16, -2.5, 11, 5.5);
    ctx.fillStyle = '#2f1c0e';
    for (let rx = 18; rx <= 25; rx += 2.5) ctx.fillRect(rx, -1.5, 1, 3.5);
  } else if (weapon === 'sniper') {
    // AWP / Barrett Tactical Sniper with olive chassis, fluted barrel, muzzle brake & high-power scope
    ctx.fillStyle = '#465434';
    ctx.beginPath();
    ctx.moveTo(-14, -4.5); ctx.lineTo(20, -5); ctx.lineTo(20, 2.5); ctx.lineTo(5, 3); ctx.lineTo(-2, 6); ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Cheek rest & thumbhole cutout
    ctx.fillStyle = '#1b2025';
    ctx.fillRect(-10, 0.5, 6, 3);
    // Box mag
    ctx.fillStyle = '#262c32';
    ctx.fillRect(9, 2.5, 6, 7);
    ctx.strokeRect(9, 2.5, 6, 7);
    // Long free-float barrel + heavy muzzle brake
    ctx.fillStyle = '#23282e';
    ctx.fillRect(20, -4.2, 24, 3.6);
    ctx.strokeRect(20, -4.2, 24, 3.6);
    ctx.fillStyle = '#4b5560';
    ctx.fillRect(42, -5.5, 5, 6.2);
    ctx.strokeRect(42, -5.5, 5, 6.2);
    // Dual scope rings & high-power optic
    ctx.fillStyle = '#191d22';
    ctx.fillRect(5, -7.5, 2, 3);
    ctx.fillRect(13, -7.5, 2, 3);
    ctx.fillStyle = '#2d343c';
    ctx.beginPath();
    ctx.roundRect(1, -12.5, 19, 5.5, 1.5);
    ctx.fill(); ctx.stroke();
    // Scope objective glint
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(18.5, -11.5, 2, 3.5);
  } else if (weapon === 'rpg') {
    // Classic Military RPG-7 with wooden heat wrap, venturi rear bell & finned warhead
    ctx.fillStyle = '#4b5936';
    ctx.fillRect(-15, -6, 39, 9);
    ctx.strokeRect(-15, -6, 39, 9);
    // Wooden mid heat-shield wrap
    ctx.fillStyle = '#6c4928';
    ctx.fillRect(-3, -6.6, 15, 10.2);
    ctx.strokeRect(-3, -6.6, 15, 10.2);
    // Trigger grip
    ctx.fillStyle = '#262c32';
    ctx.fillRect(6, 3, 5, 8);
    ctx.strokeRect(6, 3, 5, 8);
    // Flared exhaust cone
    ctx.fillStyle = '#2f363e';
    ctx.beginPath();
    ctx.moveTo(-15, -6); ctx.lineTo(-21, -8.5); ctx.lineTo(-21, 5.5); ctx.lineTo(-15, 3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Finned olive/crimson PG-7 warhead
    ctx.fillStyle = '#414f2e';
    ctx.beginPath();
    ctx.moveTo(24, -6.5); ctx.lineTo(31, -9); ctx.lineTo(41, -1.5); ctx.lineTo(31, 6); ctx.lineTo(24, 3.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(28, -5.5, 4, 8);
  } else if (weapon === 'flamethrower') {
    // Industrial Pyro Flamer with under-slung fuel cylinder & ignition pilot
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.roundRect(0, 1, 18, 8, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c59224';
    ctx.fillRect(6, 1.5, 3, 7); // hazard band on fuel tank
    ctx.fillStyle = '#384049';
    ctx.fillRect(-6, -6, 28, 7);
    ctx.strokeRect(-6, -6, 28, 7);
    // Perforated heat barrel
    ctx.fillStyle = '#4e5863';
    ctx.fillRect(22, -5.2, 12, 5.4);
    ctx.strokeRect(22, -5.2, 12, 5.4);
    // Igniter spark at nozzle
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(36, -2.5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(36, -2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === 'sawgun') {
    // Iconic Mini Militia Ripsaw Blade Launcher (industrial yellow/steel housing + exposed circular sawblade!)
    ctx.fillStyle = '#2d343c';
    ctx.fillRect(-8, -5, 10, 8);
    ctx.strokeRect(-8, -5, 10, 8);
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.roundRect(1, -7.5, 22, 11, 2);
    ctx.fill(); ctx.stroke();
    // Exposed toothed steel circular sawblade peeking from launcher slot
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(24, -2, 7, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(23, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === 'laser') {
    // Sleek Tactical Phaser Laser Rifle with glowing cyan plasma coils
    ctx.fillStyle = '#1f262d';
    ctx.fillRect(-10, -4.5, 12, 7.5);
    ctx.strokeRect(-10, -4.5, 12, 7.5);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(2, -6.5, 26, 9, 2);
    ctx.fill(); ctx.stroke();
    // Glowing cyan energy cells
    ctx.fillStyle = '#38bdf8';
    for (let lx = 6; lx <= 20; lx += 5) ctx.fillRect(lx, -4.5, 3.2, 5);
    // Emitter barrel
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(28, -4.2, 9, 4.4);
    ctx.strokeRect(28, -4.2, 9, 4.4);
  } else if (weapon === 'minigun') {
    // M134 Vulcan 6-Barrel Rotary Minigun with chainsaw handle & ammo drum!
    // Top carry bar
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -7); ctx.lineTo(0, -13); ctx.lineTo(14, -13); ctx.lineTo(16, -7);
    ctx.stroke();
    // Under-slung ammo drum
    ctx.fillStyle = '#3f4d2e';
    ctx.beginPath();
    ctx.roundRect(0, 2, 14, 9, 3);
    ctx.fill(); ctx.stroke();
    // Heavy rotary motor housing
    ctx.fillStyle = '#2c333b';
    ctx.fillRect(-8, -7, 22, 11);
    ctx.strokeRect(-8, -7, 22, 11);
    // Multi-barrel rotary cluster + clamp rings
    ctx.fillStyle = '#525d68';
    ctx.fillRect(14, -6.5, 24, 2.8);
    ctx.fillRect(14, -2.8, 24, 2.8);
    ctx.fillRect(14, 0.8, 24, 2.8);
    ctx.strokeRect(14, -6.5, 24, 10);
    ctx.fillStyle = '#1b2025';
    ctx.fillRect(22, -7.2, 3, 11.4);
    ctx.fillRect(32, -7.2, 3, 11.4);
  }
  ctx.restore();
}

export function drawSoldier(ctx: CanvasRenderingContext2D, p: DrawSoldierParams): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  if (p.invuln && Math.floor(p.elapsed * 16) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  const crouchOffset = p.crouching ? 6 : 0;

  // Ground contact shadow
  if (p.grounded) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 23, 16, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1. Tactical Sniper Laser Sight (drawn in world coordinates before facing flip)
  if (WEAPONS[p.weapon].laserSight) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.62)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6 + crouchOffset);
    ctx.lineTo(Math.cos(p.aimAngle) * 560, -6 + crouchOffset + Math.sin(p.aimAngle) * 560);
    ctx.stroke();
    ctx.restore();
  }

  // Flip horizontally toward aim direction
  ctx.save();
  ctx.scale(p.facing, 1);

  // Dynamic flight pitch lean
  const tilt = Math.max(-0.26, Math.min(0.26, (p.vx * p.facing) * 0.00058));
  ctx.rotate(tilt);

  // 2. Twin-Cylinder Metallic Jetpack + Exhaust Nozzles + Thruster Plume
  const jpBase = p.avatar.jetpack === 'gold' ? '#a17623' : p.avatar.jetpack === 'plasma' ? '#256c7a' : '#4a535c';
  const jpHighlight = p.avatar.jetpack === 'gold' ? '#e5c158' : p.avatar.jetpack === 'plasma' ? '#67e8f9' : '#8593a1';
  const jpDark = p.avatar.jetpack === 'gold' ? '#634611' : p.avatar.jetpack === 'plasma' ? '#16424d' : '#262c32';

  // Rear canister + front canister
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = jpDark;
  ctx.beginPath();
  ctx.roundRect(-22, -15 + crouchOffset, 8, 21, 3);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = jpBase;
  ctx.beginPath();
  ctx.roundRect(-17.5, -16 + crouchOffset, 9.5, 22, 3.5);
  ctx.fill(); ctx.stroke();
  // Specular metallic ridge & retaining bands
  ctx.fillStyle = jpHighlight;
  ctx.fillRect(-15.5, -13 + crouchOffset, 2.2, 16);
  ctx.fillStyle = '#1b2025';
  ctx.fillRect(-18, -10 + crouchOffset, 10, 2.5);
  ctx.fillRect(-18, -1 + crouchOffset, 10, 2.5);
  // Nozzle bells
  ctx.fillStyle = '#1c2026';
  ctx.fillRect(-20, 6 + crouchOffset, 10, 3.5);
  ctx.strokeRect(-20, 6 + crouchOffset, 10, 3.5);

  if (p.jetpacking) {
    const flameLen = 19 + Math.sin(p.elapsed * 65) * 6;
    const outerCol = p.avatar.jetpack === 'plasma' ? '#06b6d4' : '#ea580c';
    const midCol = p.avatar.jetpack === 'plasma' ? '#67e8f9' : '#facc15';

    // Outer jet cone
    ctx.fillStyle = outerCol;
    ctx.beginPath();
    ctx.moveTo(-20, 9.5 + crouchOffset);
    ctx.lineTo(-15, 10 + crouchOffset + flameLen);
    ctx.lineTo(-10, 9.5 + crouchOffset);
    ctx.closePath();
    ctx.fill();
    // Hot inner core
    ctx.fillStyle = midCol;
    ctx.beginPath();
    ctx.moveTo(-18, 9.5 + crouchOffset);
    ctx.lineTo(-15, 10 + crouchOffset + flameLen * 0.65);
    ctx.lineTo(-12, 9.5 + crouchOffset);
    ctx.closePath();
    ctx.fill();
    // White-hot nozzle flash
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15, 11 + crouchOffset, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. True Articulated Thigh + Knee + Shin + Angled Combat Boots (dangling/trailing in jetpack flight!)
  const speedAbs = Math.abs(p.vx);
  const runPhase = p.elapsed * 16;
  const airTrail = p.grounded ? 0 : Math.max(-0.55, Math.min(0.6, -(p.vx * p.facing) * 0.0014 - 0.18));
  const drawLeg = (ox: number, phaseOffset: number, isBack: boolean) => {
    const hipX = ox;
    const hipY = 7 + crouchOffset * 0.45;
    const swingAngle = p.grounded && speedAbs > 18
      ? Math.sin(runPhase + phaseOffset) * 0.58
      : p.grounded
        ? (isBack ? -0.08 : 0.08)
        : airTrail + (isBack ? -0.18 : 0.16);
    const kneeBend = p.grounded && speedAbs > 18
      ? Math.max(0, -Math.cos(runPhase + phaseOffset) * 0.42)
      : p.grounded ? 0.06 : 0.34;

    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(swingAngle);

    ctx.fillStyle = isBack ? p.avatar.vestColor : p.avatar.suitColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    // Upper thigh
    ctx.beginPath();
    ctx.roundRect(-3.8, -1, 7.6, 8.5 - crouchOffset * 0.25, 2.4);
    ctx.fill(); ctx.stroke();

    // Knee hinge + Kevlar pad + lower shin + combat boot
    ctx.translate(0, 6.8 - crouchOffset * 0.25);
    ctx.rotate(kneeBend);
    ctx.beginPath();
    ctx.roundRect(-3.4, -1, 6.8, 7.5 - crouchOffset * 0.2, 2);
    ctx.fill(); ctx.stroke();
    // Strapped Kevlar Knee Pad
    ctx.fillStyle = '#1d2228';
    ctx.fillRect(-3.2, -1.5, 6.8, 3.8);

    // Heavy Treaded Leather Combat Boot
    ctx.fillStyle = '#181c20';
    ctx.beginPath();
    ctx.roundRect(-3.8, 5, 11.4, 5.8, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38414a';
    ctx.fillRect(-2, 6, 4.5, 1.6);
    ctx.restore();
  };
  drawLeg(-4.2, Math.PI, true);
  drawLeg(4.2, 0, false);

  // 4. Tactical Torso & Detailed Molle Kevlar Plate Carrier
  ctx.fillStyle = p.avatar.suitColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-10.5, -14.5 + crouchOffset, 21, 23 - crouchOffset * 0.4, 5.5);
  ctx.fill(); ctx.stroke();

  // Shading along rear edge of torso
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(-10, -13 + crouchOffset, 6, 20 - crouchOffset * 0.4);

  // Kevlar Plate Carrier Vest
  ctx.fillStyle = p.avatar.vestColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-8.5, -12 + crouchOffset, 17.5, 16.5 - crouchOffset * 0.3, 3.5);
  ctx.fill(); ctx.stroke();

  // Diagonal tactical chest harness & 3 stitched ammo pouches
  ctx.strokeStyle = '#15181c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-7, -11 + crouchOffset);
  ctx.lineTo(7, 3 + crouchOffset);
  ctx.stroke();

  ctx.fillStyle = '#3d4537';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  for (let px = -6; px <= 4; px += 5) {
    ctx.fillRect(px, -3.5 + crouchOffset, 4, 5.5);
    ctx.strokeRect(px, -3.5 + crouchOffset, 4, 5.5);
  }
  // Metallic belt buckle
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(-2, 5 + crouchOffset * 0.6, 4.5, 2.8);

  // Tactical shoulder comms antenna
  ctx.strokeStyle = '#1b2025';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -14 + crouchOffset);
  ctx.lineTo(-12, -26 + crouchOffset);
  ctx.stroke();

  // 5. Iconic Battle-Hardened Mini Militia Commando Head
  const headY = -23.5 + crouchOffset;
  ctx.save();
  // Oval tactical head (less childish than giant round balloon circle!)
  ctx.fillStyle = p.avatar.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0.5, headY, 11.2, 12.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jawline & rear cranium shading
  ctx.fillStyle = 'rgba(72, 42, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-2.5, headY + 2, 8.5, 10, 0, Math.PI * 0.45, Math.PI * 1.45);
  ctx.fill();
  // Outer ink stroke
  ctx.beginPath();
  ctx.ellipse(0.5, headY, 11.2, 12.2, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Stern Commando Face (or Ghost Skull Balaclava!)
  if (p.avatar.hat === 'skull') {
    // Full dark tactical balaclava hood
    ctx.fillStyle = '#1b1f24';
    ctx.beginPath();
    ctx.ellipse(0.5, headY, 11.4, 12.4, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Painted weathered bone skull jaw & cheekbones
    ctx.fillStyle = '#d6d3c9';
    ctx.beginPath();
    ctx.moveTo(-2, headY + 1);
    ctx.lineTo(11, headY + 1);
    ctx.lineTo(10, headY + 9.5);
    ctx.lineTo(0, headY + 10.5);
    ctx.closePath();
    ctx.fill();
    // Skull teeth vertical ink lines
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 1.3;
    for (let tx = 2; tx <= 9; tx += 2.3) {
      ctx.beginPath();
      ctx.moveTo(tx, headY + 5); ctx.lineTo(tx, headY + 9.5);
      ctx.stroke();
    }
    // Glowing fierce narrowed eyes inside dark sockets
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(3.5, headY - 2.5, 3.6, 2.2);
    ctx.fillRect(8.5, headY - 2.5, 2.6, 2.2);
  } else {
    // Subtle 5-o'clock combat stubble shadow on jaw
    ctx.fillStyle = 'rgba(30, 26, 22, 0.22)';
    ctx.beginPath();
    ctx.arc(3, headY + 5.5, 6.2, 0, Math.PI);
    ctx.fill();

    // Narrow, fierce Mini Militia eyes
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(2.5, headY - 2.8);
    ctx.lineTo(9.8, headY - 1.5);
    ctx.lineTo(9.2, headY + 1.2);
    ctx.lineTo(2.8, headY + 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(7.1, headY - 0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Thick angry commando brow
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(1.5, headY - 5);
    ctx.lineTo(10.5, headY - 2.5);
    ctx.stroke();

    // Stern grit mouth line
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, headY + 6.2);
    ctx.lineTo(9.2, headY + 5.5);
    ctx.stroke();
  }

  // 6. 7 Gritty Military Headgear Options
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (p.avatar.hat === 'helmet') {
    // Iconic Battle-Worn M1 / FAST Military Helmet
    ctx.fillStyle = p.avatar.suitColor;
    ctx.beginPath();
    ctx.moveTo(-12.5, headY - 1);
    ctx.arc(0, headY - 2.5, 13, Math.PI * 1.04, Math.PI * 2.02);
    ctx.lineTo(13, headY - 2);
    ctx.lineTo(-12.5, headY - 1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Camo strap band + specular highlight + chin strap
    ctx.fillStyle = p.avatar.vestColor;
    ctx.fillRect(-12, headY - 6, 24.5, 3.6);
    ctx.strokeRect(-12, headY - 6, 24.5, 3.6);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(-2, headY - 8.5, 5, Math.PI * 1.15, Math.PI * 1.75);
    ctx.fill();
    // Chinstrap
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 1); ctx.lineTo(-2, headY + 9); ctx.lineTo(5, headY + 10);
    ctx.stroke();
  } else if (p.avatar.hat === 'bandana') {
    // Spiked Commando Hair + Gritty Crimson Rambo Bandana
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.moveTo(-10, headY - 7);
    ctx.lineTo(-11, headY - 14); ctx.lineTo(-5, headY - 11);
    ctx.lineTo(-2, headY - 16); ctx.lineTo(3, headY - 11.5);
    ctx.lineTo(8, headY - 14.5); ctx.lineTo(11, headY - 8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-12, headY - 9, 24, 5);
    ctx.strokeRect(-12, headY - 9, 24, 5);
    // Fluttering cloth tail
    const wave = Math.sin(p.elapsed * 12) * 3.2;
    ctx.beginPath();
    ctx.moveTo(-12, headY - 7.5);
    ctx.lineTo(-23, headY - 6 + wave);
    ctx.lineTo(-21, headY - 1.5 + wave);
    ctx.lineTo(-12, headY - 4.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (p.avatar.hat === 'beret') {
    // Angled Special Forces Beret with gold crest
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(-1.5, headY - 10.5, 13.5, 6.2, -0.24, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-11.5, headY - 7.5, 22.5, 2.6);
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.arc(6.5, headY - 10.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.avatar.hat === 'nvg') {
    // Matte-Black Spec-Ops FAST Helmet + Hinged Quad Night-Vision Goggles
    ctx.fillStyle = '#20262c';
    ctx.beginPath();
    ctx.arc(0, headY - 2.5, 12.8, Math.PI * 1.02, Math.PI * 2.02);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // NVG mount bracket
    ctx.fillStyle = '#384049';
    ctx.fillRect(6, headY - 9, 7, 5);
    ctx.strokeRect(6, headY - 9, 7, 5);
    // Glowing emerald tactical NVG optics
    ctx.fillStyle = '#14532d';
    ctx.fillRect(9, headY - 5, 7, 5);
    ctx.strokeRect(9, headY - 5, 7, 5);
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(14.5, headY - 2.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.avatar.hat === 'cyber') {
    // Matte Tactical Recon Helmet + Armored HUD Visor
    ctx.fillStyle = '#232930';
    ctx.beginPath();
    ctx.arc(0, headY - 2.5, 12.8, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Sleek armored cyan-amber HUD visor
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(1, headY - 4.5); ctx.lineTo(13, headY - 3.5);
    ctx.lineTo(12, headY + 1.5); ctx.lineTo(2, headY + 1.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(4, headY - 3.2, 6, 1.4);
  } else if (p.avatar.hat === 'crown') {
    // Black Spec-Ops Hood + Weathered Antique-Gold Warlord Crown
    ctx.fillStyle = '#1b1f24';
    ctx.beginPath();
    ctx.arc(0, headY - 3, 12.2, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c59224';
    ctx.beginPath();
    ctx.moveTo(-10, headY - 10);
    ctx.lineTo(-11, headY - 19);
    ctx.lineTo(-4.5, headY - 14);
    ctx.lineTo(0, headY - 21);
    ctx.lineTo(4.5, headY - 14);
    ctx.lineTo(11, headY - 19);
    ctx.lineTo(10, headY - 10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // 7. Articulated Aim Arm, Gloved Hand & Physically Drawn Weapon + Jagged Muzzle Flash!
  ctx.save();
  ctx.translate(2, -7 + crouchOffset);
  let localAim = p.aimAngle;
  if (p.facing < 0) localAim = Math.PI - p.aimAngle;
  ctx.rotate(localAim);
  ctx.translate(-p.recoil, 0);

  // Armored shoulder pauldron + tactical sleeve
  ctx.fillStyle = p.avatar.suitColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-5, -4, 15, 7.5, 3.5);
  ctx.fill(); ctx.stroke();

  // Draw off-hand AKIMBO secondary gun when dual-wielding!
  if (p.dualWield) {
    ctx.save();
    ctx.translate(10, -5);
    ctx.globalAlpha = 0.92;
    drawWeaponSilhouette(ctx, p.weapon, 0.98);
    ctx.restore();
  }

  // Draw the active military weapon!
  ctx.save();
  ctx.translate(5, 1.5);
  drawWeaponSilhouette(ctx, p.weapon, 1.05);
  ctx.restore();

  // Dark fingerless tactical glove gripping trigger + Two-Handed Foregrip Support Hand!
  ctx.fillStyle = '#1c2026';
  ctx.beginPath();
  ctx.arc(8, 2, 3.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  if (!p.dualWield && p.weapon !== 'pistol' && p.weapon !== 'uzi') {
    const foreX = p.weapon === 'sniper' || p.weapon === 'minigun' ? 23 : 19;
    ctx.fillStyle = '#1c2026';
    ctx.beginPath();
    ctx.arc(foreX, 2.6, 3.1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // Jagged Comic Muzzle Flash + Dynamic Warm Radial Lighting Halo!
  if (p.muzzleFlash > 0) {
    const tipX = WEAPONS[p.weapon].length + 10;
    const fScale = 0.75 + p.muzzleFlash * 5;
    ctx.save();
    ctx.translate(tipX, -1.5);
    // Warm dynamic illumination glow around muzzle
    const lCol = p.weapon === 'laser' ? 'rgba(56, 189, 248, 0.36)' : 'rgba(251, 191, 36, 0.32)';
    const lGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 52 * fScale);
    lGrad.addColorStop(0, lCol);
    lGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 52 * fScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.weapon === 'laser' ? '#38bdf8' : '#f97316';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 12 * fScale : 4.5 * fScale;
      const px = Math.cos(a) * r + (i === 0 ? 6 : 0);
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(2, 0, 4.2 * fScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // end aim arm
  ctx.restore(); // end facing flip

  // 7.5 Tactical Energy Shield Aura (when Soldier has Armor Shield > 0!)
  if (p.shield && p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -5 + crouchOffset * 0.5, 23, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 8. Reloading Radial Arc Indicator
  if (p.reloadingFrac > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -45 + crouchOffset, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -45 + crouchOffset, 8.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reloadingFrac);
    ctx.stroke();
  }

  // 9. Crisp Tactical Nameplate, Team Indicator & Segmented Health/Shield Bar
  if (!p.isLocal) {
    const barW = 40;
    const barY = -47 + crouchOffset;
    const hpFrac = Math.max(0, Math.min(1, p.hp / p.maxHp));

    ctx.fillStyle = 'rgba(12, 15, 18, 0.85)';
    ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = hpFrac > 0.5 ? '#65a30d' : hpFrac > 0.25 ? '#d97706' : '#dc2626';
    ctx.fillRect(-barW / 2, barY, barW * hpFrac, 4);

    if (p.shield && p.shield > 0) {
      const shFrac = Math.min(1, p.shield / 50);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-barW / 2, barY - 4, barW * shFrac, 2.5);
    }

    const teamTag = p.team === 'alpha' ? '[A] ' : p.team === 'bravo' ? '[B] ' : '';
    const labelColor =
      p.team === 'alpha' ? '#60a5fa' :
      p.team === 'bravo' ? '#f87171' :
      p.isLeader ? '#fbbf24' : '#e2e8f0';

    ctx.font = '800 10px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 13, 16, 0.85)';
    ctx.fillText(p.isLeader ? `★ ${teamTag}${p.name}` : `${teamTag}${p.name}`, 1, barY - 6);
    ctx.fillStyle = labelColor;
    ctx.fillText(p.isLeader ? `★ ${teamTag}${p.name}` : `${teamTag}${p.name}`, 0, barY - 7);
  }

  // 10. Comic Quick-Chat Speech Bubble (Keys 1-4!)
  if (p.emoteText) {
    ctx.save();
    ctx.font = '800 10.5px JetBrains Mono, monospace';
    const tw = Math.max(54, ctx.measureText(p.emoteText).width + 16);
    const by = -76 + crouchOffset;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, by, tw, 21, 7);
    ctx.fill(); ctx.stroke();
    // Little pointer triangle
    ctx.beginPath();
    ctx.moveTo(-4, by + 21); ctx.lineTo(0, by + 27); ctx.lineTo(5, by + 21);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(p.emoteText, 0, by + 14);
    ctx.restore();
  }

  ctx.restore();
}

// Physical spinning helmet / headgear debris that pops off on death or headshot!
export function drawFlyingHelmet(
  ctx: CanvasRenderingContext2D,
  hat: HatId,
  suitColor: string,
  vestColor: string
): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  if (hat === 'beret') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5.5, -0.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (hat === 'crown') {
    ctx.fillStyle = '#c59224';
    ctx.beginPath();
    ctx.moveTo(-9, 5); ctx.lineTo(-10, -5); ctx.lineTo(-4, 0); ctx.lineTo(0, -7);
    ctx.lineTo(4, 0); ctx.lineTo(10, -5); ctx.lineTo(9, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (hat === 'bandana') {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-10, -3, 20, 5);
    ctx.strokeRect(-10, -3, 20, 5);
  } else {
    ctx.fillStyle = hat === 'nvg' || hat === 'cyber' || hat === 'skull' ? '#20262c' : suitColor;
    ctx.beginPath();
    ctx.arc(0, 3, 11.5, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = vestColor;
    ctx.fillRect(-11, 0, 22, 3);
  }
  ctx.restore();
}
