/*

BASE DEFENDER — Assignment 3 for 1701ICT Creative Coding
Game created by Cliff Lee (s5423961)
Inspired by Missile Command and FTL

Last edited: June 2nd, 2026

Important Note: Web APIs were used in 5 sections to improve gameplay visuals and consistency:
1. Web Video API in createVideo('videos/stars.mp4')
2. Web Audio API in playSound(sound)
3. Web Timer API in updateGameLogic() 
4. JavaScript Date API in persistHighScore()
5. Canvas API in drawShield(), and drawCannons(), drawDangerVignette()

*/

"use strict";

// ── Scene constants ──────────────────────────────────────────
const LOADING         = 0;
const MAIN_MENU       = 1;
const PLAY            = 2;
const LEADERBOARD     = 3;
const BASE_EXPLODING  = 4;
const GAME_OVER       = 5;

// ── Tuning constants ─────────────────────────────────────────

// shield and base health points
const MAX_SHIELDS             = 3;
const MAX_BASE_HEALTH         = 3;
const SHIELD_REGEN_FRAMES     = 900;  // 15 seconds per shield

// laser cooldown and speed
const LASER_COOLDOWN_FRAMES   = 60;    // 1 second
const SPECIAL_COOLDOWN_FRAMES = 600;   // 10 seconds
const LASER_SPEED             = 15;

// asteroid speed types
const SPEED_SLOW              = 0.5;   
const SPEED_MEDIUM            = 1;
const SPEED_FAST              = 2;

// main barrel size
const CANNON_BARREL_H         = 52;    
const CANNON_BARREL_W         = 70;    
const BASE_HEIGHT             = 24;

// particle vent positions
const SMOKE_VENT_L            = 0.1;   
const SMOKE_VENT_R            = 0.7;   
const FIRE_VENT_L             = 0.4;  
const FIRE_VENT_R             = 0.85;  

// ── Colour palette ───────────────────────────────────────────
const colours = {
  white:            [255, 255, 255],
  black:                  [0, 0, 0],
  darkGrey:            [65, 65, 65],
  grey:             [120, 120, 140],
  lightGrey:        [195, 195, 195],
  mediumGrey:       [110, 110, 110],
  brightGrey:       [180, 180, 180],
  cyan:             [100, 200, 255],
  darkCyan:            [70, 70, 95],
  gold:              [255, 200, 50],
  red:                [220, 50, 50],
  darkRed:            [220, 30, 30],
  brightRed:          [255, 80, 80],
  shieldBlue:        [40, 130, 255],
  darkBlue:            [70, 70, 90],
  navyBlue:            [15, 20, 40],
  darkReddish:        [100, 50, 65],
  mainCannonGlow:   [150, 230, 255],
  sideCannonGlow:   [255, 200, 100],
  debugGreen:           [0, 255, 0]
};

// ── Game state ───────────────────────────────────────────────
let currentScene            = LOADING;
let score                   = 0;
let highScore               = 0;
let baseHealth              = MAX_BASE_HEALTH;
let baseDamageWarningTimer  = 0;   // counts down after a base hit
let baseDamageWarningMsg    = "";
let shields                 = MAX_SHIELDS;
let shieldRegenTimer        = 0;
let laserCooldown           = 0;
let specialCooldown         = 0;
let asteroidTimer           = 0;
let gameStartFrame          = 0;
let lastTier                = 1;  // tracks tier changes to trigger warning sound

// countdown method for warning/explode timers
let tierWarningTimer        = 0;
let baseExplodeTimer        = 0; 

// ── Sprite groups ────────────────────────────────────────────
let laserGroup;
let asteroidGroup;

// ── Sounds ───────────────────────────────────────────────────
let soundAsteroidHits = [];   // 3 variants for randomisation
let soundShieldHits   = [];   // 3 variants for randomisation
let soundFireLaser;
let soundFireBarrage;
let soundShieldRecharge;
let soundShieldDeactivated;
let soundBaseWarning;
let soundWeaponReady;
let soundBarrageReady;
let soundBaseHit1;
let soundBaseHit2;
let soundBaseDestroyed;
let soundHover;
let soundAirLeaking;
let soundNextTierWarning;
let soundOperatorGameStart;
let soundOperatorTiers = [];  // Game progression operator audio
let soundMenuTheme;           // loops on LOADING, MAIN_MENU, LEADERBOARD, BASE_EXPLODE, and GAME_OVER scenes
let soundGameplayTheme;       // loops during PLAY, stops on game over

// ── Hover tracking (prevents hover sound firing every frame) ──
let lastHoveredButton = -1;

// ── Asteroid images ──────────────────────────────────────────
let smallAsteroidImgs = [];   // used by basic, fast, and fragment types
let largeAsteroidImgs = [];   // used by large type

// ── Explosion particles (JS Objects) ─────────────────────────
let particles = [];

// ── Background video ─────────────────────────────────────────
let bgVideo;

// ── JSON leaderboard data ────────────────────────────────────
let leaderboardData;

// ── Debug mode (For developer only) ──────────────────────────
let DEBUG_HITBOXES = false;  // Set to true to show asteroid hitboxes

// ── Rank info popup ──────────────────────────────────────────
let showRankInfo = false;  // Toggle rank tier list popup


// =============================================================
//  PRELOAD
// =============================================================
function preload() {
  leaderboardData = loadJSON('data/leaderboard.json');

  // Load sounds
  for (let i = 1; i <= 3; i++) {
    soundAsteroidHits.push(loadSound("sounds/asteroid_hit00" + i + ".mp3"));
    soundShieldHits.push(loadSound("sounds/shield_hit00"   + i + ".mp3"));
  }
  soundFireLaser         = loadSound("sounds/fire_laser.mp3");
  soundFireBarrage       = loadSound("sounds/fire_barrage.mp3");
  soundShieldRecharge    = loadSound("sounds/shield_recharge.mp3");
  soundShieldDeactivated = loadSound("sounds/shield_deactivated.mp3");
  soundBaseWarning       = loadSound("sounds/base_warning.mp3");
  soundWeaponReady       = loadSound("sounds/weapon_ready.mp3");
  soundBarrageReady      = loadSound("sounds/barrage_ready.mp3");
  soundBaseHit1          = loadSound("sounds/base_hit001.mp3");
  soundBaseHit2          = loadSound("sounds/base_hit002.mp3");
  soundBaseDestroyed     = loadSound("sounds/base_destroyed.mp3");
  soundHover             = loadSound("sounds/hover.mp3");
  soundAirLeaking        = loadSound("sounds/air_leaking.mp3");
  soundNextTierWarning   = loadSound("sounds/next_tier_warning.mp3");
  soundOperatorGameStart = loadSound("sounds/operator_game_start.mp3");
  for (let i = 1; i <= 3; i++) {
    soundOperatorTiers.push(loadSound("sounds/operator_tier" + i + ".mp3"));
  }
  soundMenuTheme     = loadSound("sounds/menu_theme.mp3");
  soundGameplayTheme = loadSound("sounds/gameplay_theme.mp3");

  // Load all 13 small and 13 large asteroid images
  for (let i = 1; i <= 13; i++) {
    let num = String(i).padStart(3, "0");
    smallAsteroidImgs.push(loadImage("images/asteroid_images/small_asteroid" + num + ".png"));
    largeAsteroidImgs.push(loadImage("images/asteroid_images/large_asteroid" + num + ".png"));
  }
}


// =============================================================
//  SETUP
// =============================================================
function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont("monospace");

  laserGroup    = new Group();
  asteroidGroup = new Group();

  bgVideo = createVideo('videos/stars.mp4');
  bgVideo.elt.muted    = true;
  bgVideo.elt.loop     = true;
  bgVideo.elt.autoplay = true;
  bgVideo.elt.preload  = 'auto';
  bgVideo.hide();

  // Restore high score from localStorage if a previous session saved one
  let saved = getItem('baseDefender_highScore');
  if (saved && saved.score > 0) {
    highScore       = saved.score;
    leaderboardData = saved;
  }

  soundMenuTheme.setVolume(0.5);
  soundMenuTheme.loop();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}


// =============================================================
//  DRAW LOOP
// =============================================================
function draw() {
  background(0);
  image(bgVideo, 0, 0, width, height);

  switch (currentScene) {
    case LOADING:        drawLoadingScene();        break;
    case MAIN_MENU:      drawMainMenuScene();       break;
    case PLAY:           drawPlayScene();           break;
    case LEADERBOARD:    drawLeaderboardScene();    break;
    case GAME_OVER:      drawGameOverScene();       break;
    case BASE_EXPLODING: drawBaseExplodingScene();  break;
  }

  if (currentScene === PLAY) noCursor();
  else cursor(ARROW);
}


// =============================================================
//  SOUND HELPER
// =============================================================
// cleans up audio node when sound finishes
function playSound(sound) {
  let source = getAudioContext().createBufferSource();
  source.buffer = sound.buffer;
  source.connect(getAudioContext().destination);
  source.onended = () => source.disconnect();
  source.start();
}


// =============================================================
//  CROSSHAIR
// =============================================================
function drawCrosshair() {
  let cx = mouseX;
  let cy = mouseY;
  stroke(...colours.cyan);
  strokeWeight(1);
  noFill();
  // four arms with a small gap at the centre
  line(cx - 22, cy, cx - 5, cy);
  line(cx +  5, cy, cx + 22, cy);
  line(cx, cy - 22, cx, cy - 5);
  line(cx, cy +  5, cx, cy + 22);
}


// =============================================================
//  LAYOUT HELPERS
// =============================================================

// y coordinate of the top of the base strip
function getBaseTopY() {
  return height - BASE_HEIGHT;
}

// x positions of all five cannons  [side, side, MAIN, side, side]
// Divides screen into 6 equal sections — every gap is identical (width/6)
function getCannonXPositions() {
  return [
    width * (1/6),   // 16.7%
    width * (2/6),   // 33.3%
    width * (3/6),   // 50.0%  ← main cannon
    width * (4/6),   // 66.7%
    width * (5/6)    // 83.3%
  ];
}

// Shield arc parameters (shared between drawing and collision)
function getShieldParams() {
  let baseY = getBaseTopY();
  return {
    // centre and radius
    cx: width / 2,
    cy: baseY + 60,
    rx: width * 0.6,
    ry: 220
  };
}

// Button hover test using geometry
function isMouseOverButton(btnY, halfW) {
  return mouseY > btnY - 22 && mouseY < btnY + 22 &&
         mouseX > width / 2 - halfW && mouseX < width / 2 + halfW;
}

// Compute button hitbox half-width from label text
function getButtonHalfW(label, size) {
  textSize(size);
  return textWidth(label) / 2;
}

// Hover detector — wraps isMouseOverButton and plays hover sound on first entry.
// Each button must have a unique id so entry is detected correctly.
// IDs in use: 0=PLAY, 1=HOW TO PLAY, 2=LEADERBOARD, 3=BACK, 4=RETURN TO MENU, 5=RESET SCORE, 6=INFO, 7=POPUP BACK
function hoverDetector(btnY, halfW, id) {
  let hov = isMouseOverButton(btnY, halfW);
  if (hov && lastHoveredButton !== id) playSound(soundHover);
  if (hov) {
    lastHoveredButton = id;
  } else if (lastHoveredButton === id) {
    lastHoveredButton = -1;
  }
  return hov;
}


// =============================================================
//  SCENE 0 — LOADING / TUTORIAL
// =============================================================
function drawLoadingScene() {
  textAlign(CENTER, CENTER);
  noStroke();

  // title
  fill(...colours.white);
  textSize(52);
  text("BASE DEFENDER", width / 2, height * 0.11);

  stroke(...colours.darkGrey);
  strokeWeight(1);
  line(width / 2 - 270, height * 0.18, width / 2 + 270, height * 0.18);
  noStroke();

  // story
  fill(...colours.grey);
  textSize(15);
  let story = [
    "Year 3147.  Earth can no longer sustain life, humanity survives in orbit.",
    "The Galactic Federation's last defence base is under siege.",
    "Weaponised asteroids rain from the skies, launched by an unknown force.",
    "You are the Base Commander. The Federation Dome is all that stands between",
    "humanity and total extinction."
  ];
  for (let i = 0; i < story.length; i++) {
    text(story[i], width / 2, height * 0.22 + i * 25);
  }

  stroke(...colours.darkGrey);
  line(width / 2 - 200, height * 0.42, width / 2 + 200, height * 0.42);
  noStroke();

  // controls
  fill(...colours.white);
  textSize(18);
  text("CONTROLS", width / 2, height * 0.47);

  let controls = [
    ["MOUSE", "Aim cannon"],
    ["SPACE", "Fire laser beam (1-second cooldown)"],
    ["F",     "Fire 4 laser beams that track the nearest targets (10-second cooldown)"]
  ];
  textSize(14);
  for (let i = 0; i < controls.length; i++) {
    let y = height * 0.53 + i * 26;
    textAlign(RIGHT, CENTER);
    fill(...colours.cyan);
    text(controls[i][0], width / 2 - 16, y);
    textAlign(LEFT, CENTER);
    fill(...colours.grey);
    text(controls[i][1], width / 2 + 16, y);
  }
  textAlign(CENTER, CENTER);

  stroke(...colours.darkGrey);
  line(width / 2 - 200, height * 0.68, width / 2 + 200, height * 0.68);
  noStroke();

  fill(...colours.cyan);
  textSize(14);
  text("Shields absorb asteroid impacts and regenerate over time.", width / 2, height * 0.73);
  text("If the shields are down, the base takes direct hits — it has 3 health.", width / 2, height * 0.77);
  text("Base health does not regenerate. When it reaches zero, it's over.", width / 2, height * 0.81);

  // pulsing prompt
  let pulse = int(map(sin(frameCount * 0.07), -1, 1, 120, 255));
  fill(pulse);
  textSize(16);
  text("[ PRESS ANY KEY TO CONTINUE ]", width / 2, height * 0.89);
}


// =============================================================
//  SCENE 1 — MAIN MENU
// =============================================================
function drawMainMenuScene() {
  textAlign(CENTER, CENTER);
  noStroke();

  fill(...colours.white);
  textSize(68);
  text("BASE DEFENDER", width / 2, height * 0.22);

  fill(...colours.darkBlue);
  textSize(13);
  text("I N S P I R E D   B Y   M I S S I L E   C O M M A N D   A N D   F T L", width / 2, height * 0.32);

  // MAIN MENU BUTTONS
  let labels = ["PLAY", "HOW TO PLAY", "LEADERBOARD"];
  let startY = height * 0.50;
  for (let i = 0; i < labels.length; i++) {
    let optY    = startY + i * 65;
    let halfW   = getButtonHalfW(labels[i], 30);  // measure at hover size
    let hovered = hoverDetector(optY, halfW, i);
    if (hovered) {
      fill(...colours.cyan);
      textSize(30);
    } else {
      fill(...colours.lightGrey);
      textSize(24);
    }
    text(labels[i], width / 2, optY);
  }

  fill(...colours.darkBlue);
  textSize(12);
  text("Made by Cliff Lee", width / 2, height * 0.95);
}


// =============================================================
//  SCENE 2 — PLAY
// =============================================================
function startGame() {
  soundAirLeaking.stop();
  score                   = 0;
  baseHealth              = MAX_BASE_HEALTH;
  baseDamageWarningTimer  = 0;
  baseDamageWarningMsg    = "";
  shields                 = MAX_SHIELDS;
  shieldRegenTimer        = 0;
  laserCooldown           = 0;
  specialCooldown         = 0;
  asteroidTimer           = 0;
  gameStartFrame          = frameCount;
  lastTier                = 1;
  tierWarningTimer        = 0;
  laserGroup.removeSprites();
  asteroidGroup.removeSprites();
  particles = [];

  soundMenuTheme.stop();
  soundGameplayTheme.setVolume(0.5);
  soundGameplayTheme.loop();
  playSound(soundOperatorGameStart);
  currentScene = PLAY;
}

// ── end game ─────────────────────────────────────────────────
function endGame() {
  let previousBest = leaderboardData ? leaderboardData.score : 0;
  if (score > previousBest) {
    highScore = score;
    persistHighScore();
  }
  soundAirLeaking.stop();
  soundGameplayTheme.stop();
  soundMenuTheme.setVolume(0.5);
  soundMenuTheme.loop();
  spawnBaseEvaporationParticles();
  baseExplodeTimer = 180;          // 3 seconds
  currentScene = BASE_EXPLODING;
}

function drawPlayScene() {
  updateGameLogic();
  emitBaseDamageParticles(); // emit when base damaged
  drawShield();
  drawBase();
  drawCannons();
  drawSprites();

  // ── Debug mode (For developer only) ────────────────────────
  if (DEBUG_HITBOXES) {
    noFill();
    stroke(...colours.debugGreen, 150);
    strokeWeight(2);
    for (let i = 0; i < asteroidGroup.length; i++) {
      let a = asteroidGroup[i];
      if (a) {
        rectMode(CENTER);
        rect(a.position.x, a.position.y, a.width, a.height);
        rectMode(CORNER);
      }
    }
  }

  updateParticles();  // explosion particles effect
  if (baseHealth === 1) drawDangerVignette();
  drawHUD();
  drawTierWarning();
  drawCrosshair();
}

// ── game logic (every frame) ─────────────────────────────────
function updateGameLogic() {
  if (laserCooldown > 0) {
    laserCooldown--;
    if (laserCooldown === 0) playSound(soundWeaponReady);
  }
  if (specialCooldown > 0) {
    specialCooldown--;
    if (specialCooldown === 0) playSound(soundBarrageReady);
  }

  // shield regen
  if (shields < MAX_SHIELDS) {
    shieldRegenTimer++;
    if (shieldRegenTimer >= SHIELD_REGEN_FRAMES) {
      shields++;
      shieldRegenTimer = 0;
      playSound(soundShieldRecharge);
    }
  }

  // asteroid spawning — change of rate per tier (+1 tier every 60 seconds, tier 4 = max)
  let tier = getDifficultyTier();
  if (tier > lastTier) {
    lastTier         = tier;
    tierWarningTimer = 300;  // show alert for 5 seconds
    playSound(soundNextTierWarning);
    let tierIndex = tier - 2;  // tier 2 at index 0, tier 4 at index 2
    setTimeout(() => { playSound(soundOperatorTiers[tierIndex]); }, 2000);
  }
  let spawnInterval;
  if      (tier === 1) spawnInterval = 180;  // every 3 s
  else if (tier === 2) spawnInterval = 240;  // every 4 s
  else if (tier === 3) spawnInterval = 300;  // every 5 s
  else                 spawnInterval = 120;  // every 2 s (tier 4)

  asteroidTimer++;
  if (asteroidTimer >= spawnInterval) {
    asteroidTimer = 0;
    spawnAsteroids(tier);
  }

  updateHomingLasers();     // steer homing lasers toward their targets
  checkLaserCollisions();
  checkAsteroidCollisions();
}

// =============================================================
//  BASE SYSTEM
// =============================================================
// ── draw — base (full-width strip) ───────────────────────────
function drawBase() {
  let y = getBaseTopY();

  fill(...colours.black);
  noStroke();
  rect(0, y, width, BASE_HEIGHT);

  stroke(...colours.white);
  strokeWeight(2);
  line(0, y, width, y);
}

// ── draw — shield ────────────────────────────────────────────
function drawShield() {
  let sp = getShieldParams();

  if (shields > 0) {
    push();

    let alpha  = map(shields, 1, MAX_SHIELDS, 120, 255);  // map for brightness range
    let weight = 3 + shields * 2;
    noFill();
    stroke(...colours.shieldBlue, alpha);
    strokeWeight(weight);

    drawingContext.shadowBlur  = 100;
    drawingContext.shadowColor = `rgb(${colours.shieldBlue[0]}, ${colours.shieldBlue[1]}, ${colours.shieldBlue[2]})`;

    // Shield dome
    arc(sp.cx, sp.cy, sp.rx * 2, sp.ry * 2, PI, TWO_PI);

    pop();
  }
}

// ── draw — cannons ───────────────────────────────────────────
function drawCannons() {
  let positions = getCannonXPositions();
  let cy = getBaseTopY();
  let specialCharge = 1 - (specialCooldown / SPECIAL_COOLDOWN_FRAMES);

  for (let i = 0; i < positions.length; i++) {
    let isMain = (i === 2);
    drawCannon(positions[i], cy, isMain, specialCharge);
  }
}

// Draw individual cannon
function drawCannon(x, y, isMain, specialCharge) {
  push();
  translate(x, y);

  // Sizes based on cannon type
  let w;
  let h;
  if (isMain) {
    w = CANNON_BARREL_W;
    h = CANNON_BARREL_H;
  } else {
    w = CANNON_BARREL_W * 0.7;
    h = CANNON_BARREL_H * 0.7;
  }

  // Colors based on cannon type
  let color1;
  let color2;
  let color3;
  if (isMain) {
    color1 = colours.mainCannonGlow[0];
    color2 = colours.mainCannonGlow[1];
    color3 = colours.mainCannonGlow[2];
  } else {
    color1 = colours.sideCannonGlow[0];
    color2 = colours.sideCannonGlow[1];
    color3 = colours.sideCannonGlow[2];
  }

  // Charge ratio based on cannon type
  let charge;
  if (isMain) {
    charge = 1 - (laserCooldown / LASER_COOLDOWN_FRAMES);
  } else {
    charge = specialCharge;
  }

  // Glow effect when cannon is fully charged
  if (charge >= 1) {
    drawingContext.shadowBlur = 40;
  } else {
    drawingContext.shadowBlur = 0;
  }
  drawingContext.shadowColor = `rgb(${color1}, ${color2}, ${color3})`;
  rectMode(CENTER);

  // Draw cannon frame
  stroke(color1, color2, color3, 210);
  strokeWeight(2);
  fill(...colours.black);
  rect(0, -h / 2, w, h, 2);

  // Draw charge bar
  drawingContext.shadowBlur = 0;
  let barH = h * charge;
  noStroke();
  fill(...colours.white, 230);
  if (barH > 0) {
    rect(0, -(barH / 2), 15, barH);
  }

  rectMode(CORNER);
  pop();
}

// Pulsing red radial vignette drawn over the game at health 1
function drawDangerVignette() {
  let alpha    = map(sin(frameCount * 0.08), -1, 1, 30, 100) / 255;
  let gradient = drawingContext.createRadialGradient(
    width / 2, height / 2, height * 0.25,
    width / 2, height / 2, height * 0.85
  );
  gradient.addColorStop(0, `rgba(${colours.darkRed[0]}, ${colours.darkRed[1]}, ${colours.darkRed[2]}, 0)`);
  gradient.addColorStop(1, `rgba(${colours.darkRed[0]}, ${colours.darkRed[1]}, ${colours.darkRed[2]}, ${alpha})`);
  drawingContext.fillStyle = gradient;
  drawingContext.fillRect(0, 0, width, height);
}


// =============================================================
//  LASER SYSTEM
// =============================================================
// ── firing ───────────────────────────────────────────────────
function fireLaser() {
  if (laserCooldown > 0) return;

  let cx = width / 2;
  let cy = getBaseTopY();

  // Fire toward the cursor
  let fireAngle = atan2(mouseY - cy, mouseX - cx);

  let m = createSprite(cx, cy, 5, 12);
  m.setVelocity(cos(fireAngle) * LASER_SPEED, sin(fireAngle) * LASER_SPEED);
  m.rotation   = degrees(fireAngle) + 90;
  m.shapeColor = color(...colours.cyan);
  m.life       = 200;   // remove laser sprite after 200 frames
  laserGroup.add(m);

  playSound(soundFireLaser);
  laserCooldown = LASER_COOLDOWN_FRAMES;
}

function fireSpecialAbility() {
  if (specialCooldown > 0) return;
  if (asteroidGroup.length === 0) return;

  let cy             = getBaseTopY();
  let sideXPositions = getCannonXPositions().filter((_, i) => i !== 2);

  // Sort all asteroids by distance from base in array
  let sorted = [];
  for (let i = 0; i < asteroidGroup.length; i++) sorted.push(asteroidGroup[i]);
  sorted.sort((a, b) =>
    dist(width / 2, cy, a.position.x, a.position.y) -
    dist(width / 2, cy, b.position.x, b.position.y)
  );

  let count = min(sorted.length, sideXPositions.length); // max 4

  for (let i = 0; i < count; i++) {
    let fromX  = sideXPositions[i];
    let target = sorted[i];

    // Initial direction straight toward the target
    let dx = target.position.x - fromX;
    let dy = target.position.y - cy;
    let d  = sqrt(dx * dx + dy * dy);

    let m = createSprite(fromX, cy, 5, 12);
    m.setVelocity((dx / d) * LASER_SPEED, (dy / d) * LASER_SPEED);
    m.rotation       = degrees(atan2(dy, dx)) + 90;
    m.shapeColor     = color(...colours.gold);
    m._homingTarget  = target;  // unique asteroid locked per laser
    m.life           = 200;     // remove laser sprite after 200 frames
    m.friction       = 0.03;
    laserGroup.add(m);
  }

  playSound(soundFireBarrage);
  specialCooldown = SPECIAL_COOLDOWN_FRAMES;
}

// ── Homing laser system ──────────────────────────────────────
function updateHomingLasers() {
  for (let i = 0; i < laserGroup.length; i++) {
    let m = laserGroup[i];
    if (!m || !m._homingTarget) continue;

    let target = m._homingTarget;

    // Verify the locked target is still alive in asteroidGroup
    let targetAlive = false;
    for (let j = 0; j < asteroidGroup.length; j++) {
      if (asteroidGroup[j] === target) { targetAlive = true; break; }
    }
    // If target is destroyed, set friction to 0
    if (!targetAlive) {
      m._homingTarget = null;
      m.friction = 0;
      continue;
    }

    // Accelerate toward the target — speed builds up, capped by friction (homing-missile feel)
    m.attractionPoint(0.5, target.position.x, target.position.y);
    m.rotation = degrees(atan2(m.velocity.y, m.velocity.x)) + 90;
  }
}

// ── collision detection ──────────────────────────────────────
function checkLaserCollisions() {
  for (let mi = laserGroup.length - 1; mi >= 0; mi--) {
    let m = laserGroup[mi];
    if (!m) continue;
    for (let ai = asteroidGroup.length - 1; ai >= 0; ai--) {
      let a = asteroidGroup[ai];
      if (!a) continue;
      // Hitbox: full img.width × img.height
      if (m.overlap(a)) {
        // capture data before removal for spawnAsteroidEvaporationParticles()
        let ax   = a.position.x;
        let ay   = a.position.y;
        let type = a._asteroidType;

        let aSize = a.width;
        m.remove();
        a.remove();

        spawnAsteroidEvaporationParticles(ax, ay, aSize, type);
        playSound(random(soundAsteroidHits));

        // Points system: basic and fragment = 1, large = 2, fast = 3
        if      (type === 'fast')  score += 3;
        else if (type === 'large') score += 2;
        else                       score += 1; // basic and fragment

        if (score > highScore) highScore = score;

        // Large asteroid splits into 3 small basic asteroids aimed at the base
        if (type === 'large') spawnFragments(ax, ay);

        break;
      }
    }
  }
}


// =============================================================
//  ASTEROID SYSTEM
// =============================================================
// ── difficulty ───────────────────────────────────────────────
function getDifficultyTier() {
  let s = (frameCount - gameStartFrame) / 60; // seconds survived
  if (s < 60)  return 1;   // Tier 1: 0 - 60s
  if (s < 120) return 2;   // Tier 2: 60 - 120s
  if (s < 180) return 3;   // Tier 3: 120 - 180s
  return 4;                // Tier 4: 180s+
}

// Tier 1 : 100% basic
// Tier 2 : 80% basic, 20% large
// Tier 3 : 70% basic, 20% large, 10% fast
// Tier 4 : 60% basic, 20% large, 20% fast
function pickAsteroidType(tier) {
  let roll = random(1);
  if (tier === 1) {
    return 'basic';
  } else if (tier === 2) {
    if (roll < 0.80) return 'basic';
    return 'large';
  } else if (tier === 3) {
    if (roll < 0.70) return 'basic';
    if (roll < 0.90) return 'large';
    return 'fast';
  } else {
    if (roll < 0.60) return 'basic';
    if (roll < 0.80) return 'large';
    return 'fast';
  }
}

// ── spawn rates ──────────────────────────────────────────────────
// Tier 1: 2 every 3s
// Tier 2: 2–3 every 4s
// Tier 3: 3–4 every 5s
// Tier 4: 2 every 2s
function spawnAsteroids(tier) {
  let count;
  if      (tier === 1) count = 2;
  else if (tier === 2) count = floor(random(2, 4));  // 2 or 3
  else if (tier === 3) count = floor(random(3, 5));  // 3 or 4
  else                 count = 2;

  for (let i = 0; i < count; i++) {
    spawnAsteroid(pickAsteroidType(tier));
  }
}

// Creates a single asteroid sprite aimed at the base
function spawnAsteroid(type) {
  let spawnX  = random(20, width - 20);
  let spawnY  = -25;
  let targetX = random(30, width - 30);
  let targetY = getBaseTopY();

  let dx = targetX - spawnX;
  let dy = targetY - spawnY;
  let d  = sqrt(dx * dx + dy * dy);

  let spd, img, tintCol;

  if (type === 'basic') {
    spd     = random(SPEED_SLOW, SPEED_MEDIUM);
    img     = random(smallAsteroidImgs);
    tintCol = null;
  } else if (type === 'large') {
    spd     = random(SPEED_SLOW * 0.7, SPEED_SLOW);
    img     = random(largeAsteroidImgs);
    tintCol = color(150, 90, 40);              // brown tint
  } else {
    spd     = random(SPEED_FAST * 0.9, SPEED_FAST * 1.1);
    img     = random(smallAsteroidImgs);
    tintCol = color(160, 20, 20);              // blood red tint
  }

  let a = createSprite(spawnX, spawnY, img.width, img.height);
  a.setVelocity((dx / d) * spd, (dy / d) * spd);
  a.rotation      = random(360);
  a.image         = img;
  a._tintColor    = tintCol;
  a._asteroidType = type;

  // Apply tinting
  a.draw = function() {
    imageMode(CENTER);
    if (this._tintColor) { tint(this._tintColor); }
    image(this.image, 0, 0, this.width, this.height);
    noTint();
    imageMode(CORNER);
  };

  asteroidGroup.add(a);
}

// Large asteroids break into 3 small fragments aimed at the base
function spawnFragments(x, y) {
  for (let i = 0; i < 3; i++) {
    let targetX = random(30, width - 30);
    let targetY = getBaseTopY();

    let dx  = targetX - x;
    let dy  = targetY - y;
    let d   = sqrt(dx * dx + dy * dy);
    let spd = random(SPEED_SLOW, SPEED_MEDIUM);

    let img  = random(smallAsteroidImgs);
    let frag = createSprite(x, y, img.width, img.height);
    frag.setVelocity((dx / d) * spd, (dy / d) * spd);
    frag.rotation      = random(360);
    frag.image         = img;
    frag._asteroidType = 'fragment';

    frag.draw = function() {
      imageMode(CENTER);
      image(this.image, 0, 0, this.width, this.height);
      imageMode(CORNER);
    };

    asteroidGroup.add(frag);
  }
}

function checkAsteroidCollisions() {
  let sp      = getShieldParams();
  let baseTopY = getBaseTopY();

  for (let i = asteroidGroup.length - 1; i >= 0; i--) {
    let a = asteroidGroup[i];
    if (!a) continue;

    // ── shield hit ───────────────────────────────────────────
    if (shields > 0) {
      let dx = a.position.x - sp.cx;
      let dy = a.position.y - sp.cy;
      let rx = sp.rx + a.width  / 2;
      let ry = sp.ry + a.height / 2;
      let inEllipse = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1.0;
      if (inEllipse) {
        shields--;
        shieldRegenTimer = 0;
        a.remove();
        playSound(random(soundShieldHits));
        if (shields === 0) {
          playSound(soundShieldDeactivated);
          spawnShieldEvaporationParticles();  // evaporation if shields = 0/3
        }
        continue;
      }
    }

    // ── base hit ─────────────────────────────────────────────
    if (a.position.y >= baseTopY - 10) {
      a.remove();
      baseHealth--;
      baseDamageWarningTimer = 420;
      if (baseHealth === 2) {
        baseDamageWarningMsg = "⚠  WARNING! HULL DAMAGE DETECTED";
        playSound(soundBaseHit1);
        playSound(soundBaseWarning);
        soundAirLeaking.loop();
      } else if (baseHealth === 1) {
        baseDamageWarningMsg = "⚠  WARNING! CRITICAL DAMAGE TAKEN";
        playSound(soundBaseHit2);
        playSound(soundBaseWarning);
        // Air leak already looping from baseHealth === 2
      }
      if (baseHealth <= 0) {
        playSound(soundBaseDestroyed);
        endGame();
        return;
      }
    }
  }
}


// =============================================================
//  PARTICLE SYSTEM
// =============================================================
// ── particles ────────────────────────────────────────────────
// Updates, draws, and removes all active particles each frame
function updateParticles() {
  noStroke();
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x    += p.vx;
    p.y    += p.vy;
    p.vx   *= 0.93;
    p.vy   *= 0.93;
    p.life -= p.decay;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    // shrink and fade effect
    let sz = p.size * p.life; 
    fill(p.r, p.g, p.b, p.life * 255);
    ellipse(p.x, p.y, sz, sz);
  }
}

// Spawns N particles at (x, y) — count and size scale with asteroid hitbox size
function spawnAsteroidEvaporationParticles(x, y, asteroidSize, type) {
  let count = floor(map(asteroidSize, 30, 103, 50, 100)); // min/max particle count

  let r, g, b;
  if      (type === 'large')    { r = 200; g = 110; b =  40; }  // orange-brown
  else if (type === 'fast')     { r = 220; g =  30; b =  30; }  // blood red
  else                          { r = 210; g = 210; b = 210; }  // white-grey

  for (let i = 0; i < count; i++) {
    let angle = random(TWO_PI);
    let spd   = random(1, asteroidSize * 0.2); // particle spread
    particles.push({
      x: x,  y: y,
      vx: cos(angle) * spd,
      vy: sin(angle) * spd,
      life:  1.0,
      decay: 1 / 60,
      size:  random(2, asteroidSize * 0.10),
      r: r,  g: g,  b: b
    });
  }
}

// Spawns blue particles along the shield arc when the last shield is lost
function spawnShieldEvaporationParticles() {
  let sp = getShieldParams();
  for (let angle = PI; angle <= TWO_PI; angle += 0.05) {
    let x = sp.cx + sp.rx * cos(angle);
    let y = sp.cy + sp.ry * sin(angle);
    let count = floor(random(2, 5));
    for (let i = 0; i < count; i++) {
      let outAngle = atan2(y - sp.cy, x - sp.cx) + random(-0.4, 0.4);
      let spd = random(0.5, 3);
      particles.push({
        x: x + random(-5, 5),
        y: y + random(-5, 5),
        vx: cos(outAngle) * spd,
        vy: sin(outAngle) * spd,
        life: 120 / 255,
        decay: (120 / 255) / 180,
        size: random(8, 20),
        r: colours.shieldBlue[0],  g: colours.shieldBlue[1],  b: colours.shieldBlue[2]
      });
    }
  }
}

// Fills the particles array with smoke + fire erupting from the full base width
function spawnBaseEvaporationParticles() {
  let baseY = getBaseTopY();
  for (let x = 0; x < width; x += 10) {
    // Smoke / debris — grey, slow, long-lived
    let smokeCount = floor(random(4, 8));
    for (let i = 0; i < smokeCount; i++) {
      let angle = random(-PI * 0.9, -PI * 0.1);
      let spd   = random(0.5, 4);
      particles.push({
        x: x + random(-5, 5),
        y: baseY + random(0, BASE_HEIGHT),
        vx: cos(angle) * spd,  
        vy: sin(angle) * spd,
        life: 1.0,
        decay: 1 / 180,
        size: random(4, 18),
        r: 180,  g: 180,  b: 185
      });
    }
    // Fire — orange, faster, shorter-lived
    let fireCount = floor(random(2, 5));
    for (let i = 0; i < fireCount; i++) {
      let angle = random(-PI * 0.85, -PI * 0.15);
      let spd   = random(1, 6);
      particles.push({
        x: x + random(-5, 5),  
        y: baseY + random(0, 10),
        vx: cos(angle) * spd,  
        vy: sin(angle) * spd,
        life: 1.0,
        decay: 1 / 120,
        size: random(3, 10),
        r: 255,  g: floor(random(80, 180)),  b: 20
      });
    }
  }
}

// Emit smoke/fire from base vents each frame, intensity increases when health = 1/3
function emitBaseDamageParticles() {
  if (baseHealth >= MAX_BASE_HEALTH) return;
  let baseY      = getBaseTopY();
  let smokeVents = [width * SMOKE_VENT_L, width * SMOKE_VENT_R];

  if (baseHealth === 2) {
    // Thin smoke
    for (let v of smokeVents) {
      for (let i = 0; i < 5; i++) {
        let angle = random(-PI * 0.65, -PI * 0.35);
        let spd   = random(2, 5);
        particles.push({
          x: v + random(-5, 5),
          y: baseY,
          vx: cos(angle) * spd,  
          vy: sin(angle) * spd,
          life: 1.0,  decay: 1/90,
          size: random(1, 4),    // thin
          r: 150,  g: 150,  b: 155
        });
      }
    }
  } else if (baseHealth === 1) {
    // Heavy smoke
    for (let v of smokeVents) {
      for (let i = 0; i < 6; i++) {
        let angle = random(-PI * 0.75, -PI * 0.25);
        let spd   = random(0.5, 2.5);
        particles.push({
          x: v + random(-8, 8),  
          y: baseY,
          vx: cos(angle) * spd,  
          vy: sin(angle) * spd,
          life: 1.0,  
          decay: 1/120,
          size: random(4, 12),
          r: 150,  g: 150,  b: 155
        });
      }
    }

    // Fire sparks from separate vent positions
    if (random() < 0.4) {
      let fireVents = [width * FIRE_VENT_L, width * FIRE_VENT_R];
      let fireCount = floor(random(2, 5));
      for (let i = 0; i < fireCount; i++) {
        let v     = random(fireVents);
        let angle = random(-PI * 0.85, -PI * 0.15);
        let spd   = random(1, 4);
        particles.push({
          x: v + random(-8, 8),  
          y: baseY,
          vx: cos(angle) * spd,  
          vy: sin(angle) * spd,
          life: 1.0,  
          decay: 1/60,
          size: random(2, 6),
          r: 255,  g: floor(random(80, 180)),  b: 20
        });
      }
    }
  }
}


// =============================================================
//  HUD
// =============================================================
// ── Top left: Status, Top right: Score and timer ─────────────
function drawHUD() {
  noStroke();
  textAlign(LEFT, TOP);
  textSize(14);

  // 1st row: Base health status
  fill(...colours.brightRed);
  if (baseHealth > 1 || (frameCount % 30) < 15) {
    text("Base Health: " + baseHealth + " / " + MAX_BASE_HEALTH, 20, 20);
  }

  // Flash warning when base hit
  if (baseDamageWarningTimer > 0) {
    baseDamageWarningTimer--;
    if ((frameCount % 30) < 15) {  // every 0.5 seconds
      fill(...colours.gold);
      textSize(30);
      text(baseDamageWarningMsg, width - 600, height - 600);
      textSize(14);
    }
  }

  // 2nd row: Shields status
  if (shields > 0) {
    fill(...colours.shieldBlue);
    text("Shields: " + shields + " / " + MAX_SHIELDS, 20, 42);
  } else {
    if ((frameCount % 40) < 20) {
      fill(...colours.red);
      text("SHIELDS INACTIVE", 20, 42);
    }
  }

  // 3rd row: Laser barrage status
  fill(...colours.gold);
  if (specialCooldown > 0) {
    text("Laser Barrage: RECHARGING " + ceil(specialCooldown / 60) + "s", 20, 64);
  } else {
    text("Laser Barrage: READY [F]", 20, 64);
  }

  // score + timer
  fill(...colours.white);
  textSize(18);
  textAlign(LEFT, TOP);
  text("SCORE", width - 130, 20);
  textAlign(RIGHT, TOP);
  text(score, width - 20, 20);

  fill(...colours.mediumGrey);
  textSize(13);
  textAlign(LEFT, TOP);
  text("BEST", width - 130, 46);
  textAlign(RIGHT, TOP);
  text(highScore, width - 20, 46);

  textAlign(LEFT, TOP);
  text("TIME", width - 130, 62);
  textAlign(RIGHT, TOP);
  text(floor((frameCount - gameStartFrame) / 60) + "s", width - 20, 62);
}

// ── tier warning overlay ─────────────────────────────────────
function drawTierWarning() {
  if (tierWarningTimer <= 0) return;
  tierWarningTimer--;
  if ((frameCount % 60) < 30) {  // 1 second
    textAlign(CENTER, CENTER);
    noStroke();
    fill(...colours.darkRed);
    textSize(28);
    text("⚠  ALERT! NEW WAVE OF ASTEROIDS INBOUND!  ⚠", width / 2, height * 0.5);
  }
}


// ============================================================
//  SCENE 3 — LEADERBOARD
// ============================================================
function getDisplayLeaderboardData() {
  if (highScore > 0 && leaderboardData) {
    return { score: highScore, date: leaderboardData.date, time: leaderboardData.time };
  }
  if (highScore > 0) return { score: highScore, date: "—", time: 0 };
  if (leaderboardData && leaderboardData.score > 0) return leaderboardData;
  return { score: 0, date: "—", time: 0 };
}

function getRank(score) {
  // Novice: 0 - 199 pts
  // Elite: 200 - 299 pts
  // Master: 300 - 399 pts
  // Grandmaster: 400+ pts
  if (score >= 400) return "GRANDMASTER";
  if (score >= 300) return "MASTER";
  if (score >= 200) return "ELITE";
  return "NOVICE";
}

function drawRankInfoPopup() {
  // Overlay
  fill(...colours.black, 200);
  noStroke();
  rect(0, 0, width, height);

  // Popup box
  let pw = 320;
  let ph = 280;
  let px = width / 2 - pw / 2;
  let py = height / 2 - ph / 2;

  stroke(...colours.cyan);
  strokeWeight(2);
  fill(...colours.navyBlue);
  rectMode(CENTER);
  rect(width / 2, height / 2, pw, ph, 10);
  rectMode(CORNER);
  noStroke();

  // Title
  fill(...colours.cyan);
  textAlign(CENTER, TOP);
  textSize(18);
  text("RANK TIERS", width / 2, py + 20);

  // Rank list
  let startY = py + 50;
  let spacing = 50;
  let centerX = px + pw / 2;

  textAlign(CENTER, CENTER);

  // NOVICE
  fill(...colours.gold);
  textSize(13);
  text("NOVICE", centerX, startY);
  fill(...colours.grey);
  textSize(11);
  text("0 - 199 points", centerX, startY + 18);

  // ELITE
  fill(...colours.gold);
  textSize(13);
  text("ELITE", centerX, startY + spacing);
  fill(...colours.grey);
  textSize(11);
  text("200 - 299 points", centerX, startY + spacing + 18);

  // MASTER
  fill(...colours.gold);
  textSize(13);
  text("MASTER", centerX, startY + spacing * 2);
  fill(...colours.grey);
  textSize(11);
  text("300 - 399 points", centerX, startY + spacing * 2 + 18);

  // GRANDMASTER
  fill(...colours.gold);
  textSize(13);
  text("GRANDMASTER", centerX, startY + spacing * 3);
  fill(...colours.grey);
  textSize(11);
  text("400+ points", centerX, startY + spacing * 3 + 18);

  // Back button
  textAlign(CENTER, CENTER);
  let backY     = py + ph - 30;
  let popBackW  = getButtonHalfW("[ BACK ]", 22);
  let hovBack   = hoverDetector(backY, popBackW, 7);
  if (hovBack) {
    fill(...colours.cyan);
    textSize(22);
  } else {
    fill(...colours.brightGrey);
    textSize(18);
  }
  text("[ BACK ]", width / 2, backY);
}

function drawLeaderboardScene() {
  textAlign(CENTER, CENTER);
  noStroke();

  fill(...colours.white);
  textSize(42);
  text("LEADERBOARD", width / 2, height * 0.18);

  stroke(...colours.darkGrey);
  strokeWeight(1);
  line(width / 2 - 240, height * 0.26, width / 2 + 240, height * 0.26);
  noStroke();

  let data = getDisplayLeaderboardData();

  if (data.score > 0) {
    textAlign(CENTER, CENTER);
    fill(...colours.darkCyan);
    textSize(14);
    text("H I G H E S T  S C O R E", width / 2, height * 0.35);

    fill(...colours.cyan);
    textSize(80);
    text(data.score, width / 2, height * 0.48);

    let rank = getRank(data.score);
    fill(...colours.gold);
    textSize(18);
    text("RANK: " + rank, width / 2, height * 0.58);

    fill(...colours.grey);
    textSize(14);
    text("TIME SURVIVED " + data.time + "s", width / 2, height * 0.65);
    text("DATE  " + data.date, width / 2, height * 0.70);

  } else {
    fill(...colours.darkGrey);
    textSize(22);
    text("No score on record yet.", width / 2, height * 0.50);
    fill(...colours.darkGrey);
    textSize(14);
    text("Play a game to set your first score!", width / 2, height * 0.56);
  }

  // Back button
  textAlign(CENTER, CENTER);
  let btnY  = height * 0.84;
  let backW = getButtonHalfW("[ BACK ]", 22);
  let hov   = hoverDetector(btnY, backW, 3);
  if (hov) {
    fill(...colours.cyan);
    textSize(22);
  } else {
    fill(...colours.brightGrey);
    textSize(18);
  }
  text("[ BACK ]", width / 2, btnY);

  // Reset button
  let resetY   = height * 0.91;
  let resetW   = getButtonHalfW("[ RESET SCORE ]", 16);
  let hovReset = hoverDetector(resetY, resetW, 5);
  if (hovReset) {
    fill(...colours.red);
    textSize(16);
  } else {
    fill(...colours.darkReddish);
    textSize(13);
  }
  text("[ RESET SCORE ]", width / 2, resetY);

  // INFO BUTTON
  let infoY   = height * 0.77;
  let infoW   = getButtonHalfW("[ INFO ]", 22);
  let hovInfo = hoverDetector(infoY, infoW, 6);
  if (hovInfo) {
    fill(...colours.cyan);
    textSize(22);
  } else {
    fill(...colours.brightGrey);
    textSize(18);
  }
  text("[ INFO ]", width / 2, infoY);

  // ── Draw rank info popup if active ─────────────────────────
  if (showRankInfo) {
    drawRankInfoPopup();
  }
}


// =============================================================
//  SCENE 4 — BASE EXPLODING
// =============================================================
function drawBaseExplodingScene() {
  let progress = baseExplodeTimer / 180;   // 3 seconds
  let y = getBaseTopY();

  // Fade effect
  stroke(...colours.white, progress * 255);
  strokeWeight(1);
  fill(...colours.black, progress * 255);
  rect(0, y, width, BASE_HEIGHT);

  updateParticles();   // existing + evaporation particles advance each frame

  baseExplodeTimer--;
  if (baseExplodeTimer <= 0) currentScene = GAME_OVER;
}


// =============================================================
//  SCENE 5 — GAME OVER
// =============================================================
function drawGameOverScene() {
  fill(...colours.black, 200);
  noStroke();
  rect(0, 0, width, height);

  let bw  = min(520, width - 60);
  let bh  = 360;
  let bx  = width / 2 - bw / 2;
  let by  = height / 2 - bh / 2;

  stroke(...colours.cyan);
  strokeWeight(2);
  fill(...colours.navyBlue);
  rectMode(CENTER);
  rect(width / 2, height / 2, bw, bh, 10);
  rectMode(CORNER);
  noStroke();

  textAlign(CENTER, CENTER);

  fill(...colours.red);
  textSize(44);
  text("GAME OVER", width / 2, by + 72);

  stroke(...colours.darkGrey);
  strokeWeight(1);
  line(bx + 40, by + 112, bx + bw - 40, by + 112);
  noStroke();

  fill(...colours.white);
  textSize(22);
  text("SCORE " + score,     width / 2, by + 155);

  fill(...colours.gold);
  textSize(18);
  text("RANK: " + getRank(score), width / 2, by + 195);

  fill(...colours.lightGrey);
  textSize(16);
  text("PERSONAL BEST " + highScore, width / 2, by + 235);

  // Game over button
  let btnY    = by + bh - 65;
  let returnW = getButtonHalfW("RETURN TO MAIN MENU", 22);
  let hov     = hoverDetector(btnY, returnW, 4);
  if (hov) {
    fill(...colours.cyan);
    textSize(22);
  } else {
    fill(...colours.lightGrey);
    textSize(18);
  }
  text("RETURN TO MAIN MENU", width / 2, btnY);
}


// =============================================================
//  PERSIST HIGH SCORE
// =============================================================
function persistHighScore() {
  let today   = new Date();
  let dateStr = today.getFullYear() + "-" +
                String(today.getMonth() + 1).padStart(2, "0") + "-" +
                String(today.getDate()).padStart(2, "0");
  leaderboardData = {
    score: highScore,
    date:  dateStr,
    time:  floor((frameCount - gameStartFrame) / 60)
  };
  storeItem('baseDefender_highScore', leaderboardData);  // persists across page refreshes
}


// =============================================================
//  INPUT HANDLERS
// =============================================================
function keyPressed() {
  if (currentScene === LOADING) {
    bgVideo.play();
    currentScene = MAIN_MENU;
    return;
  }

  if (currentScene === PLAY) {
    if (keyCode === 32) {           // SPACE
      fireLaser();
      return false;                 // prevent page scroll
    }
    if (keyCode === 70) {           // F
      fireSpecialAbility();
    }
  }
}

function mouseClicked() {
  if (currentScene === MAIN_MENU) {
    let labels = ["PLAY", "HOW TO PLAY", "LEADERBOARD"];
    let startY = height * 0.50;
    for (let i = 0; i < labels.length; i++) {
      let optY  = startY + i * 65;
      let halfW = getButtonHalfW(labels[i], 30);
      if (isMouseOverButton(optY, halfW)) {
        if      (i === 0) startGame();
        else if (i === 1) currentScene = LOADING;
        else if (i === 2) currentScene = LEADERBOARD;
        break;
      }
    }
  }

  if (currentScene === LEADERBOARD) {
    // If popup is open, handle popup buttons
    if (showRankInfo) {
      let backY    = height / 2 + 140 - 30;
      let popBackW = getButtonHalfW("[ BACK ]", 22);
      if (isMouseOverButton(backY, popBackW)) {
        showRankInfo = false;
      }
    } else {
      // Handle leaderboard buttons
      let backW  = getButtonHalfW("[ BACK ]", 22);
      let resetW = getButtonHalfW("[ RESET SCORE ]", 16);
      let infoW  = getButtonHalfW("[ INFO ]", 22);
      if (isMouseOverButton(height * 0.84, backW)) currentScene = MAIN_MENU;
      if (isMouseOverButton(height * 0.91, resetW)) {
        removeItem('baseDefender_highScore');
        highScore       = 0;
        leaderboardData = { score: 0, date: "—", time: 0 };
      }
      if (isMouseOverButton(height * 0.77, infoW)) {
        showRankInfo = true;
      }
    }
  }

  if (currentScene === GAME_OVER) {
    let bh      = 360;
    let by      = height / 2 - bh / 2;
    let btnY    = by + bh - 65;
    let returnW = getButtonHalfW("RETURN TO MAIN MENU", 22);
    if (isMouseOverButton(btnY, returnW)) currentScene = MAIN_MENU;
  }
}