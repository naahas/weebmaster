// ══════════════════════════════════════════════════════════════════
// 📝 L'ÉCRAN DU QUIZ CLASSIQUE — refonte de décembre 2026
// ══════════════════════════════════════════════════════════════════
// Porté du banc /prototypes/quiz-refonte, variantes retenues seulement.
// Style dans src/style/home-quiz.css, tout sous la racine `.qz`.
//
// ⚠️ CE N'EST PAS DU VUE, ET C'EST VOULU. L'écran est dessiné en
// chaînes et en classes, exactement comme au banc : ses effets (la
// fin du minuteur, les pièces qui volent jusqu'au score, le rang qui
// roule) sont des manipulations du DOM image par image, et les réécrire
// en gabarit aurait été réécrire le banc — avec le risque de le trahir.
// Vue ne pose qu'un <div id="qz"> vide et ne touche jamais à ses
// enfants : un élément sans enfant dans le gabarit n'est jamais repatché.
//
// LE SENS DES DONNÉES : app.js reste la seule vérité. Il fabrique l'état
// (`etatQuiz`, une propriété calculée) et l'envoie ici par `maj()` à
// chaque changement. Ce module ne GARDE que ce qui sert à ANIMER une
// transition (le score d'avant, les vies d'avant) ; il ne décide de rien.
// Les gestes repartent vers app.js par les rappels passés à `maj()`.
//
// Le TÉLÉPHONE n'est pas une media query : c'est la classe `.tel` sur
// la racine, posée ici selon la largeur. Le banc fonctionnait ainsi, et
// la feuille en dépend.
// ══════════════════════════════════════════════════════════════════
const QuizEcran = (() => {
    // ── Ce que le banc a retenu, et qui ne bouge plus ──
    const CLASSES_FIXES = 'fo-kanji te-acier d-tiroirs d-classique r-tickets v-barres m-elements q-delamaj ov-pied oc-bas t-filet res-affiche levite';
    const REPERES = [...'火水雷風土氷'];
    const NIVEAU = { veryeasy: 1, easy: 2, medium: 3, hard: 4, veryhard: 5, extreme: 6 };
    const NOM_DIFF = { veryeasy: 'Very easy', easy: 'Easy', medium: 'Medium', hard: 'Hard', veryhard: 'Very hard', extreme: 'Extrême' };
    const CLE_THEME = 'sm-quiz-theme';
    const TELEPHONE = '(max-width: 760px)';

    // Les défis du serveur (CHALLENGE_POOLS) et leur sceau.
    const KANJI_DEFI = { speed3s: '閃', streak3: '精', total5: '五', first: '速', streak5: '狂', hard: '勇', veryhard: '匠', series7: '万', streak12: '伝' };
    const NOM_GAIN = { '5050': '50/50', reveal: 'Joker', shield: 'Bouclier', doublex2: '×2' };

    // ── Les dessins ──
    const ICONES = {
        moitie: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M22 7A17 17 0 0 0 22 41L18 33L24 25L18 17Z" fill="var(--or)"/><path d="M26 7L22 17L28 25L22 33L26 41A17 17 0 0 0 26 7Z" fill="var(--accent)"/><path d="M30 14l5 0M31 20l6 0M30 26l5 0" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M5 9l4 3M3 18l4 1" stroke-width="2.2" stroke-linecap="round"/></svg>',
        oeil: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="M24 4v5M11 8l3 4M37 8l-3 4M5 15l4 2M43 15l-4 2" stroke-width="2.6" stroke-linecap="round"/><path d="M3 26C11 14 37 14 45 26C37 38 11 38 3 26Z" fill="var(--carte2)" stroke-width="3"/><circle cx="24" cy="26" r="9" fill="var(--accent)" stroke-width="2.6"/><circle cx="24" cy="26" r="4" fill="currentColor" stroke="none"/><circle cx="20.6" cy="22.4" r="2.3" fill="#fff" stroke="none"/></svg>',
        bouclier: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M24 4L40 10V22C40 33 33 40 24 44C15 40 8 33 8 22V10Z" fill="var(--c1)"/><path d="M24 4V44C15 40 8 33 8 22V10Z" fill="var(--or)"/><path d="M24 14l2.7 5.6 6.1.9-4.4 4.3 1 6.1L24 28l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" fill="#fff" stroke-width="2.2"/><path d="M12 13v8" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".75"/></svg>',
        double: '<svg viewBox="0 0 48 48" stroke="currentColor" stroke-linejoin="round"><path d="M24 3L28 13L38 8L35 19L46 22L36 28L41 39L30 35L24 45L19 35L8 39L12 28L2 22L13 19L10 8L20 13Z" fill="var(--or)" stroke-width="2.6"/><text x="24" y="30.5" text-anchor="middle" font-family="Bebas Neue" font-size="17" fill="currentColor" stroke="none">×2</text></svg>',
    };
    const ICONES_HOTE = {
        stats: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="12" width="4.5" height="9" fill="#3b82f6"/><rect x="9.75" y="6" width="4.5" height="15" fill="#f0c040"/><rect x="16.5" y="2.5" width="4.5" height="18.5" fill="#22a06b"/></svg>',
        lien: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.6 6" stroke="#0ea5a4"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6" stroke="currentColor"/></svg>',
        signal: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 22V3" stroke-width="2.4" stroke-linecap="round"/><path d="M5 4h13l-3 4.5 3 4.5H5Z" fill="var(--accent)"/></svg>',
    };
    // Auto : deux flèches qui tournent autour d'un triangle de lecture. Les flèches
    // sont un groupe à part, c'est lui seul que le survol fait tourner.
    const ICONE_AUTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g class="au-tour"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.6 3.8v4.4h-4.4"/></g><path class="au-lire" d="M10 8.6v6.8l5.4-3.4z" fill="currentColor" stroke="none"/></svg>';
    const ICONE_JOUEURS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.6 20c.6-3.6 3.2-5.6 6.4-5.6s5.8 2 6.4 5.6"/><circle cx="16.6" cy="9" r="2.6" stroke="#3fb6c9"/><path d="M16.4 14.2c2.6.1 4.5 1.9 5 5" stroke="#3fb6c9"/></svg>';
    const ETOILE_PTS = '<span class="pts-ic"><svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8Z" fill="var(--or)" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg></span>';
    // ×2 : la même étoile, en bleu.
    const PIECE_X2 = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8Z" fill="#5fb4ff" stroke="#0b2a55" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const PIECE_X4 = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8Z" fill="#b46bff" stroke="#2a0a4f" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const PIECE = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8Z" fill="var(--or)" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const COEUR = '<svg viewBox="0 0 24 22"><path d="M12 21 3.2 12.4A5.3 5.3 0 0 1 12 5.1a5.3 5.3 0 0 1 8.8 7.3Z"/></svg>';
    const MINI_COEUR = '<svg viewBox="0 0 24 22"><path d="M12 20.6s-8.6-5.2-10.6-10.3C-.2 5.9 2.7 1.4 7.1 1.4c2.2 0 3.8 1.2 4.9 2.8 1.1-1.6 2.7-2.8 4.9-2.8 4.4 0 7.3 4.5 5.7 8.9C20.6 15.4 12 20.6 12 20.6Z"/></svg>';
    const SOLEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="var(--or)" stroke="none"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></svg>';
    const LUNE = '<svg viewBox="0 0 24 24"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5 8.6 8.6 0 1 0 20.5 14.6Z" fill="currentColor"/></svg>';

    // ══════════════════════════════════════════════════════════════
    // LES SONS — synthétisés, dans LE contexte de son.js (un seul
    // interrupteur de sourdine pour tout le site, comme Dive).
    // ══════════════════════════════════════════════════════════════
    const SFX = (() => {
        let tampon = null;
        const pret = () => {
            if (typeof Son === 'undefined' || !Son.estActif()) return null;
            const c = Son.contexte();
            if (!c) { Son.ouvrirContexte(); return null; }
            if (c.state === 'suspended') c.resume();
            return c.state === 'running' ? c : null;
        };
        function note(c, t, f1, f2, dur, type, g, att = .005) {
            const o = c.createOscillator(), v = c.createGain();
            o.type = type; o.frequency.setValueAtTime(f1, t);
            if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
            v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + att); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
            o.connect(v).connect(c.destination); o.start(t); o.stop(t + dur + .03);
        }
        function bruit(c, t, dur, f1, f2, q, g, att = .01) {
            if (!tampon || tampon.sampleRate !== c.sampleRate) { tampon = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = tampon.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
            const src = c.createBufferSource(), fl = c.createBiquadFilter(), v = c.createGain();
            src.buffer = tampon; fl.type = 'bandpass'; fl.Q.value = q;
            fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
            v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + att); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
            src.connect(fl).connect(v).connect(c.destination); src.start(t); src.stop(t + dur + .03);
        }
        const jouer = (f) => { const c = pret(); if (c) f(c, c.currentTime); };
        return {
            clic: () => jouer((c, t) => note(c, t, 1400, 900, .05, 'triangle', .08)),
            // La réponse : un coup de tampon, plus aigu de pastille en pastille.
            choix: (i) => jouer((c, t) => { note(c, t, 480 + i * 70, 960 + i * 140, .08, 'triangle', .16); bruit(c, t, .05, 3200, 1400, 1, .1, .002); note(c, t + .045, 1500 + i * 140, 1500 + i * 140, .14, 'sine', .05); }),
            tic: (fort) => jouer((c, t) => { note(c, t, fort ? 1300 : 980, fort ? 1300 : 980, .045, 'square', fort ? .06 : .035, .001); if (fort) note(c, t, 160, 120, .08, 'sine', .14, .002); }),
            // bon : true, false, ou null (spectateur, rien à juger)
            revele: (bon, coeur, monte) => jouer((c, t) => {
                bruit(c, t, .26, 700, 4200, .8, .12);
                if (bon === true) [523, 659, 784, 1047].forEach((f, k) => note(c, t + .08 + k * .07, f, f, .28, 'triangle', .12));
                else if (bon === false) { note(c, t + .08, 311, 233, .3, 'sawtooth', .05); note(c, t + .08, 156, 104, .38, 'sine', .2); }
                if (coeur) { bruit(c, t + .36, .14, 2600, 500, 2, .28, .002); note(c, t + .36, 95, 45, .35, 'sine', .32, .003); }
                if (monte !== null) [0, 1, 2, 3].forEach((k) => { const f = monte ? 660 * Math.pow(1.19, k) : 880 / Math.pow(1.19, k); note(c, t + .55 + k * .06, f, f, .07, 'triangle', .05); });
            }),
            joker: (type) => jouer((c, t) => {
                if (type === '5050') { bruit(c, t, .2, 6500, 700, 3, .24, .003); note(c, t + .1, 190, 85, .18, 'sine', .22); }
                else if (type === 'reveal') { [1175, 1480, 1760, 2217, 2637].forEach((f, k) => note(c, t + k * .045, f, f, .3, 'sine', .05)); bruit(c, t, .4, 5000, 9000, 4, .04, .05); }
                else if (type === 'doublex2') {
                    note(c, t, 200, 900, .34, 'sawtooth', .05, .02); bruit(c, t, .34, 500, 5000, 1.5, .06, .05);
                    note(c, t + .34, 85, 40, .34, 'sine', .38, .002); bruit(c, t + .34, .16, 1600, 300, 1, .22, .002);
                    [523, 784, 1047].forEach((f) => note(c, t + .38, f, f, .45, 'triangle', .07));
                } else { note(c, t, 1800, 1800, .45, 'sine', .1, .002); note(c, t, 2650, 2650, .32, 'sine', .06, .002); note(c, t, 100, 60, .16, 'sine', .22, .002); }
            }),
            // Le bouclier encaisse : un coup de métal, puis la fente.
            sauve: () => jouer((c, t) => {
                note(c, t, 2100, 2100, .5, 'sine', .09, .002); note(c, t, 3150, 3150, .35, 'sine', .05, .002); note(c, t, 120, 70, .2, 'sine', .26, .002);
                bruit(c, t + .62, .12, 3800, 900, 2.5, .2, .002); note(c, t + .66, 660, 990, .22, 'triangle', .08);
            }),
            suivante: () => jouer((c, t) => { bruit(c, t, .32, 350, 3800, 1.2, .16, .05); note(c, t + .3, 620, 900, .08, 'triangle', .1); }),
            apparait: () => jouer((c, t) => [0, 1, 2].forEach((k) => note(c, t + .16 + k * .08, 700 + k * 160, 1000 + k * 160, .06, 'triangle', .07))),
            tampon: () => jouer((c, t) => { note(c, t, 120, 55, .22, 'sine', .38, .002); bruit(c, t, .09, 1800, 400, 1, .3, .001); note(c, t + .01, 420, 300, .08, 'square', .04, .001); }),
            piece: (k) => jouer((c, t) => { const f = 1800 + k * 90; note(c, t, f, f, .09, 'square', .035, .001); note(c, t + .03, f * 1.5, f * 1.5, .14, 'sine', .04, .002); }),
            // ×2 : un carillon cristallin, plus haut et plus long que la pièce, et
            // un souffle qui monte au départ des étoiles.
            pieceX2: (k) => jouer((c, t) => { const f = 2300 + k * 120; note(c, t, f, f, .32, 'sine', .05, .002); note(c, t + .015, f * 2.01, f * 2.01, .22, 'sine', .025, .002); note(c, t + .04, f * 1.5, f * 1.52, .4, 'triangle', .018, .004); }),
            // ×4 (les deux ×2 sur la même question) : un accord qui s'ouvre en
            // deux vagues, une basse qui gronde et un trémolo cristallin — rien
            // du ×2, pour qu'on l'entende même sans regarder.
            x4: () => jouer((c, t) => {
                note(c, t, 110, 55, .5, 'sawtooth', .07, .01); bruit(c, t, .45, 300, 7000, 1.2, .08, .06);
                [392, 494, 587, 740].forEach((f, k) => note(c, t + .08 + k * .06, f, f * 2, .32, 'square', .03, .005));
                note(c, t + .42, 70, 35, .45, 'sine', .42, .002); bruit(c, t + .42, .2, 2200, 200, 1, .26, .002);
                [740, 932, 1109, 1480].forEach((f) => note(c, t + .46, f, f, .7, 'triangle', .06, .01));
                for (let k = 0; k < 8; k++) note(c, t + .5 + k * .05, 2960, 2960, .05, 'sine', .03, .001);
            }),
            pieceX4: (k) => jouer((c, t) => { const f = 1480 + k * 95; note(c, t, f, f * .5, .2, 'square', .025, .001); note(c, t + .01, f * 1.26, f * 1.26, .38, 'sine', .05, .002); note(c, t + .03, f * 2.52, f * 2.52, .3, 'sine', .022, .003); }),
            envolX4: () => jouer((c, t) => { bruit(c, t, .65, 400, 7800, 1.1, .12, .08); note(c, t, 180, 1440, .6, 'sawtooth', .04, .04); note(c, t + .35, 1440, 2880, .35, 'sine', .05, .01); note(c, t + .6, 60, 40, .3, 'sine', .3, .002); }),
            // 連 La jauge touche le sommet : un souffle qui monte et claque, un
            // accord franc et une pluie de clochettes — le joker est gagné.
            // 挑 Défi débloqué : le coup de tampon, puis une petite fanfare qui monte.
            defi: () => jouer((c, t) => {
                note(c, t, 140, 60, .22, 'sine', .36, .002); bruit(c, t, .1, 2400, 500, 1, .26, .001);
                [523, 659, 784].forEach((f, k) => note(c, t + .12 + k * .08, f, f, .22, 'square', .045, .004));
                note(c, t + .38, 1047, 1047, .55, 'triangle', .08, .004); note(c, t + .38, 1568, 1568, .45, 'sine', .04, .004);
                [2093, 2637, 3136].forEach((f, k) => note(c, t + .44 + k * .05, f, f, .18, 'sine', .03, .002));
            }),
            // 符 Joker gagné : un « pop » rond puis deux clochettes qui montent.
            jokerGagne: () => jouer((c, t) => {
                note(c, t, 220, 660, .12, 'sine', .22, .002);
                note(c, t + .1, 1319, 1319, .4, 'triangle', .07, .004); note(c, t + .18, 1760, 1760, .5, 'triangle', .06, .004);
                note(c, t + .18, 3520, 3520, .3, 'sine', .02, .002);
            }),
            jaugePleine: () => jouer((c, t) => {
                bruit(c, t, .18, 900, 6000, 1.2, .1, .1); note(c, t, 300, 1200, .16, 'sawtooth', .04, .1);
                note(c, t + .16, 90, 50, .3, 'sine', .34, .002); bruit(c, t + .16, .12, 2600, 600, 1, .2, .002);
                [659, 831, 988, 1319].forEach((f) => note(c, t + .17, f, f, .5, 'triangle', .07, .004));
                [1976, 2637, 2349, 3136, 2794].forEach((f, k) => note(c, t + .24 + k * .055, f, f, .22, 'sine', .035, .002));
            }),
            envolX2: () => jouer((c, t) => { bruit(c, t, .5, 700, 5200, 1.4, .1, .08); note(c, t + .05, 520, 1560, .45, 'sine', .06, .03); note(c, t + .3, 1560, 2340, .3, 'sine', .04, .01); }),
            panneau: (ouvre) => jouer((c, t) => { bruit(c, t, .18, ouvre ? 900 : 2600, ouvre ? 2600 : 900, 1, .12); note(c, t + .12, ouvre ? 660 : 440, ouvre ? 660 : 440, .07, 'triangle', .08); }),
        };
    })();

    // ══════════════════════════════════════════════════════════════
    // L'ÉTAT LOCAL — seulement ce qui sert à animer une transition
    // ══════════════════════════════════════════════════════════════
    let racine = null, E = null, R = {};
    const L = { cle: null, phase: null, derniereSec: -1, viesAvant: null, pointsAvant: null, perdue: -1, joCamp: null, structure: '', boucle: 0, min: null, minCle: null, minNom: null, fondCle: null, fondNom: null };
    // ☀️ PAPIER PAR DÉFAUT depuis le 9 déc. 2026 (Adem) : la nuit ne se prend
    // plus que si on l'a choisie. Un choix déjà fait, dans un sens ou dans
    // l'autre, est respecté.
    let theme = localStorage.getItem(CLE_THEME) === 'nuit' ? 'nuit' : 'papier';
    // Le thème est aussi posé sur <html> : #qz reste VIDE entre le salon et la
    // première question, et son fond de repli doit déjà être le bon (home-quiz.css).
    document.documentElement.dataset.qzTheme = theme;
    const mq = window.matchMedia ? window.matchMedia(TELEPHONE) : null;
    const tel = () => !!(mq && mq.matches);
    if (mq) (mq.addEventListener ? mq.addEventListener('change', () => E && rendre()) : mq.addListener(() => E && rendre()));

    const fmt = (n) => (Number(n) || 0).toLocaleString('fr-FR');
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const sceauVip = (j) => (j && j.vip ? '<i class="vip-s"></i>' : '');   // le badge VIP (amis.css)
    const sup = (r) => r === 1 ? 'er' : 'e';
    const $ = (id) => document.getElementById(id);
    const qs = (s) => racine && racine.querySelector(s);
    const qsa = (s) => racine ? [...racine.querySelectorAll(s)] : [];
    const revele = () => E && E.phase === 'revele';
    const points = () => E.mode === 'points';

    // ══════════════════════════════════════════════════════════════
    // LES MORCEAUX
    // ══════════════════════════════════════════════════════════════
    function htmlVies() {
        if (points()) return `<div class="score"><b>${fmt(E.points)}</b>${ETOILE_PTS}</div>`;
        let h = '';
        for (let i = 0; i < E.viesMax; i++) {
            if (i === L.perdue) h += `<i class="brise"><i class="off">${COEUR}</i><span class="m g">${COEUR}</span><span class="m d">${COEUR}</span></i>`;
            else h += `<i class="${i >= E.vies ? 'off' : ''}">${COEUR}</i>`;
        }
        return `<div class="vies v-coeurs v-battant ${E.vies === 1 ? 'derniere' : ''}">${h}</div>`;
    }
    function htmlBadges() {
        const q = E.q, t = tel();
        const lettre = t && E.equipe && E.camp ? `<span class="camp-lettre" style="--cc:${E.camp.c}">${esc(E.camp.lettre)}</span>` : '';
        // Sur téléphone aussi, l'onglet du numéro à gauche des badges, comme au bureau (Adem, 20 déc. 2026) :
        // le pavé « Question N » centré au-dessus de la carte faisait une ligne de plus pour rien.
        const num = q.departage
            ? '<span class="num-tab"><i>Départage</i></span>'
            : `<span class="num-tab ${L.arrivee ? 'pop' : ''}"><i>Q</i><b>${q.num}</b>${E.hote && q.total ? `<em>/ ${q.total}</em>` : ''}</span>`;
        return `<div class="badges b-onglet bo-onglet">${lettre}${num}<span class="serie">${esc(q.serie)}</span><span class="diff diff-${q.diff}">${NOM_DIFF[q.diff] || esc(q.diff)}</span></div>`;
    }
    function htmlReponses() {
        const q = E.q, n = q.reponses.length;
        const h = q.reponses.map((r, i) => `<button class="rep" data-i="${i}" style="--c: var(--c${i}); --p: 0%; --i: ${i}; --j: ${Math.floor(i / 2)}"><span class="mk">${REPERES[i]}</span><span class="tx ${r.length > 26 ? 'long' : r.length > 20 ? 'mi' : ''}">${esc(r)}</span><span class="avs"></span><span class="pct" data-v="0">0%</span></button>`).join('');
        return `<div class="reps ${n === 6 ? 'six' : ''} ${E.spect ? 'spect' : ''}" id="qz-reps" style="--n: ${n}; --cols: ${n === 6 ? 3 : 4}">${h}</div>`;
    }
    const typesJokers = () => ['5050', 'reveal', points() ? 'doublex2' : 'shield'];
    const ICONE_JK = { '5050': 'moitie', reveal: 'oeil', shield: 'bouclier', doublex2: 'double' };
    const NOM_JK = { '5050': '50/50', reveal: 'Joker', shield: 'Bouclier', doublex2: 'Points ×2' };
    function htmlJokers() {
        if (!E.bonus || E.spect) return '';
        return typesJokers().map((ty) => {
            const n = E.jokers[ty] || 0;
            return `<div class="jk tab${n ? '' : ' vide'}${E.jokerRefuse === ty ? ' refuse' : ''}" data-jk="${ty}" title="${NOM_JK[ty]}">${ICONES[ICONE_JK[ty]]}<small>${NOM_JK[ty]}</small>${n ? `<span class="n">${n}</span>` : ''}</div>`;
        }).join('');
    }
    function htmlDefisTabs() {
        if (!E.bonus) return '';
        return E.defis.map((d) => {
            const p = Math.round(Math.min(d.fait, d.but) / d.but * 100), ok = d.fait >= d.but;
            return `<div class="tab ${ok ? 'ok' : ''}" data-id="${esc(d.id)}"><div class="sceau" style="--p:${p}%"><span>${KANJI_DEFI[d.id] || '挑'}</span><i class="frac">${Math.min(d.fait, d.but)}/${d.but}</i></div><div class="t"><b>${esc(d.nom)} <em>${Math.min(d.fait, d.but)}/${d.but}</em></b><small>${esc(d.desc)}</small><span class="gain">+ ${NOM_GAIN[d.gain] || esc(d.gain)}</span></div></div>`;
        }).join('');
    }
    function htmlDefisListe() {
        return `<div class="defis df-cachets sc-cachet">${E.defis.map((d) => {
            const p = Math.round(Math.min(d.fait, d.but) / d.but * 100), ok = d.fait >= d.but;
            return `<div class="df ${ok ? 'ok' : ''}"><div class="sceau" style="--p:${p}%"><span>${KANJI_DEFI[d.id] || '挑'}</span></div><b>${esc(d.nom)}</b><small>${esc(d.desc)}</small><span class="gain">+ ${NOM_GAIN[d.gain] || esc(d.gain)}</span></div>`;
        }).join('')}</div>`;
    }
    // ── La jauge de bonus (Adem, 14 déc. 2026) : perdue avec l'ancien écran.
    // Elle vit dans la TRANCHE droite de la carte. `--p` pour le remplissage,
    // la couleur au palier (or → orange → rouge, rouge qui bat au dernier),
    // et des particules qui SOUFFLENT depuis le front pendant qu'il avance.
    // Le HTML n'est jamais repeint en cours de route : la transition et le
    // souffle vivent sur le même nœud.
    // ⚠️ LA TRANCHE, et elle seule (Adem, 14 déc. 2026) : une barre verticale
    // collée au bord droit de la carte, sur toute sa hauteur. Cinq places ont
    // été essayées (arête, socle, tranche, trait, onglet) ; les quatre autres
    // sont parties avec leur CSS.
    const avecJauge = () => !!(E.bonus && !E.spect && E.combo);
    const partJauge = () => Math.max(0, Math.min(100, (E.combo && E.combo.part) || 0));
    const nivJauge = () => Math.min(3, (E.combo && E.combo.niv) || 0);
    function htmlJauge() {
        if (!avecJauge()) return '';
        return `<div class="jg jg-tranche lvl${nivJauge()}" id="qz-jauge" style="--p:${partJauge()}%" title="Jauge de bonus : chaque palier rempli donne un joker"><div class="jg-fill"></div></div>`;
    }
    // Le point d'où part le souffle : le bout du remplissage, et la direction
    // vers laquelle les particules s'envolent (hors de la carte).
    function frontJauge(g) {
        const f = g.querySelector('.jg-fill'); if (!f) return null;
        const r = f.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top, nx: 1, ny: 0, long: r };
    }
    function particule(x, y, nx, ny, recul, fort) {
        const sc = racine.getBoundingClientRect();
        const p = document.createElement('i');
        p.className = 'jg-part' + (fort ? ' fort' : '');
        p.style.left = (x - sc.left) + 'px'; p.style.top = (y - sc.top) + 'px';
        racine.appendChild(p);
        const loin = (fort ? 46 : 26) + Math.random() * (fort ? 50 : 30), lat = (Math.random() - .5) * (fort ? 60 : 26);
        // Le souffle : vers l'extérieur, et un peu EN ARRIÈRE du sens de la
        // course — des étincelles laissées derrière le front.
        const dx = nx * loin + (nx ? 0 : lat) - (nx ? 0 : recul * (8 + Math.random() * 16));
        const dy = ny * loin + (ny ? 0 : lat) + (nx ? recul * (8 + Math.random() * 16) : 0);
        const a = p.animate([
            { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
            { transform: `translate(calc(-50% + ${dx * .45}px), calc(-50% + ${dy * .45}px)) scale(1.15)`, opacity: 1, offset: .25 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.2)`, opacity: 0 },
        ], { duration: (fort ? 1000 : 700) + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' });
        a.onfinish = () => p.remove();
    }
    // Pendant que le front avance (~0,9 s), il souffle : deux particules
    // toutes les 35 ms, prises là où il EST à cet instant.
    function soufflerJauge(g, duree) {
        cancelAnimationFrame(L.jgRaf);
        const t0 = performance.now(); let dernier = 0;
        const pas = (t) => {
            if (!g.isConnected) return;
            if (t - dernier > 35) {
                dernier = t;
                const f = frontJauge(g);
                if (f) for (let k = 0; k < 2; k++) particule(f.x, f.y, f.nx, f.ny, 1, false);
            }
            if (t - t0 < duree) L.jgRaf = requestAnimationFrame(pas);
        };
        L.jgRaf = requestAnimationFrame(pas);
    }
    // Le palier : la jauge éclate sur toute sa longueur, comme avant.
    function eclaterJauge(g) {
        const f = frontJauge(g); if (!f) return;
        const r = f.long;
        for (let k = 0; k < 40; k++) {
            const x = r.left + r.width / 2, y = r.bottom - Math.random() * r.height;
            setTimeout(() => particule(x, y, f.nx, f.ny, 0, true), Math.random() * 250);
        }
    }
    // 挑 UN DÉFI DÉBLOQUÉ (Adem, 14 déc. 2026) : on le voyait à peine — le
    // sceau passait au rouge puis s'éteignait (un défi fait est grisé). Le
    // sceau s'embrase, tourne et retombe comme un tampon, une onde et des
    // braises d'or partent de lui, l'onglet tremble, et ça sonne. Sur
    // téléphone (pas d'onglets), c'est l'étoile des défis qui saute.
    // Le premier passage ne fait que RELEVER ce qui est déjà fait : un
    // rafraîchissement ou une arrivée en cours de partie ne fête rien.
    function celebrerDefis() {
        if (!E.bonus || E.spect) return;
        const faits = new Set(E.defis.filter((d) => d.fait >= d.but).map((d) => d.id));
        const avant = L.defisFaits;
        L.defisFaits = faits;
        if (!avant) return;
        const neufs = [...faits].filter((id) => !avant.has(id));
        if (!neufs.length) return;
        SFX.defi();
        neufs.forEach((id, k) => setTimeout(() => {
            const tab = qs('#qz-defis .tab[data-id="' + String(id).replace(/[^a-z0-9_-]/gi, '') + '"]');
            const cible = tab ? tab.querySelector('.sceau') : $('qz-defis-tel');
            if (!cible) return;
            const el = tab || cible;
            el.classList.remove('debloque'); void el.offsetWidth; el.classList.add('debloque');
            setTimeout(() => el.classList.remove('debloque'), 2200);
            const sc = racine.getBoundingClientRect(), r = cible.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            const onde = document.createElement('i');
            onde.className = 'defi-onde';
            onde.style.left = (cx - sc.left) + 'px'; onde.style.top = (cy - sc.top) + 'px';
            racine.appendChild(onde); setTimeout(() => onde.remove(), 900);
            for (let j = 0; j < 14; j++) {
                const a = (j / 14) * Math.PI * 2 + Math.random() * .4;
                const p = document.createElement('i');
                p.className = 'jg-part fort';
                p.style.left = (cx - sc.left) + 'px'; p.style.top = (cy - sc.top) + 'px';
                racine.appendChild(p);
                const d = 34 + Math.random() * 30;
                p.animate([
                    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
                    { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.1)`, opacity: 1, offset: .4 },
                    { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.5}px), calc(-50% + ${Math.sin(a) * d * 1.5 + 14}px)) scale(.2)`, opacity: 0 },
                ], { duration: 850 + Math.random() * 300, delay: 120, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => p.remove();
            }
        }, k * 350));
    }
    // 符 Un JOKER GAGNÉ (Adem, 14 déc. 2026) : l'onglet de droite saute, un
    // reflet d'or le balaie, une onde et des braises partent de lui, et un
    // « +1 » s'envole de sa pastille. Le compte qui BAISSE (on s'en sert) ne
    // fête rien, et le premier passage ne fait que relever l'état. Décalé de
    // 420 ms : la jauge touche d'abord le sommet, le joker tombe ensuite.
    function celebrerJokers() {
        if (!E.bonus || E.spect) { L.jokersAvant = null; return; }
        const now = {}; typesJokers().forEach((ty) => { now[ty] = E.jokers[ty] || 0; });
        const avant = L.jokersAvant;
        L.jokersAvant = now;
        if (!avant) return;
        const neufs = Object.keys(now).filter((ty) => avant[ty] !== undefined && now[ty] > avant[ty]);
        // L'inventaire d'un rafraîchissement arrive APRÈS le premier rendu :
        // pendant les deux premières secondes, une hausse n'est qu'un rattrapage.
        if (!neufs.length || performance.now() - (L.ne || 0) < 2000) return;
        neufs.forEach((ty, k) => setTimeout(() => {
            const tab = qs('.jk[data-jk="' + ty + '"]');
            if (!tab) return;
            if (k === 0) SFX.jokerGagne();
            tab.classList.remove('gagne'); void tab.offsetWidth; tab.classList.add('gagne');
            setTimeout(() => tab.classList.remove('gagne'), 1600);
            const sc = racine.getBoundingClientRect(), r = tab.getBoundingClientRect();
            const cx = r.left + r.width / 2 - sc.left, cy = r.top + r.height / 2 - sc.top;
            const onde = document.createElement('i');
            onde.className = 'defi-onde jk-onde';
            onde.style.left = cx + 'px'; onde.style.top = cy + 'px';
            racine.appendChild(onde); setTimeout(() => onde.remove(), 900);
            const plus = document.createElement('b');
            plus.className = 'jk-plus'; plus.textContent = '+1';
            plus.style.left = (r.right - sc.left) + 'px'; plus.style.top = (r.top - sc.top) + 'px';
            racine.appendChild(plus); setTimeout(() => plus.remove(), 1300);
            for (let j = 0; j < 12; j++) {
                const a = (j / 12) * Math.PI * 2 + Math.random() * .4;
                const p = document.createElement('i');
                p.className = 'jg-part fort';
                p.style.left = cx + 'px'; p.style.top = cy + 'px';
                racine.appendChild(p);
                const d = 30 + Math.random() * 26;
                p.animate([
                    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
                    { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.1)`, opacity: 1, offset: .4 },
                    { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.5}px), calc(-50% + ${Math.sin(a) * d * 1.5 + 12}px)) scale(.2)`, opacity: 0 },
                ], { duration: 800 + Math.random() * 300, delay: 80, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => p.remove();
            }
        }, 420 + k * 260));
    }
    function peindreJauge() {
        const g = $('qz-jauge');
        if (!g || !E.combo) return;
        // Au DERNIER palier la jauge reste pleine : ni effacement ni vidage.
        // Elle se vidait puis remontait de zéro (la phase `reset` la mettait à
        // 0, la suivante à 100) — d'où une seconde montée, en retard.
        const c = E.combo, niv = nivJauge(), max = niv >= 3, part = max ? 100 : partJauge();
        const pAvant = +(g.dataset.p !== undefined ? g.dataset.p : part), nAvant = +(g.dataset.niv !== undefined ? g.dataset.niv : niv);
        const monte = c.phase === 'up', flush = c.phase === 'flush' && !max;
        g.classList.toggle('sec', c.phase === 'reset' && !max);
        g.classList.toggle('monte', monte || flush);
        g.classList.toggle('flush', flush);
        // Pendant le passage de palier la couleur reste celle du palier QUITTÉ :
        // elle ne change qu'une fois la jauge vidée.
        if (!monte && !flush) { for (let k = 0; k < 4; k++) g.classList.toggle('lvl' + k, k === niv); }
        g.style.setProperty('--p', part + '%');
        if (part > pAvant && (c.phase !== 'reset' || max)) soufflerJauge(g, monte ? 450 : 900);
        // L'éclat tombe À L'INSTANT où le remplissage touche le sommet (sa
        // transition finit), plus au moment où il s'efface : 0,9 s plus tard,
        // il arrivait après coup. En phase `up`, le remplissage ACCÉLÈRE vers
        // le haut (CSS) — il percute, et c'est là que ça éclate et que ça sonne.
        if (monte && g.dataset.ph !== 'up') {
            const f = g.querySelector('.jg-fill');
            const eclater = () => { if (!g.isConnected || g.dataset.eclate === '1') return; g.dataset.eclate = '1'; g.classList.remove('eclat'); void g.offsetWidth; g.classList.add('eclat'); eclaterJauge(g); SFX.jaugePleine(); };
            g.dataset.eclate = '';
            if (part > pAvant && f) {
                const fin = (e) => { if (e.target === f && (e.propertyName === 'width' || e.propertyName === 'height' || e.propertyName === 'left')) { f.removeEventListener('transitionend', fin); eclater(); } };
                f.addEventListener('transitionend', fin);
                setTimeout(eclater, 800); // filet : une transition coupée ne finit jamais
            } else eclater();
        }
        g.querySelectorAll('.cb-pips b').forEach((p, k) => {
            const on = k < niv;
            if (on && !p.classList.contains('on') && niv > nAvant) { p.classList.remove('neuf'); void p.offsetWidth; p.classList.add('neuf'); }
            p.classList.toggle('on', on);
        });
        g.dataset.p = part; g.dataset.niv = niv; g.dataset.ph = c.phase || '';
    }
    const htmlEffet = () => E.x4 ? '<div class="x2-actif x4-actif" title="Cette question rapporte quatre fois plus"><span class="rayons"></span><span class="etoile"></span><b>×4</b></div>'
        : E.x2 ? '<div class="x2-actif" title="Cette question rapporte double"><span class="rayons"></span><span class="etoile"></span><b>×2</b></div>'
        : E.bouclier ? '<div class="x2-actif bouclier-actif" title="Le bouclier te protège sur cette question"><span class="rayons"></span><span class="etoile"></span><b>盾</b></div>' : '';

    // ── Le panneau de droite, à la révélation ──
    function htmlPlacement() {
        const P = E.placement;
        const ligne = (l, moi) => `<div class="lg ${moi ? 'lg-moi' : ''} ${l.rg <= 3 ? 'lg-med lg-m' + l.rg : ''}" style="--dy:0"><span class="r">${l.rg}<sup>${sup(l.rg)}</sup></span><b>${moi ? 'Toi' : esc(l.n)}${sceauVip(l)}</b><em>${l.val}</em></div>`;
        const top = P.top.map((l) => ligne(l, l.moi)).join('');
        const dansTop = P.top.some((l) => l.moi);
        const moi = P.rang && !dansTop ? '<div class="lg-saut"><i></i><i></i><i></i></div>' + ligne({ rg: P.rang, val: P.val }, true) : '';
        const echelle = `<div class="echelle echelle-top"><div class="ech-t"><span>頂</span>Top 3</div>${top}${moi}</div>`;
        if (!P.rang) return echelle;
        const avant = P.avant || P.rang, monte = P.rang < avant, bouge = avant !== P.rang;
        const ordre = monte ? [avant, P.rang] : [P.rang, avant];
        const roll = bouge
            ? `<span class="roll ${monte ? 'monte' : 'descend'}"><i>${ordre[0]}</i><i>${ordre[1]}</i></span>`
            : `<span class="roll"><i>${P.rang}</i></span>`;
        const ecart = Math.abs(avant - P.rang);
        return `<div class="moi">${roll}<sup>${sup(P.rang)}</sup></div>
            ${bouge ? `<div class="dr-l"><span class="dr ${monte ? '' : 'bas'}">${monte ? '▲' : '▼'} ${ecart} place${ecart > 1 ? 's' : ''}</span></div>` : ''}
            ${echelle}`;
    }
    function htmlLateral() {
        const r = E.rapide;
        const rapide = r ? `<div class="rapide"><span>Plus rapide</span><b>${esc(r.n)}${sceauVip(r)}</b><em>${r.t} s</em></div>` : '';
        let titre, kj, corps;
        if (E.equipe) {
            const val = (c) => points() ? c.score : c.vies;
            const max = Math.max(1, ...E.camps.map(val));
            titre = 'Score des camps'; kj = '陣';
            corps = E.camps.map((c, i) => {
                const moi = E.camp && c.id === E.camp.id;
                return `<div class="cp ${moi ? 'moi-c' : 'autre-c'} ${E.hote ? 'ouvre' : ''}" data-camp="${c.id}" style="--cc:${c.c}; --k:${i}"><div><span>${esc(c.nom)}${moi ? '<u class="cp-toi">Ton camp</u>' : ''}${E.hote ? `<em class="cp-voir">${ICONE_JOUEURS}›</em>` : ''}</span><b>${points() ? fmt(c.score) : c.vies + '<small> en vie</small>'}</b></div><i style="--p:${Math.round(val(c) / max * 100)}%"></i></div>`;
            }).join('');
        } else {
            titre = 'Placement'; kj = '順';
            corps = htmlPlacement();
        }
        return `<div class="lat lat-affiche"><header><span class="kj">${kj}</span><h3>${titre}</h3></header><div class="lat-corps">${corps}</div>${rapide}</div>`;
    }

    // ══════════════════════════════════════════════════════════════
    // LE RENDU COMPLET — à chaque question, ou quand la forme change
    // ══════════════════════════════════════════════════════════════
    function rendre() {
        if (!racine || !E) return;
        const t = tel(), q = E.q;
        racine.className = `qz th-${theme} ${CLASSES_FIXES} e-${t ? 'barre' : 'carte'} ${t ? 'tel' : ''} ${revele() ? 'revele' : ''}`;
        const nbDefis = E.defis.filter((d) => d.fait < d.but).length;
        const ongletsHote = E.hote && t ? `<div class="hote-bas" id="cote-hote">${htmlBoutonsHote('tab')}</div>` : '';
        const coteHote = E.hote && !t ? `<div class="cote-hote" id="cote-hote">${htmlBoutonsHote('btn ic')}</div>` : '';
        const num = `<span class="qnum ${L.arrivee ? 'pop' : ''}">${q.departage ? '<b>Départage</b>' : `Question <b>${q.num}</b>${E.hote && q.total ? ` <em>/ ${q.total}</em>` : ''}`}</span>`;
        const voulu = (E.decor || {}).fond;
        if (QuizFonds.NOMS.includes(voulu)) L.fondNom = voulu;
        else if (L.fondCle !== E.cle) { L.fondCle = E.cle; L.fondNom = QuizFonds.tirer(); }
        QuizFonds.poser(racine, L.fondNom, t);
        // On vide tout SAUF le fond : refait à chaque question, il clignoterait.
        [...racine.childNodes].forEach((n) => { if (!n.classList || !n.classList.contains('qf')) n.remove(); });
        racine.insertAdjacentHTML('beforeend', `
            ${t ? '' : `<div class="sm-logo"><img class="m" src="/logo-sm.png" alt=""></div>`}
            <div class="sm-coin">${t ? '' : `<button class="sm-theme" id="qz-theme" title="${theme === 'nuit' ? 'Passer en clair' : 'Passer en sombre'}">${theme === 'nuit' ? SOLEIL : LUNE}</button><div class="sm-profil"><div class="id"><b>${esc(E.moi.pseudo)}</b><small>${E.hote ? '♛ Hôte' : esc(E.moi.ligne)}</small></div><img src="${esc(E.moi.avatar)}" alt=""></div>`}</div>
            ${E.bonus && t ? `<button class="etoile-tel" id="qz-defis-tel" title="Défis">★<i>${nbDefis}</i></button>` : ''}
            ${t ? `<div class="top-tel"><button class="btn sm-theme-tel" id="qz-theme" title="Thème">${theme === 'nuit' ? SOLEIL : LUNE}</button></div>` : ''}
            <div class="z-hud hud">${t ? `<div class="hud-g"></div><div class="hud-d"></div>` : ''}</div>
            <div class="z-defis"></div>
            <div class="z-carte ${L.arrivee ? 'arrivee' : ''}">
                ${!t && q.serie ? htmlTome(q) : ''}
                ${!t && E.bonus ? `<div class="tabs tabs-g sc-cachet" id="qz-defis">${htmlDefisTabs()}</div>` : ''}
                ${!t ? `<div class="tabs tabs-d" id="qz-jokers">${htmlJokers()}</div>` : ''}
                <div class="carte avec-onglet carte-onglet" id="qz-carte">${htmlJauge()}
                    <div class="filigrane">${esc(q.serie)}</div>
                    ${htmlBadges()}
                    ${t ? `<div class="pied pied-tel" id="qz-pied"><div class="pied-g"><div class="jk-bas" id="qz-jk-bas">${htmlJokers()}</div>${ongletsHote}</div>${E.tribune ? '' : `<div class="vies-tab" id="qz-vies">${htmlVies()}</div>`}<span id="qz-effet">${htmlEffet()}</span><span id="qz-sauve" class="qz-sauve"></span></div>`
                        : `<div class="pied" id="qz-pied">${E.equipe && E.camp ? `<div class="camp-bas" style="--cc:${E.camp.c}"><span class="kj">陣</span><b>${esc(E.camp.nom)}</b></div>` : ''}${E.tribune ? '' : `<div class="vies-tab" id="qz-vies">${htmlVies()}</div>`}<span id="qz-effet">${htmlEffet()}</span><span id="qz-sauve" class="qz-sauve"></span></div>`}
                    <p class="question ${q.texte.length > 95 ? 'q-l2' : q.texte.length > 60 ? 'q-l1' : ''}">${esc(q.texte)}</p>
                    <div class="trait"><i></i></div>
                    ${htmlReponses()}
                    ${coteHote}
                </div>
                ${E.spect && !E.tribune ? `<div class="pastille">👁 Tu es spectateur</div>` : ''}
            </div>
            ${t ? '<div class="z-cote" id="qz-cote"></div>' : `<div class="z-cote"><div class="cote-pile"><div class="cote-lat ${E.tribune ? 'tribune' : ''}" id="qz-cote"></div>${E.hote ? `<div class="hote hote-cote"><button class="btn auto-ic ${E.auto ? 'on' : ''}" id="qz-auto" title="Enchaîner les questions automatiquement">${ICONE_AUTO}<em></em></button><button class="btn fort encre" id="qz-suiv"><span>Question suivante ›</span></button></div>` : ''}</div></div>`}
            <div class="z-bas bas">
                <div class="bas-g"><button class="btn" id="qz-quitter">⇠ Quitter</button></div>
                ${E.hote && t ? '<div class="hote"><button class="btn fort" id="qz-suiv">Suivante ›</button></div>' : '<span></span>'}
            </div>
            ${E.erreur ? `<div class="qz-erreur">${esc(E.erreur)}</div>` : ''}`);
        L.structure = cleStructure();
        brancher();
        L.lat = false;
        poserMinuteur();
        appliquer(true);
    }
    // 📕 LE TOME — la série en volume relié, à gauche de la carte. Il vit DANS
    // .z-carte : il lévite, arrive et repart avec elle. Ordinateur seulement.
    function htmlTome(q) {
        return `<div class="tome" aria-hidden="true"><i class="tome-ombre"></i><div class="tome-livre"><div class="quat"></div><div class="tranche"></div><div class="dessus"></div><div class="dos"><i></i><span>${esc(q.serie)}</span></div><div class="cv">${q.jaquette ? `<img src="${esc(q.jaquette)}" alt="">` : `<div class="cv-divers"><img src="/logo-sm.png" alt=""><b>雑</b><span>${esc(q.serie)}</span></div>`}</div></div></div>`;
    }
    function htmlBoutonsHote(cls) {
        return `<button class="${cls}" id="qz-stats" title="Statistiques">${ICONES_HOTE.stats}</button>`
            + (E.preuve ? `<a class="${cls}" id="qz-preuve" href="${esc(E.preuve)}" target="_blank" rel="noopener noreferrer" title="Lien de preuve">${ICONES_HOTE.lien}</a>` : `<button class="${cls}" disabled title="Pas de lien de preuve pour cette question">${ICONES_HOTE.lien}</button>`)
            + `<button class="${cls}" id="qz-signal" title="Signaler">${ICONES_HOTE.signal}</button>`;
    }
    // Ce qui, s'il change, demande de tout redessiner
    function cleStructure() {
        return [E.cle, tel(), theme, E.hote, E.mode, E.equipe, E.spect, E.bonus, E.q.reponses.length, E.camp && E.camp.id, E.moi.pseudo, E.moi.avatar, E.moi.ligne].join('|');
    }

    function brancher() {
        // 📕 Le tome réagit selon le CÔTÉ par où la souris arrive : le bord le
        // plus proche du point d'entrée décide (Adem, 14 déc. 2026).
        const tome = qs('.tome');
        if (tome) tome.onmouseenter = (e) => {
            const r = tome.getBoundingClientRect();
            const d = { gauche: e.clientX - r.left, droite: r.right - e.clientX, haut: e.clientY - r.top, bas: r.bottom - e.clientY };
            const cote = Object.keys(d).reduce((a, b) => (d[b] < d[a] ? b : a));
            tome.classList.remove('par-gauche', 'par-droite', 'par-haut', 'par-bas');
            tome.classList.add('par-' + cote);
        };
        qsa('.rep').forEach((b) => b.onclick = () => {
            const i = +b.dataset.i;
            if (revele() || E.choix >= 0 || E.spect || b.classList.contains('eteinte')) return;
            SFX.choix(i);
            R.repondre && R.repondre(i);
        });
        brancherJokers();
        const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
        on('qz-suiv', () => { if (!E.peutSuivre) return; SFX.suivante(); R.suivante && R.suivante(); });
        on('qz-auto', () => { SFX.clic(); R.auto && R.auto(); });
        on('qz-quitter', () => { SFX.clic(); R.quitter && R.quitter(); });
        on('qz-theme', () => { theme = theme === 'nuit' ? 'papier' : 'nuit'; localStorage.setItem(CLE_THEME, theme); document.documentElement.dataset.qzTheme = theme; SFX.clic(); rendre(); });
        brancherHote();
        on('qz-joueurs', () => ouvrirJoueurs());
        on('qz-defis-tel', () => { const v = ouvrirVoile(`<div class="st-voile" id="qz-df-voile"><div class="st"><header><span class="kj">挑</span><h3>Défis</h3><button class="st-x" data-ferme>✕</button></header><div class="qz-df-corps">${htmlDefisListe()}</div></div></div>`, 'qz-df-voile'); return v; });
    }
    function brancherHote() {
        const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
        on('qz-stats', ouvrirStats);
        on('qz-signal', ouvrirSignal);
        const p = $('qz-preuve'); if (p) p.addEventListener('click', () => SFX.clic());
    }
    function brancherJokers() {
        qsa('.jk').forEach((b) => b.onclick = () => {
            const ty = b.dataset.jk;
            if (revele() || E.spect || !(E.jokers[ty] > 0)) return;
            // Le second ×2 de la question en fait un ×4 : son à part.
            if (ty === 'doublex2' && E.x2) { if (E.x4) return; SFX.x4(); } else SFX.joker(ty);
            R.joker && R.joker(ty);
        });
    }

    // ══════════════════════════════════════════════════════════════
    // LA MISE À JOUR — des classes posées sur ce qui existe déjà, sinon
    // chaque changement rejouerait l'entrée de la carte.
    // ══════════════════════════════════════════════════════════════
    function appliquer(premier) {
        // Le lien de preuve arrive avec la révélation : on ne refait que les boutons de l'hôte.
        const hb = $('cote-hote');
        if (hb && hb.dataset.p !== (E.preuve || '')) {
            if (hb.dataset.p !== undefined) { hb.innerHTML = htmlBoutonsHote(tel() ? 'tab' : 'btn ic'); brancherHote(); }
            hb.dataset.p = E.preuve || '';
        }
        const rv = revele();
        const reps = $('qz-reps');
        if (!reps) return;
        reps.classList.toggle('verrou', E.choix >= 0 || rv || E.spect);
        qsa('.rep').forEach((b) => {
            const i = +b.dataset.i;
            b.classList.toggle('choisie', i === E.choix);
            b.classList.toggle('bon', rv && i === E.bon);
            b.classList.toggle('eteinte', !rv && E.masquees.includes(i));
        });
        racine.classList.toggle('revele', rv);
        // Le minuteur joue sa fin et reste là, calmé, jusqu'à la question suivante
        if (rv && L.min) L.min.finir(premier);
        const ch2 = $('qz-cote-hote') || $('cote-hote');
        if (ch2) { if (rv && !ch2.classList.contains('montre') && !premier) SFX.apparait(); ch2.classList.toggle('montre', rv); }
        const suiv = $('qz-suiv');
        if (suiv) suiv.disabled = !E.peutSuivre;
        const auto = $('qz-auto');
        if (auto) { auto.classList.toggle('on', !!E.auto); const n = auto.querySelector('em'); if (n) n.textContent = E.auto && E.autoCompte ? E.autoCompte : ''; auto.title = E.auto ? 'Auto activé — cliquer pour l’arrêter' : 'Enchaîner les questions automatiquement'; }
        // Jokers, défis, effet actif : de petits morceaux, repeints tels quels
        const jk = $('qz-jokers') || $('qz-jk-bas');
        if (jk) { const h = htmlJokers(); if (jk.dataset.h !== h) { jk.innerHTML = h; jk.dataset.h = h; brancherJokers(); } }
        const df = $('qz-defis');
        if (df) { const h = htmlDefisTabs(); if (df.dataset.h !== h) { df.innerHTML = h; df.dataset.h = h; } }
        peindreJauge();
        const ef = $('qz-effet');
        if (ef) { const h = htmlEffet(); if (ef.dataset.h !== h) { ef.innerHTML = h; ef.dataset.h = h; $('qz-pied') && $('qz-pied').classList.toggle('x2', !!E.x2); } }
        // Le panneau de droite paraît à la révélation et s'en va avec elle
        const cote = $('qz-cote');
        if (rv && cote && !L.lat) {
            cote.innerHTML = htmlLateral(); L.lat = true;
            cote.querySelectorAll('.cp.ouvre').forEach((c) => c.onclick = () => ouvrirJoueurs(+c.dataset.camp));
        }
        if (!rv && cote && L.lat) { cote.innerHTML = ''; L.lat = false; }
        // Les pourcentages
        if (rv) qsa('.rep').forEach((b) => { const v = E.pcts[+b.dataset.i] || 0; b.style.setProperty('--p', v + '%'); b.querySelector('.pct').dataset.v = v; });
        if (!rv) { const v = $('qz-vies'); if (v && !L.anime) { const h = htmlVies(); if (v.dataset.h !== h) { v.innerHTML = h; v.dataset.h = h; } } }
        if ($('qz-jo-voile')) peindreJoueurs();
    }

    // La révélation : ce qui ne se joue qu'une fois, au passage
    function auReveler() {
        const perteCoeur = !points() && L.viesAvant != null && E.vies < L.viesAvant;
        L.perdue = perteCoeur ? E.vies : -1;
        const delta = points() && L.pointsAvant != null ? E.points - L.pointsAvant : 0;
        const vies = $('qz-vies');
        if (vies) { vies.innerHTML = points() && delta > 0 ? `<div class="score"><b>${fmt(L.pointsAvant)}</b>${ETOILE_PTS}</div>` : htmlVies(); vies.dataset.h = ''; }
        const bon = E.spect && E.choix < 0 && !perteCoeur ? null : E.choix === E.bon;
        const P = E.placement, monte = !E.equipe && P && P.rang && P.avant && P.avant !== P.rang ? P.rang < P.avant : null;
        SFX.revele(bon, perteCoeur, monte);
        compterPct();
        if (delta > 0) animerGain(delta);
        if (E.sauve && !perteCoeur) bouclierSauve();
    }
    // 🛡️ Le bouclier vient de garder une vie. Le sceau 盾 — parti avec l'effet
    // à la révélation — revient se plaquer à côté des cœurs, encaisse, se fend
    // en deux et tombe ; le dernier cœur plein rebondit dans l'or. Tout se joue
    // là où l'on compte ses vies, rien ne passe sur la carte.
    // ⚠️ Dans `#qz-sauve` et pas `#qz-effet` : celui-ci est réécrit dès que
    // htmlEffet() change, et il vient justement de se vider.
    function bouclierSauve() {
        const hote = $('qz-sauve');
        if (!hote) return;
        const sceau = '<span class="rayons"></span><span class="etoile"></span><b>盾</b>';
        hote.innerHTML = `<div class="bc-sauve"><div class="x2-actif bouclier-actif bc-m g">${sceau}</div><div class="x2-actif bouclier-actif bc-m d">${sceau}</div><i class="bc-fente"></i></div>`;
        setTimeout(() => SFX.sauve(), 120);
        const coeurs = [...document.querySelectorAll('#qz-vies .vies > i:not(.off)')];
        const c = coeurs[coeurs.length - 1];
        if (c) { setTimeout(() => c.classList.add('garde'), 760); setTimeout(() => c.classList.remove('garde'), 1500); }
        setTimeout(() => { if (hote.firstChild) hote.innerHTML = ''; }, 1900);
    }
    // Les pourcentages défilent de zéro jusqu'à leur valeur, en même temps que
    // les barres se remplissent : le chiffre et la barre arrivent ensemble.
    function compterPct() {
        const els = qsa('.rep .pct').map((e) => [e, +e.dataset.v]);
        const t0 = performance.now();
        const pas = (t) => {
            const u = Math.min(1, Math.max(0, (t - t0 - 150) / 750)), e = 1 - Math.pow(1 - u, 3);
            els.forEach(([el, v]) => el.textContent = Math.round(v * e) + '%');
            if (u < 1 && racine) requestAnimationFrame(pas);
        };
        requestAnimationFrame(pas);
    }
    // ── Le gain : des pièces jaillissent de la bonne réponse jusqu'au score ──
    function animerGain(delta) {
        const box = $('qz-vies'), b = box && box.querySelector('.score b');
        if (!b) return;
        const fin = E.points, debut = fin - delta;
        // ×2 : des étoiles BLEUES qui scintillent, plus nombreuses, un son à part,
        // et le total qui s'allume en bleu à l'arrivée.
        const double = !!E.x2, quad = !!E.x4;
        // ×4 : la même chose en VIOLET, plus d'étoiles, d'autres sons, et le
        // total qui tremble plus fort à chaque arrivée.
        const cl = quad ? 'x4-gain' : 'x2-gain';
        L.anime = true;
        b.textContent = fmt(debut);
        const gonfler = () => { box.classList.remove('gonfle'); void box.offsetWidth; box.classList.add('gonfle'); if (double) box.classList.add(cl); };
        if (double) { box.classList.remove(cl); setTimeout(() => (quad ? SFX.envolX4 : SFX.envolX2)(), 280); setTimeout(() => box.classList.remove(cl), quad ? 2600 : 2200); }
        setTimeout(() => {
            const t0 = performance.now();
            const pas = (t) => {
                const u = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - u, 3);
                b.textContent = fmt(Math.round((debut + delta * e) / 10) * 10);
                if (u < 1) requestAnimationFrame(pas); else { b.textContent = fmt(fin); L.anime = false; gonfler(); }
            };
            requestAnimationFrame(pas);
        }, 700);
        const sc = racine.getBoundingClientRect(), cible = b.getBoundingClientRect();
        const cx = cible.left - sc.left + cible.width / 2, cy = cible.top - sc.top + cible.height / 2;
        const rep = qs('.rep.bon'), r = (rep || b).getBoundingClientRect();
        const ox = r.left - sc.left + r.width * .8, oy = r.top - sc.top + r.height / 2;
        for (let k = 0, n = quad ? 16 : double ? 12 : 8; k < n; k++) {
            const el = document.createElement('div');
            el.className = 'gain-piece' + (quad ? ' x2 x4' : double ? ' x2' : ''); el.innerHTML = quad ? PIECE_X4 : double ? PIECE_X2 : PIECE;
            el.style.left = ox + 'px'; el.style.top = oy + 'px';
            racine.appendChild(el);
            const dx = cx - ox, dy = cy - oy, sx = (Math.random() - .5) * 140, sy = -60 - Math.random() * 90;
            const a = el.animate([
                { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
                { transform: `translate(calc(-50% + ${sx}px), calc(-50% + ${sy}px)) scale(1.1)`, opacity: 1, offset: .35 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 1 },
            ], { duration: 720, delay: 300 + k * 55, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' });
            a.onfinish = () => {
                el.remove(); gonfler();
                if (!double) return SFX.piece(k);
                if (quad) { SFX.pieceX4(k); b.classList.remove('x4-choc'); void b.offsetWidth; b.classList.add('x4-choc'); }
                else SFX.pieceX2(k);
                // Trois éclats qui scintillent là où l'étoile s'est posée.
                for (let j = 0; j < 3; j++) {
                    const e2 = document.createElement('i');
                    e2.className = 'gain-eclat' + (quad ? ' x4' : '');
                    e2.style.left = (cx + (Math.random() - .5) * 46) + 'px'; e2.style.top = (cy + (Math.random() - .5) * 30) + 'px';
                    e2.style.animationDelay = (j * 70) + 'ms';
                    racine.appendChild(e2);
                    setTimeout(() => e2.remove(), 900);
                }
            };
        }
    }

    // ══════════════════════════════════════════════════════════════
    // LE CHRONO — un des trois minuteurs de quiz-minuteurs.js, choisi par le
    // serveur pour toute la partie (`E.decor`). Sans lui (les bancs), on tire ici,
    // et le tirage est retenu sous la clef de la question.
    // ══════════════════════════════════════════════════════════════
    function poserMinuteur() {
        const voulu = (E.decor || {}).minuteur;
        if (QuizMinuteurs.NOMS.includes(voulu)) L.minNom = voulu;
        else if (L.minCle !== E.cle) { L.minCle = E.cle; L.minNom = QuizMinuteurs.tirer(); }
        L.min = QuizMinuteurs.poser($('qz-carte'), L.minNom, Math.max(1, E.duree));
        if (E.finA && !revele()) L.min.maj(resteSec());
    }
    const resteSec = () => Math.max(0, Math.min(E.duree, (E.finA - Date.now()) / 1000));
    function boucle() {
        L.boucle = 0;
        if (!racine || !E) return;
        // L'écran a quitté la page (fin de partie, sortie du salon) : on s'arrête
        if (!racine.isConnected) { demonter(); return; }
        if (E.phase === 'question' && E.finA) {
            const reste = resteSec(), sec = Math.ceil(reste);
            if (L.min) { L.min.maj(reste); if (reste <= 0) L.min.finir(); }
            if (sec !== L.derniereSec) {
                if (L.derniereSec >= 0 && sec > 0 && sec <= 5) SFX.tic(sec <= 3);
                L.derniereSec = sec;
            }
        }
        L.boucle = requestAnimationFrame(boucle);
    }

    // ══════════════════════════════════════════════════════════════
    // LES VOILES — statistiques, signalement, joueurs, défis
    // ══════════════════════════════════════════════════════════════
    function ouvrirVoile(html, id) {
        if ($(id) || !racine) return null;
        racine.insertAdjacentHTML('beforeend', html);
        SFX.panneau(true);
        const voile = $(id);
        const fermer = () => { if (!voile.isConnected) return; SFX.panneau(false); voile.classList.add('part'); setTimeout(() => voile.remove(), 220); removeEventListener('keydown', echap); };
        const echap = (e) => { if (e.key === 'Escape') fermer(); };
        voile.onclick = (e) => { if (e.target === voile) fermer(); };
        voile.querySelectorAll('[data-ferme]').forEach((b) => b.onclick = fermer);
        addEventListener('keydown', echap);
        return { voile, fermer };
    }
    function fermerVoiles() { qsa('.st-voile').forEach((v) => v.remove()); }

    // ── Les statistiques de la question (hôte) ──
    function htmlStats() {
        const q = E.q, n = q.reponses.length, js = E.joueurs;
        const ontRep = js.filter((j) => j.choix >= 0), justes = js.filter((j) => j.ok);
        const bonP = js.length ? Math.round(justes.length / js.length * 100) : 0;
        const temps = ontRep.map((j) => j.ms).filter((x) => x > 0);
        const moyS = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length / 1000 : 0;
        const duree = Math.max(1, E.duree);
        const HISTO = new Array(10).fill(0);
        temps.forEach((ms) => { HISTO[Math.min(9, Math.floor(ms / 1000 / duree * 10))]++; });
        const hMax = Math.max(1, ...HISTO);
        const repart = Array.from({ length: n }, (_, i) => `<div class="st-rp ${i === E.bon ? 'bon' : ''}" style="--c: var(--c${i}); --p:${E.pcts[i] || 0}%; --k:${i}">
            <span class="mk">${REPERES[i]}</span><b>${esc(q.reponses[i])}</b><i></i><em>${E.pcts[i] || 0}%</em></div>`).join('');
        const rapides = justes.filter((j) => j.ms > 0).sort((a, b) => a.ms - b.ms).slice(0, 3).map((j, k) => `<div class="st-rap" style="--k:${k}">
            <span class="med m${k}">${k + 1}</span><img src="${esc(j.a)}" alt=""><b>${esc(j.n)}${sceauVip(j)}</b><em>${(j.ms / 1000).toFixed(1).replace('.', ',')} s</em></div>`).join('') || '<p class="st-vide">Personne n\'a trouvé.</p>';
        const histo = HISTO.map((h, k) => `<i style="--h:${Math.round(h / hMax * 100)}%; --k:${k}"></i>`).join('');
        return `<div class="st-voile" id="qz-st-voile"><div class="st" role="dialog" aria-label="Statistiques de la question">
            <header><span class="kj">統</span><h3>Statistiques</h3><span class="st-q">${q.departage ? 'Départage' : 'Question ' + q.num}</span><button class="st-x" data-ferme title="Fermer">✕</button></header>
            <p class="st-enonce">${esc(q.texte)}</p>
            <div class="st-tuiles">
                <div class="st-t"><div class="st-anneau" style="--p:${bonP}"><b>${bonP}<small>%</small></b></div><span>de bonnes réponses</span></div>
                <div class="st-t"><b class="st-gros">${moyS.toFixed(1).replace('.', ',')}<small>s</small></b><span>temps moyen</span></div>
                <div class="st-t"><b class="st-gros">${ontRep.length}<small>/${js.length}</small></b><span>ont répondu</span></div>
            </div>
            <div class="st-grille st-trois">
                <section><h4>Répartition</h4>${repart}</section>
                <section><h4>Temps de réponse</h4><div class="st-histo">${histo}${temps.length ? `<span class="st-moy" style="--x:${Math.min(100, moyS / duree * 100)}%"><em>moy.</em></span>` : ''}</div><div class="st-axe"><span>0 s</span><span>${Math.round(duree / 2)} s</span><span>${duree} s</span></div></section>
                <section><h4>Les plus rapides</h4>${rapides}</section>
            </div>
        </div></div>`;
    }
    function ouvrirStats() { if (revele()) ouvrirVoile(htmlStats(), 'qz-st-voile'); }

    // ── Le signalement (hôte) ──
    const ICONES_MOTIF = ['▲', '▼', '✎', '⇄', '¶', '⚠', '⛓'];
    function ouvrirSignal() {
        const q = E.q, motifs = E.motifs || [];
        const bonne = E.bon >= 0 ? q.reponses[E.bon] : '';
        const html = `<div class="st-voile" id="qz-sg-voile"><div class="st sg"><header><span class="kj">報</span><h3>Signaler</h3><button class="st-x" data-ferme>✕</button></header>
            <div class="sg-corps">
                <div class="sg-q"><span class="sg-tag">${esc(q.serie)} · ${NOM_DIFF[q.diff] || esc(q.diff)}</span><p>${esc(q.texte)}</p>${bonne ? `<small>Bonne réponse : <b>${esc(bonne)}</b></small>` : ''}</div>
                <h4>Qu'est-ce qui ne va pas ?</h4>
                <div class="sg-motifs">${motifs.map((m, k) => `<button class="sg-m" style="--k:${k}" data-m="${k}"><span class="ic">${ICONES_MOTIF[k] || '•'}</span><span class="l">${esc(m.l)}</span><span class="ck"></span></button>`).join('')}</div>
                <textarea class="sg-note" placeholder="Une précision ? (facultatif)" rows="2" maxlength="300"></textarea>
                <p class="sg-err" id="qz-sg-err" hidden>L'envoi a échoué, réessaie.</p>
                <div class="sg-bas"><button class="btn" data-ferme>Annuler</button><button class="btn fort" id="qz-sg-envoi" disabled>Signaler <em id="qz-sg-n"></em></button></div>
            </div></div></div>`;
        const v = ouvrirVoile(html, 'qz-sg-voile');
        if (!v) return;
        const envoi = $('qz-sg-envoi'), choisis = new Set();
        v.voile.querySelectorAll('.sg-m').forEach((b) => b.onclick = () => {
            const k = +b.dataset.m;
            choisis.has(k) ? choisis.delete(k) : choisis.add(k);
            b.classList.toggle('on', choisis.has(k));
            SFX.clic();
            envoi.disabled = !choisis.size;
            $('qz-sg-n').textContent = choisis.size ? `· ${choisis.size}` : '';
        });
        envoi.onclick = async () => {
            envoi.disabled = true; envoi.textContent = 'Envoi…';
            const note = v.voile.querySelector('.sg-note').value.trim();
            try {
                await R.signaler([...choisis].sort().map((k) => motifs[k].v), note);
                v.voile.querySelector('.sg').insertAdjacentHTML('beforeend', '<div class="sg-tampon"><b>報</b><span>Signalé</span></div>');
                SFX.tampon();
                setTimeout(v.fermer, 1100);
            } catch (e) {
                $('qz-sg-err').hidden = false;
                envoi.disabled = false; envoi.innerHTML = 'Signaler <em id="qz-sg-n"></em>';
            }
        };
    }

    // ── Les joueurs, un camp à la fois (hôte) ──
    // Ce qu'il a fait sur CETTE question : sa réponse, son temps, ce qu'elle lui a valu.
    function coeursMini(v) { return `<span class="val cv">${Array.from({ length: E.viesMax }, (_, k) => `<i class="${k < v ? 'on' : ''}">${MINI_COEUR}</i>`).join('')}</span>`; }
    function ligneJoueur(j, rg) {
        const rv = revele(), q = E.q, mort = !points() && j.vies <= 0 && !(rv && j.perdu);
        const reponse = mort ? '<span class="jo-rien">Éliminé</span>'
            : j.choix < 0 ? `<span class="jo-rien">${rv ? 'Pas de réponse' : 'Réfléchit…'}</span>`
            : `<span class="jo-rep ${rv ? (j.ok ? 'bon' : 'faux') : ''}" style="--c: var(--c${j.choix})"><i>${REPERES[j.choix]}</i>${esc(q.reponses[j.choix] || '')}</span>${j.ms > 0 ? `<em class="jo-t">${(j.ms / 1000).toFixed(1).replace('.', ',')} s</em>` : ''}`;
        // Ni gain (« −1 ♥ », « +x ») ni pastille ✓ / ✗ en bout de ligne : la
        // réponse sous le pseudo, en vert ou en rouge, le dit déjà.
        const val = points() ? `<b class="val">${fmt(j.pts)}</b>` : coeursMini(j.vies);
        return `<div class="jo-l ${mort ? 'elim' : ''}" style="--k:${rg}"><span class="rg">${rg + 1}</span><img src="${esc(j.a)}" alt=""><div class="id"><b>${esc(j.n)}${sceauVip(j)}</b><div class="jo-q">${reponse}</div></div><div class="jo-v">${val}</div></div>`;
    }
    function htmlJoueursCorps() {
        const tri = (a, b) => points() ? b.pts - a.pts : b.vies - a.vies || b.pts - a.pts;
        const rv = revele();
        // Plus de ligne « x joueurs · x justes · x en vie » : la liste se lit d'elle-même.
        if (!E.equipe) return `<div class="jo-liste">${E.joueurs.slice().sort(tri).map(ligneJoueur).join('')}</div>`;
        if (L.joCamp == null || !E.camps.some((c) => c.id === L.joCamp)) L.joCamp = E.camps[0] && E.camps[0].id;
        const c = E.camps.find((x) => x.id === L.joCamp), membres = E.joueurs.filter((j) => j.camp === L.joCamp).sort(tri);
        const onglets = `<nav class="jo-onglets">${E.camps.map((x) => `<button class="${x.id === L.joCamp ? 'on' : ''}" data-camp="${x.id}" style="--cc:${x.c}"><span class="lt">${esc(x.lettre)}</span>${esc(x.nom)}</button>`).join('')}</nav>`;
        const tete = points() ? `<div class="jo-resume"><em class="sc">${fmt(c.score)}${ETOILE_PTS}</em></div>` : '';
        return onglets + `<section class="jo-camp" style="--cc:${c.c}">${tete}${membres.map(ligneJoueur).join('')}</section>`;
    }
    function brancherOnglets() { qsa('.jo-onglets button').forEach((b) => b.onclick = () => { L.joCamp = +b.dataset.camp; SFX.clic(); peindreJoueurs(); }); }
    function peindreJoueurs() { const c = $('qz-jo-corps'); if (c) { c.innerHTML = htmlJoueursCorps(); brancherOnglets(); } }
    function ouvrirJoueurs(camp) {
        if (typeof camp === 'number') L.joCamp = camp;
        const q = E.q;
        const html = `<div class="st-voile" id="qz-jo-voile"><div class="st jo"><header><span class="kj">隊</span><h3>Joueurs</h3><small>${q.departage ? 'Départage' : `Question ${q.num}${q.total ? ' / ' + q.total : ''}`}</small><button class="st-x" data-ferme>✕</button></header><div class="jo-corps" id="qz-jo-corps">${htmlJoueursCorps()}</div></div></div>`;
        if (ouvrirVoile(html, 'qz-jo-voile')) brancherOnglets();
    }

    // ══════════════════════════════════════════════════════════════
    // L'ENTRÉE — app.js appelle maj() à chaque changement de son état
    // ══════════════════════════════════════════════════════════════
    function maj(etat, el, rappels) {
        // Pas d'état : l'hôte vient de passer à la suite, la question
        // suivante est en route. On garde l'écran, et la carte sort.
        if (!etat) {
            const zc = qs('.z-carte');
            if (zc && E && E.phase === 'revele') zc.classList.add('sortie');
            return;
        }
        if (!el) return;
        R = rappels || R;
        const nouvelleRacine = el !== racine || !el.firstElementChild;
        if (nouvelleRacine) L.ne = performance.now();
        const avant = E;
        E = etat;
        racine = el;
        const nouvelleQuestion = !avant || avant.cle !== etat.cle;
        // Même question qui revient après un « suivante » refusé : la carte, partie sur
        // la sortie, doit revenir — sinon l'écran reste vide jusqu'au clic suivant.
        if (!nouvelleQuestion) { const zc = qs('.z-carte'); if (zc) zc.classList.remove('sortie'); }
        if (nouvelleQuestion) {
            // Les valeurs d'avant la question servent à animer la révélation
            L.viesAvant = etat.vies; L.pointsAvant = etat.points; L.perdue = -1;
            L.derniereSec = -1; L.anime = false;
            L.arrivee = !!avant && !nouvelleRacine;
            fermerVoiles();
        }
        if (nouvelleRacine || nouvelleQuestion || L.structure !== cleStructure()) {
            rendre();
            if (!nouvelleQuestion) sansEntree();
        }
        else appliquer(false);
        // Après les deux chemins : un rendu complet doit AUSSI relever les défis
        // faits, sinon le premier `appliquer` prendrait un défi neuf pour l'état initial.
        celebrerDefis();
        celebrerJokers();
        L.arrivee = false;
        if (etat.phase === 'revele' && L.phase !== 'revele' && !nouvelleRacine) auReveler();
        else if (etat.phase === 'revele' && L.phase !== 'revele') compterPct();
        if (etat.phase !== 'revele') { L.viesAvant = etat.vies; L.pointsAvant = etat.points; }
        L.phase = etat.phase;
        L.cle = etat.cle;
        if (!L.boucle) L.boucle = requestAnimationFrame(boucle);
    }
    // Les animations d'ENTRÉE (carte, tome, onglets). Celles du panneau de
    // résultat n'y sont pas : elles appartiennent à la révélation.
    const ENTREES = new Set(['qz-carteEntre', 'qz-tomeEntre', 'qz-carteArrive', 'qz-ongletSort', 'qz-qPop']);
    function sansEntree() {
        if (!racine || !racine.getAnimations) return;
        for (const a of racine.getAnimations({ subtree: true })) {
            if (ENTREES.has(a.animationName)) { try { a.finish(); } catch (e) { /* infinie */ } }
        }
    }
    function demonter() {
        if (L.boucle) cancelAnimationFrame(L.boucle);
        L.boucle = 0; L.cle = null; L.phase = null; L.structure = ''; L.min = null; L.minCle = null; L.fondCle = null;
        E = null; racine = null;
    }
    return { maj, demonter };
})();
