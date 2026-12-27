// --- HAUPT-RENDER-LOOP & PROGRAMMSTART ---
function renderFrame() {
    ctx.clearRect(0, 0, view.w, view.h);
    drawBackground();
    drawRoad();
    drawSceneryAndEntities();
    drawCarAndLeonard();
    drawWeather();
    drawParticlesAndText();
    drawSpeedLines();
}

function startLoop() {
    cancelAnimationFrame(animationId);
    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

function gameLoop(now) {
    const elapsed = Math.max(0, now - lastTime);
    const dt = Math.min(0.05, elapsed / 1000);
    lastTime = now;

    if (gameState === 'PLAYING' && resumeCountdown > 0) {
        tickResumeCountdown(dt);
    } else if (gameState === 'PLAYING' || gameState === 'FALLING') {
        animTime += dt * 1000;
        update(dt);
        adaptRenderScale(elapsed);
    }
    renderFrame();

    if (gameState === 'PLAYING' || gameState === 'FALLING') {
        animationId = requestAnimationFrame(gameLoop);
    }
}

// Anruf, App-Wechsel oder Tab-Wechsel: Spiel anhalten und Stand sichern
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    pauseGame();
    sfx.pauseAll();
    saveAllLocalData();
});
window.addEventListener('pagehide', saveAllLocalData);

window.addEventListener('resize', () => {
    resizeCanvas();
    // Eine Größenänderung leert das Canvas; ohne laufende Schleife selbst neu zeichnen
    if (activeLevelCfg && gameState !== 'PLAYING' && gameState !== 'FALLING') renderFrame();
});

function boot() {
    loadAllLocalData();
    playerNameInput.value = playerName;
    highScoreDisplay.textContent = highScore;
    updateMuteIcon();
    updateDifficultyUI();
    setLanguage(currentLang);
    updateWalletDisplays();

    const t = TRANSLATIONS[currentLang];
    showLoadingScreen(t.loadingGame, t.loadingGameSub);
    try {
        redrawPreviewCanvas();
    } finally {
        // Schriften kommen lokal aus dem Paket; kurz warten, damit nichts umspringt
        const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
        Promise.race([fontsReady, new Promise((r) => setTimeout(r, 800))]).then(hideLoadingScreen);
    }
}

boot();
