// --- SCHWIERIGKEITSGRADE (LEICHT / NORMAL / SCHWER) ---
const DIFFICULTY_CONFIGS = {
    easy: {
        speedMult: 0.84,
        curveMult: 0.72,
        sweetWidthMult: 1.32,
        balanceHazardMult: 0.72,
        maxOutOfZone: 1.65,
        goalMult: 0.85,
        scoreMult: 0.85,
        spawnIntervalMult: 1.22
    },
    normal: {
        speedMult: 1.06,
        curveMult: 1.08,
        sweetWidthMult: 0.96,
        balanceHazardMult: 1.08,
        maxOutOfZone: 1.4,
        goalMult: 1.05,
        scoreMult: 1.2,
        spawnIntervalMult: 0.94
    },
    hard: {
        speedMult: 1.3,
        curveMult: 1.4,
        sweetWidthMult: 0.8,
        balanceHazardMult: 1.35,
        maxOutOfZone: 1.2,
        goalMult: 1.42,
        scoreMult: 1.85,
        spawnIntervalMult: 0.62
    }
};

let currentDifficulty = 'normal';

// --- SHOP-ARTIKEL (AUTOS & BOB-SKINS) + GUTHABEN ---
const SHOP_CARS = [
    {
        id: 'rosso',
        name: 'Rosso Corsa GT',
        price: 0,
        stats: { speed: 1, grip: 1, stability: 1, boost: 1 },
        bodyTop: '#ff1e1e',
        bodyMid: '#dc2626',
        bodyBot: '#991b1b',
        accent: '#fca5a5',
        badge: 'Klassiker',
        style: 'classic_gt'
    },
    {
        id: 'cyber',
        name: 'Midnight Cyber V12',
        price: 4500,
        stats: { speed: 1.05, grip: 1, stability: 0.97, boost: 1 },
        bodyTop: '#38bdf8',
        bodyMid: '#2563eb',
        bodyBot: '#1e1b4b',
        accent: '#67e8f9',
        badge: 'Turbo-Blau',
        style: 'cyber_v12'
    },
    {
        id: 'gold',
        name: 'Golden Emperor',
        price: 11000,
        stats: { speed: 1, grip: 0.95, stability: 1.1, boost: 1 },
        bodyTop: '#fef08a',
        bodyMid: '#eab308',
        bodyBot: '#a16207',
        accent: '#ffffff',
        badge: 'Luxus',
        style: 'golden_emperor'
    },
    {
        id: 'toxic',
        name: 'Toxic Neon Racer',
        price: 19500,
        stats: { speed: 1.02, grip: 1, stability: 0.98, boost: 1.3 },
        bodyTop: '#a3e635',
        bodyMid: '#16a34a',
        bodyBot: '#14532d',
        accent: '#ecfccb',
        badge: 'Neon',
        style: 'toxic_racer'
    },
    {
        id: 'lava',
        name: 'Lava-Inferno GT',
        price: 29000,
        stats: { speed: 1.08, grip: 1.02, stability: 0.94, boost: 1.1 },
        bodyTop: '#fde047',
        bodyMid: '#ea580c',
        bodyBot: '#7c2d12',
        accent: '#fed7aa',
        badge: 'Vulkan',
        style: 'lava_inferno'
    },
    {
        id: 'frost',
        name: 'Arctic Frost Spyder',
        price: 42000,
        stats: { speed: 1, grip: 1.25, stability: 1.02, boost: 1 },
        bodyTop: '#e0f2fe',
        bodyMid: '#0284c7',
        bodyBot: '#0c4a6e',
        accent: '#f0f9ff',
        badge: 'Eisblau',
        style: 'frost_spyder'
    },
    {
        id: 'royal',
        name: 'Royal Violet V12',
        price: 58000,
        stats: { speed: 0.98, grip: 1, stability: 1.16, boost: 1.1 },
        bodyTop: '#e879f9',
        bodyMid: '#9333ea',
        bodyBot: '#3b0764',
        accent: '#f5d0fe',
        badge: 'Königlich',
        style: 'royal_v12'
    },
    {
        id: 'sunset',
        name: 'Sunset Flamingo',
        price: 78000,
        stats: { speed: 1.05, grip: 1.1, stability: 1.05, boost: 1.1 },
        bodyTop: '#fda4af',
        bodyMid: '#e11d48',
        bodyBot: '#881337',
        accent: '#ffe4e6',
        badge: 'Sunset',
        style: 'sunset_flamingo'
    },
    {
        id: 'icecream',
        name: 'Gelato Express',
        price: 24000,
        stats: { speed: 0.97, grip: 1, stability: 1.08, boost: 1, coins: 1.5 },
        bodyTop: '#fdf2f8',
        bodyMid: '#f9a8d4',
        bodyBot: '#be185d',
        accent: '#a7f3d0',
        badge: 'Eiswagen',
        style: 'icecream'
    },
    {
        id: 'monster',
        name: 'Monster Crusher',
        price: 65000,
        stats: { speed: 0.92, grip: 0.95, stability: 1.3, boost: 1 },
        bodyTop: '#86efac',
        bodyMid: '#15803d',
        bodyBot: '#052e16',
        accent: '#facc15',
        badge: 'Monster',
        style: 'monster'
    },
    {
        id: 'rocket',
        name: 'Rocket Bullet X',
        price: 95000,
        stats: { speed: 1.14, grip: 1.05, stability: 0.92, boost: 1.5 },
        bodyTop: '#f8fafc',
        bodyMid: '#94a3b8',
        bodyBot: '#334155',
        accent: '#f97316',
        badge: 'Rakete',
        style: 'rocket'
    },
    {
        id: 'ami2024',
        name: 'Citroën Ami (2024)',
        price: 0,
        stats: { speed: 0.9, grip: 1.2, stability: 1.1, boost: 1 },
        bodyTop: '#9ca3af',
        bodyMid: '#6b7280',
        bodyBot: '#374151',
        accent: '#e5e7eb',
        badge: 'Geheim',
        secret: true,
        style: 'ami2024'
    }
];

const SHOP_SKINS = [
    {
        id: 'classic',
        name: 'Klassik-Koloss',
        price: 0,
        shirtTop: '#fde047',
        shirtMid: '#eab308',
        shirtBot: '#a16207',
        skin: '#fed7aa',
        hair: '#451a03',
        pants: '#1d4ed8',
        accessory: 'none'
    },
    {
        id: 'king',
        name: 'Burger-König',
        price: 4000,
        shirtTop: '#f87171',
        shirtMid: '#dc2626',
        shirtBot: '#7f1d1d',
        skin: '#fed7aa',
        hair: '#78350f',
        pants: '#312e81',
        accessory: 'crown'
    },
    {
        id: 'disco',
        name: 'Disco-Funk Star',
        price: 9500,
        shirtTop: '#f472b6',
        shirtMid: '#c026d3',
        shirtBot: '#581c87',
        skin: '#fde68a',
        hair: '#facc15',
        pants: '#0f172a',
        accessory: 'glasses'
    },
    {
        id: 'dino',
        name: 'Riesen-Dino',
        price: 17500,
        shirtTop: '#4ade80',
        shirtMid: '#16a34a',
        shirtBot: '#14532d',
        skin: '#86efac',
        hair: '#15803d',
        pants: '#166534',
        accessory: 'spikes'
    },
    {
        id: 'astronaut',
        name: 'Weltraum-Koloss',
        price: 26500,
        shirtTop: '#f8fafc',
        shirtMid: '#e2e8f0',
        shirtBot: '#94a3b8',
        skin: '#fed7aa',
        hair: '#451a03',
        pants: '#cbd5e1',
        accessory: 'helmet'
    },
    {
        id: 'pirate',
        name: 'Käpt’n Koloss',
        price: 38000,
        shirtTop: '#fca5a5',
        shirtMid: '#b91c1c',
        shirtBot: '#450a0a',
        skin: '#fed7aa',
        hair: '#292524',
        pants: '#1e293b',
        accessory: 'pirateHat'
    },
    {
        id: 'samurai',
        name: 'Schatten-Samurai',
        price: 52000,
        shirtTop: '#475569',
        shirtMid: '#1e293b',
        shirtBot: '#090d16',
        skin: '#fed7aa',
        hair: '#090d16',
        pants: '#111827',
        accessory: 'kabuto'
    },
    {
        id: 'hero',
        name: 'Super-Koloss',
        price: 70000,
        shirtTop: '#60a5fa',
        shirtMid: '#2563eb',
        shirtBot: '#1e3a8a',
        skin: '#fed7aa',
        hair: '#facc15',
        pants: '#dc2626',
        accessory: 'cape'
    },
    {
        id: 'chef',
        name: 'Chefkoch Koloss',
        price: 15000,
        shirtTop: '#ffffff',
        shirtMid: '#f1f5f9',
        shirtBot: '#94a3b8',
        skin: '#fed7aa',
        hair: '#78350f',
        pants: '#334155',
        accessory: 'chefHat'
    },
    {
        id: 'wizard',
        name: 'Zauber-Koloss',
        price: 60000,
        shirtTop: '#a78bfa',
        shirtMid: '#6d28d9',
        shirtBot: '#2e1065',
        skin: '#fed7aa',
        hair: '#e2e8f0',
        pants: '#312e81',
        accessory: 'wizardHat'
    },
    {
        id: 'santa',
        name: 'Winter-Koloss',
        price: 33000,
        shirtTop: '#f87171',
        shirtMid: '#dc2626',
        shirtBot: '#7f1d1d',
        skin: '#fed7aa',
        hair: '#f8fafc',
        pants: '#991b1b',
        accessory: 'santaHat'
    }
];

// --- SNACKS: Gewicht, Punkte, Farben ---
const FOOD_STATS = {
    burger: { kg: 12, pts: 250, color: '#f472b6', particle: '#fbbf24' },
    pizza:  { kg: 8,  pts: 150, color: '#fb923c', particle: '#facc15' },
    hotdog: { kg: 10, pts: 200, color: '#f87171', particle: '#ef4444' },
    donut:  { kg: 9,  pts: 180, color: '#f472b6', particle: '#ec4899' },
    taco:   { kg: 7,  pts: 170, color: '#fde047', particle: '#eab308' },
    salad:  { kg: -8, pts: 140, color: '#4ade80', particle: '#22c55e' }
};

// Wie weit Objekte und Straßenstreifen pro Tempo-Einheit in der Tiefe wandern
const WORLD_Z_PER_UNIT = 0.0011;

// --- BALANCE-TUNING ---
// Die grüne Zone gilt bis zu diesem Anteil der sweetWidth links/rechts der Mitte.
const SWEET_TOLERANCE = 0.55;
// Kleinste Zonenbreite, die noch fair spielbar ist.
const MIN_SWEET_WIDTH = 0.28;
// Ab diesem Faktor macht zusätzliches Gewicht Bob nicht mehr träger. Ohne Deckel
// übersteigt der Kurvendruck die Balance-Kraft und späte Gewichts-Level sind unschaffbar.
const MAX_MASS_FACTOR = 1.9;

function getMassFactor(weight) {
    const factor = Math.min(MAX_MASS_FACTOR, 1.0 + ((weight - 185) / 180) * 0.4);
    // Feder: Bob reagiert vorübergehend wie ein Leichtgewicht
    return player.featherTimer > 0 ? factor * 0.65 : factor;
}

function getFatScale(weight) {
    return Math.min(1.65, Math.max(0.9, 1.0 + (weight - 185) / 220));
}

// Breite der grünen Zone für die aktuelle Situation
function getSweetWidth(weight) {
    const shrink = isFreeMode
        ? Math.min(0.26, (getEndlessTime() / 20) * 0.025)
        : (activeLevelCfg.difficultyLevel - 1) * 0.0032;
    const width = ((0.54 - shrink) * getDiffSettings().sweetWidthMult * (activeLevelCfg.sweetMult || 1)) / Math.sqrt(getMassFactor(weight));
    return Math.max(MIN_SWEET_WIDTH, width);
}

// Wie weit die grüne Zone pro Sprung wandern darf: begrenzt, damit Bob ihr folgen kann.
function getMaxSweetHop() {
    return isFreeMode
        ? Math.min(0.62, 0.40 + getEndlessTime() * 0.0015)
        : 0.38 + activeLevelCfg.difficultyLevel * 0.002;
}

// Die Tages-Challenge ist für alle gleich schwer
function getDiffSettings() {
    if (gameMode === 'daily') return DIFFICULTY_CONFIGS.normal;
    return DIFFICULTY_CONFIGS[currentDifficulty] || DIFFICULTY_CONFIGS.normal;
}

// --- ZONEN ---
// Je zehn Level. In Winter und Nachtwüste ändert sich zusätzlich das Fahrverhalten.
const ZONE_ORDER = ['coast', 'desert', 'volcano', 'night', 'winter', 'dunes'];
const ZONE_ICONS = { coast: '🌴', desert: '🏜️', volcano: '🌋', night: '🌃', winter: '❄️', dunes: '🌙' };
const ZONE_PHYSICS = {
    winter: { steer: 0.72, drag: 0.14 },
    dunes: { wind: 1 }
};

// Ab Level 41 kommen Glatteis und Sandsturm dazu. Dafür startet der Rest wieder etwas leichter.
function getDifficultyLevel(lvl) {
    return lvl <= 40 ? lvl : 26 + (lvl - 40) * 0.6;
}

function getLevelConfig(lvl, diff = getDiffSettings()) {
    if (isFreeMode) {
        const endless = getEndlessTime();
        const intensity = endless / 18;
        const zone = gameMode === 'survival'
            ? ZONE_ORDER[(survival.stage - 1) % ZONE_ORDER.length]
            : ZONE_ORDER[Math.floor(freeModeElapsed / 35) % ZONE_ORDER.length];
        return {
            level: 0,
            difficultyLevel: 1,
            zone,
            zoneIcon: ZONE_ICONS[zone],
            isTutorial: false,
            goalType: 'free',
            targetDist: Infinity,
            targetWeight: Infinity,
            baseSpeed: Math.min(820, (370 + intensity * 24) * diff.speedMult),
            maxSpeed: Math.min(1150, (640 + intensity * 30) * diff.speedMult),
            startWeight: 185,
            maxCurve: Math.min(1.45, (0.30 + intensity * 0.065) * diff.curveMult),
            spawnInterval: Math.max(0.18, (1.05 - intensity * 0.045) * diff.spawnIntervalMult),
            freeIntensity: intensity
        };
    }

    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, lvl));
    const hard = getDifficultyLevel(clamped);
    const zone = ZONE_ORDER[Math.floor((clamped - 1) / 10)];
    const startWeight = 185 + Math.floor((hard - 1) * 2.2);
    const isWeightGoal = clamped % 3 === 0;
    const weightGainNeeded = clamped === 1
        ? 45
        : Math.max(85, Math.round((130 + Math.floor(hard / 3) * 38) * diff.goalMult));
    const targetDist = clamped === 1
        ? 600
        : Math.max(1400, Math.round((1650 + (hard - 2) * 200) * diff.goalMult / 10) * 10);

    return {
        level: clamped,
        difficultyLevel: hard,
        zone,
        zoneIcon: ZONE_ICONS[zone],
        isTutorial: clamped === 1,
        goalType: isWeightGoal ? 'weight' : 'distance',
        targetDist,
        targetWeight: startWeight + weightGainNeeded,
        baseSpeed: clamped === 1 ? 225 : (360 + (hard - 1) * 7.5) * diff.speedMult,
        maxSpeed: clamped === 1 ? 340 : (620 + (hard - 1) * 8.5) * diff.speedMult,
        startWeight,
        maxCurve: clamped === 1 ? 0.0 : Math.min(1.15, (0.28 + (hard - 1) * 0.011) * diff.curveMult),
        spawnInterval: clamped === 1 ? 1.15 : Math.max(0.28, (1.15 - (hard - 1) * 0.019) * diff.spawnIntervalMult)
    };
}
