const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// =====================
// ASSET LOADER
// =====================
const images = {};

function loadImage(name, src) {
  const img = new Image();
  img.src = src;
  img.onload = () => {
    images[name] = img;
  };
  img.onerror = () => {
    images[name] = null;
    console.warn("Gambar gagal dimuat:", src);
  };
}

loadImage("player", "assets/sprites/player.png");
loadImage("enemy", "assets/sprites/enemy.png");
loadImage("boss", "assets/sprites/boss.png");
loadImage("coin", "assets/sprites/coin.png");

// =====================
// SOUND LOADER
// =====================
const sounds = {};
let muted = false;

function loadSound(name, src, volume = 0.45) {
  const audio = new Audio(src);
  audio.volume = volume;
  sounds[name] = audio;
}

loadSound("jump", "assets/audio/jump.mp3", 0.45);
loadSound("coin", "assets/audio/coin.mp3", 0.45);
loadSound("hit", "assets/audio/hit.mp3", 0.45);
loadSound("attack", "assets/audio/attack.mp3", 0.35);
loadSound("music", "assets/audio/music.mp3", 0.18);

if (sounds.music) {
  sounds.music.loop = true;
}

function playSound(name) {
  if (muted) return;
  const sound = sounds[name];
  if (!sound) return;

  try {
    sound.currentTime = 0;
    sound.play().catch(() => {});
  } catch (err) {}
}

function startMusic() {
  if (muted || !sounds.music) return;
  sounds.music.play().catch(() => {});
}

// =====================
// HTML UI
// =====================
const coinText = document.getElementById("coinCount");
const healthText = document.getElementById("health");
const scoreText = document.getElementById("score");
const messageBox = document.getElementById("message");

// =====================
// INPUT / STATE
// =====================
const keys = {};
const gravity = 0.76;

let cameraX = 0;
let currentLevel = 1;
let gameOver = false;
let gameWin = false;
let particles = [];
let projectiles = [];
let fireballs = [];
let timeNow = 0;

const world = {
  width: 3600,
  height: canvas.height
};

// =====================
// PLAYER
// =====================
const player = {
  x: 100,
  y: 300,
  width: 36,
  height: 48,
  vx: 0,
  vy: 0,
  speed: 0.95,
  maxSpeed: 6.4,
  jumpPower: 15.7,
  grounded: false,
  facing: 1,
  health: 4,
  maxHealth: 4,
  coins: 0,
  score: 0,
  attacking: false,
  attackTimer: 0,
  hurtTimer: 0
};

// =====================
// LEVEL DATA
// =====================
const levels = {
  1: {
    name: "Emerald Forest",
    message: "LEVEL 1 - Hutan hidup. Rintangan masih ringan.",
    skyTop: "#1fd4ff",
    skyBottom: "#a8ff7a",
    grass: "#6cff43",
    grassDark: "#239b34",
    soil: "#a45c25",
    soilDark: "#5c2e14",
    platforms: [
      [0,500,560,76],[680,500,420,76],[1220,500,560,76],[1910,500,520,76],[2560,500,1040,76],
      [300,390,170,34],[760,345,190,34],[1280,382,210,34],[1680,315,230,34],[2210,370,210,34],[2760,330,220,34]
    ],
    spikes: [[590,472,70,28],[1130,472,70,28],[1815,472,80,28]],
    rocks: [[230,472,1],[1480,472,1.2],[2360,472,.9],[2900,302,.65]],
    coins: [[350,340],[420,340],[810,295],[890,295],[1340,335],[1415,335],[1750,265],[1840,265],[2260,320],[2810,280],[2910,280]],
    enemies: [
      {type:"grunt",x:760,y:456,minX:700,maxX:1060,vx:1.25,hp:1},
      {type:"jumper",x:1360,y:456,minX:1240,maxX:1710,vx:1.0,hp:1},
      {type:"grunt",x:2090,y:456,minX:1940,maxX:2380,vx:1.4,hp:1}
    ],
    flagX: 3340
  },

  2: {
    name: "Glowing Ruins",
    message: "LEVEL 2 - Platform lebih sempit, musuh mulai menembak.",
    skyTop: "#00b7ff",
    skyBottom: "#ffe75a",
    grass: "#9dff24",
    grassDark: "#1fa84e",
    soil: "#9a5423",
    soilDark: "#4e2811",
    platforms: [
      [0,500,430,76],[590,500,330,76],[1060,500,390,76],[1630,500,350,76],[2150,500,380,76],[2730,500,870,76],
      [250,382,150,34],[650,330,150,34],[1020,395,150,34],[1390,300,150,34],[1780,365,160,34],[2220,310,150,34],[2580,390,150,34],[3020,320,170,34]
    ],
    spikes: [[450,472,120,28],[940,472,100,28],[1490,472,130,28],[2000,472,120,28],[2550,472,150,28]],
    rocks: [[125,472,1.1],[1140,367,.7],[1860,472,1],[2430,472,1.2],[3100,292,.8]],
    coins: [[300,335],[690,280],[1065,345],[1440,250],[1830,315],[2260,260],[2630,340],[3070,270],[3160,270]],
    enemies: [
      {type:"grunt",x:700,y:456,minX:610,maxX:900,vx:1.8,hp:1},
      {type:"shooter",x:1260,y:456,minX:1080,maxX:1430,vx:.8,hp:2,cooldown:80},
      {type:"jumper",x:1780,y:456,minX:1640,maxX:1960,vx:1.4,hp:1},
      {type:"shooter",x:2310,y:456,minX:2160,maxX:2520,vx:1.0,hp:2,cooldown:50}
    ],
    flagX: 3350
  },

  3: {
    name: "Crimson Pirate Cove",
    message: "LEVEL 3 - Musuh elit, api, jurang, dan rintangan rapat.",
    skyTop: "#ff6945",
    skyBottom: "#20e6ff",
    grass: "#b9ff24",
    grassDark: "#008d58",
    soil: "#8b4421",
    soilDark: "#32160d",
    platforms: [
      [0,500,360,76],[520,500,260,76],[940,500,290,76],[1440,500,250,76],[1900,500,300,76],[2420,500,270,76],[3040,500,560,76],
      [230,370,130,34],[570,315,120,34],[880,390,120,34],[1210,280,120,34],[1560,355,120,34],[1880,285,120,34],[2230,370,120,34],[2570,300,120,34],[2890,380,120,34],[3220,310,160,34]
    ],
    spikes: [[380,472,130,28],[800,472,130,28],[1250,472,170,28],[1700,472,180,28],[2220,472,180,28],[2700,472,320,28]],
    rocks: [[170,472,1],[600,287,.55],[1030,472,1.1],[1605,327,.6],[2110,472,.9],[3260,282,.8]],
    coins: [[270,325],[610,265],[920,340],[1250,230],[1600,305],[1930,235],[2270,320],[2610,250],[2930,330],[3270,260],[3350,260]],
    enemies: [
      {type:"shooter",x:620,y:456,minX:540,maxX:760,vx:1.0,hp:2,cooldown:45},
      {type:"jumper",x:1050,y:456,minX:950,maxX:1210,vx:1.7,hp:1},
      {type:"shield",x:1540,y:456,minX:1450,maxX:1680,vx:.9,hp:3,shield:true},
      {type:"shooter",x:2020,y:456,minX:1920,maxX:2190,vx:1.2,hp:2,cooldown:40},
      {type:"shield",x:2500,y:456,minX:2430,maxX:2670,vx:1.1,hp:3,shield:true},
      {type:"boss",x:3180,y:452,minX:3060,maxX:3500,vx:1.35,hp:5,cooldown:70}
    ],
    fireTraps: [[720,472,70],[1340,472,90],[2320,472,85],[2820,472,100]],
    flagX: 3500
  }
};

// =====================
// MAP OBJECTS
// =====================
let platforms = [];
let spikes = [];
let rocks = [];
let coins = [];
let enemies = [];
let fireTraps = [];
let flag = { x: 0, y: 390, width: 42, height: 110 };

// =====================
// INPUT EVENT
// =====================
window.addEventListener("keydown", e => {
  startMusic();

  keys[e.key.toLowerCase()] = true;

  if (["arrowup","arrowdown","arrowleft","arrowright"," "].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }

  if (e.key.toLowerCase() === "j") attack();
  if (e.key.toLowerCase() === "r") restartGame();

  if (e.key.toLowerCase() === "m") {
    muted = !muted;
    showMessage(muted ? "Sound dimatikan." : "Sound dinyalakan.");
  }
});

window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

// =====================
// LEVEL SYSTEM
// =====================
function loadLevel(levelNumber) {
  const level = levels[levelNumber];

  platforms = level.platforms.map(p => ({
    x: p[0],
    y: p[1],
    width: p[2],
    height: p[3]
  }));

  spikes = level.spikes.map(s => ({
    x: s[0],
    y: s[1],
    width: s[2],
    height: s[3]
  }));

  rocks = level.rocks.map(r => ({
    x: r[0],
    y: r[1],
    scale: r[2]
  }));

  coins = level.coins.map(c => ({
    x: c[0],
    y: c[1],
    taken: false
  }));

  enemies = level.enemies.map(e => ({
    ...e,
    width: e.type === "boss" ? 56 : 38,
    height: e.type === "boss" ? 44 : 38,
    alive: true,
    vy: 0,
    jumpTimer: 60
  }));

  fireTraps = (level.fireTraps || []).map(f => ({
    x: f[0],
    y: f[1],
    width: f[2],
    height: 28,
    phase: Math.random() * 100
  }));

  flag = {
    x: level.flagX,
    y: 390,
    width: 42,
    height: 110
  };

  projectiles = [];
  fireballs = [];
  particles = [];

  cameraX = 0;

  player.x = 100;
  player.y = 300;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  player.attacking = false;
  player.attackTimer = 0;
  player.hurtTimer = 0;

  showMessage(level.message);
}

function restartGame() {
  currentLevel = 1;
  gameOver = false;
  gameWin = false;

  player.health = player.maxHealth;
  player.coins = 0;
  player.score = 0;
  player.hurtTimer = 0;
  player.attacking = false;

  loadLevel(currentLevel);
  updateHUD();
}

function nextLevel() {
  currentLevel++;

  if (currentLevel > 3) {
    gameWin = true;
    showMessage("TAMAT! Kamu menaklukkan semua level bajak laut!");
    return;
  }

  player.score += 250;
  player.health = Math.min(player.maxHealth, player.health + 1);

  loadLevel(currentLevel);
}

// =====================
// HELPERS
// =====================
function showMessage(text) {
  messageBox.textContent = text;
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: rand(-2, 2),
      vy: rand(-3, .5),
      life: rand(20, 45),
      color,
      size: rand(2, 5)
    });
  }
}

// =====================
// COMBAT
// =====================
function attack() {
  if (player.attacking || gameOver || gameWin) return;

  playSound("attack");

  player.attacking = true;
  player.attackTimer = 14;

  const box = {
    x: player.facing === 1 ? player.x + player.width : player.x - 42,
    y: player.y + 8,
    width: 42,
    height: 30
  };

  enemies.forEach(e => {
    if (!e.alive) return;

    if (isColliding(box, e)) {
      const hitFromFront = player.facing === 1 ? player.x < e.x : player.x > e.x;

      if (e.type === "shield" && hitFromFront) {
        spawnParticles(e.x + e.width / 2, e.y + 10, "#9ee8ff", 10);
        showMessage("Musuh perisai kebal dari depan! Serang dari belakang.");
        return;
      }

      e.hp--;
      spawnParticles(e.x + e.width / 2, e.y + 20, "#ffd24a", 12);

      if (e.hp <= 0) {
        e.alive = false;
        player.score += e.type === "boss" ? 180 : 70;
        showMessage("Musuh dikalahkan!");
      }
    }
  });
}

// =====================
// UPDATE LOOP
// =====================
function update() {
  if (gameOver || gameWin) return;

  const left = keys["a"] || keys["arrowleft"];
  const right = keys["d"] || keys["arrowright"];
  const jump = keys["w"] || keys["arrowup"] || keys[" "];

  if (left) {
    player.vx -= player.speed;
    player.facing = -1;
  }

  if (right) {
    player.vx += player.speed;
    player.facing = 1;
  }

  if (!left && !right) {
    player.vx *= 0.82;
  }

  player.vx = Math.max(-player.maxSpeed, Math.min(player.maxSpeed, player.vx));

  if (jump && player.grounded) {
    player.vy = -player.jumpPower;
    player.grounded = false;
    spawnParticles(player.x + 18, player.y + 48, "#dfff8a", 8);
    playSound("jump");
  }

  player.vy += gravity;

  player.x += player.vx;
  resolveHorizontalCollision();

  player.y += player.vy;
  resolveVerticalCollision();

  if (player.attackTimer > 0) {
    player.attackTimer--;
  } else {
    player.attacking = false;
  }

  if (player.hurtTimer > 0) {
    player.hurtTimer--;
  }

  updateEnemies();
  updateProjectiles();
  updateParticles();
  collectCoins();
  checkHazards();
  checkWinCondition();

  if (player.y > canvas.height + 220) {
    damagePlayer();
    player.x = 100;
    player.y = 280;
    player.vx = 0;
    player.vy = 0;
  }

  player.x = Math.max(0, Math.min(world.width - player.width, player.x));

  cameraX = Math.max(
    0,
    Math.min(world.width - canvas.width, player.x - canvas.width * 0.38)
  );

  updateHUD();
}

function resolveHorizontalCollision() {
  platforms.forEach(p => {
    if (isColliding(player, p)) {
      if (player.vx > 0) {
        player.x = p.x - player.width;
      } else if (player.vx < 0) {
        player.x = p.x + p.width;
      }
      player.vx = 0;
    }
  });
}

function resolveVerticalCollision() {
  player.grounded = false;

  platforms.forEach(p => {
    if (isColliding(player, p)) {
      if (player.vy > 0) {
        player.y = p.y - player.height;
        player.vy = 0;
        player.grounded = true;
      } else if (player.vy < 0) {
        player.y = p.y + p.height;
        player.vy = 0;
      }
    }
  });
}

// =====================
// ENEMIES
// =====================
function updateEnemies() {
  enemies.forEach(e => {
    if (!e.alive) return;

    e.x += e.vx;

    if (e.x <= e.minX || e.x >= e.maxX) {
      e.vx *= -1;
    }

    if (e.type === "jumper") {
      e.jumpTimer--;

      if (e.jumpTimer <= 0) {
        e.vy = -9.5;
        e.jumpTimer = rand(70, 120);
      }

      e.vy += gravity;
      e.y += e.vy;

      if (e.y > 456) {
        e.y = 456;
        e.vy = 0;
      }
    }

    if (e.type === "shooter" || e.type === "boss") {
      e.cooldown--;

      if (e.cooldown <= 0) {
        const dir = player.x < e.x ? -1 : 1;

        projectiles.push({
          x: e.x + e.width / 2,
          y: e.y + 18,
          width: 14,
          height: 10,
          vx: dir * (e.type === "boss" ? 4.8 : 3.8),
          life: 160,
          type: e.type
        });

        e.cooldown = e.type === "boss" ? 55 : 90 - currentLevel * 12;
      }
    }

    if (isColliding(player, e) && player.hurtTimer <= 0) {
      if (player.vy > 2 && player.y + player.height - player.vy <= e.y + 12) {
        e.hp--;
        player.vy = -10;
        spawnParticles(e.x + 18, e.y, "#ffffff", 10);

        if (e.hp <= 0) {
          e.alive = false;
          player.score += e.type === "boss" ? 180 : 60;
        }
      } else {
        damagePlayer();
      }
    }
  });
}

function updateProjectiles() {
  projectiles.forEach(p => {
    p.x += p.vx;
    p.life--;
  });

  projectiles = projectiles.filter(
    p => p.life > 0 && p.x > cameraX - 100 && p.x < cameraX + canvas.width + 100
  );

  projectiles.forEach(p => {
    if (isColliding(player, p) && player.hurtTimer <= 0) {
      p.life = 0;
      damagePlayer();
    }
  });
}

function updateParticles() {
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += .08;
    p.life--;
  });

  particles = particles.filter(p => p.life > 0);
}

// =====================
// ITEMS / HAZARD
// =====================
function collectCoins() {
  coins.forEach(c => {
    if (c.taken) return;

    const box = {
      x: c.x - 12,
      y: c.y - 12,
      width: 24,
      height: 24
    };

    if (isColliding(player, box)) {
      c.taken = true;
      player.coins++;
      player.score += 10;
      spawnParticles(c.x, c.y, "#ffe35a", 10);
      playSound("coin");
      showMessage("Koin didapat!");
    }
  });
}

function checkHazards() {
  spikes.forEach(s => {
    if (isColliding(player, s) && player.hurtTimer <= 0) {
      damagePlayer();
    }
  });

  fireTraps.forEach(f => {
    const active = Math.sin(timeNow / 260 + f.phase) > -.15;

    if (active && isColliding(player, f) && player.hurtTimer <= 0) {
      damagePlayer();
    }
  });
}

function checkWinCondition() {
  if (isColliding(player, flag)) {
    if (currentLevel < 3) {
      showMessage("Level selesai! Masuk level berikutnya...");
      nextLevel();
    } else {
      gameWin = true;
      player.score += 500;
      showMessage("TAMAT! Semua level selesai!");
    }
  }
}

function damagePlayer() {
  if (player.hurtTimer > 0) return;

  playSound("hit");

  player.health--;
  player.hurtTimer = 70;
  player.vx = -player.facing * 7;
  player.vy = -9;

  spawnParticles(player.x + 18, player.y + 24, "#ff4b4b", 16);
  showMessage("Kamu terkena serangan!");

  if (player.health <= 0) {
    gameOver = true;
    showMessage("GAME OVER - tekan R untuk restart");
  }
}

function updateHUD() {
  coinText.textContent = player.coins;
  healthText.textContent = player.health;
  scoreText.textContent = player.score;
}

// =====================
// DRAW BACKGROUND
// =====================
function drawBackground() {
  const level = levels[currentLevel];

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, level.skyTop);
  sky.addColorStop(.62, level.skyBottom);
  sky.addColorStop(1, "#1c8f5a");

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-cameraX * .18, 0);

  ctx.globalAlpha = .65;
  drawSun(820, 80);
  ctx.globalAlpha = 1;

  drawCloud(130, 85, 1.2);
  drawCloud(620, 130, .9);
  drawCloud(1180, 75, 1.4);
  drawCloud(1840, 115, 1);
  drawCloud(2520, 80, 1.3);
  drawCloud(3160, 140, .9);

  ctx.restore();

  ctx.save();
  ctx.translate(-cameraX * .42, 0);
  drawMountains("#4ecf79", 330);
  drawMountains("#19885d", 370);
  ctx.restore();
}

function drawSun(x, y) {
  const g = ctx.createRadialGradient(x, y, 10, x, y, 110);
  g.addColorStop(0, "#fff7aa");
  g.addColorStop(.5, "#ffd64a");
  g.addColorStop(1, "rgba(255,214,74,0)");

  ctx.fillStyle = g;
  ctx.fillRect(x - 120, y - 120, 240, 240);
}

function drawMountains(color, base) {
  ctx.fillStyle = color;

  for (let i = 0; i < 14; i++) {
    const x = i * 300;
    ctx.beginPath();
    ctx.moveTo(x, 500);
    ctx.lineTo(x + 170, base - 130 - (i % 2) * 40);
    ctx.lineTo(x + 350, 500);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCloud(x, y, s) {
  ctx.fillStyle = "#fff7d8";
  ctx.fillRect(x, y + 20 * s, 92 * s, 20 * s);
  ctx.fillRect(x + 18 * s, y + 10 * s, 34 * s, 26 * s);
  ctx.fillRect(x + 46 * s, y, 38 * s, 36 * s);
  ctx.fillRect(x + 76 * s, y + 12 * s, 38 * s, 28 * s);

  ctx.fillStyle = "rgba(142,205,255,.35)";
  ctx.fillRect(x + 8 * s, y + 34 * s, 82 * s, 6 * s);
}

// =====================
// DRAW MAP
// =====================
function drawPlatform(p) {
  const level = levels[currentLevel];

  ctx.fillStyle = level.grass;
  ctx.fillRect(p.x, p.y, p.width, 14);

  ctx.fillStyle = level.grassDark;
  for (let x = p.x; x < p.x + p.width; x += 18) {
    const wave = Math.sin(timeNow / 220 + x * .08) * 5;
    ctx.fillRect(x, p.y - 6 - wave, 4, 12 + wave);
  }

  ctx.fillStyle = level.soil;
  ctx.fillRect(p.x, p.y + 14, p.width, p.height - 14);

  ctx.fillStyle = level.soilDark;
  for (let x = p.x + 8; x < p.x + p.width; x += 28) {
    ctx.fillRect(x, p.y + 24, 16, 4);
    ctx.fillRect(x + 8, p.y + 42, 12, 3);
  }

  ctx.strokeStyle = "rgba(255,255,255,.18)";
  ctx.strokeRect(p.x, p.y, p.width, 1);
}

function drawSpike(s) {
  ctx.fillStyle = "#252525";

  for (let x = s.x; x < s.x + s.width; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, s.y + s.height);
    ctx.lineTo(x + 9, s.y);
    ctx.lineTo(x + 18, s.y + s.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#bdefff";
    ctx.fillRect(x + 8, s.y + 7, 3, 12);
    ctx.fillStyle = "#252525";
  }
}

function drawRock(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "#7b7f82";
  ctx.fillRect(0, 12, 58, 28);
  ctx.fillRect(10, 2, 38, 18);

  ctx.fillStyle = "#aeb4b7";
  ctx.fillRect(8, 8, 18, 5);
  ctx.fillRect(34, 16, 12, 4);

  ctx.fillStyle = "#3f4447";
  ctx.fillRect(12, 25, 22, 3);
  ctx.fillRect(28, 10, 3, 18);
  ctx.fillRect(42, 30, 10, 3);

  ctx.restore();
}

function drawGrassDetail() {
  for (let x = Math.floor(cameraX / 40) * 40; x < cameraX + canvas.width + 60; x += 40) {
    const y = 498;
    const sway = Math.sin(timeNow / 260 + x * .05) * 5;

    ctx.fillStyle = "#e6ff54";
    ctx.fillRect(x, y - 12 - sway, 3, 12 + sway);

    ctx.fillStyle = "#1b9d45";
    ctx.fillRect(x + 8, y - 8 + sway, 3, 9 - sway);
  }
}

function drawTree(x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = "#6d3819";
  ctx.fillRect(48, 95, 42, 130);

  ctx.fillStyle = "#b1692e";
  ctx.fillRect(61, 110, 9, 96);

  ctx.fillStyle = "#109d4b";
  ctx.fillRect(10, 60, 85, 58);
  ctx.fillRect(52, 28, 96, 68);
  ctx.fillRect(100, 68, 80, 58);
  ctx.fillRect(35, 102, 116, 55);

  ctx.fillStyle = "#56ff60";
  ctx.fillRect(26, 72, 28, 16);
  ctx.fillRect(78, 43, 32, 18);

  ctx.restore();
}

function drawForestDetails() {
  const xs = [70,500,1020,1560,2240,2860,3300];

  xs.forEach((x, i) => {
    drawTree(x, 270 + (i % 2) * 20, 1 + (i % 3) * .12);
  });

  rocks.forEach(r => drawRock(r.x, r.y, r.scale));
  drawGrassDetail();
}

// =====================
// DRAW ITEMS
// =====================
function drawCoins() {
  coins.forEach(c => {
    if (c.taken) return;

    const fy = Math.sin(timeNow / 180 + c.x) * 4;

    if (images.coin) {
      ctx.drawImage(images.coin, c.x - 16, c.y - 16 + fy, 32, 32);
      return;
    }

    ctx.fillStyle = "#ffd533";
    ctx.fillRect(c.x - 10, c.y - 14 + fy, 20, 28);

    ctx.fillStyle = "#fff38a";
    ctx.fillRect(c.x - 3, c.y - 9 + fy, 6, 18);

    ctx.fillStyle = "#b87914";
    ctx.fillRect(c.x - 10, c.y + 10 + fy, 20, 4);
  });
}

// =====================
// DRAW ENEMIES
// =====================
function drawEnemies() {
  enemies.forEach(e => {
    if (!e.alive) return;

    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.type === "boss" && images.boss) {
      ctx.drawImage(images.boss, -4, -14, 70, 64);
      ctx.restore();
      return;
    }

    if (images.enemy) {
      ctx.drawImage(images.enemy, 0, 0, e.width, e.height);
      ctx.restore();
      return;
    }

    if (e.type === "grunt") drawGrunt();
    if (e.type === "jumper") drawJumper();
    if (e.type === "shooter") drawShooter();
    if (e.type === "shield") drawShieldEnemy(e);
    if (e.type === "boss") drawBoss();

    ctx.restore();
  });
}

function drawGrunt() {
  ctx.fillStyle = "#6b3f24";
  ctx.fillRect(5, 13, 28, 20);

  ctx.fillStyle = "#e04d35";
  ctx.fillRect(2, 6, 34, 14);

  ctx.fillStyle = "#fff4d7";
  ctx.fillRect(9, 0, 20, 14);

  ctx.fillStyle = "#111";
  ctx.fillRect(12, 6, 4, 4);
  ctx.fillRect(23, 6, 4, 4);

  ctx.fillStyle = "#fff";
  ctx.fillRect(7, 32, 8, 5);
  ctx.fillRect(23, 32, 8, 5);
}

function drawJumper() {
  ctx.fillStyle = "#4b2b80";
  ctx.fillRect(5, 12, 28, 22);

  ctx.fillStyle = "#ddff3d";
  ctx.fillRect(8, 2, 22, 14);

  ctx.fillStyle = "#111";
  ctx.fillRect(13, 8, 4, 4);
  ctx.fillRect(23, 8, 4, 4);

  ctx.fillStyle = "#31e6ff";
  ctx.fillRect(4, 31, 10, 7);
  ctx.fillRect(24, 31, 10, 7);
}

function drawShooter() {
  ctx.fillStyle = "#183b69";
  ctx.fillRect(5, 12, 28, 22);

  ctx.fillStyle = "#ffb22e";
  ctx.fillRect(8, 2, 22, 14);

  ctx.fillStyle = "#111";
  ctx.fillRect(13, 8, 4, 4);
  ctx.fillRect(23, 8, 4, 4);

  ctx.fillStyle = "#d7e2ef";
  ctx.fillRect(-7, 18, 16, 6);
}

function drawShieldEnemy() {
  drawGrunt();

  ctx.fillStyle = "#86e9ff";
  ctx.fillRect(-4, 10, 9, 24);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-2, 14, 4, 12);
}

function drawBoss() {
  ctx.fillStyle = "#351126";
  ctx.fillRect(5, 12, 46, 28);

  ctx.fillStyle = "#ff3939";
  ctx.fillRect(0, 3, 56, 15);

  ctx.fillStyle = "#ffd28a";
  ctx.fillRect(14, -4, 26, 18);

  ctx.fillStyle = "#111";
  ctx.fillRect(18, 4, 5, 5);
  ctx.fillRect(34, 4, 5, 5);

  ctx.fillStyle = "#ffe45a";
  ctx.fillRect(8, 26, 40, 6);
}

function drawProjectiles() {
  projectiles.forEach(p => {
    ctx.fillStyle = p.type === "boss" ? "#ff5533" : "#4ff3ff";
    ctx.fillRect(p.x, p.y, p.width, p.height);

    ctx.fillStyle = "#fff";
    ctx.fillRect(p.x + 2, p.y + 2, 5, 3);
  });
}

function drawFireTraps() {
  fireTraps.forEach(f => {
    const active = Math.sin(timeNow / 260 + f.phase) > -.15;

    ctx.fillStyle = "#3a160a";
    ctx.fillRect(f.x, f.y + 18, f.width, 10);

    if (active) {
      for (let x = f.x; x < f.x + f.width; x += 14) {
        const h = 18 + Math.sin(timeNow / 80 + x) * 12;

        ctx.fillStyle = "#ff2b19";
        ctx.fillRect(x, f.y + 18 - h, 10, h);

        ctx.fillStyle = "#ffd83d";
        ctx.fillRect(x + 3, f.y + 18 - h * .75, 4, h * .75);
      }
    }
  });
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / 45);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.globalAlpha = 1;
  });
}

// =====================
// DRAW PLAYER
// =====================
function drawPlayer() {
  if (player.hurtTimer > 0 && Math.floor(player.hurtTimer / 5) % 2 === 0) return;

  if (images.player) {
    ctx.save();
    ctx.translate(player.x + player.width / 2, player.y);
    ctx.scale(player.facing, 1);
    ctx.drawImage(images.player, -24, 0, 48, 56);
    ctx.restore();

    if (player.attacking) {
      ctx.save();
      ctx.translate(player.x + player.width / 2, player.y);
      ctx.scale(player.facing, 1);

      ctx.fillStyle = "#e9f8ff";
      ctx.fillRect(18, 20, 42, 5);

      ctx.fillStyle = "#82512a";
      ctx.fillRect(13, 22, 9, 7);

      ctx.restore();
    }

    return;
  }

  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y);
  ctx.scale(player.facing, 1);
  ctx.translate(-player.width / 2, 0);

  ctx.fillStyle = "#201820";
  ctx.fillRect(4, 46, 13, 5);
  ctx.fillRect(20, 46, 13, 5);

  ctx.fillStyle = "#3b2631";
  ctx.fillRect(6, 36, 9, 12);
  ctx.fillRect(22, 36, 9, 12);

  ctx.fillStyle = "#2b2550";
  ctx.fillRect(8, 18, 22, 22);

  ctx.fillStyle = "#ff4048";
  ctx.fillRect(6, 28, 26, 7);

  ctx.fillStyle = "#f3c08a";
  ctx.fillRect(10, 7, 18, 16);
  ctx.fillRect(3, 20, 7, 13);
  ctx.fillRect(29, 20, 7, 13);

  ctx.fillStyle = "#e6293b";
  ctx.fillRect(7, 2, 24, 8);
  ctx.fillRect(26, 6, 10, 5);

  ctx.fillStyle = "#151515";
  ctx.fillRect(22, 13, 3, 3);

  ctx.fillStyle = "#ffd85a";
  ctx.fillRect(4, 19, 4, 5);

  if (player.attacking) {
    ctx.fillStyle = "#e9f8ff";
    ctx.fillRect(34, 20, 42, 5);

    ctx.fillStyle = "#82512a";
    ctx.fillRect(29, 22, 9, 7);
  }

  ctx.restore();
}

// =====================
// DRAW FLAG / UI
// =====================
function drawFlag() {
  ctx.fillStyle = "#704219";
  ctx.fillRect(flag.x + 15, flag.y, 8, flag.height);

  ctx.fillStyle = "#111";
  ctx.fillRect(flag.x + 8, flag.y + flag.height, 24, 8);

  ctx.fillStyle = "#ff3232";
  ctx.fillRect(flag.x + 23, flag.y + 10, 48, 26);

  ctx.fillStyle = "#111";
  ctx.fillRect(flag.x + 23, flag.y + 36, 34, 18);

  ctx.fillStyle = "#fff";
  ctx.fillRect(flag.x + 38, flag.y + 16, 6, 6);
  ctx.fillRect(flag.x + 50, flag.y + 16, 6, 6);
}

function drawOverlay() {
  if (!gameOver && !gameWin) return;

  ctx.fillStyle = "rgba(0,0,0,.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "46px Courier New";
  ctx.fillText(gameOver ? "GAME OVER" : "KAMU MENANG!", canvas.width / 2, canvas.height / 2 - 20);

  ctx.font = "20px Courier New";
  ctx.fillText("Tekan R untuk bermain lagi", canvas.width / 2, canvas.height / 2 + 25);

  ctx.textAlign = "left";
}

function drawLevelTitle() {
  ctx.fillStyle = "rgba(0,0,0,.45)";
  ctx.fillRect(canvas.width - 245, 18, 225, 48);

  ctx.fillStyle = "#fff";
  ctx.font = "15px Courier New";
  ctx.fillText(`LEVEL ${currentLevel}: ${levels[currentLevel].name}`, canvas.width - 232, 48);
}

// =====================
// RENDER LOOP
// =====================
function render(time) {
  timeNow = time;

  drawBackground();

  ctx.save();
  ctx.translate(-cameraX, 0);

  drawForestDetails();

  platforms.forEach(drawPlatform);
  spikes.forEach(drawSpike);
  drawFireTraps();
  drawCoins();
  drawEnemies();
  drawProjectiles();
  drawFlag();
  drawPlayer();
  drawParticles();

  ctx.restore();

  drawLevelTitle();
  drawOverlay();
}

function gameLoop(time) {
  update();
  render(time);
  requestAnimationFrame(gameLoop);
}

// =====================
// START GAME
// =====================
loadLevel(currentLevel);
updateHUD();
requestAnimationFrame(gameLoop);