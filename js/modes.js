// --- SPIELMODI, BESTWERTE & ERFOLGE ---

// Dauerhafter Fortschritt außerhalb der Kampagne (Teil des Spielstands)
let progress = createProgress();

function createProgress() {
    return {
        // Bestzeiten in Sekunden, Schlüssel "schwierigkeit:level"
        trials: {},
        daily: { key: '', best: 0, streak: 0, lastDone: '' },
        survival: { stage: 0, score: 0 },
        stats: {
            wins: 0, hardWins: 0, topLevel: 0, cleanLevel: 0,
            coins: 0, jumps: 0, bestChain: 0, maxWeight: 0,
            freeSeconds: 0, golds: 0, dailies: 0, bestStreak: 0
        },
        achievements: []
    };
}

function loadProgress(saved) {
    progress = createProgress();
    if (!saved || typeof saved !== 'object') return;
    const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
    const text = (v) => (typeof v === 'string' ? v : '');

    Object.entries(saved.trials || {}).forEach(([key, time]) => {
        if (/^(easy|normal|hard):\d+$/.test(key) && num(time)) progress.trials[key] = time;
    });
    const daily = saved.daily || {};
    progress.daily = { key: text(daily.key), best: num(daily.best), streak: num(daily.streak), lastDone: text(daily.lastDone) };
    const surv = saved.survival || {};
    progress.survival = { stage: num(surv.stage), score: num(surv.score) };
    Object.keys(progress.stats).forEach((key) => { progress.stats[key] = num((saved.stats || {})[key]); });
    if (Array.isArray(saved.achievements)) {
        progress.achievements = ACHIEVEMENTS.map((a) => a.id).filter((id) => saved.achievements.includes(id));
    }
}

// --- FESTER ZUFALL ---
// Zeitfahren und Tages-Challenge haben bei jedem Versuch dieselbe Strecke. Kurven, Wind, Objekte
// und grüne Zone ziehen aus getrennten Folgen, damit sie sich nicht gegenseitig verschieben.
const rng = { curve: Math.random, wind: Math.random, spawn: Math.random, sweet: Math.random };

// Bewusst ohne Bit-Operationen: Alle Zwischenwerte bleiben unter 2^53, damit jedes Gerät
// exakt dieselbe Strecke berechnet
const RANDOM_MODULUS = 2147483647;
const RANDOM_FACTOR = 48271;

function hashSeed(text) {
    let h = 1;
    for (let i = 0; i < text.length; i++) h = (h * RANDOM_FACTOR + text.charCodeAt(i) * 7919) % RANDOM_MODULUS;
    return h || 1;
}

function createSeededRandom(text) {
    let state = hashSeed(text);
    const next = () => {
        state = (state * RANDOM_FACTOR) % RANDOM_MODULUS;
        return state / RANDOM_MODULUS;
    };
    // Ähnliche Texte ergeben ähnliche Startwerte, die sich erst nach ein paar Schritten trennen
    for (let i = 0; i < 8; i++) next();
    return next;
}

function seedTrack(seed) {
    for (const stream of Object.keys(rng)) {
        rng[stream] = seed ? createSeededRandom(`${seed}/${stream}`) : Math.random;
    }
}

function formatTime(seconds, decimals = 2) {
    const unit = Math.pow(10, decimals);
    const total = Math.floor(seconds * unit + 1e-6);
    const secs = ((total % (60 * unit)) / unit).toFixed(decimals);
    return `${Math.floor(total / (60 * unit))}:${secs.padStart(decimals + 3, '0')}`;
}

// --- ÜBERLEBEN: 3 Leben, alle 30 Sekunden eine härtere Etappe ---
const SURVIVAL_LIVES = 3;
const SURVIVAL_STAGE_SECONDS = 30;
const survival = { lives: SURVIVAL_LIVES, stage: 1 };

// "Gefühlte" Sekunden im Free Mode; steuert die Schwierigkeit beider Endlos-Modi
function getEndlessTime() {
    return gameMode === 'survival' ? 12 + (survival.stage - 1) * 26 : freeModeElapsed;
}

function updateSurvival() {
    const stage = 1 + Math.floor(freeModeElapsed / SURVIVAL_STAGE_SECONDS);
    if (stage === survival.stage) return;
    survival.stage = stage;
    progress.survival.stage = Math.max(progress.survival.stage, stage);

    const t = TRANSLATIONS[currentLang];
    const bonus = stage * 200;
    player.score += bonus;
    addWalletPoints(bonus);
    // Jede dritte Etappe gibt ein verlorenes Leben zurück
    if (stage % 3 === 0 && survival.lives < SURVIVAL_LIVES) survival.lives += 1;
    sfx.playUnlock();
    addFloatingText(t.checkpoint(stage), view.w / 2, view.h * 0.5, '#4ade80');
    addFloatingText(`+${bonus}`, view.w / 2, view.h * 0.5 + 26, '#fde047');
    checkAchievements();
}

// Sturz im Überlebens-Modus: solange Leben übrig sind, wird Bob zurückgesetzt
function rescueWithLife() {
    if (gameMode !== 'survival' || survival.lives <= 1) return false;
    survival.lives -= 1;
    leonard.balance = leonard.sweetSpot;
    leonard.balanceVel = 0;
    leonard.outOfZoneTime = 0;
    road.targetCurve = 0;
    road.curveTimer = 2;
    player.invulnerable = 2;
    combo.count = 0;
    combo.timer = 0;
    sfx.playBump();
    vibrate([50, 40, 90]);
    addFloatingText('💔 -1', getRoadXAtZ(PLAYER_Z, player.x), getScreenYAtZ(PLAYER_Z) - 110, '#f87171');
    return true;
}

// --- ZEITFAHREN ---
// Schwung (0–1) wächst in der grünen Zone und macht das Auto schneller
const trial = { time: 0, flow: 0 };
const TRIAL_BASE_SPEED = 0.95;
const TRIAL_FLOW_SPEED = 0.4;

function getTrialLevel() {
    // Level 1 ist das Tutorial und taugt nicht als Rennstrecke
    return Math.max(2, currentLevel);
}

function getTrialKey(level = getTrialLevel()) {
    return `${currentDifficulty}:${level}`;
}

function getTrialConfig() {
    const cfg = getLevelConfig(getTrialLevel(), DIFFICULTY_CONFIGS[currentDifficulty]);
    return {
        ...cfg,
        goalType: 'distance',
        targetDist: Math.round((1300 + cfg.difficultyLevel * 25) / 50) * 50
    };
}

function getTrialSpeed(cfg, flow, distance) {
    return cfg.baseSpeed * (TRIAL_BASE_SPEED + TRIAL_FLOW_SPEED * flow) + Math.min(220, distance * 0.12);
}

// Medaillenzeiten relativ zu einer Fahrt mit dauerhaft vollem Schwung, aber ohne Boost.
// Gold verlangt deshalb Bohnen; mit Glatteis oder Wind gibt es etwas Zuschlag.
const TRIAL_MEDALS = [['🥇', 0.95], ['🥈', 1.06], ['🥉', 1.22]];

function getMedalTimes(cfg) {
    let time = 0;
    for (let d = 0; d < cfg.targetDist; d += 10) time += 10 / (getTrialSpeed(cfg, 1, d) * 0.08);
    if (ZONE_PHYSICS[cfg.zone]) time *= 1.05;
    return TRIAL_MEDALS.map(([icon, factor]) => ({ icon, time: time * factor }));
}

function getMedal(cfg, time) {
    const hit = getMedalTimes(cfg).find((m) => time <= m.time);
    return hit ? hit.icon : '';
}

function updateTrial(dt) {
    trial.time += dt;
    trial.flow = Math.max(0, Math.min(1, trial.flow + (isInSweetSpot() ? 0.22 : -0.7) * dt));
}

// --- TAGES-CHALLENGE ---
const DAILY_MODS = {
    heavy: { icon: '🐘', apply: (cfg) => { cfg.startWeight += 90; } },
    fast: { icon: '🚀', apply: (cfg) => { cfg.baseSpeed *= 1.18; cfg.maxSpeed *= 1.18; } },
    narrow: { icon: '🎯', apply: (cfg) => { cfg.sweetMult = 0.82; } },
    coins: { icon: '🪙', apply: (cfg) => { cfg.spawnTable = 'coins'; } },
    ramps: { icon: '🛫', apply: (cfg) => { cfg.extraChance = 0.38; cfg.rampShare = 0.8; } }
};

function getDayKey(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDailyConfig(key = getDayKey()) {
    const roll = createSeededRandom(`daily/${key}`);
    const cfg = getLevelConfig(6 + Math.floor(roll() * 14), DIFFICULTY_CONFIGS.normal);
    const zone = ZONE_ORDER[Math.floor(roll() * ZONE_ORDER.length)];
    const mods = Object.keys(DAILY_MODS);
    Object.assign(cfg, {
        dayKey: key,
        zone,
        zoneIcon: ZONE_ICONS[zone],
        goalType: 'distance',
        targetDist: 1600 + Math.floor(roll() * 10) * 100,
        mod: mods[Math.floor(roll() * mods.length)]
    });
    DAILY_MODS[cfg.mod].apply(cfg);
    return cfg;
}

function getDailyBest() {
    return progress.daily.key === getDayKey() ? progress.daily.best : 0;
}

// Eine Serie zählt nur weiter, wenn gestern oder heute gefahren wurde
function getDailyStreak() {
    const { streak, lastDone } = progress.daily;
    return lastDone === getDayKey() || lastDone === getDayKey(-1) ? streak : 0;
}

// Trägt eine Fahrt ein. Liefert, ob es die neue Tagesbestleistung ist und wie hoch die Belohnung war.
function recordDaily(score, finished) {
    const daily = progress.daily;
    const key = activeLevelCfg.dayKey;
    if (daily.key !== key) {
        daily.key = key;
        daily.best = 0;
    }
    const isRecord = score > daily.best;
    daily.best = Math.max(daily.best, score);

    let reward = 0;
    if (finished && daily.lastDone !== key) {
        daily.streak = getDailyStreak() + 1;
        daily.lastDone = key;
        progress.stats.dailies += 1;
        progress.stats.bestStreak = Math.max(progress.stats.bestStreak, daily.streak);
        reward = 1500 + 500 * Math.min(daily.streak, 7);
        addWalletPoints(reward);
    }
    return { isRecord, reward };
}

// --- ERFOLGE ---
const ACHIEVEMENTS = [
    { id: 'firstWin', icon: '🏁', goal: 1, reward: 500, value: (s) => s.wins },
    { id: 'clean', icon: '✨', goal: 10, reward: 3000, value: (s) => s.cleanLevel },
    { id: 'chain10', icon: '🔥', goal: 10, reward: 1000, value: (s) => s.bestChain },
    { id: 'chain25', icon: '☄️', goal: 25, reward: 4000, value: (s) => s.bestChain },
    { id: 'coins', icon: '🪙', goal: 300, reward: 3000, value: (s) => s.coins },
    { id: 'jumps', icon: '🛫', goal: 30, reward: 2000, value: (s) => s.jumps },
    { id: 'heavy', icon: '🐘', goal: 400, reward: 2500, value: (s) => s.maxWeight },
    { id: 'level20', icon: '🌋', goal: 20, reward: 4000, value: (s) => s.topLevel },
    { id: 'level40', icon: '🌃', goal: 40, reward: 8000, value: (s) => s.topLevel },
    { id: 'level60', icon: '👑', goal: 60, reward: 20000, value: (s) => s.topLevel },
    { id: 'hard', icon: '🔴', goal: 5, reward: 5000, value: (s) => s.hardWins },
    { id: 'free', icon: '♾️', goal: 120, reward: 3000, value: (s) => s.freeSeconds },
    { id: 'survivor', icon: '❤️', goal: 5, reward: 4000, value: () => progress.survival.stage },
    { id: 'gold', icon: '🥇', goal: 1, reward: 2500, value: (s) => s.golds },
    { id: 'gold10', icon: '🏆', goal: 10, reward: 12000, value: (s) => s.golds },
    { id: 'daily', icon: '📅', goal: 1, reward: 1000, value: (s) => s.dailies },
    { id: 'streak', icon: '🗓️', goal: 5, reward: 6000, value: (s) => s.bestStreak },
    { id: 'garage', icon: '🏎️', goal: 5, reward: 5000, value: () => ownedCars.length }
];

function checkAchievements() {
    for (const a of ACHIEVEMENTS) {
        if (progress.achievements.includes(a.id) || a.value(progress.stats) < a.goal) continue;
        progress.achievements.push(a.id);
        addWalletPoints(a.reward);
        const t = TRANSLATIONS[currentLang];
        showToast(isCalm() ? t.achUnlocked : `${a.icon} ${t.achUnlocked}`, `${t.ach[a.id]} · +${a.reward} ${t.ptsUnit}`);
        scheduleSave();
    }
}

const toastQueue = [];
let toastTimer = null;

function showToast(title, text) {
    toastQueue.push([title, text]);
    if (!toastTimer) nextToast();
}

function nextToast() {
    const toast = document.getElementById('toast');
    const next = toastQueue.shift();
    toast.classList.toggle('hidden', !next);
    // Während der Fahrt unter der Anzeige, damit der Balance-Balken frei bleibt
    const below = gameState === 'PLAYING' && view.h > 480;
    toast.style.top = below ? `${Math.round(hud.getBoundingClientRect().bottom)}px` : '4px';
    toastTimer = next ? setTimeout(nextToast, 3000) : null;
    if (!next) return;
    document.getElementById('toastTitle').textContent = uiText(next[0]);
    document.getElementById('toastText').textContent = uiText(next[1]);
    sfx.playUnlock();
}

function renderAchievements() {
    const t = TRANSLATIONS[currentLang];
    showText(document.getElementById('achTitle'), `🏅 ${t.achTitle} (${progress.achievements.length}/${ACHIEVEMENTS.length})`);
    document.getElementById('closeAchBtn').textContent = t.shopCloseBtn;
    document.getElementById('achList').innerHTML = uiHTML(ACHIEVEMENTS.map((a) => {
        const done = progress.achievements.includes(a.id);
        const value = done ? a.goal : Math.min(a.goal, Math.floor(a.value(progress.stats)));
        return `
            <div class="ach-row p-2.5 rounded-2xl border flex items-center gap-3 ${done ? 'bg-emerald-950/50 border-emerald-400' : 'bg-gray-950/80 border-white/15'}">
                <div class="ach-icon text-2xl w-9 text-center shrink-0 ${done ? '' : 'grayscale opacity-60'}">${isCalm() ? (done ? '✅' : '') : a.icon}</div>
                <div class="min-w-0 flex-1">
                    <div class="text-sm font-bold text-white leading-tight">${escapeHTML(t.ach[a.id])}</div>
                    <div class="flex items-center justify-between text-[0.6875rem] text-gray-300 mt-0.5">
                        <span>${done && !isCalm() ? '✅' : `${value} / ${a.goal}`}</span><span class="text-yellow-400 font-bold">+${a.reward}</span>
                    </div>
                    <div class="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden mt-1">
                        <div class="h-full bg-emerald-400" style="width: ${(100 * value / a.goal).toFixed(0)}%"></div>
                    </div>
                </div>
            </div>`;
    }).join(''));
}

// --- MODUS-KNÖPFE IM MENÜ ---
function updateModeButtons() {
    const t = TRANSLATIONS[currentLang];
    const set = (id, title, sub) => {
        document.getElementById(`${id}Title`).textContent = title;
        showText(document.getElementById(`${id}Sub`), sub);
    };
    const { stats, daily, survival: best } = progress;
    const today = getDailyConfig();
    const streak = getDailyStreak();
    const trialBest = progress.trials[getTrialKey()];

    set('freeMode', t.modeFree, stats.freeSeconds ? `${t.best}: ${Math.floor(stats.freeSeconds)}s` : t.modeFreeSub);
    set('survivalMode', t.modeSurvival, best.stage ? `${t.best}: ${t.stage(best.stage)}` : t.modeSurvivalSub);
    const trialLevel = isCalm() ? t.levelName(getTrialLevel()) : `Lv ${getTrialLevel()}`;
    set('trialMode', t.modeTrial, trialBest
        ? `${trialLevel} · ${getMedal(getTrialConfig(), trialBest)} ${formatTime(trialBest)}`
        : `${trialLevel} · ${t.modeTrialSub}`);
    set('dailyMode', t.modeDaily, `${daily.lastDone === getDayKey() ? '✅ ' : ''}${today.zoneIcon} ${DAILY_MODS[today.mod].icon} ${t.dailyMods[today.mod]}${streak ? ` · 🔥${streak}` : ''}`);
    showText(document.getElementById('openAchBtn'), `🏅 ${t.achTitle} ${progress.achievements.length}/${ACHIEVEMENTS.length}`);
    showText(document.getElementById('openSettingsBtn'), `⚙️ ${t.setTitle}`);
}
