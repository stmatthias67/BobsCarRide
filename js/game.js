// --- SPIELABLAUF, PHYSIK & HUD ---
const PLAYER_Z = 0.88;
const MAX_PARTICLES = 160;
const FALL_DURATION = 0.95;
const RESUME_COUNT_FROM = 3;
const RESUME_STEP_SECONDS = 0.7;

let activeLevelCfg = null;
let isStartingGame = false;
let boostParticleBudget = 0;

// Schreibt nur ins DOM, wenn sich der Wert wirklich geändert hat (spart Layout pro Frame)
function setText(el, value) {
    const text = String(value);
    if (el && el._lastText !== text) {
        el._lastText = text;
        el.textContent = text;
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
        if (navigator.vibrate) navigator.vibrate(pattern);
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
    floatingTexts.push({ text, x, y, vy: -65, life: 1.0, color });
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

// --- SPIEL STARTEN ---
function beginGameSession(keepCampaignScore = false, freeMode = false) {
    isFreeMode = Boolean(freeMode);
    freeModeElapsed = 0;
    activeLevelCfg = getLevelConfig(currentLevel);
    const cfg = activeLevelCfg;

    applyPlayerNameToUI();
    resizeCanvas();
    initScenery();
    entities = [];
    particles = [];
    floatingTexts = [];
    spawnTimer = 0.35;
    boostParticleBudget = 0;
    releaseAllKeys();
    resetTutorialState(!isFreeMode && cfg.isTutorial);

    player.x = 0;
    player.vx = 0;
    player.baseSpeed = cfg.baseSpeed;
    player.maxSpeed = cfg.maxSpeed;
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

    road.curve = 0;
    road.targetCurve = 0;
    road.curveTimer = 1.8;
    road.roadOffset = 0;

    const isWeightGoal = cfg.goalType === 'weight';
    setText(goalTypeIcon, isFreeMode ? '♾️' : isWeightGoal ? '🍔' : '🏁');
    setText(targetDistDisplay, isFreeMode ? '∞' : isWeightGoal ? cfg.targetWeight : cfg.targetDist);
    setText(targetUnitDisplay, isWeightGoal ? 'kg' : 'm');
    setText(hudLevelLabel, isFreeMode ? '♾️ FREE MODE • 0s' : TRANSLATIONS[currentLang].levelHud(currentLevel));
    setText(hudZoneIcon, cfg.zoneIcon);

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    levelCompleteScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    resumeCountdownEl.classList.add('hidden');
    hud.classList.remove('hidden');
    touchControls.classList.remove('hidden');

    resumeCountdown = 0;
    gameState = 'PLAYING';
    updateLiveTutorialUI();
    updateHUD();
    sfx.startEngine();
    sfx.startMusic(false, currentLevel, isFreeMode);
    startLoop();

    // App wurde während des Ladens in den Hintergrund geschickt
    if (document.visibilityState === 'hidden') pauseGame();
}

function startGame(keepCampaignScore = false, freeMode = false) {
    if (isStartingGame) return;
    isStartingGame = true;
    const t = TRANSLATIONS[currentLang];

    showLoadingScreen(freeMode ? t.loadingFree : t.loadingLevel(currentLevel), t.loadingSub);
    setTimeout(() => setLoadingProgress(62), 90);
    setTimeout(() => {
        try {
            beginGameSession(keepCampaignScore, freeMode);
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

function completeLevel() {
    if (gameState !== 'PLAYING') return;
    endRun('LEVEL_COMPLETE');
    sfx.playLevelWin();

    const levelBonus = currentLevel * 250;
    player.score += levelBonus;
    addWalletPoints(levelBonus);
    commitHighScore();
    unlockedLevel = Math.max(unlockedLevel, Math.min(TOTAL_LEVELS, currentLevel + 1));
    saveAllLocalData();

    const t = TRANSLATIONS[currentLang];
    const isFinalLevel = currentLevel >= TOTAL_LEVELS;
    const nextLevel = isFinalLevel ? 1 : currentLevel + 1;
    const nextCfg = getLevelConfig(nextLevel);

    document.getElementById('levelCompleteEmoji').textContent = isFinalLevel ? '👑🏆🏎️' : '🏁🏆';
    document.getElementById('levelCompleteTitle').textContent = isFinalLevel ? t.allLevelsTitle : t.levelCompleteTitle(currentLevel);
    document.getElementById('levelCompleteSub').textContent = isFinalLevel ? t.allLevelsSub(playerName) : t.levelCompleteSub(playerName);
    document.getElementById('lcScore').textContent = Math.floor(player.score);
    document.getElementById('lcWeight').textContent = `${leonard.weight} kg`;
    document.getElementById('lcNextTarget').textContent = `Level ${nextLevel} ${nextCfg.zoneIcon} • ${formatGoal(nextCfg)}`;
    document.getElementById('nextLevelStartBtn').textContent = isFinalLevel ? t.playAgainAllBtn : t.nextLevelBtn;

    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    levelCompleteScreen.classList.remove('hidden');
}

function returnToMainMenu() {
    if (gameState === 'PAUSED') commitHighScore();
    if (gameState === 'LEVEL_COMPLETE' && currentLevel < unlockedLevel) currentLevel += 1;
    endRun('START');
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
    const isNewRecord = commitHighScore();
    saveAllLocalData();

    document.getElementById('gameOverTitle').textContent = t.gameOverTitle(playerName);
    document.getElementById('gameOverReason').textContent = reasonText;
    document.getElementById('finalScore').textContent = Math.floor(player.score);
    document.getElementById('finalDist').textContent = `${Math.floor(player.distance)} m`;
    document.getElementById('finalWeight').textContent = `${leonard.weight} kg`;
    document.getElementById('finalHighScore').textContent = highScore;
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
    ]
};
const POWERUP_CHANCE = 0.07;

function pickFromTable(table) {
    let roll = Math.random();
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

function spawnEntity() {
    const lane = (Math.random() * 1.5) - 0.75;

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

    if (Math.random() < POWERUP_CHANCE) {
        const type = player.shield || Math.random() < 0.5 ? 'magnet' : 'shield';
        if (!hasOpenEntity(type)) {
            addEntity(type, lane);
            return;
        }
    }
    addEntity(pickFromTable(SPAWN_TABLES[player.goalType === 'weight' ? 'weight' : 'distance']), lane);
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
    if (isOffTheRoof() && !rescueInTutorial()) {
        const side = leonard.balance < leonard.sweetSpot ? 'left' : 'right';
        triggerFall(TRANSLATIONS[currentLang].fallReason(playerName, side));
        return;
    }
    updateTimers(dt);
    updateTutorial(dt);
    updateEntities(dt);
    updateEffects(dt);

    if (tutorialState.active) updateTutorialProgress();
    updateHUD();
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
            ? Math.min(420, freeModeElapsed * 7.5 + player.distance * 0.06)
            : Math.min(220, player.distance * 0.12);

    let targetSpeed = activeLevelCfg.baseSpeed + difficultyBonus;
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
        road.targetCurve = (Math.random() * 2 - 1) * activeLevelCfg.maxCurve;
        const minInterval = isFreeMode ? Math.max(0.75, 2.2 - freeModeElapsed * 0.015) : Math.max(1.4, 3.2 - currentLevel * 0.03);
        road.curveTimer = minInterval + Math.random() * 1.1;
    }
    road.curve += (road.targetCurve - road.curve) * (isFreeMode ? 2.3 : 1.8) * dt;
    road.roadOffset += player.speed * dt;

    const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    player.vx += steerInput * 4.6 * dt;
    player.vx *= Math.pow(0.035, dt);
    player.x += (player.vx - road.curve * 0.32 * (player.speed / 420)) * dt;
    if (Math.abs(player.x) > 0.92) {
        // An der Leitplanke endet die Seitwärtsbewegung
        player.x = Math.sign(player.x) * 0.92;
        if (player.vx * player.x > 0) player.vx = 0;
    }
    player.steerAngle += (steerInput * 0.32 - player.steerAngle) * Math.min(1, 10 * dt);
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
                ? Math.min(0.62, 0.34 + (freeModeElapsed / 25) * 0.03)
                : Math.min(0.55, 0.32 + currentLevel * 0.006);
        // Begrenzter Sprung statt beliebiger neuer Position: die Zone bleibt erreichbar
        const hop = (Math.random() * 2 - 1) * getMaxSweetHop() + road.curve * 0.1;
        leonard.sweetTarget = Math.max(-maxShift, Math.min(maxShift, leonard.sweetTarget + hop));
        const minInterval = isFreeMode ? Math.max(0.9, 1.8 - freeModeElapsed * 0.01) : Math.max(1.2, 2.3 - currentLevel * 0.02);
        leonard.sweetTimer = minInterval + Math.random() * 0.7;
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
    const roadPush = (road.curve * 0.45 - player.vx * 0.28) * massFactor * hazard;
    const playerControl = balInput * (2.15 / Math.sqrt(massFactor));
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
    const total = points * getComboMultiplier();
    player.score += total;
    return total;
}

function isAttractedByMagnet(type) {
    if (type === 'coin' || type === 'beans' || type === 'shield') return true;
    // Dickmacher helfen nur in Gewichts-Levels, Salat nur in den anderen
    return player.goalType === 'weight' ? Boolean(FOOD_STATS[type]) : type === 'salad';
}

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
        if (ent.z >= 0.83 && ent.z <= 0.93 && Math.abs(ent.lane - player.x) < 0.26) {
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
        const base = leonard.fartBoostTimer > 0 ? 250 : 100;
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
    } else {
        hitObstacle(type, x, y);
    }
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
    const isCone = type === 'cone';
    const knockDir = Math.random() > 0.5 ? 1 : -1;
    leonard.balanceVel += knockDir * (isCone ? 1.25 : 1.5) * (tutorialState.active ? 0.35 : 1.0);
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
function updateHUD() {
    const t = TRANSLATIONS[currentLang];
    setText(scoreDisplay, Math.floor(player.score));
    setText(weightDisplay, leonard.weight);

    let progress = 1;
    if (isFreeMode) {
        setText(hudLevelLabel, `♾️ FREE MODE • ${Math.floor(freeModeElapsed)}s`);
        setText(hudZoneIcon, activeLevelCfg.zoneIcon);
        setText(distDisplay, Math.floor(player.distance));
    } else if (player.goalType === 'weight') {
        setText(distDisplay, leonard.weight);
        progress = (leonard.weight - player.startWeight) / Math.max(1, player.targetWeight - player.startWeight);
    } else {
        setText(distDisplay, Math.floor(player.distance));
        progress = player.distance / player.targetDistance;
    }
    setTransform(levelProgressBar, `scaleX(${Math.max(0, Math.min(1, progress)).toFixed(3)})`);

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

    const inDanger = !isInSweetSpot() || Math.abs(leonard.balance) > 0.72;
    setText(balanceWarning, inDanger ? t.balanceWarn : t.balanceOk);
    if (balanceWarning._inDanger !== inDanger) {
        balanceWarning._inDanger = inDanger;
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
}
