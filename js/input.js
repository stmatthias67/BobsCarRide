// --- STEUERUNG (TASTATUR & TOUCH/MAUS) ---
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;

function pressKey(keyName) {
    if (!keys[keyName] && gameState === 'PLAYING' && resumeCountdown <= 0) {
        sfx.playSteerTick(keyName === 'balLeft' || keyName === 'balRight');
    }
    keys[keyName] = true;
}

window.addEventListener('keydown', (e) => {
    const keyName = getActionForCode(e.code);
    if (keyName === 'pause') {
        if (e.repeat || closeTopWindow()) return;
        if (gameState === 'PLAYING') pauseGame();
        else if (gameState === 'PAUSED') resumeGame();
        return;
    }
    if (!keyName || gameState !== 'PLAYING') return;
    pressKey(keyName);
    e.preventDefault();
});

window.addEventListener('keyup', (e) => {
    const keyName = getActionForCode(e.code);
    if (keyName in keys) keys[keyName] = false;
});

// Ohne keyup-Ereignis (Fensterwechsel) blieben Tasten sonst dauerhaft gedrückt
window.addEventListener('blur', releaseAllKeys);

function bindControlButton(btnId, keyName) {
    const btn = document.getElementById(btnId);
    const press = (e) => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        pressKey(keyName);
        btn.classList.add('active');
    };
    const release = () => {
        keys[keyName] = false;
        btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
}

bindControlButton('btnLeft', 'left');
bindControlButton('btnRight', 'right');
bindControlButton('btnBalLeft', 'balLeft');
bindControlButton('btnBalRight', 'balRight');

// Langes Drücken soll auf Touch-Geräten kein Kontextmenü öffnen
document.getElementById('game-wrapper').addEventListener('contextmenu', (e) => {
    if (e.target.tagName !== 'INPUT') e.preventDefault();
});

function onClick(id, pitch, handler) {
    document.getElementById(id).addEventListener('click', () => {
        sfx.playClick(pitch);
        handler();
    });
}

onClick('startBtn', 760, () => startGame());
onClick('freeModeBtn', 820, () => startGame(false, 'free'));
onClick('survivalModeBtn', 820, () => startGame(false, 'survival'));
onClick('trialModeBtn', 820, () => startGame(false, 'timetrial'));
onClick('dailyModeBtn', 820, () => startGame(false, 'daily'));
onClick('restartBtn', 740, () => startGame(false, gameMode));
onClick('openSettingsBtn', 640, openSettings);
onClick('pauseSettingsBtn', 640, openSettings);
onClick('closeSettingsBtn', 520, closeSettings);
onClick('openAchBtn', 640, () => {
    renderAchievements();
    document.getElementById('achModal').classList.remove('hidden');
});
onClick('closeAchBtn', 520, closeAchievements);
onClick('nextLevelStartBtn', 840, () => {
    if (gameMode !== 'campaign') {
        startGame(false, gameMode);
        return;
    }
    const wasFinalLevel = currentLevel >= TOTAL_LEVELS;
    currentLevel = wasFinalLevel ? 1 : currentLevel + 1;
    startGame(!wasFinalLevel);
});
onClick('lcMenuBtn', 540, returnToMainMenu);
onClick('goMenuBtn', 540, returnToMainMenu);
onClick('pauseBtn', 520, pauseGame);
onClick('resumeBtn', 760, resumeGame);
onClick('pauseMenuBtn', 540, returnToMainMenu);
onClick('pauseRestartBtn', 740, () => {
    abandonRun();
    startGame(false, gameMode);
});

function closeAchievements() {
    document.getElementById('achModal').classList.add('hidden');
}

// Schließt das oberste offene Fenster. Liefert false, wenn keines offen war.
function closeTopWindow() {
    const isOpen = (id) => !document.getElementById(id).classList.contains('hidden');
    if (isOpen('settingsModal')) closeSettings();
    else if (isOpen('achModal')) closeAchievements();
    else if (isOpen('shopModal')) closeShop();
    else return false;
    return true;
}

function updateMuteIcon() {
    muteIcon.textContent = sfx.muted ? '🔇' : '🔊';
}

muteBtn.addEventListener('click', () => {
    sfx.setMuted(!sfx.muted);
    updateMuteIcon();
    scheduleSave();
    if (!sfx.muted && gameState === 'PLAYING' && resumeCountdown <= 0) {
        sfx.startEngine();
        sfx.startMusic(leonard.fartBoostTimer > 0, currentLevel, isFreeMode);
    }
});

// Zurück-Taste der Android-App. Liefert false, wenn die App geschlossen werden darf.
window.handleAndroidBack = function () {
    if (isStartingGame || gameState === 'FALLING') return true;
    if (closeTopWindow()) return true;
    if (gameState === 'PLAYING') {
        pauseGame();
        return true;
    }
    if (gameState !== 'START') {
        returnToMainMenu();
        return true;
    }
    if (!langDropdown.classList.contains('hidden')) {
        toggleLangMenu(false);
        return true;
    }
    return false;
};
