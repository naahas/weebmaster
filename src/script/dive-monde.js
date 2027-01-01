// ════════════════════════════════════════════════════════════════════
// 🌊 DIVE — le monde qui défile.
// ════════════════════════════════════════════════════════════════════
// Un seul <canvas> plein écran, une caméra verticale, quatre décors. Porté
// du prototype d'Adem (`deep-cut.html`), où il était déjà éprouvé.
//
// ⚠️ IL NE CONNAÎT NI VUE, NI LE SERVEUR, NI LES RÈGLES. On lui dit « va à
// 1 480 mètres » et il y va ; ce qui décide de ces 1 480 mètres vit dans
// `server-dive.js`. C'est ce qui permet de régler le rendu sans toucher au
// jeu, et de lancer une partie sans que le rendu existe.
//
// ⚠️ LES QUATRE DÉCORS PARTAGENT LES MÊMES PROFONDEURS. Seuls le dégradé de
// fond, les noms des strates et le mobilier changent. Un joueur qui change
// de décor ne change pas de difficulté — et surtout, les scores restent
// comparables entre deux salons.

(function (global) {
    'use strict';

    // Les sept strates, en mètres. Communes aux quatre décors.
    const PROFONDEURS = [0, 300, 800, 1800, 3500, 6000, 9500];

    // Chaque décor : `bg` est le dégradé échantillonné par profondeur,
    // `z` les sept strates [nom, sous-titre, couleur], `mote` la poussière.
    // ⚠️ Les clés sont celles des réglages de salon (`gouffre`, `abime`) et
    // non celles du prototype (`grotte`, `encre`) : un seul vocabulaire
    // entre l'écran, le serveur et la base.
    const DECORS = {
        ocean: {
            nom: 'Océan', mote: { c: '#cfe9ff', derive: 0.22 },
            bg: [[-600, [10, 22, 36]], [0, [14, 74, 100]], [300, [10, 52, 84]], [800, [7, 30, 60]],
                 [1800, [4, 14, 38]], [3500, [3, 8, 24]], [6000, [2, 4, 13]], [9500, [1, 2, 7]], [16000, [0, 0, 2]]],
            z: [['Surface', 'Le soleil tape encore', '#7fe3ff'],
                ['Récif', 'Les derniers coraux', '#3fd6c0'],
                ['Zone crépusculaire', 'La lumière s’éteint', '#3fa9ff'],
                ['Zone de minuit', 'Noir total, seules les lueurs vivantes', '#6b7bff'],
                ['Plaine abyssale', '2 °C et une pression écrasante', '#a46bff'],
                ['Fosse hadale', 'Presque personne n’est venu ici', '#ff5fa2'],
                ['Challenger Deep', 'Le point le plus profond du monde', '#f2b705']],
        },
        gouffre: {
            nom: 'Gouffre', mote: { c: '#d9c4a8', derive: 0.08 },
            bg: [[-600, [20, 16, 12]], [0, [46, 36, 24]], [300, [32, 25, 18]], [800, [18, 22, 28]],
                 [1800, [22, 14, 38]], [3500, [30, 12, 22]], [6000, [48, 12, 6]], [9500, [74, 22, 4]], [16000, [30, 4, 2]]],
            z: [['Entrée', 'La lumière du jour derrière toi', '#e8c27a'],
                ['Galeries', 'Les chauves-souris s’envolent', '#c9a36b'],
                ['Rivière souterraine', 'L’eau coule dans le noir', '#45b8d6'],
                ['Grotte de cristal', 'Des géodes géantes', '#b07bff'],
                ['Veines de magma', 'La roche devient brûlante', '#ff7a3d'],
                ['Manteau', 'Plus rien ne tient debout', '#ff4d2e'],
                ['Noyau', 'Le cœur de la Terre', '#ffd34d']],
        },
        cosmos: {
            nom: 'Cosmos', mote: { c: '#ffffff', derive: 0 },
            bg: [[-600, [40, 70, 130]], [0, [28, 40, 92]], [300, [14, 20, 54]], [800, [9, 10, 32]],
                 [1800, [12, 8, 30]], [3500, [16, 6, 30]], [6000, [5, 4, 14]], [9500, [2, 2, 6]], [16000, [0, 0, 0]]],
            z: [['Atmosphère', 'Le ciel bleu s’assombrit', '#8fc7ff'],
                ['Orbite', 'La Terre s’éloigne', '#45d0ff'],
                ['Lune', 'Silence et poussière grise', '#c9d2e0'],
                ['Ceinture d’astéroïdes', 'Attention aux débris', '#e0a46b'],
                ['Nébuleuse', 'Des nuages de gaz colorés', '#ff6fb5'],
                ['Espace profond', 'Plus aucune étoile proche', '#a46bff'],
                ['Trou noir', 'Rien n’en ressort', '#f2b705']],
        },
        abime: {
            nom: 'Abîme', mote: { c: '#ffffff', derive: -0.12 },
            bg: [[-600, [6, 7, 11]], [0, [38, 27, 9]], [300, [34, 19, 10]], [800, [36, 12, 16]],
                 [1800, [28, 10, 32]], [3500, [14, 11, 38]], [6000, [6, 7, 20]], [9500, [3, 10, 18]], [16000, [2, 2, 4]]],
            z: [['Surface', 'La lumière passe encore', '#f2b705'],
                ['Pénombre', 'Les contours s’effacent', '#f0a23a'],
                ['Ténèbres', 'Plus aucun bruit', '#ff6a4a'],
                ['Abîme', 'On ne voit plus la surface', '#e0508f'],
                ['Gouffre', 'Le froid devient total', '#a46bff'],
                ['Néant', 'Plus personne ne te suit', '#6f7bff'],
                ['Le Fond', 'Le bout du monde', '#45d0ff']],
        },
    };

    const ECHELLE = 0.55;                 // pixels par mètre
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const doux = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fmt = (d) => Math.round(d).toLocaleString('fr-FR');
    const hexA = (hex, a) => {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    };
    // Générateur pseudo-aléatoire à graine : le mobilier est tiré UNE fois
    // et ne bouge plus. Sans graine, chaque redimensionnement redessinerait
    // un autre océan — et le joueur croirait avoir changé de monde.
    function graine(a) {
        return () => {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    let cv = null, cx = null, L = 0, H = 0, DPR = 1;
    let decor = 'ocean', D = DECORS.ocean, ZONES = [], MOBILIER = [];
    let cam = 0, vise = null, vitesse = 0, atterrir = null;
    let poussiere = [], bulles = [], secousse = 0, dernier = 0, boucle = null;
    let record = 0;
    // ⚠️ LES EFFETS D'IMPACT, et ils ne sont PAS décoratifs. Sans eux la
    // descente est un chiffre qui change : on voit le monde défiler mais
    // rien ne dit qu'on a réussi. L'onde, le flash et les étincelles sont
    // ce qui transforme « +450 m » en récompense — leur intensité suit le
    // palier, donc une trouvaille rare se VOIT avant d'être lue.
    const ondes = [], etincelles = [], flottants = [];
    let eclair = null, couleurPlongee = '#ffffff';
    // Compteur d'images, pour mesurer les ralentissements au lieu de les
    // supposer. `fps()` le lit et le remet à zéro.
    let images = 0, imagesT0 = 0;
    // Le temps écoulé depuis l'image précédente, en secondes. Tout ce qui
    // vieillit doit s'en servir — voir le commentaire des étincelles.
    let dernierDt = 1 / 60;
    // ⚠️ LA RÉSOLUTION S'ADAPTE À LA MACHINE. Un canvas plein écran en
    // 1920×1080 coûte deux millions de pixels par image ; sur un GPU
    // intégré de portable, avec des dégradés et des halos, ça ne tient pas
    // toujours. Plutôt que de retirer des effets pour tout le monde, on
    // baisse la densité de rendu sur les machines qui peinent : l'image
    // devient un peu plus douce, les effets restent tous là.
    // Elle ne remonte jamais d'elle-même : une machine qui a ramé une fois
    // ramera encore, et une résolution qui oscille se voit bien plus qu'une
    // résolution basse.
    let densite = 1, lentes = 0;

    const ligneY = () => H * 0.34;   // le plongeur reste au tiers haut
    const adouci = (p) => 1 - Math.pow(1 - p, 3.2);

    function zoneA(d) {
        let z = ZONES[0];
        for (const k of ZONES) if (d >= k.d) z = k;
        return z;
    }

    function fondA(d) {
        const bg = D.bg;
        if (d <= bg[0][0]) return bg[0][1];
        for (let k = 1; k < bg.length; k++) {
            if (d <= bg[k][0]) {
                const [d0, c0] = bg[k - 1], [d1, c1] = bg[k], t = (d - d0) / (d1 - d0);
                return c0.map((v, i) => Math.round(v + (c1[i] - v) * t));
            }
        }
        return bg[bg.length - 1][1];
    }

    // Le mobilier du décor, tiré une fois pour toutes.
    function meubler() {
        const R = graine(7), entre = (a, b) => a + R() * (b - a);
        const w = [];
        if (decor === 'ocean') {
            // ⚠️ LA FAUNE EST DÉCROCHÉE, TEMPORAIREMENT — Adem, le 4 décembre
            // 2026. Bancs de poissons et méduses ne sont pas supprimés mais
            // mis en commentaire : retirer les deux barres les ramène
            // EXACTEMENT comme avant, mêmes positions comprises — `graine(7)`
            // est déterministe, le décor se refabrique à l'identique.
            //
            // ⚠️ LES LUEURS RESTENT, et ce n'est pas un oubli : ce sont des
            // points de lumière, pas des bêtes. Sans elles la colonne d'eau
            // n'est plus qu'un dégradé, et on ne voit plus qu'on descend — un
            // défilement a besoin de quelque chose à faire défiler.
            // for (let k = 0; k < 14; k++) w.push({ k: 'banc', d: entre(60, 950), x: R(), v: entre(0.4, 1.2) * (R() < 0.5 ? -1 : 1), n: 4 + Math.floor(R() * 5), p: 0.9 });
            // for (let k = 0; k < 45; k++) w.push({ k: 'meduse', d: entre(1500, 13000), x: entre(0.06, 0.94), s: entre(10, 26), c: ['#45d0ff', '#ff5fa2', '#a46bff', '#3fd6c0'][k % 4], ph: R() * 6, p: 0.8 });
            for (let k = 0; k < 170; k++) w.push({ k: 'lueur', d: entre(1200, 15000), x: R(), s: entre(1, 2.4), c: ['#45d0ff', '#3fd6c0', '#b4ff9a'][k % 3], ph: R() * 6, p: 0.7 });
        } else if (decor === 'gouffre') {
            for (let k = 0; k < 60; k++) w.push({ k: 'cristal', d: entre(1700, 4900), cote: R() < 0.5 ? 0 : 1, s: entre(10, 28), c: ['#b07bff', '#45d0ff', '#ff8ad8'][k % 3], p: 1 });
            for (let k = 0; k < 26; k++) w.push({ k: 'stalac', d: entre(200, 1700), cote: R() < 0.5 ? 0 : 1, s: entre(18, 46), p: 1 });
        } else if (decor === 'cosmos') {
            w.push({ k: 'planete', d: 950, x: 0.8, s: 70, c: '#c9d2e0', p: 0.5, cratere: 1 });
            w.push({ k: 'planete', d: 2300, x: 0.17, s: 36, c: '#e0a46b', p: 0.5 });
            w.push({ k: 'planete', d: 4400, x: 0.8, s: 96, c: '#ff9ad5', p: 0.5, anneau: 1 });
            w.push({ k: 'planete', d: 7300, x: 0.2, s: 52, c: '#8fe3ff', p: 0.5 });
            w.push({ k: 'trou', d: 10200, x: 0.64, s: 70, p: 0.5 });
            for (let k = 0; k < 12; k++) w.push({ k: 'nebuleuse', d: entre(2800, 8800), x: R(), s: entre(170, 330), c: ['#ff6fb5', '#a46bff', '#45d0ff'][k % 3], p: 0.35 });
            for (let k = 0; k < 60; k++) w.push({ k: 'roche', d: entre(1600, 2800), x: R(), s: entre(4, 13), rot: R() * 6, vr: entre(-1, 1), pts: Array.from({ length: 7 }, () => entre(0.6, 1)), p: 0.9 });
        }
        // `abime` n'a pas de mobilier : ses glyphes suffisent, et c'est
        // voulu — c'est le décor du vide.
        MOBILIER = w;
    }

    const glyphes = [];
    function semer() {
        poussiere = [];
        for (let k = 0; k < 140; k++) poussiere.push({
            x: Math.random(), y: Math.random() * H, z: 0.25 + Math.random() * 0.9,
            s: Math.random() * 1.6 + 0.4, a: Math.random() * 0.5 + 0.15,
        });
        glyphes.length = 0;
        '深淵闇底迷奥'.split('').forEach((g) => glyphes.push({
            g, x: 0.08 + Math.random() * 0.84, y: Math.random() * H * 2, z: 0.12 + Math.random() * 0.2,
            s: 160 + Math.random() * 220,
        }));
    }

    function redimensionner() {
        if (!cv) return;
        DPR = Math.min(2, devicePixelRatio || 1) * densite;
        L = cv.clientWidth || innerWidth;
        H = cv.clientHeight || innerHeight;
        if (!L || !H) return;
        cv.width = Math.round(L * DPR); cv.height = Math.round(H * DPR);
        cx.setTransform(DPR, 0, 0, DPR, 0, 0);
        echelleBato();
        semer();
    }

    // Surveille la cadence et baisse la densité si la machine ne suit pas.
    // ⚠️ IL FAUT PLUSIEURS IMAGES LENTES D'AFFILÉE, jamais une seule : un
    // ralentissement isolé arrive à chaque changement d'onglet, à chaque
    // ramasse-miettes, et baisser la résolution là-dessus ferait clignoter
    // la netteté sans raison.
    function surveiller(dt) {
        if (densite <= 0.5) return;
        // 45 ms, soit moins de 22 images par seconde : en dessous, ça se voit.
        if (dt > 0.045) lentes++; else lentes = Math.max(0, lentes - 1);
        if (lentes >= 24) {
            densite = densite > 0.75 ? 0.75 : 0.5;
            lentes = 0;
            redimensionner();
        }
    }

    const paroi = (d, cote) =>
        (0.07 + 0.035 * Math.sin(d / 90 + cote * 3) + 0.02 * Math.sin(d / 23 + cote * 7)) * L * clamp(d / 150);

    // ── Le décor de fond ────────────────────────────────────────────
    // ⚠️ `shadowBlur` EST L'OPÉRATION LA PLUS CHÈRE DU CANVAS 2D, et de
    // loin : chaque appel force un rendu hors écran puis un flou gaussien.
    // Le décor en compte beaucoup — quarante-cinq méduses, soixante
    // cristaux, le plongeur, chaque étincelle. Au repos ça passe ; pendant
    // une plongée de cinq mille mètres on traverse tout le banc de méduses
    // en deux secondes, au moment précis où le flash, les étincelles et les
    // lignes de vitesse repeignent déjà l'écran entier.
    //
    // D'où cette bascule : au-delà d'un certain défilement, on coupe les
    // halos. Et on ne perd rien à l'œil — à cette vitesse, une lueur douce
    // sur un objet qui traverse l'écran en trois images n'est pas perçue.
    // Le seuil est en pixels par image, pas en mètres : c'est la vitesse
    // apparente qui décide, pas la profondeur.
    const VITE = 26;
    function halo(cx2, couleur, rayon, rapide) {
        cx2.shadowColor = rapide ? 'transparent' : couleur;
        cx2.shadowBlur = rapide ? 0 : rayon;
    }

    function fond(now, my, zc, dpx, sy) {
        const t = now / 1000, m = doux ? 0 : 1;
        const vite = Math.abs(dpx) > VITE;
        const Y = (o) => my + (o.d - cam) * ECHELLE * o.p;

        if (decor === 'abime') {
            cx.textAlign = 'center'; cx.textBaseline = 'middle';
            glyphes.forEach((o) => {
                o.y -= dpx * o.z;
                const span = H * 2;
                o.y = ((o.y % span) + span) % span;
                cx.font = `900 ${o.s}px 'Noto Serif JP', serif`;
                cx.fillStyle = hexA(zc, 0.045);
                cx.fillText(o.g, o.x * L, o.y - H * 0.5);
            });
            return;
        }

        if (decor === 'ocean') {
            // Les rayons de surface s'éteignent avec la profondeur : c'est
            // ce qui fait SENTIR qu'on descend, bien plus que le chiffre.
            const ra = clamp(1 - cam / 1300) * 0.09;
            if (ra > 0.003) {
                const haut = Math.max(sy, 0);
                cx.save(); cx.globalCompositeOperation = 'lighter';
                for (let k = 0; k < 6; k++) {
                    const bx = L * (0.08 + k * 0.17) + Math.sin(t * 0.3 + k) * 30 * m;
                    const g = cx.createLinearGradient(0, haut, 0, H);
                    g.addColorStop(0, `rgba(170,235,255,${ra})`);
                    g.addColorStop(1, 'rgba(170,235,255,0)');
                    cx.fillStyle = g;
                    cx.beginPath(); cx.moveTo(bx, haut); cx.lineTo(bx + 70, haut);
                    cx.lineTo(bx - 110, H); cx.lineTo(bx - 200, H); cx.fill();
                }
                cx.restore();
            }
        }

        if (decor === 'gouffre' && cam > -200) {
            for (const cote of [0, 1]) {
                cx.beginPath(); cx.moveTo(cote ? L : 0, 0);
                for (let y = 0; y <= H + 16; y += 16) {
                    const d = cam + (y - my) / ECHELLE;
                    const w = d > 0 ? paroi(d, cote) : 0;
                    cx.lineTo(cote ? L - w : w, y);
                }
                cx.lineTo(cote ? L : 0, H); cx.closePath();
                cx.fillStyle = 'rgba(6,5,6,.88)'; cx.fill();
                cx.strokeStyle = hexA(zc, 0.28); cx.lineWidth = 1.5; cx.stroke();
            }
            const lave = clamp((cam - 4500) / 3000);
            if (lave > 0) {
                const g = cx.createLinearGradient(0, H * 0.5, 0, H);
                g.addColorStop(0, 'rgba(255,80,20,0)');
                g.addColorStop(1, `rgba(255,80,20,${0.28 * lave})`);
                cx.fillStyle = g; cx.fillRect(0, H * 0.5, L, H * 0.5);
            }
        }

        // ⚠️ UN BUDGET PAR TYPE, ET IL EXPLIQUE LE DÉFAUT LE PLUS SIGNALÉ.
        //
        // Mesuré le 2 décembre 2026 : le nombre d'objets visibles DOUBLE
        // avec la profondeur — 51 à la surface, 115 à cinq mille mètres,
        // dont 25 méduses contre 7. Et une méduse n'est pas un point :
        // c'est un `save`, un mode de fusion, un halo et quatre courbes de
        // Bézier. D'où le symptôme exact qu'Adem décrivait — « la première
        // grosse plongée ça allait, les suivantes non » : la première part
        // de la surface, les suivantes se jouent en profondeur.
        //
        // Le budget garde la densité de la surface à toutes les
        // profondeurs. Les objets sautés sont ceux rencontrés en dernier
        // dans la liste, donc les plus loin du joueur en pratique.
        let budgetMeduses = 12;
        let budgetLueurs = 60;
        for (const o of MOBILIER) {
            const y = Y(o);
            if (y < -400 || y > H + 400) continue;
            if (o.k === 'meduse' && budgetMeduses-- <= 0) continue;
            if (o.k === 'lueur' && budgetLueurs-- <= 0) continue;
            if (o.k === 'banc') {
                if (y < -40 || y > H + 40) continue;
                const span = L + 240;
                const bx = (((o.x * span + t * o.v * 45 * m) % span) + span) % span - 120;
                cx.fillStyle = 'rgba(200,240,255,.32)';
                for (let i = 0; i < o.n; i++) {
                    const sens = Math.sign(o.v || 1);
                    const fx = bx + (i % 3) * 22 * sens * -1;
                    const fy = y + ((i * 9) % 26) - 12 + Math.sin(t * 2 + i) * 2 * m;
                    cx.beginPath(); cx.ellipse(fx, fy, 7, 2.6, 0, 0, 6.283); cx.fill();
                    cx.beginPath(); cx.moveTo(fx - 6 * sens, fy);
                    cx.lineTo(fx - 11 * sens, fy - 3.5); cx.lineTo(fx - 11 * sens, fy + 3.5); cx.fill();
                }
            } else if (o.k === 'meduse') {
                const jx = o.x * L + Math.sin(t * 0.4 + o.ph) * 20 * m;
                const jy = y + Math.sin(t * 0.9 + o.ph) * 6 * m;
                cx.save(); cx.globalCompositeOperation = 'lighter';
                halo(cx, o.c, 18, vite);
                cx.fillStyle = hexA(o.c, 0.35);
                cx.beginPath(); cx.ellipse(jx, jy, o.s, o.s * 0.75, 0, Math.PI, 0); cx.fill();
                cx.strokeStyle = hexA(o.c, 0.45); cx.lineWidth = 1.2;
                for (let i = 0; i < 4; i++) {
                    const tx = jx - o.s * 0.6 + i * o.s * 0.4;
                    cx.beginPath(); cx.moveTo(tx, jy);
                    cx.quadraticCurveTo(tx + Math.sin(t * 1.5 + i + o.ph) * 6 * m, jy + o.s,
                                        tx + Math.sin(t + i) * 4 * m, jy + o.s * 2);
                    cx.stroke();
                }
                cx.restore();
            } else if (o.k === 'lueur') {
                cx.fillStyle = hexA(o.c, 0.35 + 0.35 * Math.sin(t * 1.7 + o.ph));
                cx.beginPath(); cx.arc(o.x * L, y, o.s, 0, 6.283); cx.fill();
            } else if (o.k === 'cristal' || o.k === 'stalac') {
                const wx = o.cote ? L - paroi(o.d, 1) : paroi(o.d, 0);
                const sens = o.cote ? -1 : 1;
                if (o.k === 'stalac') {
                    cx.fillStyle = 'rgba(6,5,6,.88)';
                    cx.beginPath(); cx.moveTo(wx - 2 * sens, y - 8);
                    cx.lineTo(wx + o.s * sens, y - 2); cx.lineTo(wx - 2 * sens, y + 6); cx.fill();
                    continue;
                }
                cx.save(); halo(cx, o.c, 16, vite); cx.fillStyle = hexA(o.c, 0.75);
                for (let i = 0; i < 3; i++) {
                    const a = (-0.5 + i * 0.5) * 0.9;
                    const len = o.s * (1 - Math.abs(i - 1) * 0.3);
                    cx.beginPath(); cx.moveTo(wx, y - 4);
                    cx.lineTo(wx + Math.cos(a) * len * sens, y + Math.sin(a) * len);
                    cx.lineTo(wx, y + 4); cx.fill();
                }
                cx.restore();
            } else if (o.k === 'nebuleuse') {
                const g = cx.createRadialGradient(o.x * L, y, 0, o.x * L, y, o.s);
                g.addColorStop(0, hexA(o.c, 0.16)); g.addColorStop(1, hexA(o.c, 0));
                cx.fillStyle = g; cx.fillRect(o.x * L - o.s, y - o.s, o.s * 2, o.s * 2);
            } else if (o.k === 'planete') {
                const px = o.x * L;
                if (o.anneau) {
                    cx.strokeStyle = hexA(o.c, 0.4); cx.lineWidth = 3;
                    cx.beginPath(); cx.ellipse(px, y, o.s * 1.7, o.s * 0.35, -0.3, 0, 6.283); cx.stroke();
                }
                const g = cx.createRadialGradient(px - o.s * 0.4, y - o.s * 0.4, o.s * 0.1, px, y, o.s);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, o.c); g.addColorStop(1, 'rgba(0,0,0,.9)');
                cx.fillStyle = g; cx.beginPath(); cx.arc(px, y, o.s, 0, 6.283); cx.fill();
                if (o.cratere) {
                    cx.fillStyle = 'rgba(0,0,0,.18)';
                    [[-0.3, -0.2, 0.18], [0.25, 0.2, 0.12], [0.1, -0.45, 0.08]].forEach(([a, b, r]) => {
                        cx.beginPath(); cx.arc(px + a * o.s, y + b * o.s, r * o.s, 0, 6.283); cx.fill();
                    });
                }
            } else if (o.k === 'roche') {
                const rx = o.x * L, r = o.rot + t * o.vr * m;
                cx.fillStyle = 'rgba(150,140,130,.7)'; cx.beginPath();
                o.pts.forEach((k, i) => {
                    const a = r + (i / o.pts.length) * 6.283;
                    cx[i ? 'lineTo' : 'moveTo'](rx + Math.cos(a) * o.s * k, y + Math.sin(a) * o.s * k);
                });
                cx.fill();
            } else if (o.k === 'trou') {
                const hx = o.x * L;
                // Rayon 40 : le halo le plus large du jeu, donc le plus cher.
                cx.save(); halo(cx, '#ffb347', 40, vite);
                cx.strokeStyle = 'rgba(255,179,71,.8)'; cx.lineWidth = 6;
                cx.beginPath(); cx.ellipse(hx, y, o.s * 1.9, o.s * 0.45, 0.2, 0, 6.283); cx.stroke();
                cx.restore();
                cx.fillStyle = '#000'; cx.beginPath(); cx.arc(hx, y, o.s, 0, 6.283); cx.fill();
                cx.strokeStyle = 'rgba(255,220,150,.7)'; cx.lineWidth = 2;
                cx.beginPath(); cx.arc(hx, y, o.s + 2, 0, 6.283); cx.stroke();
            }
        }
    }

    // ── Le monde ────────────────────────────────────────────────────
    function monde(now, dpx) {
        const my = ligneY();
        const dHaut = cam - my / ECHELLE;
        const dBas = cam + (H - my) / ECHELLE;

        const g = cx.createLinearGradient(0, 0, 0, H);
        for (let k = 0; k <= 4; k++) {
            const c = fondA(dHaut + (dBas - dHaut) * k / 4);
            g.addColorStop(k / 4, `rgb(${c})`);
        }
        cx.fillStyle = g; cx.fillRect(0, 0, L, H);

        const zc = zoneA(cam).c;
        const rg = cx.createRadialGradient(L / 2, my, 0, L / 2, my, Math.max(L, H) * 0.55);
        rg.addColorStop(0, hexA(zc, 0.1)); rg.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = rg; cx.fillRect(0, 0, L, H);

        const sy = my + (0 - cam) * ECHELLE;
        if (sy > 0) {
            const sg = cx.createLinearGradient(0, sy - 220, 0, sy);
            sg.addColorStop(0, hexA(ZONES[0].c, 0));
            sg.addColorStop(1, hexA(ZONES[0].c, 0.16));
            cx.fillStyle = sg; cx.fillRect(0, sy - 220, L, 220);
        }

        fond(now, my, zc, dpx, sy);

        // Les strates et leurs noms.
        ZONES.forEach((z) => {
            const y = my + (z.d - cam) * ECHELLE;
            if (y < -40 || y > H + 40) return;
            // Elles s'effacent en passant sous le HUD du haut, plutôt que de
            // le traverser.
            cx.globalAlpha = clamp((y - 110) / 60);
            if (cx.globalAlpha <= 0) { cx.globalAlpha = 1; return; }
            const lg = cx.createLinearGradient(0, 0, L, 0);
            const a = z.d === 0 ? 0.9 : 0.45;
            lg.addColorStop(0, hexA(z.c, 0)); lg.addColorStop(0.15, hexA(z.c, a));
            lg.addColorStop(0.85, hexA(z.c, a)); lg.addColorStop(1, hexA(z.c, 0));
            if (z.d === 0 && decor === 'ocean') {
                const tt = now / 1000;
                cx.beginPath(); cx.moveTo(0, y);
                for (let x0 = 0; x0 <= L; x0 += 12) {
                    cx.lineTo(x0, y + Math.sin(x0 / 60 + tt * 1.6) * 3 + Math.sin(x0 / 23 - tt * 2.3) * 1.5);
                }
                cx.strokeStyle = lg; cx.lineWidth = 2; cx.stroke();
            } else {
                cx.fillStyle = lg; cx.fillRect(0, y, L, z.d === 0 ? 2 : 1);
            }
            if (z.d === 0) { cx.fillStyle = hexA(z.c, 0.08); cx.fillRect(0, y, L, 26); }
            cx.textAlign = 'left'; cx.textBaseline = 'bottom';
            cx.font = '400 22px "Bebas Neue", Impact, sans-serif';
            cx.fillStyle = hexA(z.c, 0.95);
            const lab = (z.d ? `−${fmt(z.d)} m  ` : '0 m  ') + z.n.toUpperCase();
            const gx = Math.max(16, L * 0.04);
            cx.fillText(lab, gx, y - 6);
            // ⚠️ ON MESURE AVANT DE CHANGER DE POLICE, et c'est tout le piège :
            // `measureText` répond selon le `cx.font` COURANT. Mesurer après
            // être passé en Poppins 12 rendait la largeur du libellé comme
            // s'il était écrit en petit, soit une trentaine de pixels de
            // moins — et le sous-titre venait manger la fin du nom de la
            // strate. Vu à l'écran : « ZONE CRÉPUSCULAIREa lumière s'éteint ».
            const largeurNom = cx.measureText(lab).width;
            cx.font = '500 12px Poppins, system-ui, sans-serif';
            cx.fillStyle = 'rgba(255,255,255,.42)';
            cx.fillText(`· ${z.t}`, gx + largeurNom + 10, y - 9);
            cx.globalAlpha = 1;
        });

        // La ligne de record : le seul repère qui soit à soi.
        if (record > 0) {
            const y = my + (record - cam) * ECHELLE;
            if (y > -20 && y < H + 20) {
                cx.setLineDash([6, 6]);
                cx.strokeStyle = 'rgba(69,208,255,.6)'; cx.lineWidth = 1;
                cx.beginPath(); cx.moveTo(L * 0.3, y); cx.lineTo(L * 0.7, y); cx.stroke();
                cx.setLineDash([]);
                cx.textAlign = 'right'; cx.textBaseline = 'bottom';
                cx.font = '600 11px Poppins, sans-serif';
                cx.fillStyle = 'rgba(69,208,255,.85)';
                cx.fillText(`TON RECORD  −${fmt(record)} m`, L * 0.7, y - 5);
            }
        }

        // La poussière, qui devient traînée quand ça va vite. C'est elle
        // qui donne la sensation de vitesse — sans elle, un fond qui change
        // de couleur ne bouge pas.
        const rapide = Math.abs(dpx);
        let couleur = D.mote.c, derive = D.mote.derive;
        if (decor === 'gouffre' && cam > 3800) { couleur = '#ffb347'; derive = -0.55; }
        const scintille = decor === 'cosmos';
        poussiere.forEach((m) => {
            m.y += -dpx * m.z + (doux ? 0 : derive * m.z);
            if (m.y < -30) m.y += H + 60;
            if (m.y > H + 30) m.y -= H + 60;
            const len = Math.min(140, rapide * m.z * 3.2);
            cx.globalAlpha = m.a * (len > 3 ? 1 : 0.8)
                * (scintille ? 0.55 + 0.45 * Math.sin(now / 400 + m.x * 90) : 1);
            // Rouge quand on REMONTE : le sens de la poussière ne suffit pas
            // à le dire, la couleur oui.
            cx.fillStyle = vitesse < -1 ? '#ff8a8a' : couleur;
            if (len > 3) cx.fillRect(m.x * L, m.y - (dpx > 0 ? 0 : len), m.s * 0.7, len);
            else { cx.beginPath(); cx.arc(m.x * L, m.y, m.s, 0, 6.283); cx.fill(); }
        });
        cx.globalAlpha = 1;

        // Les voisins AVANT soi : c'est sa propre bulle qui doit passer
        // devant quand deux profondeurs se croisent.
        lesAutres(now, my, zc);
        plongeur(now, my, zc, dpx);
        effets(now, my, dpx);
    }

    // ── Le plongeur ─────────────────────────────────────────────────
    // ⚠️ LE PETIT VOILIER TRACÉ À LA MAIN RESTE, ET IL N'EST PAS MORT.
    // C'est le rendu de secours : l'image du bateau arrive par le réseau,
    // la boucle du canvas, elle, démarre à la première image. Entre les
    // deux il y a quelques centaines de millisecondes où il n'y aurait
    // personne à l'écran — et un plongeur absent, c'est un monde où l'on
    // ne sait plus où l'on est. Même chose si le fichier venait à manquer.
    const SILHOUETTE = new Path2D(
        'M8 40 H56 L48 52 H16 Z M31 8 H33 V40 H31 Z M30 12 L30 36 L12 36 Z '
        + 'M35 16 L35 36 L50 36 Z M33 8 L41 11 L33 14 Z');

    // ⚠️ L'IMAGE EST RÉÉCHANTILLONNÉE UNE FOIS, PAS SOIXANTE FOIS PAR
    // SECONDE. Le fichier fait 600 px de large, le bateau en fait 72 à
    // l'écran : laisser `drawImage` réduire la source à chaque image, c'est
    // un filtrage de 600×448 par frame, pour un résultat toujours
    // identique. On le fait une fois dans un canvas hors écran, à la taille
    // exacte en pixels physiques, et on ne recommence que si la densité
    // change — zoom, écran externe, ou baisse automatique de `densite`.
    //
    // ⚠️ LA TAILLE SORT DE LA MESURE DU FICHIER, pas de l'œil. Le bateau
    // n'occupe que 60 % de la largeur de l'image et 86 % de sa hauteur, le
    // reste est du vide et quelques bulles : à 84 px de large, la coque et
    // les mâts tiennent dans 50×54, donc dans le cercle de 41 de rayon avec
    // quatre pixels de marge au point le plus large.
    //
    // ⚠️ LA BULLE GRANDIT AVEC LUI, ET C'EST POUR ÇA QUE LE RAPPORT EST
    // ÉCRIT ICI. Un bateau agrandi dans une bulle inchangée touche le
    // liseré à chaque roulis, et un bateau qui touche sa bulle n'est plus
    // dedans — vu à 72 px dans un cercle de 32. Le rapport largeur/rayon
    // vaut 2,06 : c'est lui qu'il faut garder en changeant la taille, pas
    // les nombres. Le rayon suit dans `plongeur()`.
    // ⚠️ 84×63 ET PLUS 80×60, demandé par Adem le 3 décembre 2026 (« trois
    // ou quatre pixels de plus »). Les trois nombres bougent ENSEMBLE — la
    // largeur, la hauteur et le rayon de la bulle — parce que c'est le
    // rapport 2,06 qui tient le bateau à l'intérieur de son verre, pas les
    // valeurs. 84 / 2,06 = 40,8, d'où le rayon à 41.
    // ⚠️ 96×72 ET RAYON 47 DEPUIS LE 5 DÉCEMBRE 2026, Adem : « augmente encore
    // un peu la taille du bateau ». Même règle : 96 / 2,06 = 46,6, d'où 47.
    // 🎨 UN BATEAU PAR JOUEUR depuis la boutique (12 déc. 2026) : Thousand Sunny pour
    // tous par défaut, et ceux qu'on achète (cosmetiques.js). ⚠️ Les images se
    // chargent À LA DEMANDE, au premier plongeur qui en porte un : quatre
    // fichiers de 50 Ko qu'on ne verra peut-être jamais n'ont rien à faire au
    // chargement de la page. Les quatre font 600×448, le même cadre que le
    // Sunny : la bulle et le décalage de masse restent justes.
    const BATO_IMG = { sunny: '/bateau/sunny.webp', merry: '/bateau/merry.webp', maxim: '/bateau/maxim.webp', dutchman: '/bateau/dutchman.webp', bigmom: '/bateau/bigmom.webp', flamingo: '/bateau/flamingo.webp', nelson: '/bateau/nelson.webp' };
    const BATOS = {};
    function imageBato(id) {
        const k = BATO_IMG[id] ? id : 'merry';
        if (!BATOS[k]) { const im = new Image(); im.src = BATO_IMG[k]; BATOS[k] = im; }
        return BATOS[k];
    }
    const BATO = imageBato('merry');   // le bateau de tous (18 dec. 2026)
    let monBato = 'merry';
    // ⚠️ ILS SUIVENT LA TAILLE DE L'ÉCRAN DEPUIS LE 7 DÉC. 2026 (Adem, capture
    // en 2K : le bateau y faisait la moitié de ce qu'il paraît en 1080p).
    // Paliers et non continu : `batoRendu` garde un canvas PAR TAILLE. Les
    // paliers sont ceux de `.dive-bas > *` et `.dive-prof` dans
    // home-dive.css — le bateau, la profondeur et la carte grandissent
    // ensemble. Le rapport 2,06 est gardé : les trois bougent d'un bloc.
    const BATO_BASE_L = 96, BATO_BASE_H = 72, BULLE_BASE_R = 47;
    let BATO_L = BATO_BASE_L, BATO_H = BATO_BASE_H;
    // Le rayon de la bulle, celle du joueur comme celles des voisins. Il
    // suit la largeur du bateau et n'a pas à être réglé séparément.
    let BULLE_R = BULLE_BASE_R;
    function echelleBato() {
        // ⚠️ DESCENDU LE 8 DÉC. 2026 (Adem : « un peu trop grands depuis le 2K ») :
        // 1.85 / 1.45 / 1.2 → 1.55 / 1.3 / 1.1. Les paliers restent ceux de la CSS.
        const e = L >= 2200 && H >= 1200 ? 1.55 : L >= 1600 && H >= 850 ? 1.3 : L >= 1100 ? 1.1 : 1;
        BATO_L = Math.round(BATO_BASE_L * e);
        BATO_H = Math.round(BATO_BASE_H * e);
        BULLE_R = Math.round(BULLE_BASE_R * e);
    }
    // ⚠️ UN CACHE PAR TAILLE, ET IL EST BORNÉ. Il y en a deux en usage — le
    // bateau du joueur et celui, plus petit, des autres plongeurs — plus une
    // paire supplémentaire le jour où la densité change en cours de partie.
    // La borne est là pour que personne n'ait l'idée d'appeler cette
    // fonction avec une taille qui varie : ce serait un canvas neuf à chaque
    // image, soit l'inverse exact de ce que le cache sert à éviter.
    const batoCaches = new Map();
    function batoRendu(l, h, id) {
        let img = imageBato(id);
        // Pas encore chargé : le Sunny en attendant, plutôt qu'un trou dans la bulle.
        if (!img.complete || !img.naturalWidth) { img = BATO; id = 'merry'; }
        if (!img.complete || !img.naturalWidth) return null;
        const cle = (BATO_IMG[id] ? id : 'merry') + ':' + Math.round(l) + 'x' + Math.round(h) + '@' + DPR.toFixed(3);
        const vu = batoCaches.get(cle);
        if (vu) return vu;
        // ⚠️ Deux tailles × quatre bateaux au plus : la borne monte avec eux.
        if (batoCaches.size > 12) batoCaches.clear();
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(l * DPR));
        c.height = Math.max(1, Math.round(h * DPR));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        batoCaches.set(cle, c);
        return c;
    }

    // ── Les autres plongeurs ────────────────────────────────────────
    // ⚠️ ILS DESCENDENT, ILS NE SE TÉLÉPORTENT PAS. Le serveur ne donne
    // qu'une profondeur par joueur et par manche ; si on la posait telle
    // quelle, les bateaux des autres sauteraient d'un trait pendant que le
    // sien glisse. Chacun garde donc son `de` (là où il était) et son `a`
    // (où il va), et avance avec `adouci` — la MÊME courbe que la caméra.
    // Résultat : tout le monde part et arrive ensemble, et un voisin qui
    // plonge plus profond se voit partir devant.
    //
    // ⚠️ LA COLONNE EST TIRÉE DE L'IDENTIFIANT, PAS DU RANG. Avec le rang,
    // un joueur qui double son voisin changerait de colonne au milieu de la
    // descente. Avec l'identifiant, chacun garde la sienne toute la partie.
    //
    // ⚠️ MÊME TAILLE QUE SOI, ET C'EST UN CHOIX DE LISIBILITÉ, PAS DE
    // SYMÉTRIE. Dessinés en petit, les voisins se lisaient comme des
    // pastilles de HUD posées sur le décor ; à la même taille, ce sont des
    // bateaux dans la même eau, et la profondeur seule dit qui mène. Ce qui
    // distingue le joueur, c'est son liseré vif et son halo — eux ont un
    // cercle sourd et pas de lueur.
    let sceauVip = null;   // l image du badge, demandee au premier VIP croise
    const autres = [];

    // ── L'ÉCHO : le voisin vient de boucler sa réponse ──────────────
    // ⚠️ DE L'AIR QUI S'ÉCHAPPE, PAS UN ANNEAU. L'onde concentrique était le
    // premier réflexe, mais ce geste est déjà pris : l'atterrissage en
    // dessine une (voir `ondes`, dans `plongeur`). Deux cercles qui
    // s'élargissent pour deux événements sans rapport, et on ne sait plus
    // lequel on regarde.
    //
    // La ressource du mode s'appelle LE SOUFFLE. Un joueur qui vient de
    // répondre lâche donc une poignée de bulles d'air par le haut de sa
    // coque : c'est le vocabulaire du mode, et c'est la seule chose qu'un
    // bateau scellé dans de la résine puisse faire voir de l'extérieur.
    //
    // ⚠️ AUCUNE PARTICULE N'EST STOCKÉE, et c'est délibéré. Le fichier porte
    // déjà la leçon des étincelles (voir `dts` dans `effets`) : une liste de
    // particules qui se vide au rythme des images s'allonge quand la machine
    // rame. Ici chaque bulle est une FONCTION de l'âge du souffle et de son
    // indice — rien à allouer, rien à ramasser, et le plafond est le nombre
    // de plongeurs, par construction. À trente, c'est au pire cent vingt
    // petits arcs pendant une seconde.
    // ⚠️ 1 250, ET C'EST LA SOMME DES DEUX LIGNES SUIVANTES. La dernière
    // bulle part à `4 × ECHO_PAS` et met `ECHO_BULLE` à monter : écrire ici
    // un chiffre plus court couperait le souffle au milieu de sa course.
    const ECHO = 1250;         // le souffle, du départ à l'effacement
    const ECHO_BULLE = 820;    // la montée d'une bulle
    const ECHO_PAS = 90;       // ce qui sépare deux bulles du même souffle

    // ── ET LA TRACE RESTE ───────────────────────────────────────────
    // ⚠️ L'ÉTAT SURVIT À L'EFFET, parce que ce n'est pas la même
    // information. Le souffle dit « il vient de répondre » ; le liseré
    // allumé dit « il a répondu », et celui-là doit tenir jusqu'au
    // dévoilement. C'est ce qui rend la flotte lisible d'un coup d'œil
    // pendant qu'on cherche : liserés vifs, ceux qui ont posé ; cercles
    // sourds, ceux qui cherchent encore.
    //
    // Et c'est précisément ce qui remplace le « 3/9 ont répondu » retiré de
    // sous le champ le 4 décembre 2026 : Adem n'en voulait plus comme texte,
    // au milieu de l'énoncé. Dans l'eau, à côté du bateau, la même chose ne
    // coûte pas un mot et ne tire pas l'œil hors de la question.
    function souffler(o, now) { o.pose = true; o.ping = now; }

    // ── Où se range la flotte, et à quelle taille ───────────────────
    // ⚠️ LES COLONNES SE CALCULENT, ELLES NE SONT PLUS UNE LISTE. Avant, il
    // y en avait huit, écrites à la main ; au neuvième voisin on repartait
    // au début et deux bateaux se posaient EXACTEMENT l'un sur l'autre,
    // pseudos compris. Adem l'a vu à dix, le 3 décembre 2026, et a tranché :
    // le salon monte à trente, et c'est à la flotte de se serrer.
    //
    // De part et d'autre, en s'éloignant du joueur, qui garde le centre.
    // Deux règles seulement :
    //   • on part aussi près de lui que sa bulle le permet, et plus près
    //     quand on est nombreux — à trente, les 0,14 d'avant gaspillaient
    //     un quart de la largeur en vide central ;
    //   • le pas vaut 0,12 tant qu'on tient, puis il se resserre pour que
    //     le dernier reste à `BORD` du centre.
    //
    // ⚠️⚠️ `BORD` PLACE UN CENTRE, PAS UNE BULLE, ET C'ÉTAIT LE BUG (8 déc.
    // 2026, Adem : « il ne faut pas, quel que soit le nombre de joueurs, que
    // les bulles les plus à gauche et à droite touchent les bords »). À 0,47
    // le centre de la bulle extrême tombe à 3 % de la largeur du bord,
    // pendant que son RAYON est décidé ailleurs, par l'écart entre colonnes :
    // les deux nombres ne se parlaient pas. Mesuré sur douze largeurs — ça
    // débordait **dès huit joueurs partout**, de 3 px en 1920 à 19 px en
    // 1100, et ça ne frôlait qu'en 2K.
    //
    // Deux choses le ferment, et il faut LES DEUX. La bride de
    // `tailleAutres` est la vraie garantie (voir plus bas) ; elle suffirait
    // si le rayon pouvait toujours rétrécir, mais il a un PLANCHER de 11 px
    // — en dessous un bateau n'est plus un bateau. Sur un écran étroit c'est
    // le plancher qui gagne et la bulle redéborde (mesuré : −0,2 px d'air à
    // 360 px et 13 joueurs). D'où le second garde-fou, ici : **le bord
    // RENTRE quand la bulle au plancher n'y tiendrait pas.**
    //
    // ⚠️ ET SEULEMENT DANS CE CAS-LÀ. Baisser `BORD` pour tout le monde
    // marchait aussi, mais ça resserre le pas sur TOUS les écrans, donc ça
    // avance de deux joueurs le moment où deux bulles se touchent sur
    // téléphone (mesuré : 600 px passait de 23 à 21 joueurs). Rentré
    // seulement quand il le faut, le premier chevauchement ne bouge d'aucune
    // largeur — c'est le seul réglage des trois essayés qui ne paie rien.
    //
    // Pire cas après : 6 px d'air, à 320 px et sept joueurs.
    //
    // ⚠️ `JOUR_BORD` est déclaré ICI et pas à côté de `tailleAutres`, qui est
    // pourtant son autre usage : `colonnes` s'en sert, et une `const` lue
    // avant sa déclaration lèverait une ReferenceError. Ça ne pète pas
    // aujourd'hui — les deux ne tournent qu'une fois le module monté — mais
    // c'est le genre de piège qu'un appel déplacé réveille en silence.
    const JOUR_BORD = 6;   // le jour gardé entre la bulle extrême et le bord
    const BORD = 0.47;
    function colonnes(n) {
        // ⚠️ `L` vaut 0 avant le premier `redimensionner` — `voisins()` peut
        // arriver d'abord. Sans la garde, `0.5 - 17/0` rend -Infinity et
        // toutes les colonnes sortent fausses.
        const bord = L > 0 ? Math.min(BORD, 0.5 - (11 + JOUR_BORD) / L) : BORD;
        const debut = n > 8 ? 0.085 : 0.14;
        const paires = Math.ceil(n / 2);
        const pas = paires > 1 ? Math.min(0.12, (bord - debut) / (paires - 1)) : 0;
        const out = [];
        for (let i = 0; i < n; i++) {
            out.push((i % 2 === 0 ? -1 : 1) * (debut + Math.floor(i / 2) * pas));
        }
        return out;
    }

    // ⚠️ ET LA TAILLE SUIT LE PAS, parce que serrer les colonnes sans
    // rapetisser les bulles revient à les faire se chevaucher autrement.
    // On prend 45 % de l'écart comme rayon : il reste un dixième d'écart
    // entre deux liserés, ce qui suffit à les lire comme deux bulles.
    // Plancher à 11 px — en dessous, un bateau n'est plus un bateau.
    // ⚠️ ARRONDI, ET C'EST OBLIGATOIRE : `batoRendu` garde un canvas par
    // taille et n'en tolère que six. Une taille qui varierait en continu
    // fabriquerait un canvas par image, soit l'inverse du cache.
    // ⚠️ ET LA BULLE NE DOIT JAMAIS ATTEINDRE LE BORD DU CADRE, quel que
    // soit le nombre de joueurs : c'est la demande du 8 déc. 2026, et c'est
    // ICI qu'elle se tient, pas dans `BORD` — lui ne place qu'un centre.
    // On prend la place qui reste entre le centre de la colonne la plus
    // écartée et le bord, moins un jour. C'est une BORNE, donc `floor` et
    // pas `round` : arrondir au-dessus rendrait le demi-pixel qu'on vient
    // de retirer. (`JOUR_BORD` est déclaré plus haut, avec `BORD`.)
    function tailleAutres(n) {
        if (n <= 1) return BULLE_R;
        // ⚠️ `colonnes` était appelée DEUX FOIS ici, donc deux tableaux
        // alloués à chaque image. Une seule suffit.
        const cols = colonnes(n);
        const pas = cols[2] !== undefined
            ? Math.abs(cols[2]) - Math.abs(cols[0]) : 0.12;
        // Les colonnes vont du centre vers l'extérieur : la dernière est la
        // plus écartée, sans avoir à parcourir le tableau.
        const place = Math.floor((0.5 - Math.abs(cols[cols.length - 1])) * L) - JOUR_BORD;
        return Math.max(11, Math.min(BULLE_R, place, Math.round(pas * L * 0.45)));
    }

    function lesAutres(now, my, zc) {
        if (!autres.length) return;
        // ⚠️ TOUT SE DÉDUIT DU NOMBRE, À CHAQUE IMAGE. C'est trois
        // multiplications : moins cher que de garder un état à synchroniser
        // avec les arrivées et les départs.
        const AUTRE_R = tailleAutres(autres.length);
        const lBato = AUTRE_R * (BATO_L / BULLE_R);
        const hBato = AUTRE_R * (BATO_H / BULLE_R);
        // Le pseudo rapetisse avec la bulle, puis s'efface — à trente, vingt
        // pseudos qui se chevauchent valent moins que pas de pseudo du tout,
        // et le classement les donne de toute façon.
        // ⚠️ LE SEUIL EST SUR LE RAYON, PAS SUR LA POLICE, et c'est une
        // correction vue au rendu : en le liant à la taille du texte, les
        // noms disparaissaient dès vingt joueurs alors qu'il restait 60 px
        // par bulle — largement de quoi lire un pseudo de huit pixels. On
        // plancher donc la police à 8 et on juge sur la place disponible.
        const police = Math.max(8, Math.round(AUTRE_R * 0.27));
        const nomsLisibles = AUTRE_R >= 22;
        cx.textAlign = 'center';
        cx.textBaseline = 'top';
        if (nomsLisibles) cx.font = '600 ' + police + 'px Poppins, system-ui, sans-serif';
        autres.forEach((a, i) => {
            const p = a.duree > 0 ? clamp((now - a.t0) / a.duree) : 1;
            a.d = a.de + (a.a - a.de) * adouci(p);
            const y = my + (a.d - cam) * ECHELLE;
            // Hors champ : rien. Un voisin à mille mètres n'est pas « hors
            // cadre », il est LOIN — et c'est l'information.
            if (y < -70 || y > H + 70) return;
            const x = L / 2 + a.c * L;
            // Le joueur éclot le premier, les voisins ensuite, de gauche à
            // droite de la liste : voir `eclore`.
            const e = eclore(now, i + 1);
            if (e <= 0) return;
            const r = AUTRE_R * (1 + 1.1 * (1 - e));

            cx.save();
            cx.globalAlpha = e;
            cx.translate(x, y);
            const vg = cx.createRadialGradient(-r * 0.3, -r * 0.36, r * 0.08, 0, 0, r);
            vg.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
            vg.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
            cx.fillStyle = vg;
            cx.beginPath(); cx.arc(0, 0, r, 0, 6.283); cx.fill();
            const cache = batoRendu(lBato, hBato, a.bateau);
            if (cache) {
                cx.globalAlpha = e * 0.78;
                // Le décalage de deux pixels suit la taille : il corrige le
                // centrage de la MASSE du bateau, pas une marge absolue.
                const d = 2 * (AUTRE_R / BULLE_R);
                cx.drawImage(cache, -lBato / 2 + d, -hBato / 2 - d, lBato, hBato);
                cx.globalAlpha = e;
            }
            // ── LE LISERÉ DIT OÙ IL EN EST ──────────────────────────
            // Sourd tant qu'il cherche ; à la couleur de la strate dès qu'il
            // a posé, et blanchi le temps du souffle.
            //
            // ⚠️ LA COULEUR DE LA STRATE, ET PAS DU BLANC PLUS VIF : les
            // pseudos des voisins sont déjà du blanc à demi effacé, donc du
            // blanc ne se distingue de rien. La strate, elle, prend la
            // couleur de l'eau où toute la flotte se trouve — le voisin qui
            // a posé est de la même eau que le joueur.
            //
            // ⚠️ ET SANS HALO, parce que c'est ce qui reste au joueur. Son
            // bateau garde sa lueur, son reflet et sa bulle qui respire ; un
            // voisin allumé ne lui ressemble pas pour autant.
            const flash = (doux || !a.ping) ? 0 : 1 - clamp((now - a.ping) / ECHO);
            if (a.pose) {
                cx.strokeStyle = hexA(zc, 0.34 + 0.46 * flash);
                cx.lineWidth = 1.4 + 0.7 * flash;
            } else {
                cx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                cx.lineWidth = 1;
            }
            cx.beginPath(); cx.arc(0, 0, r, 0, 6.283); cx.stroke();

            // ── LE SOUFFLE ──────────────────────────────────────────
            // Trois à cinq bulles selon la place : à trente plongeurs, cinq
            // bulles d'un pixel autour d'une coque de onze ne font pas un
            // souffle, elles font du bruit. C'est le liseré qui porte
            // l'information quand la flotte est serrée ; le souffle est le
            // détail qu'on gagne quand il y a de la place.
            if (flash > 0) {
                const nb = AUTRE_R >= 30 ? 5 : AUTRE_R >= 18 ? 4 : 3;
                cx.strokeStyle = 'rgba(210, 245, 255, 0.55)';
                cx.lineWidth = 1;
                for (let b = 0; b < nb; b++) {
                    const p = clamp((now - a.ping - b * ECHO_PAS) / ECHO_BULLE);
                    if (p <= 0 || p >= 1) continue;
                    // Elles sortent en alternance de part et d'autre du mât,
                    // montent, et ondulent en montant.
                    const bx = (b % 2 ? 1 : -1) * r * (0.12 + 0.2 * (b % 3))
                             + Math.sin(p * 5 + b) * r * 0.1;
                    const by = -r * (0.45 + p * 1.9);
                    // Elles grossissent en remontant — la pression tombe —
                    // et s'effacent avant d'avoir quitté le champ.
                    cx.globalAlpha = e * Math.min(1, p * 5) * (1 - p) * 0.9;
                    cx.beginPath();
                    cx.arc(bx, by, Math.max(0.9, r * (0.075 + 0.03 * p)), 0, 6.283);
                    cx.stroke();
                }
                cx.globalAlpha = e;
            }
            cx.restore();

            if (!nomsLisibles) return;
            cx.globalAlpha = e;
            cx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            const yn = y + AUTRE_R + Math.max(3, police * 0.5);
            cx.fillText(a.nom, x, yn);
            // 認 Le badge VIP, au bout du nom. ⚠️ Une image pas encore arrivée ne se dessine pas.
            if (a.vip) {
                if (!sceauVip) { sceauVip = new Image(); sceauVip.src = '/vip.svg'; }
                if (sceauVip.naturalWidth) { const l = police * 1.15, bas = cx.textBaseline === 'top' ? police * 0.5 : cx.textBaseline === 'middle' ? 0 : -police * 0.35; cx.drawImage(sceauVip, x + cx.measureText(a.nom).width / (cx.textAlign === 'center' ? 2 : 1) + police * 0.28, yn + bas - l / 2, l, l); }
            }
            cx.globalAlpha = 1;
        });
    }

    // ── L'entrée en scène ───────────────────────────────────────────
    // ⚠️ ELLE SE JOUE PENDANT QUE LE SERVEUR RETIENT LA PREMIÈRE QUESTION,
    // et les deux durées doivent rester d'accord : `DELAI_ENTREE` dans
    // `server-dive.js`. Si l'entrée dépassait, le souffle aurait commencé à
    // courir derrière un voile noir.
    //
    // Trois gestes, et pas un de plus : le voile se lève, les bulles se
    // ferment autour des bateaux l'une après l'autre, la flotte s'enfonce
    // sous la surface. C'est l'image de l'équipage qu'on enduit de résine
    // avant de plonger — tenue en une seconde et demie.
    let entree0 = 0;
    const ENTREE = 1700;         // la séquence entière
    const ENTREE_VOILE = 620;    // le noir qui se lève
    const ENTREE_PAS = 130;      // d'un bateau au suivant
    const ENTREE_BULLE = 560;    // une bulle qui se ferme
    const ENTREE_HAUT = 260;     // mètres au-dessus de la surface au départ

    // L'avancement de l'éclosion du bateau numéro `i` : 0 avant son tour,
    // 1 une fois en place. Hors entrée, tout vaut 1.
    function eclore(now, i) {
        if (!entree0) return 1;
        return clamp((now - entree0 - i * ENTREE_PAS) / ENTREE_BULLE);
    }

    function plongeur(now, my, zc, dpx) {
        const x = L / 2, t = now / 1000, m = doux ? 0 : 1;
        const rapide = Math.abs(dpx);

        // La traînée derrière le plongeur, dans le sens de la marche.
        const traine = Math.min(220, rapide * 6);
        if (traine > 4) {
            const tg = cx.createLinearGradient(0, my - (vitesse > 0 ? traine : -traine), 0, my);
            tg.addColorStop(0, hexA(zc, 0));
            tg.addColorStop(1, hexA(zc, 0.55));
            cx.fillStyle = tg;
            if (vitesse > 0) cx.fillRect(x - 3, my - traine, 6, traine);
            else cx.fillRect(x - 3, my, 6, traine);
        }

        // ── CE QUI FILE LE LONG DE LA COQUE QUAND ON DESCEND ────────
        // ⚠️ DANS TOUS LES DÉCORS, PLUS SEULEMENT DANS L'OCÉAN. C'était
        // `decor === 'ocean'` et rien d'autre : dans l'espace, le gouffre ou
        // l'abîme, rien ne quittait la coque et une plongée de mille mètres
        // ne se distinguait pas d'une image fixe. Adem l'a dit en partie, le
        // 4 décembre 2026, en jouant dans la ceinture d'astéroïdes : « on ne
        // les voit pas couler, et sans bulles ».
        //
        // Le mouvement est le même partout — ça remonte le long de l'écran à
        // la vitesse de la descente, c'est ÇA qui dit qu'on tombe. Seule la
        // couleur change : l'air a sa teinte propre dans l'eau, ailleurs on
        // prend celle de la strate traversée, et les particules se lisent
        // comme de la poussière, des braises ou des débris selon le décor.
        //
        // ⚠️ `cam >= 0` NE VAUT QUE POUR L'OCÉAN, parce que c'est le seul
        // décor qui a une SURFACE : au-dessus, on est à l'air libre et des
        // bulles n'auraient pas de sens. L'espace n'a pas de surface.
        const sousLEau = decor !== 'ocean' || cam >= 0;
        if (sousLEau) {
            if (!doux && (vitesse > 30 || Math.random() < 0.05) && bulles.length < 60) {
                bulles.push({ x: x + (Math.random() - 0.5) * 26, y: my + 10,
                              r: 1.5 + Math.random() * 3, v: 0.6 + Math.random() * 0.8, ph: Math.random() * 6 });
            }
            cx.strokeStyle = decor === 'ocean' ? 'rgba(210,245,255,.55)' : hexA(zc, 0.5);
            cx.lineWidth = 1;
            for (let i = bulles.length - 1; i >= 0; i--) {
                const b = bulles[i];
                b.y += -dpx * 0.9 - b.v;
                b.x += Math.sin(now / 300 + b.ph) * 0.3;
                if (b.y < -20 || b.y > H + 20) { bulles.splice(i, 1); continue; }
                cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 6.283); cx.stroke();
            }
        } else { bulles.length = 0; }

        // ⚠️ LA BULLE DE RÉSINE SE DESSINE EN DEUX TEMPS, DE PART ET
        // D'AUTRE DU BATEAU : le verre derrière, le liseré et le reflet
        // par-dessus. Peinte d'un bloc avant, elle disparaîtrait sous la
        // coque ; peinte d'un bloc après, le bateau serait POSÉ dessus au
        // lieu d'être dedans. C'est cet ordre-là, et lui seul, qui donne
        // l'enveloppe de l'équipage descendant vers l'île des hommes-
        // poissons.
        //
        // ⚠️ ELLE REMPLACE LE CERCLE QUI RESPIRAIT ICI. Il disait « c'est
        // toi » et battait même à l'arrêt ; le liseré de la bulle fait les
        // deux — il respire (41 à 45 de rayon) et il entoure. Les garder
        // tous les deux donnait deux anneaux concentriques à quatre pixels
        // l'un de l'autre, ce qui se lit comme un défaut de rendu.
        const pente = clamp(vitesse / 2500, -0.35, 0.35);
        const tangue = Math.sin(t * 2) * 2 * m;
        // L'éclosion : la bulle du joueur se ferme la première (indice 0).
        const ecl = eclore(now, 0);
        const rb = (BULLE_R + (doux ? 0 : (Math.sin(t * 2.2) + 1) * 2)) * (1 + 1.1 * (1 - ecl));

        // ── LE VERRE, DERRIÈRE ──
        // ⚠️ LA BULLE NE SUIT LE TANGAGE QU'À MOITIÉ. À plein, l'ensemble
        // monte et descend d'un bloc comme un logo ; à zéro, le bateau
        // traverse le verre. À la moitié, il flotte DEDANS.
        cx.save();
        cx.globalAlpha = ecl;
        cx.translate(x, my + tangue * 0.5);
        const vg = cx.createRadialGradient(-rb * 0.3, -rb * 0.36, rb * 0.08, 0, 0, rb);
        vg.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
        vg.addColorStop(0.5, hexA(zc, 0.1));
        vg.addColorStop(1, hexA(zc, 0.03));
        cx.fillStyle = vg;
        cx.beginPath(); cx.arc(0, 0, rb, 0, 6.283); cx.fill();
        cx.restore();

        // ── LE BATEAU, DEDANS ──
        cx.save();
        cx.globalAlpha = ecl;
        cx.translate(x, my + tangue);
        cx.rotate(Math.sin(t * 1.3) * 0.07 * m + pente);
        const cache = batoRendu(BATO_L, BATO_H, monBato);
        if (cache) {
            // ⚠️ DEUX PIXELS EN HAUT ET À DROITE, ET ILS SE VOIENT. La boîte
            // opaque du fichier est centrée, mais la MASSE du bateau ne
            // l'est pas : la figure de proue et l'os partent vers le bas à
            // gauche, le pont est vide en haut à droite. Centré sur la
            // boîte, l'étrave frôlait le liseré pendant que le mât flottait
            // dans le vide. Centré sur la masse, il est posé dans sa bulle.
            cx.drawImage(cache, -BATO_L / 2 + 2, -BATO_H / 2 - 2, BATO_L, BATO_H);
        } else {
            // Le secours : le voilier tracé, taillé comme avant.
            cx.scale(0.82, 0.82);
            cx.translate(-32, -32);
            const g = cx.createLinearGradient(0, 4, 0, 60);
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, zc); g.addColorStop(1, hexA(zc, 0.8));
            cx.fillStyle = g;
            halo(cx, zc, 26, Math.abs(dpx) > VITE * 2.5);
            cx.fill(SILHOUETTE, 'evenodd');
        }
        cx.restore();

        // ── LE VERRE, PAR-DESSUS ──
        // Le plongeur garde un halo plus longtemps que le décor : c'est le
        // seul objet que l'œil suit, et il reste au même endroit de l'écran.
        cx.save();
        cx.globalAlpha = ecl;
        cx.translate(x, my + tangue * 0.5);
        halo(cx, zc, 18, Math.abs(dpx) > VITE * 2.5);
        cx.strokeStyle = hexA(zc, 0.5);
        cx.lineWidth = 1.2;
        cx.beginPath(); cx.arc(0, 0, rb, 0, 6.283); cx.stroke();
        // Le reflet, sans l'ombre portée du liseré : une bulle sans point
        // de lumière est un disque.
        cx.shadowBlur = 0; cx.shadowColor = 'transparent';
        cx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        cx.beginPath();
        cx.ellipse(-rb * 0.5, -rb * 0.5, rb * 0.13, rb * 0.06, -0.5, 0, 6.283);
        cx.fill();
        cx.restore();

        // ── PAS DE « TOI » SOUS LE BATEAU ───────────────────────────
        // ⚠️ IL A ÉTÉ ÉCRIT ICI, PUIS RETIRÉ LE MÊME JOUR, le 4 décembre
        // 2026, et les deux décisions sont d'Adem. Ajouté le matin devant
        // une capture à trente bateaux — la flotte s'étire sur toute la
        // largeur et on ne savait plus lequel suivre. Retiré le soir, une
        // fois la règle de droite en place : celle-ci porte le losange de
        // couleur du joueur au milieu des points blancs des autres, et le
        // dire une seconde fois sous la coque ne faisait que répéter.
        // Son bateau reste identifiable par ce qu'il est — plus gros, avec
        // un halo, un reflet, une bulle qui respire, et toujours au centre.
        //
        // Si le besoin revient, le texte se remet ici en quatre lignes :
        // `fillText` centré sur `x`, à `my + rb + 7`, dans `hexA(zc, 0.85)`,
        // l'espacement des lettres posé à la main (jamais `ctx.letterSpacing`,
        // qui fuit hors du `restore()` sur certains moteurs et espacerait
        // aussi les pseudos des voisins).

        // ── L'ONDE D'ATTERRISSAGE ──
        // Une ellipse très aplatie, pas un cercle : vue de côté dans un
        // monde vertical, une onde qui part à l'horizontale se lit comme un
        // sonar. Un cercle parfait ressemblerait à une bulle.
        for (let i = ondes.length - 1; i >= 0; i--) {
            const o = ondes[i];
            const p = (now - o.t0) / 900;
            if (p >= 1) { ondes.splice(i, 1); continue; }
            cx.strokeStyle = hexA(o.c, (1 - p) * 0.9);
            cx.lineWidth = 2;
            cx.beginPath();
            cx.ellipse(x, my, 20 + p * 220, 6 + p * 40, 0, 0, 6.283);
            cx.stroke();
        }
    }

    // ── Ce qui se joue par-dessus tout ──────────────────────────────
    function effets(now, my, dpx) {
        const x = L / 2, rapide = Math.abs(dpx);

        // Les lignes de vitesse, à la couleur du palier atteint : c'est
        // elles qui disent la VIOLENCE de la descente. Une réponse commune
        // en produit trois, une abyssale en remplit l'écran.
        if (rapide > 3 && !doux) {
            cx.save();
            cx.globalCompositeOperation = 'lighter';
            const n = Math.min(40, Math.round(rapide * 1.5));
            for (let i = 0; i < n; i++) {
                const lx = (i * 137.5 + now * 0.02) % L;
                const ly = ((((i * 91.7 + now * (dpx > 0 ? -1.6 : 1.6)) % (H + 200)) + H + 200) % (H + 200)) - 100;
                const len = Math.min(260, rapide * (6 + (i % 5) * 3));
                const g = cx.createLinearGradient(0, ly, 0, ly + len);
                g.addColorStop(0, hexA(couleurPlongee, 0));
                g.addColorStop(1, hexA(couleurPlongee, 0.22 + (i % 3) * 0.08));
                cx.fillStyle = g;
                cx.fillRect(lx, ly, 1.2 + (i % 2), len);
            }
            cx.restore();
        }

        // ⚠️ LE VRAI TEMPS ÉCOULÉ, PAS 1/60 EN DUR — et c'est la correction
        // la plus importante de tout ce fichier.
        //
        // Le prototype écrivait `const dts = 1/60`, ce qui suppose soixante
        // images par seconde. Quand ça tient, c'est exact. Quand ça rame,
        // c'est une SPIRALE : à trente images par seconde, chaque étincelle
        // met deux fois plus de temps réel à mourir, donc il y en a deux
        // fois plus à l'écran, donc ça rame davantage, donc elles durent
        // encore plus. Adem l'a décrit exactement : « la première grosse
        // plongée ça allait, les suivantes non » — la première laissait ses
        // étincelles derrière elle, qui alourdissaient la deuxième.
        //
        // Avec le vrai delta, une étincelle meurt au bout de sa seconde,
        // que la machine en ait affiché soixante images ou douze.
        const dts = Math.min(0.1, dernierDt);
        for (let i = etincelles.length - 1; i >= 0; i--) {
            const p = etincelles[i];
            p.vie += dts;
            if (p.vie >= p.max) { etincelles.splice(i, 1); continue; }
            p.vx *= 0.95; p.vy *= 0.95;
            p.x += p.vx * dts; p.y += p.vy * dts;
            cx.globalAlpha = 1 - p.vie / p.max;
            cx.fillStyle = p.c;
            cx.beginPath(); cx.arc(x + p.x, my + p.y, p.s, 0, 6.283); cx.fill();
        }
        cx.globalAlpha = 1;

        // Le gain, qui monte et s'efface à côté du plongeur.
        for (let i = flottants.length - 1; i >= 0; i--) {
            const f = flottants[i];
            const p = (now - f.t0) / 1500;
            if (p >= 1) { flottants.splice(i, 1); continue; }
            cx.globalAlpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
            cx.font = `400 ${f.gros ? 46 : 34}px "Bebas Neue", Impact, sans-serif`;
            cx.textAlign = 'left'; cx.textBaseline = 'middle';
            cx.fillStyle = f.c;
            // Un seul texte à l'écran : son halo est négligeable, on le garde
            // même à pleine vitesse. C'est le chiffre que le joueur cherche.
            cx.shadowColor = f.c; cx.shadowBlur = 18;
            cx.fillText(f.txt, x + 44, my - 10 - p * 50);
            cx.shadowBlur = 0;
        }
        cx.globalAlpha = 1;

        if (eclair) {
            const p = (now - eclair.t0) / 450;
            if (p >= 1) eclair = null;
            else {
                cx.fillStyle = hexA(eclair.c, eclair.a * (1 - p));
                cx.fillRect(-20, -20, L + 40, H + 40);
            }
        }

        // La vignette, toujours en dernier : elle recentre le regard sur le
        // plongeur et fait tenir le HUD sur les bords.
        const vg = cx.createRadialGradient(L / 2, H / 2, Math.min(L, H) * 0.35,
                                           L / 2, H / 2, Math.max(L, H) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,.55)');
        cx.fillStyle = vg;
        cx.fillRect(0, 0, L, H);
    }

    function image(now) {
        const brut = (now - (dernier || now)) / 1000;
        const dt = Math.min(0.05, brut);
        dernier = now;
        dernierDt = dt;
        surveiller(brut);
        const avant = cam;
        if (vise) {
            const p = clamp((now - vise.t0) / vise.duree);
            cam = vise.de + (vise.a - vise.de) * adouci(p);
            if (p >= 1) {
                vise = null;
                if (atterrir) { const f = atterrir; atterrir = null; f(); }
            }
        }
        vitesse = dt ? (cam - avant) / dt : 0;
        images++;

        cx.save();
        if (secousse > 0.15) {
            cx.translate((Math.random() - 0.5) * secousse * 2, (Math.random() - 0.5) * secousse * 2);
            secousse *= 0.88;
        } else secousse = 0;
        monde(now, (cam - avant) * ECHELLE);
        cx.restore();

        // ⚠️ LE VOILE EST LA DERNIÈRE CHOSE PEINTE, donc par-dessus tout —
        // y compris les bulles qui éclosent. Il se lève en 620 ms et ne
        // revient jamais : passé la séquence, `entree0` retombe à zéro et
        // tout ce code devient un test par image.
        if (entree0) {
            const pv = clamp((now - entree0) / ENTREE_VOILE);
            if (pv < 1) {
                cx.fillStyle = `rgba(3, 7, 13, ${1 - pv})`;
                cx.fillRect(0, 0, L, H);
            }
            if (now - entree0 > ENTREE) entree0 = 0;
        }

        boucle = requestAnimationFrame(image);
    }

    const API = {
        PROFONDEURS,
        DECORS,
        nomsDesStrates: (id) => (DECORS[id] || DECORS.ocean).z.map((z) => z[0]),

        demarrer(canvas, options = {}) {
            if (!canvas) return;
            cv = canvas;
            cx = cv.getContext('2d');
            cam = options.profondeur || 0;
            record = options.record || 0;
            API.regler(options.decor || 'ocean');
            redimensionner();
            addEventListener('resize', redimensionner);
            if (boucle) cancelAnimationFrame(boucle);
            dernier = 0;
            boucle = requestAnimationFrame(image);
        },

        regler(id) {
            decor = DECORS[id] ? id : 'ocean';
            D = DECORS[decor];
            ZONES = PROFONDEURS.map((d, i) => ({ d, n: D.z[i][0], t: D.z[i][1], c: D.z[i][2] }));
            meubler();
            bulles.length = 0;
        },

        // ⚠️ DÉPART IMMÉDIAT À PLEINE VITESSE, PUIS FREINAGE, et pas
        // l'inverse : une descente qui accélère doucement ne se sent pas.
        // La durée grandit avec la distance, parce qu'un plongeon de 1 700 m
        // doit durer plus longtemps qu'un de 25.
        aller(profondeur, alArrivee) {
            const dist = Math.abs(profondeur - cam);
            vise = { de: cam, a: profondeur, t0: performance.now(),
                     duree: doux ? 1 : 420 + Math.min(1400, dist * 0.38) };
            atterrir = alArrivee || null;
            return vise.duree;
        },

        // ⚠️ L'ATTERRISSAGE SE JOUE À L'ARRIVÉE, PAS AU DÉPART — c'est pour
        // ça que `aller()` prend un rappel. Déclencher l'onde au moment de
        // la réponse la ferait partir pendant que le plongeur descend
        // encore, et on ne comprendrait pas ce qu'elle célèbre.
        // Tout est indexé sur le palier : l'onde double à partir de 4, le
        // flash passe de 12 % à 45 %, les étincelles vont de 24 à 84.
        atterrissage(palier, couleur) {
            const p = Math.max(1, Math.min(6, palier || 1));
            const c = couleur || '#ffffff';
            couleurPlongee = c;
            secousse = doux ? 0 : 3 + p * 2.6;
            ondes.push({ t0: performance.now(), c });
            if (p >= 4) setTimeout(() => ondes.push({ t0: performance.now(), c }), 140);
            if (!doux) {
                // ⚠️ UN PLAFOND DUR, en plus du vieillissement. Deux
                // atterrissages rapprochés — ce qui arrive dès qu'on
                // enchaîne vite, et on enchaîne vite depuis le 2 décembre —
                // empilaient jusqu'à cent soixante-huit étincelles. Le
                // vieillissement au vrai delta suffit en régime normal ;
                // ce plafond est la ceinture.
                if (etincelles.length > 90) etincelles.splice(0, etincelles.length - 90);
                for (let i = 0; i < 12 + p * 12; i++) {
                    const a = Math.random() * 6.283;
                    const sp = 90 + Math.random() * (120 + p * 70);
                    etincelles.push({ x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.55,
                                      vie: 0, max: 0.5 + Math.random() * 0.8, c, s: 1 + Math.random() * 2.4 });
                }
            }
            eclair = { c, a: p >= 6 ? 0.45 : p >= 5 ? 0.3 : 0.12, t0: performance.now() };
        },
        // Le gain affiché à côté du plongeur. `gros` au-delà du palier 5.
        flotter(txt, couleur, gros) {
            flottants.push({ txt, c: couleur || '#fff', t0: performance.now(), gros: !!gros });
        },
        teinter(c) { couleurPlongee = c || '#ffffff'; },

        // Images par seconde depuis le dernier appel. Remet le compteur à
        // zéro, donc deux appels espacés mesurent l'intervalle entre eux.
        fps() {
            const t = performance.now();
            const n = imagesT0 ? Math.round(images / ((t - imagesT0) / 1000)) : 0;
            images = 0; imagesT0 = t;
            return n;
        },

        // ⚠️ LA LISTE EST DÉJÀ SANS SOI. Le monde ne sait pas qui est le
        // joueur — il ne connaît qu'une caméra — et lui apprendre un
        // `playerId` pour qu'il se retire lui-même l'obligerait à suivre une
        // notion qui ne le regarde pas. C'est l'appelant qui filtre.
        //
        // Chaque entrée : `{ id, nom, de, a }` — d'où il part, où il va. La
        // durée est celle du voyage, la même que `aller()` pour que tout le
        // monde arrive ensemble.
        // 🎨 Le bateau du joueur (boutique) — un identifiant de cosmetiques.js.
        bateau(id) { monBato = BATO_IMG[id] ? id : 'merry'; imageBato(monBato); },
        voisins(liste, duree) {
            const vus = new Set();
            (liste || []).forEach((v) => {
                if (!v || !v.id) return;
                vus.add(v.id);
                const a = Number(v.a) || 0;
                const de = Number.isFinite(v.de) ? v.de : a;
                let e = autres.find((o) => o.id === v.id);
                if (!e) {
                    // `pose` et `ping` sont posés ici et jamais remis à zéro
                    // par cette fonction : elle tourne AUSSI au dévoilement,
                    // et elle y éteindrait la flotte entière. C'est
                    // `repondu` qui en décide, lui seul.
                    e = { id: v.id, c: 0, d: de, pose: false, ping: 0 };
                    autres.push(e);
                }
                e.nom = v.nom || '';
                e.vip = !!v.vip;
                e.bateau = v.bateau || 'merry';
                // ⚠️ UN REPOSITIONNEMENT SANS VOYAGE N'INTERROMPT PAS UN
                // VOYAGE EN COURS, et c'est LE bug des bateaux qui se
                // teleportent — vu par Adem le 4 decembre 2026 avec deux
                // joueurs reels, en melee.
                //
                // Cette fonction est appelee de cinq endroits, dont trois
                // avec `duree: 0` : ils ne font que dire OU se trouve la
                // flotte, sans rien animer. En tour par tour c'etait sans
                // consequence — la question suivante ne part qu'une fois
                // tout le monde arrive. En melee, chacun avance a son
                // rythme : le voisin part pour 900 ms, et MA question
                // suivante, qui arrive au milieu, le reposait a `duree: 0`.
                // Son glissement etait coupe net et il sautait a l'arrivee.
                // Plus on enchainait vite, moins on voyait descendre.
                //
                // On ne touche donc pas a celui qui est deja en route vers
                // la MEME profondeur : il y arrivera tout seul. Le reste est
                // inchange, l'appel reste idempotent — c'etait meme son
                // intention, et il ne la tenait pas.
                const maintenant = performance.now();
                const enRoute = e.duree > 0 && (maintenant - e.t0) < e.duree;
                if (!duree && enRoute && e.a === a) return;
                e.de = de; e.a = a;
                e.t0 = maintenant;
                e.duree = doux ? 0 : (duree || 0);
            });
            for (let i = autres.length - 1; i >= 0; i--) {
                if (!vus.has(autres[i].id)) autres.splice(i, 1);
            }
            // ⚠️ LES COLONNES SE DISTRIBUENT, ELLES NE SE TIRENT PAS AU SORT.
            // Une empreinte de l'identifiant les rendait stables mais pas
            // distinctes : à quatre joueurs, deux bulles se posaient l'une
            // sur l'autre et les deux pseudos se chevauchaient — vu au
            // rendu. En triant les identifiants, chacun a SA colonne, et
            // l'ordre ne dépend ni du rang (qui change à chaque manche) ni
            // de l'ordre d'arrivée du message.
            const ids = autres.map((o) => o.id).sort();
            // ⚠️ PLUS DE MODULO, ET C'ÉTAIT LE BUG. Avec huit colonnes fixes,
            // le neuvième voisin reprenait celle du premier et les deux
            // bateaux se superposaient au pixel près. Les colonnes se
            // fabriquent maintenant pour le nombre exact de plongeurs, donc
            // il y en a toujours une par joueur — voir `colonnes`.
            const places = colonnes(autres.length);
            autres.forEach((o) => { o.c = places[ids.indexOf(o.id)] || 0; });
        },

        // ── Qui a bouclé sa réponse ─────────────────────────────────
        // Deux entrées, et la distinction est volontaire.
        //
        // `repondu` dit l'état COMPLET : elle allume ce qui est dans la
        // liste et éteint tout le reste. Deux moments l'appellent, et deux
        // seulement — le début d'une question (liste vide) et la reprise
        // après un rafraîchissement (la liste que renvoie le serveur).
        //
        // ⚠️ ET LE SOUFFLE NE PART QUE SUR LE PASSAGE. Rejouer l'effet à
        // chaque appel ferait souffler toute la flotte d'un coup à la
        // reprise, comme si les huit joueurs venaient de répondre ensemble.
        repondu(liste) {
            const dedans = new Set(liste || []);
            const now = performance.now();
            autres.forEach((o) => {
                if (dedans.has(o.id)) { if (!o.pose) souffler(o, now); return; }
                o.pose = false; o.ping = 0;
            });
        },

        // `aPose` n'ajoute qu'un nom, et n'en retire aucun : c'est ce que le
        // salon envoie pendant la question.
        //
        // ⚠️ L'ACCUMULATION EST ICI, PAS DANS LE COMPOSANT. Le client
        // pourrait tenir la liste de son côté et la repasser entière à
        // chaque fois — mais ce serait un état de plus à remettre à zéro au
        // bon moment, qui dirait la même chose que `autres`. Le monde sait
        // déjà qui est dans l'eau ; il sait maintenant qui a posé.
        aPose(id) {
            const o = autres.find((x) => x.id === id);
            if (o && !o.pose) souffler(o, performance.now());
        },

        // L'entrée en scène. Rend sa durée, comme `aller()`.
        // ⚠️ RIEN EN MOUVEMENT RÉDUIT. Une séquence d'ouverture est
        // exactement ce que ce réglage demande d'éviter : on pose la flotte
        // à la surface et on commence.
        entree() {
            if (doux) { entree0 = 0; cam = 0; vise = null; return 0; }
            entree0 = performance.now();
            cam = -ENTREE_HAUT;
            // La flotte attend que le voile soit levé avant de s'enfoncer :
            // plonger dans le noir ne se verrait pas.
            vise = { de: cam, a: 0, t0: entree0 + 240, duree: ENTREE - 240 };
            atterrir = null;
            return ENTREE;
        },

        secouer(force = 7) { if (!doux) secousse = force; },
        record(m) { record = m || 0; },
        profondeur: () => cam,
        zone: () => zoneA(cam),
        arreter() {
            if (boucle) cancelAnimationFrame(boucle);
            boucle = null;
            removeEventListener('resize', redimensionner);
            bulles.length = 0;
            // Les voisins aussi : sans ça, la plongée suivante redémarre avec
            // les bateaux de la précédente posés aux profondeurs d'avant.
            autres.length = 0;
        },
    };

    global.DiveMonde = API;
}(window));
