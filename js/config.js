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
        bodyTop: '#fda4af',
        bodyMid: '#e11d48',
        bodyBot: '#881337',
        accent: '#ffe4e6',
        badge: 'Sunset',
        style: 'sunset_flamingo'
    },
    {
        id: 'ami2024',
        name: 'Citroën Ami (2024)',
        price: 0,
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
    return Math.min(MAX_MASS_FACTOR, 1.0 + ((weight - 185) / 180) * 0.4);
}

function getFatScale(weight) {
    return Math.min(1.65, Math.max(0.9, 1.0 + (weight - 185) / 220));
}

// Breite der grünen Zone für die aktuelle Situation
function getSweetWidth(weight) {
    const shrink = isFreeMode
        ? Math.min(0.26, (freeModeElapsed / 20) * 0.025)
        : (currentLevel - 1) * 0.0032;
    const width = ((0.54 - shrink) * getDiffSettings().sweetWidthMult) / Math.sqrt(getMassFactor(weight));
    return Math.max(MIN_SWEET_WIDTH, width);
}

// Wie weit die grüne Zone pro Sprung wandern darf: begrenzt, damit Bob ihr folgen kann.
function getMaxSweetHop() {
    return isFreeMode
        ? Math.min(0.62, 0.40 + freeModeElapsed * 0.0015)
        : 0.38 + currentLevel * 0.002;
}

function getDiffSettings() {
    return DIFFICULTY_CONFIGS[currentDifficulty] || DIFFICULTY_CONFIGS.normal;
}

function getLevelConfig(lvl) {
    const diff = getDiffSettings();

    if (isFreeMode) {
        const intensity = freeModeElapsed / 18;
        let zone = 'coast';
        let zoneIcon = '🌴';
        const zoneCycle = Math.floor(freeModeElapsed / 35) % 4;
        if (zoneCycle === 3) {
            zone = 'night';
            zoneIcon = '🌃';
        } else if (zoneCycle === 2) {
            zone = 'volcano';
            zoneIcon = '🌋';
        } else if (zoneCycle === 1) {
            zone = 'desert';
            zoneIcon = '🏜️';
        }

        const startWeight = 185;
        return {
            level: 0,
            zone,
            zoneIcon,
            isTutorial: false,
            goalType: 'free',
            targetDist: Infinity,
            targetWeight: Infinity,
            baseSpeed: Math.min(820, (370 + intensity * 24) * diff.speedMult),
            maxSpeed: Math.min(1150, (640 + intensity * 30) * diff.speedMult),
            startWeight,
            maxCurve: Math.min(1.45, (0.30 + intensity * 0.065) * diff.curveMult),
            spawnInterval: Math.max(0.18, (1.05 - intensity * 0.045) * diff.spawnIntervalMult),
            freeIntensity: intensity
        };
    }

    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, lvl));
    let zone = 'coast';
    let zoneIcon = '🌴';
    if (clamped > 30) {
        zone = 'night';
        zoneIcon = '🌃';
    } else if (clamped > 20) {
        zone = 'volcano';
        zoneIcon = '🌋';
    } else if (clamped > 10) {
        zone = 'desert';
        zoneIcon = '🏜️';
    }

    const startWeight = 185 + Math.floor((clamped - 1) * 2.2);
    const isWeightGoal = clamped % 3 === 0;
    const weightGainNeeded = clamped === 1
        ? 45
        : Math.max(85, Math.round((130 + Math.floor(clamped / 3) * 38) * diff.goalMult));
    const targetWeight = startWeight + weightGainNeeded;
    const targetDist = clamped === 1
        ? 600
        : Math.max(1400, Math.round((1650 + (clamped - 2) * 200) * diff.goalMult / 10) * 10);

    return {
        level: clamped,
        zone,
        zoneIcon,
        isTutorial: clamped === 1,
        goalType: isWeightGoal ? 'weight' : 'distance',
        targetDist,
        targetWeight,
        baseSpeed: clamped === 1 ? 225 : (360 + (clamped - 1) * 7.5) * diff.speedMult,
        maxSpeed: clamped === 1 ? 340 : (620 + (clamped - 1) * 8.5) * diff.speedMult,
        startWeight,
        maxCurve: clamped === 1 ? 0.0 : Math.min(1.15, (0.28 + (clamped - 1) * 0.011) * diff.curveMult),
        spawnInterval: clamped === 1 ? 1.15 : Math.max(0.28, (1.15 - (clamped - 1) * 0.019) * diff.spawnIntervalMult)
    };
}
