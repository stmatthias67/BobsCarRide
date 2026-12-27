// Vier Balken; 50 % entspricht dem Startauto
function renderCarStats(stats, t) {
    const bars = Object.keys(t.carStats).map((key) => {
        const share = Math.max(8, Math.min(100, 50 + (stats[key] - 1) * (key === 'boost' ? 90 : key === 'speed' ? 280 : 160)));
        return `<div class="flex items-center gap-1.5">
            <span class="text-[0.625rem] text-gray-300 w-14 truncate">${t.carStats[key]}</span>
            <span class="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden"><span class="block h-full rounded-full ${stats[key] >= 1 ? 'bg-emerald-400' : 'bg-orange-400'}" style="width:${share.toFixed(0)}%"></span></span>
        </div>`;
    }).join('');
    const coins = stats.coins ? `<div class="col-span-2 text-[0.6875rem] text-yellow-300">${t.carCoins}</div>` : '';
    return `<div class="order-last w-full grid grid-cols-2 gap-x-3 gap-y-1">${bars}${coins}</div>`;
}

function renderShopModal() {
    const container = document.getElementById('shopItemsContainer');
    if (!container) return;
    updateWalletDisplays();
    updateModeButtons();

    const tabCarsBtn = document.getElementById('shopTabCars');
    const tabSkinsBtn = document.getElementById('shopTabSkins');
    if (tabCarsBtn && tabSkinsBtn) {
        tabCarsBtn.className = `py-2 px-3 rounded-xl font-arcade text-xs sm:text-sm font-bold cursor-pointer transition ${
            activeShopTab === 'cars' ? 'bg-red-600 text-white shadow' : 'bg-gray-800 hover:bg-gray-700 text-gray-200'
        }`;
        tabSkinsBtn.className = `py-2 px-3 rounded-xl font-arcade text-xs sm:text-sm font-bold cursor-pointer transition ${
            activeShopTab === 'skins' ? 'bg-pink-600 text-white shadow' : 'bg-gray-800 hover:bg-gray-700 text-gray-200'
        }`;
    }

    container.innerHTML = '';
    const items = activeShopTab === 'cars'
        ? SHOP_CARS.filter(c => !c.secret || ownedCars.includes(c.id))
        : SHOP_SKINS;
    const ownedList = activeShopTab === 'cars' ? ownedCars : ownedSkins;
    const equippedId = activeShopTab === 'cars' ? selectedCarId : selectedSkinId;

    items.forEach((item) => {
        const isOwned = ownedList.includes(item.id);
        const isEquipped = equippedId === item.id;
        const canAfford = walletPoints >= item.price;

        const card = document.createElement('div');
        card.className = `p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
            isEquipped ? 'bg-emerald-950/50 border-emerald-400' : 'bg-gray-950/80 border-white/15'
        }`;

        const swatchColor = activeShopTab === 'cars' ? item.bodyMid : item.shirtMid;
        const displayName = activeShopTab === 'skins'
            ? item.name.replace(/koloss/i, playerName)
            : item.name;
        const tShop = TRANSLATIONS[currentLang] || TRANSLATIONS.de;
        const ptsLabel = tShop.ptsUnit || 'Pkt';
        const statusText = isOwned
            ? (tShop.shopUnlocked || 'Freigeschaltet')
            : `${tShop.shopPrice || 'Preis'}: ${item.price} ${ptsLabel}`;

        card.innerHTML = uiHTML(`
            <div class="flex flex-1 items-center gap-3 min-w-0">
                ${isCalm() ? `<canvas class="shop-thumb" width="192" height="144" data-${activeShopTab === 'cars' ? 'car' : 'skin'}="${item.id}"></canvas>` : `<div class="w-11 h-11 rounded-xl shrink-0 border-2 border-white/25 flex items-center justify-center text-xl shadow" style="background: ${swatchColor}">
                    ${activeShopTab === 'cars' ? '🏎️' : '🍔'}
                </div>`}
                <div class="min-w-0">
                    <div class="font-bold text-sm text-white leading-tight">${escapeHTML(displayName)}</div>
                    <div class="text-[0.6875rem] text-gray-400">${escapeHTML(statusText)}</div>
                </div>
            </div>
            ${activeShopTab === 'cars' ? renderCarStats(item.stats, tShop) : ''}
        `);

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        if (isEquipped) {
            actionBtn.textContent = tShop.shopEquipped || 'AKTIV ✓';
            actionBtn.disabled = true;
            actionBtn.className = 'px-3 py-1.5 rounded-xl font-arcade text-xs font-bold bg-emerald-500 text-gray-950 shrink-0';
        } else if (isOwned) {
            actionBtn.textContent = tShop.shopEquip || 'AUSRÜSTEN';
            actionBtn.className = 'px-3 py-1.5 rounded-xl font-arcade text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shrink-0';
            actionBtn.addEventListener('click', () => {
                if (activeShopTab === 'cars') selectedCarId = item.id;
                else selectedSkinId = item.id;
                sfx.playClick(740);
                saveAllLocalData();
                renderShopModal();
                redrawPreviewCanvas();
            });
        } else {
            // Im ruhigen Design steht der Preis schon in der Zeile daneben
            actionBtn.textContent = isCalm() ? tShop.shopBuy : `${tShop.shopBuy || 'KAUFEN'} (${item.price})`;
            actionBtn.disabled = !canAfford;
            actionBtn.className = `px-3 py-1.5 rounded-xl font-arcade text-xs font-bold shrink-0 ${
                canAfford
                    ? 'bg-amber-400 hover:bg-amber-300 text-gray-950 cursor-pointer'
                    : 'bg-gray-800 text-gray-500 cursor-not-allowed'
            }`;
            actionBtn.addEventListener('click', () => {
                if (walletPoints < item.price) return;
                walletPoints -= item.price;
                if (activeShopTab === 'cars') {
                    if (!ownedCars.includes(item.id)) ownedCars.push(item.id);
                    selectedCarId = item.id;
                } else {
                    if (!ownedSkins.includes(item.id)) ownedSkins.push(item.id);
                    selectedSkinId = item.id;
                }
                sfx.playUnlock();
                checkAchievements();
                saveAllLocalData();
                renderShopModal();
                redrawPreviewCanvas();
                const fb = document.getElementById('shopFeedback');
                if (fb) {
                    const boughtTpl = tShop.shopBought || ((n) => `🎉 ${n} gekauft & ausgerüstet!`);
                    fb.textContent = typeof boughtTpl === 'function' ? boughtTpl(displayName) : `🎉 ${displayName}`;
                    fb.classList.remove('hidden');
                }
            });
        }

        card.appendChild(actionBtn);
        container.appendChild(card);
    });
    drawShopThumbs();
}

// Zeichnet das Standbild hinter dem Startmenü (gewähltes Auto, Skin und Zone)
function redrawPreviewCanvas() {
    if (gameState !== 'START') return;
    activeLevelCfg = getLevelConfig(currentLevel);
    entities = [];
    particles = [];
    floatingTexts = [];
    road.curve = 0;
    player.x = 0;
    player.steerAngle = 0;
    player.speed = player.baseSpeed;
    player.shield = false;
    player.airTimer = 0;
    road.wind = 0;
    leonard.balance = 0;
    leonard.weight = activeLevelCfg.startWeight;
    leonard.fatScale = getFatScale(leonard.weight);
    resizeCanvas();
    if (scenery.length === 0) initScenery();
    renderFrame();
}

function closeShop() {
    document.getElementById('shopModal').classList.add('hidden');
}

document.getElementById('openShopBtn')?.addEventListener('click', () => {
    sfx.playClick(680);
    const fb = document.getElementById('shopFeedback');
    if (fb) fb.classList.add('hidden');
    document.getElementById('shopModal')?.classList.remove('hidden');
    renderShopModal();
});

document.getElementById('closeShopBtn')?.addEventListener('click', () => {
    sfx.playClick(520);
    closeShop();
});

document.getElementById('shopTabCars')?.addEventListener('click', () => {
    sfx.playClick(620);
    activeShopTab = 'cars';
    renderShopModal();
});

document.getElementById('shopTabSkins')?.addEventListener('click', () => {
    sfx.playClick(700);
    activeShopTab = 'skins';
    renderShopModal();
});

function escapeHTML(str) {
    return str.replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function getGenitiveName(name) {
    if (currentLang === 'de') {
        return /[sxzß]$/i.test(name) ? `${name}'` : `${name}s`;
    }
    if (currentLang === 'en') {
        return /s$/i.test(name) ? `${name}'` : `${name}'s`;
    }
    return name;
}

function setLanguage(lang) {
    if (!TRANSLATIONS[lang]) return;
    currentLang = lang;
    saveAllLocalData();
    document.documentElement.lang = lang;
    updateLocalSaveBadge(true);

    const LANG_META = {
        de: { flag: '🇩🇪', label: 'Deutsch' },
        en: { flag: '🇬🇧', label: 'English' },
        es: { flag: '🇪🇸', label: 'Español' },
        fr: { flag: '🇫🇷', label: 'Français' },
        it: { flag: '🇮🇹', label: 'Italiano' },
        ru: { flag: '🇷🇺', label: 'Русский' },
        ja: { flag: '🇯🇵', label: '日本語' },
        zh: { flag: '🇨🇳', label: '中文' }
    };

    const meta = LANG_META[lang] || LANG_META.de;
    const currentFlagEl = document.getElementById('currentLangFlag');
    const currentNameEl = document.getElementById('currentLangName');
    if (currentFlagEl) currentFlagEl.textContent = meta.flag;
    if (currentNameEl) currentNameEl.textContent = meta.label;

    document.querySelectorAll('.lang-btn').forEach((btn) => {
        const isSelected = btn.dataset.lang === lang;
        btn.classList.toggle('bg-red-600', isSelected);
        btn.classList.toggle('text-white', isSelected);
        btn.classList.toggle('shadow', isSelected);
        btn.classList.toggle('text-gray-200', !isSelected);
        const check = btn.querySelector('.lang-check');
        if (check) check.classList.toggle('hidden', !isSelected);
    });

    applyPlayerNameToUI();
}

function applyPlayerNameToUI() {
    const raw = playerNameInput.value.trim();
    playerName = raw ? raw.slice(0, 16) : 'Bob';

    const t = TRANSLATIONS[currentLang];
    const safeName = escapeHTML(playerName);
    const genitive = getGenitiveName(playerName);
    const safeGenitive = escapeHTML(genitive);

    document.title = t.pageTitle(genitive);
    document.getElementById('startBadge').textContent = t.badge;
    document.getElementById('startTitle').innerHTML = t.titleHTML(safeGenitive);
    document.getElementById('startDesc').innerHTML = t.descHTML(safeName);
    document.getElementById('playerNameLabel').textContent = t.nameLabel;
    const diffLabelEl = document.getElementById('difficultyLabel');
    if (diffLabelEl && t.difficultyLabel) diffLabelEl.textContent = t.difficultyLabel;
    document.querySelectorAll('.diff-btn').forEach((btn) => {
        const mode = btn.dataset.diff;
        if (mode === 'easy' && t.diffEasy) btn.textContent = t.diffEasy;
        if (mode === 'normal' && t.diffNormal) btn.textContent = t.diffNormal;
        if (mode === 'hard' && t.diffHard) btn.textContent = t.diffHard;
    });
    document.getElementById('cardCtrlTitle').textContent = t.cardCtrlTitle;
    document.getElementById('cardCtrlDesc').textContent = withKeyLabels(t.cardCtrlDesc);
    document.getElementById('cardSnackTitle').textContent = t.cardSnackTitle;
    document.getElementById('cardSnackDesc').innerHTML = t.cardSnackDescHTML(safeName);
    document.getElementById('cardBeanTitle').textContent = t.cardBeanTitle;
    document.getElementById('cardBeanDesc').textContent = t.cardBeanDesc;
    document.getElementById('cardPowerTitle').textContent = t.cardPowerTitle;
    document.getElementById('cardPowerDesc').textContent = t.cardPowerDesc;
    document.getElementById('cardRoadTitle').textContent = t.cardRoadTitle;
    document.getElementById('cardRoadDesc').textContent = t.cardRoadDesc.replace('Bob', playerName).replace('Боба', playerName);
    document.getElementById('levelSelectHeader').textContent = t.levelSelectHeader;
    document.getElementById('toggleLevelGridBtn').textContent = t.toggleLevelGrid;
    document.getElementById('startBtn').textContent = t.startLevelBtn(currentLevel);

    setText(hudLevelLabel, t.levelHud(currentLevel));
    document.getElementById('hudWeightLabel').textContent = t.hudWeight(genitive);
    document.getElementById('hudRecordLabel').textContent = t.hudRecord;
    document.getElementById('tiltLeftLabel').textContent = t.tiltLeft;
    document.getElementById('tiltRightLabel').textContent = t.tiltRight;
    balanceControlHint.textContent = isTouchDevice ? t.balanceHintTouch : withKeyLabels(t.balanceHint);
    document.getElementById('fartBoostLabel').textContent = t.fartBoost;

    document.getElementById('lcScoreLabel').textContent = t.lcScore;
    document.getElementById('lcWeightLabel').textContent = t.lcWeight;
    document.getElementById('lcNextLabel').textContent = t.lcNext;
    document.getElementById('lcMenuBtn').textContent = t.menuBtn;
    document.getElementById('goMenuBtn').textContent = t.menuBtn;

    document.getElementById('gameOverTitle').textContent = t.gameOverTitle(playerName);
    document.getElementById('finalScoreLabel').textContent = t.finalScore;
    document.getElementById('finalDistLabel').textContent = t.finalDist;
    document.getElementById('finalWeightLabel').textContent = t.finalWeight(genitive);
    document.getElementById('finalHighScoreLabel').textContent = t.finalRecord;
    document.getElementById('newRecordBadge').textContent = t.newRecord;
    document.getElementById('restartBtn').textContent = t.restartBtn;
    document.getElementById('pauseTitle').textContent = t.pauseTitle;
    document.getElementById('resumeBtn').textContent = t.resumeBtn;
    document.getElementById('pauseRestartBtn').textContent = t.pauseRestartBtn;
    document.getElementById('pauseMenuBtn').textContent = t.menuBtn;
    showText(document.getElementById('pauseSettingsBtn'), `⚙️ ${t.setTitle}`);
    pauseBtn.setAttribute('aria-label', t.pauseTitle);
    document.getElementById('openTutorialBtnText').textContent = t.tutBtn;
    document.getElementById('skipLiveTutBtn').textContent = t.liveTutSkip;

    const walletLabelEl = document.getElementById('walletLabel');
    if (walletLabelEl && t.walletLabel) walletLabelEl.textContent = t.walletLabel;
    const openShopBtnEl = document.getElementById('openShopBtn');
    if (openShopBtnEl && t.openShopBtn) openShopBtnEl.textContent = t.openShopBtn;
    if (devCodeInput && t.codePlaceholder) devCodeInput.placeholder = t.codePlaceholder;
    if (applyDevCodeBtn && t.codeOkBtn) applyDevCodeBtn.textContent = t.codeOkBtn;

    const shopTitleEl = document.getElementById('shopTitle');
    if (shopTitleEl && t.shopTitle) shopTitleEl.textContent = t.shopTitle;
    const shopSubtitleEl = document.getElementById('shopSubtitle');
    if (shopSubtitleEl && t.shopSubtitle) shopSubtitleEl.textContent = t.shopSubtitle;
    const shopWalletLabelEl = document.getElementById('shopWalletLabel');
    if (shopWalletLabelEl && t.shopBalanceLabel) shopWalletLabelEl.textContent = t.shopBalanceLabel;
    const shopTabCarsEl = document.getElementById('shopTabCars');
    if (shopTabCarsEl && t.shopTabCars) shopTabCarsEl.textContent = t.shopTabCars;
    const shopTabSkinsEl = document.getElementById('shopTabSkins');
    if (shopTabSkinsEl && t.shopTabSkins) {
        shopTabSkinsEl.textContent = typeof t.shopTabSkins === 'function' ? t.shopTabSkins(playerName) : t.shopTabSkins;
    }
    const closeShopBtnEl = document.getElementById('closeShopBtn');
    if (closeShopBtnEl && t.shopCloseBtn) closeShopBtnEl.textContent = t.shopCloseBtn;

    document.querySelectorAll('.ptsUnit').forEach((el) => {
        el.textContent = t.ptsUnit || 'Pkt';
    });

    if (document.getElementById('shopModal') && !document.getElementById('shopModal').classList.contains('hidden')) {
        renderShopModal();
    }

    updateLiveTutorialUI();
    updateLevelSelectorUI();
    renderSettings();
}

function advanceTutorialStep(nextStep) {
    tutorialState.step = nextStep;
    tutorialState.balanceHoldTime = 0;
    const screenX = getRoadXAtZ(0.88, player.x);
    const screenY = getScreenYAtZ(0.88) - 95;
    const t = TRANSLATIONS[currentLang];
    const doneText = nextStep >= 5 ? t.liveTutDonePop : t.liveTutStepPop;
    addFloatingText(doneText, screenX, screenY, '#4ade80');
    sfx.playCoin();
    updateLiveTutorialUI();
}

function updateLiveTutorialUI() {
    if (!liveTutorialBanner) return;

    if (!tutorialState.active || (gameState !== 'PLAYING' && gameState !== 'PAUSED')) {
        liveTutorialBanner.classList.add('hidden');
        return;
    }

    liveTutorialBanner.classList.remove('hidden');

    const t = TRANSLATIONS[currentLang] || TRANSLATIONS.de;
    const steps = typeof t.liveTutSteps === 'function' ? t.liveTutSteps(playerName) : [];
    const totalSteps = Math.max(1, steps.length || 6);
    const stepIdx = Math.max(0, Math.min(totalSteps - 1, tutorialState.step));
    const currentStepData = steps[stepIdx] || {
        icon: '📖',
        title: 'Tutorial',
        desc: ''
    };

    const badgeEl = document.getElementById('liveTutStepBadge');
    const iconEl = document.getElementById('liveTutIcon');
    const titleEl = document.getElementById('liveTutTitle');
    const descEl = document.getElementById('liveTutDesc');

    if (badgeEl && typeof t.liveTutBadge === 'function') {
        badgeEl.textContent = t.liveTutBadge(stepIdx + 1, totalSteps);
    }
    if (iconEl) iconEl.textContent = currentStepData.icon;
    if (titleEl) titleEl.textContent = withKeyLabels(currentStepData.title);
    if (descEl) descEl.textContent = withKeyLabels(currentStepData.desc);

    updateTutorialProgress();

    if (liveTutCounterSteer) {
        if (stepIdx === 1) {
            liveTutCounterSteer.classList.remove('hidden');
            if (!tutorialState.balanceSavedRight) {
                liveTutCounterSteer.textContent = t.liveTutCounterRight || 'GREEN ZONE IS RIGHT! PRESS E / ⚖️▶! ▶';
            } else if (!tutorialState.balanceSavedLeft) {
                liveTutCounterSteer.textContent = t.liveTutCounterLeft || '◀ GREEN ZONE IS LEFT! PRESS Q / ◀⚖️!';
            } else {
                liveTutCounterSteer.textContent = t.liveTutCenterOk || '⚖️ KEEP THE BURGER IN THE GREEN ZONE!';
            }
            liveTutCounterSteer.textContent = withKeyLabels(liveTutCounterSteer.textContent);
            if (isCalm()) liveTutCounterSteer.textContent = calmKeyHint(liveTutCounterSteer.textContent);
        } else {
            liveTutCounterSteer.classList.add('hidden');
        }
    }
}

// Läuft im Tutorial jeden Frame, fasst deshalb nur den Fortschrittsbalken an
function updateTutorialProgress() {
    const s = tutorialState;
    let progress;
    if (s.step === 0) {
        progress = (s.steeredLeft ? 0.5 : 0) + (s.steeredRight ? 0.5 : 0);
    } else if (s.step === 1) {
        progress = (s.balanceSavedRight ? 0.35 : 0) + (s.balanceSavedLeft ? 0.35 : 0) + Math.min(0.3, s.balanceHoldTime * 0.5);
    } else if (s.step === 2) {
        progress = s.coinsCollected / 2;
    } else if (s.step <= 4) {
        progress = 0.35;
    } else {
        progress = player.distance / player.targetDistance;
    }
    setTransform(document.getElementById('liveTutProgressBar'), `scaleX(${Math.max(0.05, Math.min(1, progress)).toFixed(3)})`);
}

function resetTutorialState(shouldActivate) {
    tutorialState.active = Boolean(shouldActivate);
    tutorialState.step = 0;
    tutorialState.steeredLeft = false;
    tutorialState.steeredRight = false;
    tutorialState.balanceSavedLeft = false;
    tutorialState.balanceSavedRight = false;
    tutorialState.balanceHoldTime = 0;
    tutorialState.step2Elapsed = 0;
    tutorialState.coinsCollected = 0;
    tutorialState.safeCooldown = 0;
    updateLiveTutorialUI();
}

document.getElementById('openTutorialBtn').addEventListener('click', () => {
    currentLevel = 1;
    updateLevelSelectorUI();
    startGame(false);
});

const devCodeInput = document.getElementById('devCodeInput');
const applyDevCodeBtn = document.getElementById('applyDevCodeBtn');
const devCodeStatus = document.getElementById('devCodeStatus');

function showDevCodeMessage(msg, isSuccess) {
    if (!devCodeStatus) return;
    devCodeStatus.textContent = msg;
    devCodeStatus.className = `text-[0.625rem] font-bold px-2 py-0.5 rounded-lg bg-gray-950/95 border shadow ${
        isSuccess ? 'text-emerald-300 border-emerald-400/50' : 'text-red-300 border-red-400/50'
    }`;
    devCodeStatus.classList.remove('hidden');
    clearTimeout(showDevCodeMessage._timer);
    showDevCodeMessage._timer = setTimeout(() => {
        devCodeStatus.classList.add('hidden');
    }, 3000);
}

function handleDevCodeSubmit() {
    if (!devCodeInput) return;
    const normalized = devCodeInput.value.trim().toLowerCase();
    if (!normalized) return;

    const tCode = TRANSLATIONS[currentLang] || TRANSLATIONS.de;
    if (normalized === 'dvd') {
        unlockedLevel = TOTAL_LEVELS;
        addWalletPoints(999999);
        saveAllLocalData();
        updateLevelSelectorUI();
        sfx.playUnlock();
        showDevCodeMessage(tCode.codeUnlockedAll, true);
        devCodeInput.value = '';
    } else if (normalized === 'edvard') {
        if (!ownedCars.includes('ami2024')) {
            ownedCars.push('ami2024');
        }
        selectedCarId = 'ami2024';
        saveAllLocalData();
        redrawPreviewCanvas();
        sfx.playUnlock();
        showDevCodeMessage(tCode.codeCar(getActiveCar().name), true);
        devCodeInput.value = '';
    } else {
        sfx.playBump();
        showDevCodeMessage(tCode.codeInvalid || '❌ Ungültiger Code', false);
    }
}

if (applyDevCodeBtn) {
    applyDevCodeBtn.addEventListener('click', handleDevCodeSubmit);
}
if (devCodeInput) {
    devCodeInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            handleDevCodeSubmit();
        }
    });
}

document.getElementById('skipLiveTutBtn').addEventListener('click', () => {
    tutorialState.active = false;
    tutorialState.step = 5;
    leonard.sweetSpot = 0;
    leonard.sweetTarget = 0;
    leonard.outOfZoneTime = 0;
    liveTutorialBanner.classList.add('hidden');
});

function selectLevel(level) {
    currentLevel = level;
    sfx.playClick(620);
    updateLevelSelectorUI();
    redrawPreviewCanvas();
}

function updateLevelSelectorUI() {
    updateModeButtons();
    const cfg = getLevelConfig(currentLevel);
    const t = TRANSLATIONS[currentLang];
    document.getElementById('selectedLevelText').textContent = isCalm()
        ? (currentLevel === 1 ? t.tutBtn : t.levelName(currentLevel))
        : currentLevel === 1 ? 'LEVEL 1 (TUTORIAL)' : `LEVEL ${currentLevel}`;
    if (isCalm()) {
        document.getElementById('selectedLevelInfo').textContent = cfg.goalType === 'weight'
            ? `${t.zones[cfg.zone]}${calmComma()}${cfg.startWeight} → ${cfg.targetWeight} kg`
            : `${t.zones[cfg.zone]}${calmComma()}${cfg.targetDist} m${calmComma()}${cfg.startWeight} kg`;
    } else if (cfg.goalType === 'weight') {
        document.getElementById('selectedLevelInfo').textContent = `${cfg.zoneIcon} 🍔 🎯 ${cfg.targetWeight}kg (${cfg.startWeight}kg)`;
    } else {
        document.getElementById('selectedLevelInfo').textContent = `${cfg.zoneIcon} 🏁 ${cfg.targetDist}m • ${cfg.startWeight}kg`;
    }
    document.getElementById('startBtn').textContent = t.startLevelBtn(currentLevel);
    renderLevelGrid();
}

function renderLevelGrid() {
    // Die Buttons nur bauen, wenn das Raster offen ist
    if (levelGrid.classList.contains('hidden')) return;
    levelGrid.innerHTML = '';
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const isUnlocked = i <= unlockedLevel;
        const isSelected = i === currentLevel;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !isUnlocked;
        showText(btn, isUnlocked || isCalm() ? String(i) : '🔒');
        btn.setAttribute('aria-pressed', String(isSelected));
        btn.className = `py-1.5 rounded-lg font-arcade text-xs font-bold transition-all ${
            isSelected
                ? 'bg-emerald-500 text-gray-950 ring-2 ring-white scale-105 cursor-pointer'
                : isUnlocked
                    ? 'bg-gray-800 hover:bg-gray-700 text-white cursor-pointer'
                    : 'bg-gray-900/60 text-gray-600 cursor-not-allowed'
        }`;
        if (isUnlocked) {
            btn.addEventListener('click', () => {
                selectLevel(i);
            });
        }
        levelGrid.appendChild(btn);
    }
}

document.getElementById('prevLevelBtn').addEventListener('click', () => {
    currentLevel = currentLevel > 1 ? currentLevel - 1 : unlockedLevel;
    selectLevel(currentLevel);
});

document.getElementById('nextLevelBtn').addEventListener('click', () => {
    currentLevel = currentLevel < unlockedLevel ? currentLevel + 1 : 1;
    selectLevel(currentLevel);
});

document.getElementById('toggleLevelGridBtn').addEventListener('click', () => {
    levelGrid.classList.toggle('hidden');
    renderLevelGrid();
});

function updateDifficultyUI() {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
        const isSelected = btn.dataset.diff === currentDifficulty;
        btn.setAttribute('aria-pressed', String(isSelected));
        btn.classList.toggle('bg-amber-500', isSelected && currentDifficulty === 'normal');
        btn.classList.toggle('bg-emerald-500', isSelected && currentDifficulty === 'easy');
        btn.classList.toggle('bg-red-600', isSelected && currentDifficulty === 'hard');
        btn.classList.toggle('text-gray-950', isSelected && currentDifficulty !== 'hard');
        btn.classList.toggle('text-white', isSelected && currentDifficulty === 'hard');
        btn.classList.toggle('shadow', isSelected);
        btn.classList.toggle('text-gray-300', !isSelected);
    });
    updateLevelSelectorUI();
}

document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const chosen = btn.dataset.diff;
        if (!DIFFICULTY_CONFIGS[chosen]) return;
        currentDifficulty = chosen;
        saveAllLocalData();
        updateDifficultyUI();
    });
});

const langMenuContainer = document.getElementById('langMenuContainer');
const langMenuToggle = document.getElementById('langMenuToggle');
const langDropdown = document.getElementById('langDropdown');
const langMenuArrow = document.getElementById('langMenuArrow');

function toggleLangMenu(forceOpen) {
    const isOpen = typeof forceOpen === 'boolean' ? forceOpen : langDropdown.classList.contains('hidden');
    langDropdown.classList.toggle('hidden', !isOpen);
    langMenuToggle.setAttribute('aria-expanded', String(isOpen));
    langMenuArrow.style.transform = isOpen ? 'rotate(180deg)' : 'none';
}

langMenuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleLangMenu();
});

document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setLanguage(btn.dataset.lang);
        toggleLangMenu(false);
    });
});

document.addEventListener('click', (e) => {
    if (langMenuContainer && !langMenuContainer.contains(e.target)) {
        toggleLangMenu(false);
    }
});

playerNameInput.addEventListener('input', () => {
    applyPlayerNameToUI();
    scheduleSave();
});
playerNameInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
        startGame();
    }
});

function setLoadingProgress(percent, titleText, subtitleText) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const bar = document.getElementById('loadingProgressBar');
    const pctEl = document.getElementById('loadingPercentText');
    const titleEl = document.getElementById('loadingTitle');
    const subEl = document.getElementById('loadingSubtitle');
    if (bar) bar.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (titleEl && titleText) titleEl.textContent = titleText;
    if (subEl && subtitleText) subEl.textContent = subtitleText;
}

function showLoadingScreen(titleText, subtitleText) {
    const loader = document.getElementById('loadingScreen');
    if (!loader) return;
    setLoadingProgress(18, titleText, subtitleText);
    loader.classList.remove('hidden');
    loader.classList.remove('opacity-0');
}

function hideLoadingScreen() {
    const loader = document.getElementById('loadingScreen');
    if (!loader) return;
    setLoadingProgress(100);
    loader.classList.add('opacity-0');
    setTimeout(() => {
        loader.classList.add('hidden');
    }, 220);
}
