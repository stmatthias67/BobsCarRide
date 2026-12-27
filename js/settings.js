// --- EINSTELLUNGEN: Ton, Vibration, Schrift, Neigungslenkung, Empfindlichkeit, Tasten ---
const DEFAULT_KEYS = {
    left: { code: 'KeyA', label: 'A' },
    right: { code: 'KeyD', label: 'D' },
    balLeft: { code: 'KeyQ', label: 'Q' },
    balRight: { code: 'KeyE', label: 'E' },
    pause: { code: 'KeyP', label: 'P' }
};
// Gelten zusätzlich, solange der Spieler die Taste nicht selbst vergeben hat
const EXTRA_KEYS = {
    ArrowLeft: 'left', ArrowRight: 'right', KeyY: 'balLeft', KeyZ: 'balLeft', KeyX: 'balRight', Escape: 'pause'
};
const FONT_SCALES = [1, 1.15, 1.3];

let settings = createSettings();

function createSettings() {
    return {
        calm: false,
        musicVolume: 1,
        sfxVolume: 1,
        vibration: true,
        fontScale: 1,
        tilt: false,
        steerSensitivity: 1,
        balanceSensitivity: 1,
        keys: JSON.parse(JSON.stringify(DEFAULT_KEYS))
    };
}

function loadSettings(saved) {
    settings = createSettings();
    if (saved && typeof saved === 'object') {
        const inRange = (v, min, max, fallback) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback);
        settings.calm = saved.calm === true;
        settings.musicVolume = inRange(saved.musicVolume, 0, 1, 1);
        settings.sfxVolume = inRange(saved.sfxVolume, 0, 1, 1);
        settings.vibration = saved.vibration !== false;
        settings.fontScale = FONT_SCALES.includes(saved.fontScale) ? saved.fontScale : 1;
        settings.tilt = saved.tilt === true;
        settings.steerSensitivity = inRange(saved.steerSensitivity, 0.6, 1.6, 1);
        settings.balanceSensitivity = inRange(saved.balanceSensitivity, 0.6, 1.6, 1);
        Object.keys(DEFAULT_KEYS).forEach((action) => {
            const key = (saved.keys || {})[action];
            if (key && typeof key.code === 'string' && typeof key.label === 'string') {
                settings.keys[action] = { code: key.code, label: key.label.slice(0, 8) };
            }
        });
    }
    applySettings();
}

// Die Anzeige oben hat auf schmalen Handys keinen Platz für größere Schrift:
// dort wächst sie nur so weit mit, wie die Breite es hergibt
function fitHudToScreen() {
    const room = Math.max(1, window.innerWidth / 390);
    hud.style.zoom = Math.min(1, room / settings.fontScale);
}
window.addEventListener('resize', fitHudToScreen);

function applySettings() {
    document.documentElement.style.fontSize = `${16 * settings.fontScale}px`;
    applyDesign();
    fitHudToScreen();
    sfx.applyVolumes();
    setTiltListening(settings.tilt);
    document.getElementById('btnLeftKey').textContent = isCalm() ? settings.keys.left.label : `${settings.keys.left.label} / ◀`;
    document.getElementById('btnRightKey').textContent = isCalm() ? settings.keys.right.label : `${settings.keys.right.label} / ▶`;
    document.getElementById('btnBalLeftKey').textContent = settings.keys.balLeft.label;
    document.getElementById('btnBalRightKey').textContent = settings.keys.balRight.label;
}

// --- TASTEN ---
function getActionForCode(code) {
    const own = Object.keys(settings.keys).find((action) => settings.keys[action].code === code);
    return own || EXTRA_KEYS[code] || null;
}

// Die Hilfetexte nennen die Standardtasten; nach dem Umbelegen die eigenen einsetzen
function withKeyLabels(text) {
    const shown = currentLang === 'fr'
        ? { left: 'Q', right: 'D', balLeft: 'A', balRight: 'E' }
        : { left: 'A', right: 'D', balLeft: 'Q', balRight: 'E' };
    const swap = {};
    Object.entries(shown).forEach(([action, letter]) => {
        if (settings.keys[action].code !== DEFAULT_KEYS[action].code) swap[letter] = settings.keys[action].label;
    });
    // Nur einzelne Buchstaben neben einem Schrägstrich ("A / D", "Q / ◀⚖️")
    return text.replace(/(^|[^\p{L}])([ADQE])(?=\s?\/)|(\/\s?)([ADQE])(?![\p{L}])/gu, (all, before, first, slash, second) =>
        (first ? before + (swap[first] || first) : slash + (swap[second] || second)));
}

let capturingAction = null;

window.addEventListener('keydown', (e) => {
    if (!capturingAction) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const action = capturingAction;
    capturingAction = null;
    if (e.code && e.code !== 'Escape') {
        // Ist die Taste schon vergeben, tauschen beide Aktionen ihre Tasten
        const other = Object.keys(settings.keys).find((a) => a !== action && settings.keys[a].code === e.code);
        if (other) settings.keys[other] = settings.keys[action];
        const label = e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : e.code.replace(/^(Key|Digit|Arrow)/, '');
        settings.keys[action] = { code: e.code, label: label.slice(0, 8) };
        saveSettings();
    }
    renderSettings();
}, true);

// --- NEIGUNGSLENKUNG ---
const TILT_DEADZONE = 0.05;
const TILT_FULL_LOCK = 0.36;
// Lenkwert -1 bis 1, wird zu den Tasten addiert
let tiltSteer = 0;
let tiltSeen = false;
let tiltListening = false;

// Wie stark das Gerät zur Seite geneigt ist (Sinus des Winkels), unabhängig davon,
// ob es flach liegt oder aufrecht gehalten wird
function getSidewaysTilt(beta, gamma, screenAngle) {
    const rad = Math.PI / 180;
    const x = Math.cos(beta * rad) * Math.sin(gamma * rad);
    const y = -Math.sin(beta * rad);
    return x * Math.cos(screenAngle * rad) - y * Math.sin(screenAngle * rad);
}

function onDeviceTilt(e) {
    if (e.beta === null || e.gamma === null) return;
    tiltSeen = true;
    const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const tilt = getSidewaysTilt(e.beta, e.gamma, angle);
    const beyond = Math.max(0, Math.abs(tilt) - TILT_DEADZONE);
    tiltSteer = Math.sign(tilt) * Math.min(1, beyond / (TILT_FULL_LOCK - TILT_DEADZONE));
}

function setTiltListening(on) {
    if (on === tiltListening) return;
    tiltListening = on;
    tiltSteer = 0;
    tiltSeen = false;
    if (on) window.addEventListener('deviceorientation', onDeviceTilt);
    else window.removeEventListener('deviceorientation', onDeviceTilt);
}

async function toggleTilt() {
    const turnOn = !settings.tilt;
    // iOS fragt nach einer Erlaubnis
    const Orientation = window.DeviceOrientationEvent;
    if (turnOn && Orientation && typeof Orientation.requestPermission === 'function') {
        try {
            if (await Orientation.requestPermission() !== 'granted') return;
        } catch (e) {
            return;
        }
    }
    settings.tilt = turnOn;
    saveSettings();
    renderSettings();
    if (turnOn) setTimeout(renderSettings, 1500);
}

function getSteerInput() {
    const buttons = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    return Math.max(-1, Math.min(1, buttons + tiltSteer));
}

// --- EINSTELLUNGSFENSTER ---
function saveSettings() {
    applySettings();
    applyPlayerNameToUI();
    saveAllLocalData();
}

function renderSettings() {
    const modal = document.getElementById('settingsModal');
    if (modal.classList.contains('hidden')) return;
    const t = TRANSLATIONS[currentLang];
    const body = document.getElementById('settingsBody');
    const scroll = body.scrollTop;

    const slider = (key, label, min, max) => `
        <label class="block py-2">
            <span class="flex justify-between text-sm font-bold text-white"><span>${label}</span><span class="text-yellow-400" data-value="${key}">${Math.round(settings[key] * 100)} %</span></span>
            <input type="range" data-setting="${key}" min="${min}" max="${max}" step="0.05" value="${settings[key]}" class="settings-slider w-full mt-1.5">
        </label>`;
    const toggle = (action, label, on, hint = '') => `
        <div class="flex items-center justify-between gap-3 py-2">
            <div class="min-w-0"><div class="text-sm font-bold text-white">${label}</div>${hint ? `<div class="text-xs text-gray-300">${hint}</div>` : ''}</div>
            <button type="button" role="switch" aria-checked="${on}" aria-label="${label}" data-toggle="${action}" class="shrink-0 min-w-[4.5rem] py-2 rounded-xl text-sm font-bold cursor-pointer ${on ? 'bg-emerald-500 text-gray-950' : 'bg-gray-800 text-gray-300 border border-white/20'}">${on ? t.on : t.off}</button>
        </div>`;
    const tiltHint = settings.tilt && !tiltSeen ? t.tiltNone : t.tiltInfo;

    showText(document.getElementById('settingsTitle'), `⚙️ ${t.setTitle}`);
    document.getElementById('closeSettingsBtn').textContent = t.shopCloseBtn;
    body.innerHTML = plainHTML(`
        ${toggle('calm', t.setCalm, settings.calm, t.calmInfo)}
        ${slider('musicVolume', `🎵 ${t.setMusic}`, 0, 1)}
        ${slider('sfxVolume', `🔊 ${t.setSfx}`, 0, 1)}
        ${toggle('vibration', `📳 ${t.setVibration}`, settings.vibration)}
        <div class="py-2">
            <div class="text-sm font-bold text-white mb-1.5">🔠 ${t.setFont}</div>
            <div class="grid grid-cols-3 gap-2">${FONT_SCALES.map((scale, i) => `
                <button type="button" data-font="${scale}" class="py-2 rounded-xl text-sm font-bold cursor-pointer ${settings.fontScale === scale ? 'bg-amber-500 text-gray-950' : 'bg-gray-800 text-gray-300 border border-white/20'}">${t.fontSizes[i]}</button>`).join('')}
            </div>
        </div>
        ${toggle('tilt', `📱 ${t.setTilt}`, settings.tilt, tiltHint)}
        ${slider('steerSensitivity', `↔️ ${t.setSteer}`, 0.6, 1.6)}
        ${slider('balanceSensitivity', `⚖️ ${t.setBalance}`, 0.6, 1.6)}
        <div class="py-2">
            <div class="text-sm font-bold text-white mb-1.5">⌨️ ${t.setKeys}</div>
            ${Object.keys(DEFAULT_KEYS).map((action) => `
                <div class="flex items-center justify-between gap-3 py-1">
                    <span class="text-sm text-gray-200">${t.keyNames[action]}</span>
                    <button type="button" data-key="${action}" class="min-w-[6rem] px-3 py-1.5 rounded-xl text-sm font-bold cursor-pointer border ${capturingAction === action ? 'bg-amber-500 text-gray-950 border-yellow-200' : 'bg-gray-800 text-white border-white/20'}">${capturingAction === action ? t.keyPress : escapeHTML(settings.keys[action].label)}</button>
                </div>`).join('')}
        </div>
        <button type="button" data-reset class="w-full mt-1 py-2 rounded-xl bg-gray-800 border border-white/20 text-sm font-bold text-gray-200 cursor-pointer">↩️ ${t.setReset}</button>`);
    body.scrollTop = scroll;
}

document.getElementById('settingsBody').addEventListener('input', (e) => {
    const key = e.target.dataset.setting;
    if (!key) return;
    settings[key] = Number(e.target.value);
    document.querySelector(`[data-value="${key}"]`).textContent = `${Math.round(settings[key] * 100)} %`;
    sfx.applyVolumes();
    scheduleSave();
});

// Kurze Hörprobe nach dem Loslassen
document.getElementById('settingsBody').addEventListener('change', (e) => {
    if (e.target.dataset.setting === 'sfxVolume') sfx.playCoin();
});

document.getElementById('settingsBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const { toggle, font, key } = btn.dataset;
    if (toggle === 'tilt') {
        toggleTilt();
        return;
    }
    if (toggle === 'calm') {
        settings.calm = !settings.calm;
    } else if (toggle === 'vibration') {
        settings.vibration = !settings.vibration;
        vibrate(60);
    } else if (font) {
        settings.fontScale = Number(font);
    } else if (key) {
        capturingAction = capturingAction === key ? null : key;
        renderSettings();
        return;
    } else if ('reset' in btn.dataset) {
        // Das Design ist keine Feineinstellung und bleibt beim Zurücksetzen, wie es ist
        settings = Object.assign(createSettings(), { calm: settings.calm });
    }
    sfx.playClick(640);
    saveSettings();
    renderSettings();
    if (toggle === 'calm') refreshDesign();
});

function openSettings() {
    document.getElementById('settingsModal').classList.remove('hidden');
    renderSettings();
}

function closeSettings() {
    capturingAction = null;
    document.getElementById('settingsModal').classList.add('hidden');
}
