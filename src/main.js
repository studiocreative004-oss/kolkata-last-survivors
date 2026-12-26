import * as THREE from 'three';
import {
  INTRO_LINES,
  CHARACTERS,
  MAPS,
  STORY_CHAPTERS,
  SHOP_ITEMS,
  WEAPONS,
  BATTLE_BANTER,
  DIFFICULTIES
} from './data.js';
import { sfx } from './audio.js';
import { createRoadTexture, createSignTexture, createSkyGradientTexture } from './textures.js';
import { IntroMovie } from './introMovie.js';
import { CharacterStudio3D, createHeroMesh } from './selector3d.js';
import {
  createScaryZombie,
  buildColonialBuilding,
  buildSandbagWall,
  buildBurningBarrel,
  buildEmergencyVan,
  createAtmosphereField
} from './wwzAssets.js';

// ==================== DOM REFS ====================
const $ = (s) => document.querySelector(s);
const introScreen = $('#intro-screen');
const introCanvas = $('#intro-canvas');
const introCenter = $('#intro-center');
const introDialogue = $('#intro-dialogue');
const introTitle = $('#intro-title');
const startIntroBtn = $('#start-intro-btn');
const skipIntroBtn = $('#skip-intro-btn');
const lobbyScreen = $('#lobby-screen');
const gameRoot = $('#game-root');
const canvas = $('#game-canvas');
const minimapCanvas = $('#minimap-canvas');
const mmCtx = minimapCanvas.getContext('2d');

const ui = {
  dlgName: $('#dlg-name'),
  dlgRole: $('#dlg-role'),
  dlgBn: $('#dlg-bn'),
  dlgEn: $('#dlg-en'),
  dlgBar: $('#dlg-bar'),
  lobbyScrap: $('#lobby-scrap'),
  replayIntroBtn: $('#replay-intro-btn'),
  lobbyMuteBtn: $('#lobby-mute-btn'),
  tabStory: $('#tab-story'),
  tabDm: $('#tab-dm'),
  storyPanel: $('#story-panel'),
  dmPanel: $('#dm-panel'),
  chapterGrid: $('#chapter-grid'),
  mapGrid: $('#map-grid'),
  charGrid: $('#char-grid'),
  playBtn: $('#play-btn'),
  lobbyEyebrow: $('#lobby-eyebrow'),
  selectedSummary: $('#selected-summary'),
  bestScoreLabel: $('#best-score-label'),
  touchToggleBtn: $('#touch-toggle-btn'),
  muteBtn: $('#mute-btn'),
  pauseBtn: $('#pause-btn'),
  resumeBtn: $('#resume-btn'),
  restartBtn: $('#restart-btn'),
  lobbyBtn: $('#lobby-btn'),
  retryBtn: $('#retry-btn'),
  nextBtn: $('#next-btn'),
  endLobbyBtn: $('#end-lobby-btn'),
  pauseScreen: $('#pause-screen'),
  gameoverScreen: $('#gameover-screen'),
  shopScreen: $('#shop-screen'),
  shopBalance: $('#shop-balance'),
  shopItems: $('#shop-items'),
  shopCloseBtn: $('#shop-close-btn'),
  bossBarWrap: $('#boss-bar-wrap'),
  bossName: $('#boss-name'),
  bossHpText: $('#boss-hp-text'),
  bossBarFill: $('#boss-bar-fill'),
  storySub: $('#story-sub'),
  touchControls: $('#touch-controls'),
  desktopHints: $('#desktop-hints'),
  lockHint: $('#lock-hint'),
  hudMap: $('#hud-map'),
  hudMode: $('#hud-mode'),
  waveLabel: $('#wave-label'),
  scoreLabel: $('#score-label'),
  objectiveTitle: $('#objective-title'),
  objectiveDist: $('#objective-dist'),
  hudPortrait: $('#hud-portrait'),
  hudCharName: $('#hud-char-name'),
  hudCharRole: $('#hud-char-role'),
  hudAmmo: $('#hud-ammo'),
  hudGrenades: $('#hud-grenades'),
  healthBar: $('#health-bar'),
  healthText: $('#health-text'),
  staminaBar: $('#stamina-bar'),
  staminaText: $('#stamina-text'),
  hitMarker: $('#hit-marker'),
  damageFlash: $('#damage-flash'),
  adrenFlash: $('#adrenaline-flash'),
  waveBanner: $('#wave-banner'),
  toast: $('#toast'),
  hintQ: $('#hint-q'),
  hintE: $('#hint-e'),
  tInteract: $('#t-interact'),
  tAmmoCnt: $('#t-ammo-cnt'),
  tGrenadeCnt: $('#t-grenade-cnt'),
  tAdrenCd: $('#t-adren-cd'),
  tAdrenaline: $('#t-adrenaline'),
  tGrenade: $('#t-grenade'),
  pauseSub: $('#pause-sub'),
  endSub: $('#end-sub'),
  endTitle: $('#end-title'),
  endCopy: $('#end-copy'),
  endKills: $('#end-kills'),
  endScore: $('#end-score'),
  endScrap: $('#end-scrap')
};

// ==================== PERSISTENT SAVE ====================
const SAVE_KEY = 'kls_save_v2';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { scrap: 300, bestScore: 0, maxChapter: 1, unlocked: ['suvankar', 'joy', 'sreeja', 'kasturi'] };
}
let saveData = loadSave();
function persistSave() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
}

// ==================== SELECTION STATE ====================
let playMode = 'story'; // 'story' | 'deathmatch'
let selectedChapter = STORY_CHAPTERS[0];
let selectedMap = MAPS[0];
let selectedChar = CHARACTERS[0];
let selectedWeapon = WEAPONS[0];
let selectedOutfit = 'classical'; // 'classical' | 'western'
let squadMode = 'solo'; // 'solo' | 'lan'
let selectedDiffKey = 'normal';
let isMuted = false;

// 3D Character & Weapon Turntable Studio
const studioCanvas = $('#studio-canvas');
const studio = new CharacterStudio3D(studioCanvas);
const weaponGrid = $('#weapon-grid');
const weaponLabel = $('#weapon-label');
const outfitClassicalBtn = $('#outfit-classical');
const outfitWesternBtn = $('#outfit-western');
const squadSoloBtn = $('#squad-solo');
const squadLanBtn = $('#squad-lan');
const lanBox = $('#lan-box');
const lanUrlInput = $('#lan-url');
const lanConnectBtn = $('#lan-connect-btn');
const lanStatus = $('#lan-status');

// Real 4-Player LAN WebSocket client
let lanWs = null;
let lanMyId = null;
const lanRoster = new Map(); // id -> { id, name, charId, weaponId, outfit }
const remotePlayers = new Map(); // id -> { mesh, tx, ty, tz, tr }
let lanSyncTimer = 0;

function connectLan() {
  const url = lanUrlInput.value.trim();
  if (!url) return;
  if (lanWs) { try { lanWs.close(); } catch {} }
  lanRoster.clear();
  lanStatus.textContent = 'Connecting...';
  try {
    lanWs = new WebSocket(url);
  } catch {
    lanStatus.textContent = 'Invalid WebSocket URL';
    return;
  }
  lanWs.onopen = () => {
    lanStatus.textContent = 'Connected! Syncing squad...';
    lanWs.send(JSON.stringify({
      type: 'profile',
      name: selectedChar.name,
      charId: selectedChar.id,
      weaponId: selectedWeapon.id,
      outfit: selectedOutfit
    }));
  };
  lanWs.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'welcome') {
      lanMyId = msg.id;
      lanRoster.clear();
      if (Array.isArray(msg.roster)) {
        for (const p of msg.roster) lanRoster.set(p.id, p);
      }
      lanStatus.textContent = `Joined as ${lanMyId} (${lanRoster.size}/4 players)`;
    } else if (msg.type === 'roster' || msg.type === 'join') {
      if (Array.isArray(msg.roster)) {
        lanRoster.clear();
        for (const p of msg.roster) lanRoster.set(p.id, p);
        lanStatus.textContent = `Squad ready: ${lanRoster.size}/4 players`;
      } else if (msg.player && msg.player.id) {
        lanRoster.set(msg.player.id, msg.player);
        lanStatus.textContent = `Squad ready: ${lanRoster.size}/4 players`;
      }
    } else if (msg.type === 'state' && msg.id !== lanMyId && gameState === 'playing') {
      let rp = remotePlayers.get(msg.id);
      if (!rp) {
        const meta = lanRoster.get(msg.id);
        const cfg = CHARACTERS.find((c) => c.id === (meta?.charId || msg.charId)) || CHARACTERS[1];
        const m = createHeroMesh(cfg, meta?.weaponId || 'pistol', meta?.outfit || 'classical');
        dynamicGroup.add(m);
        rp = { mesh: m, tx: msg.x, ty: msg.y, tz: msg.z, tr: msg.rotY };
        remotePlayers.set(msg.id, rp);
      }
      rp.tx = msg.x; rp.ty = msg.y; rp.tz = msg.z; rp.tr = msg.rotY;
    } else if (msg.type === 'leave') {
      lanRoster.delete(msg.id);
      const rp = remotePlayers.get(msg.id);
      if (rp) { dynamicGroup.remove(rp.mesh); remotePlayers.delete(msg.id); }
    }
  };
  lanWs.onerror = () => {
    lanStatus.textContent = 'Server offline — run "npm run lan" on host PC';
  };
  lanWs.onclose = () => {
    lanMyId = null;
  };
}
lanConnectBtn.addEventListener('click', connectLan);
squadSoloBtn.addEventListener('click', () => {
  squadMode = 'solo';
  squadSoloBtn.classList.add('active');
  squadLanBtn.classList.remove('active');
  lanBox.classList.add('hidden');
});
squadLanBtn.addEventListener('click', () => {
  squadMode = 'lan';
  squadLanBtn.classList.add('active');
  squadSoloBtn.classList.remove('active');
  lanBox.classList.remove('hidden');
});
outfitClassicalBtn.addEventListener('click', () => {
  selectedOutfit = 'classical';
  outfitClassicalBtn.classList.add('active');
  outfitWesternBtn.classList.remove('active');
  studio.setSelection(selectedChar, selectedWeapon.id, selectedOutfit);
});
outfitWesternBtn.addEventListener('click', () => {
  selectedOutfit = 'western';
  outfitWesternBtn.classList.add('active');
  outfitClassicalBtn.classList.remove('active');
  studio.setSelection(selectedChar, selectedWeapon.id, selectedOutfit);
});

const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;
let touchMode = isTouchDevice;

// ==================== BENGALI ANIMATED MOVIE INTRO & VOICE CLIPS ====================
const introMovie = new IntroMovie(introCanvas, finishIntro);
introMovie.start();
window.addEventListener('resize', () => {
  if (!introScreen.classList.contains('hidden')) introMovie.resize();
});

let introTimer = null;
let introAudio = null;
let introBgmAudio = null;
let gameplayBgmAudio = null;
let currentVoxAudio = null;
let lowHpVoxPlayed = false;
let introIndex = 0;

function playAudioFile(src, vol = 0.85) {
  if (isMuted) return null;
  try {
    const a = new Audio(src);
    a.volume = vol;
    a.play().catch(() => {});
    return a;
  } catch {
    return null;
  }
}

function playVox(src, vol = 0.92) {
  if (isMuted) return;
  if (currentVoxAudio) {
    currentVoxAudio.pause();
    currentVoxAudio = null;
  }
  currentVoxAudio = playAudioFile(src, vol);
}

function startGameplayBgm() {
  if (isMuted) return;
  if (!gameplayBgmAudio) {
    gameplayBgmAudio = new Audio('./audio/bgm_gameplay_loop.mp3');
    gameplayBgmAudio.loop = true;
    gameplayBgmAudio.volume = 0.24;
  }
  gameplayBgmAudio.play().catch(() => {});
}

function stopGameplayBgm() {
  if (gameplayBgmAudio) {
    gameplayBgmAudio.pause();
    gameplayBgmAudio.currentTime = 0;
  }
}

function stopIntroAudio() {
  clearTimeout(introTimer);
  if (introAudio) {
    introAudio.pause();
    introAudio.currentTime = 0;
    introAudio = null;
  }
  if (introBgmAudio) {
    introBgmAudio.pause();
    introBgmAudio.currentTime = 0;
    introBgmAudio = null;
  }
}

function finishIntro() {
  stopIntroAudio();
  introMovie.stop();
  introScreen.classList.add('hidden');
  lobbyScreen.classList.remove('hidden');
  renderLobby();
  studio.start();
  studio.resize();
}

function playIntroLine(i) {
  if (i >= INTRO_LINES.length) {
    finishIntro();
    return;
  }
  introIndex = i;
  const line = INTRO_LINES[i];
  introMovie.setScene(i, line.speaker, Boolean(line.shock));

  // Synced cinematic SFX per story beat!
  if (i === 1) setTimeout(() => playAudioFile('./audio/sfx_teacup.mp3', 0.65), 350);
  if (i === 3) playAudioFile('./audio/sfx_door_slam.mp3', 0.85);
  if (i === 4) playAudioFile('./audio/sfx_shock_boom.mp3', 0.88);
  if (i === 5) playAudioFile('./audio/sfx_zombie_roar.mp3', 0.78);

  ui.dlgName.textContent = line.speaker;
  ui.dlgName.style.color = line.color;
  ui.dlgRole.textContent = line.role;
  ui.dlgBn.textContent = line.bn;
  ui.dlgEn.textContent = line.en;
  introDialogue.classList.toggle('shock', Boolean(line.shock));

  ui.dlgBar.style.transition = 'none';
  ui.dlgBar.style.width = '0%';
  requestAnimationFrame(() => {
    ui.dlgBar.style.transition = `width ${line.duration}ms linear`;
    ui.dlgBar.style.width = '100%';
  });

  if (introAudio) {
    introAudio.pause();
    introAudio = null;
  }
  let advanced = false;
  const next = () => {
    if (advanced) return;
    advanced = true;
    clearTimeout(introTimer);
    playIntroLine(i + 1);
  };

  if (!isMuted && line.file) {
    introAudio = new Audio(line.file);
    introAudio.volume = 0.98;
    introAudio.addEventListener('ended', () => setTimeout(next, 260), { once: true });
    introAudio.play().catch(() => {});
  }
  introTimer = setTimeout(next, line.duration + 1600);
}

startIntroBtn.addEventListener('click', () => {
  sfx.unlock();
  introCenter.classList.add('hidden');
  introDialogue.classList.remove('hidden');
  if (!isMuted) {
    introBgmAudio = playAudioFile('./audio/bgm_intro_kolkata.mp3', 0.34);
  }
  playIntroLine(0);
});

skipIntroBtn.addEventListener('click', finishIntro);
ui.replayIntroBtn.addEventListener('click', () => {
  stopGameplayBgm();
  lobbyScreen.classList.add('hidden');
  introScreen.classList.remove('hidden');
  introCenter.classList.remove('hidden');
  introDialogue.classList.add('hidden');
  introMovie.setScene(0, '');
  introMovie.start();
});

// ==================== LOBBY RENDERING ====================
function isCharUnlocked(c) {
  return c.unlockCost === 0 || saveData.unlocked.includes(c.id);
}

function renderLobby() {
  ui.lobbyScrap.textContent = `₹ ${saveData.scrap.toLocaleString()}`;
  studio.setSelection(selectedChar, selectedWeapon.id, selectedOutfit);
  weaponLabel.textContent = selectedWeapon.name;
  weaponGrid.innerHTML = '';
  for (const w of WEAPONS) {
    const wb = document.createElement('button');
    wb.className = 'wpn-btn' + (w.id === selectedWeapon.id ? ' active' : '');
    wb.innerHTML = `<span>${w.icon}</span>${w.name.split(' ').slice(-1)[0]}`;
    wb.title = `${w.name} — ${w.desc}`;
    wb.addEventListener('click', () => {
      selectedWeapon = w;
      renderLobby();
    });
    weaponGrid.appendChild(wb);
  }
  ui.tabStory.classList.toggle('active', playMode === 'story');
  ui.tabDm.classList.toggle('active', playMode === 'deathmatch');
  ui.storyPanel.classList.toggle('hidden', playMode !== 'story');
  ui.dmPanel.classList.toggle('hidden', playMode !== 'deathmatch');

  // Chapters
  ui.chapterGrid.innerHTML = '';
  for (const ch of STORY_CHAPTERS) {
    const locked = ch.ch > saveData.maxChapter;
    const btn = document.createElement('button');
    btn.className = 'ch-card' + (ch.ch === selectedChapter.ch ? ' active' : '') + (locked ? ' locked' : '');
    btn.innerHTML = `
      <div class="ch-top"><span>CH.${String(ch.ch).padStart(2, '0')}</span><span>${locked ? '🔒 LOCKED' : ch.boss ? '👑 BOSS' : '▶ READY'}</span></div>
      <b>${ch.title}</b>
      <small>${ch.boss ? `Boss: ${ch.boss}` : `Target: ${ch.targetKills} kills · Reach Safe House`}</small>`;
    if (!locked) {
      btn.addEventListener('click', () => {
        selectedChapter = ch;
        selectedMap = MAPS.find((m) => m.id === ch.mapId) || MAPS[0];
        renderLobby();
      });
    }
    ui.chapterGrid.appendChild(btn);
  }

  // Deathmatch Maps
  ui.mapGrid.innerHTML = '';
  for (const mp of MAPS) {
    const btn = document.createElement('button');
    btn.className = 'map-card' + (mp.id === selectedMap.id ? ' active' : '');
    btn.style.background = mp.gradient;
    btn.innerHTML = `<span class="map-tag" style="color:${mp.accent}">${mp.tag}</span><span class="map-bengali">${mp.bengali}</span><b>${mp.name}</b><small>${mp.desc}</small>`;
    btn.addEventListener('click', () => {
      selectedMap = mp;
      renderLobby();
    });
    ui.mapGrid.appendChild(btn);
  }

  // All 6 Characters
  ui.charGrid.innerHTML = '';
  for (const c of CHARACTERS) {
    const unlocked = isCharUnlocked(c);
    const canBuy = !unlocked && saveData.scrap >= c.unlockCost && (c.unlockCh === 0 || saveData.maxChapter > c.unlockCh);
    const btn = document.createElement('div');
    btn.className = 'char-card' + (c.id === selectedChar.id ? ' active' : '') + (!unlocked ? ' locked' : '');
    btn.innerHTML = `
      <div class="char-avatar" style="background:${c.accent}">${c.initial}</div>
      <div class="char-info">
        <b>${c.name} <span style="opacity:.7;font-weight:600">${c.bengali}</span></b>
        <small>${c.role}</small>
        <div class="char-stats"><span>HP ${c.hp}</span><span>BAT ${c.batDamage}</span><span>${c.skillName}</span></div>
        ${!unlocked ? `<button class="unlock-btn" ${canBuy ? '' : 'style="background:#444;color:#ccc"'}>${c.unlockCh && saveData.maxChapter <= c.unlockCh ? `CLEAR CH.${c.unlockCh} + ₹${c.unlockCost}` : `UNLOCK ₹${c.unlockCost}`}</button>` : ''}
      </div>`;
    if (unlocked) {
      btn.addEventListener('click', () => {
        selectedChar = c;
        renderLobby();
      });
    } else {
      const uBtn = btn.querySelector('.unlock-btn');
      uBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (c.unlockCh && saveData.maxChapter <= c.unlockCh) {
          showToast(`Complete Chapter ${c.unlockCh} first!`);
          return;
        }
        if (saveData.scrap < c.unlockCost) {
          showToast(`Need ₹${c.unlockCost} Scrap! Play to earn more.`);
          return;
        }
        saveData.scrap -= c.unlockCost;
        saveData.unlocked.push(c.id);
        selectedChar = c;
        persistSave();
        sfx.shopBuy();
        renderLobby();
      });
    }
    ui.charGrid.appendChild(btn);
  }

  document.querySelectorAll('#diff-grid .diff-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.diff === selectedDiffKey);
  });

  const locLabel = playMode === 'story' ? `CH.${String(selectedChapter.ch).padStart(2, '0')} ${selectedMap.name}` : `DM · ${selectedMap.name}`;
  ui.selectedSummary.textContent = `${locLabel} · ${selectedChar.name} · ${DIFFICULTIES[selectedDiffKey].label.toUpperCase()}`;
  if (ui.lobbyEyebrow) {
    ui.lobbyEyebrow.textContent = playMode === 'story'
      ? 'BEHALA → DHARMATALA · 10 STORY CHAPTERS'
      : 'OPEN-WORLD KOLKATA · ENDLESS DEATHMATCH';
  }
  ui.bestScoreLabel.textContent = playMode === 'story'
    ? `BEST: ${saveData.bestScore.toLocaleString()} · CH: ${saveData.maxChapter}/10`
    : `BEST: ${saveData.bestScore.toLocaleString()} · OPEN CITY 300×300M`;
}

ui.tabStory.addEventListener('click', () => {
  playMode = 'story';
  selectedMap = MAPS.find((m) => m.id === selectedChapter.mapId) || MAPS[0];
  renderLobby();
});
ui.tabDm.addEventListener('click', () => {
  playMode = 'deathmatch';
  renderLobby();
});
document.querySelectorAll('#diff-grid .diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedDiffKey = btn.dataset.diff;
    renderLobby();
  });
});

function toggleMute() {
  isMuted = !isMuted;
  sfx.setMuted(isMuted);
  if (isMuted) {
    sfx.stopBgm();
    stopGameplayBgm();
    if (introBgmAudio) introBgmAudio.pause();
    if (introAudio) introAudio.pause();
  } else if (gameState === 'playing') {
    startGameplayBgm();
  }
  const icon = isMuted ? '🔇' : '🔊';
  ui.lobbyMuteBtn.textContent = icon;
  ui.muteBtn.textContent = icon;
}
ui.lobbyMuteBtn.addEventListener('click', toggleMute);
ui.muteBtn.addEventListener('click', toggleMute);

function safeRequestPointerLock() {
  try {
    const res = renderer.domElement.requestPointerLock?.();
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch {}
}

function applyTouchUI() {
  ui.touchControls.classList.toggle('hidden', !touchMode);
  ui.desktopHints.classList.toggle('hidden', touchMode);
  gameRoot.classList.toggle('touch-active', touchMode);
  if (touchMode) ui.lockHint.classList.add('hidden');
  ui.touchToggleBtn.style.borderColor = touchMode ? '#3ee393' : '';
}
ui.touchToggleBtn.addEventListener('click', () => {
  touchMode = !touchMode;
  applyTouchUI();
  showToast(touchMode ? 'Touch controls ON' : 'Desktop controls ON');
});

// ==================== THREE.JS LOW-POLY SETUP ====================
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 520);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isTouchDevice;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const worldGroup = new THREE.Group();
scene.add(worldGroup);
const dynamicGroup = new THREE.Group();
scene.add(dynamicGroup);

const hemiLight = new THREE.HemisphereLight(0x8ea6c7, 0x2c2520, 1.3);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xffc88a, 2.0);
sunLight.position.set(-28, 46, 22);
sunLight.castShadow = !isTouchDevice;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -65;
sunLight.shadow.camera.right = 65;
sunLight.shadow.camera.top = 65;
sunLight.shadow.camera.bottom = -65;
scene.add(sunLight);

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const matCache = new Map();
// Crisp flat-shaded low-poly materials
function mat(color, roughness = 0.88, metalness = 0.05) {
  const key = `${color}_${roughness}_${metalness}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true }));
  }
  return matCache.get(key);
}
function addBox(parent, x, y, z, sx, sy, sz, material, cast = true) {
  const m = new THREE.Mesh(boxGeo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function addCyl(parent, x, y, z, rt, rb, h, material, seg = 7) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ==================== WORLD BUILDER & AABB COLLISION ====================
let safeHouse = null;
let npcVendors = [];
let worldColliders = [];
let cityBlockFootprints = [];
let beaconLight = null;
let chopperRotor = null;
let aiBots = [];
let barrels = [];
let emergencyVans = [];
let atmospherePts = null;
let combo = 0;
let comboTimer = 0;
let fireHeld = false;
let banterTimer = 14;
let lastBanterIdx = -1;

function addCollider(cx, cz, w, d) {
  worldColliders.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5
  });
}

function isInsideCollider(x, z, pad = 1.0) {
  for (let i = 0; i < worldColliders.length; i++) {
    const c = worldColliders[i];
    if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) {
      return true;
    }
  }
  return false;
}

function resolveWorldCollision(pos, radius = 0.55) {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < worldColliders.length; i++) {
      const c = worldColliders[i];
      const minX = c.minX - radius;
      const maxX = c.maxX + radius;
      const minZ = c.minZ - radius;
      const maxZ = c.maxZ + radius;
      if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
        const dxL = pos.x - minX;
        const dxR = maxX - pos.x;
        const dzT = pos.z - minZ;
        const dzB = maxZ - pos.z;
        const minPen = Math.min(dxL, dxR, dzT, dzB);
        if (minPen === dxL) pos.x = minX;
        else if (minPen === dxR) pos.x = maxX;
        else if (minPen === dzT) pos.z = minZ;
        else pos.z = maxZ;
      }
    }
  }
}

// Per-Character Bengali Voice Pack Player (every hero has their own unique voice!)
function playCharVox(kind) {
  const path = `./audio/chars/${selectedChar.id}_${kind}.mp3`;
  playVox(path, 0.96);
}

function clearGroup(g) {
  while (g.children.length > 0) g.remove(g.children[0]);
}

function buildHowrahBridge(parent) {
  const bg = new THREE.Group();
  bg.position.set(0, 0, -168);
  const steel = mat(0x3a414a, 0.7, 0.45);
  addBox(bg, -44, 22, 0, 6, 46, 7, steel, false);
  addBox(bg, 44, 22, 0, 6, 46, 7, steel, false);
  addBox(bg, 0, 7, 0, 160, 2.8, 9, steel, false);
  for (let i = -42; i <= 42; i += 8) {
    const archY = 17 + Math.cos((i / 44) * (Math.PI / 2)) * 22;
    addBox(bg, i, archY, 0, 8.5, 1.5, 1.5, steel, false);
    addBox(bg, i, (archY + 7) / 2, 0, 0.8, archY - 7, 0.8, steel, false);
  }
  parent.add(bg);
}

function buildVictoriaMemorial(parent) {
  const vg = new THREE.Group();
  vg.position.set(0, 0, -165);
  const marble = mat(0xd8d3c8, 0.72, 0.08);
  addBox(vg, 0, 8, 0, 56, 16, 28, marble, false);
  addBox(vg, 0, 19, 0, 22, 7, 18, marble, false);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(11, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), marble);
  dome.position.set(0, 22.5, 0);
  vg.add(dome);
  for (const sx of [-24, 24]) {
    addCyl(vg, sx, 17, 12, 2.8, 3.0, 18, marble, 8);
    addCyl(vg, sx, 17, -12, 2.8, 3.0, 18, marble, 8);
  }
  parent.add(vg);
}

function buildTaxi(parent, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.12, z);
  g.rotation.y = rotY;
  const yellow = mat(0xe3a924, 0.5, 0.2);
  const dark = mat(0x202328);
  const glass = mat(0x16222b, 0.3, 0.35);
  addBox(g, 0, 0.65, 0, 2.1, 0.78, 4.15, yellow);
  addBox(g, 0, 1.26, -0.15, 1.75, 0.65, 2.05, yellow);
  addBox(g, 0, 1.28, 0.9, 1.56, 0.42, 0.05, glass);
  addBox(g, 0, 1.28, -1.2, 1.56, 0.42, 0.05, glass);
  addBox(g, -0.7, 0.72, 2.08, 0.32, 0.22, 0.06, new THREE.MeshBasicMaterial({ color: 0xffe9aa }), false);
  addBox(g, 0.7, 0.72, 2.08, 0.32, 0.22, 0.06, new THREE.MeshBasicMaterial({ color: 0xffe9aa }), false);
  for (const xx of [-1.0, 1.0]) for (const zz of [-1.3, 1.3]) addCyl(g, xx, 0.35, zz, 0.38, 0.38, 0.22, dark, 8).rotation.x = Math.PI / 2;
  parent.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  addCollider(x, z, 2.15 * c + 4.15 * s, 4.15 * c + 2.15 * s);
}

function buildTram(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0.18, z);
  addBox(g, 0, 1.55, 0, 2.45, 2.75, 11.4, mat(0x4a6b7a, 0.6));
  addBox(g, 0, 2.2, 0, 2.5, 0.95, 11.45, mat(0xd8d2c2));
  addBox(g, 0, 3.02, 0, 2.35, 0.2, 11.2, mat(0x1f2226));
  addCyl(g, 0, 4.2, 0, 0.04, 0.05, 2.4, mat(0x1f2226), 6);
  parent.add(g);
  addCollider(x, z, 2.6, 11.4);
}

function buildBus(parent, x, z, rotY = -0.1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  addBox(g, 0, 1.55, 0, 3.1, 3.0, 9.6, mat(0x234c66, 0.65));
  addBox(g, 0, 3.12, 0, 3.05, 0.2, 9.4, mat(0x1d2024));
  parent.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  addCollider(x, z, 3.1 * c + 9.6 * s, 9.6 * c + 3.1 * s);
}

function buildNpcVendor(parent, x, z, withLight = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addBox(g, 0, 0.65, 0, 3.4, 1.3, 1.6, mat(0x6e472b));
  addBox(g, 0, 2.65, 0, 3.8, 0.22, 2.2, mat(0xd96b27));
  addCyl(g, -1.6, 1.6, -0.7, 0.08, 0.08, 2.1, mat(0x25282c), 6);
  addCyl(g, 1.6, 1.6, -0.7, 0.08, 0.08, 2.1, mat(0x25282c), 6);
  const npcBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 4, 6), mat(0xe6e2d5));
  npcBody.position.set(0, 1.35, -0.95);
  g.add(npcBody);
  const npcHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), mat(0xb58262));
  npcHead.position.set(0, 2.02, -0.95);
  g.add(npcHead);
  const tex = createSignTexture('দাদার দোকান', 'SHOP [E]', '#2b1b12', '#ffd166', '#ff9900');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.1), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 3.3, 0.9);
  g.add(sign);
  if (withLight) {
    const light = new THREE.PointLight(0xffb84d, 3.5, 16);
    light.position.set(0, 2.4, 0.8);
    g.add(light);
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.2, 20),
    new THREE.MeshBasicMaterial({ color: 0xffb84d, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  parent.add(g);
  npcVendors.push(g);
  addCollider(x, z, 3.6, 2.0);
  return g;
}

function buildWorld(mp) {
  clearGroup(worldGroup);
  worldColliders = [];
  cityBlockFootprints = [];
  npcVendors = [];

  scene.background = createSkyGradientTexture(mp.sky, mp.fog);
  scene.fog = new THREE.FogExp2(mp.fog, mp.fogDensity);
  hemiLight.color.setHex(mp.hemiSky);
  hemiLight.groundColor.setHex(mp.hemiGround);
  hemiLight.intensity = mp.hemiIntensity;
  sunLight.color.setHex(mp.sunColor);
  sunLight.intensity = mp.sunIntensity;

  const isMaidan = mp.id === 'maidan';
  const roadTex = createRoadTexture(isMaidan);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: mp.neon ? 0.5 : 0.88, flatShading: true });
  const dark = mat(0x202328);
  const asphaltMat = mat(0x25282e, 0.9);
  const sidewalkMat = mat(0x5c5954, 0.94);

  // 340m x 340m city ground base
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), isMaidan ? roadMat : mat(0x1b1e23));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // ---- GTA INTERSECTING STREET GRID (3 N-S Avenues + 3 E-W Cross-Streets) ----
  // Central N-S Grand Avenue (x = -16..16, z = -148..148)
  const mainAve = new THREE.Mesh(new THREE.PlaneGeometry(32, 296), roadMat);
  mainAve.rotation.x = -Math.PI / 2;
  mainAve.position.y = 0.01;
  mainAve.receiveShadow = true;
  worldGroup.add(mainAve);

  // West & East Parallel Avenues (x = -74, x = 74, width 24)
  for (const ax of [-74, 74]) {
    const ave = new THREE.Mesh(new THREE.PlaneGeometry(24, 296), roadMat);
    ave.rotation.x = -Math.PI / 2;
    ave.position.set(ax, 0.01, 0);
    ave.receiveShadow = true;
    worldGroup.add(ave);
  }

  // Three East-West Cross-Streets (z = -72, 0, 72, width 20)
  for (const cz of [-72, 0, 72]) {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(296, 20), isMaidan ? roadMat : asphaltMat);
    cross.rotation.x = -Math.PI / 2;
    cross.position.set(0, 0.015, cz);
    cross.receiveShadow = true;
    worldGroup.add(cross);
  }

  // Crosswalk stripes at all 9 intersections
  const stripeMat = mat(0xdad4c5, 0.85);
  for (const ix of [-74, 0, 74]) {
    for (const iz of [-72, 0, 72]) {
      for (let s = -8; s <= 8; s += 3.2) {
        addBox(worldGroup, ix + s, 0.025, iz - 10.5, 1.3, 0.02, 2.2, stripeMat, false);
        addBox(worldGroup, ix + s, 0.025, iz + 10.5, 1.3, 0.02, 2.2, stripeMat, false);
      }
    }
  }

  // Tram rails along Central Grand Avenue
  if (mp.hasTram) {
    const rail = mat(0x889098, 0.35, 0.8);
    addBox(worldGroup, 3.2, 0.03, 0, 0.1, 0.04, 290, rail, false);
    addBox(worldGroup, 4.7, 0.03, 0, 0.1, 0.04, 290, rail, false);
  }

  // ---- 16 CITY BLOCKS (4 X-bands x 4 Z-bands) ----
  const signLabels = [
    [mp.bengali, mp.name],
    ['চা-দোকান', 'TEA STALL'],
    ['মেডিকেল', 'PHARMACY'],
    ['কলকাতা', 'SAFE ZONE'],
    ['ট্রাম ডিপো', 'DEPOT 04']
  ];
  const xBands = [
    { min: -136, max: -88 },
    { min: -60, max: -18 },
    { min: 18, max: 60 },
    { min: 88, max: 136 }
  ];
  const zBands = [
    { min: -138, max: -84 },
    { min: -60, max: -12 },
    { min: 12, max: 60 },
    { min: 84, max: 138 }
  ];

  let blockIdx = 0;
  for (let xi = 0; xi < xBands.length; xi++) {
    for (let zi = 0; zi < zBands.length; zi++) {
      blockIdx++;
      const xb = xBands[xi];
      const zb = zBands[zi];
      const cx = (xb.min + xb.max) * 0.5;
      const cz = (zb.min + zb.max) * 0.5;
      const bw = xb.max - xb.min;
      const bd = zb.max - zb.min;

      // Sidewalk / Park base
      addBox(worldGroup, cx, 0.06, cz, bw, 0.14, bd, isMaidan ? mat(0x324529, 0.95) : sidewalkMat, false);

      if (isMaidan) {
        // Maidan Open Park Blocks: lush trees & occasional colonial pavilion
        for (let tx = xb.min + 8; tx <= xb.max - 8; tx += 16) {
          for (let tz = zb.min + 8; tz <= zb.max - 8; tz += 18) {
            const jx = tx + (((tx + tz) % 5) - 2) * 1.1;
            const jz = tz + (((tx * 3 + tz) % 5) - 2) * 1.1;
            addCyl(worldGroup, jx, 2.4, jz, 0.28, 0.42, 4.8, mat(0x4b3b2e), 6);
            const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 0), mat(0x2e4a2b));
            crown.position.set(jx, 5.6, jz);
            worldGroup.add(crown);
            addCollider(jx, jz, 1.0, 1.0);
          }
        }
        if ((xi + zi) % 2 === 0) {
          const pw = 12, pd = 10, ph = 7;
          const bldg = buildColonialBuilding(cx, cz, pw, pd, ph, 0, false, signLabels[blockIdx % signLabels.length]);
          worldGroup.add(bldg);
          addCollider(cx, cz, pw, pd);
          cityBlockFootprints.push({ x: cx, z: cz, w: pw, d: pd });
        }
      } else {
        // Dense Kolkata City Blocks: 2 colonial buildings per block facing the avenues
        const subOffsets = [-bd * 0.24, bd * 0.24];
        for (let si = 0; si < subOffsets.length; si++) {
          const bz = cz + subOffsets[si];
          const w = 13 + ((blockIdx + si) % 3) * 2.2;
          const d = Math.min(bw - 8, 22 + ((blockIdx + si) % 2) * 4);
          const h = 11 + (((blockIdx * 3) + si) % 5) * 2.6;
          const faceCenter = cx < 0 ? Math.PI / 2 : -Math.PI / 2;
          const pair = (blockIdx + si) % 2 === 0 ? signLabels[(blockIdx + si) % signLabels.length] : null;
          const bldg = buildColonialBuilding(cx, bz, w, d, h, faceCenter, mp.neon, pair);
          worldGroup.add(bldg);
          // Account for +-90 deg rotation: world X size = d, world Z size = w
          addCollider(cx, bz, d, w);
          cityBlockFootprints.push({ x: cx, z: bz, w: d, d: w });
        }
      }
    }
  }

  // Streetlights (emissive bulbs only — smart light budget for 60 FPS!)
  const lampColor = mp.neon ? 0xff77c8 : 0xffd28a;
  const lampMat = new THREE.MeshBasicMaterial({ color: lampColor });
  const bulbGeo = new THREE.IcosahedronGeometry(0.22, 0);
  for (const ax of [0, -74, 74]) {
    const halfW = ax === 0 ? 16.4 : 12.4;
    for (let z = -120; z <= 120; z += 40) {
      for (const side of [-1, 1]) {
        const lx = ax + side * halfW;
        addCyl(worldGroup, lx, 3.2, z, 0.09, 0.13, 6.4, dark, 6);
        const bulb = new THREE.Mesh(bulbGeo, lampMat);
        bulb.position.set(lx - side * 0.9, 6.18, z);
        worldGroup.add(bulb);
      }
    }
  }

  // Overhead cables across Grand Avenue
  if (!isMaidan) {
    for (let z = -115; z <= 115; z += 38) {
      addCyl(worldGroup, 0, 7.2, z, 0.025, 0.025, 34, dark, 5).rotation.z = Math.PI / 2;
    }
  }

  // Vehicles & Barricades across the open city (with colliders)
  buildTaxi(worldGroup, -9.5, -20, 0.12);
  buildTaxi(worldGroup, -8.5, 18, -0.2);
  buildTaxi(worldGroup, -78, 36, 0.35);
  buildTaxi(worldGroup, 78, -32, -0.4);
  buildTaxi(worldGroup, 36, -70, 1.45);
  buildTaxi(worldGroup, -36, 72, 1.62);

  if (mp.hasTram) {
    buildTram(worldGroup, 3.95, -48);
    buildTram(worldGroup, 3.95, 96);
  } else {
    buildBus(worldGroup, 9.2, -48, -0.14);
    buildBus(worldGroup, -70, -96, 0.18);
  }
  buildBus(worldGroup, 70, 96, -0.22);

  // Elevated Kolkata Metro Viaduct along Grand Avenue
  if (mp.hasMetro) {
    const conc = mat(0x5d5e61, 0.92, 0.05);
    const dk = mat(0x2d3036, 0.85, 0.15);
    addBox(worldGroup, 0, 11.4, 0, 6.8, 1.35, 296, conc, false);
    addBox(worldGroup, -3.5, 12.25, 0, 0.45, 0.9, 296, dk, false);
    addBox(worldGroup, 3.5, 12.25, 0, 0.45, 0.9, 296, dk, false);
    // Pillars placed between intersections and outside spawn sightline
    for (const pz of [-130, -104, -46, -24, 52, 98, 128]) {
      addCyl(worldGroup, 0, 5.4, pz, 1.0, 1.15, 10.8, conc, 8);
      addBox(worldGroup, 0, 10.5, pz, 6.2, 0.9, 2.2, conc, false);
      addCollider(0, pz, 2.2, 2.2);
    }
  }

  // Emergency Flares (emissive glow meshes — zero extra PointLights)
  const flarePositions = [[-8, 22], [8.5, 8], [-9.5, -16], [9, -40], [-70, -2], [70, 2], [-7, -92]];
  const flareGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
  for (const [fx, fz] of flarePositions) {
    addCyl(worldGroup, fx, 0.12, fz, 0.12, 0.14, 0.28, mat(0xc92a2a), 6);
    const fGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), flareGlowMat);
    fGlow.position.set(fx, 0.34, fz);
    worldGroup.add(fGlow);
  }

  // Hovering Rescue Helicopter above Esplanade / Finale!
  chopperRotor = null;
  if (mp.hasChopper) {
    const heli = new THREE.Group();
    heli.position.set(0, 24, -118);
    addBox(heli, 0, 0, 0, 2.8, 2.2, 7.2, mat(0x2d353c, 0.55, 0.35), false);
    addBox(heli, 0, 0.3, 5.2, 0.7, 0.9, 5.2, mat(0x2d353c, 0.55, 0.35), false);
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.45, 0);
    addBox(rotor, 0, 0, 0, 11.5, 0.12, 0.45, mat(0x111111), false);
    addBox(rotor, 0, 0, 0, 0.45, 0.12, 11.5, mat(0x111111), false);
    heli.add(rotor);
    chopperRotor = rotor;
    const spot = new THREE.SpotLight(0xeef6ff, 12, 65, 0.42, 0.4);
    spot.position.set(0, -1, 0);
    spot.target.position.set(0, 0, -118);
    worldGroup.add(spot.target);
    heli.add(spot);
    worldGroup.add(heli);
  }

  if (mp.hasBridge) buildHowrahBridge(worldGroup);
  if (mp.hasVictoria) buildVictoriaMemorial(worldGroup);

  // Burning barrels (smart light budget: 4 lit + 2 unlit) & sandbag defensive lines
  barrels = [];
  emergencyVans = [];
  const bCoords = [
    [-7.2, 16, true],
    [7.8, 6, true],
    [-68, -28, true],
    [68, 24, true],
    [-8.8, -22, false],
    [8.5, -48, false]
  ];
  for (const [bx, bz, lit] of bCoords) {
    const b = buildBurningBarrel(bx, bz, lit);
    worldGroup.add(b);
    barrels.push(b);
  }
  worldGroup.add(buildSandbagWall(-4.8, 24, 0.12));
  worldGroup.add(buildSandbagWall(5.2, -12, -0.18));
  worldGroup.add(buildSandbagWall(-3.5, -52, 0.08));
  worldGroup.add(buildSandbagWall(-74, -4, 0));
  worldGroup.add(buildSandbagWall(74, 4, 0));

  const van1 = buildEmergencyVan(-10.2, -6, 0.25);
  const van2 = buildEmergencyVan(10.5, -36, -0.3);
  worldGroup.add(van1, van2);
  emergencyVans.push(van1, van2);
  addCollider(-10.2, -6, 2.6, 5.0);
  addCollider(10.5, -36, 2.6, 5.0);

  atmospherePts = createAtmosphereField(320, 280);
  worldGroup.add(atmospherePts);

  // 3 Dada's Stalls (NPC Shops) across the 300m open city!
  buildNpcVendor(worldGroup, -11, 28, true);   // South Spawn Plaza
  buildNpcVendor(worldGroup, -68, -22, true); // West Market Avenue
  buildNpcVendor(worldGroup, 68, 18, true);   // East Avenue

  // Safe House / Finale SOS Tower at North end of Grand Avenue
  safeHouse = new THREE.Group();
  safeHouse.position.set(0, 0, -120);
  const isFinale = playMode === 'story' && selectedChapter.ch === 10;
  addBox(safeHouse, 0, 1.7, 0, 8.2, 3.4, 5.2, mat(isFinale ? 0x24425c : 0x274d3e));
  addBox(safeHouse, 0, 3.55, 0, 8.6, 0.32, 5.5, dark);
  if (isFinale) addCyl(safeHouse, 0, 9.5, 0, 0.18, 0.6, 12, mat(0xd8dde5), 6);
  const shSign = createSignTexture(
    isFinale ? 'SOS টাওয়ার' : 'নিরাপদ আশ্রয়',
    isFinale ? 'EVACUATE [E]' : 'SAFE HOUSE',
    '#143326',
    '#d8ffea',
    '#3ee393'
  );
  const shMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.3), new THREE.MeshBasicMaterial({ map: shSign }));
  shMesh.position.set(0, 4.35, 2.75);
  safeHouse.add(shMesh);

  beaconLight = new THREE.PointLight(0x3ee393, 4.5, 28);
  beaconLight.position.set(0, 5, 2);
  safeHouse.add(beaconLight);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.65, 24, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x3ee393, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
  );
  beam.position.set(0, 13, 0);
  safeHouse.add(beam);
  worldGroup.add(safeHouse);
  addCollider(0, -120, 8.2, 5.2);
}

// ==================== ENTITIES ====================
let player = null;
let zombies = [];
let pickups = [];
let grenades = [];
let particles = [];
let tracers = [];
let shockwaves = [];

function createPlayerModel(c) {
  return createHeroMesh(c, selectedWeapon.id, selectedOutfit);
}

function createZombieModel(x, z, type, diff, bossName = null) {
  const g = createScaryZombie(x, z, type, diff, bossName);
  dynamicGroup.add(g);
  zombies.push(g);
  return g;
}

function spawnPickup(x, z, type) {
  const g = new THREE.Group();
  g.position.set(x, 0.65, z);
  if (type === 'medkit') {
    addBox(g, 0, 0, 0, 0.72, 0.54, 0.54, mat(0xe8e8e2), false);
    addBox(g, 0, 0, 0.28, 0.16, 0.38, 0.04, mat(0xd8322c), false);
    addBox(g, 0, 0, 0.28, 0.38, 0.14, 0.04, mat(0xd8322c), false);
  } else {
    addBox(g, 0, 0, 0, 0.76, 0.52, 0.56, mat(0x2f4b38), false);
    addBox(g, 0, 0.04, 0.29, 0.54, 0.14, 0.04, mat(0xf5b82e), false);
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 16),
    new THREE.MeshBasicMaterial({ color: type === 'medkit' ? 0x3ee393 : 0xf5b82e, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.58;
  g.add(ring);
  g.userData = { type, active: true, bobOffset: Math.random() * Math.PI * 2 };
  dynamicGroup.add(g);
  pickups.push(g);
}

const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const particleMatCache = new Map();
function getParticleMat(color) {
  if (!particleMatCache.has(color)) {
    particleMatCache.set(color, new THREE.MeshBasicMaterial({ color }));
  }
  return particleMatCache.get(color);
}

function spawnParticles(pos, color, count = 8, speed = 5) {
  const m = getParticleMat(color);
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(particleGeo, m);
    p.position.copy(pos);
    dynamicGroup.add(p);
    particles.push({ mesh: p, vx: (Math.random() - 0.5) * speed, vy: 1.5 + Math.random() * speed * 0.8, vz: (Math.random() - 0.5) * speed, life: 0.3 + Math.random() * 0.25 });
  }
}

function spawnShockwave(pos, color, maxRadius = 7) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.75, 20),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, 0.18, pos.z);
  dynamicGroup.add(ring);
  shockwaves.push({ mesh: ring, life: 0.42, maxLife: 0.42, maxRadius });
}

function spawnTracer(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe48f, transparent: true, opacity: 0.92 }));
  dynamicGroup.add(line);
  tracers.push({ mesh: line, life: 0.08 });
}

// ==================== GAME STATE ====================
let gameState = 'intro'; // 'intro' | 'lobby' | 'playing' | 'paused' | 'shop' | 'gameover'
let hp = 100;
let maxHp = 100;
let stamina = 100;
let maxStamina = 100;
let dmgMult = 1.0;
let ammo = 12;
let ammoMax = 12;
let reserveAmmo = 48;
let grenadeCount = 3;
let reloadTimer = 0;
let wave = 1;
let kills = 0;
let score = 0;
let runScrap = 0;
let batCd = 0;
let shootCd = 0;
let grenadeCd = 0;
let adrenCd = 0;
let jumpVel = 0;
let shakeAmt = 0;
let yaw = 0;
let pitch = 0.2;
let walkPhase = 0;

const keys = {};
const joyVec = { x: 0, y: 0, active: false };
let toastTimer = null;
let bannerTimer = null;
let subTimer = null;
const clock = new THREE.Clock();
const fwdVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();
const moveVec = new THREE.Vector3();

function showToast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1800);
}
function showStorySub(text, ms = 4200) {
  ui.storySub.textContent = text;
  ui.storySub.classList.remove('hidden');
  clearTimeout(subTimer);
  subTimer = setTimeout(() => ui.storySub.classList.add('hidden'), ms);
}
function showWaveBanner(text) {
  ui.waveBanner.textContent = text;
  ui.waveBanner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => ui.waveBanner.classList.remove('show'), 1900);
}
function showHitMarker() {
  ui.hitMarker.style.opacity = '1';
  setTimeout(() => { ui.hitMarker.style.opacity = '0'; }, 115);
}

function activeBoss() {
  return zombies.find((z) => !z.userData.dead && z.userData.type === 'boss') || null;
}

function findClearRingPoint(minR, maxR, pad = 1.2, preferAngle = null) {
  const minX = -selectedMap.arenaHalfX + 2;
  const maxX = selectedMap.arenaHalfX - 2;
  const minZ = selectedMap.arenaMinZ + 2;
  const maxZ = selectedMap.arenaMaxZ - 2;
  for (let attempt = 0; attempt < 16; attempt++) {
    const ang = preferAngle !== null && attempt < 6
      ? preferAngle + (Math.random() - 0.5) * 0.9
      : Math.random() * Math.PI * 2;
    const rad = minR + Math.random() * (maxR - minR);
    const x = THREE.MathUtils.clamp(player.position.x + Math.cos(ang) * rad, minX, maxX);
    const z = THREE.MathUtils.clamp(player.position.z + Math.sin(ang) * rad, minZ, maxZ);
    if (!isInsideCollider(x, z, pad)) return [x, z];
  }
  return [
    THREE.MathUtils.clamp(player.position.x + (Math.random() - 0.5) * 16, minX, maxX),
    THREE.MathUtils.clamp(player.position.z - 28, minZ, maxZ)
  ];
}

function spawnWave(waveNum) {
  const diff = DIFFICULTIES[selectedDiffKey];
  const count = Math.max(8, 10 + waveNum * 4 + diff.countAdd);
  const spawnBossNow =
    (playMode === 'story' && selectedChapter.boss && waveNum === selectedChapter.waves) ||
    (playMode === 'deathmatch' && waveNum % 2 === 0);

  if (spawnBossNow) {
    const bossNames = ['PARA COUNCILLOR TITAN', 'WARD CHAIRMAN', 'MLA JUGGERNAUT', 'DEPUTY SECRETARY', 'THE MANTRI APEX'];
    const bName = playMode === 'story' ? selectedChapter.boss : bossNames[Math.min(bossNames.length - 1, Math.floor(waveNum / 2) - 1)];
    const [bx, bz] = findClearRingPoint(36, 48, 1.8, -Math.PI / 2);
    createZombieModel(bx, bz, 'boss', diff, bName);
    sfx.setBossMode(true);
    sfx.shockSting();
    playAudioFile('./audio/sfx_zombie_roar.mp3', 0.8);
    playVox('./audio/vox_boss_enter.mp3');
    showStorySub(`⚠ HUGE BOSS ENTERED: ${bName}!`, 3800);
  } else {
    sfx.setBossMode(false);
  }

  for (let i = 0; i < count; i++) {
    const [sx, sz] = findClearRingPoint(26, 62, 1.2);
    const r = Math.random();
    const type = r < 0.14 ? 'brute' : r < 0.48 ? 'runner' : 'shambler';
    createZombieModel(sx, sz, type, diff);
  }

  const [mx, mz] = findClearRingPoint(14, 36, 1.0);
  const [ax, az] = findClearRingPoint(14, 36, 1.0);
  spawnPickup(mx, mz, 'medkit');
  spawnPickup(ax, az, 'ammo');

  sfx.waveHorn();
  showWaveBanner(playMode === 'story' ? `CH.${String(selectedChapter.ch).padStart(2, '0')} · WAVE ${waveNum}` : `WAVE ${String(waveNum).padStart(2, '0')}`);
}

function getCameraRig() {
  const dist = isTouchDevice ? 7.2 : 6.4;
  const shoulder = 0.85;
  const rx = Math.cos(yaw) * shoulder;
  const rz = -Math.sin(yaw) * shoulder;
  return {
    desired: new THREE.Vector3(
      player.position.x + Math.sin(yaw) * dist + rx,
      player.position.y + 2.45 + Math.sin(pitch) * 3.4,
      player.position.z + Math.cos(yaw) * dist + rz
    ),
    lookTarget: new THREE.Vector3(
      player.position.x - Math.sin(yaw) * 6 + rx * 0.75,
      player.position.y + 1.68 - pitch * 1.6,
      player.position.z - Math.cos(yaw) * 6 + rz * 0.75
    )
  };
}
function snapCamera() {
  if (!player) return;
  const { desired, lookTarget } = getCameraRig();
  camera.position.copy(desired);
  camera.lookAt(lookTarget);
}

function startNewGame() {
  sfx.unlock();
  startGameplayBgm();
  lowHpVoxPlayed = false;
  if (playMode === 'story') {
    selectedMap = MAPS.find((m) => m.id === selectedChapter.mapId) || MAPS[0];
  }
  clearGroup(dynamicGroup);
  zombies = [];
  pickups = [];
  grenades = [];
  particles = [];
  tracers = [];
  shockwaves = [];

  buildWorld(selectedMap);
  studio.stop();
  player = createPlayerModel(selectedChar);
  player.position.set(0, 0, 38);
  dynamicGroup.add(player);

  // Spawn 3 AI Squadmates in Single-Player Mode!
  aiBots = [];
  remotePlayers.clear();
  if (squadMode === 'solo') {
    const others = CHARACTERS.filter((c) => c.id !== selectedChar.id && c.unlockCost === 0).slice(0, 3);
    const offsets = [[-3.4, 2.2], [3.4, 2.2], [0, 4.8]];
    others.forEach((cfg, idx) => {
      const defWpn = cfg.id === 'joy' ? 'sniper' : cfg.id === 'sreeja' ? 'pistol' : cfg.id === 'kasturi' ? 'blade' : 'bat';
      const botMesh = createHeroMesh(cfg, defWpn, selectedOutfit);
      botMesh.position.set(offsets[idx][0], 0, 38 + offsets[idx][1]);
      dynamicGroup.add(botMesh);
      aiBots.push({
        cfg,
        mesh: botMesh,
        ox: offsets[idx][0],
        oz: offsets[idx][1],
        atkCd: 0.6 + idx * 0.2,
        phase: Math.random() * 6
      });
    });
  } else if (lanWs && lanWs.readyState === 1) {
    lanWs.send(JSON.stringify({
      type: 'profile',
      name: selectedChar.name,
      charId: selectedChar.id,
      weaponId: selectedWeapon.id,
      outfit: selectedOutfit
    }));
  }
  banterTimer = 11;

  maxHp = selectedChar.hp;
  hp = maxHp;
  maxStamina = selectedChar.stamina;
  stamina = maxStamina;
  dmgMult = 1.0;
  ammoMax = selectedChar.ammoMax;
  ammo = ammoMax;
  reserveAmmo = ammoMax * 4;
  grenadeCount = selectedChar.grenades;
  reloadTimer = 0;
  wave = 1;
  kills = 0;
  score = 0;
  runScrap = 0;
  batCd = 0;
  shootCd = 0;
  grenadeCd = 0;
  adrenCd = 0;
  jumpVel = 0;
  shakeAmt = 0;
  yaw = 0;
  pitch = 0.2;
  joyVec.x = 0;
  joyVec.y = 0;
  joyVec.active = false;

  spawnPickup(-3.2, 16, 'medkit');
  spawnPickup(3.2, 6, 'ammo');

  ui.hudMap.textContent = selectedMap.name;
  ui.hudMode.textContent = playMode === 'story' ? `CH.${String(selectedChapter.ch).padStart(2, '0')}` : 'DEATHMATCH';
  ui.objectiveTitle.textContent = playMode === 'story' ? selectedChapter.title.toUpperCase() : 'SURVIVE THE HORDE';
  ui.hudPortrait.textContent = selectedChar.initial;
  ui.hudPortrait.style.background = selectedChar.accent;
  ui.hudCharName.textContent = selectedChar.name;
  ui.hudCharRole.textContent = selectedChar.skillName;
  ui.pauseSub.textContent = `PAUSED · ${selectedMap.name}`;

  lobbyScreen.classList.add('hidden');
  introScreen.classList.add('hidden');
  gameRoot.classList.remove('hidden');
  ui.pauseScreen.classList.add('hidden');
  ui.gameoverScreen.classList.add('hidden');
  ui.shopScreen.classList.add('hidden');
  gameState = 'playing';

  applyTouchUI();
  snapCamera();
  if (!touchMode) {
    ui.lockHint.classList.remove('hidden');
    safeRequestPointerLock();
  }

  spawnWave(1);
  if (playMode === 'story') {
    showStorySub(selectedChapter.storyBn, 4600);
  }
  setTimeout(() => playCharVox('start'), 350);
  updateHud();
}

function pauseGame() {
  if (gameState !== 'playing') return;
  gameState = 'paused';
  ui.pauseScreen.classList.remove('hidden');
  ui.lockHint.classList.add('hidden');
  document.exitPointerLock?.();
}
function resumeGame() {
  if (gameState !== 'paused' && gameState !== 'shop') return;
  gameState = 'playing';
  ui.pauseScreen.classList.add('hidden');
  ui.shopScreen.classList.add('hidden');
  if (!touchMode) safeRequestPointerLock();
}
function returnToLobby() {
  gameState = 'lobby';
  sfx.setBossMode(false);
  sfx.stopBgm();
  stopGameplayBgm();
  document.exitPointerLock?.();
  gameRoot.classList.add('hidden');
  lobbyScreen.classList.remove('hidden');
  renderLobby();
  studio.start();
  studio.resize();
}

function openShop() {
  gameState = 'shop';
  playVox('./audio/vox_shop_dada.mp3');
  document.exitPointerLock?.();
  ui.lockHint.classList.add('hidden');
  renderShop();
  ui.shopScreen.classList.remove('hidden');
}

function renderShop() {
  ui.shopBalance.textContent = `Available Scrap: ₹${saveData.scrap.toLocaleString()}`;
  ui.shopItems.innerHTML = '';
  for (const item of SHOP_ITEMS) {
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `<span>${item.icon}</span><div><b>${item.name}</b><small>${item.desc}</small></div><button class="shop-buy-btn" ${saveData.scrap < item.cost ? 'disabled' : ''}>₹${item.cost}</button>`;
    row.querySelector('button').addEventListener('click', () => {
      if (saveData.scrap < item.cost) return;
      saveData.scrap -= item.cost;
      persistSave();
      sfx.shopBuy();
      if (item.id === 'medkit') hp = Math.min(maxHp, hp + 45);
      if (item.id === 'armor') {
        maxHp += 25;
        hp = maxHp;
      }
      if (item.id === 'craft') dmgMult += 0.18;
      if (item.id === 'ammo') {
        reserveAmmo += 24;
        grenadeCount = Math.min(8, grenadeCount + 2);
      }
      renderShop();
      updateHud();
    });
    ui.shopItems.appendChild(row);
  }
}
ui.shopCloseBtn.addEventListener('click', resumeGame);

function triggerEnd(victory = false) {
  gameState = 'gameover';
  sfx.setBossMode(false);
  sfx.stopBgm();
  stopGameplayBgm();
  if (victory) playVox('./audio/vox_victory.mp3');
  document.exitPointerLock?.();
  ui.lockHint.classList.add('hidden');

  if (score > saveData.bestScore) saveData.bestScore = score;
  let unlockedMsg = '';
  if (victory && playMode === 'story') {
    if (selectedChapter.ch >= saveData.maxChapter && selectedChapter.ch < 10) {
      saveData.maxChapter = selectedChapter.ch + 1;
    }
    if (selectedChapter.ch === 6) {
      unlockedMsg = ' 🎉 Srijeeta is now purchasable in Lobby!';
    }
    saveData.scrap += 250;
    runScrap += 250;
  }
  persistSave();

  const hasNext = victory && playMode === 'story' && selectedChapter.ch < 10;
  ui.nextBtn.classList.toggle('hidden', !hasNext);
  ui.endSub.textContent = playMode === 'story' ? `CH.${String(selectedChapter.ch).padStart(2, '0')} · ${selectedMap.name}` : `DEATHMATCH · ${selectedMap.name}`;
  ui.endTitle.textContent = victory
    ? selectedChapter.ch === 10 && playMode === 'story'
      ? 'KOLKATA ESCAPED!'
      : 'CHAPTER COMPLETE!'
    : 'YOU WERE OVERRUN';
  ui.endTitle.style.color = victory ? '#3ee393' : '#ff6b5f';
  ui.endCopy.textContent = (victory ? `Great fight, ${selectedChar.name}!` : `Try upgrading gear at Dada's Stall (E).`) + unlockedMsg;
  ui.endKills.textContent = String(kills);
  ui.endScore.textContent = String(score);
  ui.endScrap.textContent = `₹${runScrap}`;
  ui.gameoverScreen.classList.remove('hidden');
}

ui.playBtn.addEventListener('click', startNewGame);
ui.pauseBtn.addEventListener('click', () => (gameState === 'paused' ? resumeGame() : pauseGame()));
ui.resumeBtn.addEventListener('click', resumeGame);
ui.restartBtn.addEventListener('click', startNewGame);
ui.retryBtn.addEventListener('click', startNewGame);
ui.nextBtn.addEventListener('click', () => {
  const next = STORY_CHAPTERS.find((c) => c.ch === selectedChapter.ch + 1);
  if (next) selectedChapter = next;
  startNewGame();
});
ui.lobbyBtn.addEventListener('click', returnToLobby);
ui.endLobbyBtn.addEventListener('click', returnToLobby);

// ==================== COMBAT ====================
function damageZombie(z, dmg, knockDir, knockForce = 6) {
  if (z.userData.dead) return;
  z.userData.hp -= dmg;
  z.userData.flashTimer = 0.12;
  z.userData.body.material = mat(0xd93832);
  if (knockDir) {
    const res = z.userData.type === 'boss' ? 0.25 : 1.0;
    z.userData.knockX += knockDir.x * knockForce * res;
    z.userData.knockZ += knockDir.z * knockForce * res;
  }
  const hitPos = z.position.clone().add(new THREE.Vector3(0, 1.4, 0));
  spawnParticles(hitPos, z.userData.type === 'runner' ? 0xc2ff4a : 0xd93832, 6, 4.5);

  if (z.userData.hp <= 0) {
    z.userData.dead = true;
    spawnParticles(hitPos, 0x992420, z.userData.type === 'boss' ? 24 : 11, 7);
    dynamicGroup.remove(z);
    kills++;
    combo++;
    comboTimer = 4.0;
    const isBoss = z.userData.type === 'boss';
    const isBrute = z.userData.type === 'brute';
    const pts = (isBoss ? 1000 : isBrute ? 320 : z.userData.type === 'runner' ? 160 : 100) + combo * 15;
    const scrapGain = isBoss ? 350 : isBrute ? 95 : z.userData.type === 'runner' ? 50 : 35;
    score += pts;
    runScrap += scrapGain;
    saveData.scrap += scrapGain;
    persistSave();
    sfx.zombieDie();
    if (combo === 5 || combo === 10 || combo === 18) {
      playCharVox('kill');
      showToast(`SWARM COMBO ×${combo}!`);
    }
    if (isBoss) {
      sfx.setBossMode(false);
      showToast(`BOSS TITAN DEFEATED! +₹${scrapGain}`);
    }
  }
}

function doBatMelee() {
  if (gameState !== 'playing' || batCd > 0) return;
  batCd = 0.4;
  player.userData.swingTimer = 0.24;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  player.rotation.y = Math.atan2(fx, fz);

  let hitAny = false;
  const meleeRange = selectedWeapon.type === 'melee' ? selectedWeapon.range : 3.8;
  for (const z of zombies) {
    if (z.userData.dead) continue;
    const dx = z.position.x - player.position.x;
    const dz = z.position.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < meleeRange) {
      const nx = dx / (dist || 1);
      const nz = dz / (dist || 1);
      if (nx * fx + nz * fz > -0.15 || dist < 1.8) {
        damageZombie(z, Math.round(selectedChar.batDamage * selectedWeapon.dmgBonus * dmgMult), { x: nx, z: nz }, 10);
        hitAny = true;
      }
    }
  }
  sfx.batSwing(hitAny);
  if (hitAny) {
    showHitMarker();
    shakeAmt = Math.max(shakeAmt, 0.22);
  }
}

function doShoot() {
  if (gameState !== 'playing' || shootCd > 0 || reloadTimer > 0) return;
  if (ammo <= 0) {
    sfx.emptyClick();
    doReload();
    return;
  }
  ammo--;
  shootCd = selectedChar.id === 'joy' ? 0.17 : 0.2;
  sfx.gunshot();
  shakeAmt = Math.max(shakeAmt, 0.11);

  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  player.rotation.y = Math.atan2(fx, fz);

  const origin = new THREE.Vector3(player.position.x, player.position.y + 1.55, player.position.z);
  const dir = new THREE.Vector3(fx, -Math.sin(pitch) * 0.35, fz).normalize();

  let bestZ = null;
  let bestT = selectedWeapon.type === 'ranged' ? selectedWeapon.range : (selectedChar.id === 'joy' ? 68 : 48);
  for (const z of zombies) {
    if (z.userData.dead) continue;
    const zCenter = new THREE.Vector3(z.position.x, z.position.y + (z.userData.type === 'boss' ? 2.1 : 1.3), z.position.z);
    const toZ = zCenter.clone().sub(origin);
    const proj = toZ.dot(dir);
    if (proj < 0 || proj > bestT) continue;
    const closest = origin.clone().addScaledVector(dir, proj);
    if (closest.distanceTo(zCenter) < (z.userData.type === 'boss' ? 1.6 : 0.92)) {
      bestT = proj;
      bestZ = z;
    }
  }
  spawnTracer(origin.clone().addScaledVector(dir, 0.9), origin.clone().addScaledVector(dir, bestT));
  spawnParticles(origin.clone().addScaledVector(dir, 0.9), 0xffd166, 3, 2.5);
  if (bestZ) {
    damageZombie(bestZ, Math.round(selectedChar.gunDamage * selectedWeapon.dmgBonus * dmgMult), { x: dir.x, z: dir.z }, 5.5);
    showHitMarker();
  }
  updateHud();
}

function doReload() {
  if (gameState !== 'playing' || reloadTimer > 0 || ammo >= ammoMax || reserveAmmo <= 0) return;
  reloadTimer = selectedChar.id === 'joy' || selectedChar.id === 'srijeeta' ? 0.8 : 1.2;
  sfx.reload();
  showToast('RELOADING...');
}

function doGrenade() {
  if (gameState !== 'playing' || grenadeCd > 0) return;
  if (grenadeCount <= 0) {
    showToast('No grenades left! Visit Dada’s Stall.');
    return;
  }
  grenadeCd = 0.45;
  grenadeCount--;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({ color: 0x3b4d34, emissive: 0xff2211, emissiveIntensity: 0.5, flatShading: true })
  );
  mesh.position.set(player.position.x, player.position.y + 1.65, player.position.z);
  dynamicGroup.add(mesh);
  grenades.push({ mesh, vx: fx * 14, vy: 6.4, vz: fz * 14, fuse: 1.4 });
  showToast('GRENADE OUT!');
  updateHud();
}

let lastSkillAt = 0;
function doSkill() {
  if (gameState !== 'playing') return;
  const now = performance.now();
  if (adrenCd > 0) {
    if (now - lastSkillAt > 700) {
      showToast(`${selectedChar.skillName} ready in ${Math.ceil(adrenCd)}s`);
    }
    return;
  }
  lastSkillAt = now;
  adrenCd = 11;
  stamina = maxStamina;
  if (selectedChar.id === 'sreeja' || selectedChar.id === 'srijeeta') hp = Math.min(maxHp, hp + 28);
  else hp = Math.min(maxHp, hp + 10);

  sfx.adrenaline();
  shakeAmt = Math.max(shakeAmt, 0.38);
  ui.adrenFlash.style.opacity = '0.8';
  setTimeout(() => { ui.adrenFlash.style.opacity = '0'; }, 280);
  spawnShockwave(player.position, selectedChar.accent, selectedChar.blastRadius);

  const dmg = Math.round((selectedChar.id === 'soumik' || selectedChar.id === 'srijeeta' ? 95 : 68) * dmgMult);
  let hit = 0;
  for (const z of zombies) {
    if (z.userData.dead) continue;
    const dx = z.position.x - player.position.x;
    const dz = z.position.z - player.position.z;
    const d = Math.hypot(dx, dz);
    if (d < selectedChar.blastRadius) {
      damageZombie(z, dmg, { x: dx / (d || 1), z: dz / (d || 1) }, 14);
      hit++;
    }
  }
  if (hit > 0) showHitMarker();
  showToast(`${selectedChar.skillName} · ${hit} HIT`);
  updateHud();
}

function findInteractable() {
  if (!player) return null;
  for (const v of npcVendors) {
    if (player.position.distanceTo(v.position) < 4.5) return { kind: 'shop' };
  }
  if (safeHouse && player.position.distanceTo(safeHouse.position) < 7.2) return { kind: 'safehouse' };
  for (const p of pickups) {
    if (p.userData.active && player.position.distanceTo(p.position) < 2.8) return { kind: 'pickup', item: p };
  }
  return null;
}

function doInteract() {
  if (gameState !== 'playing') return;
  const t = findInteractable();
  if (!t) {
    showToast('Nothing nearby');
    return;
  }
  if (t.kind === 'shop') {
    openShop();
    return;
  }
  if (t.kind === 'safehouse') {
    if (playMode === 'story') {
      const aliveBoss = activeBoss();
      if (aliveBoss) {
        showToast(`Defeat ${aliveBoss.userData.bossName} first!`);
        return;
      }
      if (wave >= selectedChapter.waves && zombies.filter((z) => !z.userData.dead).length <= 2) {
        sfx.pickup();
        triggerEnd(true);
        return;
      }
      showToast('Survive the chapter waves first!');
      return;
    }
    hp = Math.min(maxHp, hp + 35);
    reserveAmmo += 16;
    sfx.pickup();
    showToast('SAFE HOUSE SUPPLY · +35 HP & AMMO');
    return;
  }
  const p = t.item;
  p.userData.active = false;
  p.visible = false;
  sfx.pickup();
  if (p.userData.type === 'medkit') {
    hp = Math.min(maxHp, hp + 40);
    showToast('MEDKIT · +40 HP');
  } else {
    reserveAmmo += ammoMax * 2;
    grenadeCount = Math.min(8, grenadeCount + 1);
    runScrap += 50;
    saveData.scrap += 50;
    persistSave();
    showToast('SUPPLY · +AMMO, +1 GRENADE & +₹50');
  }
  updateHud();
}

function doJump() {
  if (gameState === 'playing' && player && player.position.y <= 0.02) jumpVel = 7.4;
}

// ==================== INPUT ====================
const DISCRETE_ACTION_KEYS = new Set(['Escape', 'Space', 'KeyF', 'KeyR', 'KeyG', 'KeyQ', 'KeyE']);
document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat && DISCRETE_ACTION_KEYS.has(e.code)) return;
  if (e.code === 'Escape') {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused' || gameState === 'shop') resumeGame();
    return;
  }
  if (gameState !== 'playing') return;
  if (e.code === 'Space') { e.preventDefault(); doJump(); }
  if (e.code === 'KeyF') doBatMelee();
  if (e.code === 'KeyC') { fireHeld = true; doShoot(); }
  if (e.code === 'KeyR') doReload();
  if (e.code === 'KeyG') doGrenade();
  if (e.code === 'KeyQ') doSkill();
  if (e.code === 'KeyE') doInteract();
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyC') fireHeld = false;
});

let isMouseDragging = false;
let lastMX = 0;
let lastMY = 0;
renderer.domElement.addEventListener('mousedown', (e) => {
  if (gameState !== 'playing' || touchMode) return;
  sfx.unlock();
  if (document.pointerLockElement !== renderer.domElement) {
    safeRequestPointerLock();
    isMouseDragging = true;
    lastMX = e.clientX;
    lastMY = e.clientY;
  }
  if (e.button === 0) doBatMelee();
  if (e.button === 2) { fireHeld = true; doShoot(); }
});
window.addEventListener('mouseup', () => { isMouseDragging = false; fireHeld = false; });
window.addEventListener('contextmenu', (e) => { if (gameState === 'playing') e.preventDefault(); });
document.addEventListener('mousemove', (e) => {
  if (gameState !== 'playing') return;
  if (document.pointerLockElement === renderer.domElement) {
    yaw -= e.movementX * 0.0026;
    pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.0019, -0.25, 0.75);
  } else if (isMouseDragging) {
    yaw -= (e.clientX - lastMX) * 0.004;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastMY) * 0.003, -0.25, 0.75);
    lastMX = e.clientX;
    lastMY = e.clientY;
  }
});
document.addEventListener('pointerlockchange', () => {
  if (gameState === 'playing' && !touchMode) {
    ui.lockHint.classList.toggle('hidden', document.pointerLockElement === renderer.domElement);
  }
});

// Touch Controls
const joyZone = $('#joystick-zone');
const joyKnob = $('#joystick-knob');
const lookZone = $('#look-zone');
let joyTouchId = null;
let joyCenter = { x: 0, y: 0 };
const joyMaxR = 44;

joyZone.addEventListener('touchstart', (e) => {
  if (gameState !== 'playing') return;
  sfx.unlock();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  const r = $('#joystick-base').getBoundingClientRect();
  joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  updateJoy(t.clientX, t.clientY);
  e.preventDefault();
}, { passive: false });
joyZone.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) if (t.identifier === joyTouchId) { updateJoy(t.clientX, t.clientY); e.preventDefault(); }
}, { passive: false });
function endJoy(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null; joyVec.x = 0; joyVec.y = 0; joyVec.active = false;
      joyKnob.style.transform = 'translate(0px, 0px)';
    }
  }
}
joyZone.addEventListener('touchend', endJoy);
joyZone.addEventListener('touchcancel', endJoy);
function updateJoy(cx, cy) {
  let dx = cx - joyCenter.x, dy = cy - joyCenter.y;
  const d = Math.hypot(dx, dy);
  if (d > joyMaxR) { dx = (dx / d) * joyMaxR; dy = (dy / d) * joyMaxR; }
  joyVec.x = dx / joyMaxR; joyVec.y = -dy / joyMaxR; joyVec.active = true;
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

let lookTouchId = null;
let lookLast = { x: 0, y: 0 };
lookZone.addEventListener('touchstart', (e) => {
  if (gameState !== 'playing') return;
  const t = e.changedTouches[0];
  lookTouchId = t.identifier; lookLast = { x: t.clientX, y: t.clientY }; e.preventDefault();
}, { passive: false });
lookZone.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      yaw -= (t.clientX - lookLast.x) * 0.0055;
      pitch = THREE.MathUtils.clamp(pitch + (t.clientY - lookLast.y) * 0.004, -0.25, 0.75);
      lookLast = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    }
  }
}, { passive: false });
lookZone.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === lookTouchId) lookTouchId = null; });
lookZone.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) if (t.identifier === lookTouchId) lookTouchId = null; });

function bindTouchBtn(id, fn) {
  const el = $(id);
  el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); fn(); }, { passive: false });
  el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
}
bindTouchBtn('#t-bat', doBatMelee);
bindTouchBtn('#t-shoot', doShoot);
bindTouchBtn('#t-reload', doReload);
bindTouchBtn('#t-grenade', doGrenade);
bindTouchBtn('#t-adrenaline', doSkill);
bindTouchBtn('#t-jump', doJump);
bindTouchBtn('#t-interact', doInteract);

// ==================== HUD, MINIMAP & LOOP ====================
function updateHud() {
  ui.healthBar.style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
  ui.healthText.textContent = String(Math.ceil(hp));
  ui.staminaBar.style.width = `${Math.max(0, (stamina / maxStamina) * 100)}%`;
  ui.staminaText.textContent = String(Math.ceil(stamina));
  ui.waveLabel.textContent = playMode === 'story' ? `W ${wave}/${selectedChapter.waves}` : `WAVE ${String(wave).padStart(2, '0')}`;
  ui.scoreLabel.textContent = `${kills} · ₹${saveData.scrap}`;
  ui.hudAmmo.textContent = reloadTimer > 0 ? 'RLD…' : `${ammo}/${reserveAmmo}`;
  ui.hudGrenades.textContent = `💣 ${grenadeCount}`;
  ui.tAmmoCnt.textContent = reloadTimer > 0 ? '…' : String(ammo);
  ui.tGrenadeCnt.textContent = String(grenadeCount);

  if (adrenCd > 0) {
    ui.tAdrenCd.textContent = `${Math.ceil(adrenCd)}s`;
    ui.tAdrenaline.classList.add('on-cd');
    ui.hintQ.classList.add('cooldown');
  } else {
    ui.tAdrenCd.textContent = 'Q';
    ui.tAdrenaline.classList.remove('on-cd');
    ui.hintQ.classList.remove('cooldown');
  }

  const boss = activeBoss();
  if (boss) {
    ui.bossBarWrap.classList.remove('hidden');
    ui.bossName.textContent = boss.userData.bossName;
    ui.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.userData.hp))} / ${boss.userData.maxHp}`;
    ui.bossBarFill.style.width = `${Math.max(0, (boss.userData.hp / boss.userData.maxHp) * 100)}%`;
  } else {
    ui.bossBarWrap.classList.add('hidden');
  }

  const inter = findInteractable();
  ui.tInteract.classList.toggle('hidden', !inter);
  ui.hintE.classList.toggle('ready', Boolean(inter));
  if (inter && inter.kind === 'shop') {
    ui.tInteract.querySelector('small').textContent = 'SHOP';
  } else {
    ui.tInteract.querySelector('small').textContent = 'USE';
  }

  if (player && safeHouse) {
    const d = Math.round(player.position.distanceTo(safeHouse.position));
    ui.objectiveDist.textContent = d < 7.2 ? 'PRESS E · SAFE HOUSE!' : `SAFE HOUSE · ${d} M`;
  }
}

function renderMinimap() {
  const w = minimapCanvas.width, cx = w / 2, cy = w / 2, scale = 0.65;
  mmCtx.clearRect(0, 0, w, w);
  mmCtx.fillStyle = 'rgba(12, 16, 22, 0.92)';
  mmCtx.beginPath(); mmCtx.arc(cx, cy, cx - 1, 0, Math.PI * 2); mmCtx.fill();
  mmCtx.save();
  mmCtx.beginPath(); mmCtx.arc(cx, cy, cx - 2, 0, Math.PI * 2); mmCtx.clip();
  mmCtx.strokeStyle = 'rgba(255,255,255,0.09)';
  mmCtx.beginPath(); mmCtx.arc(cx, cy, 24, 0, Math.PI * 2); mmCtx.arc(cx, cy, 46, 0, Math.PI * 2); mmCtx.stroke();

  if (player) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const toMini = (wx, wz) => {
      const dx = wx - player.position.x, dz = wz - player.position.z;
      return [cx + (dx * cos - dz * sin) * scale, cy + (dx * sin + dz * cos) * scale];
    };

    // GTA-style city block footprints on radar
    mmCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (const blk of cityBlockFootprints) {
      const [bx, by] = toMini(blk.x, blk.z);
      if (bx < -30 || bx > w + 30 || by < -30 || by > w + 30) continue;
      mmCtx.save();
      mmCtx.translate(bx, by);
      mmCtx.rotate(yaw);
      mmCtx.fillRect((-blk.w * scale) * 0.5, (-blk.d * scale) * 0.5, blk.w * scale, blk.d * scale);
      mmCtx.restore();
    }

    for (const v of npcVendors) {
      const [vx, vy] = toMini(v.position.x, v.position.z);
      mmCtx.fillStyle = '#ff9900'; mmCtx.fillRect(vx - 3.5, vy - 3.5, 7, 7);
    }
    if (safeHouse) {
      const [sx, sy] = toMini(safeHouse.position.x, safeHouse.position.z);
      mmCtx.fillStyle = '#3ee393'; mmCtx.beginPath(); mmCtx.arc(sx, sy, 5, 0, Math.PI * 2); mmCtx.fill();
    }
    for (const bot of aiBots) {
      const [ax, ay] = toMini(bot.mesh.position.x, bot.mesh.position.z);
      mmCtx.fillStyle = '#48c6ef'; mmCtx.beginPath(); mmCtx.arc(ax, ay, 3.2, 0, Math.PI * 2); mmCtx.fill();
    }
    for (const z of zombies) {
      if (z.userData.dead) continue;
      const [zx, zy] = toMini(z.position.x, z.position.z);
      mmCtx.fillStyle = z.userData.type === 'boss' ? '#ff26ff' : z.userData.type === 'runner' ? '#c7ff3b' : '#ff4c42';
      mmCtx.beginPath(); mmCtx.arc(zx, zy, z.userData.type === 'boss' ? 5 : 2.8, 0, Math.PI * 2); mmCtx.fill();
    }
    mmCtx.fillStyle = '#f5b82e';
    mmCtx.beginPath(); mmCtx.moveTo(cx, cy - 6); mmCtx.lineTo(cx - 4.5, cy + 5); mmCtx.lineTo(cx + 4.5, cy + 5); mmCtx.closePath(); mmCtx.fill();
  }
  mmCtx.restore();
}

function updatePlayer(dt) {
  let inX = 0, inY = 0;
  if (keys.KeyW || keys.ArrowUp) inY += 1;
  if (keys.KeyS || keys.ArrowDown) inY -= 1;
  if (keys.KeyD || keys.ArrowRight) inX += 1;
  if (keys.KeyA || keys.ArrowLeft) inX -= 1;
  if (joyVec.active) { inX += joyVec.x; inY += joyVec.y; }

  const mag = Math.min(1, Math.hypot(inX, inY));
  const sprint = (keys.ShiftLeft || keys.ShiftRight || (joyVec.active && Math.hypot(joyVec.x, joyVec.y) > 0.85)) && stamina > 2 && mag > 0.1;
  const speed = sprint ? selectedChar.sprintSpeed : selectedChar.speed;
  stamina = sprint ? Math.max(0, stamina - 26 * dt) : Math.min(maxStamina, stamina + 16 * dt);
  if (selectedChar.hpRegen > 0 && hp > 0 && hp < maxHp) hp = Math.min(maxHp, hp + selectedChar.hpRegen * dt);

  fwdVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
  moveVec.set(0, 0, 0).addScaledVector(fwdVec, inY).addScaledVector(rightVec, inX);
  if (moveVec.lengthSq() > 0.001) {
    moveVec.normalize();
    player.position.addScaledVector(moveVec, speed * mag * dt);
    const targetRot = Math.atan2(moveVec.x, moveVec.z);
    let diff = targetRot - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, dt * 12);
    // Dynamic WWZ sprint forward-tilt!
    player.userData.bodyPivot.rotation.x += ((sprint ? 0.2 : 0.08) - player.userData.bodyPivot.rotation.x) * Math.min(1, dt * 10);
    walkPhase += dt * (sprint ? 16 : 11);
    player.userData.legL.rotation.x = Math.sin(walkPhase) * 0.62;
    player.userData.legR.rotation.x = -Math.sin(walkPhase) * 0.62;
    player.userData.armL.rotation.x = -Math.sin(walkPhase) * 0.5;
  } else {
    player.userData.bodyPivot.rotation.x *= 0.85;
    player.userData.legL.rotation.x *= 0.85;
    player.userData.legR.rotation.x *= 0.85;
    player.userData.armL.rotation.x *= 0.85;
  }
  if (player.userData.swingTimer > 0) {
    player.userData.swingTimer -= dt;
    const t = 1 - Math.max(0, player.userData.swingTimer) / 0.24;
    player.userData.armR.rotation.x = -Math.sin(t * Math.PI) * 1.45;
    player.userData.armR.rotation.y = (0.5 - t) * 1.5;
  } else {
    player.userData.armR.rotation.x *= 0.82;
    player.userData.armR.rotation.y *= 0.82;
  }
  resolveWorldCollision(player.position, 0.55);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -selectedMap.arenaHalfX, selectedMap.arenaHalfX);
  player.position.z = THREE.MathUtils.clamp(player.position.z, selectedMap.arenaMinZ, selectedMap.arenaMaxZ);
  jumpVel -= 20 * dt;
  player.position.y = Math.max(0, player.position.y + jumpVel * dt);
  if (player.position.y === 0 && jumpVel < 0) jumpVel = 0;

  if (batCd > 0) batCd -= dt;
  if (shootCd > 0) shootCd -= dt;
  if (grenadeCd > 0) grenadeCd -= dt;
  if (adrenCd > 0) adrenCd -= dt;
  if (reloadTimer > 0) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) {
      const take = Math.min(ammoMax - ammo, reserveAmmo);
      ammo += take;
      reserveAmmo -= take;
      showToast('RELOADED');
    }
  }
}

function updateZombies(dt) {
  let alive = 0;
  for (const z of zombies) {
    if (z.userData.dead) continue;
    alive++;
    const ud = z.userData;
    if (ud.flashTimer > 0) {
      ud.flashTimer -= dt;
      if (ud.flashTimer <= 0) ud.body.material = ud.clothMat;
    }
    z.position.x += ud.knockX * dt;
    z.position.z += ud.knockZ * dt;
    ud.knockX *= Math.pow(0.05, dt);
    ud.knockZ *= Math.pow(0.05, dt);

    const dx = player.position.x - z.position.x;
    const dz = player.position.z - z.position.z;
    const dist = Math.hypot(dx, dz);
    const atkDist = ud.type === 'boss' ? 2.1 : 1.35;
    if (dist > atkDist) {
      const nx = dx / (dist || 1), nz = dz / (dist || 1);
      // WWZ swarm weaving + hunched rushing claw animation!
      const weave = Math.sin(ud.phase * 0.55) * (ud.weaveAmp || 0.4) * (dist > 5 ? 1 : 0.15);
      z.position.x += (nx - nz * weave * 0.35) * ud.speed * dt;
      z.position.z += (nz + nx * weave * 0.35) * ud.speed * dt;
      z.rotation.y = Math.atan2(nx, nz);
      ud.phase += dt * ud.speed * 3.8;
      ud.legL.rotation.x = Math.sin(ud.phase) * 0.58;
      ud.legR.rotation.x = -Math.sin(ud.phase) * 0.58;
      if (ud.armL && ud.armR) {
        ud.armL.rotation.x = -1.25 + Math.sin(ud.phase * 1.2) * 0.35;
        ud.armR.rotation.x = -1.25 - Math.sin(ud.phase * 1.2) * 0.35;
      }
    } else if (ud.attackCd <= 0) {
      const taken = Math.max(2, Math.round(ud.damage * (1 - selectedChar.dmgReduction)));
      hp = Math.max(0, hp - taken);
      if (hp > 0 && hp < maxHp * 0.3 && !lowHpVoxPlayed) {
        lowHpVoxPlayed = true;
        playCharVox('hurt');
      }
      ud.attackCd = ud.type === 'runner' ? 0.78 : 1.15;
      sfx.hurt();
      shakeAmt = Math.max(shakeAmt, 0.3);
      ui.damageFlash.style.opacity = '0.85';
      setTimeout(() => { ui.damageFlash.style.opacity = '0'; }, 220);
    }
    resolveWorldCollision(z.position, ud.type === 'boss' ? 1.1 : 0.55);
    z.position.x = THREE.MathUtils.clamp(z.position.x, -selectedMap.arenaHalfX - 1.5, selectedMap.arenaHalfX + 1.5);
    z.position.z = THREE.MathUtils.clamp(z.position.z, selectedMap.arenaMinZ, selectedMap.arenaMaxZ);
    ud.attackCd = Math.max(0, ud.attackCd - dt);
  }

  if (alive === 0) {
    if (playMode === 'story' && wave >= selectedChapter.waves) {
      sfx.pickup();
      triggerEnd(true);
      return;
    }
    wave++;
    score += 200 * wave;
    spawnWave(wave);
  }
}

function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const gr = grenades[i];
    gr.fuse -= dt;
    gr.vy -= 18 * dt;
    gr.mesh.position.x += gr.vx * dt;
    gr.mesh.position.y += gr.vy * dt;
    gr.mesh.position.z += gr.vz * dt;
    if (gr.mesh.position.y < 0.2) {
      gr.mesh.position.y = 0.2;
      gr.vy *= -0.42; gr.vx *= 0.72; gr.vz *= 0.72;
    }
    if (gr.fuse <= 0) {
      const pos = gr.mesh.position.clone();
      dynamicGroup.remove(gr.mesh);
      grenades.splice(i, 1);
      sfx.explosion();
      shakeAmt = Math.max(shakeAmt, 0.55);
      spawnParticles(pos, 0xff8c2b, 20, 10);
      spawnShockwave(pos, 0xff7b2b, selectedChar.blastRadius);
      for (const z of zombies) {
        if (z.userData.dead) continue;
        const dx = z.position.x - pos.x, dz = z.position.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < selectedChar.blastRadius) {
          damageZombie(z, Math.round((165 - d * 9) * dmgMult), { x: dx / (d || 1), z: dz / (d || 1) }, 16);
        }
      }
      showHitMarker();
    }
  }
}

function updateEffects(dt) {
  const now = performance.now() * 0.003;
  for (const p of pickups) if (p.userData.active) { p.rotation.y += dt * 1.8; p.position.y = 0.65 + Math.sin(now + p.userData.bobOffset) * 0.12; }
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i]; pt.life -= dt; pt.vy -= 14 * dt;
    pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt); pt.mesh.position.z += pt.vz * dt;
    pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 2.2));
    if (pt.life <= 0) { dynamicGroup.remove(pt.mesh); particles.splice(i, 1); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) { dynamicGroup.remove(tracers[i].mesh); tracers.splice(i, 1); }
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i]; sw.life -= dt;
    const t = 1 - Math.max(0, sw.life) / sw.maxLife;
    sw.mesh.scale.setScalar(1 + t * sw.maxRadius);
    sw.mesh.material.opacity = (1 - t) * 0.85;
    if (sw.life <= 0) { dynamicGroup.remove(sw.mesh); shockwaves.splice(i, 1); }
  }
}

function updateCamera(dt) {
  if (!player) return;
  const { desired, lookTarget } = getCameraRig();
  camera.position.lerp(desired, 1 - Math.pow(0.0006, dt));
  if (shakeAmt > 0.005) {
    camera.position.x += (Math.random() - 0.5) * shakeAmt;
    camera.position.y += (Math.random() - 0.5) * shakeAmt * 0.8;
    shakeAmt *= Math.pow(0.02, dt);
  }
  camera.lookAt(lookTarget);
}

function updateSquadAndLan(dt) {
  // AI Bot Squadmates follow formation & actively fight zombies!
  for (const bot of aiBots) {
    const targetX = THREE.MathUtils.clamp(player.position.x + bot.ox, -selectedMap.arenaHalfX + 0.8, selectedMap.arenaHalfX - 0.8);
    const targetZ = THREE.MathUtils.clamp(player.position.z + bot.oz, selectedMap.arenaMinZ + 4, selectedMap.arenaMaxZ - 4);
    const dx = targetX - bot.mesh.position.x;
    const dz = targetZ - bot.mesh.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.7) {
      const spd = Math.min(6.2, dist * 2.2);
      bot.mesh.position.x += (dx / dist) * spd * dt;
      bot.mesh.position.z += (dz / dist) * spd * dt;
      resolveWorldCollision(bot.mesh.position, 0.5);
      bot.mesh.rotation.y = Math.atan2(dx, dz);
      bot.phase += dt * 11;
      bot.mesh.userData.legL.rotation.x = Math.sin(bot.phase) * 0.45;
      bot.mesh.userData.legR.rotation.x = -Math.sin(bot.phase) * 0.45;
    }

    bot.atkCd -= dt;
    if (bot.atkCd <= 0) {
      let nearest = null;
      let bestD = 22;
      for (const z of zombies) {
        if (z.userData.dead) continue;
        const zd = Math.hypot(z.position.x - bot.mesh.position.x, z.position.z - bot.mesh.position.z);
        if (zd < bestD) { bestD = zd; nearest = z; }
      }
      if (nearest) {
        bot.atkCd = bot.cfg.id === 'joy' ? 1.1 : 1.45;
        bot.mesh.rotation.y = Math.atan2(nearest.position.x - bot.mesh.position.x, nearest.position.z - bot.mesh.position.z);
        const from = bot.mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        const to = nearest.position.clone().add(new THREE.Vector3(0, 1.3, 0));
        spawnTracer(from, to);
        damageZombie(nearest, 20, { x: (nearest.position.x - bot.mesh.position.x) / (bestD || 1), z: (nearest.position.z - bot.mesh.position.z) / (bestD || 1) }, 3.5);
      }
    }
  }

  // LAN Multiplayer position sync
  if (squadMode === 'lan' && lanWs && lanWs.readyState === 1) {
    lanSyncTimer -= dt;
    if (lanSyncTimer <= 0) {
      lanSyncTimer = 0.08;
      lanWs.send(JSON.stringify({
        type: 'state',
        x: player.position.x,
        y: player.position.y,
        z: player.position.z,
        rotY: player.rotation.y,
        hp
      }));
    }
  }
  for (const rp of remotePlayers.values()) {
    rp.mesh.position.x += (rp.tx - rp.mesh.position.x) * Math.min(1, dt * 12);
    rp.mesh.position.y += (rp.ty - rp.mesh.position.y) * Math.min(1, dt * 12);
    rp.mesh.position.z += (rp.tz - rp.mesh.position.z) * Math.min(1, dt * 12);
    rp.mesh.rotation.y = rp.tr;
  }

  // Dynamic Bengali slang battle banter callouts!
  banterTimer -= dt;
  if (banterTimer <= 0 && zombies.some((z) => !z.userData.dead)) {
    banterTimer = 18 + Math.random() * 14;
    let idx = Math.floor(Math.random() * BATTLE_BANTER.length);
    if (idx === lastBanterIdx) idx = (idx + 1) % BATTLE_BANTER.length;
    lastBanterIdx = idx;
    const b = BATTLE_BANTER[idx];
    playVox(b.file, 0.85);
    showStorySub(b.text, 3400);
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const nowSec = performance.now() * 0.001;
  if (beaconLight) beaconLight.intensity = 3.8 + Math.sin(nowSec * 5) * 1.2;
  if (chopperRotor) chopperRotor.rotation.y += dt * 16;

  // Flickering burning barrel fires & flashing red/blue emergency van beacons!
  for (let i = 0; i < barrels.length; i++) {
    const b = barrels[i];
    b.userData.flame.scale.y = 0.8 + Math.sin(nowSec * 14 + i) * 0.28;
    if (b.userData.light) b.userData.light.intensity = 4.5 + Math.sin(nowSec * 19 + i * 2) * 1.4;
  }
  for (let i = 0; i < emergencyVans.length; i++) {
    const v = emergencyVans[i];
    const phase = Math.sin(nowSec * 8.5 + i * 1.4) > 0;
    v.userData.redLight.intensity = phase ? 8.5 : 0.4;
    v.userData.blueLight.intensity = phase ? 0.4 : 8.5;
  }
  if (atmospherePts) {
    atmospherePts.position.y = -((nowSec * 0.8) % 6);
  }
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }
  if (fireHeld && gameState === 'playing' && shootCd <= 0 && reloadTimer <= 0) doShoot();

  if (gameState === 'playing') {
    updatePlayer(dt);
    updateSquadAndLan(dt);
    updateZombies(dt);
    updateGrenades(dt);
    updateEffects(dt);
    updateCamera(dt);
    updateHud();
    renderMinimap();
    if (hp <= 0) triggerEnd(false);
    renderer.render(scene, camera);
  } else if (gameState === 'paused' || gameState === 'shop') {
    renderer.render(scene, camera);
  }
}

renderLobby();
applyTouchUI();
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
