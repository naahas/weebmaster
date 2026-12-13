// ═══════════════════════════════════════════════════════════════════
// 👥 CLASH — LA FOULE (Survie)
// ═══════════════════════════════════════════════════════════════════
// Retenu au banc /prototypes/clash-camps le 10 déc. 2026 :
//   · la HORDE — tout le monde attend en bas, serré, et respire ;
//   · la RUÉE — qui choisit s'élance en ligne droite, s'étire dans sa
//     vitesse, laisse une traînée et soulève un anneau à l'arrivée ;
//   · l'AMAS — chaque camp se pose à cheval sur le bord EXTÉRIEUR de sa
//     carte, à mi-hauteur, en spirale de tournesol : le premier au cœur,
//     les suivants autour, et personne ne bouge quand un autre arrive ;
//   · le SOUFFLE au départ, un coup sourd à l'arrivée ;
//   · la POUSSIÈRE — un éliminé éclate EN MÊME TEMPS que la carte, avec
//     la même animation qu'elle, en petit ;
//   · la FISSURE — une vie perdue fait trembler l'avatar et le fend, un
//     peu plus à chaque vie : on voit qui est en sursis.
//
// ⚠️ TOUT VIT DANS UN CALQUE POSÉ SUR <body>, en `position: fixed`, et
// pas dans `.clash` : les camps sont refaits à chaque duel (`:key` sur le
// tour) et emporteraient les avatars ; et un ancêtre transformé casserait
// le `fixed`. Les positions se LISENT sur les cartes du jeu
// (`getBoundingClientRect`), jamais recalculées : la carte est en vh avec
// un ratio, la deviner divergerait du CSS au premier réglage.
// ⚠️ Le module ne parle jamais au serveur. app.js lui passe ce qu'il
// reçoit, et une fonction `son(nom)` qui respecte la sourdine du site.
// ═══════════════════════════════════════════════════════════════════
const ClashFoule = (() => {
    let calque = null, toile = null, cx = null, rafId = 0;
    let gens = new Map();          // id → { el, x, y, camp, vol, place, cible, phase, vies, fissure }
    let viesDepart = 1, sonner = () => {};
    const traces = [];
    let dernierSouffle = 0, dernierCoup = 0;

    const L = () => innerWidth, H = () => innerHeight;
    const etroit = () => innerWidth <= 540;
    // Les avatars se lisent à 52 px au bureau ; au-delà de 2000 px tout le
    // site grandit (racine à 0,83 vw), ils suivent.
    const taille = () => Math.round(Math.max(26, Math.min(L() >= 2000 ? 66 : 52, L() / 34)));

    function monter() {
        if (calque) return;
        calque = document.createElement('div');
        calque.className = 'clf';
        toile = document.createElement('canvas');
        toile.className = 'clf-toile';
        calque.appendChild(toile);
        document.body.appendChild(calque);
        cx = toile.getContext('2d');
        dimensionner();
        addEventListener('resize', surRedim);
        rafId = requestAnimationFrame(boucle);
    }
    function dimensionner() {
        const r = devicePixelRatio || 1;
        toile.width = L() * r; toile.height = H() * r;
        cx.setTransform(r, 0, 0, r, 0, 0);
    }
    function surRedim() {
        if (!calque) return;
        dimensionner();
        for (const j of gens.values()) j.el.style.setProperty('--t', taille() + 'px');
        replacer();
    }

    // ── la géométrie ────────────────────────────────────────────────
    function carte(cote) {
        const el = document.querySelector('.clash-camp.' + cote + ' .clash-carte');
        return el ? el.getBoundingClientRect() : null;
    }
    // La horde : un nid d'abeille serré, centré en bas.
    // 📱 Sur téléphone (Adem, 10 déc. 2026) elle vit dans la MARGE DE
    // GAUCHE, à hauteur de la lame — entre les deux camps, qui sont à
    // mi-hauteur de chaque carte. Elle attendait sous l'écran : on ne voyait
    // personne avant le vote. La marge ne fait que trois avatars de large,
    // d'où une spirale bien plus serrée qu'au bureau, écrasée en largeur et
    // étirée en hauteur.
    function placeHorde(i, n) {
        if (etroit()) {
            const h = carte('g'), b = carte('d'), t = taille();
            const gauche = h ? Math.min(h.left, b ? b.left : h.left) : L() * 0.2;
            const x0 = Math.max(t * 0.6, gauche / 2);
            const y0 = h && b ? (h.bottom + b.top) / 2 : H() / 2;
            const c = t * 0.27, a = i * 2.39996, ray = c * Math.sqrt(i);
            const demiL = Math.max(t * 0.4, gauche / 2 - t * 0.55);
            const x = x0 + Math.max(-demiL, Math.min(demiL, Math.cos(a) * ray * 0.7));
            return { x, y: y0 + Math.sin(a) * ray * 1.6 };
        }
        const t = taille() * 0.92, par = Math.max(5, Math.ceil(Math.sqrt(n * 2.4)));
        const ligne = Math.floor(i / par), col = i % par;
        const dansLigne = Math.min(par, n - ligne * par);
        const x = L() / 2 + (col - (dansLigne - 1) / 2) * t + (ligne % 2 && dansLigne === par ? t / 2 : 0);
        const y = H() - 70 - ligne * t * 0.86;
        return { x, y };
    }
    // 🌻 L'amas : spirale de tournesol (angle d'or), r = c·√i. La place de
    // i ne dépend que de i — un arrivant ne bouscule personne. Étirée en
    // hauteur (×1,3) pour suivre le bord de la carte, pas ≈ 0,6 t : les
    // visages se chevauchent de 40 %, c'est ce qui fait foule.
    function placeCamp(cote, i) {
        const r = carte(cote);
        if (!r) return { x: L() / 2, y: H() / 2 };
        const t = taille(), s = cote === 'g' || etroit() ? -1 : 1, bord = s < 0 ? r.left : r.right;
        const c = t * 0.34, a = i * 2.39996, ray = c * Math.sqrt(i);
        const x0 = bord + s * t * 0.35, y0 = r.top + r.height / 2;
        return { x: x0 + s * Math.cos(a) * ray * 0.95, y: y0 + Math.sin(a) * ray * 1.3 };
    }
    // ℹ️ Plus de nombre au-dessus des camps (Adem, 10 déc. 2026) : l'amas
    // dit déjà la taille du camp, et « EN LICE » le total.
    function asseoir(j, cote) {
        j.camp = cote;
        j.place = placeCamp(cote, duCamp(cote).length - 1);
        poser(j, j.place.x, j.place.y);
    }
    const duCamp = (c) => [...gens.values()].filter((j) => j.camp === c);
    const enHorde = () => [...gens.values()].filter((j) => !j.camp);
    function rangerHorde(sec) {
        const h = enHorde();
        h.forEach((j, i) => { j.cible = placeHorde(i, h.length); if (sec) poser(j, j.cible.x, j.cible.y + 140); });
    }
    function replacer() {
        for (const c of ['g', 'd']) duCamp(c).forEach((j, i) => { j.place = placeCamp(c, i); });
        rangerHorde();
    }

    function poser(j, x, y, sx = 1, sy = 1) {
        j.x = x; j.y = y;
        j.el.style.transform = `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;
    }
    function jouer(j, ms, f, fini) {
        const t0 = performance.now();
        (function pas(t) {
            if (!j.el.isConnected) return;
            const u = Math.min(1, (t - t0) / ms), p = f(u);
            poser(j, p.x, p.y, p.sx, p.sy);
            if (u < 1) requestAnimationFrame(pas); else fini();
        })(t0);
    }
    const sortie = (u) => 1 - Math.pow(1 - u, 3);
    const doux = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

    // ── le rendu continu : la horde respire, les camps flottent ─────
    let tPrec = performance.now();
    function boucle(t) {
        // La partie est finie, ou l'on a quitté : l'écran de Clash n'est
        // plus là, la foule s'en va avec lui. Aucun chemin de sortie à câbler.
        if (!document.querySelector('.clash')) { api.fermer(); return; }
        rafId = requestAnimationFrame(boucle);
        const dt = Math.min(40, t - tPrec) / 16.67; tPrec = t;
        for (const j of gens.values()) {
            if (j.vol || j.mort) continue;
            const c = j.camp ? j.place : j.cible;
            if (!c) continue;
            const ox = j.camp ? Math.sin(t / 1100 + j.phase) * 0.8 : Math.sin(t / 900 + j.phase) * 1.6;
            const oy = j.camp ? 0 : Math.cos(t / 700 + j.phase) * 2.2;
            j.x += ((c.x + ox) - j.x) * 0.13 * dt; j.y += ((c.y + oy) - j.y) * 0.13 * dt;
            poser(j, j.x, j.y);
        }
        cx.clearRect(0, 0, L(), H());
        const now = performance.now();
        for (let i = traces.length - 1; i >= 0; i--) {
            const tr = traces[i], age = (now - tr.t0) / tr.vie;
            if (age >= 1) { traces.splice(i, 1); continue; }
            cx.globalAlpha = (1 - age) * tr.alpha;
            if (tr.type === 'anneau') {
                cx.strokeStyle = tr.c; cx.lineWidth = 3 * (1 - age);
                cx.beginPath(); cx.arc(tr.x, tr.y, taille() * (0.5 + age * 0.9), 0, 6.29); cx.stroke();
            } else {
                cx.fillStyle = tr.c;
                cx.beginPath(); cx.arc(tr.x, tr.y, tr.r * (1 - age), 0, 6.29); cx.fill();
            }
        }
        cx.globalAlpha = 1;
    }

    // ── les avatars ─────────────────────────────────────────────────
    function creer(id, src, moi) {
        const el = document.createElement('div');
        el.className = 'clf-av' + (moi ? ' moi' : '') + (src ? '' : ' anonyme');
        el.style.setProperty('--t', taille() + 'px');
        if (src) { const img = document.createElement('img'); img.src = src; img.alt = ''; img.draggable = false; el.appendChild(img); }
        else el.appendChild(document.createElement('i'));
        calque.appendChild(el);
        const j = { id, el, x: L() / 2, y: H() + 80, camp: null, vol: false, place: null, cible: null, phase: Math.random() * 6.28, vies: null, fissure: 0 };
        gens.set(id, j);
        return j;
    }

    // La Ruée : un temps d'appel (il se tasse), puis la ligne droite,
    // étiré dans sa vitesse, une traînée de fantômes derrière lui.
    function ruee(j) {
        const a = { x: j.x, y: j.y }, b = j.place;
        j.vol = true;
        const t = performance.now();
        if (t - dernierSouffle > 90) { dernierSouffle = t; sonner('depart'); }
        jouer(j, 520, (u) => {
            if (u < 0.22) { const k = u / 0.22; return { x: a.x, y: a.y + k * 6, sx: 1 + k * 0.15, sy: 1 - k * 0.2 }; }
            const k = sortie((u - 0.22) / 0.78);
            const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
            if (Math.random() < 0.9) traces.push({ type: 'fantome', x, y, r: taille() * 0.42, c: 'rgba(244,238,225,1)', t0: performance.now(), vie: 380, alpha: 0.28 });
            const etire = 1 + (1 - k) * 0.55;
            return { x, y, sx: etire, sy: 1 / etire };
        }, () => {
            j.vol = false;
            traces.push({ type: 'anneau', x: b.x, y: b.y, c: 'rgba(244,238,225,1)', t0: performance.now(), vie: 520, alpha: 0.85 });
            const tr = j.el.style.transform;
            j.el.animate([{ transform: tr + ' scale(1.25, .8)' }, { transform: tr + ' scale(.92, 1.08)' }, { transform: tr }],
                { duration: 360, easing: 'cubic-bezier(.2,1.6,.4,1)' });
            const t2 = performance.now();
            if (t2 - dernierCoup > 90) { dernierCoup = t2; sonner('arrivee'); }
        });
    }

    // ── la poussière : la grille de la carte du jeu, en petit ───────
    // ⚠️ MÊME animation que `.clash-eclat` (home-clash.css) : même courbe,
    // même seconde, même gris final. La carte casse en 4×6, l'avatar en
    // 3×3, et ses morceaux gardent l'arrondi.
    function briser(j) {
        const t = taille(), img = j.el.querySelector('img');
        const fond = img ? `url(${img.src})` : 'radial-gradient(circle at 35% 30%, #ff5a4a, #d8342a 70%)';
        const boite = document.createElement('div');
        boite.className = 'clf-pous';
        boite.style.cssText = `left:${j.x - t / 2}px;top:${j.y - t / 2}px;width:${t}px;height:${t}px`;
        const C = 3, ech = t / 26;
        for (let i = 0; i < 9; i++) {
            const x = i % C, y = (i / C) | 0;
            const sn = Math.sin(i * 12.9898 + Math.random()) * 43758.5453, k = sn - Math.floor(sn);
            const m = document.createElement('i');
            m.style.cssText = `background-image:${fond};--i:${i};`
                + `clip-path:inset(${(y * 100 / C).toFixed(1)}% ${(100 - (x + 1) * 100 / C).toFixed(1)}% ${(100 - (y + 1) * 100 / C).toFixed(1)}% ${(x * 100 / C).toFixed(1)}%);`
                + `--dx:${(((x - 1) * 9 + (k - .5) * 9) * ech).toFixed(1)}px;`
                + `--dy:${(((y - 1) * 7 - 7 + (k - .5) * 9) * ech).toFixed(1)}px;`
                + `--r:${((k - .5) * 70).toFixed(0)}deg`;
            boite.appendChild(m);
        }
        calque.appendChild(boite);
        setTimeout(() => boite.remove(), 1300);
        j.mort = true;
        j.el.remove();
        gens.delete(j.id);
    }
    // ── la fissure qui s'aggrave ────────────────────────────────────
    // Niveau = vies perdues. 1 : une étoile courte et fine. 2 : une seconde,
    // plus longue, trait plus épais, avatar un peu éteint. 3 : encore, et
    // plus sombre — il est au bord de casser.
    function fissurer(j, niveau, anime = true) {
        while (j.fissure < niveau) {
            j.fissure++;
            const n = Math.min(3, j.fissure);
            let svg = j.el.querySelector('svg');
            if (!svg) {
                svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('viewBox', '0 0 100 100');
                j.el.appendChild(svg);
            }
            j.el.classList.remove('f1', 'f2', 'f3');
            j.el.classList.add('f' + n);
            const ox = n === 1 ? 40 + Math.random() * 20 : 25 + Math.random() * 50;
            const oy = n === 1 ? 35 + Math.random() * 20 : 25 + Math.random() * 50;
            const branches = 2 + n, pas = 8 + n * 5, segs = 1 + n;
            for (let b = 0; b < branches; b++) {
                const a = (b / branches + Math.random() * 0.25) * Math.PI * 2;
                let x = ox, y = oy, d = `M${ox} ${oy}`;
                for (let s = 0; s < segs; s++) {
                    x += Math.cos(a + (Math.random() - .5)) * pas; y += Math.sin(a + (Math.random() - .5)) * pas;
                    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
                }
                const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                p.setAttribute('d', d);
                if (anime) {
                    const lg = pas * segs * 1.6;
                    p.style.strokeDasharray = lg; p.style.strokeDashoffset = lg;
                    p.animate([{ strokeDashoffset: lg }, { strokeDashoffset: 0 }], { duration: 160 + n * 40, easing: 'ease-out', fill: 'forwards' });
                }
                svg.appendChild(p);
            }
        }
    }
    // Le coup encaissé : un tremblement franc qui s'amortit (Adem, 10 déc.
    // 2026 — le léger d'avant ne se voyait pas dans un amas de cinquante),
    // un éclair rouge sur le visage, et un « −1 » qui jaillit au-dessus.
    // ⚠️ Sur l'IMAGE, pas sur .clf-av : celui-ci porte la position
    // (translate) et la boucle la réécrit à chaque image.
    function secouer(j) {
        const cible = j.el.querySelector('img') || j.el.querySelector('i');
        const k = taille() / 52 * 6;
        cible.animate([{ transform: 'none', filter: 'none' },
            { transform: `translate(${-k}px,${k * .3}px) rotate(-9deg) scale(1.08)`, filter: 'brightness(1.6) sepia(1) hue-rotate(-50deg) saturate(5)', offset: .12 },
            { transform: `translate(${k}px,${-k * .3}px) rotate(8deg)`, offset: .28 },
            { transform: `translate(${-k * .6}px,0) rotate(-5deg)`, offset: .44 },
            { transform: `translate(${k * .4}px,0) rotate(3deg)`, offset: .6 },
            { transform: `translate(${-k * .2}px,0) rotate(-1deg)`, offset: .78 },
            { transform: 'none', filter: 'none' }],
            { duration: 560, easing: 'ease-out' });
        moinsUn(j);
    }
    function moinsUn(j) {
        const t = taille(), d = document.createElement('b');
        d.className = 'clf-moins';
        d.textContent = '−1';
        // Écartés au départ : dans un amas de vingt, des « −1 » tous au même
        // point ne font qu'une tache rouge.
        const ox = (Math.random() - .5) * t * .7, oy = Math.random() * t * .35;
        d.style.cssText = `left:${j.x + ox}px;top:${j.y - t * .55 - oy}px;font-size:${Math.round(t * .62)}px`;
        calque.appendChild(d);
        const dx = (Math.random() - .5) * t * .5;
        d.animate([
            { transform: 'translate(-50%,-50%) scale(.2) rotate(-14deg)', opacity: 0 },
            { transform: 'translate(-50%,-50%) scale(1.35) rotate(-8deg)', opacity: 1, offset: .14 },
            { transform: 'translate(-50%,-50%) scale(1) rotate(-6deg)', opacity: 1, offset: .3 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% - ${t * .9}px)) scale(.9) rotate(-4deg)`, opacity: 0 }],
            { duration: 1150, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).onfinish = () => d.remove();
    }

    // ═════════════════════════════════════════════════════════════════
    // L'API — appelée par app.js
    // ═════════════════════════════════════════════════════════════════
    const api = {
        // Un duel s'ouvre : tout le monde (re)vient dans la horde.
        // `foule` = { gens: [{ playerId, vies }] } ou { anonymes: n } ;
        // `avatarDe(id)` rend l'adresse d'un portrait, `moi` son playerId.
        duel(foule, opts) {
            if (!foule) { this.fermer(); return; }
            monter();
            viesDepart = opts.viesDepart || 1;
            sonner = opts.son || (() => {});
            const liste = foule.gens
                ? foule.gens.map((g) => ({ id: g.playerId, src: opts.avatarDe(g.playerId), vies: g.vies, moi: g.playerId === opts.moi }))
                : Array.from({ length: foule.anonymes || 0 }, (_, i) => ({ id: 'a' + i, src: null, vies: null }));
            const vus = new Set(liste.map((g) => g.id));
            for (const [id, j] of gens) if (!vus.has(id)) { j.el.remove(); gens.delete(id); }
            const neufs = [];
            for (const g of liste) {
                let j = gens.get(g.id);
                if (!j) { j = creer(g.id, g.src, g.moi); neufs.push(j); }
                if (g.vies != null) { j.vies = g.vies; fissurer(j, viesDepart - g.vies, false); }
                j.camp = null; j.place = null; j.vol = false;
            }
            rangerHorde();
            for (const j of neufs) poser(j, j.cible.x, j.cible.y + 140);
        },
        // Quelqu'un a choisi. Sans identifiant (avatars éteints), un jeton
        // quelconque de la horde part.
        vote(playerId, cote) {
            if (!calque) return;
            let j = playerId ? gens.get(playerId) : null;
            if (!playerId) j = enHorde()[Math.floor(Math.random() * enHorde().length)];
            if (!j || j.camp) return;
            j.camp = cote;
            j.place = placeCamp(cote, duCamp(cote).length - 1);
            rangerHorde();
            ruee(j);
        },
        // 🏃 « Mouvement : Non » (Adem, 13 déc. 2026) : personne n'a bougé
        // pendant le duel, et le verdict lance TOUTE la horde d'un coup.
        // Un désaccord de 0 à 60 ms seulement : on doit lire un seul élan,
        // pas une file qui s'égrène.
        ruer(votes) {
            if (!calque) return;
            const partent = [];
            for (const v of votes || []) {
                const cote = v.cote === 'gauche' ? 'g' : v.cote === 'droite' ? 'd' : null;
                const j = cote && v.playerId ? gens.get(v.playerId) : null;
                if (!j || j.camp) continue;
                j.camp = cote;
                j.place = placeCamp(cote, duCamp(cote).length - 1);
                partent.push(j);
            }
            rangerHorde();
            for (const j of partent) setTimeout(() => { if (calque && !j.mort) ruee(j); }, Math.random() * 60);
        },
        // Rafraîchi en plein duel : on pose sans courir.
        // ⚠️ Sans identifiant, on pose AU COMPTE : la liste du verdict
        // redit tous les votes, et des jetons déjà assis seraient doublés.
        poser(votes) {
            if (!calque) return;
            const voulu = { g: 0, d: 0 };
            for (const v of votes || []) {
                const cote = v.cote === 'gauche' ? 'g' : v.cote === 'droite' ? 'd' : null;
                if (!cote) continue;
                if (!v.playerId) { voulu[cote]++; continue; }
                const j = gens.get(v.playerId);
                if (!j || j.camp) continue;
                asseoir(j, cote);
            }
            for (const c of ['g', 'd']) {
                while (duCamp(c).length < voulu[c] && enHorde().length) asseoir(enHorde()[0], c);
            }
            replacer();
        },
        // 💥 Au moment où la carte casse. `chute` vient du verdict.
        verdict(chute) {
            if (!calque || !chute) return { elim: false, touche: false };
            let elim = false, touche = false;
            const pris = new Set();
            for (const c of chute) {
                if (!c.perdu) continue;
                const cote = c.cote === 'gauche' ? 'g' : c.cote === 'droite' ? 'd' : null;
                let j = c.playerId ? gens.get(c.playerId) : null;
                if (!c.playerId) j = [...gens.values()].find((o) => o.camp === cote && !pris.has(o.id) && !o.mort);
                if (!j) continue;
                pris.add(j.id);
                touche = true;
                // Un léger désaccord (0-90 ms) : cinquante éclatements sur la
                // même image se lisent comme un seul flash.
                const quand = Math.random() * 90;
                if (c.elimine) {
                    elim = true;
                    setTimeout(() => briser(j), quand);
                } else {
                    j.vies = c.vies;
                    setTimeout(() => {
                        if (j.mort) return;
                        fissurer(j, c.vies != null ? viesDepart - c.vies : j.fissure + 1);
                        secouer(j);
                    }, quand);
                }
            }
            if (touche) sonner(elim ? 'brise' : 'choc');
            setTimeout(replacer, 1200);
            return { elim, touche };
        },
        fermer() {
            if (!calque) return;
            cancelAnimationFrame(rafId);
            removeEventListener('resize', surRedim);
            calque.remove();
            calque = null; toile = null; cx = null;
            gens = new Map(); traces.length = 0;
        },
    };
    return api;
})();
