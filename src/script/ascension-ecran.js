// ══════════════════════════════════════════════════════════════════
// 🗼 L'ÉCRAN DE LA MONTÉE — refonte d'Ascension (9 déc. 2026)
// ══════════════════════════════════════════════════════════════════
// Porté du banc /prototypes/ascension-refonte, variantes retenues
// seulement : tour « Jauge », passage « Montée », Frise « Tas ».
// Style dans src/style/home-ascension-ecran.css, tout sous `.ae` (l'écran)
// et `.ae-calques` (les effets plein écran, posés sur <body>).
//
// ⚠️ CE N'EST PAS DU VUE, ET C'EST VOULU — même montage que le quiz
// (quiz-ecran.js). Vue pose un <div class="ae" id="ae"> vide et ne touche
// jamais à ses enfants ; ce module le remplit en chaînes et en classes,
// exactement comme le banc. Les effets (le vol des cartes, les fils de la
// Liaison, les visages qui glissent sur la tour) sont des manipulations du
// DOM image par image : les réécrire en gabarit aurait été réécrire le banc.
//
// LE CONTRAT :
//   AscEcran.maj(etat, el, rappels)   à chaque changement d'état (watcher Vue)
//   AscEcran.arreter()                partie finie ou quittée
// `etat` = { cle, etage, total, data, finA, duree, grimpeurs, reprise, fini }
// `rappels` = { envoyer(evt, payload), ecouter(evt, fn) }
//
// ⚠️ LE SERVEUR EST AUTORITAIRE. Au banc, tout se corrigeait sur place avec
// des données collées en bas de page ; ici le client ne connaît JAMAIS la
// bonne réponse. Chaque geste part au serveur, et c'est sa réponse qui
// tamponne, secoue ou retourne. Seule exception, la mise en scène : les
// cartes posées, les fils tirés, le compte à rebours de l'Œil.
//
// ⚠️ LES ÉCOUTEURS SOCKET NE S'ENREGISTRENT QU'UNE FOIS pour toute la vie
// de la page (`brancherEcoutes`) : un `socket.on` par étage les empilerait,
// et chaque réponse serait traitée autant de fois qu'on a monté d'étages.
// Ils routent vers l'épreuve COURANTE (`L.ep.on[evt]`), qui change.
// ══════════════════════════════════════════════════════════════════
const AscEcran = (() => {
    const CLE_THEME = 'sm-asc-theme';
    const TELEPHONE = '(max-width: 760px)';
    const EVENEMENTS = [
        'ascension-answer-result',
        'ascension-guess-result', 'ascension-guess-joker',
        'ascension-oeil-result', 'ascension-target-result', 'ascension-intruder-result',
        'ascension-order-result', 'ascension-frise-result', 'ascension-scramble-result',
        'ascension-lien-result', 'ascension-jaquette-result',
        'ascension-paire-face', 'ascension-paire-result',
    ];
    // Recopié de LIAISON_CONSIGNE (server-ascension.js), accents rendus
    const CONSIGNE_LIAISON = {
        char_anime: 'Relie chaque personnage à sa série',
        couples: 'Relie chaque personnage à celui qu’il aime',
        techniques: 'Relie chaque personnage à sa technique',
        weapons: 'Relie chaque personnage à son arme',
        rivals: 'Relie chaque personnage à son rival',
        same_voice: 'Relie les personnages qui partagent une voix',
        anime_studio: 'Relie chaque série à son studio',
        anime_year: 'Relie chaque série à son année de diffusion',
        anime_author: 'Relie chaque série à son auteur',
    };
    // Le mot du tampon posé à gauche du panneau : la consigne a quitté l'en-tête
    const TAMPON_LIAISON = {
        char_anime: 'Séries', couples: 'Couples', techniques: 'Techniques', weapons: 'Armes',
        rivals: 'Rivaux', same_voice: 'Même voix', anime_studio: 'Studios', anime_year: 'Années', anime_author: 'Auteurs',
    };
    const AMPOULE = '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2v.5h5V16c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/><path class="ray" d="M12 0v1M3.5 3.5l.8.8M20.5 3.5l-.8.8M1 11h1M22 11h1"/></svg>';
    const SOLEIL = '<svg class="soleil" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
    const LUNE = '<svg class="lune" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';

    // ── L'état du module : ce qui sert à animer, rien de ce qui décide ──
    let racine = null, calques = null, E = null, R = null, ecoutes = false;
    let theme = lireTheme();
    const L = {
        ep: null,            // l'épreuve montée : { on: {evt: fn}, touche, redim, nettoyer }
        cleMontee: null,     // la clé de l'étage dont la carte est à l'écran
        minuteurs: [],
        raf: 0,
        termine: false,      // l'étage est franchi (plus aucun geste)
        bloque: 0,           // pénalité serveur : rien ne part avant cette échéance
        passage: false,      // sceau + Montée en cours : la carte suivante attend
        attenteSuivant: false, // l'étage est franchi, le suivant n'est pas encore arrivé
        tourGelee: false,    // la tour ne bouge qu'à 980 ms du passage, comme au banc
        sigTour: '', sigGrimpeurs: '',
        sommet: false,
    };

    function lireTheme() {
        try { return localStorage.getItem(CLE_THEME) === 'nuit' ? 'nuit' : 'papier'; } catch (e) { return 'papier'; }
    }

    // ── Petits outils ──
    const $ = (s, r = racine) => (r ? r.querySelector(s) : null);
    const $$ = (s, r = racine) => (r ? [...r.querySelectorAll(s)] : []);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // Une adresse d'image dans un `url('…')` en ligne : rien qui ferme la chaîne
    const u = (s) => String(s || '').replace(/["'()\\\s<>]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
    const tel = () => typeof matchMedia === 'function' && matchMedia(TELEPHONE).matches;
    function plus(fn, ms) { const t = setTimeout(fn, ms); L.minuteurs.push(t); return t; }
    const envoyer = (evt, payload) => { if (R && R.envoyer) R.envoyer(evt, payload); };
    // Rien ne part pendant une pénalité, ni une fois l'étage franchi
    const libre = () => !L.termine && !L.passage && Date.now() >= L.bloque;
    // Un envoi qui DOIT partir (les cinq cartes posées) attend la fin de la
    // pénalité : le serveur l'ignorerait en silence, et l'écran resterait figé.
    function envoyerQuandLibre(evt, payload) {
        const reste = L.bloque - Date.now();
        if (reste > 0) plus(() => { if (!L.termine) envoyer(evt, payload); }, reste + 40);
        else envoyer(evt, payload);
    }
    // ⚠️ UN ENVOI SANS RÉPONSE NE DOIT PAS FIGER L'ÉPREUVE. Le serveur ignore en
    // silence un clic tombé pendant sa pénalité ; or les deux horloges ne
    // s'accordent qu'à la latence près, et un clic juste à la fin de la pénalité
    // vue d'ici pouvait encore tomber dedans là-bas. L'épreuve restait « en
    // attente » d'une réponse qui ne viendrait jamais : plus rien ne se cliquait
    // (vu à l'Œil, au troisième ou quatrième essai raté). Passé 1,5 s, on relâche.
    let envois = 0;
    function sansReponse(relacher) { const t = ++envois; plus(() => { if (envois === t) relacher(); }, 1500); }
    const rejouerClasse = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

    // ══════════════════════════════════════════════════════════════
    // LES SONS — synthétisés, dans LE contexte de son.js : un seul
    // AudioContext pour le site, un seul interrupteur de sourdine.
    // Mêmes timbres qu'au banc.
    // ══════════════════════════════════════════════════════════════
    const Sfx = (() => {
        let bruitBuf = null;
        const pret = () => {
            if (typeof Son === 'undefined' || !Son.estActif()) return null;
            const c = Son.contexte();
            if (!c) { Son.ouvrirContexte(); return null; }
            if (c.state === 'suspended') c.resume();
            return c.state === 'running' ? c : null;
        };
        const env = (g, t, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); };
        const ton = (f, f2, type, d, v, retard = 0) => {
            const c = pret(); if (!c) return;
            const t = c.currentTime + retard, o = c.createOscillator(), g = c.createGain();
            o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
            env(g, t, d, v); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05);
        };
        const bruit = (d, v, type, f, f2, q = 1, retard = 0) => {
            const c = pret(); if (!c) return;
            const t = c.currentTime + retard;
            if (!bruitBuf || bruitBuf.sampleRate !== c.sampleRate) { bruitBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = bruitBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
            const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
            s.buffer = bruitBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
            env(g, t, d, v); s.connect(b).connect(g).connect(c.destination); s.start(t); s.stop(t + d + .05);
        };
        return {
            tape() { ton(1500, 800, 'triangle', .05, .16); bruit(.03, .12, 'highpass', 3500); },
            bon() { ton(150, 55, 'sine', .16, .55); bruit(.07, .25, 'bandpass', 3000, 900, 1.5); ton(988, 0, 'triangle', .16, .2, .02); ton(1480, 0, 'triangle', .3, .16, .08); },
            faux() { ton(200, 85, 'square', .2, .08); ton(150, 70, 'sawtooth', .22, .06, .02); bruit(.14, .25, 'lowpass', 900, 150); },
            vol() { bruit(.2, .25, 'bandpass', 450, 3200, 1.4); },
            lien() { ton(420, 1600, 'sine', .08, .2); ton(150, 60, 'sine', .1, .3, .06); bruit(.05, .12, 'highpass', 4500, 0, 1, .06); },
            retourne() { bruit(.11, .16, 'bandpass', 2200, 700, 1.3); },
            lettre() { ton(760, 0, 'sine', .05, .3); bruit(.025, .18, 'bandpass', 2400, 0, 3); },
            tic(fort) { ton(fort ? 2000 : 1500, 0, 'square', .035, .05); },
            franchi() { ton(95, 38, 'sine', .55, .9); bruit(.4, .55, 'lowpass', 1800, 110); ton(230, 115, 'triangle', .3, .22); bruit(.08, .3, 'highpass', 2500); },
            joker() { [1047, 1319, 1568, 2093].forEach((f, i) => ton(f, 0, 'sine', .3, .14, i * .05)); bruit(.4, .12, 'highpass', 6000, 0, 1, .05); },
            // Temps écoulé : deux notes qui descendent et un coup sourd, plus court et
            // plus terne que le franchissement — on monte quand même, sans gloire.
            ecoule() { ton(660, 0, 'triangle', .16, .13); ton(440, 0, 'triangle', .3, .13, .14); ton(120, 60, 'sine', .4, .35, .14); bruit(.18, .18, 'lowpass', 900, 200, 1, .14); },
            monte() { [523, 659, 784, 1047, 1319].forEach((f, i) => ton(f, 0, 'triangle', .24, .15, i * .065)); bruit(.7, .18, 'bandpass', 250, 5000, 1.3); ton(2093, 0, 'sine', .6, .06, .33); },
        };
    })();

    // ══════════════════════════════════════════════════════════════
    // L'IMPACT — ce qui se passe sous le doigt. Tout est posé dans le
    // calque de <body> en position fixe : les cartes ont des overflow et
    // des transform qui couperaient les éclats.
    // ══════════════════════════════════════════════════════════════
    function centre(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }
    function calque(cls, css) {
        if (!calques) return null;
        const d = document.createElement('div'); d.className = 'fx ' + cls; d.style.cssText = css; calques.appendChild(d); return d;
    }
    function jouerPuisRetirer(d, images, opts) { if (!d) return; d.animate(images, { fill: 'forwards', ...opts }).onfinish = () => d.remove(); }
    function onde(x, y, taille, c, retard = 0) {
        const d = calque('fx-anneau', `left:${x}px;top:${y}px;width:${taille}px;height:${taille}px;--c:${c};opacity:0`);
        jouerPuisRetirer(d, [{ scale: .3, opacity: 1, borderWidth: '9px' }, { scale: 1.7, opacity: 0, borderWidth: '1px' }], { duration: 520, delay: retard, easing: 'cubic-bezier(.1,.7,.3,1)' });
    }
    function gerbe(x, y, n, couleurs, [d0, d1]) {
        for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2 + Math.random() * .5, dist = d0 + Math.random() * (d1 - d0), rot = ang * 180 / Math.PI + 90;
            const d = calque('fx-eclat', `left:${x}px;top:${y}px;--c:${couleurs[i % couleurs.length]};rotate:${rot}deg`);
            jouerPuisRetirer(d, [{ transform: 'translate(0,0) scale(1.2)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px) scale(.3)`, opacity: 0, rotate: (rot + (Math.random() * 160 - 80)) + 'deg' }],
                { duration: 480 + Math.random() * 220, easing: 'cubic-bezier(.1,.8,.3,1)' });
        }
    }
    function impact(el, ok) {
        if (!el || !el.isConnected) return;
        const [x, y, r] = centre(el), c = ok ? 'var(--bon)' : 'var(--accent)';
        el.animate(ok ? [{ scale: 1 }, { scale: 1.14, offset: .3 }, { scale: .95, offset: .65 }, { scale: 1 }] : [{ scale: 1 }, { scale: .9, offset: .25 }, { scale: 1 }],
            { duration: ok ? 420 : 280, easing: 'ease-out' });
        const fl = calque('fx-flash', `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--c:${ok ? '#fff' : 'var(--accent)'}`);
        jouerPuisRetirer(fl, [{ opacity: ok ? .9 : .55 }, { opacity: 0 }], { duration: ok ? 320 : 380, easing: 'ease-out' });
        if (ok) {
            Sfx.bon();
            onde(x, y, Math.max(r.width, r.height) * .9, c);
            gerbe(x, y, 12, ['var(--bon)', 'var(--or)', 'var(--encre)'], [r.width * .55, r.width * 1.05]);
            // Les lignes de vitesse : huit traits qui partent du bord de la carte
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + .2, R0 = Math.max(r.width, r.height) * .5;
                const d = calque('fx-trait', `left:${x + Math.cos(a) * R0}px;top:${y + Math.sin(a) * R0}px;width:34px;--c:var(--or);rotate:${a}rad`);
                jouerPuisRetirer(d, [{ transform: 'translateX(0) scaleX(.2)', opacity: 1 }, { transform: 'translateX(40px) scaleX(1)', opacity: 1, offset: .4 }, { transform: 'translateX(70px) scaleX(0)', opacity: 0 }], { duration: 380, easing: 'ease-out' });
            }
        } else {
            const d = calque('fx-croix', `left:${x}px;top:${y}px`); if (d) d.textContent = '✕';
            jouerPuisRetirer(d, [{ scale: 2, opacity: 0, rotate: '-20deg' }, { scale: 1, opacity: 1, rotate: '0deg', offset: .3 }, { scale: 1, opacity: 1, offset: .7 }, { scale: .8, opacity: 0 }], { duration: 520, easing: 'ease-out' });
        }
    }

    // ── Le vol : une carte file de là où elle était jusqu'à sa nouvelle place ──
    // `de` est mesuré AVANT de redessiner ; l'élément est la carte déjà à sa place.
    function voler(el, de) {
        if (!el || !de) return;
        Sfx.vol();
        const a = el.getBoundingClientRect();
        const cx = a.left + a.width / 2, cy = a.top + a.height / 2;
        const dx = de.left + de.width / 2 - cx, dy = de.top + de.height / 2 - cy, sc = de.width / a.width || 1;
        const pente = dx > 0 ? 7 : -7;
        el.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${sc})`, zIndex: 30 },
            { transform: `translate(${dx * .1}px, ${dy * .1}px) scale(1.09) rotate(${pente}deg)`, zIndex: 30, offset: .6 },
            { transform: 'translate(0, 0) scale(.97) rotate(0deg)', zIndex: 30, offset: .82 },
            { transform: 'none', zIndex: 30 },
        ], { duration: 440, easing: 'cubic-bezier(.45,0,.2,1)' });
        const Lg = Math.hypot(dx, dy); if (Lg < 40 || !calques) return;
        const t = document.createElement('div'); t.className = 'trainee';
        t.style.cssText = `left:${cx + dx}px;top:${cy + dy - 5}px;width:${Lg}px;transform:rotate(${Math.atan2(-dy, -dx)}rad)`;
        calques.appendChild(t);
        t.animate([
            { clipPath: 'inset(0 100% 0 0)', opacity: 1 },
            { clipPath: 'inset(0 0 0 0)', opacity: 1, offset: .55 },
            { clipPath: 'inset(0 0 0 100%)', opacity: 0 },
        ], { duration: 480, easing: 'cubic-bezier(.3,0,.2,1)' }).onfinish = () => t.remove();
    }

    // ── Une erreur : le son, la secousse, le « +1 s » — et le blocage serveur ──
    // Le serveur ne retire PAS de temps : il ferme l'étage une seconde (trois à
    // l'Œil). L'écran ignore tout geste jusqu'à cette échéance.
    function rate(bloqueJusqua) {
        Sfx.faux();
        rejouerClasse($('.carte'), 'secoue');
        const ms = bloqueJusqua ? bloqueJusqua - Date.now() : 0;
        if (ms > 0) L.bloque = bloqueJusqua + 200;   // la marge de l'horloge, voir sansReponse
        const p = $('.penal');
        if (p) { p.textContent = '+' + Math.max(1, Math.round(ms / 1000)) + ' s'; rejouerClasse(p, 'go'); }
    }

    // ══════════════════════════════════════════════════════════════
    // LA SQUELETTE DE L'ÉCRAN, et le calque frère sur <body>
    // ══════════════════════════════════════════════════════════════
    function construire() {
        racine.innerHTML = `<div class="scene">
            <div class="plateau">
                <div class="filigrane"></div>
                <div class="entete">
                    <div class="etage"><span class="k">階</span><b class="num">1</b><small class="sur">/ 15</small></div>
                    <div class="titre"><div class="nom"></div><div class="consigne"></div></div>
                    <div class="etat"><span class="penal">+1 s</span></div>
                </div>
                <div class="zone"></div>
            </div>
            <div class="cote">
                <button class="theme" type="button" title="Thème clair / sombre">${SOLEIL}${LUNE}</button>
                <div class="tour"></div>
            </div>
        </div>`;
        $('.theme').onclick = () => {
            theme = theme === 'nuit' ? 'papier' : 'nuit';
            try { localStorage.setItem(CLE_THEME, theme); } catch (e) { /* navigation privée */ }
            // ⚠️ Transitions coupées le temps d'une image, puis un repeint forcé
            // (l'opacité fait recomposer le calque entier) : sans ça, une partie
            // de l'écran restait dans l'ancien thème — le fond et la tour clairs
            // sous un plateau de nuit.
            const el = racine;
            el.classList.add('bascule'); appliquerTheme(); Sfx.tape();
            void el.offsetWidth; el.style.opacity = '.999';
            requestAnimationFrame(() => requestAnimationFrame(() => {
                el.classList.remove('bascule'); el.style.opacity = ''; placerGrimpeurs();
            }));
        };
        L.sigTour = ''; L.sigGrimpeurs = '';
        // Sur téléphone, le clavier virtuel ne doit pas cacher le champ
        racine.addEventListener('focusin', auFocus);
        addEventListener('resize', auRedim);
        document.addEventListener('keydown', auClavier);
        if (!L.raf) L.raf = requestAnimationFrame(boucleMeche);
    }
    function auFocus(e) {
        if (!tel() || !e.target || e.target.tagName !== 'INPUT') return;
        setTimeout(() => { if (e.target.isConnected) e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
    }
    function auRedim() { placerGrimpeurs(); if (L.ep && L.ep.redim) L.ep.redim(); }
    function auClavier(e) { if (L.ep && L.ep.touche) L.ep.touche(e); }
    function assurerCalques() {
        if (calques && calques.isConnected) return;
        calques = document.createElement('div');
        document.body.appendChild(calques);
        appliquerTheme();
    }
    function appliquerTheme() {
        if (racine) { racine.classList.remove('papier', 'nuit'); racine.classList.add('ae', theme); }
        if (calques) calques.className = 'ae-calques ' + theme;
    }

    // ── Les écouteurs socket : UNE fois pour toute la vie de la page ──
    function brancherEcoutes() {
        if (ecoutes || !R || !R.ecouter) return;
        ecoutes = true;
        EVENEMENTS.forEach((evt) => R.ecouter(evt, (p) => {
            if (!racine) return;
            if (evt === 'ascension-answer-result') { if (p && p.correct) reussir(); return; }
            if (L.ep && L.ep.on && L.ep.on[evt]) L.ep.on[evt](p || {});
        }));
    }

    // ── La mèche de l'étage : une boucle tant que l'écran est monté ──
    function boucleMeche() {
        L.raf = 0;
        if (!racine) return;
        const m = $('.meche');
        if (m && E && E.duree && !L.termine) {
            const reste = Math.max(0, Math.min(1, (E.finA - Date.now()) / (E.duree * 1000)));
            m.style.setProperty('--m', reste); m.classList.toggle('tard', reste < .25);
        }
        L.raf = requestAnimationFrame(boucleMeche);
    }

    // ══════════════════════════════════════════════════════════════
    // LA TOUR — la jauge, et les visages groupés par étage
    // ══════════════════════════════════════════════════════════════
    function majTour(saut) {
        if (!E || L.tourGelee) return;
        const total = Math.max(1, E.total | 0);
        const sig = total + ':' + Math.min(E.etage, total);
        const sigG = JSON.stringify((E.grimpeurs || []).map((g) => [g.id, g.etage, !!g.moi, g.avatar]));
        if (saut || sig !== L.sigTour) dessinerTour(saut);
        else if (sigG !== L.sigGrimpeurs) grouper(releverVisages());
        L.sigTour = sig; L.sigGrimpeurs = sigG;
    }
    function dessinerTour(saut) {
        const t = $('.tour'); if (!t || !E) return;
        const avant = releverVisages(), total = Math.max(1, E.total | 0), ici = Math.min(E.etage, total - 1), fini = E.etage >= total;
        t.className = 'tour t-jauge';
        t.innerHTML = Array.from({ length: total }, (_, i) => `<div class="niv ${i < ici || (fini && i === ici) ? 'fait' : ''} ${i === ici ? 'ici' : ''} ${i === total - 1 ? 'sommet' : ''} ${saut && i === ici ? 'atteint' : ''}"><span>${i + 1}</span><i></i></div>`).join('')
            + '<div class="remplissage"></div>';
        grouper(avant);
    }
    // Où chaque visage se trouvait avant qu'on redessine : c'est ce relevé qui
    // permet de le faire GLISSER jusqu'à sa nouvelle place au lieu de le téléporter.
    function releverVisages() {
        const m = {}; $$('.tour .av[data-id]').forEach((a) => { m[a.dataset.id] = a.getBoundingClientRect(); }); return m;
    }
    // Un groupe par étage occupé. Soi d'abord ; trois visages au plus, le reste en « +x ».
    function grouper(avant) {
        const t = $('.tour'); if (!t || !E) return;
        t.querySelectorAll('.groupe').forEach((g) => g.remove());
        const total = Math.max(1, E.total | 0), parNiv = {};
        (E.grimpeurs || []).forEach((g) => { const n = Math.max(0, Math.min(total - 1, g.etage | 0)); (parNiv[n] = parNiv[n] || []).push(g); });
        Object.entries(parNiv).forEach(([n, gs]) => {
            gs.sort((a, b) => (b.moi ? 1 : 0) - (a.moi ? 1 : 0));
            const vus = gs.slice(0, 3), reste = gs.length - vus.length;
            const g = document.createElement('div');
            g.className = 'groupe'; g.dataset.n = n;
            g.innerHTML = vus.map((v) => `<div class="av ${v.moi ? 'moi' : ''}" data-id="${esc(v.id)}" style="background-image:url('${u(v.avatar)}')"></div>`).join('') + (reste > 0 ? `<span class="plus">+${reste}</span>` : '');
            t.appendChild(g);
        });
        placerGrimpeurs();
        // La montée : chaque visage part de là où il était et glisse jusqu'à son
        // nouvel étage, avec un léger grossissement à mi-course.
        t.querySelectorAll('.av[data-id]').forEach((a) => {
            const de = avant && avant[a.dataset.id], la = a.getBoundingClientRect();
            if (!de) { a.animate([{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' }); return; }
            const dx = de.left - la.left, dy = de.top - la.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            const moi = a.classList.contains('moi');
            a.animate([
                { transform: `translate(${dx}px, ${dy}px) scale(1)`, zIndex: 9 },
                { transform: `translate(${dx * .45}px, ${dy * .45}px) scale(${moi ? 1.3 : 1.15})`, zIndex: 9, offset: .45 },
                { transform: 'translate(0, 0) scale(1)', zIndex: 9 },
            ], { duration: moi ? 900 : 750, easing: 'cubic-bezier(.45,.05,.25,1)' });
            if (moi) setTimeout(() => { if (a.isConnected) a.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); }, 900);
        });
    }
    // Le bureau pose les groupes en hauteur (la tour est debout) ; le téléphone
    // en largeur (la jauge est couchée sous l'en-tête).
    function placerGrimpeurs() {
        const t = $('.tour'); if (!t || !E) return;
        const niv = [...t.querySelectorAll('.niv')]; if (!niv.length) return;
        const rt = t.getBoundingClientRect(), couche = tel();
        const ici = Math.min(E.etage, niv.length - 1), plein = E.etage >= niv.length;
        const rempl = t.querySelector('.remplissage');
        if (couche) {
            const x = (n) => { const r = niv[n].getBoundingClientRect(); return (r.left - rt.left) + r.width / 2; };
            t.querySelectorAll('.groupe').forEach((g) => { g.style.left = x(+g.dataset.n) + 'px'; g.style.bottom = ''; });
            if (rempl) { rempl.style.height = ''; rempl.style.width = Math.max(0, (plein ? rt.width - 10 : x(ici)) - 10) + 'px'; }
        } else {
            const bas = (n) => { const r = niv[n].getBoundingClientRect(); return (rt.bottom - r.bottom) + r.height / 2; };
            t.querySelectorAll('.groupe').forEach((g) => { g.style.bottom = bas(+g.dataset.n) + 'px'; g.style.left = ''; });
            // La jauge se remplit jusqu'au milieu de l'étage où l'on est
            if (rempl) { rempl.style.width = ''; rempl.style.height = Math.max(0, (plein ? rt.height - 18 : bas(ici)) - 21) + 'px'; }
        }
    }

    // ══════════════════════════════════════════════════════════════
    // LE CYCLE D'UN ÉTAGE
    // ══════════════════════════════════════════════════════════════
    function viderMinuteurs() { L.minuteurs.forEach(clearTimeout); L.minuteurs = []; }
    function nettoyerEpreuve() {
        viderMinuteurs();
        if (L.ep && L.ep.nettoyer) { try { L.ep.nettoyer(); } catch (e) { /* rien à défaire */ } }
        L.ep = null;
    }
    function entete(k, nom, consigne, num) {
        const n = $('.num'); if (n) { n.textContent = num; n.classList.remove('pop'); }
        const s = $('.sur'); if (s) s.textContent = '/ ' + Math.max(1, E.total | 0);
        const f = $('.filigrane'); if (f) f.textContent = k;
        const t = $('.nom'); if (t) { t.innerHTML = `<i>${k}</i>${esc(nom)}`; rejouerClasse(t, 'entre'); }
        const c = $('.consigne'); if (c) c.textContent = consigne || '';
    }
    function monter() {
        nettoyerEpreuve();
        L.termine = false; L.passage = false; L.attenteSuivant = false; L.tourGelee = false; L.sommet = false;
        L.cleMontee = E.cle; L.etageMonte = E.etage | 0;
        L.bloque = (E.reprise && E.reprise.bloqueJusqua > Date.now()) ? E.reprise.bloqueJusqua : 0;
        majTour(false);
        if (E.fini) return montrerSommet();
        const d = E.data || {}, def = EPREUVES[d.type] || EPREUVES.inconnu;
        const total = Math.max(1, E.total | 0);
        entete(def.k, def.nom(d), def.consigne(d), Math.min(E.etage + 1, total));
        const zone = $('.zone'); if (!zone) return;
        zone.innerHTML = '<div class="carte entre"><div class="meche"><i></i></div><div class="corps"></div></div>';
        try { L.ep = def.jouer($('.corps', zone), d, E.reprise || null) || {}; }
        catch (e) { console.error('🗼 écran : épreuve', d.type, e); L.ep = {}; $('.corps', zone).innerHTML = indispo(); }
    }
    function montrerSommet() {
        nettoyerEpreuve();
        L.sommet = true; L.termine = true; L.cleMontee = E.cle;
        const total = Math.max(1, E.total | 0);
        entete('頂', 'Sommet', '', total);
        const zone = $('.zone'); if (!zone) return;
        zone.innerHTML = '<div class="carte entre"><div class="corps"><div class="attente"><span class="k">頂</span><b>Sommet atteint</b><small>On attend les autres grimpeurs</small></div></div></div>';
    }
    // L'étage a changé sans réussite (minuteur expiré) : le MÊME passage que
    // reussir() — sceau, Montée, tour qui monte — mais un autre tampon, 時間切れ
    // à l'encre et carré, et un son à lui. Il n'y avait d'abord qu'une carte qui
    // partait en rouge, sans un bruit : on ne comprenait pas qu'on était monté.
    // ⚠️ Ici le serveur a DÉJÀ envoyé l'étage suivant : E.etage est le nouveau,
    // d'où L.etageMonte, retenu au montage, pour l'étage qu'on quitte.
    function changerSansReussite() {
        const c = $('.carte');
        nettoyerEpreuve();
        L.passage = true; L.termine = true;
        if (!c) { L.passage = false; if (E) (E.fini ? montrerSommet() : monter()); return; }
        L.tourGelee = true;
        c.classList.remove('entre', 'secoue');
        const depart = L.etageMonte | 0, total = Math.max(1, E.total | 0), suivant = depart + 1;
        Sfx.ecoule();
        c.insertAdjacentHTML('beforeend', '<div class="franchi ecoule">時間切れ<small>Temps écoulé</small></div>');
        plus(() => {
            const sec = tel() ? $('.zone') : $('.plateau');
            if (sec) sec.animate([{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 320 });
        }, 160);
        // ⚠️ La carte part AVANT le compteur : partis ensemble, le plateau de
        // l'étage d'avant restait lisible derrière la Montée.
        plus(() => { c.classList.remove('secoue', 'entre', 'manque'); c.classList.add('sort'); }, 470);
        plus(() => { Sfx.monte(); passer(suivant >= total ? '頂' : suivant + 1, depart + 1); }, 650);
        plus(() => {
            const n = $('.num'); if (n) { n.textContent = Math.min(suivant + 1, total); rejouerClasse(n, 'pop'); }
            L.tourGelee = false; majTour(true);
        }, 980);
        plus(() => { L.passage = false; if (E) (E.fini ? montrerSommet() : monter()); }, 1630);
    }
    // Étage franchi, en trois temps :
    // 1. le sceau 突破 s'abat — la scène encaisse, une onde, une gerbe d'éclats ;
    // 2. le compteur d'ascenseur « Montée » passe avec le numéro de l'étage suivant ;
    // 3. dessous, la carte part, la tour monte, la suivante entre quand il s'en va.
    // C'est le SERVEUR qui dit quand c'est fini (ascension-answer-result) ; il
    // envoie l'étage suivant ~1,6 s plus tard, le passage dure 1,63 s.
    function reussir() {
        if (L.termine || L.passage || !E) return;
        const c = $('.carte'); if (!c) return;
        L.termine = true; L.passage = true; L.tourGelee = true; L.attenteSuivant = true;
        const [x, y] = centre(c), depart = E.etage, total = Math.max(1, E.total | 0), suivant = depart + 1;
        Sfx.franchi();
        c.insertAdjacentHTML('beforeend', '<div class="franchi">突破<small>Étage ' + (depart + 1) + '</small></div>');
        plus(() => {
            const sec = tel() ? $('.zone') : $('.plateau');
            if (sec) sec.animate([{ translate: '0 0' }, { translate: '0 12px' }, { translate: '0 -7px' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 400 });
            onde(x, y, 300, 'var(--accent)'); onde(x, y, 200, 'var(--or)', 110);
            gerbe(x, y, 26, ['var(--or)', 'var(--accent)', 'var(--encre)'], [180, 420]);
        }, 160);
        // ⚠️ La carte part AVANT le compteur : partis ensemble, le plateau de
        // l'étage d'avant restait lisible derrière la Montée.
        plus(() => { c.classList.remove('secoue', 'entre', 'manque'); c.classList.add('sort'); }, 470);
        plus(() => { Sfx.monte(); passer(suivant >= total ? '頂' : suivant + 1, depart + 1); }, 650);
        plus(() => {
            const n = $('.num'); if (n) { n.textContent = Math.min(suivant + 1, total); rejouerClasse(n, 'pop'); }
            L.tourGelee = false; majTour(true);
        }, 980);
        plus(() => {
            L.passage = false;
            if (!E) return;
            if (E.cle !== L.cleMontee) monter();
            else if (E.fini) montrerSommet();
            // sinon : l'étage suivant n'est pas encore arrivé, maj() le montera
        }, 1630);
    }
    // 昇 MONTÉE — un compteur d'ascenseur : l'étage d'avant file vers le bas, le
    // suivant tombe d'en haut et se cale ; derrière, des lignes de vitesse.
    function passer(n, avant) {
        if (!calques) return;
        const p = document.createElement('div');
        p.className = 'passage p-montee';
        p.innerHTML = `<div class="lignes"></div><div class="compteur"><i class="fl h">▲</i><div class="rouleau">${[n, avant].map((k) => `<div class="ligne-n"><span class="k">階</span><b class="${typeof k === 'string' ? 'kanji' : ''}">${k}</b></div>`).join('')}</div><i class="fl b">▲</i></div>`;
        calques.appendChild(p); setTimeout(() => p.remove(), 1100);
    }

    // ══════════════════════════════════════════════════════════════
    // LES ÉPREUVES — chacune dessine sa carte et rend { on, touche, redim, nettoyer }
    // ══════════════════════════════════════════════════════════════
    const indispo = () => '<div class="indispo"><b>Épreuve indisponible</b><small>Le minuteur fera monter à l’étage suivant</small></div>';
    const EPREUVES = {
        guess: { k: '名', nom: () => 'Devine le perso', consigne: (d) => `Écris le nom des ${nombre(d.totalToGuess || (d.characters || []).length)} personnages`, jouer: jouerDevine },
        oeil: { k: '眼', nom: () => 'L’Œil', consigne: (d) => `Mémorise les ${nombre((d.characters || []).length)} visages, puis retrouve-les`, jouer: jouerOeil },
        target: { k: '的', nom: () => 'Cible', consigne: () => '', jouer: jouerCible },
        intruder: { k: '探', nom: (d) => d.variant === 'not_in' ? 'Les intrus' : 'Recherche', consigne: () => '', jouer: jouerRecherche },
        order: { k: '順', nom: () => 'Ordre', consigne: (d) => d.subtype === 'arcs' ? 'Range les arcs dans l’ordre chronologique' : 'Range les openings du premier au dernier', jouer: jouerOrdre },
        frise: { k: '暦', nom: () => 'Frise', consigne: () => '', jouer: jouerFrise },
        scramble: { k: '綴', nom: () => 'Anagramme', consigne: () => 'Remets les lettres dans l’ordre', jouer: jouerAnagramme },
        match: { k: '結', nom: () => 'Liaison', consigne: () => '', jouer: jouerLiaison },
        jaquette: { k: '表', nom: () => 'Jaquette', consigne: () => '', jouer: jouerJaquette },
        silhouette: { k: '影', nom: () => 'Silhouette', consigne: () => 'Qui se cache dans l’ombre ?', jouer: jouerSilhouette },
        paires: { k: '対', nom: () => 'Paires', consigne: () => 'Retrouve les deux personnages de chaque série', jouer: jouerPaires },
        inconnu: { k: '塔', nom: () => 'Étage', consigne: () => '', jouer: (el) => { el.innerHTML = indispo(); return {}; } },
    };
    const NOMBRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
    const nombre = (n) => NOMBRES[n] || String(n || '');

    // ════════════════ 名 DEVINE LE PERSO ════════════════
    // Cinq polaroïds, un champ sous chacun. Validé À LA FRAPPE : chaque saisie
    // non vide part au serveur, qui tamponne dès que le nom est juste.
    function jouerDevine(el, d, rep) {
        const chars = d.characters || [];
        let joker = !!(rep && rep.jokerUse), ampEnvoyee = false;
        // Ce qui a été envoyé, carte par carte, dans l'ordre : les réponses
        // reviennent dans le même ordre, c'est ce qui dit à quelle frappe
        // chacune répond — et donc si elle est encore d'actualité.
        const envois = chars.map(() => []);
        el.innerHTML = `<div class="dv">${chars.map((p, i) => `<form class="pol" data-i="${i}" autocomplete="off"><div class="im" style="background-image:url('${u(p.img)}')"></div><input placeholder="?" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></form>`).join('')}</div>`;
        const pols = [...el.querySelectorAll('.pol')];
        const indexDe = (id) => chars.findIndex((c) => c.id === id);
        const faits = () => pols.filter((f) => f.classList.contains('ok')).length;
        const suivant = (i) => pols.slice(i + 1).concat(pols.slice(0, i)).find((x) => !x.classList.contains('ok'));
        const poserAmpoules = () => {
            // Trois trouvés : une ampoule au-dessus de chacun des restants. Une seule servira.
            if (joker || faits() < 3 || faits() >= pols.length) return;
            pols.forEach((g, j) => {
                if (g.classList.contains('ok') || g.querySelector('.amp')) return;
                const b = document.createElement('button'); b.type = 'button'; b.className = 'amp'; b.title = 'Joker : révèle ce personnage'; b.innerHTML = AMPOULE;
                b.onclick = () => {
                    if (joker || ampEnvoyee || !libre()) return;
                    ampEnvoyee = true;
                    envoyer('ascension-guess-joker', { characterId: chars[j].id });
                };
                g.appendChild(b);
            });
        };
        const valider = (i, nom, parJoker, silencieux) => {
            const f = pols[i]; if (!f || f.classList.contains('ok')) return;
            const inp = f.querySelector('input');
            f.classList.remove('non'); f.classList.add('ok'); if (parJoker) f.classList.add('joker');
            inp.value = nom || ''; inp.disabled = true;
            const amp = f.querySelector('.amp'); if (amp) amp.remove();
            if (!silencieux) impact(f.querySelector('.im'), true);
            poserAmpoules();
            const s = suivant(i);
            // Le joker aussi rend la main au clavier : le focus file sur le perso qui reste
            if (s && !silencieux) s.querySelector('input').focus({ preventScroll: tel() });
        };
        if (rep && Array.isArray(rep.trouves)) rep.trouves.forEach((id) => { const i = indexDe(id); if (i >= 0) valider(i, (rep.noms && rep.noms[id]) || '✓', false, true); });
        poserAmpoules();
        pols.forEach((f, i) => {
            const inp = f.querySelector('input');
            inp.oninput = () => {
                if (L.termine || f.classList.contains('ok')) return;
                const v = inp.value.trim(); if (!v) return;
                envois[i].push(v);
                envoyer('ascension-check-guess', { characterId: chars[i].id, name: v, source: 'frappe' });
            };
            // Entrée : un nom faux secoue la carte ; avec une ampoule au-dessus,
            // Entrée la brûle, comme au Rush — pas besoin de lâcher le clavier.
            f.onsubmit = (e) => {
                e.preventDefault(); if (L.termine || f.classList.contains('ok')) return;
                const v = inp.value.trim();
                const amp = f.querySelector('.amp:not(.part)');
                if (!v) { if (amp) amp.click(); return; }
                envois[i].push(v);
                envoyer('ascension-check-guess', { characterId: chars[i].id, name: v, source: 'entree' });
            };
        });
        const premier = pols.find((x) => !x.classList.contains('ok'));
        if (premier) premier.querySelector('input').focus({ preventScroll: true });
        return {
            on: {
                'ascension-guess-result': (r) => {
                    const i = indexDe(r.characterId); if (i < 0) return;
                    const envoye = envois[i].shift();
                    const f = pols[i]; if (f.classList.contains('ok')) return;
                    const inp = f.querySelector('input');
                    if (r.correct) return valider(i, envoye != null ? envoye : inp.value);
                    // Un refus n'est entendu que sur Entrée, et seulement s'il porte
                    // encore sur ce qui est écrit : le champ a pu changer depuis.
                    if (r.source !== 'entree' || envoye !== inp.value.trim()) return;
                    const amp = f.querySelector('.amp:not(.part)');
                    if (amp) return amp.click();
                    rejouerClasse(f, 'non'); impact(f.querySelector('.im'), false); inp.select(); rate(0);
                },
                'ascension-guess-joker': (r) => {
                    const i = indexDe(r.characterId); if (i < 0) return;
                    joker = true; Sfx.joker();
                    el.querySelectorAll('.amp').forEach((a) => { a.classList.add('part'); setTimeout(() => a.remove(), 380); });
                    valider(i, r.name, true);
                },
            },
        };
    }

    // ════════════════ 眼 L'ŒIL ════════════════
    // Huit secondes face visible (Adem, 10 déc. 2026 — trois ne laissaient pas
    // le temps de retenir six visages), puis tout se retourne : le serveur demande
    // les six visages, un par un, dans SON ordre. Une erreur remet la série à
    // zéro et ferme l'étage trois secondes.
    const OEIL_MEMO = 8;   // secondes face visible
    function jouerOeil(el, d, rep) {
        const chars = d.characters || [], total = d.totalTargets || chars.length;
        const repris = !!(rep && typeof rep.oeil === 'number');
        let progres = repris ? rep.oeil : 0, cible = d.currentTarget || null, joue = false, attente = false, derniere = null;
        el.innerHTML = `<div class="oe ${repris ? '' : 'memo'}"><div class="rang">${chars.map((p, i) => `<div class="k ${repris ? 'dos' : ''}" data-i="${i}" style="--i:${i}"><div class="f" style="background-image:url('${u(p.img)}')"></div><div class="d"><span>眼</span><b>${i + 1}</b></div></div>`).join('')}</div>
            <div class="bas"></div></div>`;
        const bas = $('.bas', el), cartes = [...el.querySelectorAll('.k')];
        const montrer = () => {
            bas.innerHTML = (cible ? `<div class="ou change">${cible.img ? `<div class="v" style="background-image:url('${u(cible.img)}')"></div>` : ''}<div><small>Où est</small><b>${esc(cible.name)}</b></div></div>` : '')
                + `<div class="serie">${Array.from({ length: total }, (_, j) => `<i class="${j < progres ? 'ok' : ''}"></i>`).join('')}</div>`;
        };
        if (repris) { joue = true; montrer(); }
        else {
            bas.innerHTML = `<div class="compte"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="38"/></svg><b>${OEIL_MEMO}</b></div><div class="memo">記憶<small>Attention… mémorise les personnages</small></div>`;
            const cercle = $('circle', bas), chiffre = $('.compte b', bas);
            // Le cercle se vide d'un cran par seconde (239 = son périmètre)
            requestAnimationFrame(() => requestAnimationFrame(() => cercle.style.setProperty('--o', 239 / OEIL_MEMO))); Sfx.tic();
            for (let k = 1; k < OEIL_MEMO; k++) plus(() => {
                chiffre.textContent = OEIL_MEMO - k; cercle.style.setProperty('--o', 239 * (k + 1) / OEIL_MEMO); Sfx.tic(k === OEIL_MEMO - 1);
            }, k * 1000);
            plus(() => {
                $('.oe', el).classList.remove('memo');   // le battement s'arrête avant le retournement
                cartes.forEach((c, i) => plus(() => { c.classList.add('dos'); Sfx.retourne(); }, i * 70));
                plus(() => { joue = true; montrer(); }, cartes.length * 70 + 400);
            }, OEIL_MEMO * 1000);
        }
        $('.rang', el).onclick = (e) => {
            const c = e.target.closest('.k'); if (!c || !joue || attente || !libre() || !c.classList.contains('dos')) return;
            attente = true; derniere = c; sansReponse(() => { attente = false; });
            // ⚠️ La position est comptée à partir de 1 côté serveur
            envoyer('ascension-check-oeil', { position: +c.dataset.i + 1 });
        };
        return {
            on: {
                'ascension-oeil-result': (r) => {
                    attente = false;
                    if (r.correct) {
                        const c = cartes[(r.position | 0) - 1] || derniere;
                        if (c) { c.classList.remove('dos'); c.classList.add('trouve'); Sfx.retourne(); plus(() => impact(c, true), 220); }
                        progres = r.progress | 0; cible = r.isComplete ? null : (r.currentTarget || null);
                        plus(montrer, 250);
                        return;
                    }
                    // Faux : la série repart de zéro — tout ce qui était trouvé se referme
                    // La carte fausse se retourne EN ÉCLAIR (on voit qui c'était), puis se referme
                    if (derniere) {
                        const c = derniere; impact(c, false);
                        c.classList.add('eclair', 'non'); c.classList.remove('dos'); Sfx.retourne();
                        plus(() => c.classList.add('dos'), 600);
                        plus(() => c.classList.remove('eclair', 'non'), 820);
                    }
                    rate(r.bloqueJusqua);
                    progres = 0; cible = r.currentTarget || cible;
                    plus(() => {
                        cartes.forEach((c) => { if (c.classList.contains('trouve')) { c.classList.remove('trouve'); c.classList.add('dos'); } });
                        Sfx.retourne(); montrer();
                    }, 500);
                },
            },
        };
    }

    // ════════════════ 的 CIBLE ════════════════
    // Vingt et un visages (7 × 3), un avis de recherche : le serveur donne le
    // nom à trouver, un par un. Une erreur remet tout à zéro.
    // Sur téléphone les grilles passent à cinq colonnes : 21 portraits y laissent
    // UNE carte seule sur la dernière rangée. On la centre entre quatre cases
    // grises (.trou), que l'ordinateur — sept colonnes, trois rangées pleines —
    // ne montre pas. Ce ne sont pas des .p : aucun clic ne les voit.
    function avecTrous(cartes) {
        if (cartes.length % 5 !== 1) return cartes.join('');
        const t = '<i class="trou" aria-hidden="true"></i>', n = cartes.length;
        return [...cartes.slice(0, n - 1), t, t, cartes[n - 1], t, t].join('');
    }
    function jouerCible(el, d) {
        const chars = d.characters || [], total = d.totalTargets || 5;
        let attente = false, derniere = null;
        el.innerHTML = `<div class="ci"><div class="avis"><div class="h">RECHERCHÉ</div><div class="n"></div><div class="pips">${'<i></i>'.repeat(total)}</div></div>
            <div class="grille">${avecTrous(chars.map((p, i) => `<div class="p" data-i="${i}" style="background-image:url('${u(p.img)}')"></div>`))}</div></div>`;
        const cartes = [...el.querySelectorAll('.p')], pips = [...el.querySelectorAll('.pips i')];
        const montrer = (nom) => { const n = $('.avis .n', el); n.textContent = nom || ''; rejouerClasse(n, 'change'); };
        const pipsA = (k) => pips.forEach((p, j) => p.classList.toggle('ok', j < k));
        montrer(d.currentTarget && d.currentTarget.name);
        $('.grille', el).onclick = (e) => {
            const c = e.target.closest('.p'); if (!c || c.classList.contains('pris') || attente || !libre()) return;
            attente = true; derniere = c; sansReponse(() => { attente = false; });
            envoyer('ascension-check-target', { characterId: chars[+c.dataset.i].id });
        };
        return {
            on: {
                'ascension-target-result': (r) => {
                    attente = false;
                    const i = chars.findIndex((c) => c.id === r.characterId), c = cartes[i] || derniere;
                    if (r.correct) {
                        if (c) { c.classList.add('pris'); impact(c, true); }
                        pipsA(r.progress | 0);
                        if (!r.isComplete && r.currentTarget) plus(() => montrer(r.currentTarget.name), 250);
                        return;
                    }
                    if (c) { rejouerClasse(c, 'non'); impact(c, false); }
                    rate(r.bloqueJusqua);
                    cartes.forEach((x) => x.classList.remove('pris'));
                    pipsA(0);
                    if (r.currentTarget) montrer(r.currentTarget.name);
                },
            },
        };
    }

    // ════════════════ 探 RECHERCHE ════════════════
    // Le nom de la série au tampon ; ceux qui en sont (ou les intrus) à débusquer.
    function jouerRecherche(el, d) {
        const chars = d.characters || [];
        let attente = false;
        el.innerHTML = `<div class="re"><div class="tete"><div class="tamp${d.variant === 'not_in' ? ' barre' : ''}">${esc(d.targetAnime)}</div>${d.variant === 'not_in' ? '<div class="sous">Trouve ceux qui ne sont pas de cet anime</div>' : ''}<div class="cpt"><span>0</span><small>/${d.totalTargets | 0}</small></div></div>
            <div class="grille">${avecTrous(chars.map((p, i) => `<div class="p" data-i="${i}" style="background-image:url('${u(p.img)}')"></div>`))}</div></div>`;
        const cartes = [...el.querySelectorAll('.p')];
        $('.grille', el).onclick = (e) => {
            const c = e.target.closest('.p'); if (!c || attente || !libre() || c.classList.contains('ok') || c.classList.contains('non')) return;
            attente = true; sansReponse(() => { attente = false; });
            envoyer('ascension-check-intruder', { characterId: chars[+c.dataset.i].id });
        };
        return {
            on: {
                'ascension-intruder-result': (r) => {
                    attente = false;
                    if (r.alreadyFound) return;
                    const c = cartes[chars.findIndex((x) => x.id === r.characterId)];
                    if (r.correct) { if (c) { c.classList.add('ok'); impact(c, true); } }
                    else { if (c) { c.classList.add('non'); impact(c, false); } rate(r.bloqueJusqua); }
                    const n = $('.cpt span', el); if (n && r.foundCount != null) n.textContent = r.foundCount;
                },
            },
        };
    }

    // ── Le rangement, commun à l'Ordre et à la Frise ──
    // Un tas, cinq cases : on clique dans l'ordre, un clic sur une case posée
    // la reprend. Les cinq posées partent au serveur ; il répond case par case,
    // les justes restent, les fausses volent au tas.
    function rangement(el, items, dessin, evtEnvoi, evtResultat, apresJustes) {
        const n = items.length, tas = items.map((_, i) => i), poses = Array(n).fill(null), justes = Array(n).fill(false);
        let verif = false, garde = 0;
        dessin.dessiner(tas, poses, justes);
        el.onclick = (e) => {
            if (L.termine || verif || !libre()) return;
            const j = e.target.closest('[data-i], [data-p]'); if (!j) return;
            const de = j.getBoundingClientRect();
            if (j.dataset.i != null) { const f = poses.indexOf(null); if (f < 0) return; poses[f] = +j.dataset.i; dessin.dessiner(tas, poses, justes); voler(el.querySelector(`[data-p="${f}"]`), de); }
            else if (j.dataset.p != null && !justes[+j.dataset.p]) { const i = poses[+j.dataset.p]; poses[+j.dataset.p] = null; dessin.dessiner(tas, poses, justes); voler(el.querySelector(`[data-i="${i}"]`), de); }
            else return;
            if (poses.includes(null)) return;
            verif = true;
            envoyerQuandLibre(evtEnvoi, { order: poses.map((i) => items[i].id) });
            // Filet : sans réponse (pénalité qui court, réseau), on rend la main
            clearTimeout(garde); garde = plus(() => { if (verif && !L.termine) verif = false; }, 4000);
        };
        return {
            on: {
                [evtResultat]: (r) => {
                    clearTimeout(garde);
                    const js = Array.isArray(r.justes) ? r.justes : [];
                    poses.forEach((_, f) => { justes[f] = !!js[f]; });
                    el.querySelectorAll('[data-f]').forEach((x) => { const f = +x.dataset.f; x.classList.add(justes[f] ? 'juste' : 'faux'); });
                    if (apresJustes) apresJustes(r, poses, justes);
                    if (r.correct) return;
                    rate(r.bloqueJusqua);
                    plus(() => {
                        const avant = {};
                        poses.forEach((i, f) => { if (!justes[f] && i != null) { const x = el.querySelector(`[data-p="${f}"]`); if (x) avant[i] = x.getBoundingClientRect(); poses[f] = null; } });
                        dessin.dessiner(tas, poses, justes); verif = false;
                        Object.entries(avant).forEach(([i, rr]) => voler(el.querySelector(`[data-i="${i}"]`), rr));
                    }, 700);
                },
            },
        };
    }

    // ════════════════ 順 ORDRE ════════════════
    // Cinq openings (ou arcs) d'une série à remettre dans l'ordre, sur une pellicule.
    function jouerOrdre(el, d) {
        const ops = d.arcs || [], etiquette = d.subtype === 'arcs' ? 'ARC' : 'OP';
        const carte = (i, attr) => `<div class="op" ${attr}><img src="${esc(ops[i].img)}" alt="" draggable="false"><b>${esc(ops[i].name)}</b></div>`;
        // ⚠️ Une carte posée laisse au tas sa COPIE invisible, pas une case vide :
        // vide, la case n'avait ni image ni titre, la rangée perdait sa hauteur
        // et tout le panneau remontait à chaque carte posée.
        return rangement(el, ops, {
            dessiner(tas, poses, justes) {
                el.innerHTML = `<div class="or"><div class="tas">${tas.map((i) => poses.includes(i) ? carte(i, 'aria-hidden="true"').replace('class="op"', 'class="op vide"') : carte(i, `data-i="${i}"`)).join('')}</div>
                    <div class="film">${poses.map((i, f) => `<div class="case ${justes[f] ? 'juste' : ''}" data-f="${f}"><span class="rg">${etiquette} ${f + 1}</span>${i == null ? `<div class="vide">${f + 1}</div>` : carte(i, `data-p="${f}"`)}</div>`).join('')}</div>
                    <div class="aide">${d.anime ? esc(d.anime) + ' · ' : ''}clique dans l’ordre, un clic sur une case la reprend</div></div>`;
            },
        }, 'ascension-check-order', 'ascension-order-result');
    }

    // ════════════════ 暦 FRISE ════════════════
    // Le tas en haut, une ligne de fentes en bas ; l'année d'une case juste
    // vient du serveur, et elle seule.
    function jouerFrise(el, d) {
        const s = d.series || [];
        const annees = {};   // index de série → année, ce que le serveur a déjà dit
        const carte = (i, attr) => `<div class="j" ${attr}><img src="${esc(s[i].img)}" alt="" draggable="false"><b>${esc(s[i].nom)}</b></div>`;
        return rangement(el, s, {
            dessiner(tas, poses, justes) {
                el.innerHTML = `<div class="lc fc"><div class="tete"><div class="tamp">Chronologie</div><div class="sous">De la plus ancienne à la plus récente</div></div><div class="fr"><div class="tas">${tas.map((i) => poses.includes(i) ? carte(i, 'aria-hidden="true"').replace('class="j"', 'class="j vide"') :carte(i, `data-i="${i}"`)).join('')}</div>
                    <div class="ligne">${poses.map((i, f) => `<div class="fente ${justes[f] ? 'juste' : ''}" data-f="${f}">${i == null ? `<div class="vide">${f + 1}</div>` : carte(i, `data-p="${f}"`)}<div class="an">${justes[f] && i != null && annees[i] != null ? esc(annees[i]) : ''}</div></div>`).join('')}</div>
                    <div class="aide">Clique dans l’ordre · un clic sur une carte posée la reprend</div></div></div>`;
            },
        }, 'ascension-check-frise', 'ascension-frise-result', (r, poses, justes) => {
            const an = r.annees || {};
            el.querySelectorAll('.fente').forEach((x) => {
                const f = +x.dataset.f; if (!justes[f] || an[f] == null) return;
                annees[poses[f]] = an[f];
                const a = x.querySelector('.an'); if (a && !a.textContent) { a.textContent = an[f]; a.classList.add('pose'); }
            });
        });
    }

    // ════════════════ 綴 ANAGRAMME ════════════════
    // Les lettres en vrac ; on les pose une à une, au clic ou au clavier.
    // Le mot n'est jamais ici : le serveur dit quelles cases sont justes.
    function jouerAnagramme(el, d) {
        const lettres = (Array.isArray(d.scrambled) ? d.scrambled : String(d.scrambled || '').split('')).map((l) => String(l).toUpperCase());
        const n = lettres.length, tuiles = lettres.map((l, i) => ({ l, i }));
        const fentes = Array(n).fill(null), justes = Array(n).fill(false);
        let verif = false, garde = 0;
        const indice = d.category === 'anime' ? 'Trouve le manga/anime' : ('Un personnage' + (d.hint ? ' · ' + esc(d.hint) : ''));
        const tuile = (t, attr, en = '', cls = '') => `<div class="t ${cls}" ${attr} style="${en}">${esc(t.l)}</div>`;
        const dessiner = () => {
            el.innerHTML = `<div class="an" style="--n:${n}"><div class="indice">${indice}</div>
                <div class="fentes">${fentes.map((k, f) => `<div class="fente">${k == null ? '' : tuile(tuiles[k], `data-f="${f}"`, `--k:${f}`, justes[f] ? 'juste' : '')}</div>`).join('')}</div>
                <div class="tas">${tuiles.map((t, k) => fentes.includes(k) ? '<div class="t vide"></div>' : tuile(t, `data-k="${k}"`)).join('')}</div>
                <div class="aide">${tel() ? 'Touche les lettres dans l’ordre' : 'Clique ou tape les lettres · Retour arrière reprend la dernière'}</div></div>`;
        };
        dessiner();
        const verifier = () => {
            verif = true;
            envoyer('ascension-check-scramble', { guess: fentes.map((k) => tuiles[k].l).join('') });
            clearTimeout(garde); garde = plus(() => { if (verif && !L.termine) verif = false; }, 4000);
        };
        const poser = (k) => {
            const f = fentes.indexOf(null); if (f < 0) return;
            const src = el.querySelector(`.t[data-k="${k}"]`); if (!src) return;
            const de = src.getBoundingClientRect();
            fentes[f] = k; dessiner(); voler(el.querySelector(`.t[data-f="${f}"]`), de); Sfx.lettre();
            if (!fentes.includes(null)) verifier();
        };
        const reprendre = (f) => {
            const k = fentes[f]; if (k == null || justes[f]) return;
            const de = el.querySelector(`.t[data-f="${f}"]`).getBoundingClientRect();
            fentes[f] = null; dessiner(); voler(el.querySelector(`.t[data-k="${k}"]`), de);
        };
        el.onclick = (e) => {
            if (L.termine || verif || !libre()) return;
            const t = e.target.closest('.t'); if (!t || t.classList.contains('vide')) return;
            if (t.dataset.k != null) poser(+t.dataset.k); else if (t.dataset.f != null) reprendre(+t.dataset.f);
        };
        return {
            touche(e) {
                if (L.termine || verif || !libre() || e.ctrlKey || e.metaKey || e.altKey) return;
                const cible = e.target; if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA')) return;
                if (e.key === 'Backspace') { e.preventDefault(); for (let f = n - 1; f >= 0; f--) if (fentes[f] != null && !justes[f]) return reprendre(f); return; }
                if (!e.key || e.key.length !== 1) return;
                const l = e.key.toUpperCase();
                const k = tuiles.findIndex((t, kk) => t.l === l && !fentes.includes(kk));
                if (k >= 0) poser(k);
            },
            on: {
                'ascension-scramble-result': (r) => {
                    clearTimeout(garde);
                    if (r.correct) { const fs = $('.fentes', el); if (fs) fs.classList.add('ok'); return; }
                    // Les lettres déjà à leur place restent, en vert ; les autres repartent au tas
                    const cp = Array.isArray(r.correctPositions) ? r.correctPositions : [];
                    fentes.forEach((_, f) => { if (cp[f]) justes[f] = true; });
                    const fs = $('.fentes', el); if (fs) rejouerClasse(fs, 'non');
                    rate(r.bloqueJusqua);
                    el.querySelectorAll('.fente .t').forEach((t) => { if (justes[+t.dataset.f]) t.classList.add('juste'); });
                    plus(() => {
                        const avant = fentes.map((k, f) => [k, f]).filter(([k, f]) => k != null && !justes[f]).map(([k, f]) => [k, el.querySelector(`.t[data-f="${f}"]`).getBoundingClientRect()]);
                        fentes.forEach((_, f) => { if (!justes[f]) fentes[f] = null; }); dessiner(); verif = false;
                        avant.forEach(([k, rr]) => voler(el.querySelector(`.t[data-k="${k}"]`), rr));
                    }, 650);
                },
            },
        };
    }

    // ════════════════ 結 LIAISON ════════════════
    // Des fils d'encre, tracés pour de bon. Clic-clic, ou glisser d'une rangée à
    // l'autre. Chaque fil part au serveur seul ; un juste reste, un faux secoue.
    function jouerLiaison(el, d) {
        const gauche = d.left || [], droite = d.right || [];
        // Des années tiennent en gros chiffres ; un studio, un auteur ou une
        // technique non. La rangée entière bascule, sinon deux tailles s'y côtoient.
        const texte = droite.some((x) => !x.img && String(x.value == null ? '' : x.value).length > 6);
        // La consigne quitte l'en-tête pour un tampon à gauche du panneau, comme
        // la Recherche — on la lisait mal tout en haut.
        const sous = d.subtype === 'couples' ? 'Relie chaque couple de personnages' : (CONSIGNE_LIAISON[d.subtype] || 'Relie les paires');
        el.innerHTML = `<div class="lc"><div class="tete"><div class="tamp">${esc(TAMPON_LIAISON[d.subtype] || 'Liaison')}</div><div class="sous">${esc(sous)}</div></div><div class="li"><div class="rang haut">${gauche.map((x, i) => `<div class="b ${x.img && x.name ? 'serie' : ''}" data-h="${i}">${x.img ? `<img src="${esc(x.img)}" alt="" draggable="false">` : ''}${x.name ? `<strong>${esc(x.name)}</strong>` : ''}</div>`).join('')}</div>
            <div class="rang an ${texte ? 'texte' : ''}">${droite.map((x, i) => { const v = String(x.value == null ? '' : x.value); return `<div class="b ${x.img ? 'img' : ''}" data-a="${i}">${x.img ? `<img src="${esc(x.img)}" alt="" draggable="false">` : ''}<strong class="${!x.img && texte ? 'long' : ''}">${esc(v)}</strong></div>`; }).join('')}</div><svg></svg></div></div>`;
        const li = $('.li', el), svg = $('svg', li);
        const hauts = [...li.querySelectorAll('[data-h]')], bas = [...li.querySelectorAll('[data-a]')];
        const liens = [];   // [h, a] déjà justes : retracés si la fenêtre change de taille
        let sel = null, glisse = null, aGlisse = false, attente = false;
        const estHaut = (b) => b.dataset.h != null;
        // Le point d'attache d'une carte : le bas en haut, le haut en bas
        const ancre = (b) => { const r = li.getBoundingClientRect(), rb = b.getBoundingClientRect(); return estHaut(b) ? [rb.left + rb.width / 2 - r.left, rb.bottom - r.top + 4] : [rb.left + rb.width / 2 - r.left, rb.top - r.top - 4]; };
        const courbe = ([x1, y1], [x2, y2]) => { const my = (y1 + y2) / 2; return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`; };
        const tracer = (h, a, anime) => {
            const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            p.setAttribute('d', courbe(ancre(h), ancre(a)));
            svg.appendChild(p); p.style.setProperty('--l', p.getTotalLength());
            if (!anime) p.style.animation = 'none', p.style.strokeDashoffset = '0';
        };
        const lier = (h, a, silencieux) => {
            h.classList.add('lie'); a.classList.add('lie'); liens.push([h, a]);
            tracer(h, a, !silencieux);
            if (!silencieux) { Sfx.lien(); impact(h, true); impact(a, true); }
        };
        const tenter = (x, y) => {
            if (attente || !libre()) return;
            const h = estHaut(x) ? x : y, a = estHaut(x) ? y : x;
            attente = true; sansReponse(() => { attente = false; });
            envoyer('ascension-check-lien', { lien: { leftId: gauche[+h.dataset.h].id, rightId: droite[+a.dataset.a].id } });
            // La réponse dira quelle paire c'était ; on garde la tentative pour l'afficher
            L.lienEnCours = [h, a];
        };
        li.onclick = (e) => {
            if (aGlisse) { aGlisse = false; return; }
            const b = e.target.closest('.b'); if (!b || b.classList.contains('lie') || L.termine) return;
            if (!sel || estHaut(sel) === estHaut(b)) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); Sfx.tape(); return; }
            const x = sel; sel.classList.remove('sel'); sel = null; tenter(x, b);
        };
        // À la souris (ou au doigt) : on tire un fil depuis une carte et on le lâche sur l'autre rangée
        li.onpointerdown = (e) => {
            const b = e.target.closest('.b'); if (!b || b.classList.contains('lie') || L.termine || e.button) return;
            e.preventDefault();
            glisse = { b, x: e.clientX, y: e.clientY, p: null };
        };
        const bouge = (e) => {
            if (!glisse) return;
            if (!glisse.p) {
                if (Math.hypot(e.clientX - glisse.x, e.clientY - glisse.y) < 8) return;
                glisse.p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); glisse.p.setAttribute('class', 'tire'); svg.appendChild(glisse.p);
                if (sel) { sel.classList.remove('sel'); sel = null; }
                glisse.b.classList.add('sel'); Sfx.tape();
            }
            const r = li.getBoundingClientRect();
            glisse.p.setAttribute('d', courbe(ancre(glisse.b), [e.clientX - r.left, e.clientY - r.top]));
        };
        const lache = (e) => {
            if (!glisse) return;
            const g = glisse; glisse = null;
            if (!g.p) return;
            g.p.remove(); g.b.classList.remove('sel'); aGlisse = true; setTimeout(() => { aGlisse = false; }, 0);
            const pt = document.elementFromPoint(e.clientX, e.clientY), cible = pt && pt.closest('.li .b');
            if (cible && !cible.classList.contains('lie') && estHaut(cible) !== estHaut(g.b)) tenter(g.b, cible);
        };
        addEventListener('pointermove', bouge); addEventListener('pointerup', lache);
        // Les fils déjà justes avant un rafraîchissement
        const rep = E && E.reprise;
        if (rep && Array.isArray(rep.liens) && rep.liens.length) {
            requestAnimationFrame(() => rep.liens.forEach((l) => {
                const h = hauts[gauche.findIndex((x) => x.id === l.leftId)], a = bas[droite.findIndex((x) => x.id === l.rightId)];
                if (h && a && !h.classList.contains('lie')) lier(h, a, true);
            }));
        }
        return {
            on: {
                'ascension-lien-result': (r) => {
                    attente = false;
                    const essai = L.lienEnCours || []; L.lienEnCours = null;
                    const hi = gauche.findIndex((x) => x.id === r.leftId);
                    const h = hauts[hi] || essai[0];
                    // Les identifiants de droite ne sont pas forcément uniques : on
                    // préfère la carte qu'on vient de tenter si elle porte bien cet id
                    const a = (essai[1] && droite[+essai[1].dataset.a] && droite[+essai[1].dataset.a].id === r.rightId) ? essai[1] : bas[droite.findIndex((x) => x.id === r.rightId)];
                    if (!h || !a) return;
                    if (r.correct) return lier(h, a);
                    [h, a].forEach((z) => { rejouerClasse(z, 'non'); plus(() => z.classList.remove('non'), 450); });
                    rate(r.bloqueJusqua);
                },
            },
            redim() {
                svg.querySelectorAll('path:not(.tire)').forEach((p) => p.remove());
                liens.forEach(([h, a]) => tracer(h, a, false));
            },
            nettoyer() { removeEventListener('pointermove', bouge); removeEventListener('pointerup', lache); },
        };
    }

    // ════════════════ 表 JAQUETTE ════════════════
    // Un détail qui se dézoome pendant les trois quarts du temps de l'étage.
    function jouerJaquette(el, d) {
        const duree = (E && E.duree) || 30;
        // Le dézoom se cale sur le temps RESTANT : une reprise en plein étage
        // reprend là où l'image en était.
        const ecoule = Math.max(0, duree - Math.max(0, ((E && E.finA) || 0) - Date.now()) / 1000);
        const phase = duree * .72, f = Math.min(1, ecoule / phase), z0 = 6 - 5 * f, t = Math.max(0, phase - ecoule);
        const ox = 25 + Math.random() * 50, oy = 20 + Math.random() * 50;
        // Cinq propositions à droite de l'image (Adem, 10 déc. 2026) : on ne
        // tape plus le nom. Une erreur raye la case et ferme l'étage 2 s.
        const choix = d.choix || [];
        el.innerHTML = `<div class="jq qcm"><div class="cadre" style="--z:${z0.toFixed(3)};--ox:${ox}%;--oy:${oy}%;--t:${t.toFixed(2)}s"><img src="${esc(d.img)}" alt="" draggable="false"><div class="nomfin"></div></div>
            <div class="choix">${choix.map((c, i) => `<button class="ch" data-c="${esc(c.id)}" style="--i:${i}"><i>${'壱弐参肆伍陸'[i] || ''}</i><span>${esc(c.nom)}</span></button>`).join('')}</div></div>`;
        const cadre = $('.cadre', el), img = $('img', cadre);
        // ⚠️ Une image en cache peut être prête AVANT qu'on pose l'écouteur : sans ce
        // test le dézoom ne partait jamais. Deux images d'attente, sinon le navigateur
        // fond le zoom de départ et l'arrivée en une seule écriture, et rien ne bouge.
        const partir = () => requestAnimationFrame(() => requestAnimationFrame(() => cadre.style.setProperty('--z', 1)));
        if (img.complete) partir(); else img.onload = partir;
        const zone = $('.choix', el);
        let attente = false;
        const viser = (b) => {
            if (!b || attente || !libre() || b.disabled) return;
            attente = true; Sfx.tape(); b.classList.add('vise');
            sansReponse(() => { attente = false; b.classList.remove('vise'); });
            envoyer('ascension-check-jaquette', { choix: b.dataset.c });
        };
        zone.onclick = (e) => viser(e.target.closest('.ch'));
        return {
            // 1 à 5 au clavier
            touche: (e) => { const k = +e.key; if (k >= 1 && k <= 6) { viser(zone.querySelectorAll('.ch')[k - 1]); return true; } },
            on: {
                'ascension-jaquette-result': (r) => {
                    attente = false;
                    const b = r.choix ? zone.querySelector(`[data-c="${r.choix}"]`) : null;
                    if (b) b.classList.remove('vise');
                    if (r.correct) {
                        img.style.transition = 'transform .5s cubic-bezier(.2,1,.3,1)'; cadre.style.setProperty('--z', 1);
                        $('.nomfin', cadre).textContent = r.nom || '';
                        cadre.classList.add('trouve'); impact(cadre, true);
                        if (b) { b.classList.add('ok'); impact(b, true); }
                        zone.classList.add('fini'); zone.querySelectorAll('.ch').forEach((x) => { x.disabled = true; });
                        return;
                    }
                    if (b) { b.classList.add('non'); b.disabled = true; impact(b, false); }
                    rate(r.bloqueJusqua);
                },
            },
        };
    }

    // ════════════════ 影 SILHOUETTE ════════════════
    // Trois personnages en pied, noircis par un brightness(0) — l'image est
    // détourée, seul le personnage noircit. Un champ sous chacun, qui se joue
    // EXACTEMENT comme « Devine le perso » : validé à la frappe par le même
    // correcteur serveur, et le curseur file seul vers l'ombre suivante.
    // Pas d'ampoule : elle s'allume à trois trouvés, il n'en resterait aucune.
    function jouerSilhouette(el, d, rep) {
        const chars = d.characters || [];
        const envois = chars.map(() => []);
        el.innerHTML = `<div class="si">${chars.map((p, i) => `<form class="ca" data-i="${i}" autocomplete="off"><div class="ombre"><img src="${esc(p.img)}" alt="" draggable="false"><div class="nomfin"></div></div><input placeholder="?" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></form>`).join('')}</div>`;
        const cas = [...el.querySelectorAll('.ca')];
        const indexDe = (id) => chars.findIndex((c) => c.id === id);
        const suivant = (i) => cas.slice(i + 1).concat(cas.slice(0, i)).find((x) => !x.classList.contains('ok'));
        const valider = (i, nom, anime, silencieux) => {
            const f = cas[i]; if (!f || f.classList.contains('ok')) return;
            const inp = f.querySelector('input'), om = f.querySelector('.ombre');
            f.classList.remove('non'); f.classList.add('ok');
            inp.value = nom || ''; inp.disabled = true;
            if (anime) om.querySelector('.nomfin').textContent = anime;
            om.classList.add('trouve');
            if (!silencieux) impact(om, true);
            const s2 = suivant(i);
            if (s2 && !silencieux) s2.querySelector('input').focus({ preventScroll: tel() });
        };
        if (rep && Array.isArray(rep.trouves)) rep.trouves.forEach((id) => { const i = indexDe(id); if (i >= 0) valider(i, (rep.noms && rep.noms[id]) || '✓', '', true); });
        cas.forEach((f, i) => {
            const inp = f.querySelector('input');
            inp.oninput = () => {
                if (L.termine || f.classList.contains('ok')) return;
                const v = inp.value.trim(); if (!v) return;
                envois[i].push(v);
                envoyer('ascension-check-guess', { characterId: chars[i].id, name: v, source: 'frappe' });
            };
            f.onsubmit = (e) => {
                e.preventDefault(); if (L.termine || f.classList.contains('ok')) return;
                const v = inp.value.trim(); if (!v) return;
                envois[i].push(v);
                envoyer('ascension-check-guess', { characterId: chars[i].id, name: v, source: 'entree' });
            };
        });
        const premier = cas.find((x) => !x.classList.contains('ok'));
        if (premier) premier.querySelector('input').focus({ preventScroll: true });
        return {
            on: {
                'ascension-guess-result': (r) => {
                    const i = indexDe(r.characterId); if (i < 0) return;
                    const envoye = envois[i].shift();
                    const f = cas[i]; if (f.classList.contains('ok')) return;
                    const inp = f.querySelector('input');
                    if (r.correct) return valider(i, r.nom || (envoye != null ? envoye : inp.value), r.anime);
                    // Un refus n'est entendu que sur Entrée, et s'il porte encore sur ce qui est écrit
                    if (r.source !== 'entree' || envoye !== inp.value.trim()) return;
                    rejouerClasse(f, 'non'); impact(f.querySelector('.ombre'), false); inp.select(); rate(0);
                },
            },
        };
    }

    // ════════════════ 対 PAIRES ════════════════
    // Douze cartes de dos ; les faces ne sont PAS connues d'avance, chacune
    // part du serveur au clic. Deux par deux.
    function jouerPaires(el, d, rep) {
        const total = d.total || 12;
        el.innerHTML = `<div class="pa">${Array.from({ length: total }, (_, i) => `<div class="k" data-i="${i}"><div class="dos"><span>対</span></div><div class="face"><b></b></div></div>`).join('')}</div>`;
        const cartes = [...el.querySelectorAll('.k')];
        let ouvertes = [], attente = 0, bloque = false;
        const poserFace = (i, img, anime) => {
            const k = cartes[i]; if (!k) return null;
            const f = k.querySelector('.face'); f.style.backgroundImage = `url('${u(img)}')`; f.querySelector('b').textContent = anime || '';
            return k;
        };
        if (rep && Array.isArray(rep.paires)) rep.paires.forEach((p) => { const k = poserFace(p.index, p.img, p.anime); if (k) k.classList.add('vue', 'pair'); });
        $('.pa', el).onclick = (e) => {
            const k = e.target.closest('.k'); if (!k || bloque || !libre() || k.classList.contains('vue')) return;
            if (ouvertes.length + attente >= 2) return;
            attente++; k.dataset.attente = '1';
            envoyer('ascension-flip-paire', { index: +k.dataset.i });
        };
        return {
            on: {
                'ascension-paire-face': (r) => {
                    attente = Math.max(0, attente - 1);
                    const k = poserFace(r.index, r.img, r.anime); if (!k) return;
                    delete k.dataset.attente;
                    k.classList.add('vue'); Sfx.retourne();
                    if (!ouvertes.includes(r.index)) ouvertes.push(r.index);
                },
                'ascension-paire-result': (r) => {
                    ouvertes = ouvertes.filter((x) => x !== r.a && x !== r.b);
                    const a = cartes[r.a], b = cartes[r.b]; if (!a || !b) return;
                    if (r.pair) { plus(() => { a.classList.add('pair'); b.classList.add('pair'); impact(a, true); impact(b, true); }, 350); return; }
                    bloque = true;
                    plus(() => { a.classList.remove('vue'); b.classList.remove('vue'); Sfx.retourne(); bloque = false; }, 850);
                },
            },
        };
    }

    // ══════════════════════════════════════════════════════════════
    // L'ENTRÉE — app.js appelle maj() à chaque changement de son état
    // ══════════════════════════════════════════════════════════════
    function maj(etat, el, rappels) {
        if (rappels) R = rappels;
        brancherEcoutes();
        // Pas d'état : rien à montrer, et rien à vider — l'écran garde ce qu'il a
        if (!etat || !el) return;
        const neuf = el !== racine || !el.querySelector('.scene');
        E = etat;
        if (neuf) { racine = el; L.cleMontee = null; construire(); }
        assurerCalques();
        appliquerTheme();
        majTour(false);
        // Le passage (sceau + Montée) est en cours : la carte suivante attend sa fin
        if (L.passage) return;
        if (neuf || L.cleMontee === null) { monter(); return; }
        if (etat.cle !== L.cleMontee) {
            if (L.attenteSuivant) monter();       // l'étage franchi, le suivant arrive enfin
            // ⚠️ Minuteur expiré SEULEMENT si l'étage a vraiment avancé. La clef
            // change aussi quand le serveur renvoie l'état au MÊME étage (une
            // reconnexion, `ascension-state`) ou qu'une partie neuve repart
            // d'en bas : jouer « temps écoulé » là, c'est montrer un passage
            // qui n'a pas eu lieu — on restait à l'étage 1 sous un tampon 時間切れ.
            else if ((etat.etage | 0) > (L.etageMonte | 0)) changerSansReussite();
            else monter();
            return;
        }
        if (etat.fini && !L.sommet) montrerSommet();
    }

    function arreter() {
        nettoyerEpreuve();
        if (L.raf) cancelAnimationFrame(L.raf);
        L.raf = 0;
        removeEventListener('resize', auRedim);
        document.removeEventListener('keydown', auClavier);
        if (racine) { racine.removeEventListener('focusin', auFocus); racine.innerHTML = ''; }
        if (calques) calques.remove();
        calques = null; racine = null; E = null;
        L.cleMontee = null; L.termine = false; L.bloque = 0; L.passage = false; L.attenteSuivant = false;
        L.tourGelee = false; L.sigTour = ''; L.sigGrimpeurs = ''; L.sommet = false; L.lienEnCours = null;
        // ⚠️ `ecoutes` reste vrai : les écouteurs socket vivent autant que la page,
        // et sans épreuve montée ils ne font plus rien.
    }

    return { maj, arreter };
})();
