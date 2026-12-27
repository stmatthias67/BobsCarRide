// --- SPIEL-VARIABLEN & KONFIGURATION ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elemente
const hud = document.getElementById('hud');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const touchControls = document.getElementById('touchControls');
const scoreDisplay = document.getElementById('scoreDisplay');
const distDisplay = document.getElementById('distDisplay');
const weightDisplay = document.getElementById('weightDisplay');
const fatLevelBadge = document.getElementById('fatLevelBadge');
const highScoreDisplay = document.getElementById('highScoreDisplay');
const balancePointer = document.getElementById('balancePointer');
const balanceSweetZone = document.getElementById('balanceSweetZone');
const levelMarkLeft = document.getElementById('levelMarkLeft');
const levelMarkRight = document.getElementById('levelMarkRight');
const balanceControlHint = document.getElementById('balanceControlHint');
const balanceWarning = document.getElementById('balanceWarning');
const fartBoostBanner = document.getElementById('fartBoostBanner');
const fartBoostTimerText = document.getElementById('fartBoostTimerText');
const fartBoostBar = document.getElementById('fartBoostBar');
const muteBtn = document.getElementById('muteBtn');
const muteIcon = document.getElementById('muteIcon');
const playerNameInput = document.getElementById('playerNameInput');
const levelCompleteScreen = document.getElementById('levelCompleteScreen');
const hudLevelLabel = document.getElementById('hudLevelLabel');
const hudZoneIcon = document.getElementById('hudZoneIcon');
const goalTypeIcon = document.getElementById('goalTypeIcon');
const targetDistDisplay = document.getElementById('targetDistDisplay');
const targetUnitDisplay = document.getElementById('targetUnitDisplay');
const levelProgressBar = document.getElementById('levelProgressBar');
const levelGrid = document.getElementById('levelGrid');
const pauseScreen = document.getElementById('pauseScreen');
const pauseBtn = document.getElementById('pauseBtn');
const resumeCountdownEl = document.getElementById('resumeCountdown');
const powerupBar = document.getElementById('powerupBar');
const comboBadge = document.getElementById('comboBadge');
const shieldBadge = document.getElementById('shieldBadge');
const magnetBadge = document.getElementById('magnetBadge');
const featherBadge = document.getElementById('featherBadge');
const flowBadge = document.getElementById('flowBadge');
const windBadge = document.getElementById('windBadge');

// --- LEVEL & SPIELMODI ---
const TOTAL_LEVELS = 60;
let currentLevel = 1;
let unlockedLevel = 1;
// campaign | free | survival | timetrial | daily
let gameMode = 'campaign';
// true in beiden Endlos-Modi (free und survival)
let isFreeMode = false;
let freeModeElapsed = 0;

// --- SPIELBARES LEVEL-1 TUTORIAL SYSTEM ---
const liveTutorialBanner = document.getElementById('liveTutorialBanner');
const liveTutCounterSteer = document.getElementById('liveTutCounterSteer');
const tutorialState = {
    active: false,
    step: 0,
    steeredLeft: false,
    steeredRight: false,
    balanceSavedLeft: false,
    balanceSavedRight: false,
    balanceHoldTime: 0,
    step2Elapsed: 0,
    coinsCollected: 0,
    safeCooldown: 0
};

// --- SPIELZUSTAND & OBJEKTE ---
// START | PLAYING | PAUSED | FALLING | GAMEOVER | LEVEL_COMPLETE
let gameState = 'START';
let animationId = null;
let lastTime = 0;
// Uhr für Zeichen-Animationen; steht während der Pause still
let animTime = 0;
// Countdown nach der Pause (Sekunden), 0 = inaktiv
let resumeCountdown = 0;

const keys = { left: false, right: false, balLeft: false, balRight: false };

const player = {
    x: 0,
    vx: 0,
    speed: 380,
    baseSpeed: 380,
    minSpeed: 210,
    maxSpeed: 640,
    distance: 0,
    targetDistance: 600,
    goalType: 'distance',
    startWeight: 185,
    targetWeight: 230,
    score: 0,
    steerAngle: 0,
    bounceY: 0,
    invulnerable: 0,
    shield: false,
    magnetTimer: 0,
    magnetDuration: 6.0,
    featherTimer: 0,
    featherDuration: 7.0,
    slipTimer: 0,
    airTimer: 0,
    airDuration: 0.95
};

const leonard = {
    weight: 185,
    fatScale: 1.0,
    balance: 0,
    balanceVel: 0,
    sweetSpot: 0,
    sweetTarget: 0,
    sweetWidth: 0.48,
    sweetTimer: 1.5,
    outOfZoneTime: 0,
    wobblePhase: 0,
    happyTimer: 0,
    fartBoostTimer: 0,
    fartDuration: 3.0,
    fallX: 0,
    fallY: 0,
    fallVx: 0,
    fallVy: 0,
    fallRot: 0,
    fallTimer: 0,
    fallReason: ''
};

// Kombo: Treffer in Serie erhöhen den Multiplikator, Hindernisse setzen ihn zurück
const combo = {
    count: 0,
    timer: 0,
    window: 4.0,
    max: 4
};

const road = {
    horizonRatio: 0.36,
    curve: 0,
    targetCurve: 0,
    curveTimer: 2.0,
    roadOffset: 0,
    // Seitenwind in der Nachtwüste, -1 bis 1
    wind: 0,
    windTarget: 0,
    windTimer: 3
};

let scenery = [];
let entities = [];
let particles = [];
let floatingTexts = [];
let spawnTimer = 0.8;
