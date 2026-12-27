// --- SPIELABLAUF, PHYSIK & HUD ---
const PLAYER_Z = 0.88;
const MAX_PARTICLES = 160;
const FALL_DURATION = 0.95;
const RESUME_COUNT_FROM = 3;
const RESUME_STEP_SECONDS = 0.7;

let activeLevelCfg = null;
let isStartingGame = false;
let boostParticleBudget = 0;
// Zusammenstöße ohne Schild in der laufenden Fahrt
let runHits = 0;
let statsTimer = 0;

// Schreibt nur ins DOM, wenn sich der Wert wirklich geändert hat (spart Layout pro Frame)
function setText(el, value) {
    const text = String(value);
    if (el && (el._lastText !== text || el._lastCalm !== isCalm())) {
        el._lastText = text;
        el._lastCalm = isCalm();
        showText(el, text);
    }
}

function setTransform(el, value) {
    if (el && el._lastTransform !== value) {
        el._lastTransform = value;
        el.style.transform = value;
    }
}

function setHidden(el, hidden) {
    if (el && el._lastHidden !== hidden) {
        el._lastHidden = hidden;
        el.classList.toggle('hidden', hidden);
    }
}

function vibrate(pattern) {
    try {
        if (settings.vibration && navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
}

function releaseAllKeys() {
    keys.left = keys.right = keys.balLeft = keys.balRight = false;
    document.querySelectorAll('.control-btn.active').forEach((btn) => btn.classList.remove('active'));
}

function initScenery() {
    scenery = [];
    for (let i = 0; i < 18; i++) {
        scenery.push({
            z: (i + 1) / 18,
            side: i % 2 === 0 ? -1 : 1,
            type: Math.random() > 0.3 ? 'tall' : 'low',
            offset: 1.3 + Math.random() * 1.4
        });
    }
}

function addFloatingText(text, x, y, color = '#ffffff') {
    floatingTexts.push({ text: uiText(text), x, y, vy: -65, life: 1.0, color });
}

function addParticle(particle) {
    if (particles.length < MAX_PARTICLES) particles.push(particle);
}

function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        addParticle({
            x,
            y,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.8) * 180,
            size: 4 + Math.random() * 6,
            color,
            life: 0.6 + Math.random() * 0.4
        });
    }
}

function showGoal() {
    const cfg = activeLevelCfg;
    const isWeightGoal = cfg.goalType === 'weight';
    setText(goalTypeIcon, isFreeMode ? '♾️' : isWeightGoal ? '🍔' : '🏁');
    setText(targetDistDisplay, isFreeMode ? '∞' : isWeightGoal ? cfg.targetWeight : cfg.targetDist);
    setText(targetUnitDisplay, isWeightGoal ? 'kg' : 'm');
    setText(hudZoneIcon, cfg.zoneIcon);
}

// --- SPIEL STARTEN ---
// mode: Name des Spielmodus; true steht für den Free Mode
function beginGameSession(keepCampaignScore = false, mode = 'campaign') {
    gameMode = mode === true ? 'free' : (mode || 'campaign');
    isFreeMode = gameMode === 'free' || gameMode === 'survival';
    freeModeElapsed = 0;
    survival.lives = SURVIVAL_LIVES;
    survival.stage = 1;
    trial.time = 0;
    trial.flow = 0;
    activeLevelCfg = gameMode === 'daily' ? getDailyConfig() : gameMode === 'timetrial' ? getTrialConfig() : getLevelConfig(currentLevel);
    const cfg = activeLevelCfg;
    const car = getCarStats();
    seedTrack(gameMode === 'daily' ? `daily/${cfg.dayKey}` : gameMode === 'timetrial' ? `trial/${getTrialKey()}` : '');
    runHits = 0;

    applyPlayerNameToUI();
    resizeCanvas();
    initScenery();
    entities = [];
    particles = [];
    floatingTexts = [];
    spawnTimer = 0.35;
    boostParticleBudget = 0;
    releaseAllKeys();
    resetTutorialState(gameMode === 'campaign' && cfg.isTutorial);

    player.x = 0;
    player.vx = 0;
    player.baseSpeed = cfg.baseSpeed;
    player.maxSpeed = cfg.maxSpeed * car.speed;
    player.speed = cfg.baseSpeed * 0.6;
    player.goalType = cfg.goalType;
    player.targetDistance = cfg.targetDist;
    player.startWeight = cfg.startWeight;
    player.targetWeight = cfg.targetWeight;
    player.distance = 0;
    if (!keepCampaignScore) player.score = 0;
    player.steerAngle = 0;
    player.bounceY = 0;
    player.invulnerable = 0;
    player.shield = false;
    player.magnetTimer = 0;
    player.featherTimer = 0;
    player.slipTimer = 0;
    player.airTimer = 0;
    combo.count = 0;
    combo.timer = 0;

    leonard.weight = cfg.startWeight;
    leonard.fatScale = getFatScale(leonard.weight);
    leonard.balance = 0;
    leonard.balanceVel = 0;
    leonard.sweetSpot = 0;
    leonard.sweetTarget = 0;
    leonard.sweetWidth = getSweetWidth(leonard.weight);
    leonard.sweetTimer = 1.4;
    leonard.outOfZoneTime = 0;
    leonard.wobblePhase = 0;
    leonard.happyTimer = 0;
    leonard.fartBoostTimer = 0;
    leonard.fartDuration = 3.0 * car.boost;

    road.curve = 0;
    road.targetCurve = 0;
    road.curveTimer = 1.8;
    road.roadOffset = 0;
    road.wind = 0;
    road.windTarget = 0;
    road.windTimer = 3;

    showGoal();

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    levelCompleteScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    resumeCountdownEl.classList.add('hidden');
    hud.classList.remove('hidden');
    touchControls.classList.remove('hidden');

    resumeCountdown = 0;
    gameState = 'PLAYING';
    // Im ruhigen Startmenü ist das Canvas kleiner als im Spiel
    resizeCanvas();
    updateLiveTutorialUI();
    updateHUD();
    sfx.startEngine();
    sfx.startMusic(false, cfg.level || currentLevel, isFreeMode);
    startLoop();

    // App wurde während des Ladens in den Hintergrund geschickt
    if (document.visibilityState === 'hidden') pauseGame();
}

function startGame(keepCampaignScore = false, mode = 'campaign') {
    if (isStartingGame) return;
    isStartingGame = true;
    const t = TRANSLATIONS[currentLang];

    const titles = { free: t.loadingFree, survival: t.modeSurvival, timetrial: isCalm() ? `${t.modeTrial}${calmComma()}${t.levelName(getTrialLevel())}` : `${t.modeTrial} · Lv ${getTrialLevel()}`, daily: t.modeDaily };
    showLoadingScreen(titles[mode] || t.loadingLevel(currentLevel), mode === 'timetrial' ? t.trialSub : t.loadingSub);
    setTimeout(() => setLoadingProgress(62), 90);
    setTimeout(() => {
        try {
            beginGameSession(keepCampaignScore, mode);
        } finally {
            isStartingGame = false;
            hideLoadingScreen();
        }
    }, 220);
}

// --- PAUSE ---
function pauseGame() {
    if (gameState !== 'PLAYING') return;
    gameState = 'PAUSED';
    resumeCountdown = 0;
    releaseAllKeys();
    sfx.pauseAll();
    saveAllLocalData();
    resumeCountdownEl.classList.add('hidden');
    touchControls.classList.add('hidden');
    pauseScreen.classList.remove('hidden');
}

// Nach der Pause kurz herunterzählen, damit man nicht sofort vom Dach fällt
function resumeGame() {
    if (gameState !== 'PAUSED') return;
    pauseScreen.classList.add('hidden');
    touchControls.classList.remove('hidden');
    resumeCountdown = RESUME_COUNT_FROM * RESUME_STEP_SECONDS;
    gameState = 'PLAYING';
    startLoop();
}

function tickResumeCountdown(dt) {
    resumeCountdown = Math.max(0, resumeCountdown - dt);
    if (resumeCountdown > 0) {
        setText(resumeCountdownEl, Math.ceil(resumeCountdown / RESUME_STEP_SECONDS));
        resumeCountdownEl.classList.remove('hidden');
        return;
    }
    resumeCountdownEl.classList.add('hidden');
    sfx.startEngine();
    sfx.startMusic(leonard.fartBoostTimer > 0, currentLevel, isFreeMode);
}

// --- LEVEL GESCHAFFT / GAME OVER ---
function commitHighScore() {
    const score = Math.floor(player.score);
    if (score <= highScore) return false;
    highScore = score;
    highScoreDisplay.textContent = highScore;
    return true;
}

function endRun(nextState) {
    gameState = nextState;
    tutorialState.active = false;
    liveTutorialBanner.classList.add('hidden');
    setHidden(fartBoostBanner, true);
    releaseAllKeys();
    sfx.stopEngine();
    sfx.stopMusic();
}

function formatGoal(cfg) {
    return cfg.goalType === 'weight' ? `🍔 ${cfg.targetWeight} kg` : `🏁 ${cfg.targetDist} m`;
}

function showResult(emoji, title, sub, rows, buttonText) {
    showText(document.getElementById('levelCompleteEmoji'), isCalm() ? '' : emoji);
    document.getElementById('levelCompleteTitle').textContent = title;
    document.getElementById('levelCompleteSub').textContent = sub;
    ['lcScore', 'lcWeight', 'lcNext'].forEach((id, i) => {
        document.getElementById(`${id}Label`).textContent = rows[i][0];
        showText(document.getElementById(id === 'lcNext' ? 'lcNextTarget' : id), rows[i][1]);
    });
    document.getElementById('nextLevelStartBtn').textContent = buttonText;

    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    levelCompleteScreen.classList.remove('hidden');
}

function completeLevel() {
    if (gameState !== 'PLAYING') return;
    endRun('LEVEL_COMPLETE');
    sfx.playLevelWin();
    if (gameMode === 'timetrial') finishTrial();
    else if (gameMode === 'daily') finishDaily();
    else finishCampaignLevel();
    checkAchievements();
    saveAllLocalData();
}

function finishTrial() {
    const t = TRANSLATIONS[currentLang];
    const key = getTrialKey();
    const previous = progress.trials[key];
    const isRecord = !previous || trial.time < previous;
    const medals = getMedalTimes(activeLevelCfg);
    const medal = getMedal(activeLevelCfg, trial.time);
    if (isRecord) {
        if (trial.time <= medals[0].time && !(previous <= medals[0].time)) progress.stats.golds += 1;
        progress.trials[key] = Math.round(trial.time * 1000) / 1000;
    }
    const next = medals.filter((m) => m.time < progress.trials[key]).pop();
    showResult(
        medal || '⏱️',
        t.trialDone,
        isRecord ? t.newBest : t.trialSub,
        [
            [t.lblTime, `${medal} ${formatTime(trial.time)}`],
            [t.lblBestTime, formatTime(progress.trials[key])],
            [t.lblNextMedal, next ? `${next.icon} ${formatTime(next.time)}` : '✅']
        ],
        t.restartBtn
    );
}

function finishDaily() {
    const t = TRANSLATIONS[currentLang];
    player.score += 3000;
    const { isRecord, reward } = recordDaily(Math.floor(player.score), true);
    showResult(
        '📅🏆',
        t.dailyDone,
        `${isRecord ? `${t.newBest} ` : ''}${t.dailySub(getDailyStreak())}`,
        [
            [t.finalScore, Math.floor(player.score)],
            [t.lblDailyBest, progress.daily.best],
            [t.lblReward, reward ? `+${reward} ${t.ptsUnit}` : '✅']
        ],
        t.restartBtn
    );
}

function finishCampaignLevel() {
    const { stats } = progress;
    stats.wins += 1;
    stats.topLevel = Math.max(stats.topLevel, currentLevel);
    if (currentDifficulty === 'hard' && currentLevel > 1) stats.hardWins += 1;
    if (runHits === 0) stats.cleanLevel = Math.max(stats.cleanLevel, currentLevel);

    const levelBonus = currentLevel * 250;
    player.score += levelBonus;
    addWalletPoints(levelBonus);
    commitHighScore();
    unlockedLevel = Math.max(unlockedLevel, Math.min(TOTAL_LEVELS, currentLevel + 1));

    const t = TRANSLATIONS[currentLang];
    const isFinalLevel = currentLevel >= TOTAL_LEVELS;
    const nextLevel = isFinalLevel ? 1 : currentLevel + 1;
    const nextCfg = getLevelConfig(nextLevel);

    showResult(
        isFinalLevel ? '👑🏆🏎️' : '🏁🏆',
        isFinalLevel ? t.allLevelsTitle : t.levelCompleteTitle(currentLevel),
        isFinalLevel ? t.allLevelsSub(playerName) : t.levelCompleteSub(playerName),
        [
            [t.lcScore, Math.floor(player.score)],
            [t.lcWeight, `${leonard.weight} kg`],
            [t.lcNext, isCalm() ? `${t.levelName(nextLevel)}${calmComma()}${uiText(formatGoal(nextCfg))}` : `Level ${nextLevel} ${nextCfg.zoneIcon} • ${formatGoal(nextCfg)}`]
        ],
        isFinalLevel ? t.playAgainAllBtn : t.nextLevelBtn
    );
}

// Aus der Pause heraus beendet: Was bis dahin erreicht wurde, zählt trotzdem
function abandonRun() {
    if (gameMode === 'daily') recordDaily(Math.floor(player.score), false);
    else if (gameMode !== 'timetrial') commitHighScore();
    commitEndlessStats();
}

function commitEndlessStats() {
    if (gameMode === 'free') progress.stats.freeSeconds = Math.max(progress.stats.freeSeconds, freeModeElapsed);
    if (gameMode === 'survival') {
        progress.survival.stage = Math.max(progress.survival.stage, survival.stage);
        progress.survival.score = Math.max(progress.survival.score, Math.floor(player.score));
    }
}

function returnToMainMenu() {
    if (gameState === 'PAUSED') abandonRun();
    if (gameState === 'LEVEL_COMPLETE' && gameMode === 'campaign' && currentLevel < unlockedLevel) currentLevel += 1;
    endRun('START');
    gameMode = 'campaign';
    isFreeMode = false;
    freeModeElapsed = 0;
    saveAllLocalData();

    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    levelCompleteScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    applyPlayerNameToUI();
    redrawPreviewCanvas();
}

function triggerFall(reasonText) {
    if (gameState !== 'PLAYING') return;
    endRun('FALLING');
    sfx.playFall();
    vibrate([60, 40, 160]);

    const dir = leonard.balance < 0 ? -1 : 1;
    leonard.fallX = getRoadXAtZ(PLAYER_Z, player.x) + leonard.balance * 48;
    leonard.fallY = getScreenYAtZ(PLAYER_Z) - 42;
    leonard.fallVx = dir * (210 + Math.abs(leonard.balanceVel) * 90);
    leonard.fallVy = -260;
    leonard.fallRot = leonard.balance * 0.65;
    leonard.fallTimer = FALL_DURATION;
    leonard.fallReason = reasonText;
}

function showGameOver(reasonText) {
    gameState = 'GAMEOVER';
    const t = TRANSLATIONS[currentLang];
    let isNewRecord = false;
    let bestLabel = t.finalRecord;
    let best;
    if (gameMode === 'daily') {
        isNewRecord = recordDaily(Math.floor(player.score), false).isRecord;
        bestLabel = t.lblDailyBest;
        best = progress.daily.best;
    } else if (gameMode === 'timetrial') {
        const time = progress.trials[getTrialKey()];
        bestLabel = t.lblBestTime;
        best = time ? formatTime(time) : '–';
    } else {
        isNewRecord = commitHighScore();
        best = highScore;
    }
    commitEndlessStats();
    if (gameMode === 'survival') {
        bestLabel = t.lblStage;
        best = `${survival.stage} / ${progress.survival.stage}`;
    }
    checkAchievements();
    saveAllLocalData();

    document.getElementById('gameOverTitle').textContent = t.gameOverTitle(playerName);
    document.getElementById('gameOverReason').textContent = reasonText;
    document.getElementById('finalScore').textContent = Math.floor(player.score);
    document.getElementById('finalDist').textContent = `${Math.floor(player.distance)} m`;
    document.getElementById('finalWeight').textContent = `${leonard.weight} kg`;
    document.getElementById('finalHighScoreLabel').textContent = bestLabel;
    document.getElementById('finalHighScore').textContent = best;
    document.getElementById('newRecordBadge').classList.toggle('hidden', !isNewRecord);

    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
}

// --- OBJEKTE SPAWNEN ---
const SPAWN_TABLES = {
    weight: [
        ['burger', 0.20], ['pizza', 0.14], ['hotdog', 0.12], ['donut', 0.12], ['taco', 0.10],
        ['beans', 0.07], ['coin', 0.10], ['cone', 0.08], ['oil', 0.07]
    ],
    distance: [
        ['burger', 0.14], ['pizza', 0.10], ['hotdog', 0.10], ['donut', 0.10], ['taco', 0.09],
        ['salad', 0.08], ['beans', 0.11], ['coin', 0.10], ['cone', 0.10], ['oil', 0.08]
    ],
    // Tages-Challenge "Münzregen"
    coins: [
        ['coin', 0.52], ['burger', 0.08], ['salad', 0.08], ['beans', 0.10], ['cone', 0.13], ['oil', 0.09]
    ]
};
const POWERUPS = ['shield', 'magnet', 'feather'];
const POWERUP_CHANCE = 0.09;
// Rampen und Pfützen, in der Kampagne ab diesen Leveln
const EXTRA_CHANCE = 0.09;
const RAMP_FROM_LEVEL = 3;
const PUDDLE_FROM_LEVEL = 5;

function pickFromTable(table, roll) {
    for (const [type, share] of table) {
        roll -= share;
        if (roll < 0) return type;
    }
    return table[table.length - 1][0];
}

function hasOpenEntity(type) {
    return entities.some((e) => e.type === type && !e.collected);
}

function addEntity(type, lane, z = 0.01) {
    entities.push({ z, lane, type, collected: false });
}

// Tutorial-Schritte 3–5 warten jeweils auf genau ein Objekt
const TUTORIAL_TARGETS = { 2: 'coin', 3: 'burger', 4: 'beans' };

function pickExtra(roll) {
    const type = roll < (activeLevelCfg.rampShare || 0.5) ? 'ramp' : 'puddle';
    if (gameMode !== 'campaign') return type;
    return currentLevel >= (type === 'ramp' ? RAMP_FROM_LEVEL : PUDDLE_FROM_LEVEL) ? type : null;
}

function spawnEntity() {
    // Immer gleich viele Zufallszahlen ziehen: sonst liefe eine feste Strecke auseinander,
    // sobald zwei Fahrten sich unterscheiden
    const lane = rng.spawn() * 1.5 - 0.75;
    const kind = rng.spawn();
    const choice = rng.spawn();

    if (tutorialState.active) {
        const target = TUTORIAL_TARGETS[tutorialState.step];
        if (target === 'coin') {
            const open = entities.filter((e) => e.type === 'coin' && !e.collected).length;
            if (open < 2) addEntity('coin', open === 0 ? -0.18 : 0.18, 0.08);
        } else if (target) {
            if (!hasOpenEntity(target)) addEntity(target, (Math.random() * 0.4) - 0.2, 0.08);
        } else if (tutorialState.step >= 5) {
            addEntity(Math.random() < 0.45 ? 'cone' : 'coin', lane * 0.85);
        }
        return;
    }

    let type = null;
    if (kind < POWERUP_CHANCE) {
        type = POWERUPS[Math.floor(choice * POWERUPS.length)];
        if (type === 'shield' && player.shield) type = 'magnet';
        if (hasOpenEntity(type)) type = null;
    } else if (kind < POWERUP_CHANCE + (activeLevelCfg.extraChance || EXTRA_CHANCE)) {
        type = pickExtra(choice);
    }
    const table = activeLevelCfg.spawnTable || (player.goalType === 'weight' ? 'weight' : 'distance');
    addEntity(type || pickFromTable(SPAWN_TABLES[table], choice), lane);
}

// --- PHYSIK & SPIELLOGIK UPDATE ---
function update(dt) {
    if (gameState === 'FALLING') {
        updateFalling(dt);
        return;
    }
    if (gameState !== 'PLAYING') return;

    if (isFreeMode) {
        freeModeElapsed += dt;
        if (gameMode === 'survival') updateSurvival();
        activeLevelCfg = getLevelConfig(currentLevel);
    }

    updateBoost(dt);
    updateSpeedAndScore(dt);
    if (hasReachedGoal()) {
        updateHUD();
        completeLevel();
        return;
    }
    updateRoadAndSteering(dt);
    updateBalance(dt);
    if (gameMode === 'timetrial') updateTrial(dt);
    if (isOffTheRoof() && !rescueInTutorial() && !rescueWithLife()) {
        const side = leonard.balance < leonard.sweetSpot ? 'left' : 'right';
        triggerFall(TRANSLATIONS[currentLang].fallReason(playerName, side));
        return;
    }
    updateTimers(dt);
    updateLiveStats(dt);
    updateTutorial(dt);
    updateEntities(dt);
    updateEffects(dt);

    if (tutorialState.active) updateTutorialProgress();
    updateHUD();
}

// Einmal pro Sekunde reicht für Erfolge, die während der Fahrt fallen können
function updateLiveStats(dt) {
    statsTimer -= dt;
    if (statsTimer > 0) return;
    statsTimer = 1;
    progress.stats.maxWeight = Math.max(progress.stats.maxWeight, leonard.weight);
    commitEndlessStats();
    checkAchievements();
}

function updateFalling(dt) {
    leonard.fallX += leonard.fallVx * dt;
    leonard.fallY += leonard.fallVy * dt;
    leonard.fallVy += 880 * dt;
    leonard.fallRot += (leonard.fallVx > 0 ? 5 : -5) * dt;
    player.speed *= Math.pow(0.086, dt);
    road.roadOffset += player.speed * dt;
    updateEffects(dt);

    leonard.fallTimer -= dt;
    if (leonard.fallTimer <= 0) showGameOver(leonard.fallReason);
}

function updateBoost(dt) {
    const boosting = leonard.fartBoostTimer > 0;
    sfx.setMusicBoost(boosting);
    if (!boosting) return;

    leonard.fartBoostTimer = Math.max(0, leonard.fartBoostTimer - dt);
    leonard.balanceVel += (leonard.sweetSpot - leonard.balance) * 2.4 * dt;
    leonard.outOfZoneTime = Math.max(0, leonard.outOfZoneTime - dt * 2.5);

    if (leonard.fartBoostTimer === 0) {
        const weightLoss = Math.min(22, Math.max(0, leonard.weight - 160));
        if (weightLoss > 0) {
            leonard.weight -= weightLoss;
            leonard.fatScale = getFatScale(leonard.weight);
            addFloatingText(
                TRANSLATIONS[currentLang].floatLighter(weightLoss),
                getRoadXAtZ(PLAYER_Z, player.x),
                getScreenYAtZ(PLAYER_Z) - 85,
                '#a3e635'
            );
        }
    }
}

function updateSpeedAndScore(dt) {
    const boosting = leonard.fartBoostTimer > 0;
    const difficultyBonus = tutorialState.active
        ? 0
        : isFreeMode
            ? Math.min(420, getEndlessTime() * 7.5 + player.distance * 0.06)
            : Math.min(220, player.distance * 0.12);

    let targetSpeed = gameMode === 'timetrial'
        ? getTrialSpeed(activeLevelCfg, trial.flow, player.distance)
        : activeLevelCfg.baseSpeed + difficultyBonus;
    targetSpeed *= getCarStats().speed;
    if (boosting) {
        targetSpeed = Math.max(targetSpeed + 280, 880 + difficultyBonus * 0.6);
    }
    player.speed += (targetSpeed - player.speed) * Math.min(1, (boosting ? 12.5 : 4.5) * dt);
    sfx.updateEngine(Math.min(1.5, (player.speed - player.minSpeed) / (player.maxSpeed - player.minSpeed)));

    const distDelta = player.speed * dt * 0.08;
    if (!tutorialState.active || tutorialState.step >= 5) player.distance += distDelta;
    player.score += distDelta * 2.5 * (boosting ? 2.5 : 1.0) * getDiffSettings().scoreMult;
}

function hasReachedGoal() {
    if (isFreeMode) return false;
    if (player.goalType === 'weight') return leonard.weight >= player.targetWeight;
    if (player.distance < player.targetDistance) return false;
    player.distance = player.targetDistance;
    return true;
}

function updateRoadAndSteering(dt) {
    road.curveTimer -= dt;
    if (road.curveTimer <= 0) {
        road.targetCurve = (rng.curve() * 2 - 1) * activeLevelCfg.maxCurve;
        const minInterval = isFreeMode ? Math.max(0.75, 2.2 - getEndlessTime() * 0.015) : Math.max(1.4, 3.2 - activeLevelCfg.difficultyLevel * 0.03);
        road.curveTimer = minInterval + rng.curve() * 1.1;
    }
    road.curve += (road.targetCurve - road.curve) * (isFreeMode ? 2.3 : 1.8) * dt;
    road.roadOffset += player.speed * dt;

    updateWind(dt);
    const steerInput = getSteerInput();
    const surface = ZONE_PHYSICS[activeLevelCfg.zone] || {};
    const slipping = player.slipTimer > 0;
    let grip = getCarStats().grip * settings.steerSensitivity * (surface.steer || 1);
    if (player.airTimer > 0) grip *= 0.4;
    else if (slipping) grip *= 0.35;
    player.vx += steerInput * 4.6 * grip * dt;
    // Anteil des Seitwärtsschwungs, der nach einer Sekunde übrig ist: auf Glätte deutlich mehr
    player.vx *= Math.pow(slipping ? 0.35 : surface.drag || 0.035, dt);
    player.x += (player.vx + road.wind * 0.3 - road.curve * 0.32 * (player.speed / 420)) * dt;
    if (Math.abs(player.x) > 0.92) {
        // An der Leitplanke endet die Seitwärtsbewegung
        player.x = Math.sign(player.x) * 0.92;
        if (player.vx * player.x > 0) player.vx = 0;
    }
    player.steerAngle += (steerInput * 0.32 - player.steerAngle) * Math.min(1, 10 * dt);
}

// Nachtwüste: Böen drücken Auto und Bob zur Seite, kündigen sich aber durch den Sand an
function updateWind(dt) {
    if (!(ZONE_PHYSICS[activeLevelCfg.zone] || {}).wind) {
        road.wind = road.windTarget = 0;
        return;
    }
    road.windTimer -= dt;
    if (road.windTimer <= 0) {
        const calm = road.windTarget !== 0;
        road.windTarget = calm ? 0 : (rng.wind() < 0.5 ? -1 : 1) * (0.55 + rng.wind() * 0.45);
        road.windTimer = calm ? 2 + rng.wind() * 2 : 1.4 + rng.wind() * 1.2;
    }
    road.wind += (road.windTarget - road.wind) * Math.min(1, 1.8 * dt);
}

function isInSweetSpot() {
    return Math.abs(leonard.balance - leonard.sweetSpot) <= leonard.sweetWidth * SWEET_TOLERANCE;
}

function moveSweetSpot(dt) {
    leonard.sweetTimer -= dt;
    if (leonard.sweetTimer <= 0 && !(tutorialState.active && tutorialState.step === 1)) {
        const maxShift = tutorialState.active
            ? 0.24
            : isFreeMode
                ? Math.min(0.62, 0.34 + (getEndlessTime() / 25) * 0.03)
                : Math.min(0.55, 0.32 + activeLevelCfg.difficultyLevel * 0.006);
        // Begrenzter Sprung statt beliebiger neuer Position: die Zone bleibt erreichbar
        const hop = (rng.sweet() * 2 - 1) * getMaxSweetHop() + road.curve * 0.1;
        leonard.sweetTarget = Math.max(-maxShift, Math.min(maxShift, leonard.sweetTarget + hop));
        const minInterval = isFreeMode ? Math.max(0.9, 1.8 - getEndlessTime() * 0.01) : Math.max(1.2, 2.3 - activeLevelCfg.difficultyLevel * 0.02);
        leonard.sweetTimer = minInterval + rng.sweet() * 0.7;
    }
    leonard.sweetSpot += (leonard.sweetTarget - leonard.sweetSpot) * (isFreeMode ? 2.7 : 2.2) * dt;
}

function updateBalance(dt) {
    const diff = getDiffSettings();
    const massFactor = getMassFactor(leonard.weight);
    leonard.sweetWidth = getSweetWidth(leonard.weight);
    moveSweetSpot(dt);

    const balInput = (keys.balRight ? 1 : 0) - (keys.balLeft ? 1 : 0);
    const hazard = tutorialState.active ? 0.25 : diff.balanceHazardMult;
    // In der Luft wirkt keine Fliehkraft
    const roadPush = player.airTimer > 0
        ? 0
        : (road.curve * 0.45 - player.vx * 0.28 + road.wind * 0.3) * massFactor * hazard / getCarStats().stability;
    const playerControl = balInput * settings.balanceSensitivity * (2.15 / Math.sqrt(massFactor));
    leonard.balanceVel += (playerControl + roadPush) * dt;
    leonard.balanceVel *= Math.pow(0.06, dt);
    leonard.balance += leonard.balanceVel * dt;

    if (isInSweetSpot()) {
        leonard.outOfZoneTime = Math.max(0, leonard.outOfZoneTime - dt * 1.8);
        player.score += 12 * dt * diff.scoreMult;
    } else {
        const offset = leonard.balance - leonard.sweetSpot;
        const excess = Math.abs(offset) - leonard.sweetWidth * SWEET_TOLERANCE;
        leonard.outOfZoneTime += dt * (0.85 + excess * 1.4) * diff.balanceHazardMult;
        leonard.balance += Math.sign(offset) * excess * 0.55 * dt;
    }
}

function isOffTheRoof() {
    return Math.abs(leonard.balance) >= 1.0 || leonard.outOfZoneTime >= getDiffSettings().maxOutOfZone;
}

// Im Tutorial fällt Bob nicht, sondern wird zurück in die Zone gesetzt
function rescueInTutorial() {
    if (!tutorialState.active) return false;
    leonard.balance = leonard.sweetSpot;
    leonard.balanceVel = 0;
    leonard.outOfZoneTime = 0;
    if (tutorialState.safeCooldown <= 0) {
        tutorialState.safeCooldown = 2.0;
        addFloatingText(
            TRANSLATIONS[currentLang].liveTutSafePop(playerName),
            getRoadXAtZ(PLAYER_Z, player.x),
            getScreenYAtZ(PLAYER_Z) - 95,
            '#fde047'
        );
    }
    return true;
}

function updateTimers(dt) {
    const speedFactor = player.speed / 420;
    leonard.wobblePhase += (6 + speedFactor * 5) * dt;
    player.bounceY = Math.sin(leonard.wobblePhase * 2) * (1.2 + speedFactor * 1.2);
    leonard.happyTimer = Math.max(0, leonard.happyTimer - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.magnetTimer = Math.max(0, player.magnetTimer - dt);
    player.featherTimer = Math.max(0, player.featherTimer - dt);
    player.slipTimer = Math.max(0, player.slipTimer - dt);
    if (player.airTimer > 0) {
        player.airTimer = Math.max(0, player.airTimer - dt);
        if (player.airTimer === 0) landAfterJump();
    }
    tutorialState.safeCooldown = Math.max(0, tutorialState.safeCooldown - dt);

    if (combo.timer > 0) {
        combo.timer = Math.max(0, combo.timer - dt);
        if (combo.timer === 0) combo.count = 0;
    }
}

function updateTutorial(dt) {
    if (!tutorialState.active) return;

    if (tutorialState.step === 0) {
        if (keys.left || player.vx < -0.15) tutorialState.steeredLeft = true;
        if (keys.right || player.vx > 0.15) tutorialState.steeredRight = true;
        if (tutorialState.steeredLeft && tutorialState.steeredRight) {
            leonard.sweetSpot = 0.4;
            leonard.sweetTarget = 0.4;
            leonard.balance = -0.05;
            leonard.balanceVel = 0;
            tutorialState.step2Elapsed = 0;
            advanceTutorialStep(1);
        }
        return;
    }

    if (tutorialState.step === 1) {
        tutorialState.step2Elapsed += dt;
        leonard.outOfZoneTime = 0;
        // Etwas strenger als die normale Zone, sonst wäre die Übung ohne Tastendruck erledigt
        const inZone = Math.abs(leonard.balance - leonard.sweetSpot) <= leonard.sweetWidth * 0.45;
        if (inZone && !tutorialState.balanceSavedRight) {
            tutorialState.balanceSavedRight = true;
            leonard.sweetSpot = leonard.sweetTarget = -0.4;
            leonard.outOfZoneTime = 0;
            sfx.playCoin();
            updateLiveTutorialUI();
        } else if (inZone && !tutorialState.balanceSavedLeft) {
            tutorialState.balanceSavedLeft = true;
            leonard.sweetSpot = leonard.sweetTarget = 0;
            leonard.outOfZoneTime = 0;
            sfx.playCoin();
            updateLiveTutorialUI();
        } else if (inZone) {
            tutorialState.balanceHoldTime += dt;
        }

        // Niemand soll hier festhängen: nach 15 s geht es auf jeden Fall weiter
        if (tutorialState.balanceHoldTime >= 0.6 || tutorialState.step2Elapsed >= 15) {
            leonard.sweetTarget = 0;
            advanceTutorialStep(2);
        }
    }
}

// --- EINSAMMELN & KOLLISION ---
function getComboMultiplier() {
    return Math.min(combo.max, 1 + Math.floor(combo.count / 3));
}

// Zählt einen Treffer und gibt die Punkte inklusive Kombo zurück
function registerPickup(points) {
    combo.count += 1;
    combo.timer = combo.window;
    progress.stats.bestChain = Math.max(progress.stats.bestChain, combo.count);
    const total = points * getComboMultiplier();
    player.score += total;
    return total;
}

function isAttractedByMagnet(type) {
    if (type === 'coin' || type === 'beans' || type === 'shield' || type === 'feather') return true;
    // Dickmacher helfen nur in Gewichts-Levels, Salat nur in den anderen
    return player.goalType === 'weight' ? Boolean(FOOD_STATS[type]) : type === 'salad';
}

// Darüber fliegt man nach einer Rampe hinweg
const GROUND_OBJECTS = ['cone', 'oil', 'puddle', 'ramp'];

function updateEntities(dt) {
    spawnTimer -= dt * (player.speed / 420);
    const tutorialTarget = tutorialState.active ? TUTORIAL_TARGETS[tutorialState.step] : null;
    if (spawnTimer <= 0 || (tutorialTarget && !hasOpenEntity(tutorialTarget))) {
        spawnEntity();
        spawnTimer = tutorialState.active ? 0.65 : activeLevelCfg.spawnInterval;
    }

    const dz = player.speed * WORLD_Z_PER_UNIT * dt;
    for (const s of scenery) {
        s.z += dz;
        if (s.z > 1.05) s.z -= 1.04;
    }

    let kept = 0;
    for (const ent of entities) {
        ent.z += dz;
        if (player.magnetTimer > 0 && ent.z > 0.3 && isAttractedByMagnet(ent.type)) {
            ent.lane += (player.x - ent.lane) * Math.min(1, 6 * dt);
        }
        const reachable = player.airTimer <= 0 || !GROUND_OBJECTS.includes(ent.type);
        if (reachable && ent.z >= 0.83 && ent.z <= 0.93 && Math.abs(ent.lane - player.x) < 0.26) {
            ent.collected = true;
            collectEntity(ent.type);
        }
        if (!ent.collected && ent.z <= 1.05) entities[kept++] = ent;
    }
    entities.length = kept;
}

function collectEntity(type) {
    const t = TRANSLATIONS[currentLang];
    const x = getRoadXAtZ(PLAYER_Z, player.x);
    const y = getScreenYAtZ(PLAYER_Z) - 40;
    const food = FOOD_STATS[type];

    if (food) {
        sfx.playSnack();
        const before = leonard.weight;
        leonard.weight = food.kg < 0 ? Math.max(Math.min(140, before), before + food.kg) : before + food.kg;
        const delta = leonard.weight - before;
        if (food.kg < 0) {
            leonard.balanceVel *= 0.6;
            leonard.outOfZoneTime = Math.max(0, leonard.outOfZoneTime - 0.5);
        }
        leonard.fatScale = getFatScale(leonard.weight);
        leonard.happyTimer = 1.0;
        const pts = registerPickup(food.pts);
        spawnParticles(x, y - 30, food.particle, 12);
        addFloatingText(`+${pts} (${delta === 0 ? '🥗' : `${delta > 0 ? '+' : ''}${delta}kg`})`, x, y - 50, food.color);
        if (tutorialState.active && tutorialState.step === 3) advanceTutorialStep(4);
    } else if (type === 'coin') {
        sfx.playCoin();
        const base = Math.round((leonard.fartBoostTimer > 0 ? 250 : 100) * (getCarStats().coins || 1));
        progress.stats.coins += 1;
        const pts = registerPickup(base);
        addWalletPoints(base);
        spawnParticles(x, y, '#fde047', 10);
        addFloatingText(`+${pts}`, x, y - 30, '#fde047');
        if (tutorialState.active && tutorialState.step === 2) {
            tutorialState.coinsCollected += 1;
            if (tutorialState.coinsCollected >= 2) advanceTutorialStep(3);
        }
    } else if (type === 'beans') {
        sfx.playFartBoost();
        leonard.fartBoostTimer = leonard.fartDuration;
        leonard.happyTimer = 3.0;
        leonard.balanceVel *= 0.35;
        registerPickup(300);
        spawnParticles(x, y - 35, '#84cc16', 18);
        spawnParticles(x, y - 35, '#78350f', 12);
        addFloatingText(t.floatFart, x, y - 60, '#bef264');
        if (tutorialState.active && tutorialState.step === 4) advanceTutorialStep(5);
    } else if (type === 'shield') {
        sfx.playUnlock();
        player.shield = true;
        registerPickup(100);
        spawnParticles(x, y - 30, '#38bdf8', 14);
        addFloatingText(t.floatShield, x, y - 50, '#7dd3fc');
    } else if (type === 'magnet') {
        sfx.playUnlock();
        player.magnetTimer = player.magnetDuration;
        registerPickup(100);
        spawnParticles(x, y - 30, '#f87171', 14);
        addFloatingText(t.floatMagnet, x, y - 50, '#fca5a5');
    } else if (type === 'feather') {
        sfx.playUnlock();
        player.featherTimer = player.featherDuration;
        registerPickup(100);
        spawnParticles(x, y - 30, '#f8fafc', 14);
        addFloatingText(t.floatFeather, x, y - 50, '#e9d5ff');
    } else if (type === 'ramp') {
        sfx.playJump();
        player.airTimer = player.airDuration;
        player.slipTimer = 0;
        progress.stats.jumps += 1;
        const pts = registerPickup(200);
        addFloatingText(`${t.floatRamp} +${pts}`, x, y - 60, '#fdba74');
    } else if (type === 'puddle') {
        sfx.playBump();
        vibrate(25);
        player.slipTimer = 1.1;
        leonard.balanceVel += (player.vx < 0 ? -1 : 1) * 0.3 / getCarStats().stability;
        const icy = activeLevelCfg.zone === 'winter';
        spawnParticles(x, y, icy ? '#e0f2fe' : '#38bdf8', 14);
        addFloatingText(icy ? t.floatIce : t.floatPuddle, x, y - 35, '#7dd3fc');
    } else {
        hitObstacle(type, x, y);
    }
}

function landAfterJump() {
    const x = getRoadXAtZ(PLAYER_Z, player.x);
    leonard.balanceVel += (leonard.balance < leonard.sweetSpot ? -1 : 1) * 0.22 / getCarStats().stability;
    spawnParticles(x, getScreenYAtZ(PLAYER_Z) + 8, 'rgba(229, 231, 235, 0.8)', 12);
    vibrate(20);
}

function getJumpHeight() {
    if (player.airTimer <= 0) return 0;
    const t = player.airTimer / player.airDuration;
    return 4 * t * (1 - t) * Math.min(95, view.h * 0.12);
}

function hitObstacle(type, x, y) {
    if (player.invulnerable > 0) return;
    player.invulnerable = 0.8;

    if (player.shield) {
        player.shield = false;
        sfx.playShield();
        vibrate(20);
        spawnParticles(x, y, '#7dd3fc', 16);
        addFloatingText(TRANSLATIONS[currentLang].floatBlocked, x, y - 35, '#7dd3fc');
        return;
    }

    sfx.playBump();
    vibrate(45);
    combo.count = 0;
    combo.timer = 0;
    runHits += 1;
    trial.flow = 0;
    const isCone = type === 'cone';
    const knockDir = Math.random() > 0.5 ? 1 : -1;
    leonard.balanceVel += knockDir * (isCone ? 1.25 : 1.5) * (tutorialState.active ? 0.35 : 1.0) / getCarStats().stability;
    player.speed *= tutorialState.active ? 0.88 : 0.72;
    spawnParticles(x, y, isCone ? '#f97316' : '#6366f1', 12);
    addFloatingText(TRANSLATIONS[currentLang][isCone ? 'floatCone' : 'floatOil'], x, y - 35, '#f87171');
}

// --- PARTIKEL & SCHWEBENDE TEXTE ---
function updateEffects(dt) {
    if (gameState === 'PLAYING') {
        const carX = getRoadXAtZ(PLAYER_Z, player.x);
        const carY = getScreenYAtZ(PLAYER_Z);
        const boosting = leonard.fartBoostTimer > 0;
        // Partikel pro Sekunde statt pro Frame: sonst doppelt so viele auf 120-Hz-Displays
        boostParticleBudget += dt * (boosting ? 130 : 27);
        while (boostParticleBudget >= 1) {
            boostParticleBudget -= 1;
            addParticle(boosting ? {
                x: carX + leonard.balance * 48 + (Math.random() - 0.5) * 34,
                y: carY - 35 + (Math.random() - 0.5) * 16,
                vx: (Math.random() - 0.5) * 120,
                vy: 180 + Math.random() * 180,
                size: 10 + Math.random() * 14,
                color: Math.random() > 0.3 ? 'rgba(163, 230, 53, 0.85)' : 'rgba(132, 204, 22, 0.72)',
                life: 0.5 + Math.random() * 0.25
            } : {
                x: carX + (Math.random() - 0.5) * 35,
                y: carY + 12,
                vx: (Math.random() - 0.5) * 20,
                vy: 30 + Math.random() * 30,
                size: 5 + Math.random() * 5,
                color: 'rgba(229, 231, 235, 0.5)',
                life: 0.35
            });
        }
    }

    let kept = 0;
    for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life > 0) particles[kept++] = p;
    }
    particles.length = kept;

    kept = 0;
    for (const ft of floatingTexts) {
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life > 0) floatingTexts[kept++] = ft;
    }
    floatingTexts.length = kept;
}

// --- HUD AKTUALISIEREN ---
function getHudLabel(t) {
    if (gameMode === 'free') return isCalm() ? `${t.modeFree}${calmComma()}${Math.floor(freeModeElapsed)} s` : `♾️ FREE MODE • ${Math.floor(freeModeElapsed)}s`;
    if (gameMode === 'survival') return `${'❤️'.repeat(survival.lives)}${'🖤'.repeat(SURVIVAL_LIVES - survival.lives)} ${survival.stage}`;
    if (gameMode === 'timetrial') return `⏱️ ${formatTime(trial.time, 1)}`;
    if (gameMode === 'daily') return `${t.modeDaily} ${DAILY_MODS[activeLevelCfg.mod].icon}`;
    return t.levelHud(currentLevel);
}

function updateHUD() {
    const t = TRANSLATIONS[currentLang];
    setText(scoreDisplay, Math.floor(player.score));
    setText(weightDisplay, leonard.weight);

    setText(hudLevelLabel, getHudLabel(t));
    let share = 1;
    if (isFreeMode) {
        setText(hudZoneIcon, activeLevelCfg.zoneIcon);
        if (gameMode === 'survival') share = (freeModeElapsed % SURVIVAL_STAGE_SECONDS) / SURVIVAL_STAGE_SECONDS;
        setText(distDisplay, Math.floor(player.distance));
    } else if (player.goalType === 'weight') {
        setText(distDisplay, leonard.weight);
        share = (leonard.weight - player.startWeight) / Math.max(1, player.targetWeight - player.startWeight);
    } else {
        setText(distDisplay, Math.floor(player.distance));
        share = player.distance / player.targetDistance;
    }
    setTransform(levelProgressBar, `scaleX(${Math.max(0, Math.min(1, share)).toFixed(3)})`);

    setText(fatLevelBadge, leonard.weight < 210 ? t.weightTier1 : leonard.weight < 250 ? t.weightTier2(playerName) : t.weightTier3);

    const boosting = gameState === 'PLAYING' && leonard.fartBoostTimer > 0;
    setHidden(fartBoostBanner, !boosting);
    if (boosting) {
        setText(fartBoostTimerText, `${leonard.fartBoostTimer.toFixed(1)}s`);
        setTransform(fartBoostBar, `scaleX(${(leonard.fartBoostTimer / leonard.fartDuration).toFixed(3)})`);
    }

    // Beide Elemente sind so breit wie die Leiste: 1 % translateX = 1 % der Leiste
    const toPercent = (balance) => 50 + Math.max(-1, Math.min(1, balance)) * 44;
    setTransform(balancePointer, `translateX(${toPercent(leonard.balance).toFixed(2)}%)`);
    const zoneHalf = leonard.sweetWidth * SWEET_TOLERANCE * 44;
    const zoneCenter = 50 + leonard.sweetSpot * 44;
    setTransform(balanceSweetZone, `translateX(${(zoneCenter - zoneHalf).toFixed(2)}%) scaleX(${(zoneHalf * 2 / 100).toFixed(4)})`);
    if (isCalm()) {
        setTransform(levelMarkLeft, `translateX(${(zoneCenter - zoneHalf).toFixed(2)}%)`);
        setTransform(levelMarkRight, `translateX(${(zoneCenter + zoneHalf).toFixed(2)}%)`);
    }

    const inDanger = !isInSweetSpot() || Math.abs(leonard.balance) > 0.72;
    setText(balanceWarning, inDanger ? t.balanceWarn : t.balanceOk);
    if (balanceWarning._inDanger !== inDanger) {
        balanceWarning._inDanger = inDanger;
        hud.classList.toggle('in-danger', inDanger);
        balanceWarning.classList.toggle('text-red-400', inDanger);
        balanceWarning.classList.toggle('danger-pulse', inDanger);
        balanceWarning.classList.toggle('text-yellow-300', !inDanger);
    }

    const mult = getComboMultiplier();
    setHidden(comboBadge, mult < 2);
    setText(comboBadge, `🔥 x${mult}`);
    setHidden(shieldBadge, !player.shield);
    setHidden(magnetBadge, player.magnetTimer <= 0);
    setText(magnetBadge, `🧲 ${Math.ceil(player.magnetTimer)}s`);
    setHidden(featherBadge, player.featherTimer <= 0);
    setText(featherBadge, `🪶 ${Math.ceil(player.featherTimer)}s`);
    setHidden(flowBadge, gameMode !== 'timetrial');
    setText(flowBadge, `⚡ ${Math.round(trial.flow * 100)}%`);
    const gust = Math.abs(road.wind) > 0.3;
    setHidden(windBadge, !gust);
    if (gust) setText(windBadge, road.wind > 0 ? '💨 ▶' : '◀ 💨');
}
