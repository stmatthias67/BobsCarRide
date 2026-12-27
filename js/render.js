// --- CANVAS-GRÖSSE & AUFLÖSUNG ---
// Gezeichnet wird in CSS-Pixeln (view.w/view.h); die Transformation rechnet auf Gerätepixel um.
// carScale: fester Maßstab für Auto und Fahrer (ruhiges Startmenü, Shop-Bilder), sonst 0
const view = { w: 0, h: 0, carScale: 0 };
const MAX_RENDER_SCALE = 2;
let renderScale = Math.max(1, Math.min(MAX_RENDER_SCALE, window.devicePixelRatio || 1));
let slowFrames = 0;

function resizeCanvas() {
    const wrapper = document.getElementById('game-wrapper');
    view.w = wrapper.clientWidth || window.innerWidth;
    view.h = wrapper.clientHeight || window.innerHeight;
    const stage = getStageSize(view.w, view.h);
    applyStage(stage);
    view.carScale = 0;
    if (stage) {
        view.w = stage.w;
        view.h = stage.h;
        view.carScale = Math.min(1.5, view.w / 300, view.h / 260);
    }
    const pxW = Math.round(view.w * renderScale);
    const pxH = Math.round(view.h * renderScale);
    if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
    }
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    gradientCache.clear();
}

// Schafft das Gerät dauerhaft keine 40 Bilder/s, wird die Auflösung stufenweise gesenkt
function adaptRenderScale(frameMs) {
    slowFrames = frameMs > 25 && frameMs < 250 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames < 90 || renderScale <= 1) return;
    slowFrames = 0;
    renderScale = Math.max(1, renderScale - 0.5);
    resizeCanvas();
}

// roundRect fehlt in älteren Android-WebViews (vor Chrome 99)
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radius) {
        const r = Math.min(Math.abs(radius) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
        this.moveTo(x + r, y);
        this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r);
        this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r);
        this.closePath();
    };
}

// --- PROJEKTION ---
function getScreenYAtZ(z) {
    const horizonY = view.h * road.horizonRatio;
    return horizonY + Math.pow(z, 1.35) * (view.h - horizonY);
}

function getRoadCenterXAtZ(z) {
    return view.w * 0.5 + road.curve * Math.pow(Math.max(0, 1 - z), 2.2) * (view.w * 0.42);
}

function getRoadHalfWidthAtZ(z) {
    const minHalfW = view.w * 0.045;
    const maxHalfW = view.w * 0.46;
    return minHalfW + Math.pow(z, 1.15) * (maxHalfW - minHalfW);
}

function getRoadXAtZ(z, laneOffset) {
    return getRoadCenterXAtZ(z) + laneOffset * getRoadHalfWidthAtZ(z);
}

// --- ZEICHEN-FUNKTIONEN ---
const ZONE_THEMES = {
    coast: {
        sky: ['#0284c7', '#38bdf8', '#bae6fd'],
        sun: ['#fef08a', 'rgba(253, 224, 71, 0.6)', 'rgba(253, 224, 71, 0)'],
        hills: '#0d9488', ground: ['#16a34a', '#15803d'], side: '#0ea5e9'
    },
    desert: {
        sky: ['#d97706', '#f59e0b', '#fde68a'],
        sun: ['#fef08a', 'rgba(253, 224, 71, 0.6)', 'rgba(253, 224, 71, 0)'],
        hills: '#b45309', ground: ['#eab308', '#ca8a04'], side: '#d97706'
    },
    volcano: {
        sky: ['#450a0a', '#991b1b', '#f97316'],
        sun: ['#fed7aa', 'rgba(249, 115, 22, 0.65)', 'rgba(249, 115, 22, 0)'],
        hills: '#292524', ground: ['#292524', '#1c1917'], side: '#ea580c'
    },
    night: {
        sky: ['#020617', '#1e1b4b', '#4c1d95'],
        sun: ['#f8fafc', 'rgba(226, 232, 240, 0.45)', 'rgba(226, 232, 240, 0)'],
        hills: '#0f172a', ground: ['#064e3b', '#022c22'], side: '#1d4ed8'
    },
    winter: {
        sky: ['#64748b', '#94a3b8', '#e2e8f0'],
        sun: ['#ffffff', 'rgba(255, 255, 255, 0.5)', 'rgba(255, 255, 255, 0)'],
        hills: '#cbd5e1', ground: ['#e2e8f0', '#f8fafc'], side: '#7dd3fc'
    },
    dunes: {
        sky: ['#0b1026', '#312e81', '#9d4e6c'],
        sun: ['#fff7ed', 'rgba(254, 215, 170, 0.4)', 'rgba(254, 215, 170, 0)'],
        hills: '#4c3a5e', ground: ['#7c5a5a', '#59405a'], side: '#6b4a5f'
    }
};

// Verläufe hängen nur von Zone/Auto und Größe ab: einmal bauen statt in jedem Frame
const gradientCache = new Map();

function cachedGradient(key, build) {
    let gradient = gradientCache.get(key);
    if (!gradient) {
        gradient = build();
        gradientCache.set(key, gradient);
    }
    return gradient;
}

function addStops(gradient, stops) {
    stops.forEach(([pos, color]) => gradient.addColorStop(pos, color));
    return gradient;
}

const STARS = Array.from({ length: 40 }, (_, i) => ({
    x: (i * 0.75488) % 1,
    y: ((i * 0.56984) % 1) * 0.75,
    r: 0.6 + (i % 3) * 0.4
}));

function drawBackground() {
    const w = view.w;
    const h = view.h;
    const horizonY = h * road.horizonRatio;
    const zone = activeLevelCfg.zone;
    const theme = (isCalm() ? CALM_THEMES : ZONE_THEMES)[zone];

    ctx.fillStyle = cachedGradient(`sky-${zone}`, () => addStops(ctx.createLinearGradient(0, 0, 0, horizonY),
        [[0, theme.sky[0]], [0.6, theme.sky[1]], [1, theme.sky[2]]]));
    ctx.fillRect(0, 0, w, horizonY + 1);

    if (zone === 'night' || zone === 'dunes') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
        ctx.beginPath();
        for (const star of STARS) {
            ctx.moveTo(star.x * w + star.r, star.y * horizonY);
            ctx.arc(star.x * w, star.y * horizonY, star.r, 0, Math.PI * 2);
        }
        ctx.fill();
    }

    if (isCalm()) {
        // Flache Scheibe, halb hinter den Hügeln und damit frei von der Anzeige oben.
        // Im Startmenü ist dort kein Platz: da steht Bob.
        if (gameState !== 'START') {
            ctx.fillStyle = theme.sun;
            ctx.beginPath();
            ctx.arc(w * 0.8 - road.curve * 40, horizonY * 0.8, 24, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        ctx.save();
        ctx.translate(w * 0.78 - road.curve * 40, horizonY * 0.35);
        ctx.fillStyle = cachedGradient(`sun-${zone}`, () => addStops(ctx.createRadialGradient(0, 0, 10, 0, 0, 70),
            [[0, theme.sun[0]], [0.4, theme.sun[1]], [1, theme.sun[2]]]));
        ctx.beginPath();
        ctx.arc(0, 0, 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.fillStyle = theme.hills;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x < w + 40; x += 40) {
        const shifted = x + road.curve * 120;
        const hillH = Math.sin(shifted * 0.008) * 28 + Math.cos(shifted * 0.015) * 18 + 38;
        ctx.lineTo(x, horizonY - Math.max(0, hillH));
    }
    ctx.lineTo(w + 40, horizonY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cachedGradient(`ground-${zone}`, () => addStops(ctx.createLinearGradient(0, horizonY, 0, h),
        [[0, theme.ground[0]], [1, theme.ground[1]]]));
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.fillStyle = theme.side;
    ctx.beginPath();
    ctx.moveTo(w * 0.55 + road.curve * 80, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.85, h);
    ctx.closePath();
    ctx.fill();
}

const ROAD_STEPS = 36;
// Länge eines hellen + dunklen Streifens in Tiefen-Einheiten
const STRIPE_PERIOD = 1 / 9;

// Hängt ein Viereck zwischen zwei Tiefen an den aktuellen Pfad; from/to in halben Straßenbreiten
function addRoadQuad(z1, z2, from, to) {
    const cx1 = getRoadCenterXAtZ(z1);
    const cx2 = getRoadCenterXAtZ(z2);
    const hw1 = getRoadHalfWidthAtZ(z1);
    const hw2 = getRoadHalfWidthAtZ(z2);
    const y1 = getScreenYAtZ(z1);
    const y2 = getScreenYAtZ(z2) + 0.5;
    ctx.moveTo(cx1 + hw1 * from, y1);
    ctx.lineTo(cx1 + hw1 * to, y1);
    ctx.lineTo(cx2 + hw2 * to, y2);
    ctx.lineTo(cx2 + hw2 * from, y2);
    ctx.closePath();
}

function fillRoadBand(color, segments, from, to) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [z1, z2] of segments) addRoadQuad(z1, z2, from, to);
    ctx.fill();
}

// Die Streifen wandern mit exakt demselben Tempo wie die Objekte auf den Spieler zu
function drawRoad() {
    const full = [];
    for (let i = 0; i < ROAD_STEPS; i++) full.push([i / ROAD_STEPS, (i + 1) / ROAD_STEPS]);

    const half = STRIPE_PERIOD / 2;
    const phase = (road.roadOffset * WORLD_Z_PER_UNIT) % STRIPE_PERIOD;
    const stripes = [];
    for (let z = phase - STRIPE_PERIOD; z < 1; z += STRIPE_PERIOD) {
        // Zweiteilen, damit die Streifen der Kurve folgen
        for (const [a, b] of [[z, z + half / 2], [z + half / 2, z + half]]) {
            const z1 = Math.max(0, a);
            const z2 = Math.min(1, b);
            if (z2 > z1) stripes.push([z1, z2]);
        }
    }

    if (isCalm()) {
        // Asphalt mit Randlinien und Mittelstrich statt rot-weißer Rennstrecke
        fillRoadBand('#515355', full, -1.08, 1.08);
        fillRoadBand('#494b4d', stripes, -1.08, 1.08);
        fillRoadBand('#434547', full, -1, 1);
        fillRoadBand('#3f4143', stripes, -1, 1);
        fillRoadBand('#dedbd1', full, -0.965, -0.94);
        fillRoadBand('#dedbd1', full, 0.94, 0.965);
        fillRoadBand('#dedbd1', stripes, -0.02, 0.02);
        return;
    }
    fillRoadBand('#ffffff', full, -1.08, 1.08);
    fillRoadBand('#ef4444', stripes, -1.08, 1.08);
    fillRoadBand('#4b5563', full, -1, 1);
    fillRoadBand('#414b5a', stripes, -1, 1);
    fillRoadBand('rgba(255, 255, 255, 0.85)', stripes, -0.025, 0.025);
}

function drawSceneryAndEntities() {
    const renderList = scenery.concat(entities).sort((a, b) => a.z - b.z);
    const zone = activeLevelCfg.zone;

    for (const item of renderList) {
        const z = item.z;
        if (z <= 0.01) continue;
        const scale = Math.pow(z, 1.25) * (view.w / 650);
        const y = getScreenYAtZ(z);

        if (item.side) {
            const x = getRoadXAtZ(z, item.side * item.offset);
            if (item.type === 'tall') TALL_SCENERY[zone](x, y, scale);
            else LOW_SCENERY[zone](x, y, scale);
        } else {
            drawEntity(getRoadXAtZ(z, item.lane), y, scale, item.type);
        }
    }
}

function drawPalmTree(x, y, scale) {
    const trunkH = 110 * scale;
    const trunkW = 10 * scale;
    if (trunkH < 3) return;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tone('#78350f');
    ctx.beginPath();
    ctx.moveTo(-trunkW * 0.6, 0);
    ctx.quadraticCurveTo(trunkW * 0.5, -trunkH * 0.5, -trunkW * 0.2, -trunkH);
    ctx.lineTo(trunkW * 0.4, -trunkH);
    ctx.quadraticCurveTo(trunkW * 1.1, -trunkH * 0.5, trunkW * 0.6, 0);
    ctx.closePath();
    ctx.fill();

    ctx.translate(0, -trunkH);
    ctx.fillStyle = tone('#15803d');
    for (let a = 0; a < 5; a++) {
        const angle = (a / 5) * Math.PI * 2 + 0.3;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(24 * scale, 0, 26 * scale, 7 * scale, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

function drawBush(x, y, scale) {
    const r = 18 * scale;
    if (r < 2) return;
    ctx.fillStyle = tone('#166534');
    ctx.beginPath();
    ctx.arc(x, y - r * 0.6, r, 0, Math.PI * 2);
    ctx.arc(x - r * 0.8, y - r * 0.4, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x + r * 0.8, y - r * 0.4, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
}

function drawCactus(x, y, scale) {
    const h = 78 * scale;
    if (h < 3) return;
    const w = 15 * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y, 20 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tone('#3f7d2b');
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, w / 2);
    ctx.roundRect(x - w * 1.9, y - h * 0.58, w * 1.7, w * 0.75, w * 0.35);
    ctx.roundRect(x - w * 1.9, y - h * 0.82, w * 0.75, h * 0.34, w * 0.37);
    ctx.roundRect(x + w * 0.2, y - h * 0.44, w * 1.7, w * 0.75, w * 0.35);
    ctx.roundRect(x + w * 1.15, y - h * 0.7, w * 0.75, h * 0.36, w * 0.37);
    ctx.fill();
}

function drawRock(x, y, scale, body, glow) {
    const r = 20 * scale;
    if (r < 2) return;
    ctx.fillStyle = tone(body);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.2, y);
    ctx.lineTo(x - r * 0.8, y - r * 0.8);
    ctx.lineTo(x - r * 0.1, y - r * 1.1);
    ctx.lineTo(x + r * 0.7, y - r * 0.7);
    ctx.lineTo(x + r * 1.2, y);
    ctx.closePath();
    ctx.fill();
    if (glow) {
        ctx.strokeStyle = tone(glow);
        ctx.lineWidth = Math.max(1, 2.5 * scale);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.5, y - r * 0.15);
        ctx.lineTo(x - r * 0.1, y - r * 0.55);
        ctx.lineTo(x + r * 0.35, y - r * 0.25);
        ctx.stroke();
    }
}

function drawVolcanoCone(x, y, scale) {
    const h = 92 * scale;
    if (h < 3) return;
    const w = 50 * scale;
    ctx.fillStyle = tone('#44403c');
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x - w * 0.28, y - h);
    ctx.lineTo(x + w * 0.28, y - h);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = tone('#f97316');
    ctx.beginPath();
    ctx.moveTo(x - w * 0.28, y - h);
    ctx.lineTo(x + w * 0.28, y - h);
    ctx.lineTo(x + w * 0.2, y - h * 0.55);
    ctx.lineTo(x + w * 0.02, y - h * 0.8);
    ctx.lineTo(x - w * 0.18, y - h * 0.42);
    ctx.closePath();
    ctx.fill();
}

function drawStreetLamp(x, y, scale) {
    const h = 120 * scale;
    if (h < 3) return;
    const arm = (x < view.w / 2 ? 1 : -1) * 24 * scale;
    ctx.strokeStyle = tone('#94a3b8');
    ctx.lineWidth = Math.max(1, 5 * scale);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h);
    ctx.lineTo(x + arm, y - h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
    ctx.beginPath();
    ctx.arc(x + arm, y - h + 5 * scale, 24 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone('#fef9c3');
    ctx.beginPath();
    ctx.arc(x + arm, y - h + 5 * scale, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
}

function drawSnowyFir(x, y, scale) {
    const h = 112 * scale;
    if (h < 3) return;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y, 26 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone('#5b3a1e');
    ctx.fillRect(x - 5 * scale, y - 16 * scale, 10 * scale, 16 * scale);
    for (let i = 0; i < 3; i++) {
        const base = y - 12 * scale - i * h * 0.26;
        const halfW = (36 - i * 9) * scale;
        const top = base - h * 0.4;
        ctx.fillStyle = tone('#166534');
        ctx.beginPath();
        ctx.moveTo(x - halfW, base);
        ctx.lineTo(x, top);
        ctx.lineTo(x + halfW, base);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = tone('#f8fafc');
        ctx.beginPath();
        ctx.moveTo(x - halfW * 0.5, top + h * 0.2);
        ctx.lineTo(x, top);
        ctx.lineTo(x + halfW * 0.5, top + h * 0.2);
        ctx.lineTo(x + halfW * 0.15, top + h * 0.15);
        ctx.lineTo(x - halfW * 0.2, top + h * 0.22);
        ctx.closePath();
        ctx.fill();
    }
}

function drawSnowman(x, y, scale) {
    const r = 15 * scale;
    if (r < 2) return;
    ctx.fillStyle = tone('#ffffff');
    ctx.strokeStyle = tone('#94a3b8');
    ctx.lineWidth = Math.max(0.5, 1.2 * scale);
    [[0.9, 1], [2.3, 0.72], [3.35, 0.5]].forEach(([up, size]) => {
        ctx.beginPath();
        ctx.arc(x, y - r * up, r * size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });
    ctx.fillStyle = tone('#f97316');
    ctx.fillRect(x, y - r * 3.4, r * 0.55, r * 0.16);
    ctx.fillStyle = tone('#1e293b');
    ctx.fillRect(x - r * 0.55, y - r * 3.85, r * 1.1, r * 0.16);
    ctx.fillRect(x - r * 0.35, y - r * 4.4, r * 0.7, r * 0.6);
}

function drawDesertTent(x, y, scale) {
    const w = 46 * scale;
    if (w < 4) return;
    ctx.fillStyle = 'rgba(253, 186, 116, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y - w * 0.4, w * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone('#b45309');
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x, y - w * 1.25);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = tone('#fde68a');
    ctx.beginPath();
    ctx.moveTo(x - w * 0.32, y);
    ctx.lineTo(x, y - w * 0.85);
    ctx.lineTo(x + w * 0.32, y);
    ctx.closePath();
    ctx.fill();
}

const TALL_SCENERY = { coast: drawPalmTree, desert: drawCactus, volcano: drawVolcanoCone, night: drawStreetLamp, winter: drawSnowyFir, dunes: drawCactus };
const LOW_SCENERY = {
    coast: drawBush,
    desert: (x, y, scale) => drawRock(x, y, scale, '#92400e'),
    volcano: (x, y, scale) => drawRock(x, y, scale, '#0c0a09', '#f97316'),
    night: drawBush,
    winter: drawSnowman,
    dunes: drawDesertTent
};

function drawEntity(x, y, scale, type) {
    const size = 34 * scale;
    if (size < 4) return;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.75, size * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    if (type === 'cone') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-size * 0.45, 0);
        ctx.lineTo(-size * 0.12, -size * 1.1);
        ctx.lineTo(size * 0.12, -size * 1.1);
        ctx.lineTo(size * 0.45, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-size * 0.32, -size * 0.35);
        ctx.lineTo(-size * 0.22, -size * 0.65);
        ctx.lineTo(size * 0.22, -size * 0.65);
        ctx.lineTo(size * 0.32, -size * 0.35);
        ctx.closePath();
        ctx.fill();
    } else if (type === 'oil') {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.ellipse(0, -2 * scale, size * 0.85, size * 0.35, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();
    } else if (type === 'puddle') {
        const icy = activeLevelCfg.zone === 'winter';
        ctx.fillStyle = icy ? '#bae6fd' : '#0ea5e9';
        ctx.beginPath();
        ctx.ellipse(0, -1 * scale, size * 1.05, size * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(size * 0.5, -4 * scale, size * 0.55, size * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = icy ? '#f8fafc' : '#bae6fd';
        ctx.lineWidth = Math.max(1, 2.5 * scale);
        ctx.beginPath();
        ctx.ellipse(-size * 0.2, -2 * scale, size * 0.45, size * 0.14, 0, Math.PI, Math.PI * 1.8);
        ctx.stroke();
    } else if (type === 'ramp') {
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        ctx.moveTo(-size * 0.95, size * 0.15);
        ctx.lineTo(-size * 0.8, -size * 0.75);
        ctx.lineTo(size * 0.8, -size * 0.75);
        ctx.lineTo(size * 0.95, size * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-size * 0.8, -size * 0.85, size * 1.6, size * 0.14);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = Math.max(1.5, size * 0.13);
        ctx.beginPath();
        for (const up of [-0.05, -0.38]) {
            ctx.moveTo(-size * 0.4, size * up);
            ctx.lineTo(0, size * (up - 0.24));
            ctx.lineTo(size * 0.4, size * up);
        }
        ctx.stroke();
    } else if (type === 'feather') {
        ctx.translate(0, -size * 0.7 + Math.sin(animTime * 0.006) * 7 * scale);
        ctx.fillStyle = 'rgba(192, 132, 252, 0.42)';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2.5 * scale);
        ctx.stroke();
        ctx.rotate(0.6);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, size * 0.4);
        ctx.quadraticCurveTo(-size * 0.42, -size * 0.1, 0, -size * 0.6);
        ctx.quadraticCurveTo(size * 0.42, -size * 0.1, 0, size * 0.4);
        ctx.fill();
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = Math.max(1, 2 * scale);
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.45);
        ctx.lineTo(0, size * 0.62);
        ctx.stroke();
    } else if (type === 'burger') {
        const bob = Math.sin(animTime * 0.008) * 5 * scale;
        ctx.translate(0, -size * 0.6 + bob);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.roundRect(-size * 0.55, size * 0.1, size * 1.1, size * 0.25, 5 * scale);
        ctx.fill();
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-size * 0.6, -size * 0.05, size * 1.2, size * 0.18);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-size * 0.55, -size * 0.08, size * 1.1, size * 0.08);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-size * 0.58, -size * 0.16, size * 1.16, size * 0.09);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, -size * 0.15, size * 0.55, Math.PI, 0);
        ctx.fill();
    } else if (type === 'pizza') {
        const bob = Math.sin(animTime * 0.008) * 5 * scale;
        ctx.translate(0, -size * 0.6 + bob);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.55);
        ctx.lineTo(size * 0.5, size * 0.4);
        ctx.lineTo(-size * 0.5, size * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.fillRect(-size * 0.5, size * 0.3, size, size * 0.15);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.12, 0, Math.PI * 2);
        ctx.arc(-size * 0.15, size * 0.18, size * 0.1, 0, Math.PI * 2);
        ctx.arc(size * 0.15, size * 0.15, size * 0.1, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'hotdog') {
        const bob = Math.sin(animTime * 0.008) * 5 * scale;
        ctx.translate(0, -size * 0.6 + bob);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.roundRect(-size * 0.6, -size * 0.14, size * 1.2, size * 0.34, size * 0.17);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(-size * 0.65, -size * 0.06, size * 1.3, size * 0.18, size * 0.09);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(1.5, 2.5 * scale);
        ctx.beginPath();
        ctx.moveTo(-size * 0.45, size * 0.02);
        ctx.lineTo(0, -size * 0.03);
        ctx.lineTo(size * 0.45, size * 0.03);
        ctx.stroke();
    } else if (type === 'donut') {
        const bob = Math.sin(animTime * 0.009) * 5 * scale;
        ctx.translate(0, -size * 0.6 + bob);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(0, -size * 0.04, size * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
        ctx.fill();
        const sprinkleColors = ['#fde047', '#38bdf8', '#ffffff'];
        for (let s = 0; s < 6; s++) {
            const ang = (s / 6) * Math.PI * 2;
            ctx.fillStyle = sprinkleColors[s % sprinkleColors.length];
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * size * 0.27, Math.sin(ang) * size * 0.27 - size * 0.03, size * 0.045, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (type === 'taco') {
        const bob = Math.sin(animTime * 0.0085) * 5 * scale;
        ctx.translate(0, -size * 0.55 + bob);
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(-size * 0.15, -size * 0.12, size * 0.2, 0, Math.PI * 2);
        ctx.arc(size * 0.15, -size * 0.14, size * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -size * 0.05, size * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, size * 0.25, size * 0.52, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
    } else if (type === 'salad') {
        const bob = Math.sin(animTime * 0.009) * 5 * scale;
        ctx.translate(0, -size * 0.58 + bob);
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(-size * 0.22, -size * 0.08, size * 0.26, 0, Math.PI * 2);
        ctx.arc(size * 0.22, -size * 0.08, size * 0.26, 0, Math.PI * 2);
        ctx.arc(0, -size * 0.16, size * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -size * 0.05, size * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e5e7eb';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.48, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
    } else if (type === 'coin') {
        const bob = Math.sin(animTime * 0.01) * 6 * scale;
        ctx.translate(0, -size * 0.6 + bob);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3 * scale;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = `bold ${Math.floor(size * 0.5)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('€', 0, 1);
    } else if (type === 'shield' || type === 'magnet') {
        ctx.translate(0, -size * 0.7 + Math.sin(animTime * 0.007) * 6 * scale);
        ctx.fillStyle = type === 'shield' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(248, 113, 113, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2.5 * scale);
        ctx.stroke();
        if (type === 'shield') {
            ctx.fillStyle = '#0284c7';
            ctx.beginPath();
            ctx.moveTo(0, -size * 0.5);
            ctx.lineTo(size * 0.42, -size * 0.32);
            ctx.quadraticCurveTo(size * 0.42, size * 0.28, 0, size * 0.52);
            ctx.quadraticCurveTo(-size * 0.42, size * 0.28, -size * 0.42, -size * 0.32);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.lineWidth = size * 0.24;
            ctx.strokeStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(-size * 0.28, size * 0.36);
            ctx.lineTo(-size * 0.28, -size * 0.06);
            ctx.arc(0, -size * 0.06, size * 0.28, Math.PI, 0);
            ctx.lineTo(size * 0.28, size * 0.36);
            ctx.stroke();
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(-size * 0.4, size * 0.2, size * 0.24, size * 0.2);
            ctx.fillRect(size * 0.16, size * 0.2, size * 0.24, size * 0.2);
        }
    } else if (type === 'beans') {
        const bob = Math.sin(animTime * 0.011) * 6 * scale;
        ctx.translate(0, -size * 0.65 + bob);

        const auraGrad = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.85);
        auraGrad.addColorStop(0, 'rgba(163, 230, 53, 0.8)');
        auraGrad.addColorStop(1, 'rgba(163, 230, 53, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
        ctx.fill();

        const canW = size * 0.72;
        const canH = size * 0.95;
        ctx.fillStyle = '#d1d5db';
        ctx.beginPath();
        ctx.roundRect(-canW / 2, -canH / 2, canW, canH, 4 * scale);
        ctx.fill();

        ctx.fillStyle = '#15803d';
        ctx.fillRect(-canW / 2, -canH * 0.28, canW, canH * 0.56);

        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(-canW * 0.16, 0, size * 0.1, size * 0.06, -0.4, 0, Math.PI * 2);
        ctx.ellipse(canW * 0.16, -size * 0.05, size * 0.1, size * 0.06, 0.4, 0, Math.PI * 2);
        ctx.ellipse(0, size * 0.09, size * 0.1, size * 0.06, 0.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 2 * scale;
        ctx.strokeRect(-canW / 2, -canH / 2, canW, canH);
    }

    ctx.restore();
}

// --- ROTES AUTO & DER EXTREM DICKE BOB AUF DEM DACH ---
function drawCitroenAmi2024(activeCar, groundOffset) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 16 + groundOffset, 74, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    const wheelPositions = [-62, 62];
    wheelPositions.forEach((wx) => {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.roundRect(wx - 11, -6, 22, 26, 5);
        ctx.fill();

        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(wx, 9, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx - 4.5, 9);
        ctx.lineTo(wx + 4.5, 9);
        ctx.moveTo(wx, 4.5);
        ctx.lineTo(wx, 13.5);
        ctx.stroke();
    });

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.roundRect(-62, -2, 124, 16, 5);
    ctx.fill();

    ctx.fillStyle = cachedGradient(`car-${activeCar.id}`, () => addStops(ctx.createLinearGradient(0, -48, 0, 6),
        [[0, activeCar.bodyTop], [0.55, activeCar.bodyMid], [1, activeCar.bodyBot]]));

    ctx.beginPath();
    ctx.roundRect(-58, -46, 116, 46, 10);
    ctx.fill();

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.roundRect(-54, -48, 108, 7, 4);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-45, -39, 90, 21, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -35);
    ctx.lineTo(-18, -22);
    ctx.moveTo(-26, -35);
    ctx.lineTo(-10, -22);
    ctx.stroke();

    [-47, 35].forEach((lx) => {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.roundRect(lx - 1, -15, 14, 11, 2.5);
        ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(lx, -14, 7, 9, 1.5);
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(lx + 7, -14, 5, 9, 1.5);
        ctx.fill();
    });

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -11);
    ctx.lineTo(0, -15.5);
    ctx.lineTo(9, -11);
    ctx.moveTo(-9, -6.5);
    ctx.lineTo(0, -11);
    ctx.lineTo(9, -6.5);
    ctx.stroke();

    if (gameState !== 'FALLING') {
        drawLeonardOnRoof(0, -45);
    }
}

// Große Räder, Triebwerk und Eistüte liegen hinter der Karosserie
function drawCarBackParts(style) {
    if (style === 'monster') {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-112, -22, 42, 48, 12);
        ctx.roundRect(70, -22, 42, 48, 12);
        ctx.fill();
        ctx.fillStyle = '#475569';
        for (const x of [-112, 70]) for (let y = -16; y < 24; y += 10) ctx.fillRect(x + 4, y, 34, 4);
    } else if (style === 'rocket') {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(-94, 4);
        ctx.lineTo(-84, -64);
        ctx.lineTo(-58, -34);
        ctx.moveTo(94, 4);
        ctx.lineTo(84, -64);
        ctx.lineTo(58, -34);
        ctx.fill();
        if (gameState !== 'PLAYING') return;
        const flame = 16 + Math.sin(animTime * 0.04) * 5;
        for (const [color, size] of [['#f97316', 1], ['#fef08a', 0.55]]) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(-13 * size, 14);
            ctx.lineTo(0, 14 + flame * size * 1.6);
            ctx.lineTo(13 * size, 14);
            ctx.fill();
        }
    }
}

function drawCarAndLeonard() {
    const carX = getRoadXAtZ(PLAYER_Z, player.x);
    const lift = getJumpHeight();
    const carY = getScreenYAtZ(PLAYER_Z) + player.bounceY - lift;
    // Auch die Höhe berücksichtigen: im Querformat verdeckte Bob sonst das HUD
    const baseScale = view.carScale || Math.min(1.25, Math.max(0.75, view.w / 620), Math.max(0.5, view.h / 720));

    ctx.save();
    ctx.translate(carX, carY);
    ctx.scale(baseScale, baseScale);

    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 15) % 2 === 0) {
        ctx.globalAlpha = 0.55;
    }

    const carTilt = player.steerAngle * 0.4 + leonard.balance * 0.09;
    ctx.rotate(carTilt);

    const activeCar = getActiveCar();
    if (activeCar.id === 'ami2024') {
        drawCitroenAmi2024(activeCar, lift / baseScale);
        ctx.restore();
        drawCarEffects(carX, carY, baseScale);
        return;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    // Der Schatten bleibt beim Sprung am Boden
    ctx.ellipse(0, 16 + lift / baseScale, 105 - lift * 0.35, 22 - lift * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCarBackParts(activeCar.style);

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(-92, -8, 28, 30, 6);
    ctx.roundRect(64, -8, 28, 30, 6);
    ctx.fill();

    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.roundRect(-72, 4, 144, 14, 4);
    ctx.fill();

    ctx.fillStyle = '#9ca3af';
    [-54, -42, 42, 54].forEach(ex => {
        ctx.beginPath();
        ctx.arc(ex, 11, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(ex, 11, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9ca3af';
    });

    ctx.fillStyle = cachedGradient(`car-${activeCar.id}`, () => addStops(ctx.createLinearGradient(0, -45, 0, 10),
        [[0, activeCar.bodyTop], [0.5, activeCar.bodyMid], [1, activeCar.bodyBot]]));

    ctx.beginPath();
    ctx.moveTo(-88, 6);
    ctx.lineTo(-82, -22);
    ctx.lineTo(-56, -42);
    ctx.lineTo(56, -42);
    ctx.lineTo(82, -22);
    ctx.lineTo(88, 6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = activeCar.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-78, -21);
    ctx.lineTo(78, -21);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-50, -40);
    ctx.quadraticCurveTo(0, -34, 50, -40);
    ctx.lineTo(64, -23);
    ctx.lineTo(-64, -23);
    ctx.closePath();
    ctx.fill();

    [-64, -46, 46, 64].forEach(lx => {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(lx, -11, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(lx, -11, 5.5, 0, Math.PI * 2);
        ctx.fill();
    });

    const carStyle = activeCar.style || activeCar.id;
    if (carStyle === 'classic_gt') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(-26, -42, 7, 46);
        ctx.fillRect(19, -42, 7, 46);

        ctx.fillStyle = '#facc15';
        ctx.fillRect(-4, -15, 8, 10);
        ctx.fillStyle = '#000';
        ctx.fillRect(-1.5, -13, 3, 6);
    } else if (carStyle === 'cyber_v12') {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-76, -11);
        ctx.lineTo(76, -11);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(-72, -37, 144, 11);

        ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.fillRect(-76, 15, 152, 4);
    } else if (carStyle === 'golden_emperor') {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.roundRect(-84, -47, 168, 5, 2);
        ctx.fill();
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(-76, -42, 7, 8);
        ctx.fillRect(69, -42, 7, 8);

        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(7, -11);
        ctx.lineTo(0, -5);
        ctx.lineTo(-7, -11);
        ctx.closePath();
        ctx.fill();
    } else if (carStyle === 'toxic_racer') {
        ctx.fillStyle = '#bef264';
        ctx.fillRect(-18, -42, 10, 46);
        ctx.fillRect(8, -42, 10, 46);

        ctx.strokeStyle = '#a3e635';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -11, 7, 0, Math.PI * 2);
        ctx.stroke();
    } else if (carStyle === 'lava_inferno') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-48, -36);
        ctx.lineTo(-28, -22);
        ctx.lineTo(-38, -8);
        ctx.moveTo(48, -36);
        ctx.lineTo(26, -24);
        ctx.lineTo(36, -6);
        ctx.stroke();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, -11, 6, 0, Math.PI * 2);
        ctx.fill();
    } else if (carStyle === 'frost_spyder') {
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-62, -26);
        ctx.lineTo(-34, -14);
        ctx.moveTo(62, -26);
        ctx.lineTo(34, -14);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -11);
        ctx.lineTo(6, -11);
        ctx.moveTo(0, -17);
        ctx.lineTo(0, -5);
        ctx.stroke();
    } else if (carStyle === 'royal_v12') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-74, -22);
        ctx.lineTo(74, -22);
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-8, -7);
        ctx.lineTo(-9, -16);
        ctx.lineTo(-3, -12);
        ctx.lineTo(0, -18);
        ctx.lineTo(3, -12);
        ctx.lineTo(9, -16);
        ctx.lineTo(8, -7);
        ctx.closePath();
        ctx.fill();
    } else if (carStyle === 'sunset_flamingo') {
        const waveGrad = ctx.createLinearGradient(0, -38, 0, 4);
        waveGrad.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
        waveGrad.addColorStop(0.5, 'rgba(251, 146, 60, 0.65)');
        waveGrad.addColorStop(1, 'rgba(244, 114, 182, 0.55)');
        ctx.fillStyle = waveGrad;
        ctx.fillRect(-34, -36, 68, 36);

        ctx.fillStyle = '#ffe4e6';
        ctx.beginPath();
        ctx.arc(0, -11, 6, 0, Math.PI * 2);
        ctx.fill();
    }

    if (carStyle === 'icecream') {
        ctx.fillStyle = '#a7f3d0';
        for (let x = -78; x < 78; x += 26) ctx.fillRect(x, -21, 13, 26);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(-8, -10);
        ctx.lineTo(8, -10);
        ctx.lineTo(0, 7);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(0, -13, 9, 0, Math.PI * 2);
        ctx.fill();
    } else if (carStyle === 'monster') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-40, -4, 80, 6);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        for (let x = -36; x < 36; x += 12) {
            ctx.moveTo(x, -16);
            ctx.lineTo(x + 6, -5);
            ctx.lineTo(x + 12, -16);
        }
        ctx.fill();
    } else if (carStyle === 'rocket') {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(-7, -42, 14, 46);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, -7, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    if (gameState !== 'FALLING') {
        drawLeonardOnRoof(0, -40);
    }

    ctx.restore();
    drawCarEffects(carX, carY, baseScale);
}

// Alles, was über dem Auto liegt: Schild, Furz-Strahl und der fallende Bob
function drawCarEffects(carX, carY, baseScale) {
    const driving = gameState === 'PLAYING' || gameState === 'PAUSED';
    if (driving && leonard.fartBoostTimer > 0) {
        drawFartJetStream(carX, carY, baseScale);
    }
    if (driving && player.shield) {
        const pulse = 1 + Math.sin(animTime * 0.006) * 0.03;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(carX, carY - 45 * baseScale, 122 * baseScale * pulse, 100 * baseScale * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    if (gameState === 'FALLING') {
        ctx.save();
        ctx.translate(leonard.fallX, leonard.fallY);
        ctx.rotate(leonard.fallRot);
        ctx.scale(baseScale, baseScale);
        drawLeonardBody(0, 0, true);
        ctx.restore();
    }
}

function drawLeonardOnRoof(roofX, roofY) {
    ctx.save();
    const slideX = leonard.balance * 48;
    const tiltAngle = leonard.balance * 0.65;

    ctx.translate(roofX + slideX, roofY);
    ctx.rotate(tiltAngle);

    drawLeonardBody(0, 0, Math.abs(leonard.balance) > 0.6);
    ctx.restore();
}

function drawLeonardBody(x, y, isPanicking) {
    ctx.save();
    ctx.translate(x, y);

    const skin = getActiveSkin();
    const fat = leonard.fatScale;
    const wobbleX = Math.sin(leonard.wobblePhase) * (4.5 * fat);
    const wobbleY = Math.cos(leonard.wobblePhase * 1.2) * (2.5 * fat);
    const bellyW = 54 * fat + wobbleX;
    const bellyH = 44 * fat - wobbleY * 0.5;

    if (skin.accessory === 'cape') {
        const wave = Math.sin(animTime * 0.014) * 5;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-bellyW * 0.75, -56 * fat);
        ctx.lineTo(bellyW * 0.75, -56 * fat);
        ctx.lineTo(bellyW * 0.95 + wave, -6 * fat);
        ctx.lineTo(-bellyW * 0.95 - wave, -6 * fat);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = skin.pants;
    ctx.beginPath();
    ctx.roundRect(-34 * fat, -8, 16, 20, 6);
    ctx.roundRect(18 * fat, -8, 16, 20, 6);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(-26 * fat, 12, 10, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(26 * fat, 12, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const shirtGrad = ctx.createRadialGradient(-10, -38 * fat, 8, 0, -34 * fat, bellyW);
    shirtGrad.addColorStop(0, skin.shirtTop);
    shirtGrad.addColorStop(0.7, skin.shirtMid);
    shirtGrad.addColorStop(1, skin.shirtBot);
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.ellipse(0, -34 * fat, bellyW, bellyH, 0, 0, Math.PI * 2);
    ctx.fill();

    if (skin.accessory === 'spikes') {
        ctx.fillStyle = '#facc15';
        for (let sp = -1; sp <= 1; sp++) {
            ctx.beginPath();
            ctx.moveTo(sp * 18 - 6, -34 * fat - bellyH);
            ctx.lineTo(sp * 18, -34 * fat - bellyH - 11);
            ctx.lineTo(sp * 18 + 6, -34 * fat - bellyH);
            ctx.closePath();
            ctx.fill();
        }
    }

    ctx.fillStyle = skin.skin;
    ctx.beginPath();
    ctx.ellipse(0, -10 * fat, bellyW * 0.82, 12 * fat, 0, 0, Math.PI);
    ctx.fill();

    const armWave = isPanicking ? Math.sin(animTime * 0.025) * 0.55 : Math.sin(leonard.wobblePhase * 0.5) * 0.18;
    ctx.fillStyle = skin.skin;
    ctx.save();
    ctx.translate(-bellyW * 0.85, -42 * fat);
    ctx.rotate(-0.5 + armWave);
    ctx.beginPath();
    ctx.ellipse(-14, 0, 18 * Math.min(1.3, fat), 10 * Math.min(1.3, fat), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(bellyW * 0.85, -42 * fat);
    ctx.rotate(0.5 - armWave);
    ctx.beginPath();
    ctx.ellipse(14, 0, 18 * Math.min(1.3, fat), 10 * Math.min(1.3, fat), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const headY = -74 * fat - wobbleY * 0.4;
    ctx.fillStyle = skin.skin;
    ctx.beginPath();
    ctx.ellipse(0, headY + 12, 23 * Math.min(1.25, fat), 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.skin;
    ctx.beginPath();
    ctx.arc(0, headY, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.hair;
    ctx.beginPath();
    ctx.arc(0, headY - 5, 20, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    if (skin.accessory === 'crown') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-14, headY - 17);
        ctx.lineTo(-16, headY - 31);
        ctx.lineTo(-6, headY - 23);
        ctx.lineTo(0, headY - 33);
        ctx.lineTo(6, headY - 23);
        ctx.lineTo(16, headY - 31);
        ctx.lineTo(14, headY - 17);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = '#111827';
    if (isPanicking) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-7, headY - 2, 5, 0, Math.PI * 2);
        ctx.arc(7, headY - 2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(-7, headY - 2, 2, 0, Math.PI * 2);
        ctx.arc(7, headY - 2, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(0, headY + 8, 6, 7, 0, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.beginPath();
        ctx.arc(-7, headY - 2, 2.6, 0, Math.PI * 2);
        ctx.arc(7, headY - 2, 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, headY + 6, 8, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    }

    if (skin.accessory === 'glasses') {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.fillRect(-16, headY - 7, 13, 8);
        ctx.strokeRect(-16, headY - 7, 13, 8);
        ctx.fillRect(3, headY - 7, 13, 8);
        ctx.strokeRect(3, headY - 7, 13, 8);
        ctx.beginPath();
        ctx.moveTo(-3, headY - 3);
        ctx.lineTo(3, headY - 3);
        ctx.stroke();
    }

    if (skin.accessory === 'pirateHat') {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(-28, headY - 12);
        ctx.quadraticCurveTo(0, headY - 36, 28, headY - 12);
        ctx.quadraticCurveTo(0, headY - 20, -28, headY - 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, headY - 21, 3.5, 0, Math.PI * 2);
        ctx.fill();
    }

    if (skin.accessory === 'kabuto') {
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(0, headY - 6, 22, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, headY - 18, 12, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
    }

    if (skin.accessory === 'chefHat') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-11, headY - 31, 10, 0, Math.PI * 2);
        ctx.arc(11, headY - 31, 10, 0, Math.PI * 2);
        ctx.arc(0, headY - 36, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-16, headY - 28, 32, 15);
        ctx.strokeRect(-16, headY - 19, 32, 6);
    }

    if (skin.accessory === 'wizardHat') {
        ctx.fillStyle = '#4c1d95';
        ctx.beginPath();
        ctx.ellipse(0, headY - 13, 30, 7, 0, 0, Math.PI * 2);
        ctx.moveTo(-18, headY - 14);
        ctx.quadraticCurveTo(-6, headY - 34, 8, headY - 58);
        ctx.quadraticCurveTo(8, headY - 32, 18, headY - 14);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-17, headY - 20, 33, 4);
        ctx.beginPath();
        ctx.arc(3, headY - 34, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    if (skin.accessory === 'santaHat') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-19, headY - 13);
        ctx.quadraticCurveTo(0, headY - 48, 25, headY - 26);
        ctx.quadraticCurveTo(14, headY - 28, 19, headY - 13);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-22, headY - 18, 44, 9, 4);
        ctx.arc(26, headY - 24, 6, 0, Math.PI * 2);
        ctx.fill();
    }

    if (skin.accessory === 'helmet') {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3.5;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.beginPath();
        ctx.arc(0, headY - 2, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-6, headY - 8, 13, Math.PI * 1.1, Math.PI * 1.65);
        ctx.stroke();
    }

    ctx.restore();
}

function drawFartJetStream(carX, carY, baseScale) {
    const slideX = leonard.balance * 48 * baseScale;
    const originX = carX + slideX;
    const originY = carY - 34 * baseScale;
    const pulse = 0.9 + Math.sin(animTime * 0.035) * 0.25;

    ctx.save();
    const jetGrad = ctx.createLinearGradient(originX, originY, originX, originY + 125 * baseScale * pulse);
    jetGrad.addColorStop(0, 'rgba(217, 249, 157, 0.96)');
    jetGrad.addColorStop(0.5, 'rgba(132, 204, 22, 0.68)');
    jetGrad.addColorStop(1, 'rgba(101, 163, 13, 0)');

    ctx.fillStyle = jetGrad;
    ctx.beginPath();
    ctx.moveTo(originX - 13 * baseScale, originY);
    ctx.quadraticCurveTo(originX - 30 * baseScale * pulse, originY + 70 * baseScale * pulse, originX, originY + 125 * baseScale * pulse);
    ctx.quadraticCurveTo(originX + 30 * baseScale * pulse, originY + 70 * baseScale * pulse, originX + 13 * baseScale, originY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(236, 252, 203, 0.75)';
    ctx.lineWidth = 2.5 * baseScale;
    for (let r = 0; r < 2; r++) {
        const ringOffset = ((animTime * 0.14 + r * 45) % 90) * baseScale;
        const ringRx = (12 + ringOffset * 0.16) * pulse;
        ctx.beginPath();
        ctx.ellipse(originX, originY + 18 * baseScale + ringOffset, ringRx, 5 * baseScale, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

function drawParticlesAndText() {
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    for (const ft of floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = isCalm() ? '600 18px "Bricolage Grotesque", sans-serif' : 'bold 20px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 4;
        // Lange Texte am Straßenrand nicht aus dem Bild laufen lassen
        const half = ctx.measureText(ft.text).width / 2 + 8;
        const x = Math.max(half, Math.min(view.w - half, ft.x));
        ctx.strokeText(ft.text, x, ft.y);
        ctx.fillStyle = !isCalm() ? ft.color : ft.color === '#f87171' ? '#f0a48c' : '#f3f1ea';
        ctx.fillText(ft.text, x, ft.y);
    }
    ctx.globalAlpha = 1.0;
}

// Schneefall im Winter, treibender Sand in der Nachtwüste (Richtung = Wind)
function drawWeather() {
    const zone = activeLevelCfg.zone;
    const w = view.w;
    const h = view.h;
    if (zone === 'winter') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        for (let i = 0; i < 46; i++) {
            const depth = 0.5 + (i % 5) * 0.2;
            const y = ((i * 0.7549 + animTime * 0.00014 * depth) % 1) * h;
            const x = ((i * 0.5698 + Math.sin(animTime * 0.0008 + i) * 0.02 - road.curve * 0.05 + 1) % 1) * w;
            ctx.moveTo(x + depth * 2, y);
            ctx.arc(x, y, depth * 2, 0, Math.PI * 2);
        }
        ctx.fill();
    } else if (zone === 'dunes' && Math.abs(road.wind) > 0.05) {
        const strength = Math.min(1, Math.abs(road.wind));
        const dir = Math.sign(road.wind);
        ctx.strokeStyle = `rgba(253, 230, 190, ${(0.5 * strength).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 26; i++) {
            const run = (i * 0.7549 + animTime * 0.0011 * (0.7 + (i % 4) * 0.2)) % 1;
            const x = (dir > 0 ? run : 1 - run) * (w + 120) - 60;
            const y = h * (0.3 + ((i * 0.5698) % 1) * 0.68);
            ctx.moveTo(x, y);
            ctx.lineTo(x - dir * (30 + 45 * strength), y + 3);
        }
        ctx.stroke();
    }
}

function drawSpeedLines() {
    const speedRatio = Math.max(0, (player.speed - player.baseSpeed) / Math.max(1, player.maxSpeed - player.baseSpeed));
    const boostActive = gameState === 'PLAYING' && leonard.fartBoostTimer > 0;
    if (speedRatio <= 0.15 && !boostActive) return;

    const intensity = boostActive ? 1.0 : Math.min(0.85, speedRatio);
    const lineCount = boostActive ? 22 : 12;
    const w = view.w;
    const h = view.h;

    ctx.save();
    ctx.strokeStyle = boostActive ? 'rgba(190, 242, 100, 0.36)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = boostActive ? 2.5 : 1.5;

    for (let i = 0; i < lineCount; i++) {
        const seed = ((animTime * 0.0022 + i * 0.569866) % 1);
        const isLeft = i % 2 === 0;
        const xBase = isLeft ? w * (0.04 + (i % 5) * 0.04) : w * (0.96 - (i % 5) * 0.04);
        const yStart = h * seed;
        const len = (35 + seed * 65) * intensity;

        ctx.beginPath();
        ctx.moveTo(xBase, yStart);
        ctx.lineTo(xBase + (isLeft ? 8 : -8), yStart + len);
        ctx.stroke();
    }
    ctx.restore();
}
