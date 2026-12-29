const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WORLD = {
  width: canvas.width,
  height: canvas.height,
  groundY: 452,
  wallPadding: 34,
  ceilingY: 48,
  gravity: 1680,
};

// Cryogenic room platforms (catwalks, cryo-crate, ice platforms, moving pneumatic platform, upper deck)
const platforms = [
  { x: 140, y: 372, w: 150, h: 18, type: "ice", crackTimer: 0, broken: false, respawnTimer: 0 },
  { x: 355, y: 312, w: 170, h: 18, type: "catwalk" },
  { x: 595, y: 368, w: 140, h: 18, type: "ice", crackTimer: 0, broken: false, respawnTimer: 0 },
  { x: 755, y: 278, w: 140, h: 18, type: "deck" },
  { x: 470, y: 404, w: 58, h: 48, type: "crate" },
  {
    x: 545,
    y: 256,
    w: 112,
    h: 16,
    type: "moving",
    startX: 540,
    endX: 640,
    phase: 0,
    dx: 0,
  },
  {
    x: 282,
    y: 436,
    w: 66,
    h: 16,
    type: "elevator",
    minY: 256,
    maxY: 436,
    dy: 0,
  },
];

// Cryo-chasm floor gaps (between start deck, crate area, and bladder deck)
const floorGaps = [
  { x: 250, w: 96 },
  { x: 740, w: 110 },
];

let safeSpawn = { x: 120, y: WORLD.groundY - 58 };
let respawnFlash = 0;

function isOverGap(centerX) {
  return floorGaps.some((g) => centerX > g.x + 6 && centerX < g.x + g.w - 6);
}

const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  pump: false,
};

// Phase 12: Frozen Maze mode (toggle with M)
const MAZE_CELL = 40;
const MAZE_GRID = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,1],
  [1,0,1,0,1,0,1,1,1,0,1,0,1,1,1,0,1,0,1,1,1,1,0,1],
  [1,0,1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,1,1,1,1,1,0,1,1,1,1,1,0,1,1,1,1,1,0,1,1,0,1],
  [1,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,1],
  [1,1,1,1,1,0,1,1,1,0,1,1,1,1,1,0,1,1,1,0,1,0,1,1],
  [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1,0,0,1],
  [1,0,1,0,1,1,1,1,1,0,1,0,1,1,1,1,1,0,1,1,1,1,0,1],
  [1,0,1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,1,1,1,1,1,0,1,1,1,0,1,0,1,1,1,1,1,0,1,1,0,1],
  [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,2,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];
let mazeMode = false;
let mazeCleared = false;
const mazePlayer = {
  x: MAZE_CELL * 1.5,
  y: MAZE_CELL * 1.5,
  r: 11,
  speed: 190,
};

function resetMaze() {
  mazePlayer.x = MAZE_CELL * 1.5;
  mazePlayer.y = MAZE_CELL * 1.5;
  mazeCleared = false;
}

// Phase 3/7 interactive puzzle elements: two connected air bladders
const airBladder = {
  x: 610,
  y: WORLD.groundY - 30,
  w: 84,
  h: 30,
  pressure: 0, // 0..1
  pumping: false,
};

const airBladder2 = {
  x: 368,
  y: WORLD.groundY - 30,
  w: 84,
  h: 30,
  pressure: 0, // 0..1
  pumping: false,
};

const pressureSwitch = {
  x: 398,
  y: 312 - 12,
  w: 84,
  h: 12,
  pressed: false,
  disabled: false,
  pressAmount: 0, // 0..1
};

const pressureSwitch2 = {
  x: 623,
  y: 368 - 12,
  w: 84,
  h: 12,
  pressed: false,
  disabled: false,
  pressAmount: 0, // 0..1
};

// Phase 10: Periodic EMP pulse that disables switches
const empState = {
  timer: 6.5,
  interval: 10,
  waveRadius: 0,
  waveActive: false,
  originX: WORLD.width * 0.5,
  originY: 140,
};

const frozenDoor = {
  x: WORLD.width - WORLD.wallPadding - 58,
  y: 278 - 104,
  w: 52,
  h: 104,
  openAmount: 0, // 0 = closed/frozen, 1 = open
  unlocked: false,
};

let roomCleared = false;
const airBlasts = [];

// Phase 5/11: Two Connected Thermal Forges & Temperature Meters
const forge = {
  x: 88,
  y: WORLD.groundY - 68,
  w: 62,
  h: 68,
  heatGlow: 0,
};

const forge2 = {
  x: 854,
  y: WORLD.groundY - 68,
  w: 62,
  h: 68,
  heatGlow: 0,
};

const tempState = {
  value: 55, // Forge A (0..100)
  value2: 45, // Forge B (0..100)
  minOptimal: 40,
  maxOptimal: 70,
};

const embers = [];

// Phase 13/14: Three Rotating Pressure/Frost Valves (keep aligned inside top green arc with E)
const frostValves = [
  { x: 245, y: 270, angle: 0.25, driftSpeed: 0.28, label: "V-1" },
  { x: 480, y: 215, angle: 0.15, driftSpeed: -0.24, label: "V-2" },
  { x: 718, y: 270, angle: -0.35, driftSpeed: 0.32, label: "V-3" },
];

// Phase 16: Air pressure leaks along the connecting pipe (hold E near leak to repair)
const airLeaks = [
  { x: 492, y: WORLD.groundY - 12, active: true, label: "LEAK A" },
  { x: 562, y: WORLD.groundY - 12, active: false, label: "LEAK B" },
];
let leakTimer = 8;

// Phase 17: Moving Ice Obstacles (dodge while unlocking the vault)
const iceObstacles = [
  { x: 280, y: 120, w: 30, h: 46, minY: 96, maxY: 290, speed: 95, dir: 1 },
  { x: 545, y: 240, w: 30, h: 46, minY: 96, maxY: 270, speed: 115, dir: -1 },
];

// Phase 19: Frost Enemy drone & ice bolts
const frostEnemy = {
  x: 420,
  y: 126,
  r: 18,
  minX: 200,
  maxX: 740,
  speed: 85,
  dir: 1,
  fireTimer: 2.2,
};
const frostBolts = [];

// Phase 20: Five Connected Hearths (maintain all temperatures in 40..70)
const hearths = [
  { x: 185, y: 372 - 22, temp: 54, label: "H1" },
  { x: 380, y: 312 - 22, temp: 48, label: "H2" },
  { x: 495, y: 404 - 22, temp: 62, label: "H3" },
  { x: 640, y: 368 - 22, temp: 46, label: "H4" },
  { x: 800, y: 278 - 22, temp: 58, label: "H5" },
];

// Phase 22: Frost Guardian Boss (press E near boss to damage with bellows blast)
const boss = {
  x: 480,
  y: 158,
  r: 32,
  hp: 100,
  maxHp: 100,
  defeated: false,
  hitFlash: 0,
  hitCooldown: 0,
};

// Phase 23: Six Air Bladders pressure manifold (stand near & hold E to restore pressure)
const sixBladders = [
  { x: 120, p: 0.4, label: "B1" },
  { x: 230, p: 0.65, label: "B2" },
  { x: 350, p: 0.3, label: "B3" },
  { x: 520, p: 0.55, label: "B4" },
  { x: 660, p: 0.25, label: "B5" },
  { x: 780, p: 0.5, label: "B6" },
];

// Phase 24: Frozen Barriers (navigate around them via safe openings)
const frozenBarriers = [
  { x: 325, y: 48, w: 18, h: 170 }, // Hanging barrier — go under
  { x: 580, y: 292, w: 18, h: 160 }, // Floor barrier — go over
];

// Phase 27: Main Reactor restoration & Final Victory Screen
const reactor = {
  x: 480,
  y: WORLD.groundY - 120,
  charge: 0, // 0..1
  restored: false,
};

function resetRoom() {
  player.x = 180;
  player.y = WORLD.groundY - player.h;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  airBladder.pressure = 0;
  airBladder.pumping = false;
  airBladder2.pressure = 0;
  airBladder2.pumping = false;
  pressureSwitch.pressed = false;
  pressureSwitch.disabled = false;
  pressureSwitch.pressAmount = 0;
  pressureSwitch2.pressed = false;
  pressureSwitch2.disabled = false;
  pressureSwitch2.pressAmount = 0;
  empState.timer = 6.5;
  empState.waveActive = false;
  empState.waveRadius = 0;
  frozenDoor.openAmount = 0;
  frozenDoor.unlocked = false;
  roomCleared = false;
  airBlasts.length = 0;
  tempState.value = 55;
  tempState.value2 = 45;
  embers.length = 0;
  for (const plat of platforms) {
    if (plat.type === "ice") {
      plat.crackTimer = 0;
      plat.broken = false;
      plat.respawnTimer = 0;
    }
  }
}

const player = {
  x: 180,
  y: WORLD.groundY - 58,
  w: 36,
  h: 58,
  vx: 0,
  vy: 0,
  maxSpeed: 290,
  accel: 1950,
  decel: 2100,
  jumpForce: 620,
  facing: 1,
  onGround: false,
  coyoteTimer: 0,
  jumpBufferTimer: 0,
  walkCycle: 0,
  squashX: 1,
  squashY: 1,
};

const frostMotes = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97) % WORLD.width,
  y: (i * 61) % (WORLD.groundY - 20),
  r: 1.2 + (i % 4) * 0.65,
  speedY: 10 + (i % 5) * 6,
  drift: 0.4 + (i % 3) * 0.35,
  phase: i * 0.9,
}));

const dustParticles = [];

function spawnFrostPuff(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 140;
    dustParticles.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y - 2,
      vx: spread,
      vy: -25 - Math.random() * 65,
      r: 2.5 + Math.random() * 3.5,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
    });
  }
}

function handleKeyChange(e, isDown) {
  const code = e.code;
  if (
    code === "ArrowLeft" ||
    code === "ArrowRight" ||
    code === "ArrowUp" ||
    code === "Space"
  ) {
    e.preventDefault();
  }

  if (code === "ArrowLeft" || code === "KeyA") keys.left = isDown;
  if (code === "ArrowRight" || code === "KeyD") keys.right = isDown;
  if (code === "ArrowUp" || code === "KeyW") keys.up = isDown;
  if (code === "ArrowDown" || code === "KeyS") keys.down = isDown;
  if (code === "KeyE" || code === "KeyF" || code === "ShiftLeft") keys.pump = isDown;
  if (isDown && code === "KeyM") {
    mazeMode = !mazeMode;
    if (mazeMode) resetMaze();
  }
  if (isDown && code === "KeyR") {
    if (mazeMode) resetMaze();
    else resetRoom();
  }

  if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
    if (isDown && !keys.jump) {
      player.jumpBufferTimer = 0.12;
    }
    keys.jump = isDown;
  }
}

window.addEventListener("keydown", (e) => handleKeyChange(e, true));
window.addEventListener("keyup", (e) => handleKeyChange(e, false));
window.addEventListener("blur", () => {
  keys.left = false;
  keys.right = false;
  keys.jump = false;
  keys.pump = false;
});

function update(dt, time) {
  const moveInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

  if (moveInput !== 0) {
    player.facing = moveInput;
    player.vx += moveInput * player.accel * dt;
    if (Math.abs(player.vx) > player.maxSpeed) {
      player.vx = Math.sign(player.vx) * player.maxSpeed;
    }
  } else {
    const drop = player.decel * dt;
    if (Math.abs(player.vx) <= drop) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * drop;
    }
  }

  if (player.onGround) {
    player.coyoteTimer = 0.14;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = -player.jumpForce;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.squashX = 0.84;
    player.squashY = 1.18;
    spawnFrostPuff(player.x + player.w / 2, WORLD.groundY, 7);
  }

  const wasOnGround = player.onGround;
  player.vy += WORLD.gravity * dt;

  // Horizontal movement & side collision with room walls and solid blocks
  player.x += player.vx * dt;
  const minX = WORLD.wallPadding;
  const maxX = WORLD.width - WORLD.wallPadding - player.w;
  if (player.x < minX) {
    player.x = minX;
    player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = 0;
  }

  for (const plat of platforms) {
    if (
      player.x < plat.x + plat.w &&
      player.x + player.w > plat.x &&
      player.y < plat.y + plat.h &&
      player.y + player.h > plat.y
    ) {
      if (player.vx > 0) {
        player.x = plat.x - player.w;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = plat.x + plat.w;
        player.vx = 0;
      }
    }
  }

  // Update air-pressure-powered moving platforms & breaking ice floors
  const avgPressure = (airBladder.pressure + airBladder2.pressure) * 0.5;
  for (const plat of platforms) {
    if (plat.type === "moving") {
      const prevX = plat.x;
      const speed = 0.45 + avgPressure * 1.35;
      plat.phase += dt * speed;
      const t = 0.5 - 0.5 * Math.cos(plat.phase);
      plat.x = plat.startX + (plat.endX - plat.startX) * t;
      plat.dx = plat.x - prevX;
    } else if (plat.type === "elevator") {
      const prevY = plat.y;
      const targetY = plat.maxY - (plat.maxY - plat.minY) * avgPressure;
      plat.y += (targetY - plat.y) * Math.min(1, dt * 3.5);
      plat.dy = plat.y - prevY;
    } else if (plat.type === "ice") {
      if (plat.broken) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.broken = false;
          plat.crackTimer = 0;
          spawnFrostPuff(plat.x + plat.w / 2, plat.y + plat.h / 2, 8);
        }
      } else if (plat.crackTimer >= 0.85) {
        plat.broken = true;
        plat.respawnTimer = 3.5;
        spawnFrostPuff(plat.x + plat.w * 0.25, plat.y + 8, 8);
        spawnFrostPuff(plat.x + plat.w * 0.75, plat.y + 8, 8);
      }
    }
  }

  // Vertical movement & ceiling/platform/ground collision
  const prevBottom = player.y + player.h;
  player.y += player.vy * dt;
  player.onGround = false;

  if (player.y < WORLD.ceilingY) {
    player.y = WORLD.ceilingY;
    if (player.vy < 0) player.vy = 0;
  }

  for (const plat of platforms) {
    if (plat.broken) continue;
    const overlapsX = player.x < plat.x + plat.w && player.x + player.w > plat.x;
    if (!overlapsX) continue;

    // Landing on top of platform
    if (player.vy >= 0 && prevBottom <= plat.y + 8 && player.y + player.h >= plat.y) {
      if (!wasOnGround && player.vy > 180) {
        player.squashX = 1.18;
        player.squashY = 0.84;
        spawnFrostPuff(player.x + player.w / 2, plat.y, 8);
      }
      player.y = plat.y - player.h;
      player.vy = 0;
      player.onGround = true;
      if (plat.type === "moving" && plat.dx) {
        player.x += plat.dx;
      }
      if (plat.type === "ice") {
        plat.crackTimer += dt;
      }
    } else if (player.vy < 0 && player.y <= plat.y + plat.h && prevBottom > plat.y + plat.h) {
      // Head bump on underside
      player.y = plat.y + plat.h;
      player.vy = 0;
    }
  }

  // Ground collision (skip over cryo floor gaps)
  const playerMidX = player.x + player.w / 2;
  if (!isOverGap(playerMidX) && player.y + player.h >= WORLD.groundY && player.y + player.h <= WORLD.groundY + 28 && player.vy >= 0) {
    if (!wasOnGround && player.vy > 180) {
      player.squashX = 1.2;
      player.squashY = 0.82;
      spawnFrostPuff(playerMidX, WORLD.groundY, 10);
    }
    player.y = WORLD.groundY - player.h;
    player.vy = 0;
    player.onGround = true;
    safeSpawn = { x: player.x, y: player.y };
  }

  // Save safe spawn when standing on solid platforms
  if (player.onGround && player.y + player.h < WORLD.groundY) {
    safeSpawn = { x: player.x, y: player.y };
  }

  // Safety respawn if player falls into a cryo gap
  if (player.y > WORLD.height + 24) {
    player.x = safeSpawn.x;
    player.y = safeSpawn.y - 6;
    player.vx = 0;
    player.vy = 0;
    respawnFlash = 0.35;
    spawnFrostPuff(player.x + player.w / 2, player.y + player.h, 12);
  }
  if (respawnFlash > 0) {
    respawnFlash = Math.max(0, respawnFlash - dt);
  }

  // Walk cycle animation
  if (player.onGround && Math.abs(player.vx) > 12) {
    player.walkCycle += dt * (Math.abs(player.vx) / 28);
  } else if (player.onGround) {
    player.walkCycle = 0;
  }

  // Smoothly relax squash & stretch
  player.squashX += (1 - player.squashX) * Math.min(1, dt * 12);
  player.squashY += (1 - player.squashY) * Math.min(1, dt * 12);

  // Update ambient frost motes
  for (const mote of frostMotes) {
    mote.y += mote.speedY * dt;
    mote.x += Math.sin(time * mote.drift + mote.phase) * 14 * dt;
    if (mote.y > WORLD.groundY - 6) {
      mote.y = -4;
      mote.x = (mote.x + WORLD.width) % WORLD.width;
    }
  }

  // Update landing/jump frost particles
  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.life -= dt;
    if (p.life <= 0) dustParticles.splice(i, 1);
  }

  // --- Phase 3: Air Bladder, Pressure Switch & Frozen Door ---
  const playerCenterX = player.x + player.w / 2;
  const playerBottom = player.y + player.h;

  // Check if player is on or near either connected air bladder
  const nearBladder =
    playerCenterX >= airBladder.x - 16 &&
    playerCenterX <= airBladder.x + airBladder.w + 16 &&
    Math.abs(playerBottom - WORLD.groundY) < 16;

  const nearBladder2 =
    playerCenterX >= airBladder2.x - 16 &&
    playerCenterX <= airBladder2.x + airBladder2.w + 16 &&
    Math.abs(playerBottom - WORLD.groundY) < 16;

  const pumpBladder = (b, isNear) => {
    if (isNear && keys.pump) {
      b.pumping = true;
      b.pressure = Math.min(1, b.pressure + dt * 0.72);
      if (Math.random() < dt * 16) {
        airBlasts.push({
          x: b.x + b.w / 2 + (Math.random() - 0.5) * 40,
          y: b.y - b.pressure * 14,
          vx: (Math.random() - 0.5) * 40,
          vy: -70 - Math.random() * 50,
          r: 4 + Math.random() * 5,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    } else {
      b.pumping = false;
      if (!frozenDoor.unlocked && b.pressure > 0) {
        b.pressure = Math.max(0, b.pressure - dt * 0.08);
      }
    }
  };

  pumpBladder(airBladder, nearBladder);
  pumpBladder(airBladder2, nearBladder2);

  // Connected pipe equalizes air pressure between both bladders
  const diff = airBladder.pressure - airBladder2.pressure;
  const transfer = diff * Math.min(1, dt * 1.6);
  airBladder.pressure = Math.max(0, Math.min(1, airBladder.pressure - transfer));
  airBladder2.pressure = Math.max(0, Math.min(1, airBladder2.pressure + transfer));

  // When both connected bladders reach full pressure, they activate both switches
  if (airBladder.pressure >= 0.99 && airBladder2.pressure >= 0.99) {
    pressureSwitch.pressed = true;
    pressureSwitch2.pressed = true;
  }

  // Pressure switch 1 check (on mid catwalk) — also reactivates if EMP-disabled
  const onSwitch =
    playerCenterX >= pressureSwitch.x &&
    playerCenterX <= pressureSwitch.x + pressureSwitch.w &&
    Math.abs(playerBottom - 312) < 8;

  if (onSwitch) {
    pressureSwitch.disabled = false;
    pressureSwitch.pressed = true;
  }
  const targetPress = pressureSwitch.pressed ? 1 : 0;
  pressureSwitch.pressAmount += (targetPress - pressureSwitch.pressAmount) * Math.min(1, dt * 10);

  // Pressure switch 2 check (on mid-right ice platform) — also reactivates if EMP-disabled
  const onSwitch2 =
    playerCenterX >= pressureSwitch2.x &&
    playerCenterX <= pressureSwitch2.x + pressureSwitch2.w &&
    Math.abs(playerBottom - 368) < 8;

  if (onSwitch2) {
    pressureSwitch2.disabled = false;
    pressureSwitch2.pressed = true;
  }
  const targetPress2 = pressureSwitch2.pressed ? 1 : 0;
  pressureSwitch2.pressAmount += (targetPress2 - pressureSwitch2.pressAmount) * Math.min(1, dt * 10);

  // Phase 10: EMP pulse timer & shockwave
  if (!roomCleared && !frozenDoor.unlocked) {
    empState.timer -= dt;
    if (empState.timer <= 0) {
      empState.timer = empState.interval;
      empState.waveActive = true;
      empState.waveRadius = 10;
      if (pressureSwitch.pressed) {
        pressureSwitch.pressed = false;
        pressureSwitch.disabled = true;
      }
      if (pressureSwitch2.pressed) {
        pressureSwitch2.pressed = false;
        pressureSwitch2.disabled = true;
      }
    }
  }
  if (empState.waveActive) {
    empState.waveRadius += dt * 760;
    if (empState.waveRadius > WORLD.width * 1.15) {
      empState.waveActive = false;
    }
  }

  // Unlock exit gate once air bladder is pressurized AND BOTH switches are pressed
  if (
    airBladder.pressure >= 0.99 &&
    pressureSwitch.pressed &&
    pressureSwitch2.pressed &&
    !pressureSwitch.disabled &&
    !pressureSwitch2.disabled
  ) {
    frozenDoor.unlocked = true;
  }

  const targetOpen = frozenDoor.unlocked ? 1 : 0;
  frozenDoor.openAmount += (targetOpen - frozenDoor.openAmount) * Math.min(1, dt * 2.8);

  // Check if player enters the open airlock door
  if (
    frozenDoor.unlocked &&
    frozenDoor.openAmount > 0.75 &&
    player.x + player.w > frozenDoor.x + 12 &&
    player.y + player.h <= 290
  ) {
    roomCleared = true;
  }

  // Update air blast particles
  for (let i = airBlasts.length - 1; i >= 0; i--) {
    const b = airBlasts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.r += dt * 16;
    b.life -= dt;
    if (b.life <= 0) airBlasts.splice(i, 1);
  }

  // --- Phase 5/11: Two Connected Forges & Temperature Balance ---
  const forgeCenterX = forge.x + forge.w / 2;
  const forge2CenterX = forge2.x + forge2.w / 2;
  const nearForge = Math.hypot(playerCenterX - forgeCenterX, playerBottom - WORLD.groundY) < 105;
  const nearForge2 = Math.hypot(playerCenterX - forge2CenterX, playerBottom - WORLD.groundY) < 105;

  if (nearForge) {
    tempState.value = Math.min(100, tempState.value + (keys.pump ? 22 : 12) * dt);
    forge.heatGlow += (1 - forge.heatGlow) * Math.min(1, dt * 6);
  } else {
    tempState.value = Math.max(0, tempState.value - (airBladder.pumping ? 6 : 2.8) * dt);
    forge.heatGlow += (0.45 - forge.heatGlow) * Math.min(1, dt * 3);
  }

  if (nearForge2) {
    tempState.value2 = Math.min(100, tempState.value2 + (keys.pump ? 22 : 12) * dt);
    forge2.heatGlow += (1 - forge2.heatGlow) * Math.min(1, dt * 6);
  } else {
    tempState.value2 = Math.max(0, tempState.value2 - (airBladder2.pumping ? 6 : 2.8) * dt);
    forge2.heatGlow += (0.45 - forge2.heatGlow) * Math.min(1, dt * 3);
  }

  // Heat equalization across the connecting thermal pipe
  const tempDiff = tempState.value - tempState.value2;
  const heatTransfer = tempDiff * Math.min(1, dt * 0.45);
  tempState.value = Math.max(0, Math.min(100, tempState.value - heatTransfer));
  tempState.value2 = Math.max(0, Math.min(100, tempState.value2 + heatTransfer));

  // Spawn rising forge embers from both forges
  if (Math.random() < dt * (nearForge ? 16 : 6)) {
    embers.push({
      x: forge.x + 14 + Math.random() * (forge.w - 28),
      y: forge.y + 38,
      vx: (Math.random() - 0.5) * 18,
      vy: -36 - Math.random() * 42,
      r: 1.5 + Math.random() * 2.2,
      life: 0.65 + Math.random() * 0.45,
      maxLife: 1.1,
    });
  }
  if (Math.random() < dt * (nearForge2 ? 16 : 6)) {
    embers.push({
      x: forge2.x + 14 + Math.random() * (forge2.w - 28),
      y: forge2.y + 38,
      vx: (Math.random() - 0.5) * 18,
      vy: -36 - Math.random() * 42,
      r: 1.5 + Math.random() * 2.2,
      life: 0.65 + Math.random() * 0.45,
      maxLife: 1.1,
    });
  }
  // Phase 13/14: Update rotating pressure valves & apply thermal stability effect
  let unalignedValves = 0;
  for (const v of frostValves) {
    const nearValve = Math.hypot(playerCenterX - v.x, (player.y + player.h / 2) - v.y) < 92;
    if (nearValve && keys.pump) {
      // Smoothly turn valve back toward aligned 0 rad
      v.angle += (0 - v.angle) * Math.min(1, dt * 4.5);
    } else {
      v.angle += v.driftSpeed * dt;
      if (v.angle > Math.PI) v.angle -= Math.PI * 2;
      if (v.angle < -Math.PI) v.angle += Math.PI * 2;
    }
    if (Math.abs(v.angle) >= 0.45) {
      unalignedValves++;
    }
  }
  if (unalignedValves > 0) {
    const extraCool = unalignedValves * 0.9 * dt;
    tempState.value = Math.max(0, tempState.value - extraCool);
    tempState.value2 = Math.max(0, tempState.value2 - extraCool);
  }

  // Phase 16: Update air pressure leaks & repair
  if (!frozenDoor.unlocked && !roomCleared) {
    leakTimer -= dt;
    if (leakTimer <= 0) {
      leakTimer = 9;
      const closed = airLeaks.find((l) => !l.active);
      if (closed) closed.active = true;
    }
  }
  for (const leak of airLeaks) {
    if (!leak.active) continue;
    // Drain pressure while leak is active
    airBladder.pressure = Math.max(0, airBladder.pressure - dt * 0.045);
    airBladder2.pressure = Math.max(0, airBladder2.pressure - dt * 0.045);
    // Emit hissing air puff
    if (Math.random() < dt * 10) {
      airBlasts.push({
        x: leak.x + (Math.random() - 0.5) * 6,
        y: leak.y - 4,
        vx: (Math.random() - 0.5) * 35,
        vy: -55 - Math.random() * 45,
        r: 3 + Math.random() * 3,
        life: 0.35,
        maxLife: 0.35,
      });
    }
    // Player repairs leak with E
    const nearLeak = Math.hypot(playerCenterX - leak.x, playerBottom - WORLD.groundY) < 48;
    if (nearLeak && keys.pump) {
      leak.active = false;
      airBladder.pressure = Math.min(1, airBladder.pressure + 0.18);
      airBladder2.pressure = Math.min(1, airBladder2.pressure + 0.18);
      spawnFrostPuff(leak.x, leak.y, 8);
    }
  }

  // Phase 17: Update moving ice obstacles & player collision
  for (const obs of iceObstacles) {
    obs.y += obs.speed * obs.dir * dt;
    if (obs.y <= obs.minY) {
      obs.y = obs.minY;
      obs.dir = 1;
    } else if (obs.y + obs.h >= obs.maxY) {
      obs.y = obs.maxY - obs.h;
      obs.dir = -1;
    }

    const hit =
      player.x < obs.x + obs.w &&
      player.x + player.w > obs.x &&
      player.y < obs.y + obs.h &&
      player.y + player.h > obs.y;
    if (hit && !roomCleared) {
      player.x = safeSpawn.x;
      player.y = safeSpawn.y - 6;
      player.vx = 0;
      player.vy = 0;
      respawnFlash = 0.35;
      spawnFrostPuff(obs.x + obs.w / 2, obs.y + obs.h / 2, 10);
    }
  }

  // Phase 19: Update frost enemy drone & projectiles
  frostEnemy.x += frostEnemy.speed * frostEnemy.dir * dt;
  if (frostEnemy.x < frostEnemy.minX) {
    frostEnemy.x = frostEnemy.minX;
    frostEnemy.dir = 1;
  } else if (frostEnemy.x > frostEnemy.maxX) {
    frostEnemy.x = frostEnemy.maxX;
    frostEnemy.dir = -1;
  }
  if (!roomCleared) {
    frostEnemy.fireTimer -= dt;
    if (frostEnemy.fireTimer <= 0) {
      frostEnemy.fireTimer = 2.6;
      const dx = (player.x + player.w / 2) - frostEnemy.x;
      const dy = (player.y + player.h / 2) - frostEnemy.y;
      const len = Math.hypot(dx, dy) || 1;
      frostBolts.push({
        x: frostEnemy.x,
        y: frostEnemy.y,
        vx: (dx / len) * 210,
        vy: (dy / len) * 210,
        r: 6,
      });
    }
  }
  for (let i = frostBolts.length - 1; i >= 0; i--) {
    const b = frostBolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 0 || b.x > WORLD.width || b.y < 0 || b.y > WORLD.height) {
      frostBolts.splice(i, 1);
      continue;
    }
    const hitPlayer =
      Math.hypot(b.x - (player.x + player.w / 2), b.y - (player.y + player.h / 2)) < b.r + 16;
    if (hitPlayer && !roomCleared) {
      frostBolts.splice(i, 1);
      player.x = safeSpawn.x;
      player.y = safeSpawn.y - 6;
      player.vx = 0;
      player.vy = 0;
      respawnFlash = 0.35;
      spawnFrostPuff(b.x, b.y, 10);
    }
  }

  // Phase 20: Update five connected hearths & neighbor heat transfer
  for (let i = 0; i < hearths.length; i++) {
    const h = hearths[i];
    const nearH = Math.hypot(playerCenterX - h.x, (player.y + player.h / 2) - h.y) < 58;
    if (nearH) {
      h.temp = Math.min(100, h.temp + (keys.pump ? 24 : 11) * dt);
    } else {
      h.temp = Math.max(0, h.temp - 1.4 * dt);
    }
    if (i < hearths.length - 1) {
      const next = hearths[i + 1];
      const d = (h.temp - next.temp) * Math.min(1, dt * 0.35);
      h.temp -= d;
      next.temp += d;
    }
  }

  // Phase 22: Frost Guardian Boss update & bellows blast damage
  if (!boss.defeated) {
    boss.x = 480 + Math.sin(time * 0.9) * 180;
    boss.y = 158 + Math.cos(time * 1.4) * 26;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    if (boss.hitCooldown > 0) boss.hitCooldown = Math.max(0, boss.hitCooldown - dt);

    const distToBoss = Math.hypot(
      player.x + player.w / 2 - boss.x,
      player.y + player.h / 2 - boss.y
    );
    if (keys.pump && distToBoss < 135 && boss.hitCooldown <= 0) {
      boss.hp = Math.max(0, boss.hp - 12);
      boss.hitFlash = 0.18;
      boss.hitCooldown = 0.25;
      spawnFrostPuff(boss.x, boss.y, 10);
      if (boss.hp <= 0) {
        boss.defeated = true;
        spawnFrostPuff(boss.x, boss.y, 24);
      }
    }
  }

  // Phase 23: Update six air bladders
  for (const sb of sixBladders) {
    const nearSB = Math.abs(playerCenterX - sb.x) < 42 && Math.abs(playerBottom - WORLD.groundY) < 28;
    if (nearSB && keys.pump) {
      sb.p = Math.min(1, sb.p + dt * 0.85);
    } else if (!roomCleared && sb.p > 0) {
      sb.p = Math.max(0, sb.p - dt * 0.018);
    }
  }

  // Phase 27: Main Reactor restoration
  if (!reactor.restored) {
    const nearReactor = Math.hypot(playerCenterX - reactor.x, playerBottom - WORLD.groundY) < 95;
    if ((nearReactor && keys.pump) || boss.defeated) {
      reactor.charge = Math.min(1, reactor.charge + dt * (boss.defeated ? 0.35 : 0.45));
      if (reactor.charge >= 1) {
        reactor.restored = true;
        spawnFrostPuff(reactor.x, reactor.y, 28);
      }
    }
  }

  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.life -= dt;
    if (e.life <= 0) embers.splice(i, 1);
  }
}

function drawBackground(time) {
  // Deep vault gradient
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  bg.addColorStop(0, "#07131f");
  bg.addColorStop(0.55, "#0d2436");
  bg.addColorStop(1, "#0a1c2b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Subtle recessed back wall panels
  ctx.fillStyle = "#102b40";
  ctx.strokeStyle = "rgba(110, 210, 240, 0.14)";
  ctx.lineWidth = 1.5;

  const ribPositions = [110, 290, 480, 670, 850];
  for (const rx of ribPositions) {
    // Structural vault rib
    ctx.fillStyle = "#0b1e2e";
    ctx.fillRect(rx - 22, 0, 44, WORLD.groundY);
    ctx.strokeRect(rx - 22, 0, 44, WORLD.groundY);

    // Thin vertical frost highlight
    ctx.fillStyle = "rgba(95, 231, 255, 0.10)";
    ctx.fillRect(rx - 2, 0, 4, WORLD.groundY);
  }

  // Cryogenic storage windows / tanks between ribs
  const tanks = [200, 385, 575, 760];
  for (let i = 0; i < tanks.length; i++) {
    const tx = tanks[i];
    const tw = 96;
    const th = 220;
    const ty = 135;

    ctx.fillStyle = "#071622";
    ctx.fillRect(tx - tw / 2, ty, tw, th);
    ctx.strokeStyle = "rgba(95, 231, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - tw / 2, ty, tw, th);

    // Soft pulsing cyan glow inside chamber
    const pulse = 0.16 + Math.sin(time * 1.4 + i * 1.2) * 0.05;
    const tankGlow = ctx.createLinearGradient(0, ty, 0, ty + th);
    tankGlow.addColorStop(0, `rgba(95, 231, 255, ${pulse * 0.5})`);
    tankGlow.addColorStop(0.6, `rgba(95, 231, 255, ${pulse})`);
    tankGlow.addColorStop(1, `rgba(40, 140, 190, ${pulse * 0.35})`);
    ctx.fillStyle = tankGlow;
    ctx.fillRect(tx - tw / 2 + 6, ty + 6, tw - 12, th - 12);

    // Frosted horizontal bars
    ctx.fillStyle = "rgba(210, 245, 255, 0.12)";
    ctx.fillRect(tx - tw / 2 + 12, ty + 48, tw - 24, 3);
    ctx.fillRect(tx - tw / 2 + 12, ty + 112, tw - 24, 3);
    ctx.fillRect(tx - tw / 2 + 12, ty + 172, tw - 24, 3);
  }

  // Overhead cryo ceiling beam & warning lights
  ctx.fillStyle = "#091724";
  ctx.fillRect(0, 0, WORLD.width, 46);
  ctx.fillStyle = "#193e57";
  ctx.fillRect(0, 44, WORLD.width, 4);

  for (const lx of [160, 480, 800]) {
    const lampGlow = ctx.createRadialGradient(lx, 48, 2, lx, 120, 150);
    lampGlow.addColorStop(0, "rgba(130, 238, 255, 0.25)");
    lampGlow.addColorStop(1, "rgba(130, 238, 255, 0)");
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lx, 90, 150, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#9ef2ff";
    ctx.fillRect(lx - 18, 42, 36, 5);
  }

  // Left & right armored vault walls
  ctx.fillStyle = "#0c1f30";
  ctx.fillRect(0, 0, WORLD.wallPadding, WORLD.groundY);
  ctx.fillRect(WORLD.width - WORLD.wallPadding, 0, WORLD.wallPadding, WORLD.groundY);
  ctx.fillStyle = "#265573";
  ctx.fillRect(WORLD.wallPadding - 3, 0, 3, WORLD.groundY);
  ctx.fillRect(WORLD.width - WORLD.wallPadding, 0, 3, WORLD.groundY);

  // Cryogenic floor deck
  const floorGrad = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.height);
  floorGrad.addColorStop(0, "#1c3f57");
  floorGrad.addColorStop(0.16, "#10283a");
  floorGrad.addColorStop(1, "#07131d");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);

  // Top ice-rim highlight on ground
  ctx.fillStyle = "#6ce8ff";
  ctx.fillRect(0, WORLD.groundY, WORLD.width, 3);

  // Floor grating segments & coolant strip
  ctx.strokeStyle = "rgba(95, 231, 255, 0.16)";
  ctx.lineWidth = 2;
  for (let gx = 40; gx < WORLD.width; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, WORLD.groundY + 3);
    ctx.lineTo(gx - 18, WORLD.height);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(95, 231, 255, 0.28)";
  ctx.fillRect(WORLD.wallPadding, WORLD.groundY + 22, WORLD.width - WORLD.wallPadding * 2, 5);

  // Ambient frost motes
  ctx.fillStyle = "rgba(205, 245, 255, 0.65)";
  for (const mote of frostMotes) {
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft floor mist layer
  const mist = ctx.createLinearGradient(0, WORLD.groundY - 40, 0, WORLD.groundY);
  mist.addColorStop(0, "rgba(155, 235, 255, 0)");
  mist.addColorStop(1, "rgba(155, 235, 255, 0.14)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, WORLD.groundY - 40, WORLD.width, 40);

  // Cryo-chasm gaps carved into the floor deck
  for (const gap of floorGaps) {
    const gapGrad = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.height);
    gapGrad.addColorStop(0, "#030a12");
    gapGrad.addColorStop(1, "#010408");
    ctx.fillStyle = gapGrad;
    ctx.fillRect(gap.x, WORLD.groundY, gap.w, WORLD.height - WORLD.groundY);

    // Rising cold warning glow
    const glow = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.height);
    glow.addColorStop(0, "rgba(95, 231, 255, 0.08)");
    glow.addColorStop(1, "rgba(95, 231, 255, 0.22)");
    ctx.fillStyle = glow;
    ctx.fillRect(gap.x, WORLD.groundY, gap.w, WORLD.height - WORLD.groundY);

    // Icy rim walls on left/right edges of gap
    ctx.fillStyle = "#6ce8ff";
    ctx.fillRect(gap.x - 2, WORLD.groundY, 3, WORLD.height - WORLD.groundY);
    ctx.fillRect(gap.x + gap.w - 1, WORLD.groundY, 3, WORLD.height - WORLD.groundY);
  }
}

function drawSingleForge(f, time, offset) {
  const pulse = 0.8 + Math.sin(time * 5.2 + offset) * 0.15;

  const glow = ctx.createRadialGradient(f.x + f.w / 2, f.y + 42, 8, f.x + f.w / 2, f.y + 42, 115);
  glow.addColorStop(0, `rgba(255, 145, 55, ${0.38 * pulse})`);
  glow.addColorStop(1, "rgba(255, 110, 30, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(f.x + f.w / 2, f.y + 42, 115, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1b2833";
  ctx.fillRect(f.x, f.y, f.w, f.h);
  ctx.strokeStyle = "#485e70";
  ctx.lineWidth = 2;
  ctx.strokeRect(f.x, f.y, f.w, f.h);

  ctx.fillStyle = "#142029";
  ctx.fillRect(f.x + 14, f.y - 16, f.w - 28, 16);

  const fireGrad = ctx.createLinearGradient(0, f.y + 26, 0, f.y + f.h - 4);
  fireGrad.addColorStop(0, "#ffe066");
  fireGrad.addColorStop(0.45, "#ff7b29");
  fireGrad.addColorStop(1, "#a8240c");
  ctx.fillStyle = fireGrad;
  ctx.beginPath();
  ctx.roundRect(f.x + 10, f.y + 28, f.w - 20, f.h - 32, [12, 12, 0, 0]);
  ctx.fill();
}

function drawForge(time) {
  // Thermal connecting pipe running along the lower floor between Forge A and Forge B
  const balanced =
    Math.abs(tempState.value - tempState.value2) <= 12 &&
    tempState.value >= tempState.minOptimal &&
    tempState.value <= tempState.maxOptimal;
  ctx.strokeStyle = balanced ? "#ffaa44" : "rgba(255, 130, 50, 0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(forge.x + forge.w, WORLD.groundY - 4);
  ctx.lineTo(forge2.x, WORLD.groundY - 4);
  ctx.stroke();

  drawSingleForge(forge, time, 0);
  drawSingleForge(forge2, time, 1.8);

  // Rising embers
  for (const e of embers) {
    const alpha = Math.max(0, e.life / e.maxLife);
    ctx.fillStyle = `rgba(255, 195, 95, ${alpha})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTempMeter() {
  const x = 48;
  const y = 62;
  const w = 186;
  const h = 11;

  // Panel backing
  ctx.fillStyle = "rgba(7, 19, 30, 0.82)";
  ctx.fillRect(x - 10, y - 22, w + 20, 66);
  ctx.strokeStyle = "rgba(95, 231, 255, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 10, y - 22, w + 20, 66);

  const balanced =
    Math.abs(tempState.value - tempState.value2) <= 12 &&
    tempState.value >= tempState.minOptimal &&
    tempState.value <= tempState.maxOptimal &&
    tempState.value2 >= tempState.minOptimal &&
    tempState.value2 <= tempState.maxOptimal;

  ctx.font = "700 10px Segoe UI, sans-serif";
  ctx.fillStyle = "#d8f4ff";
  ctx.fillText("FORGES A / B", x, y - 8);
  ctx.textAlign = "right";
  ctx.fillStyle = balanced ? "#5cffb0" : "#ffaa44";
  ctx.fillText(balanced ? "BALANCED" : "UNBALANCED", x + w, y - 8);
  ctx.textAlign = "left";

  const drawBar = (val, barY) => {
    const isCold = val < tempState.minOptimal;
    const isHot = val > tempState.maxOptimal;
    const color = isCold ? "#6ce8ff" : isHot ? "#ff6b5a" : "#5cffb0";
    ctx.fillStyle = "#0e2233";
    ctx.fillRect(x, barY, w, h);
    const optX = x + (tempState.minOptimal / 100) * w;
    const optW = ((tempState.maxOptimal - tempState.minOptimal) / 100) * w;
    ctx.fillStyle = "rgba(92, 255, 176, 0.18)";
    ctx.fillRect(optX, barY, optW, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, barY + 2, (val / 100) * w, h - 4);
  };

  drawBar(tempState.value, y);
  drawBar(tempState.value2, y + 18);

  const alignedCount = frostValves.filter((v) => Math.abs(v.angle) < 0.45).length;
  ctx.font = "700 9px Segoe UI, sans-serif";
  ctx.fillStyle = alignedCount === frostValves.length ? "#5cffb0" : "#ffaa44";
  ctx.fillText(`VALVES: ${alignedCount}/${frostValves.length} OK`, x, y + 40);

  const activeSwitches =
    (pressureSwitch.pressed && !pressureSwitch.disabled ? 1 : 0) +
    (pressureSwitch2.pressed && !pressureSwitch2.disabled ? 1 : 0);
  ctx.fillStyle = activeSwitches === 2 ? "#5cffb0" : "#d4a6ff";
  ctx.textAlign = "right";
  ctx.fillText(`SW: ${activeSwitches}/2`, x + w, y + 40);
  ctx.textAlign = "left";
}

function drawFrostValves() {
  for (const v of frostValves) {
    const aligned = Math.abs(v.angle) < 0.45;
    const r = 24;

    // Target alignment arc at top
    ctx.strokeStyle = "rgba(92, 255, 176, 0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(v.x, v.y, r + 6, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.stroke();

    // Rotating wheel
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);

    ctx.strokeStyle = aligned ? "#5cffb0" : "#5fe7ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Spokes
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }

    // Pointer marker at top of wheel
    ctx.fillStyle = aligned ? "#5cffb0" : "#ffaa44";
    ctx.beginPath();
    ctx.arc(0, -r, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Valve label
    ctx.fillStyle = aligned ? "#5cffb0" : "#d8f4ff";
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(aligned ? `${v.label} OK` : `${v.label} DRIFT`, v.x, v.y + r + 18);
    ctx.textAlign = "left";
  }
}

function drawRoom() {
  // Entrance bulkhead door (left)
  ctx.fillStyle = "#10283a";
  ctx.fillRect(WORLD.wallPadding, WORLD.groundY - 108, 46, 108);
  ctx.strokeStyle = "#3a88a8";
  ctx.lineWidth = 2;
  ctx.strokeRect(WORLD.wallPadding, WORLD.groundY - 108, 46, 108);
  ctx.fillStyle = "rgba(95, 231, 255, 0.2)";
  ctx.fillRect(WORLD.wallPadding + 8, WORLD.groundY - 94, 30, 12);

  // Conduit pipes connecting air bladder & pressure switch to frozen door
  const pipeLitBladder = airBladder.pressure >= 0.99 ? "#5fe7ff" : "#1f4d66";
  const pipeLitSwitch = pressureSwitch.pressed ? "#5fe7ff" : "#1f4d66";

  // Bladder -> Door conduit
  ctx.strokeStyle = pipeLitBladder;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(airBladder.x + airBladder.w, WORLD.groundY - 12);
  ctx.lineTo(frozenDoor.x + 26, WORLD.groundY - 12);
  ctx.lineTo(frozenDoor.x + 26, frozenDoor.y + frozenDoor.h);
  ctx.stroke();

  // Switch -> Door conduit
  ctx.strokeStyle = pipeLitSwitch;
  ctx.beginPath();
  ctx.moveTo(pressureSwitch.x + pressureSwitch.w, 312 + 9);
  ctx.lineTo(frozenDoor.x + 12, 312 + 9);
  ctx.lineTo(frozenDoor.x + 12, frozenDoor.y + frozenDoor.h);
  ctx.stroke();

  // Frozen airlock exit door on upper right deck
  const doorX = frozenDoor.x;
  const doorY = frozenDoor.y;
  ctx.fillStyle = "#040c14";
  ctx.fillRect(doorX, doorY, frozenDoor.w, frozenDoor.h);

  // Inner warm exit glow when unlocked
  if (frozenDoor.openAmount > 0.05) {
    ctx.fillStyle = `rgba(95, 231, 255, ${0.22 + frozenDoor.openAmount * 0.45})`;
    ctx.fillRect(doorX + 4, doorY + 4, frozenDoor.w - 8, frozenDoor.h - 4);
  }

  // Sliding door panel
  const slideOffset = frozenDoor.openAmount * (frozenDoor.h - 10);
  ctx.fillStyle = frozenDoor.unlocked ? "#1a4e6b" : "#163c54";
  ctx.fillRect(doorX + 2, doorY - slideOffset, frozenDoor.w - 4, frozenDoor.h);
  ctx.strokeStyle = frozenDoor.unlocked ? "#7ef0ff" : "#5fb7d4";
  ctx.lineWidth = 2;
  ctx.strokeRect(doorX, doorY, frozenDoor.w, frozenDoor.h);

  // Ice crystals sealing the door while frozen
  if (!frozenDoor.unlocked) {
    ctx.fillStyle = "rgba(190, 245, 255, 0.42)";
    ctx.beginPath();
    ctx.moveTo(doorX + 6, doorY + 18);
    ctx.lineTo(doorX + 24, doorY + 46);
    ctx.lineTo(doorX + 10, doorY + 72);
    ctx.lineTo(doorX + 44, doorY + 54);
    ctx.lineTo(doorX + 46, doorY + 86);
    ctx.lineTo(doorX + 6, doorY + 86);
    ctx.closePath();
    ctx.fill();
  }

  // Status indicator light above door
  ctx.fillStyle = frozenDoor.unlocked ? "#5cffb0" : "#ff6b7a";
  ctx.beginPath();
  ctx.arc(doorX + frozenDoor.w / 2, doorY - 12, 5, 0, Math.PI * 2);
  ctx.fill();

  // Pressure switch 1 on mid catwalk
  const swDrop = pressureSwitch.pressAmount * 7;
  ctx.fillStyle = pressureSwitch.disabled ? "#b066ff" : pressureSwitch.pressed ? "#5cffb0" : "#ffaa44";
  ctx.fillRect(pressureSwitch.x, pressureSwitch.y + swDrop, pressureSwitch.w, pressureSwitch.h - swDrop);
  ctx.strokeStyle = "#0b1e2e";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pressureSwitch.x, pressureSwitch.y + swDrop, pressureSwitch.w, pressureSwitch.h - swDrop);
  ctx.fillStyle = pressureSwitch.disabled ? "#d4a6ff" : pressureSwitch.pressed ? "#5cffb0" : "#d8f4ff";
  ctx.font = "700 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    pressureSwitch.disabled ? "SW-1 [EMP]" : "SW-1",
    pressureSwitch.x + pressureSwitch.w / 2,
    pressureSwitch.y - 6
  );

  // Pressure switch 2 on mid-right ice platform
  const sw2Drop = pressureSwitch2.pressAmount * 7;
  ctx.fillStyle = pressureSwitch2.disabled ? "#b066ff" : pressureSwitch2.pressed ? "#5cffb0" : "#ffaa44";
  ctx.fillRect(pressureSwitch2.x, pressureSwitch2.y + sw2Drop, pressureSwitch2.w, pressureSwitch2.h - sw2Drop);
  ctx.strokeStyle = "#0b1e2e";
  ctx.strokeRect(pressureSwitch2.x, pressureSwitch2.y + sw2Drop, pressureSwitch2.w, pressureSwitch2.h - sw2Drop);
  ctx.fillStyle = pressureSwitch2.disabled ? "#d4a6ff" : pressureSwitch2.pressed ? "#5cffb0" : "#d8f4ff";
  ctx.fillText(
    pressureSwitch2.disabled ? "SW-2 [EMP]" : "SW-2",
    pressureSwitch2.x + pressureSwitch2.w / 2,
    pressureSwitch2.y - 6
  );
  ctx.textAlign = "left";

  // Conduit line from SW-2 to exit gate
  ctx.strokeStyle = pressureSwitch2.pressed ? "#5fe7ff" : "#1f4d66";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pressureSwitch2.x + pressureSwitch2.w, 368 + 9);
  ctx.lineTo(frozenDoor.x + 40, 368 + 9);
  ctx.lineTo(frozenDoor.x + 40, frozenDoor.y + frozenDoor.h);
  ctx.stroke();

  // Connected pipe between the two air bladders
  const linkPressure = Math.max(airBladder.pressure, airBladder2.pressure);
  ctx.strokeStyle = linkPressure >= 0.99 ? "#5cffb0" : linkPressure > 0.15 ? "#5fe7ff" : "#1f4d66";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(airBladder2.x + airBladder2.w, WORLD.groundY - 12);
  ctx.lineTo(airBladder.x, WORLD.groundY - 12);
  ctx.stroke();

  // Draw active air pressure leaks
  for (const leak of airLeaks) {
    if (!leak.active) continue;
    ctx.fillStyle = "#ff6b5a";
    ctx.beginPath();
    ctx.arc(leak.x, leak.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffd6cf";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("E: REPAIR", leak.x, leak.y - 14);
    ctx.textAlign = "left";
  }

  // Helper to draw a single air bladder
  const drawBladder = (b, label) => {
    const inflate = b.pressure * 16;
    ctx.fillStyle = "#16384d";
    ctx.fillRect(b.x - 6, WORLD.groundY - 10, b.w + 12, 10);

    const bladderGrad = ctx.createRadialGradient(
      b.x + b.w / 2,
      WORLD.groundY - 16 - inflate * 0.5,
      6,
      b.x + b.w / 2,
      WORLD.groundY - 12,
      b.w * 0.65
    );
    bladderGrad.addColorStop(0, b.pressure >= 0.99 ? "#7ef0ff" : "#3fa7c9");
    bladderGrad.addColorStop(1, "#164661");
    ctx.fillStyle = bladderGrad;
    ctx.beginPath();
    ctx.ellipse(b.x + b.w / 2, WORLD.groundY - 10, b.w / 2, 18 + inflate, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = b.pressure >= 0.99 ? "#aef7ff" : "#4ec0e0";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pressure bar
    ctx.fillStyle = "rgba(8, 22, 34, 0.78)";
    ctx.fillRect(b.x + 8, WORLD.groundY - 56 - inflate, b.w - 16, 8);
    ctx.fillStyle = b.pressure >= 0.99 ? "#5cffb0" : "#5fe7ff";
    ctx.fillRect(b.x + 9, WORLD.groundY - 55 - inflate, (b.w - 18) * b.pressure, 6);

    if (b.pressure < 0.99) {
      ctx.fillStyle = "rgba(216, 244, 255, 0.8)";
      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, b.x + b.w / 2, WORLD.groundY - 64 - inflate);
      ctx.textAlign = "left";
    }
  };

  drawBladder(airBladder2, "HOLD E · PUMP A");
  drawBladder(airBladder, "HOLD E · PUMP B");

  // Room platforms
  for (const plat of platforms) {
    if (plat.type === "crate") {
      ctx.fillStyle = "#18374d";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.strokeStyle = "#4fa4c4";
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

      // Cross brace
      ctx.strokeStyle = "rgba(95, 231, 255, 0.28)";
      ctx.beginPath();
      ctx.moveTo(plat.x + 8, plat.y + 8);
      ctx.lineTo(plat.x + plat.w - 8, plat.y + plat.h - 8);
      ctx.moveTo(plat.x + plat.w - 8, plat.y + 8);
      ctx.lineTo(plat.x + 8, plat.y + plat.h - 8);
      ctx.stroke();

      // Frost top rim
      ctx.fillStyle = "#7ef0ff";
      ctx.fillRect(plat.x, plat.y, plat.w, 3);
    } else if (plat.type === "ice") {
      if (plat.broken) {
        // Faint regenerating outline
        ctx.strokeStyle = "rgba(126, 240, 255, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        ctx.setLineDash([]);
        continue;
      }

      const crackRatio = Math.min(1, plat.crackTimer / 0.85);
      const shakeX = crackRatio > 0 ? (Math.random() - 0.5) * 4 * crackRatio : 0;
      const px = plat.x + shakeX;

      // Glossy translucent ice platform with icicles
      const iceGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      iceGrad.addColorStop(0, crackRatio > 0.5 ? "#e6fcff" : "#b8f7ff");
      iceGrad.addColorStop(0.45, "#59c6e8");
      iceGrad.addColorStop(1, "#1e6e94");
      ctx.fillStyle = iceGrad;
      ctx.fillRect(px, plat.y, plat.w, plat.h);
      ctx.strokeStyle = "#dffbff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, plat.y, plat.w, plat.h);

      // Fracture lines as ice breaks
      if (crackRatio > 0.05) {
        ctx.strokeStyle = `rgba(10, 42, 64, ${0.4 + crackRatio * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + plat.w * 0.3, plat.y);
        ctx.lineTo(px + plat.w * 0.38, plat.y + plat.h * 0.6);
        ctx.lineTo(px + plat.w * 0.32, plat.y + plat.h);
        if (crackRatio > 0.35) {
          ctx.moveTo(px + plat.w * 0.68, plat.y);
          ctx.lineTo(px + plat.w * 0.6, plat.y + plat.h * 0.55);
          ctx.lineTo(px + plat.w * 0.72, plat.y + plat.h);
        }
        ctx.stroke();
      }

      // Hanging icicles
      ctx.fillStyle = "rgba(175, 242, 255, 0.72)";
      for (let ix = px + 14; ix < px + plat.w - 14; ix += 26) {
        const drop = 8 + ((Math.floor(ix) * 7) % 10);
        ctx.beginPath();
        ctx.moveTo(ix - 4, plat.y + plat.h);
        ctx.lineTo(ix + 4, plat.y + plat.h);
        ctx.lineTo(ix, plat.y + plat.h + drop);
        ctx.closePath();
        ctx.fill();
      }
    } else if (plat.type === "elevator") {
      // Vertical pneumatic guide rails
      ctx.strokeStyle = "rgba(95, 231, 255, 0.3)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(plat.x + 8, plat.minY);
      ctx.lineTo(plat.x + 8, plat.maxY + plat.h);
      ctx.moveTo(plat.x + plat.w - 8, plat.minY);
      ctx.lineTo(plat.x + plat.w - 8, plat.maxY + plat.h);
      ctx.stroke();

      // Elevator platform
      ctx.fillStyle = "#1c4a63";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.strokeStyle = "#7ef0ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = "#5cffb0";
      ctx.fillRect(plat.x + 4, plat.y, plat.w - 8, 3);
    } else if (plat.type === "moving") {
      // Pneumatic track rail
      ctx.strokeStyle = "rgba(95, 231, 255, 0.35)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(plat.startX, plat.y + plat.h / 2);
      ctx.lineTo(plat.endX + plat.w, plat.y + plat.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving platform body
      ctx.fillStyle = "#1c4a63";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.strokeStyle = "#7ef0ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

      // Glowing pneumatic rim
      ctx.fillStyle = "#5cffb0";
      ctx.fillRect(plat.x + 4, plat.y, plat.w - 8, 3);
    } else {
      // Metal cryogenic catwalk / observation deck
      ctx.fillStyle = "#17364d";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.strokeStyle = "#2f7494";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

      // Glowing icy top edge
      ctx.fillStyle = "#6ce8ff";
      ctx.fillRect(plat.x, plat.y, plat.w, 3);

      // Under-support struts
      ctx.fillStyle = "rgba(120, 220, 250, 0.2)";
      for (let sx = plat.x + 16; sx < plat.x + plat.w - 12; sx += 26) {
        ctx.fillRect(sx, plat.y + 6, 8, plat.h - 9);
      }
    }
  }
}

function drawReactor(time) {
  const pulse = 0.75 + Math.sin(time * 4.5) * 0.25;
  const r = 20 + reactor.charge * 10;

  // Reactor core glow
  const glow = ctx.createRadialGradient(reactor.x, reactor.y, 4, reactor.x, reactor.y, r * 2.6);
  glow.addColorStop(
    0,
    reactor.restored
      ? `rgba(92, 255, 176, ${0.55 * pulse})`
      : `rgba(95, 231, 255, ${0.35 * pulse})`
  );
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(reactor.x, reactor.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Outer ring
  ctx.strokeStyle = reactor.restored ? "#5cffb0" : "#5fe7ff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(reactor.x, reactor.y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Charge arc
  ctx.strokeStyle = "#ffe066";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(
    reactor.x,
    reactor.y,
    r + 7,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * reactor.charge
  );
  ctx.stroke();

  // Final Victory Screen overlay
  if (reactor.restored) {
    ctx.fillStyle = "rgba(4, 14, 24, 0.86)";
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    ctx.strokeStyle = "#5cffb0";
    ctx.lineWidth = 3;
    ctx.strokeRect(WORLD.width / 2 - 260, WORLD.height / 2 - 90, 520, 180);

    ctx.fillStyle = "#5cffb0";
    ctx.font = "700 32px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("VICTORY!", WORLD.width / 2, WORLD.height / 2 - 24);
    ctx.fillStyle = "#d8f4ff";
    ctx.font = "700 18px Segoe UI, sans-serif";
    ctx.fillText("MAIN REACTOR RESTORED", WORLD.width / 2, WORLD.height / 2 + 12);
    ctx.fillStyle = "#7ef0ff";
    ctx.font = "500 13px Segoe UI, sans-serif";
    ctx.fillText(
      "Cryo Bellows Complete · Press R to play again",
      WORLD.width / 2,
      WORLD.height / 2 + 50
    );
    ctx.textAlign = "left";
  }
}

function drawFrozenBarriers() {
  for (const fb of frozenBarriers) {
    const grad = ctx.createLinearGradient(fb.x, fb.y, fb.x + fb.w, fb.y);
    grad.addColorStop(0, "rgba(184, 247, 255, 0.85)");
    grad.addColorStop(0.5, "rgba(75, 185, 224, 0.72)");
    grad.addColorStop(1, "rgba(184, 247, 255, 0.85)");
    ctx.fillStyle = grad;
    ctx.fillRect(fb.x, fb.y, fb.w, fb.h);
    ctx.strokeStyle = "#dffbff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(fb.x, fb.y, fb.w, fb.h);
  }
}

function drawSixBladders() {
  for (const sb of sixBladders) {
    const full = sb.p >= 0.99;
    const h = 10 + sb.p * 18;
    ctx.fillStyle = full ? "#5cffb0" : "#3fa7c9";
    ctx.beginPath();
    ctx.roundRect(sb.x - 16, WORLD.groundY - h, 32, h, [10, 10, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = full ? "#aef7ff" : "#5fe7ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#d8f4ff";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sb.label, sb.x, WORLD.groundY + 14);
    ctx.textAlign = "left";
  }
}

function drawBoss(time) {
  if (boss.defeated) {
    ctx.fillStyle = "rgba(6, 18, 28, 0.78)";
    ctx.fillRect(WORLD.width / 2 - 210, 56, 420, 60);
    ctx.strokeStyle = "#5cffb0";
    ctx.lineWidth = 2;
    ctx.strokeRect(WORLD.width / 2 - 210, 56, 420, 60);
    ctx.fillStyle = "#5cffb0";
    ctx.font = "700 18px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FINAL FROST BOSS DEFEATED!", WORLD.width / 2, 84);
    ctx.fillStyle = "#d8f4ff";
    ctx.font = "500 12px Segoe UI, sans-serif";
    ctx.fillText("Press R to play again", WORLD.width / 2, 104);
    ctx.textAlign = "left";
    return;
  }

  // Boss HP bar at top center
  const bw = 240;
  const bx = WORLD.width / 2 - bw / 2;
  const by = 60;
  ctx.fillStyle = "rgba(7, 19, 30, 0.85)";
  ctx.fillRect(bx - 6, by - 14, bw + 12, 30);
  ctx.strokeStyle = "rgba(126, 240, 255, 0.45)";
  ctx.strokeRect(bx - 6, by - 14, bw + 12, 30);
  ctx.fillStyle = "#d8f4ff";
  ctx.font = "700 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FINAL FROST BOSS · CRYO SOVEREIGN", WORLD.width / 2, by - 3);
  ctx.fillStyle = "#162938";
  ctx.fillRect(bx, by + 2, bw, 8);
  ctx.fillStyle = "#ff5f7e";
  ctx.fillRect(bx, by + 2, bw * (boss.hp / boss.maxHp), 8);

  // Boss glowing body
  const glow = ctx.createRadialGradient(boss.x, boss.y, 6, boss.x, boss.y, boss.r + 22);
  glow.addColorStop(0, "rgba(126, 240, 255, 0.4)");
  glow.addColorStop(1, "rgba(126, 240, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.r + 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = boss.hitFlash > 0 ? "#ffffff" : "#183e5c";
  ctx.strokeStyle = "#8af4ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let s = 0; s < 6; s++) {
    const a = time * 0.8 + (s * Math.PI) / 3;
    const px = boss.x + Math.cos(a) * boss.r;
    const py = boss.y + Math.sin(a) * boss.r;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Boss eye
  ctx.fillStyle = "#ff5f7e";
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "left";
}

function drawHearths(time) {
  // Connecting thermal conduit linking H1 -> H2 -> H3 -> H4 -> H5
  ctx.strokeStyle = "rgba(255, 145, 55, 0.35)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < hearths.length; i++) {
    const h = hearths[i];
    if (i === 0) ctx.moveTo(h.x, h.y + 10);
    else ctx.lineTo(h.x, h.y + 10);
  }
  ctx.stroke();

  for (let i = 0; i < hearths.length; i++) {
    const h = hearths[i];
    const ok = h.temp >= 40 && h.temp <= 70;
    const cold = h.temp < 40;
    const color = ok ? "#5cffb0" : cold ? "#6ce8ff" : "#ff6b5a";
    const pulse = 0.75 + Math.sin(time * 6 + i) * 0.25;

    // Hearth brazier
    ctx.fillStyle = "#1b2833";
    ctx.fillRect(h.x - 10, h.y, 20, 22);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(h.x - 10, h.y, 20, 22);

    // Inner flame glow
    ctx.fillStyle = color;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(h.x, h.y + 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#d8f4ff";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(h.label, h.x, h.y - 5);
    ctx.textAlign = "left";
  }

  // Compact HUD readout on top-right
  const hx = WORLD.width - 216;
  const hy = 58;
  const allBalanced = hearths.every((h) => h.temp >= 40 && h.temp <= 70);
  ctx.fillStyle = "rgba(7, 19, 30, 0.84)";
  ctx.fillRect(hx - 8, hy - 14, 174, 42);
  ctx.strokeStyle = allBalanced ? "#5cffb0" : "rgba(255, 165, 80, 0.45)";
  ctx.strokeRect(hx - 8, hy - 14, 174, 42);
  ctx.font = "700 9px Segoe UI, sans-serif";
  ctx.fillStyle = allBalanced ? "#5cffb0" : "#ffaa44";
  ctx.fillText(allBalanced ? "5 FORGES: BALANCED" : "5 FORGES: BALANCE", hx, hy - 2);
  hearths.forEach((h, idx) => {
    const ok = h.temp >= 40 && h.temp <= 70;
    ctx.fillStyle = ok ? "#5cffb0" : h.temp < 40 ? "#6ce8ff" : "#ff6b5a";
    ctx.fillText(`${h.label}:${Math.round(h.temp)}`, hx + idx * 33, hy + 16);
  });
}

function drawFrostEnemy(time) {
  const bob = Math.sin(time * 4) * 5;
  const ex = frostEnemy.x;
  const ey = frostEnemy.y + bob;

  // Aura
  ctx.fillStyle = "rgba(120, 210, 255, 0.22)";
  ctx.beginPath();
  ctx.arc(ex, ey, frostEnemy.r + 10, 0, Math.PI * 2);
  ctx.fill();

  // Diamond cryo drone body
  ctx.fillStyle = "#193e5c";
  ctx.strokeStyle = "#8af4ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ex, ey - frostEnemy.r);
  ctx.lineTo(ex + frostEnemy.r, ey);
  ctx.lineTo(ex, ey + frostEnemy.r);
  ctx.lineTo(ex - frostEnemy.r, ey);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing hostile eye
  ctx.fillStyle = "#ff5f7e";
  ctx.beginPath();
  ctx.arc(ex, ey, 6, 0, Math.PI * 2);
  ctx.fill();

  // Frost bolts
  for (const b of frostBolts) {
    ctx.fillStyle = "#b8f7ff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff5f7e";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawIceObstacles() {
  // Floor ice hazard spikes
  const spikeX = [208, 222, 540, 554, 568];
  ctx.fillStyle = "#b8f7ff";
  ctx.strokeStyle = "#48b6db";
  ctx.lineWidth = 1;
  for (const sx of spikeX) {
    ctx.beginPath();
    ctx.moveTo(sx - 6, WORLD.groundY);
    ctx.lineTo(sx + 6, WORLD.groundY);
    ctx.lineTo(sx, WORLD.groundY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  for (const obs of iceObstacles) {
    const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
    grad.addColorStop(0, "#d9fbff");
    grad.addColorStop(0.5, "#67d1f0");
    grad.addColorStop(1, "#1e6e94");
    ctx.fillStyle = grad;
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

    // Bottom spike tip
    ctx.fillStyle = "#b8f7ff";
    ctx.beginPath();
    ctx.moveTo(obs.x + 2, obs.y + obs.h);
    ctx.lineTo(obs.x + obs.w - 2, obs.y + obs.h);
    ctx.lineTo(obs.x + obs.w / 2, obs.y + obs.h + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawParticles() {
  for (const p of dustParticles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(210, 248, 255, ${alpha * 0.75})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const b of airBlasts) {
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.strokeStyle = `rgba(126, 240, 255, ${alpha * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (empState.waveActive) {
    const alpha = Math.max(0, 1 - empState.waveRadius / (WORLD.width * 1.15));
    ctx.strokeStyle = `rgba(186, 118, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 6 * alpha + 2;
    ctx.beginPath();
    ctx.arc(empState.originX, empState.originY, empState.waveRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(160, 90, 255, ${alpha * 0.12})`;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  if (respawnFlash > 0) {
    ctx.fillStyle = `rgba(126, 240, 255, ${respawnFlash * 0.6})`;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  if (roomCleared) {
    ctx.fillStyle = "rgba(6, 18, 28, 0.72)";
    ctx.fillRect(WORLD.width / 2 - 200, WORLD.height / 2 - 44, 400, 88);
    ctx.strokeStyle = "#5cffb0";
    ctx.lineWidth = 2;
    ctx.strokeRect(WORLD.width / 2 - 200, WORLD.height / 2 - 44, 400, 88);

    ctx.fillStyle = "#d8f4ff";
    ctx.font = "700 22px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL 1 COMPLETE", WORLD.width / 2, WORLD.height / 2 - 6);
    ctx.fillStyle = "#7ef0ff";
    ctx.font = "500 13px Segoe UI, sans-serif";
    ctx.fillText("Exit gate cleared — Press R to play again", WORLD.width / 2, WORLD.height / 2 + 22);
    ctx.textAlign = "left";
  }
}

function drawPlayer(time) {
  const footX = player.x + player.w / 2;
  const footY = player.y + player.h;

  // Ground shadow
  const heightAboveGround = Math.max(0, WORLD.groundY - footY);
  const shadowScale = Math.max(0.35, 1 - heightAboveGround / 260);
  ctx.fillStyle = `rgba(0, 10, 18, ${0.42 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(footX, WORLD.groundY + 2, 20 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const idleBob = player.onGround && Math.abs(player.vx) < 10 ? Math.sin(time * 3.5) * 1.6 : 0;
  const legSwing = player.onGround ? Math.sin(player.walkCycle * 1.6) * 7 : 5;

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(player.facing * player.squashX, player.squashY);

  // Cryo-bellows backpack tank
  ctx.fillStyle = "#17425b";
  ctx.strokeStyle = "#5fe7ff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-20, -44 + idleBob, 11, 24, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing coolant gauge inside pack
  ctx.fillStyle = "#7ef0ff";
  ctx.fillRect(-17, -38 + idleBob, 5, 12);

  // Back leg
  ctx.fillStyle = "#1c384b";
  ctx.beginPath();
  ctx.roundRect(-6 - legSwing * 0.6, -18, 9, 18, 3);
  ctx.fill();

  // Front leg
  ctx.fillStyle = "#2b546e";
  ctx.beginPath();
  ctx.roundRect(-1 + legSwing * 0.6, -18, 9, 18, 3);
  ctx.fill();

  // Insulated suit torso
  ctx.fillStyle = "#cfe9f5";
  ctx.strokeStyle = "#244c66";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-11, -40 + idleBob, 22, 25, 6);
  ctx.fill();
  ctx.stroke();

  // Chest stripe
  ctx.fillStyle = "#35c9e8";
  ctx.fillRect(-8, -31 + idleBob, 16, 4);

  // Helmet
  ctx.fillStyle = "#e6f6fc";
  ctx.strokeStyle = "#244c66";
  ctx.beginPath();
  ctx.roundRect(-12, -59 + idleBob, 24, 21, 9);
  ctx.fill();
  ctx.stroke();

  // Glowing visor
  ctx.fillStyle = "#123447";
  ctx.beginPath();
  ctx.roundRect(-2, -54 + idleBob, 13, 10, 4);
  ctx.fill();
  ctx.fillStyle = "#7af3ff";
  ctx.beginPath();
  ctx.roundRect(1, -52 + idleBob, 8, 5, 2);
  ctx.fill();

  ctx.restore();
}

function updateMaze(dt) {
  if (mazeCleared) return;
  let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (mx !== 0 && my !== 0) {
    mx *= 0.7071;
    my *= 0.7071;
  }

  const hitsWall = (nx, ny) => {
    const pad = mazePlayer.r;
    const checks = [
      [nx - pad, ny - pad],
      [nx + pad, ny - pad],
      [nx - pad, ny + pad],
      [nx + pad, ny + pad],
    ];
    for (const [cx, cy] of checks) {
      const col = Math.floor(cx / MAZE_CELL);
      const row = Math.floor(cy / MAZE_CELL);
      if (row < 0 || row >= MAZE_GRID.length || col < 0 || col >= MAZE_GRID[0].length) return true;
      if (MAZE_GRID[row][col] === 1) return true;
    }
    return false;
  };

  const nextX = mazePlayer.x + mx * mazePlayer.speed * dt;
  if (!hitsWall(nextX, mazePlayer.y)) mazePlayer.x = nextX;

  const nextY = mazePlayer.y + my * mazePlayer.speed * dt;
  if (!hitsWall(mazePlayer.x, nextY)) mazePlayer.y = nextY;

  const col = Math.floor(mazePlayer.x / MAZE_CELL);
  const row = Math.floor(mazePlayer.y / MAZE_CELL);
  if (MAZE_GRID[row] && MAZE_GRID[row][col] === 2) {
    mazeCleared = true;
  }
}

function drawMaze(time) {
  ctx.fillStyle = "#06111c";
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  for (let r = 0; r < MAZE_GRID.length; r++) {
    for (let c = 0; c < MAZE_GRID[r].length; c++) {
      const cell = MAZE_GRID[r][c];
      const x = c * MAZE_CELL;
      const y = r * MAZE_CELL;
      if (cell === 1) {
        ctx.fillStyle = "#184666";
        ctx.fillRect(x, y, MAZE_CELL, MAZE_CELL);
        ctx.strokeStyle = "#6ce8ff";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, MAZE_CELL - 1, MAZE_CELL - 1);
      } else if (cell === 2) {
        const pulse = 0.55 + Math.sin(time * 4) * 0.25;
        ctx.fillStyle = `rgba(92, 255, 176, ${pulse})`;
        ctx.fillRect(x + 3, y + 3, MAZE_CELL - 6, MAZE_CELL - 6);
        ctx.fillStyle = "#06111c";
        ctx.font = "700 9px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("EXIT", x + MAZE_CELL / 2, y + MAZE_CELL / 2 + 3);
        ctx.textAlign = "left";
      }
    }
  }

  // Player orb in maze
  ctx.fillStyle = "#7ef0ff";
  ctx.beginPath();
  ctx.arc(mazePlayer.x, mazePlayer.y, mazePlayer.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (mazeCleared) {
    ctx.fillStyle = "rgba(6, 18, 28, 0.82)";
    ctx.fillRect(WORLD.width / 2 - 200, WORLD.height / 2 - 44, 400, 88);
    ctx.strokeStyle = "#5cffb0";
    ctx.lineWidth = 2;
    ctx.strokeRect(WORLD.width / 2 - 200, WORLD.height / 2 - 44, 400, 88);
    ctx.fillStyle = "#d8f4ff";
    ctx.font = "700 22px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FROZEN MAZE CLEARED", WORLD.width / 2, WORLD.height / 2 - 6);
    ctx.fillStyle = "#7ef0ff";
    ctx.font = "500 13px Segoe UI, sans-serif";
    ctx.fillText("Press R to replay · M to return to Vault", WORLD.width / 2, WORLD.height / 2 + 22);
    ctx.textAlign = "left";
  }
}

let lastTime = 0;
function loop(timestamp) {
  const time = timestamp / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastTime) / 1000 || 0.016));
  lastTime = timestamp;

  if (mazeMode) {
    updateMaze(dt);
    drawMaze(time);
  } else {
    update(dt, time);
    drawBackground(time);
    drawFrostValves();
    drawRoom();
    drawIceObstacles();
    drawHearths(time);
    drawFrozenBarriers();
    drawSixBladders();
    drawBoss(time);
    drawFrostEnemy(time);
    drawForge(time);
    drawParticles();
    drawPlayer(time);
    drawTempMeter();
    drawReactor(time);
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
