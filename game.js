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

// Basic cryogenic room platforms (catwalks, cryo-crate, upper deck)
const platforms = [
  { x: 140, y: 372, w: 150, h: 18, type: "catwalk" },
  { x: 355, y: 312, w: 170, h: 18, type: "catwalk" },
  { x: 595, y: 368, w: 140, h: 18, type: "catwalk" },
  { x: 755, y: 278, w: 140, h: 18, type: "deck" },
  { x: 470, y: 404, w: 58, h: 48, type: "crate" },
];

const keys = {
  left: false,
  right: false,
  jump: false,
};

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
    player.coyoteTimer = 0.1;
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

  // Vertical movement & ceiling/platform/ground collision
  const prevBottom = player.y + player.h;
  player.y += player.vy * dt;
  player.onGround = false;

  if (player.y < WORLD.ceilingY) {
    player.y = WORLD.ceilingY;
    if (player.vy < 0) player.vy = 0;
  }

  for (const plat of platforms) {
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
    } else if (player.vy < 0 && player.y <= plat.y + plat.h && prevBottom > plat.y + plat.h) {
      // Head bump on underside
      player.y = plat.y + plat.h;
      player.vy = 0;
    }
  }

  // Ground collision
  if (player.y + player.h >= WORLD.groundY) {
    if (!wasOnGround && player.vy > 180) {
      player.squashX = 1.2;
      player.squashY = 0.82;
      spawnFrostPuff(player.x + player.w / 2, WORLD.groundY, 10);
    }
    player.y = WORLD.groundY - player.h;
    player.vy = 0;
    player.onGround = true;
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

  // Airlock exit door on upper right deck
  const doorX = WORLD.width - WORLD.wallPadding - 58;
  const doorY = 278 - 104;
  ctx.fillStyle = "#0a1c29";
  ctx.fillRect(doorX, doorY, 52, 104);
  ctx.strokeStyle = "#5fe7ff";
  ctx.lineWidth = 2;
  ctx.strokeRect(doorX, doorY, 52, 104);
  ctx.fillStyle = "rgba(95, 231, 255, 0.28)";
  ctx.fillRect(doorX + 10, doorY + 12, 32, 8);
  ctx.fillStyle = "#7ef0ff";
  ctx.beginPath();
  ctx.arc(doorX + 10, doorY + 58, 3.5, 0, Math.PI * 2);
  ctx.fill();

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

function drawParticles() {
  for (const p of dustParticles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(210, 248, 255, ${alpha * 0.75})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
    ctx.fill();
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

let lastTime = 0;
function loop(timestamp) {
  const time = timestamp / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastTime) / 1000 || 0.016));
  lastTime = timestamp;

  update(dt, time);
  drawBackground(time);
  drawRoom();
  drawParticles();
  drawPlayer(time);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
