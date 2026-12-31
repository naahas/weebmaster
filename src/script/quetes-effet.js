// ════════════════════════════════════════════════════════════════
// 任 RÉCUPÉRER UNE RÉCOMPENSE (30 déc. 2026)
// ════════════════════════════════════════════════════════════════
// Le bouton claque et devient la coche, des rubis en jaillissent et rejoignent le solde un par
// un : chaque arrivée fait monter le compte et la note d'un cran, un accord ferme.
// ⚠️ Lu par home.html (la fenêtre du jour) ET par quetes.html. Il ne parle jamais au serveur
// et ne décide de rien : on lui donne ce qui vient d'être pris, il le montre.
const QuetesEffet = (() => {
    const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const u = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const nb = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, '\u00a0');
    const son = (nom, k) => { if (typeof Son !== 'undefined') Son[nom](k); };
    const milieu = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

    let vu = null, enVol = 0, arrives = 0, pastille = null, tPastille = 0, finir = null;

    function etincelles(r, n = 22) {
        if (calme()) return;
        const e = u();
        for (let i = 0; i < n; i++) {
            const g = document.createElement('i'), t = (3 + Math.random() * 5) * e;
            g.className = 'qt-eclat';
            g.style.cssText = `width:${t}px;height:${t}px;left:${r.left + Math.random() * r.width}px;top:${r.top + r.height / 2}px;background:${['#ffc94a', '#fff3cf', '#ffe08c'][i % 3]}`;
            document.body.append(g);
            const x = (Math.random() - 0.5) * 140 * e, y = (-35 - Math.random() * 110) * e;
            g.animate([
                { transform: 'none', opacity: 1 },
                { transform: `translate(${x}px,${y}px)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
                { transform: `translate(${x * 1.25}px,${y + 50 * e}px) scale(.2)`, opacity: 0 },
            ], { duration: 600 + Math.random() * 350, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = () => g.remove();
        }
    }

    // Le solde n'est pas toujours à l'écran (fenêtre ouverte, page défilée, téléphone) :
    // il vient alors en pastille, en haut, le temps du compte.
    function ouvrirPastille() {
        clearTimeout(tPastille);
        if (pastille) return pastille;
        pastille = document.createElement('div');
        pastille.className = 'qt-solde';
        pastille.innerHTML = '<b></b><img src="/smoney.webp" alt="rubis">';
        document.body.append(pastille);
        return pastille;
    }
    function ecrire(el) { const b = el && el.querySelector('b'); if (b) b.textContent = nb(vu); }

    // L'anneau qui s'ouvre sous le bouton, au moment du claquement.
    function onde(r) {
        const o = document.createElement('i');
        o.className = 'qt-onde';
        o.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
        document.body.append(o);
        o.animate([{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(1.35, 1.9)', opacity: 0 }], { duration: 340, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).onfinish = () => o.remove();
    }

    // À appeler AVANT de redessiner, tant que les boutons sont là. Rend la fonction à appeler APRÈS.
    //   prises : [{ cle, prix }] — sans prix, c'est l'objet dessiné dans la ligne qui s'envole     base : le solde d'avant
    //   cible  : () => l'élément du solde (son nombre est dans un <b>), ou null
    //   fin    : tout est arrivé
    function prendre({ racine, prises, base, cible, fin }) {
        const l = prises.map((x) => {
            const b = racine.querySelector(`button[data-cle="${x.cle}"]`), ligne = b && b.closest('[data-q]'), tx = ligne && ligne.querySelector('.tx');
            return { ...x, r: b && b.getBoundingClientRect(), bulle: !x.prix && ligne && ligne.querySelector('.bu, .qt-ob'), y: tx && tx.getBoundingClientRect().top - ligne.getBoundingClientRect().top };
        });
        const boite = racine.closest && racine.closest('.qt-bo'), haut = boite && boite.offsetHeight;
        if (calme()) { son('gain'); if (fin) fin(); return () => {}; }
        son('pop');
        if (vu === null) { vu = base; arrives = 0; }
        finir = fin;
        const visible = (el) => { const r = el && el.getBoundingClientRect(); return !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
        const viser = () => { const e = cible && cible(); return visible(e) ? e : ouvrirPastille(); };
        const e = u(), max = l.length > 3 ? 5 : 10;
        l.forEach((x, i) => setTimeout(() => {
            const r = x.r; if (!r) return;
            onde(r); etincelles(r, l.length > 3 ? 8 : 14);
        }, i * 80));
        const but = l.some((x) => x.prix) ? viser() : null;
        if (but) ecrire(but);
        l.forEach((x, i) => {
            if (x.bulle) envoler(x.bulle);
            if (!x.prix) return;
            const n = Math.max(4, Math.min(max, Math.round(x.prix / 150))), de = milieu(x.r || but.getBoundingClientRect()), t = 25 * e;
            for (let k = 0; k < n; k++) {
                enVol++;
                const g = new Image(); g.src = '/smoney.webp'; g.className = 'qt-vole';
                g.style.cssText = `width:${t}px;left:${de.x - t / 2}px;top:${de.y - t / 2}px`;
                document.body.append(g);
                const angle = -Math.PI / 2 + (k / Math.max(1, n - 1) - 0.5) * 2.7, loin = (46 + Math.random() * 38) * e;
                const ex = Math.cos(angle) * loin * 1.25, ey = Math.sin(angle) * loin, tour = (Math.random() - 0.5) * 90;
                const a = milieu((but.querySelector('img') || but).getBoundingClientRect());
                const arrive = () => { if (!g.isConnected) return; g.remove(); poser(viser, x.prix / n); };
                const an = g.animate([
                    { transform: 'scale(.2)', opacity: 0, easing: 'cubic-bezier(.1,.8,.3,1)' },
                    { transform: `translate(${ex}px,${ey}px) rotate(${tour}deg) scale(1.15)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.6,0,.85,.5)' },
                    { transform: `translate(${a.x - de.x}px,${a.y - de.y}px) scale(.7)`, opacity: 1 },
                ], { duration: 640, delay: i * 80 + k * 38, fill: 'both' });
                an.onfinish = arrive; an.oncancel = arrive;
            }
        });
        if (!enVol) { vu = null; son('gain'); if (fin) fin(); }
        return () => {
            l.forEach((x, i) => reveler(racine, x, i * 80));
            // Des boutons s'en vont : la fenêtre se resserre une fois les rubis partis, pas d'un coup.
            const h = boite ? boite.offsetHeight : 0;
            if (h && h !== haut) boite.animate([{ height: haut + 'px' }, { height: h + 'px' }], { duration: 260, delay: 480 + l.length * 80, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'backwards' });
        };
    }

    function poser(viser, part) {
        const el = viser();
        enVol--; vu += part; ecrire(el);
        son('piece', arrives++);
        const dernier = !enVol;
        el.animate([{ scale: 1 }, { scale: dernier ? 1.2 : 1.09 }, { scale: 1 }], { duration: dernier ? 380 : 130, easing: 'ease-out' });
        if (!dernier) return;
        son('gain');
        el.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], 480);
        vu = null;
        if (pastille) { const p = pastille; tPastille = setTimeout(() => { pastille = null; p.classList.add('sort'); setTimeout(() => p.remove(), 220); }, 900); }
        if (finir) finir();
    }

    // La ligne redessinée : la coche claque, le nom glisse à sa place, un reflet d'or passe.
    function reveler(racine, x, delay) {
        const l = racine.querySelector(`[data-q="${x.cle}"]`); if (!l) return;
        const tx = l.querySelector('.tx'), rond = l.querySelector('.qt-fc'), c = rond || l.querySelector('.nu svg');
        const or = rond ? { background: '#ffc94a' } : { stroke: '#ffc94a' };
        if (c) c.animate([{ scale: 0, ...or }, { scale: 1.35, ...or, offset: 0.45 }, { scale: 1 }], { duration: 420, delay, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
        if (tx) {
            const d = x.y ? x.y - tx.getBoundingClientRect().top + l.getBoundingClientRect().top : 0;
            tx.animate([{ transform: `translateY(${d}px)`, color: '#ffc94a' }, { transform: 'none', color: '#ffc94a', offset: 0.5 }, { transform: 'none' }], { duration: 520, delay, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
        }
    }

    // Une bulle, un bateau gagné : il monte de sa pilule, reste un instant, puis s'efface.
    // ⚠️ Toujours à SA taille (Adem : le grossissement était bizarre). La copie quitte sa ligne, donc
    // les règles qui la mesuraient : sa taille et son remplissage se recopient.
    function envoler(b) {
        const r = b.getBoundingClientRect(), s = getComputedStyle(b), c = b.cloneNode(true), y = -15 * u();
        c.style.cssText = `position:fixed;z-index:992;margin:0;pointer-events:none;left:${r.left}px;top:${r.top}px;font-size:${s.fontSize};padding:${s.padding};${b.tagName === 'IMG' ? `width:${r.width}px;height:${r.height}px` : ''}`;
        document.body.append(c);
        c.animate([
            { transform: 'none', easing: 'cubic-bezier(.2,.8,.3,1)' },
            { transform: `translateY(${y}px)`, opacity: 1, offset: 0.38 },
            { transform: `translateY(${y}px)`, opacity: 1, offset: 0.78, easing: 'ease-in' },
            { transform: `translateY(${y * 1.6}px)`, opacity: 0 },
        ], { duration: 1000, fill: 'both' }).onfinish = () => c.remove();
    }

    // Le nombre à afficher pendant qu'il monte ; sinon celui qu'on donne.
    return { prendre, etincelles, nombre: (n) => (vu === null ? n : vu), enCours: () => enVol > 0 };
})();
