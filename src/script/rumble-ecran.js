// ⚔️ L'ÉCRAN DE RUMBLE — porté du banc /prototypes-mode-defis.html.
//
// Un module à part, comme quiz-ecran.js : home.html ne pose qu'un conteneur vide
// (`#rb`), et tout se dessine ici. Vue n'y touche jamais.
//
// ⚠️ ON JUGE LE GESTE SUR PLACE : le serveur envoie l'empreinte de chaque bon
// geste (rumble-cle.js), donc la carte explose à l'appui, sans aller-retour.
// Le geste part quand même au serveur, qui le revérifie et tient seul les places.
//
// ⚠️ Les effets vivent sur <body> (`.rb-fx`) : ils survivent au démontage de la
// carte qui les a lancés, et rien ne les coupe. Au-dessus du jeu (60), sous les
// voiles et les fenêtres (900 et plus).
const RumbleEcran = (() => {
    const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const alea = (n) => Math.floor(Math.random() * n);
    const dort = (ms) => new Promise((r) => setTimeout(r, ms));
    const rang = (n) => (n === 1 ? '1er' : n + 'e');
    const texte = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    let R = null;                  // { emettre, moi, avatar, tribune }
    let el = null;                 // le conteneur
    let P = null;                  // la partie : { mode, nbDefis, fin, format, joueurs }
    let D = null;                  // le défi en cours
    let course = 0;                // tout ce qui attend compare son numéro à celui-ci
    let scene = null;
    const $ = (s) => el && el.querySelector(s);

    // ══ LES SONS — synthétisés, dans le contexte de son.js (une seule sourdine) ══
    const note = (f, d = .09, t = 'triangle', v = .12, f2) => {
        if (typeof Son === 'undefined' || !Son.estActif()) return;
        const c = Son.contexte();
        if (!c) { Son.ouvrirContexte(); return; }
        try {
            if (c.state === 'suspended') c.resume();
            const o = c.createOscillator(), g = c.createGain(), n = c.currentTime;
            o.type = t; o.frequency.setValueAtTime(f, n);
            if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
            g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d);
            o.connect(g).connect(c.destination); o.start(); o.stop(n + d);
        } catch (e) { /* un son raté ne casse rien */ }
    };
    const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
    const S = {
        ok(n = 1) { const f = 523 * 2 ** (GAMME[Math.min(13, n - 1)] / 12); note(130, .14, 'sine', .3, 48); note(f, .16, 'triangle', .14); setTimeout(() => note(f * 1.5, .2, 'sine', .1), 55); },
        ko: () => note(170, .22, 'sawtooth', .1, 80),
        clic: () => note(420, .05, 'sine', .08),
        fini: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => note(f, .16), i * 75)),
        go: () => note(240, .3, 'square', .06, 700),
        chute: () => note(220, .5, 'sawtooth', .1, 60),
        sceau: () => note(75, .24, 'square', .22, 32),
    };

    // ══ LES EFFETS ══
    const place = (e, x, y, w, h) => Object.assign(e.style, { left: x + 'px', top: y + 'px', ...(w ? { width: w + 'px', height: h + 'px' } : {}) });
    const jete = (cl, x, y, w, h, kf, opt) => {
        const e = document.createElement('div'); e.className = 'rb-fx ' + cl; place(e, x, y, w, h);
        document.body.append(e); e.animate(kf, { fill: 'both', ...opt }).finished.then(() => e.remove(), () => e.remove());
        return e;
    };
    const onde = (x, y) => jete('rb-onde', x, y, 0, 0, [{ transform: 'scale(.3)', opacity: 1, easing: 'cubic-bezier(.15,.6,.5,1)' }, { transform: 'scale(3.4)', borderWidth: '1px', opacity: 0 }], { duration: 280 });
    const eclats = (x, y, n = 12, d = 150) => {
        for (let i = 0; i < n; i++) {
            const a = i / n * 6.283 + Math.random() * .4, l = d * (.6 + Math.random() * .7), w = 7 + Math.random() * 7, h = 16 + Math.random() * 20, g = a * 57.3 + 90;
            jete('rb-ecl', x - w / 2, y - h / 2, w, h, [{ transform: `rotate(${g}deg) scale(1.3)`, opacity: 1 }, { transform: `translate(${Math.cos(a) * l}px,${Math.sin(a) * l}px) rotate(${g}deg) scale(.15)`, opacity: 1 }], { duration: 260 + Math.random() * 90, easing: 'cubic-bezier(.15,.6,.5,1)' });
        }
    };
    // La trouvaille : la carte explose sur place en petites cartes, moins de 400 ms.
    const fuse = 'cubic-bezier(.12,.6,.45,.95)';
    function trouve(els) {
        const D2 = els.map((e) => {
            const b = e.getBoundingClientRect(), d = document.createElement('div');
            d.className = 'rb-fx rb-clone'; d.innerHTML = e.innerHTML; place(d, b.x, b.y, b.width, b.height);
            return { d, b, x: b.x + b.width / 2, y: b.y + b.height / 2, src: (e.querySelector('img') || {}).src };
        });
        els.forEach((e) => e.classList.add('rb-pris'));
        if (calme) return;
        D2.forEach(({ d, b, x, y, src }) => {
            document.body.append(d);
            const n = 10, w = b.width * .56, h = b.height * .56;
            for (let i = 0; i < n; i++) {
                const a = i / n * 6.283 + Math.random() * .35, l = b.width * (1 + Math.random() * .55), z = a * 57.3 + 90, s = Math.random() < .5 ? 1 : -1, dore = i % 3 === 2;
                const e = jete('rb-mini' + (dore ? ' dore' : ''), x - w / 2, y - h / 2, w, h, [
                    { transform: `perspective(500px) rotateZ(${z}deg) scale(1.1)`, opacity: 1, easing: fuse },
                    { transform: `translate(${Math.cos(a) * l * .88}px,${Math.sin(a) * l * .88}px) perspective(500px) rotateZ(${z + s * 30}deg) rotateY(${s * 150}deg) scale(.95)`, opacity: 1, offset: .62 },
                    { transform: `translate(${Math.cos(a) * l}px,${Math.sin(a) * l}px) perspective(500px) rotateZ(${z + s * 55}deg) rotateY(${s * 270}deg) scale(.2)`, opacity: 0 },
                ], { duration: 350 + Math.random() * 50 });
                if (!dore && src) e.style.backgroundImage = `url("${src}")`;
            }
            d.animate([{ transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 110, fill: 'both' }).finished.then(() => d.remove(), () => d.remove());
            onde(x, y); eclats(x, y, 10, b.width);
        });
    }
    // Choisir : la carte s'enfonce, bondit, un cadre d'or claque autour.
    function choisir(e) {
        e.classList.add('rb-sel'); if (calme) return;
        const b = e.getBoundingClientRect();
        e.animate([{ transform: 'scale(.9)' }, { transform: 'translateY(-9px) scale(1.11) rotate(-2deg)', offset: .45 }, { transform: 'translateY(-6px) scale(1.05)' }], { duration: 210, easing: 'ease-out' });
        jete('rb-cadre', b.x, b.y, b.width, b.height, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 260, easing: 'ease-out' });
        eclats(b.x + b.width / 2, b.y + b.height / 2, 6, b.width * .8);
    }
    // La bonne paire : les deux cartes se lèvent ensemble, puis explosent.
    function relier(p, q) {
        [p, q].forEach((e) => { e.classList.remove('rb-sel'); e.classList.add('rb-lie'); });
        if (calme) return trouve([p, q]);
        [p, q].forEach((e) => e.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-20px) scale(1.12)' }], { duration: 60, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' }));
        setTimeout(() => { if (p.isConnected && q.isConnected) trouve([p, q]); }, 75);
    }
    // Le mot trouvé : une vague d'or passe sur les lettres, puis tout vole en éclats
    // depuis le centre, et le mot grandit en s'effaçant — le temps de le lire.
    function motTrouve(cas) {
        cas.classList.add('oui'); if (calme) return;
        const L = [...cas.children], n = L.length, H = 46;
        L.forEach((e, i) => e.animate([{ transform: 'none' }, { transform: 'translateY(-26%) scale(1.14)', filter: 'brightness(1.15)', offset: .5 }, { transform: 'translateY(-8%) scale(1.06)' }], { duration: 150, delay: i * H / n, easing: 'ease-out', fill: 'both' }));
        setTimeout(() => {
            if (!cas.isConnected) return;
            const z = cas.getBoundingClientRect(), cx = z.x + z.width / 2, cy = z.y + z.height / 2;
            const vole = (cl, x, y, w, h, vx, vy, r, ms, chute) => jete(cl, x - w / 2, y - h / 2, w, h, [
                { transform: 'rotate(0deg) scale(1.1)', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' },
                { transform: `translate(${vx * .82}px,${vy * .82}px) rotate(${r * .6}deg) scale(1)`, opacity: 1, offset: .5, easing: 'cubic-bezier(.5,0,.9,.6)' },
                { transform: `translate(${vx * 1.12}px,${vy + chute}px) rotate(${r}deg) scale(.35)`, opacity: 0 }], { duration: ms });
            L.forEach((e) => {
                const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, u = (x - cx) / Math.max(1, z.width / 2);
                for (let k = 0; k < 9; k++) {
                    const a = k / 9 * 6.283 + Math.random() * .6, l = b.width * (.9 + Math.random() * 1.7), vx = Math.cos(a) * l + u * b.width * 1.5, vy = Math.sin(a) * l - b.height * .25, r = (Math.random() - .5) * 640, ms = 520 + Math.random() * 260;
                    if (k % 3) { const c = b.width * (.1 + Math.random() * .16); vole('rb-grain' + (k % 2 ? ' clair' : ''), x, y, c, c, vx * 1.25, vy * 1.25, r, ms, b.height * 1.1); }
                    else { const f = vole('rb-lettre', x, y, b.width * .5, b.height * .5, vx, vy, r, ms, b.height * 1.3); f.textContent = e.textContent; f.style.fontSize = b.width * .3 + 'px'; }
                }
                e.style.visibility = 'hidden';
            });
            jete('rb-souffle', cx, cy, 0, 0, [{ transform: 'scale(.25)', opacity: .9, easing: 'cubic-bezier(.1,.7,.4,1)' }, { transform: 'scale(1)', opacity: 0 }], { duration: 420 }).style.setProperty('--w', z.width * 1.7 + 'px');
            const g = jete('rb-gros', cx, cy, 0, 0, [{ transform: 'translate(-50%,-50%) scale(.9)', opacity: 1, easing: 'cubic-bezier(.1,.7,.3,1)' }, { transform: 'translate(-50%,-50%) scale(1.22)', opacity: 1, offset: .5 }, { transform: 'translate(-50%,-50%) scale(1.34)', opacity: 0 }], { duration: 560 });
            g.textContent = L.map((e) => e.textContent).join(''); g.style.fontSize = L[0].getBoundingClientRect().height * .72 + 'px';
            scene.animate([{ scale: 1 }, { scale: 1.012 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
            note(95, .22, 'sine', .3, 40); note(1568, .3, 'sine', .06, 2093);
        }, 165);
    }
    // Retourner : la carte se soulève, passe par la tranche, se pose avec un rebond.
    function tourne(e, dos, att = 0, ms = 95) {
        if (calme) { e.classList.toggle('rb-dos', dos); return; }
        const T = (r, s, y = 0) => `perspective(700px) translateY(${y}px) rotateY(${r}deg) scale(${s})`;
        e.animate([{ transform: T(0, 1) }, { transform: T(90, 1.12, -10) }], { duration: ms, delay: att, easing: 'ease-in' }).finished.then(() => {
            e.classList.toggle('rb-dos', dos); note(dos ? 520 : 760, .05, 'triangle', .05, dos ? 300 : 1250);
            e.animate([{ transform: T(-90, 1.12, -10) }, { transform: T(16, 1.06, -5), offset: .55 }, { transform: T(-6, 1.01), offset: .8 }, { transform: T(0, 1) }], { duration: 210, easing: 'ease-out' });
        }, () => {});
    }

    // ══ LES CARTES ══
    const image = (c) => `<span class="rb-f" style="--ry:${(Math.random() * 16 - 8).toFixed(1)};--rx:${(Math.random() * 8 - 4).toFixed(1)}"><img src="${c.src}" draggable="false" alt=""><i class="rb-lu"></i></span>`;
    const carte = (c, par, cl = '') => { const e = document.createElement('button'); e.className = 'rb-carte ' + cl; e.innerHTML = image(c); par.append(e); return e; };
    // On répond à l'APPUI, pas au relâchement : 80 à 100 ms de gagnées. Le clic reste pour le clavier.
    const presser = (e, f) => { e.onpointerdown = (v) => { if (!v.button) f(); }; e.onclick = (v) => { if (!v.detail) f(); }; };
    function grille(n, ratio) {
        const W = scene.clientWidth - 24, H = scene.clientHeight - 24, g = W < 600 ? 6 : 10;
        let c = 2, best = 0;
        for (let k = 2; k <= n; k++) { const r = Math.ceil(n / k), l = Math.min((W - g * (k - 1)) / k, (H - g * (r - 1)) / r * ratio); if (l > best) { best = l; c = k; } }
        const l = Math.min(innerWidth >= 2000 ? 270 : 205, best), e = document.createElement('div');
        e.className = 'rb-grille'; e.style.width = c * l + (c - 1) * g + 2 + 'px';
        e.style.setProperty('--l', l + 'px'); e.style.setProperty('--h', l / ratio + 'px'); e.style.gap = g + 'px';
        scene.append(e); return e;
    }

    // ══ LES DÉFIS — chacun monte sa scène ; A.ok(geste) avance, A.ko(geste) pénalise ══
    // `A.faits` : ce qu'on avait déjà trouvé avant un rafraîchissement.
    function nuee(d, A) {   // des cartes qui flottent et rebondissent
        let W = scene.clientWidth, H = scene.clientHeight;
        const C = d.donnees.cartes, n = C.length;
        const l = Math.max(56, Math.min(innerWidth >= 2000 ? 185 : 140, Math.sqrt(W * H / n) * .6)), h = l * 1.36;
        // Au départ, une case par carte, à peu près à la forme d'une carte : aucune n'en couvre une autre.
        const co = Math.max(1, Math.round(Math.sqrt(n * W * 1.36 / H))), li = Math.ceil(n / co), reste = n - co * (li - 1), v = [42, 68, 100][d.niv - 1] * (W < 600 ? .65 : 1);
        const o = [];
        C.forEach((x, i) => {
            if (A.faits.has(String(i))) return;
            const e = document.createElement('button'), a = Math.random() * 6.3;
            e.className = 'rb-pc'; e.innerHTML = image(x); e.style.width = l + 'px'; e.style.height = h + 'px'; scene.append(e);
            const c = { e, f: e.firstChild, ry: 0, rx: 0, ph: Math.random() * 6.3, x: (i % co + .5) * W / (i >= co * (li - 1) ? reste : co) - l / 2, y: (Math.floor(i / co) + .5) * H / li - h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, on: 1 };
            presser(e, () => {
                if (!A.libre() || !c.on) return;
                if (A.juste(String(i))) {
                    c.on = 0; trouve([e]);
                    for (const z of o) if (z.on) { const dx = z.x - c.x, dy = z.y - c.y, r = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - r / 360) * 520; z.vx += dx / r * f; z.vy += dy / r * f; }
                    A.ok(String(i));
                } else { e.classList.add('rb-non'); setTimeout(() => e.classList.remove('rb-non'), 900); A.ko(String(i)); }
            });
            o.push(c);
        });
        let av = performance.now(), mesure = 0;
        const tour = (t) => {
            if (!A.vit()) return;
            if (++mesure % 30 === 0) { W = scene.clientWidth || W; H = scene.clientHeight || H; }
            const dt = Math.min(.05, (t - av) / 1000); av = t;
            const L = o.filter((c) => c.on);
            for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
                const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y;
                if (Math.abs(dx) < l * .8 && Math.abs(dy) < h * .8) { const r = Math.hypot(dx, dy) || 1, f = 95 * dt; a.vx -= dx / r * f; a.vy -= dy / r * f; b.vx += dx / r * f; b.vy += dy / r * f; }
            }
            for (const c of L) {
                const r = Math.hypot(c.vx, c.vy) || 1, k = 1 + (v / r - 1) * .06; c.vx *= k; c.vy *= k; c.x += c.vx * dt; c.y += c.vy * dt;
                if (c.x < 4) { c.x = 4; c.vx = Math.abs(c.vx); } if (c.x > W - l - 4) { c.x = W - l - 4; c.vx = -Math.abs(c.vx); }
                if (c.y < 4) { c.y = 4; c.vy = Math.abs(c.vy); } if (c.y > H - h - 4) { c.y = H - h - 4; c.vy = -Math.abs(c.vy); }
                c.e.style.transform = `translate(${c.x}px,${c.y}px)`;
                c.ry += (c.vx / v * 17 + Math.sin(t / 900 + c.ph) * 6 - c.ry) * .06; c.rx += (-c.vy / v * 11 + Math.cos(t / 1100 + c.ph) * 4 - c.rx) * .06;
                c.f.style.setProperty('--ry', c.ry.toFixed(2)); c.f.style.setProperty('--rx', c.rx.toFixed(2));
            }
            requestAnimationFrame(tour);
        };
        requestAnimationFrame(tour);
    }
    const paire = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
    const dejaPaires = (A) => new Set([...A.faits].flatMap((g) => g.split('-').map(Number)));

    const DEFIS = {
        chasse: nuee,
        intrus: nuee,
        couples(d, A) {
            const C = d.donnees.cartes, g = grille(C.length, .72), pris = dejaPaires(A); let sel = null;
            C.forEach((c, i) => {
                const e = carte(c, g, pris.has(i) ? 'rb-pris' : '');
                presser(e, () => {
                    if (!A.libre() || e.classList.contains('rb-lie') || e.classList.contains('rb-pris')) return;
                    if (sel && sel.e === e) { e.classList.remove('rb-sel'); sel = null; return; }
                    S.clic(); if (!sel) { sel = { e, i }; choisir(e); return; }
                    const a = sel; sel = null; a.e.classList.remove('rb-sel');
                    const k = paire(a.i, i);
                    if (A.juste(k)) { relier(a.e, e); A.ok(k); } else { [a.e, e].forEach((x) => { x.classList.add('rb-non'); setTimeout(() => x.classList.remove('rb-non'), 450); }); S.ko(); }
                });
            });
        },
        paires(d, A) {
            const C = d.donnees.cartes, g = grille(C.length, .74), pris = dejaPaires(A); let ouv = [], attend = false;
            C.forEach((c, i) => {
                const e = carte(c, g, 'rb-dos' + (pris.has(i) ? ' rb-pris' : ''));
                presser(e, () => {
                    if (!A.libre() || attend || e.tour || !e.classList.contains('rb-dos')) return;
                    e.tour = 1; tourne(e, false, 0, 55); ouv.push([e, i]);
                    if (ouv.length < 2) return;
                    const [x, y] = ouv; ouv = [];
                    const k = paire(x[1], y[1]);
                    if (A.juste(k)) setTimeout(() => { if (!A.vit()) return; relier(x[0], y[0]); A.ok(k); }, 95);
                    else {
                        attend = true;
                        setTimeout(() => [x[0], y[0]].forEach((z) => z.classList.add('rb-non')), 300);
                        setTimeout(() => { S.ko(); [x[0], y[0]].forEach((z, j) => { z.classList.remove('rb-non'); z.tour = 0; tourne(z, true, j * 50); }); setTimeout(() => { attend = false; }, 240); }, 650);
                    }
                });
            });
        },
        camps(d, A) {
            const K = d.donnees.camps, N = K.length;
            let q = d.donnees.cartes.map((c, i) => ({ c, i })).filter((x) => ![...A.faits].some((g) => g.startsWith(x.i + '>')));
            scene.innerHTML = `<div class="rb-camps ${N > 2 ? 'q' : ''}">${K.map((s, i) => `<button class="rb-camp"><img src="${s.src}" alt="" draggable="false"><h3>${texte(s.nom)}</h3><small>${N > 2 ? i + 1 : '←→'[i]}</small></button>`).join('')}<div class="rb-pile"></div></div>`;
            const C = [...scene.querySelectorAll('.rb-camp')], pi = scene.querySelector('.rb-pile');
            // Où tire-t-on la carte ? À deux : gauche ou droite ; à quatre : vers un coin.
            const vers = (dx, dy) => (N > 2 ? (Math.hypot(dx, dy) > 55 && Math.abs(dx) > 18 && Math.abs(dy) > 12 ? (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0) : -1) : Math.abs(dx) > 50 ? (dx > 0 ? 1 : 0) : -1);
            // Refusée : elle percute le camp, rebondit à côté de la pile, puis se glisse dessous.
            const recale = (e, c, de) => {
                if (calme) return;
                const b = pi.getBoundingClientRect(), k = c.getBoundingClientRect(), x = k.x + k.width / 2 - b.x - b.width / 2, y = k.y + k.height / 2 - b.y - b.height / 2, s = x < 0 ? -1 : 1, w = b.width;
                e.style.cssText = 'pointer-events:none;transition:none'; pi.append(e);
                const cote = { transform: `translate(${-s * w * .72}px,10px) rotate(${-s * 13}deg) scale(1)`, filter: 'brightness(1)' };
                e.animate([{ transform: de, filter: 'brightness(1)', zIndex: 9, easing: 'cubic-bezier(.5,0,1,.7)' }, { transform: `translate(${x * .66}px,${y * .66}px) rotate(${s * 14}deg) scale(.94)`, filter: 'brightness(1)', zIndex: 9, offset: .25, easing: 'cubic-bezier(.1,.7,.4,1)' }, { ...cote, zIndex: 9, offset: .66 }, { ...cote, zIndex: 0, offset: .661, easing: 'ease-in-out' }, { transform: 'translate(17px,17px) scale(.96)', filter: 'brightness(.25)', zIndex: 0 }], { duration: 540, fill: 'both' }).finished.then(() => e.remove(), () => e.remove());
                c.classList.remove('faux'); void c.offsetWidth; c.classList.add('faux');
                setTimeout(() => note(95, .16, 'square', .16, 45), 130); setTimeout(() => c.classList.remove('faux'), 560);
            };
            const poser = () => {
                pi.innerHTML = '';
                q.slice(0, 3).forEach((x, i) => {
                    const e = carte(x.c, pi); if (i) return;
                    let O = null;
                    e.onpointerdown = (v) => { if (!A.libre()) return; O = [v.clientX, v.clientY]; e.setPointerCapture(v.pointerId); e.style.transition = 'none'; };
                    e.onpointermove = (v) => { if (!O) return; const dx = v.clientX - O[0], dy = v.clientY - O[1], k = vers(dx, dy); e.style.transform = `translate(${dx}px,${N > 2 ? dy : dy * .3}px) rotate(${dx / 18}deg)`; C.forEach((c, j) => c.classList.toggle('vise', j === k)); };
                    const lache = (v, garde) => { if (!O) return; const k = garde ? -1 : vers(v.clientX - O[0], v.clientY - O[1]); O = null; C.forEach((c) => c.classList.remove('vise')); if (k >= 0) jeter(k); else { e.style.transition = ''; e.style.transform = ''; } };
                    e.onpointerup = (v) => lache(v); e.onpointercancel = (v) => lache(v, true);
                });
            };
            const jeter = (i) => {
                if (!A.libre() || !q.length || i >= N) return;
                const x = q[0], k = x.i + '>' + i;
                if (A.juste(k)) {
                    q.shift(); trouve([pi.querySelector('.rb-carte')]);
                    if (!calme) C[i].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: .35 }, { transform: 'scale(1)' }], { duration: 220 });
                    poser(); A.ok(k);
                } else {
                    const e = pi.querySelector('.rb-carte'), de = e.style.transform || 'none';
                    q.push(q.shift()); poser(); recale(e, C[i], de); A.ko(k);
                }
            };
            C.forEach((c, i) => { c.onclick = () => jeter(i); });
            A.touche = (e) => {
                if (N > 2) { const m = /(\d)$/.exec(e.code || ''); if (m && +m[1] >= 1) jeter(m[1] - 1); }
                else { if (e.key === 'ArrowLeft') jeter(0); if (e.key === 'ArrowRight') jeter(1); }
            };
            poser();
        },
        puzzle(d, A) {
            const { c, r, image: img } = d.donnees, src = img.src;
            const H = Math.min(scene.clientHeight - 28, (scene.clientWidth - 28) * 1.5, innerWidth >= 2000 ? 760 : 560), W = H / 1.5;
            scene.innerHTML = `<div class="rb-puz"><div class="rb-pz" style="grid-template-columns:repeat(${c},${W / c - 3}px);grid-auto-rows:${H / r - 3}px"></div></div>`;
            const g = scene.querySelector('.rb-pz'), o = A.ordre || [...d.donnees.ordre];
            const B = o.map(() => { const b = document.createElement('button'); g.append(b); return b; }); let sel = null;
            const peindre = () => B.forEach((b, i) => {
                const v = o[i]; b.style.backgroundImage = `url("${src}")`; b.style.backgroundSize = `${W}px ${H}px`;
                b.style.backgroundPosition = `-${v % c * W / c}px -${Math.floor(v / c) * H / r}px`;
                b.classList.toggle('sel', sel === i); b.classList.toggle('ok', v === i);
            });
            const troc = (i, j) => {
                if (o[i] === i || o[j] === j) return;
                [o[i], o[j]] = [o[j], o[i]]; sel = null; const n = (o[i] === i) + (o[j] === j); peindre();
                if (n) A.ok(i + '/' + j, n); else { S.clic(); A.envoie(i + '/' + j); }
            };
            B.forEach((b, i) => {
                b.onpointerdown = (e) => {
                    if (!A.libre()) return; e.preventDefault();
                    if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
                    if (sel !== null && sel !== i) { troc(sel, i); return; } sel = sel === i ? null : i; peindre();
                };
            });
            g.onpointerup = (e) => { const j = B.indexOf(document.elementFromPoint(e.clientX, e.clientY)); if (sel !== null && j >= 0 && j !== sel && A.libre()) troc(sel, j); };
            peindre();
        },
        anagrammes(d, A) {
            const M = d.donnees.mots; let m = A.faits.size;
            const mot = (entre) => {
                const p = M[m], L = p.lettres; let pose = [], gele = false;
                scene.innerHTML = `<div class="rb-ana"><p>Un perso de <b>${texte(p.serie)}</b></p><div class="rb-lt rb-cas">${L.map(() => '<span></span>').join('')}</div><div class="rb-lt rb-tui">${L.map((x) => `<button>${texte(x)}</button>`).join('')}</div></div>`;
                const cas = scene.querySelector('.rb-cas'), T = [...scene.querySelectorAll('.rb-tui>*')];
                if (entre && !calme) [...cas.children, ...T].forEach((e, i) => e.animate([{ transform: 'translateY(28px) scale(.6)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.05)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 240, delay: (i % L.length) * 18, easing: 'ease-out', fill: 'backwards' }));
                const voir = () => { [...cas.children].forEach((c, i) => { c.textContent = i < pose.length ? L[pose[i]] : ''; c.classList.toggle('p', i < pose.length); }); T.forEach((t, i) => t.classList.toggle('u', pose.includes(i))); };
                const met = (i) => {
                    if (!A.libre() || gele || pose.includes(i)) return;
                    S.clic(); pose.push(i); voir(); if (pose.length < L.length) return;
                    gele = true; const k = m + ':' + pose.map((j) => L[j]).join('');
                    if (A.juste(k)) { motTrouve(cas); m++; A.ok(k); if (m < M.length) setTimeout(() => { if (A.vit()) mot(true); }, 430); }
                    else { cas.classList.add('rb-non'); S.ko(); setTimeout(() => { cas.classList.remove('rb-non'); pose = []; gele = false; voir(); }, 480); }
                };
                T.forEach((t, i) => presser(t, () => met(i)));
                cas.onclick = (e) => { const i = [...cas.children].indexOf(e.target); if (i >= 0 && i < pose.length && !gele && A.libre()) { pose.splice(i, 1); voir(); } };
                A.touche = (e) => {
                    if (e.key === 'Backspace') { if (!gele && A.libre()) { pose.pop(); voir(); } return; }
                    const i = L.findIndex((x, j) => x === e.key.toUpperCase() && !pose.includes(j)); if (i >= 0) met(i);
                };
            };
            if (m < M.length) mot();
        },
    };

    // ══ LE CADRE ══
    // En haut la consigne et le compte, dessous l'aire de jeu, à gauche les joueurs.
    // Le numéro du défi pend au bord haut de l'aire ; le temps est un camembert devant la consigne.
    function cadre() {
        el.innerHTML = '<div class="rb-corps"><div class="rb-gauche"><div class="rb-eqs"></div><div class="rb-liste"></div></div><div class="rb-aire"><div class="rb-num"></div><div class="rb-scene"></div></div>'
            + '<div class="rb-tete"><div class="rb-cons"></div><div class="rb-cpt"></div></div></div><div class="rb-gel"></div>';
        scene = $('.rb-scene'); vueListe = '';
    }
    const CAMEMBERT = '<svg class="rb-tps" viewBox="0 0 100 100"><circle cx="50" cy="50" r="21" pathLength="100"/><circle cx="50" cy="50" r="47"/></svg>';
    // L'aire de jeu garde la même hauteur d'un défi à l'autre : une consigne trop longue rétrécit.
    // Une seule ligne sur ordinateur, trois au plus sur téléphone.
    function tenir() {
        const c = $('.rb-cons'), s = $('.rb-cons span'), large = innerWidth > 900; s.style.fontSize = '';
        const trop = () => (large ? c.scrollWidth > c.clientWidth || s.offsetWidth + s.offsetLeft > c.offsetLeft + c.clientWidth : s.offsetHeight > c.parentNode.clientHeight);
        for (let t = .97; t > .55 && trop(); t -= .03) s.style.fontSize = t + 'em';
    }
    const compte = (a, b) => { const c = $('.rb-cpt'); if (c) c.innerHTML = `<b>${a}</b><i>/${b}</i>`; };
    const moi = () => P && P.joueurs.find((j) => j.playerId === R.moi());
    const boum = () => { const c = $('.rb-cpt b'); if (!c) return; c.classList.remove('boum'); void c.offsetWidth; c.classList.add('boum'); };
    const visage = (j) => `<img src="${texte(R.avatar(j.avatarUrl))}" alt="">`;
    const camp = (j) => (j.team ? ` style="--camp:var(--camp-${+j.team})"` : '');
    const classes = (j) => `rb-j${j.playerId === R.moi() ? ' moi' : ''}${j.rang ? ' fini' : ''}${j.elimine || j.parti ? ' out' : ''}${j.team ? ' camp' : ''}`;

    // À gauche, ceux qui jouent encore, sans leur avancée : le total de points, en retrait.
    // Qui finit s'allume et monte dans l'ordre d'arrivée ; le chiffre reste son total (jamais sa place).
    let vueListe = '';
    const slot = (j) => (P.mode === 'survie' ? '' : j.pts || 0);
    const enJeu = () => P.joueurs.filter((j) => !j.elimine && !j.parti);
    // Une ligne qui s'éteint le fait en une seconde : la liste est réécrite d'un
    // coup, et l'or passait au gris d'une image à l'autre.
    const allure = (e) => { const m = e.querySelector('em'), i = e.querySelector('img'), s = getComputedStyle(e), t = getComputedStyle(i); return { tot: m.classList.contains('tot'), e: { opacity: s.opacity, color: s.color, backgroundColor: s.backgroundColor, boxShadow: s.boxShadow }, m: { color: getComputedStyle(m).color }, i: { filter: t.filter, boxShadow: t.boxShadow }, or: getComputedStyle(e, '::before').opacity }; };
    function eteint(e, s) {
        const o = { duration: 1000, easing: 'ease-in-out' };
        e.animate([s.e, {}], o); e.querySelector('em').animate([s.m, {}], o); e.querySelector('img').animate([s.i, {}], o);
        e.animate([{ opacity: s.or }, {}], { ...o, pseudoElement: '::before' });
    }
    function lister(repos) {
        const l = $('.rb-liste'); if (!l) return;
        const m = moi(); R.elimine(!!(m && m.elimine && !m.parti));
        const T = enJeu().sort((a, b) => (a.rang || 999) - (b.rang || 999) || (b.pts || 0) - (a.pts || 0));
        const cle = T.map((j) => j.playerId + (j.rang ? '#' : ':') + slot(j)).join(); if (cle === vueListe) return; vueListe = cle;
        const av = {}; [...l.children].forEach((e) => { av[e.dataset.p] = { r: e.getBoundingClientRect(), f: e.classList.contains('fini'), s: allure(e) }; });
        if (repos) el.classList.add('repos');
        l.innerHTML = T.map((j) => `<div class="${classes(j)}"${camp(j)}>${visage(j)}<span>${texte(j.username)}</span><em>${slot(j)}</em></div>`).join('');
        [...l.children].forEach((e, k) => { e.dataset.p = T[k].playerId; });
        equipes();
        if (calme) return;
        [...l.children].forEach((e) => {
            const a = av[e.dataset.p]; if (!a) return;
            const b = e.getBoundingClientRect(), dx = a.r.x - b.x, dy = a.r.y - b.y;
            if (e.classList.contains('fini') && !a.f) { e.style.zIndex = 3; e.animate([{ transform: `translate(${dx}px,${dy}px) scale(1)`, filter: 'brightness(1)' }, { transform: `translate(${dx * .3}px,${dy * .3}px) scale(1.02)`, filter: 'brightness(1.9)', offset: .5 }, { transform: 'none', filter: 'brightness(1)' }], { duration: 340, easing: 'ease-out' }).finished.then(() => { e.style.zIndex = ''; }, () => {}); }
            else { if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: a.f ? 620 : 340, easing: 'cubic-bezier(.3,.9,.3,1)' }); if (a.f || a.s.tot) eteint(e, a.s); }
        });
    }
    // Survie : combien de places sont déjà prises, en direct. Le nœud reste, seul le chiffre change.
    function qualifies(b) {
        if (!D) return;
        if (!b.firstElementChild) b.innerHTML = '<p class="rb-qual"><b></b><span></span></p>';
        const n = b.querySelector('b'), t = D.arrives + '/' + D.places, avant = n.textContent; if (avant === t) return;
        n.innerHTML = `${D.arrives}<i>/${D.places}</i>`; b.querySelector('span').textContent = D.places > 1 ? 'qualifiés' : 'qualifié';
        if (avant && !calme) n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: .35 }, { transform: 'none' }], { duration: 260, easing: 'ease-in-out' });
    }
    // Les camps : la moyenne par joueur, comme le serveur.
    const virgule = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
    function equipes() {
        const b = $('.rb-eqs'); if (!b) return;
        if (P.mode === 'survie') { qualifies(b); return; }
        const t = {}; P.joueurs.forEach((j) => { if (j.team && !j.parti) (t[j.team] = t[j.team] || []).push(j.pts || 0); });
        b.innerHTML = Object.keys(t).map((k) => `<span style="--camp:var(--camp-${+k})">Équipe ${'ABCDE'[k - 1]}<b>${virgule(t[k].reduce((x, y) => x + y, 0) / t[k].length)}</b></span>`).join('');
    }

    // ══ LA FIN D'UN DÉFI, À GAUCHE ══
    const ligne = (pid) => [...$('.rb-liste').children].find((e) => e.dataset.p === pid);
    // La ligne est-elle à l'écran ? La liste défile quand on est nombreux.
    const visible = (e) => { const l = $('.rb-liste').getBoundingClientRect(), b = e.getBoundingClientRect(); return b.bottom > l.top + 4 && b.top < l.bottom - 4 && b.right > l.left + 4 && b.left < l.right - 4; };
    const pas = (n) => Math.min(150, 900 / Math.max(1, n));

    // Points : « +5 » jaillit à côté du joueur, plonge dans son total, et le total grimpe.
    async function pointsMontent(L) {
        const c = course, G = L.filter((l) => l.gain && ligne(l.playerId)).sort((a, b) => a.rang - b.rang);
        const M = L.map((l) => [l, ligne(l.playerId)]).filter((x) => x[1]).map(([l, e]) => [l, e.querySelector('em')]);
        for (const [l, m] of M) { m.textContent = l.pts - (l.gain || 0); m.classList.add('tot'); }
        await dort(200); if (c !== course) return;
        await Promise.all(G.map(async (l, k) => {
            await dort(k * pas(G.length)); if (c !== course) return;
            const e = ligne(l.playerId); if (!e) return; const m = e.querySelector('em');
            if (!calme && visible(e)) {
                const b = e.getBoundingClientRect(), t = m.getBoundingClientRect(), bas = innerWidth <= 900;
                const x = bas ? b.x + b.width / 2 : b.right + 12, y = bas ? b.bottom + 6 : b.y + b.height / 2, dx = t.x + t.width / 2 - x - (bas ? 0 : 22), dy = t.y + t.height / 2 - y;
                const f = jete('rb-plus', x, y, 0, 0, [
                    { transform: 'translate(-18px,-50%) scale(.2)', opacity: 0, easing: 'cubic-bezier(.2,1.5,.4,1)' },
                    { transform: 'translate(0,-50%) scale(1.25)', opacity: 1, offset: .3 }, { transform: 'translate(0,-50%) scale(1)', opacity: 1, offset: .62, easing: 'cubic-bezier(.6,0,.9,.5)' },
                    { transform: `translate(${dx}px,calc(${dy}px - 50%)) scale(.4)`, opacity: .9 }], { duration: 620 });
                f.textContent = '+' + l.gain; note(660, .07, 'triangle', .07, 990);
                await dort(610); if (c !== course) return;
                const q = m.getBoundingClientRect(); eclats(q.x + q.width / 2, q.y + q.height / 2, 7, 34);
                e.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)', offset: .3 }, { filter: 'brightness(1)' }], { duration: 700, easing: 'ease-in-out' });
            }
            for (let v = l.pts - l.gain + 1; v <= l.pts; v++) {
                m.textContent = v; note(700 + 70 * (v - l.pts + l.gain), .05, 'triangle', .07);
                if (!calme) m.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: .35 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-in-out' });
                await dort(95); if (c !== course) return;
            }
        }));
        await dort(260);
    }

    // Survie : le portrait de chaque éliminé vole en éclats, puis sa ligne se referme.
    const TESSONS = ['0 0,42% 0,30% 38%,0 30%', '42% 0,100% 0,72% 30%,30% 38%', '100% 0,100% 48%,72% 30%', '0 30%,30% 38%,38% 66%,0 72%', '30% 38%,72% 30%,64% 62%,38% 66%', '72% 30%,100% 48%,100% 78%,64% 62%', '0 72%,38% 66%,34% 100%,0 100%', '38% 66%,64% 62%,74% 100%,34% 100%', '64% 62%,100% 78%,100% 100%,74% 100%'];
    async function eclatent(L) {
        const c = course, l = $('.rb-liste'), T = L.filter((x) => x.elimine).map((x) => ligne(x.playerId)).filter(Boolean).reverse();
        if (!T.length) return;
        if (calme) { T.forEach((e) => e.remove()); return; }
        if (l.scrollHeight > l.clientHeight + 4 || l.scrollWidth > l.clientWidth + 4) { T[0].scrollIntoView({ block: 'end', inline: 'end', behavior: 'smooth' }); await dort(320); if (c !== course) return; }
        T.forEach((e) => e.classList.add('tombe')); note(90, .3, 'sawtooth', .07, 60);
        await dort(300);
        await Promise.all(T.map(async (e, k) => {
            await dort(k * pas(T.length)); if (c !== course) return;
            const im = e.querySelector('img'), b = im.getBoundingClientRect();
            if (visible(e)) {
                TESSONS.forEach((p) => {
                    const pt = p.split(',').map((z) => z.trim().split(' ').map(parseFloat)), n = pt.length, mx = pt.reduce((s, z) => s + z[0], 0) / n - 50, my = pt.reduce((s, z) => s + z[1], 0) / n - 50;
                    const x = mx * b.width / 100 * (3 + Math.random() * 2.4), y = my * b.height / 100 * 3 - 12, r = (Math.random() - .5) * 420;
                    const f = jete('rb-tesson', b.x, b.y, b.width, b.height, [
                        { transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.7,.5,1)' }, { transform: `translate(${x}px,${y}px) rotate(${r * .5}deg) scale(1.7)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' },
                        { transform: `translate(${x * 1.5}px,${y + 90 + Math.random() * 60}px) rotate(${r}deg) scale(1.1)`, opacity: 0 }], { duration: 620 + Math.random() * 160 });
                    f.style.backgroundImage = `url("${im.src}")`; f.style.backgroundSize = 'cover'; f.style.backgroundPosition = '50% 15%';
                    f.style.clipPath = `polygon(${p})`;
                });
                note(2300 + Math.random() * 900, .09, 'square', .035, 500); note(150, .13, 'triangle', .16, 50);
            }
            im.style.visibility = 'hidden';
            e.animate([{ filter: 'brightness(2.4)', transform: 'translateX(0)', opacity: 1 }, { filter: 'brightness(1)', transform: 'translateX(-10px)', opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
            const long = innerWidth <= 900 ? ['width', b.width + 14, 'marginRight'] : ['height', e.offsetHeight, 'marginBottom'];
            await dort(300); if (c !== course || !e.isConnected) return;
            e.style.minWidth = 0; e.style.padding = 0;
            await e.animate([{ [long[0]]: long[1] + 'px', [long[2]]: 0 }, { [long[0]]: 0, [long[2]]: '-.32rem' }], { duration: 200, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
        }));
    }

    // Le sceau de fin : le fond s'assombrit, il tombe au milieu de la scène, l'écran encaisse.
    function annonce(mot, sous, rouge) {
        document.querySelectorAll('.rb-an').forEach((e) => e.remove());
        const e = document.createElement('div'); e.className = 'rb-an' + (rouge ? ' rouge' : '');
        e.innerHTML = `<div class="co"><div class="sc">${rouge ? '落' : '合'}</div><b>${mot}</b>${sous ? `<em>${sous}</em>` : ''}</div>`;
        const r = scene.getBoundingClientRect(); e.style.setProperty('--dx', r.x + r.width / 2 - innerWidth / 2 + 'px');
        document.body.append(e);
        if (rouge) S.chute(); else { note(110, .2, 'sine', .35, 42); S.fini(); }
        if (!calme) setTimeout(() => {
            S.sceau(); const b = e.querySelector('.sc').getBoundingClientRect();
            if (!rouge && b.width) eclats(b.x + b.width / 2, b.y + b.height / 2, 16, b.width * 1.1);
            // ⚠️ SEULEMENT le conteneur du jeu : un `transform` posé plus haut deviendrait le
            // repère des boutons en position fixe (quitter, chat), qui sauteraient avec lui.
            if (el) el.animate([[0, 0], [-9, 7], [8, -6], [-5, 4], [3, -2], [0, 0]].map(([a, b2]) => ({ transform: `translate(${a}px,${b2}px)` })), { duration: 230 });
        }, 105);
        return dort(1000).then(() => e.remove());
    }

    function gelVisible(ms) {
        const g = $('.rb-gel'); if (!g || !scene) return;
        g.classList.add('on'); scene.classList.remove('ko'); void scene.offsetWidth; scene.classList.add('ko');
        clearTimeout(gelVisible.t); gelVisible.t = setTimeout(() => { g.classList.remove('on'); if (scene) scene.classList.remove('ko'); }, ms);
    }

    // Qui a fini attend les autres, avec le compte des arrivés.
    function attente() {
        if (!D || D.clos || !D.rang || !scene) return;
        if (!scene.querySelector('.rb-attente')) scene.insertAdjacentHTML('beforeend', '<div class="rb-attente"><b>' + (D.survie ? 'En attente des autres qualifiés…' : 'En attente des autres…') + '</b><em></em></div>');
        compteArrives();
    }
    function compteArrives() {
        const e = scene && scene.querySelector('.rb-attente em'), t = D.arrives + '/' + D.places;
        if (e && e.textContent !== t) { e.textContent = t; if (!calme) e.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' }); }
        if (!D.joue && !D.survie) compte(D.arrives, D.places);
    }

    // ══ L'ENTRÉE D'UN DÉFI ══
    // Son nom se lève au milieu de l'aire, la consigne paraît dessous, puis elle GLISSE à sa
    // place en haut pendant que le nom s'en va : c'est la même ligne du début à la fin.
    function titre(d, c) {
        const t = document.createElement('div'), bref = calme || d.intro < 900, q = $('.rb-cons span'), autour = [$('.rb-tps'), $('.rb-cpt')];
        t.className = 'rb-titre' + (bref ? ' bref' : '');
        t.innerHTML = `<s>${d.kanji || ''}</s><h2>${[...d.nom].map((l, i) => `<i style="--i:${i}">${l === ' ' ? '\u00a0' : texte(l)}</i>`).join('')}</h2><u></u><div></div>`;
        $('.rb-aire').append(t);
        if (bref) { setTimeout(() => t.remove(), d.intro); return; }
        const a = q.getBoundingClientRect(), b = t.lastChild.getBoundingClientRect();
        const la = (y) => `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.y + b.height / 2 - a.y - a.height / 2 + y}px) scale(.94)`;
        const tenu = [q.animate([{ transform: la(16), opacity: 0 }, { transform: la(0), opacity: 1 }], { duration: 420, delay: 300, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }),
            ...autour.map((e) => e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }))];
        setTimeout(() => {
            if (c !== course) return;
            t.classList.add('part');
            // Le nom sort d'abord : la consigne lui passerait dessus en montant.
            q.animate([{ transform: la(0) }, { transform: 'none' }], { duration: 420, delay: 210, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'backwards' });
            tenu.forEach((x) => x.cancel());
            autour.forEach((e) => e.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 380, easing: 'ease-out', fill: 'backwards' }));
        }, d.intro - 640);
        setTimeout(() => t.remove(), d.intro + 260);
    }

    // ══ ENTRE DEUX DÉFIS ══
    // En petit au milieu de l'aire, qui est vide à ce moment-là : le même camembert, et les secondes.
    function entracte(reste, dernier, survivants) {
        const c = course, fin = performance.now() + reste, e = document.createElement('div');
        e.className = 'rb-entr';
        e.innerHTML = `<b><span>${dernier ? 'Partie terminée' : 'Manche terminée'}</span></b>` + (survivants && !dernier ? `<strong>${survivants}</strong>` : '') + (dernier ? '' : `<p>${CAMEMBERT}Prochaine dans<em></em></p>`);
        $('.rb-aire').append(e);
        const svg = e.querySelector('.rb-tps'), em = e.querySelector('em');
        const tic = () => {
            if (c !== course || !e.isConnected) return;
            const r = Math.max(0, fin - performance.now());
            if (r < 280) e.classList.add('part');
            if (em) {
                svg.style.setProperty('--r', r / reste * 100);
                const s = Math.max(1, Math.ceil(r / 1000)) + ' s';
                if (em.textContent !== s) { em.textContent = s; if (!calme) em.animate([{ transform: 'translateY(.7em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' }); }
            }
            requestAnimationFrame(tic);
        };
        tic();
    }

    // ══ UN DÉFI ══
    async function ouvrir(d, reprise) {
        const c = ++course;
        document.querySelectorAll('.rb-an').forEach((e) => e.remove());
        cadre(); el.classList.remove('bilan', 'repos');
        const m = moi(), survie = d.mode === 'survie', joue = reprise ? !!reprise.moi : !!(m && !m.elimine && !m.parti && !R.tribune());
        const mien = (reprise && reprise.moi) || {};
        D = { ...d, joue, survie, prog: mien.prog || 0, rang: mien.rang || 0, arrives: reprise ? reprise.arrives.length : 0, clos: false, gel: performance.now() + (mien.gel || 0), pret: false };
        const moiD = D, cles = new Set(d.cles);
        // L'échéance se fabrique sur NOTRE horloge, à la réception.
        const depart = performance.now() + d.intro, fin = depart + d.reste;
        // En Survie, les places se lisent au-dessus des joueurs (« 3/8 qualifiés »).
        const places = !survie && d.fin === 'top' ? `<span>${d.places} place${d.places > 1 ? 's' : ''}</span>` : '';
        $('.rb-num').innerHTML = `Manche<b>${d.n}</b>${survie ? '' : `<i></i>${d.nbDefis}`}` + places;
        lister();
        $('.rb-cons').innerHTML = `${CAMEMBERT}<span>${d.consigne.replace(/ :/g, '\u00a0:')}</span>`;
        // Le compte est posé AVANT de mesurer : sur téléphone il prend sa part de la ligne.
        joue ? compte(moiD.prog, d.total) : survie || compte(moiD.arrives, d.places); tenir();
        if (d.intro > 60) {
            S.go(); titre(d, c);
            // Les images partent pendant l'annonce : la première carte est déjà là au départ.
            const vus = d.donnees; [...(vus.cartes || []), ...(vus.camps || []), ...(vus.image ? [vus.image] : [])].forEach((x) => { const i = new Image(); i.src = x.src; });
            await dort(d.intro); if (c !== course) return;
        }
        const vit = () => c === course && !moiD.clos;
        const compter = () => (joue ? compte(moiD.prog, d.total) : survie || compte(moiD.arrives, d.places));
        const A = {
            faits: new Set(mien.faits || []), ordre: mien.ordre ? [...mien.ordre] : null, touche: null,
            vit,
            libre: () => vit() && joue && !moiD.rang && moiD.prog < d.total && performance.now() > moiD.gel,
            juste: (g) => cles.has(rumbleCle(d.grain, g)),
            envoie: (g) => R.emettre('rumble-geste', { n: d.n, g }),
            ok(g, n = 1) { A.envoie(g); moiD.prog = Math.min(d.total, moiD.prog + n); S.ok(moiD.prog); compter(); boum(); },
            gele(ms) { moiD.gel = performance.now() + ms; gelVisible(ms); },
            ko(g) { A.envoie(g); S.ko(); A.gele(d.gel); },
        };
        moiD.A = A; moiD.pret = true;
        compter(); DEFIS[d.id](d, A);
        if (!joue) scene.classList.add('regarde');
        if (moiD.rang) attente();
        const tps = $('.rb-tps');
        const tic = () => {
            if (!vit()) return;
            const r = Math.max(0, fin - performance.now());
            tps.style.setProperty('--r', r / d.duree * 100); tps.classList.toggle('fin', r < 5000);
            requestAnimationFrame(tic);
        };
        tic();
    }

    function arrive(d) {
        if (!D || d.n !== D.n) return;
        const j = P.joueurs.find((x) => x.playerId === d.playerId); if (j) j.rang = d.rang;
        D.arrives = d.rang; lister(); compteArrives();
        if (d.playerId !== R.moi() || !D.joue || D.rang) return;
        D.rang = d.rang; D.prog = D.total;
        const c = course, pts = [5, 3, 2][d.rang - 1] || 1;
        D.an = dort(260).then(() => c === course && (D.survie ? annonce('QUALIFIÉ') : annonce(rang(d.rang) + (d.rang === 1 ? ' !' : ''), '+' + pts + (pts > 1 ? ' points' : ' point'))))
            .then(() => { if (c === course) attente(); });
    }

    async function bilan(b, sansAttendre) {
        if (!D || b.n !== D.n) return;
        D.clos = true; const c = course, d = D, recu = performance.now();
        const g = $('.rb-gel'); if (g) g.classList.remove('on');
        const L = b.lignes.map((l) => ({ ...(P.joueurs.find((j) => j.playerId === l.playerId) || {}), ...l }));
        if (!sansAttendre) {
            await (d.an || dort(d.survie && d.joue ? 250 : 750)); if (c !== course) return;
            const ma = L.find((l) => l.playerId === R.moi());
            if (d.survie && d.joue && !d.rang && ma) { await annonce(ma.elimine ? 'ÉLIMINÉ' : 'QUALIFIÉ', '', ma.elimine); if (c !== course) return; }
        }
        // Le défi s'efface, tout se joue à gauche : pas de tableau par-dessus.
        scene.classList.add('clos'); el.classList.add('bilan');
        const t = $('.rb-tps'); if (t) t.classList.remove('fin');
        const reste = (b.suite || 0) - (performance.now() - recu); const restent = d.survie ? L.filter((l) => !l.elimine).length : 0;
        // Au temps, les plus avancés prennent les places restantes : le compte finit juste.
        if (d.survie) { d.arrives = restent; d.places = Math.max(d.places, restent); equipes(); }
        if (reste > 900) entracte(reste, b.dernier, restent && (restent === L.length ? 'Aucun éliminé · ' : '') + restent + (restent > 1 ? ' survivants' : ' survivant'));
        if (!sansAttendre) { await (d.survie ? eclatent(L) : pointsMontent(L)); if (c !== course) return; }
        for (const l of b.lignes) { const j = P.joueurs.find((x) => x.playerId === l.playerId); if (j) { if (l.elimine) j.elimine = true; if (l.pts !== undefined) { j.pts = l.pts; j.rang = 0; } } }
        // On mesure l'allure d'avant, puis la liste retombe au repos en douceur.
        vueListe = ''; lister(true);
    }

    // ══ LE CLAVIER — jamais quand on écrit (le chat) ══
    function touche(e) {
        if (!D || !D.A || !D.A.touche || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
        D.A.touche(e);
        if (e.key.startsWith('Arrow') || e.key === 'Backspace') e.preventDefault();
    }

    // ══ CE QU'APPELLE app.js ══
    // ⚠️ Le conteneur n'est pas encore dans la page quand les premiers messages
    // arrivent (Vue le pose à l'image suivante) : on garde le dernier et on rejoue.
    let garde = null;
    function poser(f, recu = performance.now()) { if (el && el.isConnected) f(0); else garde = { f, recu }; }
    return {
        monter(conteneur, rappels) {
            if (!conteneur) return;
            R = rappels; if (el === conteneur && el.childElementCount) return;
            el = conteneur; cadre();
            removeEventListener('keydown', touche); addEventListener('keydown', touche);
            if (garde) { const g = garde; garde = null; g.f(performance.now() - g.recu); }
        },
        debut(d) { P = { ...d, joueurs: d.joueurs.map((j) => ({ ...j, rang: 0 })) }; D = null; course++; },
        defi(d) {
            P = { ...P, ...d, joueurs: d.joueurs.map((j) => ({ ...j, rang: 0 })) };
            poser((retard) => ouvrir({ ...d, intro: Math.max(0, d.intro - retard) }));
        },
        reprise(e) {
            P = { ...e, joueurs: e.joueurs.map((j) => ({ ...j, rang: (e.arrives.find((a) => a.playerId === j.playerId) || {}).rang || 0 })) };
            poser((retard) => {
                const pris = Math.min(retard, e.defi.intro), o = { ...e.defi, intro: e.defi.intro - pris, reste: Math.max(0, e.defi.reste - (retard - pris)) };
                ouvrir(o, e); if (e.bilan) bilan(e.bilan, true);
            });
        },
        arrive, bilan,
        parti(d) { if (!P) return; const j = P.joueurs.find((x) => x.playerId === d.playerId); if (j) { j.parti = true; lister(); } },
        fermer() {
            course++; D = null; P = null; garde = null; scene = null; clearTimeout(gelVisible.t);
            document.querySelectorAll('.rb-an,.rb-fx').forEach((e) => e.remove());
            removeEventListener('keydown', touche);
            if (el) el.innerHTML = ''; el = null;
        },
    };
})();
