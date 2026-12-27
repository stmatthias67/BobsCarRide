// --- SPIELSTAND (localStorage + window.name Backup) ---
const LOCAL_SAVE_KEY = 'autoRiderLocalSaveV1';
const SAVE_DELAY_MS = 1200;

let walletPoints = 0;
let ownedCars = ['rosso'];
let ownedSkins = ['classic'];
let selectedCarId = 'rosso';
let selectedSkinId = 'classic';
let activeShopTab = 'cars';
let highScore = 0;
let currentLang = 'de';
let playerName = 'Bob';
let pendingSaveTimer = null;

function readRawSaveBlob() {
    try {
        const lsVal = window.localStorage && window.localStorage.getItem(LOCAL_SAVE_KEY);
        if (lsVal) return lsVal;
    } catch (e) {}
    try {
        if (typeof window.name === 'string' && window.name.startsWith('AUTOSAVE:')) {
            return window.name.slice('AUTOSAVE:'.length);
        }
    } catch (e) {}
    return null;
}

function writeRawSaveBlob(jsonStr) {
    try {
        window.localStorage.setItem(LOCAL_SAVE_KEY, jsonStr);
        return true;
    } catch (e) {}
    try {
        // Nur als Ersatz, wenn localStorage gesperrt ist (z. B. eingebettete Vorschau)
        window.name = 'AUTOSAVE:' + jsonStr;
        return true;
    } catch (e) {}
    return false;
}

function updateLocalSaveBadge(savedOk) {
    const el = document.getElementById('localSaveStatus');
    if (!el) return;
    const t = TRANSLATIONS[currentLang] || TRANSLATIONS.de;
    el.textContent = savedOk ? t.saveOk : t.saveFail;
}

// Schreibt den Spielstand sofort
function saveAllLocalData() {
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = null;

    const ok = writeRawSaveBlob(JSON.stringify({
        version: 1,
        updatedAt: Date.now(),
        highScore: Math.floor(highScore),
        unlockedLevel,
        currentLevel,
        difficulty: currentDifficulty,
        lang: currentLang,
        playerName,
        muted: sfx.muted,
        walletPoints: Math.floor(walletPoints),
        ownedCars,
        ownedSkins,
        selectedCarId,
        selectedSkinId,
        settings,
        progress
    }));
    updateLocalSaveBadge(ok);
}

// Während der Fahrt: Schreibzugriffe bündeln, damit das Einsammeln nicht ruckelt
function scheduleSave() {
    if (pendingSaveTimer) return;
    pendingSaveTimer = setTimeout(saveAllLocalData, SAVE_DELAY_MS);
}

function detectBrowserLanguage() {
    const wanted = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'de']);
    for (const entry of wanted) {
        const short = String(entry).slice(0, 2).toLowerCase();
        if (short in TRANSLATIONS) return short;
    }
    return 'de';
}

function loadAllLocalData() {
    let saved = {};
    try {
        const parsed = JSON.parse(readRawSaveBlob() || '{}');
        if (parsed && typeof parsed === 'object') saved = parsed;
    } catch (e) {}

    // Einzelschlüssel aus älteren Versionen
    const legacy = (key) => {
        try { return window.localStorage.getItem(key); } catch (e) { return null; }
    };
    const legacyList = (key) => {
        try { return JSON.parse(legacy(key)); } catch (e) { return null; }
    };
    const toInt = (value, legacyValue, fallback) => {
        const n = Number.isFinite(value) ? Math.floor(value) : parseInt(legacyValue, 10);
        return Number.isFinite(n) ? n : fallback;
    };
    const knownIds = (list, legacyKey, catalog) => {
        const raw = Array.isArray(list) ? list : legacyList(legacyKey);
        const ids = (Array.isArray(raw) ? raw : []).filter((id) => catalog.some((item) => item.id === id));
        return Array.from(new Set([catalog[0].id, ...ids]));
    };

    highScore = Math.max(0, toInt(saved.highScore, legacy('autoRiderHighScore') || legacy('ferrariRiderHighScore'), 0));
    unlockedLevel = Math.max(1, Math.min(TOTAL_LEVELS, toInt(saved.unlockedLevel, legacy('autoRiderUnlockedLevel'), 1)));
    currentLevel = Math.max(1, Math.min(unlockedLevel, toInt(saved.currentLevel, null, unlockedLevel)));
    walletPoints = Math.max(0, toInt(saved.walletPoints, legacy('autoRiderWallet'), 0));

    const diff = saved.difficulty || legacy('autoRiderDifficulty') || legacy('ferrariRiderDifficulty');
    if (diff && diff in DIFFICULTY_CONFIGS) currentDifficulty = diff;

    const lang = saved.lang || legacy('ferrariRiderLang');
    currentLang = lang && lang in TRANSLATIONS ? lang : detectBrowserLanguage();

    const name = typeof saved.playerName === 'string' ? saved.playerName : (legacy('autoRiderPlayerName') || '');
    playerName = name.trim().slice(0, 16) || 'Bob';

    ownedCars = knownIds(saved.ownedCars, 'autoRiderOwnedCars', SHOP_CARS);
    ownedSkins = knownIds(saved.ownedSkins, 'autoRiderOwnedSkins', SHOP_SKINS);
    const car = saved.selectedCarId || legacy('autoRiderSelectedCar');
    if (ownedCars.includes(car)) selectedCarId = car;
    const skin = saved.selectedSkinId || legacy('autoRiderSelectedSkin');
    if (ownedSkins.includes(skin)) selectedSkinId = skin;

    loadSettings(saved.settings);
    loadProgress(saved.progress);
    sfx.setMuted(saved.muted === true);
}

function updateWalletDisplays() {
    const val = Math.floor(walletPoints);
    const wEl = document.getElementById('walletDisplay');
    const swEl = document.getElementById('shopWalletDisplay');
    if (wEl) wEl.textContent = val;
    if (swEl) swEl.textContent = val;
}

function addWalletPoints(amount) {
    if (!amount || amount <= 0) return;
    walletPoints += amount;
    scheduleSave();
    updateWalletDisplays();
}

function getActiveCar() {
    return SHOP_CARS.find(c => c.id === selectedCarId) || SHOP_CARS[0];
}

// In der Tages-Challenge fahren alle mit denselben Werten
function getCarStats() {
    return gameMode === 'daily' ? SHOP_CARS[0].stats : getActiveCar().stats;
}

function getActiveSkin() {
    return SHOP_SKINS.find(s => s.id === selectedSkinId) || SHOP_SKINS[0];
}
