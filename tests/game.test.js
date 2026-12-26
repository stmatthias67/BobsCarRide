// Regressionstests im echten Browser (Chromium über Playwright). Start: npm test
// Das Netzwerk ist komplett abgeschaltet: Das Spiel muss offline laufen.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const GAME_URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const PHONE = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'de-DE', offline: true };

const tests = {
    async 'lädt offline, ohne externe Anfragen und mit lokalen Schriften'(page) {
        const fonts = await page.evaluate(async () => {
            await document.fonts.ready;
            return [document.fonts.check('700 16px Fredoka'), document.fonts.check('900 16px Orbitron')];
        });
        assert.deepEqual(fonts, [true, true]);
        assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('gameOverScreen')).display), 'none');
    },

    async 'Startmenü: Titel sichtbar, Startknopf ohne Scrollen erreichbar'(page) {
        const box = await page.evaluate(() => ['startTitle', 'startBtn'].map((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return [r.top, r.bottom];
        }));
        assert.ok(box[0][0] >= 0, `Titel beginnt bei ${box[0][0]}`);
        assert.ok(box[1][1] <= 780, `Startknopf endet bei ${box[1][1]}`);
    },

    async 'neue Fahrt startet ohne Altlasten der vorigen'(page) {
        const state = await page.evaluate(() => {
            player.speed = 999; player.x = 0.9; player.vx = 1; keys.left = true;
            currentLevel = 2;
            beginGameSession();
            return { speed: player.speed, base: activeLevelCfg.baseSpeed, x: player.x, vx: player.vx, left: keys.left };
        });
        assert.ok(state.speed <= state.base);
        assert.deepEqual([state.x, state.vx, state.left], [0, 0, false]);
    },

    async 'Free Mode verstellt das gewählte Level nicht'(page) {
        assert.equal(await page.evaluate(() => {
            unlockedLevel = 20; currentLevel = 17;
            beginGameSession(false, true);
            returnToMainMenu();
            return currentLevel;
        }), 17);
    },

    async 'Rekord wird beim Levelabschluss gespeichert'(page) {
        const saved = await page.evaluate(() => {
            unlockedLevel = 20; currentLevel = 5; highScore = 0;
            beginGameSession();
            player.score = 5000;
            completeLevel();
            return JSON.parse(localStorage.getItem('autoRiderLocalSaveV1')).highScore;
        });
        assert.equal(saved, 6250);
    },

    async 'Bobs Körpergröße bleibt nach dem Furz-Boost begrenzt'(page) {
        assert.ok(await page.evaluate(() => {
            currentLevel = 2; unlockedLevel = 2;
            beginGameSession();
            leonard.weight = 600; leonard.fartBoostTimer = 0.01;
            update(0.02);
            return leonard.fatScale;
        }) <= 1.65);
    },

    async 'grüne Zone zeigt exakt den Bereich, der auch zählt'(page) {
        const rows = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            unlockedLevel = 40;
            const out = [];
            for (const diff of ['easy', 'normal', 'hard']) for (const level of [2, 20, 40]) {
                currentDifficulty = diff; currentLevel = level;
                beginGameSession();
                const at = (offset) => {
                    leonard.balance = leonard.sweetSpot + offset;
                    updateHUD();
                    const zone = balanceSweetZone.getBoundingClientRect();
                    const x = balancePointer.getBoundingClientRect().left;
                    return { shown: x >= zone.left && x <= zone.right, real: isInSweetSpot() };
                };
                const edge = leonard.sweetWidth * SWEET_TOLERANCE;
                out.push(...[-edge * 1.06, -edge * 0.94, 0, edge * 0.94, edge * 1.06].map(at));
            }
            return out;
        });
        rows.forEach((r) => assert.equal(r.shown, r.real));
        assert.ok(rows.some((r) => r.real) && rows.some((r) => !r.real));
    },

    async 'Pause friert das Spiel ein, Fortsetzen zählt herunter'(page) {
        await page.evaluate(() => { currentLevel = 2; unlockedLevel = 2; beginGameSession(); });
        await page.waitForTimeout(200);
        await page.click('#pauseBtn');
        const before = await page.evaluate(() => [gameState, player.distance, sfx.musicPlaying, sfx.engineOsc]);
        await page.waitForTimeout(200);
        assert.deepEqual([before[0], before[2], before[3]], ['PAUSED', false, null]);
        assert.equal(await page.evaluate(() => player.distance), before[1]);

        await page.click('#resumeBtn');
        await page.waitForTimeout(150);
        assert.equal(await page.textContent('#resumeCountdown'), '3');
        assert.equal(await page.evaluate(() => player.distance), before[1]);
        await page.waitForFunction((d) => player.distance > d && resumeCountdown === 0, before[1], { timeout: 6000 });
    },

    async 'App im Hintergrund pausiert automatisch'(page) {
        assert.deepEqual(await page.evaluate(() => {
            currentLevel = 2; unlockedLevel = 2;
            beginGameSession();
            Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
            document.dispatchEvent(new Event('visibilitychange'));
            return [gameState, sfx.musicPlaying];
        }), ['PAUSED', false]);
    },

    async 'Android-Zurück: Spiel → Pause → Menü → App schließen'(page) {
        assert.deepEqual(await page.evaluate(() => {
            currentLevel = 2; unlockedLevel = 2;
            beginGameSession();
            const log = [];
            for (let i = 0; i < 3; i++) log.push(handleAndroidBack(), gameState);
            return log;
        }), [true, 'PAUSED', true, 'START', false, 'START']);
    },

    async 'Steuerung per Touch wirkt und klemmt nach dem Loslassen nicht'(page) {
        await page.evaluate(() => { currentLevel = 2; unlockedLevel = 2; beginGameSession(); });
        const cdp = await page.context().newCDPSession(page);
        const center = (id) => page.evaluate((i) => {
            const r = document.getElementById(i).getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, id);
        const [steer, balance] = [await center('btnRight'), await center('btnBalLeft')];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...steer, id: 1 }, { ...balance, id: 2 }] });
        assert.deepEqual(await page.evaluate(() => [keys.right, keys.balLeft]), [true, true]);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        assert.deepEqual(await page.evaluate(() => [keys.right, keys.balLeft]), [false, false]);
    },

    async 'Schild fängt genau einen Treffer ab, danach reißt die Kombo'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            currentLevel = 2; unlockedLevel = 2;
            beginGameSession();
            const log = [];
            collectEntity('shield');
            for (let i = 0; i < 5; i++) collectEntity('coin');
            log.push(player.shield, getComboMultiplier());
            collectEntity('cone');
            log.push(player.shield, leonard.balanceVel, getComboMultiplier());
            player.invulnerable = 0;
            collectEntity('cone');
            log.push(leonard.balanceVel !== 0, getComboMultiplier());
            return log;
        });
        assert.deepEqual(r, [true, 3, false, 0, 3, true, 1]);
    },

    async 'Magnet zieht Münzen an, Hindernisse nicht'(page) {
        const lanes = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            currentLevel = 2; unlockedLevel = 2;
            beginGameSession();
            player.magnetTimer = 5; spawnTimer = 99;
            addEntity('coin', 0.7, 0.4); addEntity('cone', -0.7, 0.4);
            for (let i = 0; i < 20; i++) updateEntities(1 / 60);
            return entities.map((e) => e.lane);
        });
        assert.ok(lanes[0] < 0.3);
        assert.equal(lanes[1], -0.7);
    },

    async 'Partikelzahl ist unabhängig von der Bildrate'(page) {
        const [at60, at120] = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            return [60, 120].map((fps) => {
                currentLevel = 2; unlockedLevel = 2;
                beginGameSession();
                leonard.fartBoostTimer = 9;
                for (let i = 0; i < fps / 4; i++) updateEffects(1 / fps);
                return particles.length;
            });
        });
        assert.ok(Math.abs(at60 - at120) <= 2, `${at60} vs. ${at120}`);
    },

    async 'Tutorial lässt sich mit Tasten vollständig durchspielen'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            currentLevel = 1;
            beginGameSession();
            const steps = new Set();
            for (let t = 0; t < 120 && gameState === 'PLAYING'; t += 1 / 60) {
                steps.add(tutorialState.step);
                const e = leonard.sweetSpot - leonard.balance - leonard.balanceVel * 0.3;
                keys.balLeft = e < -0.03; keys.balRight = e > 0.03;
                const goal = entities.filter((x) => !['cone', 'oil'].includes(x.type) && x.z < 0.88).sort((a, b) => b.z - a.z)[0];
                const dx = tutorialState.step === 0 ? (t % 1 < 0.5 ? 1 : -1) : (goal ? goal.lane : 0) - player.x - player.vx * 0.2;
                keys.left = dx < -0.05; keys.right = dx > 0.05;
                update(1 / 60);
            }
            return { state: gameState, steps: [...steps], unlockedLevel };
        });
        assert.deepEqual(r, { state: 'LEVEL_COMPLETE', steps: [0, 1, 2, 3, 4, 5], unlockedLevel: 2 });
    },

    async 'Balance-Übung im Tutorial löst sich nicht von selbst'(page) {
        assert.equal(await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            currentLevel = 1;
            beginGameSession();
            tutorialState.steeredLeft = tutorialState.steeredRight = true;
            for (let i = 0; i < 180; i++) update(1 / 60);
            return tutorialState.step;
        }), 1);
    },

    async 'alter Spielstand wird übernommen, kaputte Daten stürzen nicht ab'(page) {
        const load = (entries) => page.evaluate((e) => {
            localStorage.clear(); window.name = '';
            ownedCars = []; selectedCarId = 'rosso';
            Object.entries(e).forEach(([k, v]) => localStorage.setItem(k, v));
            loadAllLocalData();
            return { highScore, unlockedLevel, walletPoints, ownedCars, selectedCarId, playerName };
        }, entries);
        assert.deepEqual(await load({
            autoRiderHighScore: '4321', autoRiderUnlockedLevel: '12', autoRiderWallet: '900',
            autoRiderOwnedCars: '["rosso","cyber"]', autoRiderSelectedCar: 'cyber', autoRiderPlayerName: 'Mia'
        }), { highScore: 4321, unlockedLevel: 12, walletPoints: 900, ownedCars: ['rosso', 'cyber'], selectedCarId: 'cyber', playerName: 'Mia' });
        assert.deepEqual(await load({ autoRiderLocalSaveV1: '{kaputt', autoRiderOwnedCars: '7' }),
            { highScore: 0, unlockedLevel: 1, walletPoints: 0, ownedCars: ['rosso'], selectedCarId: 'rosso', playerName: 'Bob' });
    },

    async 'alle Sprachen, Autos, Skins und Zonen zeichnen ohne Fehler'(page) {
        await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            const keysOf = (l) => Object.keys(TRANSLATIONS[l]).sort().join();
            for (const lang of Object.keys(TRANSLATIONS)) {
                if (keysOf(lang) !== keysOf('de')) throw new Error(`Schlüssel fehlen: ${lang}`);
                setLanguage(lang);
            }
            unlockedLevel = 40;
            const types = [...Object.keys(FOOD_STATS), 'coin', 'beans', 'cone', 'oil', 'shield', 'magnet'];
            for (const level of [5, 15, 25, 35]) for (const car of SHOP_CARS) for (const skin of SHOP_SKINS) {
                selectedCarId = car.id; selectedSkinId = skin.id; currentLevel = level;
                beginGameSession();
                types.forEach((t, i) => addEntity(t, 0, 0.1 + i * 0.05));
                player.shield = true; leonard.fartBoostTimer = 1;
                renderFrame();
            }
            triggerFall('x');
            for (let i = 0; i < 70; i++) { update(1 / 60); renderFrame(); }
            if (gameState !== 'GAMEOVER') throw new Error(gameState);
        });
    }
};

(async () => {
    const browser = await chromium.launch();
    const results = await Promise.all(Object.entries(tests).map(async ([name, fn]) => {
        const context = await browser.newContext(PHONE);
        const page = await context.newPage();
        const problems = [];
        page.on('pageerror', (e) => problems.push(e.message));
        page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) problems.push(`extern: ${r.url()}`); });
        page.on('requestfailed', (r) => problems.push(`nicht geladen: ${r.url()}`));
        try {
            await page.goto(GAME_URL);
            await page.waitForFunction(() => document.getElementById('loadingScreen').classList.contains('hidden'));
            await fn(page);
            assert.deepEqual(problems, []);
            return [true, name];
        } catch (e) {
            return [false, name, e.message];
        } finally {
            await context.close();
        }
    }));
    await browser.close();
    results.forEach(([ok, name, msg]) => console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    ${msg}`}`));
    const failed = results.filter(([ok]) => !ok).length;
    console.log(`\n${results.length - failed}/${results.length} bestanden`);
    process.exitCode = failed ? 1 : 0;
})();
