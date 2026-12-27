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

    async 'Zeitfahren und Tages-Challenge: gleiche Strecke bei jedem Versuch'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            unlockedLevel = 60; currentLevel = 52;
            const track = (mode) => {
                beginGameSession(false, mode);
                const log = [];
                const add = addEntity;
                window.addEntity = (type, lane, z) => { log.push(`${type}@${lane.toFixed(3)}`); return add(type, lane, z); };
                for (let i = 0; i < 1200 && gameState === 'PLAYING'; i++) {
                    leonard.balance = leonard.sweetSpot; leonard.balanceVel = 0;
                    update(1 / 60);
                    log.push(road.targetCurve.toFixed(3), road.windTarget.toFixed(3), leonard.sweetTarget.toFixed(3));
                }
                window.addEntity = add;
                return log.join();
            };
            const same = {};
            for (const mode of ['timetrial', 'daily', 'campaign']) same[mode] = track(mode) === track(mode);
            const days = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(getDailyConfig(getDayKey(i)))));
            const fixed = createSeededRandom('daily/2026-12-27');
            return { same, days: days.size, fixed: [fixed(), fixed()] };
        });
        assert.deepEqual(r.same, { timetrial: true, daily: true, campaign: false });
        assert.equal(r.days, 60);
        // Fester Wert: Jedes Gerät muss dieselbe Folge berechnen
        assert.deepEqual(r.fixed, [0.8424808442790438, 0.39283419372180206]);
    },

    async 'Zeitfahren: Bestzeit, Medaille und Neustart im selben Modus'(page) {
        const r = await page.evaluate(() => {
            unlockedLevel = 30; currentLevel = 12; highScore = 0;
            const finish = (time) => {
                beginGameSession(false, 'timetrial');
                trial.time = time;
                completeLevel();
                return [document.getElementById('levelCompleteEmoji').textContent, progress.trials['normal:12'], progress.stats.golds];
            };
            const gold = getMedalTimes((currentLevel = 12, getTrialConfig()))[0].time;
            const runs = [finish(gold * 2), finish(gold - 1), finish(gold + 1), finish(gold - 2)];
            document.getElementById('nextLevelStartBtn').click();
            const after = { gameMode, currentLevel, unlockedLevel, highScore };
            return { gold, runs, after, format: [formatTime(65.239), formatTime(9.999), formatTime(59.999, 1), formatTime(120)] };
        });
        assert.deepEqual(r.format, ['1:05.23', '0:09.99', '0:59.9', '2:00.00']);
        assert.deepEqual(r.runs.map((x) => x[0]), ['⏱️', '🥇', r.runs[2][0], '🥇']);
        assert.ok(Math.abs(r.runs[2][1] - (r.gold - 1)) < 0.01, 'langsamere Fahrt überschreibt die Bestzeit');
        assert.ok(Math.abs(r.runs[3][1] - (r.gold - 2)) < 0.01);
        assert.equal(r.runs[3][2], 1, 'Gold derselben Strecke zählt nur einmal');
        assert.deepEqual(r.after, { gameMode: 'timetrial', currentLevel: 12, unlockedLevel: 30, highScore: 0 });
    },

    async 'Zeitfahren: grüne Zone baut Schwung auf, Treffer nimmt ihn'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            unlockedLevel = 30; currentLevel = 5;
            beginGameSession(false, 'timetrial');
            for (let i = 0; i < 200; i++) { leonard.balance = leonard.sweetSpot; leonard.balanceVel = 0; entities.length = 0; update(1 / 60); }
            const flow = trial.flow;
            hitObstacle('cone', 0, 0);
            return [flow, trial.flow];
        });
        assert.ok(r[0] > 0.5);
        assert.equal(r[1], 0);
    },

    async 'Tages-Challenge: Belohnung einmal pro Tag, Serie, gleiche Startwerte für alle'(page) {
        const r = await page.evaluate(() => {
            const start = (car, diff) => {
                selectedCarId = car; currentDifficulty = diff; currentLevel = 1;
                beginGameSession(false, 'daily');
                return [player.maxSpeed, leonard.weight, activeLevelCfg.targetDist, leonard.fartDuration, getDiffSettings() === DIFFICULTY_CONFIGS.normal];
            };
            const states = [start('rosso', 'easy'), start('rocket', 'hard')];
            progress.daily = { key: getDayKey(-1), best: 99999, streak: 3, lastDone: getDayKey(-1) };
            const before = walletPoints;
            const rewards = [recordDaily(1000, true), recordDaily(500, true), recordDaily(2000, false)];
            const lost = (progress.daily.lastDone = getDayKey(-2), getDailyStreak());
            return { states, rewards, best: progress.daily.best, streak: progress.daily.streak, lost, paid: walletPoints - before };
        });
        assert.deepEqual(r.states[0], r.states[1]);
        assert.deepEqual(r.rewards, [{ isRecord: true, reward: 3500 }, { isRecord: false, reward: 0 }, { isRecord: true, reward: 0 }]);
        assert.deepEqual([r.best, r.streak, r.lost, r.paid], [2000, 4, 0, 3500]);
    },

    async 'Überleben: drei Leben, Etappen, danach Game Over'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            beginGameSession(false, 'survival');
            const fall = () => { player.invulnerable = 0; leonard.balance = 5; update(1 / 60); return [survival.lives, gameState]; };
            const log = [fall(), fall()];
            freeModeElapsed = 59.99;
            leonard.balance = leonard.sweetSpot;
            update(1 / 30);
            log.push([survival.lives, survival.stage]);
            log.push(fall(), fall());
            for (let i = 0; i < 90; i++) update(1 / 60);
            return { log, end: gameState, best: progress.survival.stage, label: document.getElementById('finalHighScore').textContent };
        });
        assert.deepEqual(r.log, [[2, 'PLAYING'], [1, 'PLAYING'], [2, 3], [1, 'PLAYING'], [1, 'FALLING']]);
        assert.deepEqual([r.end, r.best, r.label], ['GAMEOVER', 3, '3 / 3']);
    },

    async 'Rampe hebt über Hindernisse, Pfütze nimmt Lenkung, Feder macht leicht'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            currentLevel = 2;
            beginGameSession();
            const put = (type) => { entities.length = 0; entities.push({ type, lane: player.x, z: 0.88 }); update(1 / 120); };
            const steer = () => { player.vx = 0; keys.right = true; entities.length = 0; update(1 / 60); keys.right = false; const v = player.vx; player.vx = 0; player.x = 0; return v; };
            const out = { grip: steer() };
            put('ramp');
            update(1 / 60);
            out.air = [player.airTimer > 0, getJumpHeight() > 0, progress.stats.jumps];
            put('cone');
            out.missed = runHits;
            player.airTimer = 0;
            put('cone');
            out.hit = runHits;
            player.x = 0; leonard.balance = leonard.sweetSpot;
            put('puddle');
            out.slip = steer() / out.grip;
            const heavy = getMassFactor(leonard.weight);
            put('feather');
            out.light = getMassFactor(leonard.weight) / heavy;
            return out;
        });
        assert.deepEqual(r.air, [true, true, 1]);
        assert.deepEqual([r.missed, r.hit], [0, 1]);
        assert.ok(r.slip < 0.5, `Lenkung auf der Pfütze: ${r.slip}`);
        assert.ok(r.light < 0.7, `Gewicht mit Feder: ${r.light}`);
    },

    async 'neue Zonen: Winterstraße rutscht, Nachtwüste hat Windböen'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            unlockedLevel = 60;
            const glide = (level) => {
                currentLevel = level; beginGameSession();
                player.vx = 0.5;
                for (let i = 0; i < 30; i++) updateRoadAndSteering(1 / 60);
                return player.vx;
            };
            const zones = [41, 50, 51, 60].map((l) => getLevelConfig(l).zone);
            const vx = [glide(5), glide(45)];
            const gusts = (level) => {
                currentLevel = level; beginGameSession();
                let max = 0;
                for (let i = 0; i < 900; i++) { updateWind(1 / 60); max = Math.max(max, Math.abs(road.wind)); }
                return max;
            };
            return { zones, vx, wind: [gusts(5), gusts(55)] };
        });
        assert.deepEqual(r.zones, ['winter', 'winter', 'dunes', 'dunes']);
        assert.ok(r.vx[1] > r.vx[0] * 1.3);
        assert.equal(r.wind[0], 0);
        assert.ok(r.wind[1] > 0.4);
    },

    async 'Autos fahren sich unterschiedlich'(page) {
        const r = await page.evaluate(() => {
            currentLevel = 5; unlockedLevel = 5;
            return Object.fromEntries(['rosso', 'rocket', 'monster'].map((id) => {
                selectedCarId = id; beginGameSession();
                hitObstacle('cone', 0, 0);
                return [id, { max: player.maxSpeed, wobble: Math.abs(leonard.balanceVel) }];
            }));
        });
        assert.ok(r.rocket.max > r.rosso.max && r.rosso.max > r.monster.max);
        assert.ok(r.monster.wobble < r.rosso.wobble && r.rosso.wobble < r.rocket.wobble);
    },

    async 'Erfolge: einmalige Belohnung, bleiben nach Neustart, Level 60 beendet die Kampagne'(page) {
        const r = await page.evaluate(() => {
            unlockedLevel = 60; currentLevel = 60; walletPoints = 0;
            beginGameSession();
            completeLevel();
            const done = [...progress.achievements];
            const paid = walletPoints;
            checkAchievements();
            const again = walletPoints - paid;
            loadAllLocalData();
            document.getElementById('openAchBtn').click();
            return { done, again, kept: progress.achievements, cards: document.getElementById('achList').children.length, unlockedLevel, emoji: document.getElementById('levelCompleteEmoji').textContent };
        });
        assert.deepEqual(r.done, ['firstWin', 'clean', 'level20', 'level40', 'level60']);
        assert.equal(r.again, 0);
        assert.deepEqual(r.kept, r.done);
        assert.deepEqual([r.cards, r.unlockedLevel, r.emoji], [18, 60, '👑🏆🏎️']);
    },

    async 'Einstellungen: Lautstärke, Vibration und Schriftgröße wirken und bleiben gespeichert'(page) {
        await page.evaluate(() => { window.buzz = 0; navigator.vibrate = () => { window.buzz += 1; return true; }; sfx.init(); });
        await page.click('#openSettingsBtn');
        await page.evaluate(() => {
            for (const [key, value] of [['musicVolume', 0], ['sfxVolume', 0.5]]) {
                const el = document.querySelector(`[data-setting="${key}"]`);
                el.value = value;
                el.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
        await page.click('[data-toggle="vibration"]');
        await page.click('[data-font="1.3"]');
        const r = await page.evaluate(() => {
            const buzz = window.buzz;
            vibrate(50);
            closeSettings();
            const gains = [sfx.musicGain.gain.value, sfx.sfxGain.gain.value];
            const saved = JSON.parse(localStorage.getItem('autoRiderLocalSaveV1')).settings;
            loadAllLocalData();
            return { silent: window.buzz === buzz, gains, saved, now: settings.fontScale, font: getComputedStyle(document.documentElement).fontSize };
        });
        assert.ok(r.silent);
        assert.equal(r.gains[0], 0);
        assert.ok(r.gains[1] > 0);
        assert.deepEqual([r.saved.musicVolume, r.saved.sfxVolume, r.saved.vibration, r.now, r.font], [0, 0.5, false, 1.3, '20.8px']);
    },

    async 'große Schrift: nichts ragt auf einem schmalen Handy aus dem Bild'(page) {
        await page.setViewportSize({ width: 360, height: 640 });
        const wide = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            settings.fontScale = 1.3; applySettings();
            const out = [];
            const check = (label) => document.querySelectorAll('button, #hud > * > *').forEach((el) => {
                const r = el.getBoundingClientRect();
                if (r.width && (r.right > 361 || r.left < -1)) out.push(`${label}: ${el.id || el.textContent.trim().slice(0, 20)} ${Math.round(r.left)}–${Math.round(r.right)}`);
            });
            for (const lang of Object.keys(TRANSLATIONS)) {
                setLanguage(lang);
                check(`${lang} Menü`);
                openSettings(); check(`${lang} Einstellungen`); closeSettings();
                currentLevel = 1; beginGameSession(false, 'survival');
                check(`${lang} Spiel`);
                returnToMainMenu();
            }
            return out;
        });
        assert.deepEqual(wide, []);
    },

    async 'ruhiges Design: Schalter wirkt sofort, bleibt gespeichert und lässt sich restlos zurücknehmen'(page) {
        const snapshot = () => page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            closeSettings();
            toggleLangMenu(false);
            redrawPreviewCanvas();
            document.querySelectorAll('[style=""]').forEach((el) => el.removeAttribute('style'));
            const look = [...document.querySelectorAll('body, body *')].map((el) => {
                const c = getComputedStyle(el);
                return [c.color, c.backgroundColor, c.backgroundImage, c.fontFamily, c.fontSize, c.fontWeight, c.borderRadius, c.padding, c.display, c.boxShadow].join('|');
            });
            return { html: document.body.innerHTML, look, title: document.title, picture: canvas.toDataURL() };
        });
        const flip = async () => {
            await page.evaluate(() => openSettings());
            await page.click('[data-toggle="calm"]');
            await page.waitForTimeout(250);
        };
        await page.evaluate(() => { openSettings(); closeSettings(); saveSettings(); });
        const before = await snapshot();
        await flip();
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('autoRiderLocalSaveV1')).settings.calm), true);
        const calm = await snapshot();
        assert.notEqual(calm.picture, before.picture);
        assert.notDeepEqual(calm.look, before.look);

        await flip();
        const after = await snapshot();
        const oldLines = before.html.split('\n');
        assert.deepEqual(after.html.split('\n').filter((line, i) => line !== oldLines[i]), []);
        assert.deepEqual(after.look, before.look);
        assert.equal(after.title, before.title);
        assert.equal(after.picture, before.picture);
        assert.equal(await page.evaluate(() => document.documentElement.className), '');

        await flip();
        await page.reload();
        await page.waitForFunction(() => document.getElementById('loadingScreen').classList.contains('hidden'));
        assert.deepEqual(await page.evaluate(() => [settings.calm, document.documentElement.className, TRANSLATIONS.de.startLevelBtn(1)]), [true, 'calm', 'Tutorial starten']);
    },

    async 'ruhiges Design: Umschalten in der Pause ändert die Anzeige, nicht die Fahrt'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            const run = () => JSON.stringify([player, leonard, road, entities, gameMode, currentLevel, combo]);
            const badge = () => [comboBadge.innerHTML, hudLevelLabel.textContent, balanceControlHint.textContent, muteIcon.innerHTML].join('|');
            unlockedLevel = 9; currentLevel = 8;
            beginGameSession();
            combo.count = 6; combo.timer = 4; player.score = 321;
            for (let i = 0; i < 40; i++) update(1 / 60);
            updateHUD();
            pauseGame();
            openSettings();
            const [run1, hud1, size1] = [run(), badge(), [view.w, view.h]];
            const press = () => document.querySelector('[data-toggle="calm"]').click();
            press();
            const [run2, hud2, size2] = [run(), badge(), [view.w, view.h]];
            press();
            return { run1, run2, run3: run(), hud1, hud2, hud3: badge(), size1, size2, state: gameState };
        });
        assert.equal(r.run1, r.run2);
        assert.equal(r.run1, r.run3);
        assert.notEqual(r.hud1, r.hud2);
        assert.equal(r.hud1, r.hud3);
        assert.deepEqual(r.size1, r.size2);
        assert.equal(r.state, 'PAUSED');
    },

    async 'ruhiges Design: in keiner Sprache Emojis, Ausrufezeichen oder überstehende Knöpfe'(page) {
        await page.setViewportSize({ width: 360, height: 640 });
        const found = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            settings.calm = true; settings.fontScale = 1.3; saveSettings(); refreshDesign();
            const out = [];
            const bad = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\uE000!！¡]|undefined|\p{Lu}{5,}/u;
            const check = (label) => {
                // Der Autoname LFA V10 und Ähnliches steht so im Shop; geprüft werden Wörter ab fünf Großbuchstaben
                document.body.innerText.split('\n').filter((line) => bad.test(line)).forEach((line) => out.push(`${label}: ${line}`));
                document.querySelectorAll('button, #hud > * > *').forEach((el) => {
                    const r = el.getBoundingClientRect();
                    if (r.width && (r.right > 361 || r.left < -1)) out.push(`${label}: ${el.id || el.textContent.trim().slice(0, 20)} ${Math.round(r.left)}–${Math.round(r.right)}`);
                });
                floatingTexts.filter((f) => bad.test(f.text)).forEach((f) => out.push(`${label}: ${f.text}`));
            };
            for (const lang of Object.keys(TRANSLATIONS)) {
                setLanguage(lang);
                const t = TRANSLATIONS[lang];
                check(`${lang} Menü`);
                openSettings(); check(`${lang} Einstellungen`); closeSettings();
                document.getElementById('openAchBtn').click(); check(`${lang} Erfolge`); closeAchievements();
                ['cars', 'skins'].forEach((tab) => {
                    document.getElementById('openShopBtn').click();
                    activeShopTab = tab; renderShopModal(); check(`${lang} Shop`);
                    closeShop();
                });
                showToast(`🏁 ${t.achUnlocked}`, `${t.ach.coins} · +5 ${t.ptsUnit}`);
                unlockedLevel = 30;
                for (const mode of ['campaign', 'survival', 'timetrial', 'daily', 'free']) {
                    currentLevel = mode === 'campaign' ? 1 : 7;
                    beginGameSession(false, mode);
                    combo.count = 9; player.shield = true; player.magnetTimer = 3; player.featherTimer = 3; road.wind = 0.8; leonard.fartBoostTimer = 2;
                    if (tutorialState.active) for (let s = 0; s < 6; s++) { advanceTutorialStep(s); check(`${lang} Tutorial ${s}`); }
                    ['burger', 'coin', 'cone', 'oil', 'beans', 'salad', 'shield', 'magnet', 'feather', 'ramp', 'puddle'].forEach((type) => {
                        player.invulnerable = 0; player.airTimer = 0; player.shield = false;
                        addEntity(type, player.x, PLAYER_Z);
                        for (let i = 0; i < 3; i++) if (gameState === 'PLAYING') update(1 / 120);
                    });
                    player.shield = true;
                    updateHUD(); check(`${lang} ${mode}`);
                    if (gameState === 'PLAYING') { pauseGame(); check(`${lang} Pause`); resumeGame(); completeLevel(); check(`${lang} Ergebnis ${mode}`); }
                    beginGameSession(false, mode);
                    triggerFall(t.fallReason('Bob', 'left'));
                    for (let i = 0; i < 90; i++) update(1 / 60);
                    check(`${lang} Game Over ${mode}`);
                    returnToMainMenu();
                }
            }
            return [...new Set(out)];
        });
        assert.deepEqual(found, []);
    },

    async 'ruhiges Design: gleiche Texte in allen Sprachen vorhanden, Start ohne Scrollen, Bob im Bild'(page) {
        const r = await page.evaluate(() => {
            const shared = ['zones', 'medals', 'levelName', 'titleHTML', 'balanceHint', 'balanceHintTouch', 'liveTutSteps', 'liveTutCounterLeft', 'liveTutCounterRight', 'trialSub', 'fallReason', 'dailySub'];
            const missing = Object.keys(TRANSLATIONS).flatMap((lang) => shared.filter((key) => !(key in CALM_TEXTS[lang])).map((key) => `${lang}.${key}`));
            const unknown = Object.keys(CALM_TEXTS).flatMap((lang) => Object.keys(CALM_TEXTS[lang]).filter((key) => !(key in LOUD_TRANSLATIONS[lang]) && !['zones', 'medals', 'levelName'].includes(key)).map((key) => `${lang}.${key}`));
            settings.calm = true; saveSettings(); refreshDesign();
            const box = document.getElementById('startBtn').getBoundingClientRect();
            return { missing, unknown, bottom: box.bottom, stage: canvas.getBoundingClientRect().bottom, top: document.querySelector('.menu-level').getBoundingClientRect().top };
        });
        assert.deepEqual([r.missing, r.unknown], [[], []]);
        assert.ok(r.bottom <= 780, `Startknopf endet bei ${r.bottom}`);
        assert.ok(Math.abs(r.stage - r.top) < 2, `Bild endet bei ${r.stage}, Menü beginnt bei ${r.top}`);
    },

    async 'Tasten lassen sich umbelegen, doppelte tauschen den Platz'(page) {
        await page.click('#openSettingsBtn');
        await page.click('[data-key="left"]');
        await page.keyboard.press('j');
        await page.click('[data-key="right"]');
        await page.keyboard.press('q');
        const r = await page.evaluate(() => {
            closeSettings();
            currentLevel = 2; beginGameSession();
            return Object.fromEntries(Object.entries(settings.keys).map(([a, k]) => [a, k.label]));
        });
        assert.deepEqual(r, { left: 'J', right: 'Q', balLeft: 'D', balRight: 'E', pause: 'P' });
        const pressed = async (key) => {
            await page.keyboard.down(key);
            const on = await page.evaluate(() => Object.keys(keys).filter((k) => keys[k]).join());
            await page.keyboard.up(key);
            return on;
        };
        assert.deepEqual([await pressed('j'), await pressed('a'), await pressed('d'), await pressed('ArrowLeft')], ['left', '', 'balLeft', 'left']);
        assert.match(await page.textContent('#cardCtrlDesc'), /J\/Q.*D\/E/);
    },

    async 'Neigungslenkung: Richtung, Totzone, Hoch- und Querformat'(page) {
        const r = await page.evaluate(() => {
            settings.tilt = true; applySettings();
            const tilt = (beta, gamma) => {
                window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta, gamma, alpha: 0 }));
                return getSteerInput();
            };
            const out = { right: tilt(30, 30), left: tilt(30, -30), dead: tilt(30, 1), land: Math.sign(getSidewaysTilt(20, -40, 90)) };
            tilt(30, 30);
            settings.tilt = false; applySettings();
            out.off = getSteerInput();
            return out;
        });
        assert.ok(r.right > 0.8 && r.left < -0.8);
        assert.deepEqual([r.dead, r.off], [0, 0]);
        assert.equal(r.land, 1);
    },

    async 'Zurück-Taste und Escape schließen zuerst das offene Fenster'(page) {
        const r = await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            const hidden = (id) => document.getElementById(id).classList.contains('hidden');
            const out = [];
            openSettings();
            out.push(handleAndroidBack(), hidden('settingsModal'));
            document.getElementById('openAchBtn').click();
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
            out.push(hidden('achModal'));
            currentLevel = 2; beginGameSession(); pauseGame();
            document.getElementById('pauseSettingsBtn').click();
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
            out.push(hidden('settingsModal'), gameState);
            return out;
        });
        assert.deepEqual(r, [true, true, true, true, 'PAUSED']);
    },

    async 'alle Sprachen, Autos, Skins und Zonen zeichnen ohne Fehler'(page) {
        await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
            const keysOf = (l) => Object.keys(TRANSLATIONS[l]).sort().join();
            for (const lang of Object.keys(TRANSLATIONS)) {
                if (keysOf(lang) !== keysOf('de')) throw new Error(`Schlüssel fehlen: ${lang}`);
                setLanguage(lang);
            }
            unlockedLevel = 60;
            const types = [...Object.keys(FOOD_STATS), 'coin', 'beans', 'cone', 'oil', 'shield', 'magnet', 'ramp', 'puddle', 'feather'];
            for (const level of [5, 15, 25, 35, 45, 55]) for (const car of SHOP_CARS) for (const skin of SHOP_SKINS) {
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
