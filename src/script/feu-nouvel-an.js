// ════════════════════════════════════════════════════════════════
// 🎆 LE FEU D'ARTIFICE DU NOUVEL AN (31 déc. 2026 → 1er janv. 2027)
// ════════════════════════════════════════════════════════════════
// Retenu au banc /prototypes-feu-artifice.html : style « Formes », bouquet au
// bureau, quantité normale sur téléphone, ciel intact, aucun son.
//
// · IL SE DÉBROUILLE SEUL : il pose son canevas derrière les pavés quand
//   l'accueil est affiché, et s'éteint avec lui. app.js ne lui donne que
//   l'heure du serveur (`horloge`), pour que minuit tombe au même instant
//   chez tout le monde.
// · Hors de ses dates le fichier ne fait RIEN. L'an prochain : changer les
//   trois dates et `ANNEE`.
// · Pour le revoir : `/?feu` (le feu) ou `/?minuit` (minuit, 6 s après l'ouverture).
// ⚠️ Il baisse sa quantité tout seul sur une machine qui rame (`mesurer`) :
//   l'accueil reste ouvert des heures.
// ════════════════════════════════════════════════════════════════
const FeuNouvelAn = (() => {
    const ANNEE = '2027';
    const DEBUT = Date.parse('2026-12-31T20:00:00+01:00');
    const FIN = Date.parse('2027-01-02T00:00:00+01:00');
    let minuit = Date.parse('2027-01-01T00:00:00+01:00');

    const demande = new URLSearchParams(location.search);
    const force = demande.has('feu') || demande.has('minuit');
    let decalage = 0;
    const heure = () => Date.now() + (demande.has('minuit') ? 0 : decalage);
    if (demande.has('minuit')) minuit = Date.now() + 6000;

    const inerte = { horloge() {}, avancer() {}, etat: () => null };
    if (!force && Date.now() > FIN + 864e5) return inerte;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return inerte;

    let cv = null, cx = null, W = 0, H = 0, dpr = 1, u = 1, petit = false;
    let fusees = [], grains = [], flashs = [], prochain = .4, avant = 0, final = 0, attente = false, boucle = 0;
    const TAU = Math.PI * 2, al = (a, b) => a + Math.random() * (b - a), un = (t) => t[Math.random() * t.length | 0];
    // Les couleurs vont par DEUX : une étoile de vrai feu change de teinte en route.
    const PAIRES = [['255,90,80', '255,214,120'], ['120,190,255', '235,245,255'], ['255,130,200', '190,140,255'], ['120,240,170', '255,240,170'], ['190,150,255', '255,170,210'], ['255,190,80', '255,90,70']];
    const OR = ['255,238,190', '255,201,74'];

    // Le halo est peint UNE fois par teinte puis recopié : un dégradé radial par grain coûterait cher.
    const halos = new Map();
    function halo(c) {
        if (halos.has(c)) return halos.get(c);
        const k = document.createElement('canvas'); k.width = k.height = 256;
        const g = k.getContext('2d'), d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        d.addColorStop(0, `rgba(${c},.55)`); d.addColorStop(.25, `rgba(${c},.2)`); d.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = d; g.fillRect(0, 0, 256, 256); halos.set(c, k); return k;
    }
    const grain = (x, y, vx, vy, o) => grains.push(Object.assign({ x, y, vx, vy, t: 0, vie: 1.5, c: '255,255,255', c2: null, g: 60, fr: .22, ep: 2, tr: 5, sc: 0, h: [] }, o));
    const flash = (x, y, c, k) => flashs.push({ x, y, c, t: 0, r: 420 * k * u });

    // ── Les éclosions ──
    // Les vitesses viennent d'une SPHÈRE projetée, pas d'un disque : c'est le volume.
    const sphere = () => { const z = al(-1, 1), a = al(0, TAU), r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r]; };
    const eclore = {
        pivoine(x, y, p, k) { const n = 150 * k, v = al(330, 430) * k; for (let i = 0; i < n; i++) { const [a, b] = sphere(), w = v * al(.93, 1.05); grain(x, y, a * w, b * w, { c: p[0], c2: p[1], vie: al(1.5, 2.2), tr: 11 }); } },
        saule(x, y, p, k) { for (let i = 0; i < 125; i++) { const [a, b] = sphere(), w = al(290, 400) * k; grain(x, y, a * w, b * w - 30, { c: '255,214,120', c2: '255,170,60', vie: al(2.7, 3.7), g: 105, fr: .2, ep: 1.6, tr: 34, sc: .3 }); } },
    };

    // ── Les formes : un nuage de points relevé pixel par pixel sur un dessin ──
    const nuages = {};
    function relever(nom, dessin, l, h, pas) {
        const k = document.createElement('canvas'); k.width = l; k.height = h;
        const g = k.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; dessin(g, l, h);
        const d = g.getImageData(0, 0, l, h).data, pts = [];
        for (let y = 0; y < h; y += pas) for (let x = 0; x < l; x += pas) if (d[(y * l + x) * 4 + 3] > 130) pts.push([(x - l / 2) / h, (y - h / 2) / h]);
        nuages[nom] = pts;
    }
    function preparer() {
        const contour = (chemin) => (g, l, h) => { g.translate(l / 2, h / 2); g.lineWidth = 7; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.beginPath(); chemin(g); g.closePath(); g.stroke(); };
        const pointes = (n, creux, plein) => (g) => { for (let i = 0; i < n * 2; i++) { const r = i % 2 ? creux : plein, a = i / (n * 2) * TAU - TAU / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } };
        relever('etoile', contour(pointes(5, 27, 62)), 140, 140, 5);
        relever('shuriken', contour(pointes(4, 19, 64)), 140, 140, 5);
        relever('coeur', contour((g) => { for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.lineTo(3.7 * 16 * Math.sin(a) ** 3, -3.7 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 6); } }), 140, 140, 5);
        const an = () => relever('an', (g, l, h) => { g.font = '400 100px "Dela Gothic One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ANNEE, l / 2, h / 2 + 4); }, 330, 110, 5);
        // ⚠️ La police d'abord : relevée dans celle de secours, l'année sortirait maigre.
        document.fonts.load('400 100px "Dela Gothic One"', ANNEE).then(an, an);
        const im = new Image();
        im.onload = () => relever('logo', (g, l, h) => { const e = Math.min(l / im.width, h / im.height) * .96; g.drawImage(im, (l - im.width * e) / 2, (h - im.height * e) / 2, im.width * e, im.height * e); }, 150, 150, 5);
        im.src = '/logo-ec.webp';
    }
    function forme(x, y, nom, taille, c, vie = 2.6) {
        for (const [a, b] of nuages[nom] || nuages.etoile || []) grain(x, y, 0, 0, { bx: x + a * taille + al(-1.6, 1.6) * u, by: y + b * taille + al(-1.6, 1.6) * u, x0: x, y0: y, c: c[0], c2: c[1], vie: vie + al(-.25, .35), ep: 2.5, sc: .22 });
    }
    function tirage() {
        // ⚠️ L'année ne se montre QU'APRÈS minuit : avant, elle volerait le moment.
        const t = un(['etoile', 'coeur', 'shuriken', 'logo', heure() >= minuit ? 'an' : 'etoile', 'pivoine', 'saule', 'pivoine']);
        return (x, y, k) => {
            const p = t === 'logo' || t === 'an' ? OR : un(PAIRES);
            if (eclore[t]) eclore[t](x, y, p, k * .8); else forme(x, y, t, (t === 'an' ? 150 : 260) * u * k, p);
            flash(x, y, p[0], k);
        };
    }

    // ── Le ciel : à gauche du bloc sur ordinateur, au-dessus du pseudo sur téléphone ──
    const ciel = () => petit ? [W * .14, W * .86] : [W * .07, W * .52];
    function lancer(o = {}) {
        const [a, b] = ciel(), x = o.x ?? al(a, b), y = o.y ?? H * al(petit ? .13 : .18, petit ? .32 : .42);
        fusees.push({ x0: Math.max(10, x + al(-70, 70) * u), y0: H + 10, x, y, t: 0, dur: al(.95, 1.25), k: (o.k ?? al(.8, 1.12)) * (petit ? .62 : 1), h: [], ph: al(0, 9), quoi: tirage() });
    }

    // Secondes entre deux tirs, du bouquet au plus discret. `niveau` ne fait que
    // monter : une machine qui a ramé ramerait de nouveau.
    const RYTHME = [[.42, 1.05], [1.5, 3.1], [3.4, 6]];
    let niveau = 0, lent = 0;
    function mesurer(dt) {
        lent = dt > .028 ? lent + dt : Math.max(0, lent - dt * .7);
        if (lent > 2.5 && niveau < 2) { niveau++; lent = 0; if (dpr > 1) taille(1); }
    }

    function image(ms) {
        boucle = requestAnimationFrame(image);
        const brut = (ms - avant) / 1000; avant = ms;
        // Une page ouverte par-dessus (classement, rangs) : on ne dessine pas dessous.
        if (document.hidden || document.querySelector('iframe.sm-cadre.vu')) return;
        if (brut < 1) mesurer(brut);
        pas(Math.min(.04, brut || .016));
    }
    function pas(dt) {
        prochain -= dt;
        if (prochain <= 0) {
            const r = final > 0 ? (petit || niveau ? [.2, .45] : [.09, .24]) : RYTHME[Math.min(2, niveau + (petit ? 1 : 0))];
            prochain = al(r[0], r[1]);
            if (!attente) { lancer(); if (final <= 0 && Math.random() < .18) lancer(); }
        }
        if (final > 0) final -= dt;
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); cx.lineCap = 'round';
        cx.globalCompositeOperation = 'lighter';
        for (const f of flashs) { f.t += dt; const a = Math.max(0, 1 - f.t / .55), r = f.r * (.8 + f.t * .8); cx.globalAlpha = a * a; cx.drawImage(halo(f.c), f.x - r, f.y - r, r * 2, r * 2); }
        flashs = flashs.filter((f) => f.t < .55);
        for (const f of fusees) {
            f.t += dt;
            const q = Math.min(1, f.t / f.dur), e = 1 - (1 - q) ** 2.2, x = f.x0 + (f.x - f.x0) * e + Math.sin(f.t * 16 + f.ph) * 1.6 * u, y = f.y0 + (f.y - f.y0) * e;
            f.h.push([x, y]); if (f.h.length > 15) f.h.shift();
            cx.strokeStyle = 'rgb(255,206,130)';
            for (let i = 1; i < f.h.length; i++) { cx.globalAlpha = i / f.h.length * .8 * (1 - q * .55); cx.lineWidth = i / f.h.length * 2.6 * u; cx.beginPath(); cx.moveTo(...f.h[i - 1]); cx.lineTo(...f.h[i]); cx.stroke(); }
            if (Math.random() < .5) grain(x, y, al(-14, 14), al(10, 50), { c: '255,190,110', vie: .45, ep: 1.1, tr: 2 });
            if (q >= 1) { f.fini = true; f.quoi(f.x, f.y, f.k * u); }
        }
        fusees = fusees.filter((f) => !f.fini);
        for (const p of grains) {
            p.t += dt; const q = p.t / p.vie;
            if (p.bx != null) { const o = Math.min(1, p.t / .75), e = 1 - (1 - o) ** 4, ch = Math.max(0, p.t - 1.35); p.x = p.x0 + (p.bx - p.x0) * e; p.y = p.y0 + (p.by - p.y0) * e + ch * ch * 26 * u; }
            else { const f = p.fr ** dt; p.vx *= f; p.vy = p.vy * f + p.g * u * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
            p.h.push(p.x, p.y); if (p.h.length > p.tr * 2) p.h.splice(0, 2);
            let a = q < .55 ? 1 : 1 - (q - .55) / .45; if (p.sc && q > .4 && Math.random() < p.sc * .6) a *= .25;
            a = Math.max(0, a);
            const c = p.c2 && q > .42 ? p.c2 : p.c, ep = p.ep * u * (1 - q * .45), n = p.h.length / 2;
            cx.strokeStyle = 'rgb(' + c + ')';
            for (let s = 0; s < 3; s++) {
                const i0 = Math.floor(n * s / 3), i1 = Math.min(n - 1, Math.floor(n * (s + 1) / 3)); if (i1 <= i0 && s < 2) continue;
                cx.globalAlpha = a * [.16, .42, 1][s]; cx.lineWidth = ep * [.55, .8, 1][s];
                cx.beginPath(); cx.moveTo(p.h[i0 * 2], p.h[i0 * 2 + 1]); for (let i = i0 + 1; i <= i1; i++) cx.lineTo(p.h[i * 2], p.h[i * 2 + 1]);
                if (s === 2) cx.lineTo(p.x + .01, p.y); cx.stroke();
            }
            if (p.ep > 1.5) { const r = ep * 5.5; cx.globalAlpha = a * .55; cx.drawImage(halo(c), p.x - r, p.y - r, r * 2, r * 2); }
            if (q < .3) { cx.globalAlpha = 1 - q / .3; cx.strokeStyle = '#fff'; cx.lineWidth = p.ep * u * .8; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + .01, p.y); cx.stroke(); }
        }
        grains = grains.filter((p) => p.t < p.vie); if (grains.length > 4200) grains.splice(0, grains.length - 4200);
        cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    }

    function taille(max = 1.5) {
        if (!cv) return;
        W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, niveau ? 1 : max); petit = !!cv.closest('.smm-ciel');
        u = Math.max(petit ? .72 : .85, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
        cv.width = W * dpr; cv.height = H * dpr;
    }

    // ── Minuit ──
    let mot = null, dit = null, fete = false;
    function ecrire(html) {
        if (!mot) { mot = document.createElement('div'); mot.className = 'feu-mot'; mot.setAttribute('aria-live', 'polite'); document.body.append(mot); }
        if (dit !== html) { dit = html; mot.innerHTML = html; }
    }
    function veiller() {
        const reste = (minuit - heure()) / 1000;
        attente = reste > 0 && reste < 1.5;
        // Le ciel ne s'assombrit QUE là : sur un fond clair, l'année ne se lisait pas.
        cv.classList.toggle('nuit', reste < 1.5 && reste > -10);
        // Pas de décompte (Adem) : l'année éclate d'un coup.
        if (reste <= 0 && reste > -7) {
            ecrire('<em>Bonne année !</em>');
            // Arrivé quelques secondes trop tard, on ne rejoue pas l'explosion.
            if (!fete && reste > -2.5) {
                final = 10; prochain = 1.4;
                const [a, b] = ciel(), x = (a + b) / 2 - (petit ? 0 : W * .02), y = H * (petit ? .23 : .34);
                forme(x, y, 'an', petit ? .27 * W : 215 * u, OR, 5.2); flash(x, y, '255,220,140', 2);
            }
            fete = true;
        } else if (mot) { mot.remove(); mot = null; dit = null; }
    }

    // ── L'allumage : cinq fois par seconde, on regarde si l'accueil est là ──
    let pret = false;
    function allumer() {
        const t = heure(), dates = force || (t >= DEBUT && t < FIN);
        const plan = dates && document.querySelector('.v2-bg .sm-plan'), haut = dates && document.querySelector('.smm-ciel');
        if (!plan && !haut) {
            if (boucle) { cancelAnimationFrame(boucle); boucle = 0; fusees = []; grains = []; flashs = []; }
            if (cv) { cv.remove(); cv = null; }
            if (mot) { mot.remove(); mot = null; dit = null; }
            return;
        }
        if (!pret) { pret = true; preparer(); }
        if (!cv || !cv.isConnected) {
            if (cv) cv.remove();
            cv = document.createElement('canvas'); cv.className = 'sm-feu'; cv.setAttribute('aria-hidden', 'true');
            if (plan) plan.after(cv); else haut.append(cv);
            cx = cv.getContext('2d'); taille();
        }
        if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(image); }
        veiller();
    }
    setInterval(allumer, 200);
    addEventListener('resize', () => taille());
    // 🖱️ Un clic dans le vide du ciel tire une fusée là où l'on a cliqué.
    addEventListener('click', (e) => { if (cv && !petit && !attente && fusees.length < 12 && e.target.matches && e.target.matches('.v2-hub')) lancer({ x: e.clientX, y: e.clientY, k: 1 }); });

    return {
        horloge(d) { decalage = d; },
        // Pour les essais : avancer le feu sans attendre l'écran.
        avancer(s) { if (cv) for (let t = 0; t < s; t += 1 / 40) pas(1 / 40); },
        etat: () => ({ grains: grains.length, fusees: fusees.length, niveau, petit, W, H, dpr }),
    };
})();
