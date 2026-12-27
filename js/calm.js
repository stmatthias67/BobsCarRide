// --- RUHIGES DESIGN ---
// Ein Schalter in den Einstellungen (settings.calm). Drei Dinge hängen daran:
//   1. die Klasse "calm" am <html>-Element: css/calm.css
//   2. die Texttabelle: TRANSLATIONS zeigt entweder auf die normalen oder auf die ruhigen Texte
//   3. isCalm() im Zeichen-Code: Farben von Himmel, Straße und Landschaft
// Beim Ausschalten kommen Klasse, Texte und Farben unverändert zurück.
// Gestaltungsregeln nach "unslop" von Damir Sokolovsky (@heydamir), CC BY 4.0.
function isCalm() {
    return settings.calm;
}

// Linien-Symbole aus Lucide (ISC-Lizenz, siehe fonts/LICENSE-Lucide.txt)
const CALM_ICONS = {
    'flag': '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    'hamburger': '<path d="M12 16H4a2 2 0 1 1 0-4h16a2 2 0 1 1 0 4h-4.25"/><path d="M5 12a2 2 0 0 1-2-2 9 7 0 0 1 18 0 2 2 0 0 1-2 2"/><path d="M5 16a2 2 0 0 0-2 2 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 2 2 0 0 0-2-2"/><path d="m6.67 12 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2"/>',
    'flame': '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
    'magnet': '<path d="m12 15 4 4"/><path d="M2.352 10.648a1.205 1.205 0 0 0 0 1.704l2.296 2.296a1.205 1.205 0 0 0 1.704 0l6.029-6.029a1 1 0 1 1 3 3l-6.029 6.029a1.205 1.205 0 0 0 0 1.704l2.296 2.296a1.205 1.205 0 0 0 1.704 0l6.365-6.367A1 1 0 0 0 8.716 4.282z"/><path d="m5 8 4 4"/>',
    'feather': '<path d="M14.086 18.412A2 2 0 0 1 12.67 19H5v-7.672a2 2 0 0 1 .586-1.414L11.75 3.75a6 6 0 1 1 8.49 8.49z"/><path d="M16 8 2 22"/><path d="M17.488 15H9"/>',
    'zap': '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    'wind': '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    'heart': '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'rotate-cw': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    'volume-x': '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>',
    'pause': '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    'infinity': '<path d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8"/>',
};

// Emojis, die auch im ruhigen Design etwas bedeuten; alle anderen fallen weg
const EMOJI_TO_ICON = {
    '🏁': 'flag', '🍔': 'hamburger', '🔥': 'flame', '🧲': 'magnet', '🪶': 'feather', '⚡': 'zap', '💨': 'wind',
    '❤': 'heart', '🖤': 'heart', '✅': 'check', '🔒': 'lock', '🛡': 'shield', '◀': 'chevron-left', '▶': 'chevron-right',
    '🔊': 'volume-2', '🔇': 'volume-x'
};
const MEDAL_EMOJIS = ['🥇', '🥈', '🥉'];
const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2194}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}][\uFE0F\u200D]*/gu;

function calmIcon(name, extraClass = '') {
    return `<svg class="ico ${extraClass}" viewBox="0 0 24 24" aria-hidden="true">${CALM_ICONS[name]}</svg>`;
}

// Trenner zwischen zwei Angaben, passend zur Schrift
function calmComma() {
    return { ja: '、', zh: '，' }[currentLang] || ', ';
}

// Räumt auf, was das Entfernen von Emojis hinterlässt
function tidyText(text) {
    return text.replace(/\(\s*\)/g, '').replace(/\s*[•·]\s*/g, calmComma()).replace(/ {2,}/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
}

function medalWord(emoji) {
    return TRANSLATIONS[currentLang].medals[MEDAL_EMOJIS.indexOf(emoji)];
}

// „Die Striche sind links. Drücke Q /“: Auf dem Handy genügt der erste Satz, der Schrägstrich
// ist nur die Stelle, an der withKeyLabels die belegte Taste einsetzt
function calmKeyHint(text) {
    if (isTouchDevice && text.includes('/')) return text.split(/[.。]/)[0];
    return text.replace(/ \/ ?/, '');
}

// Reiner Text, z. B. für das Canvas
function uiText(text) {
    const value = String(text);
    if (!isCalm()) return value;
    return tidyText(value.replace(EMOJI_PATTERN, (emoji) => (MEDAL_EMOJIS.includes(emoji) ? `${medalWord(emoji)} ` : '')));
}

// HTML-Vorlagen: Emojis werden zu Symbolen oder verschwinden
function uiHTML(html) {
    if (!isCalm()) return html;
    return html.replace(EMOJI_PATTERN, (emoji) => {
        if (MEDAL_EMOJIS.includes(emoji)) return `${medalWord(emoji)} `;
        const name = EMOJI_TO_ICON[emoji.replace(/[\uFE0F\u200D]/g, '')];
        return name ? calmIcon(name, emoji.startsWith('🖤') ? 'ico-off' : name === 'heart' ? 'ico-on' : '') : '';
    });
}

// Vorlagen, in denen die Beschriftung allein genügt
function plainHTML(html) {
    return isCalm() ? html.replace(EMOJI_PATTERN, '') : html;
}

// Ersatz für el.textContent = …, wenn der Text Emojis enthalten kann
function showText(el, text) {
    const value = String(text);
    if (isCalm()) el.innerHTML = uiHTML(escapeHTML(tidyText(value)));
    else el.textContent = value;
}

// --- RUHIGE TEXTE ---
// Platzhalter für Spielernamen: So bleibt „Bob“ beim Umwandeln von Großbuchstaben unberührt
const NAME_MARK = '\uE000';
const CALM_LABELS = ['nameLabel', 'difficultyLabel', 'lcScore', 'lcWeight', 'lcNext', 'finalScore', 'finalDist', 'finalWeight',
    'finalRecord', 'walletLabel', 'hudWeight', 'codeInvalid', 'tutBtn', 'cardSnackTitle', 'cardBeanTitle', 'cardPowerTitle', 'cardRoadTitle'];
const TITLE_CASE_LANGS = ['en', 'es', 'fr', 'it'];

function calmString(text, lang, isLabel) {
    let s = tidyText(text.replace(EMOJI_PATTERN, ''));
    if (/^(OK|ОК)$/.test(s)) return s;
    // Was klein anfängt („noch keine Zeit“), steht mitten im Satz und bleibt klein
    const startsSmall = /^[^\p{L}\uE000]*\p{Ll}/u.test(s);
    const letters = s.replace(/[^\p{L}]/gu, '').replace(/\uE000/g, '');
    if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
        s = s.toLowerCase();
    } else {
        s = s.replace(/\p{Lu}{2,}/gu, (word, offset) => (offset === 0 ? word[0] + word.slice(1).toLowerCase() : word.toLowerCase()));
        if (isLabel && TITLE_CASE_LANGS.includes(lang)) s = s.toLowerCase();
    }
    const cjk = lang === 'ja' || lang === 'zh';
    const stop = cjk ? '。' : '.';
    // Hinter 、・和 stand ein Emoji, übrig bleibt ein Leerzeichen, das dort nicht hingehört
    if (cjk) s = s.replace(/([、・和]) +/g, '$1');
    s = s.replace(/¡/g, '').replace(/\s*[!！]+(?=\s*[^\s!！])/g, stop);
    // Ein Ausrufezeichen am Ende wird nur dann zum Punkt, wenn davor schon ein ganzer Satz steht
    s = s.replace(/\s*[!！]+$/, /[.。]\s*\S/.test(s) ? stop : '').replace(/\s*(\.{3}|…|[:：])$/, '');
    if (startsSmall) return s;
    return s.replace(/^([^\p{L}\uE000]*)(\p{Ll})/u, (all, before, letter) => (/\d/.test(before) ? all : before + letter.toUpperCase()));
}

function toCalmValue(value, lang, isLabel) {
    if (typeof value === 'string') return calmString(value, lang, isLabel);
    if (Array.isArray(value)) return value.map((v) => toCalmValue(v, lang, false));
    if (typeof value === 'function') {
        return (first, ...rest) => {
            const named = typeof first === 'string';
            const text = calmString(value(named ? NAME_MARK : first, ...rest), lang, isLabel);
            return named ? text.split(NAME_MARK).join(first) : text;
        };
    }
    const table = {};
    Object.keys(value).forEach((key) => { table[key] = toCalmValue(value[key], lang, false); });
    return table;
}

function toCalmTable(lang) {
    const source = LOUD_TRANSLATIONS[lang];
    const table = {};
    Object.keys(source).forEach((key) => {
        table[key] = key in CALM_TEXTS[lang] ? CALM_TEXTS[lang][key] : toCalmValue(source[key], lang, CALM_LABELS.includes(key));
    });
    return Object.assign(table, CALM_TEXTS[lang]);
}

const LOUD_TRANSLATIONS = Object.assign({}, TRANSLATIONS);
const CALM_TRANSLATIONS = {};

// --- UMSCHALTEN ---
// Feste Symbole im HTML: data-ico nennt das Linien-Symbol, das Emoji bleibt als Original gemerkt
function applyStaticIcons() {
    document.querySelectorAll('[data-ico]').forEach((el) => {
        if (el._loud === undefined) el._loud = el.textContent;
        if (isCalm()) el.innerHTML = calmIcon(el.dataset.ico);
        else el.textContent = el._loud;
    });
}

function applyDesign() {
    const calm = isCalm();
    document.documentElement.classList.toggle('calm', calm);
    Object.keys(LOUD_TRANSLATIONS).forEach((lang) => {
        if (calm && !CALM_TRANSLATIONS[lang]) CALM_TRANSLATIONS[lang] = toCalmTable(lang);
        TRANSLATIONS[lang] = calm ? CALM_TRANSLATIONS[lang] : LOUD_TRANSLATIONS[lang];
    });
    document.querySelector('meta[name="theme-color"]').content = calm ? '#161718' : '#111827';
    applyStaticIcons();
    updateMuteIcon();
    gradientCache.clear();
}

// Nach dem Umlegen des Schalters: alles neu beschriften und zeichnen, auch mitten in der Pause
function refreshDesign() {
    if (gameState === 'START') {
        redrawPreviewCanvas();
        return;
    }
    showGoal();
    updateHUD();
    renderFrame();
}

// --- STARTMENÜ: Bob groß auf seinem Auto ---
// Hoch: Bild oben, Menü darunter. Quer auf dem Handy: Bild links, Menü rechts.
function getStageSize(w, h) {
    if (!isCalm() || gameState !== 'START') return null;
    if (w >= 640 && h < 560) return { w: Math.round(w * 0.42), h, side: true };
    return { w, h: Math.round(Math.max(220, Math.min(400, h * 0.4))), side: false };
}

function applyStage(stage) {
    const wrapper = document.getElementById('game-wrapper');
    wrapper.classList.toggle('stage-side', Boolean(stage && stage.side));
    wrapper.style.setProperty('--stage-w', stage ? `${stage.w}px` : '');
    wrapper.style.setProperty('--stage-h', stage ? `${stage.h}px` : '');
    canvas.style.width = stage ? `${stage.w}px` : '';
    canvas.style.height = stage ? `${stage.h}px` : '';
}

// --- SHOP: echte Vorschaubilder statt Emoji ---
// Zeichnet Auto und Fahrer mit dem Spiel-Code auf das große Canvas und kopiert den Ausschnitt
function drawShopThumb(target, carId, skinId) {
    const kept = [selectedCarId, selectedSkinId, view.carScale];
    selectedCarId = carId;
    selectedSkinId = skinId;
    view.carScale = 0.8;
    ctx.clearRect(0, 0, view.w, view.h);
    drawCarAndLeonard();
    [selectedCarId, selectedSkinId, view.carScale] = kept;
    const carX = getRoadXAtZ(PLAYER_Z, 0);
    const carY = getScreenYAtZ(PLAYER_Z);
    const box = activeShopTab === 'cars' ? { w: 190, h: 142.5, up: 116 } : { w: 124, h: 93, up: 118 };
    const s = renderScale;
    const out = target.getContext('2d');
    out.clearRect(0, 0, target.width, target.height);
    out.drawImage(canvas, (carX - box.w / 2) * s, (carY - box.up) * s, box.w * s, box.h * s, 0, 0, target.width, target.height);
}

function drawShopThumbs() {
    if (!isCalm() || gameState !== 'START') return;
    document.querySelectorAll('#shopItemsContainer canvas').forEach((el) => {
        drawShopThumb(el, el.dataset.car || selectedCarId, el.dataset.skin || selectedSkinId);
    });
    renderFrame();
}

// --- FARBEN DER LANDSCHAFT ---
const CALM_THEMES = {
    coast: { sky: ['#6c96a6', '#9ebcc2', '#dbe3dc'], sun: '#f4ecd0', hills: '#6d877d', ground: ['#7d8f68', '#66795a'], side: '#7ba3ad' },
    desert: { sky: ['#a58f73', '#cbb491', '#ebdfc3'], sun: '#f7eccb', hills: '#a08466', ground: ['#c4aa7e', '#a98d64'], side: '#b69a70' },
    volcano: { sky: ['#2e2726', '#5c3f38', '#b0705a'], sun: '#e8c3a4', hills: '#322e2d', ground: ['#3b3735', '#2b2827'], side: '#684438' },
    night: { sky: ['#12151b', '#232a36', '#434d5e'], sun: '#e4e6e4', hills: '#1b2028', ground: ['#28342f', '#1d2623'], side: '#2c3d4c' },
    winter: { sky: ['#7f8d97', '#abb6bc', '#dfe4e4'], sun: '#f6f4ec', hills: '#bfc8cc', ground: ['#dde2e3', '#eceeee'], side: '#a9bfc9' },
    dunes: { sky: ['#181b27', '#393851', '#83636b'], sun: '#ecdcc6', hills: '#4a4250', ground: ['#735e59', '#55464d'], side: '#614f58' }
};
const toneCache = {};

// Nimmt einer Landschaftsfarbe die Hälfte ihrer Sättigung
function tone(hex) {
    if (!isCalm()) return hex;
    if (!toneCache[hex]) {
        const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
        toneCache[hex] = `rgb(${rgb.map((c) => Math.round(grey + (c - grey) * 0.5)).join(', ')})`;
    }
    return toneCache[hex];
}
