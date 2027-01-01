// ════════════════════════════════════════════════════════════════
// 🔊 LE SON — le moteur du prototype, a l identique
// ════════════════════════════════════════════════════════════════
//
// ⚠️ CE FICHIER EST PARTAGE, ET C EST TOUT SON INTERET. Il vivait dans
// app.js, donc seul l accueil avait du son : le classement, qui est une
// PAGE A PART, cliquait en silence. Le copier la-bas aurait fait deux
// moteurs — et surtout deux preferences de sourdine, puisque
// l interrupteur vit dans `localStorage`. On aurait coupe le son d un
// cote sans le couper de l autre.
//
// ⚠️ IL SE CHARGE AVANT app.js, qui s en sert des sa premiere ligne de
// gestionnaire. `const Son` est une liaison globale de script : elle est
// visible des fichiers charges APRES, jamais avant.
//
// ℹ️ Ce fichier ne pose AUCUN ecouteur : chaque page declare la liste de
// ce qui sonne chez elle (voir `SONNENT` dans app.js, et le bloc du meme
// nom dans classement.html). Le son appartient aux endroits ou l on
// CHOISIT, pas a ceux ou l on joue — une liste commune aurait fini par
// faire claquer une grille de quiz.
// ⚠️ AUCUN FICHIER AUDIO : tout est synthetise. Un clic, c est un bruit
// blanc tres court passe dans un filtre en cloche (le « tac » du
// plastique) plus une sinusoide grave qui tombe (le poids). Deux
// oscillateurs valent mieux qu un .mp3 de 8 Ko ici : rien a telecharger,
// rien a mettre en cache, rien qui arrive en retard au premier clic.
//
// ⚠️ LE CONTEXTE S OUVRE AU PREMIER SIGNE DE VIE, PAS AU CHARGEMENT NI
// AU PREMIER CLIC. Un AudioContext cree avant le moindre geste naît
// « suspended » et Chrome le signale en console a chaque chargement ;
// cree au premier clic, il arrive trop tard pour CE clic-la. On l ouvre
// donc au premier mouvement de souris, toucher ou appui touche — des
// secondes avant qu on clique quoi que ce soit — et le `resume()` du
// clic trouve un contexte deja pret. Voir le gros bloc `ouvrir`.
//
// ⚠️ ET LE SON A UN INTERRUPTEUR QUI SURVIT AU RECHARGEMENT. Un site qui
// se met a faire du bruit sans qu on l ait demande, et qu on ne peut pas
// taire, se ferme. La preference vit dans localStorage ; par defaut le
// son est allume, parce qu un reglage que personne ne trouve equivaut a
// ne pas l avoir fait.
const Son = (() => {
    let ctx = null;
    let enRoute = false;
    let enAttente = null;
    let actif = localStorage.getItem('sm-son') !== '0';

    // ════════════════════════════════════════════════════════════════
    // ⚠️ `new AudioContext()` BLOQUE LE FIL PRINCIPAL, ET IL FAUT LE
    // SAVOIR. Le systeme ouvre un peripherique audio, et tant qu il ne
    // repond pas, la page est figee. Mesure en Chrome sans carte son :
    // 588 ms. Sur une machine normale c est bien moins — mais « bien
    // moins » n est pas « rien » : un casque Bluetooth endormi, un
    // peripherique par defaut absent, et on repaye la facture. Et on la
    // paierait au PIRE moment possible, puisque le contexte s ouvre au
    // premier clic : celui qui doit justement lancer la transition.
    //
    // Le contexte s ouvre donc dans la tache SUIVANTE, et le
    // gestionnaire de clic rend la main tout de suite.
    //
    // ⚠️ C est ce blocage qui faisait echouer les mesures en headless :
    // les 588 ms repoussaient les minuteries de la frappe, et l ecran
    // n avait pas encore change quand on le photographiait. Le defaut
    // etait dans le code, pas dans l outil de mesure.
    //
    // ════════════════════════════════════════════════════════════════
    // ⚠️⚠️ « LE PREMIER CLIC EST MUET » ETAIT UNE CONSEQUENCE ASSUMEE.
    // ELLE NE L EST PLUS — ca s entendait.
    // ════════════════════════════════════════════════════════════════
    // Le raisonnement ci-dessus tient toujours : on ne bloque pas le fil
    // sur le clic. Mais il reglait le probleme en sacrifiant le son, et
    // deux choses le reglent sans rien sacrifier :
    //
    //   1. ON OUVRE AVANT LE CLIC. Creer un AudioContext ne demande
    //      AUCUN geste — il naît seulement « suspended », et c est
    //      `resume()` qui, lui, en exige un. On l ouvre donc au premier
    //      signe de vie (la souris qui bouge, un doigt qui touche, une
    //      touche du clavier), c est-a-dire des secondes avant le
    //      premier clic sur un ordinateur. Le `resume()` du premier clic
    //      trouve alors un contexte deja pret.
    //   2. ET SI LE CLIC ARRIVE QUAND MEME LE PREMIER — c est le cas sur
    //      telephone, ou `touchstart` et le clic sont le meme geste — le
    //      son demande est MIS DE COTE et joue des que le contexte
    //      existe, une tache plus tard. Au-dela de 400 ms on l abandonne :
    //      un clic qui sonne apres coup s entend comme un bug, pas comme
    //      un retard.
    // ════════════════════════════════════════════════════════════════

    // Un coup de souffle a vide des l ouverture : le peripherique audio
    // demarre pour de bon (le systeme n alloue le flux qu au premier
    // son), et le premier son AUDIBLE ne paie plus ce reveil.
    function chauffer() {
        try {
            const b = ctx.createBuffer(1, 1, ctx.sampleRate);
            const s = ctx.createBufferSource(); s.buffer = b;
            const g = ctx.createGain(); g.gain.value = 0;
            s.connect(g); g.connect(ctx.destination); s.start();
        } catch (e) { /* rien a sauver : le prochain son essaiera */ }
    }

    // `rejouer` : ce que l appelant voulait entendre. On le rappelle des
    // que le contexte est la, si c est encore d actualite.
    function ouvrir(rejouer) {
        if (ctx) return ctx;
        if (rejouer) enAttente = { jouer: rejouer, quand: Date.now() };
        if (enRoute) return null;
        enRoute = true;
        setTimeout(() => {
            // Un navigateur sans Web Audio, ou qui refuse le contexte, ne
            // doit pas faire tomber le reste avec lui : on se tait, c est tout.
            try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
            catch (e) { actif = false; return; }
            chauffer();
            const a = enAttente;
            enAttente = null;
            if (a && Date.now() - a.quand < 400) { try { a.jouer(); } catch (e) {} }
        }, 0);
        return null;
    }

    // ⚠️ ON OUVRE AU PREMIER SIGNE DE VIE, PAS AU CHARGEMENT. Un contexte
    // cree des l analyse du script naît suspendu et Chrome le signale en
    // console a chaque page ; cree au premier mouvement, il est deja la
    // quand le premier clic tombe. `pointermove` suffit sur un
    // ordinateur — on bouge la souris bien avant de cliquer ; `touchstart`
    // et `keydown` couvrent le reste.
    // ⚠️ EN CAPTURE ET `passive` : on passe avant les gestionnaires de la
    // page, et on ne retarde jamais un defilement.
    const EVEILS = ['pointermove', 'pointerdown', 'touchstart', 'keydown'];
    function eveiller() {
        EVEILS.forEach((e) => window.removeEventListener(e, eveiller, true));
        ouvrir();
    }
    EVEILS.forEach((e) => window.addEventListener(e, eveiller, { capture: true, passive: true }));

    // ⚠️ LE SEUL POINT D ENTREE DES SEPT SONS. Il ouvre le contexte s il
    // le faut, met le son de cote quand il n est pas encore la, et
    // reveille un contexte suspendu. Chacun lui passe DE QUOI SE
    // REJOUER — un son compose (la frappe, la casse) se repasse lui-meme
    // en entier, jamais ses morceaux : deux morceaux mis de cote l un
    // apres l autre, et le second ecrase le premier.
    function pret(rejouer) {
        const c = ouvrir(rejouer);
        if (!c) return null;
        if (c.state === 'suspended') c.resume();
        return c;
    }

    function clic(op = {}) {
        if (!actif) return;
        const { gain = 0.16, couleur = 2600, poids = 180, duree = 0.042, dans = 0 } = op;
        const c = pret(() => clic(op));
        if (!c) return;
        const t = c.currentTime + dans;

        const n = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.4);
        const src = c.createBufferSource(); src.buffer = n;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = couleur; bp.Q.value = 1.6;
        const g1 = c.createGain(); g1.gain.setValueAtTime(gain, t);
        src.connect(bp); bp.connect(g1); g1.connect(c.destination);
        src.start(t); src.stop(t + duree);

        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(poids, t);
        o.frequency.exponentialRampToValueAtTime(poids * 0.45, t + 0.05);
        const g2 = c.createGain();
        g2.gain.setValueAtTime(gain * 0.38, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(g2); g2.connect(c.destination);
        o.start(t); o.stop(t + 0.08);
    }

    function souffle(op = {}) {
        if (!actif) return;
        const { de = 4200, vers = 700, duree = 0.42, gain = 0.1, q = 2.4 } = op;
        const c = pret(() => souffle(op));
        if (!c) return;
        const t = c.currentTime;
        const n = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.4);
        const src = c.createBufferSource(); src.buffer = n;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
        bp.frequency.setValueAtTime(de, t);
        bp.frequency.exponentialRampToValueAtTime(vers, t + duree * 0.95);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
        src.connect(bp); bp.connect(g); g.connect(c.destination);
        src.start(t); src.stop(t + duree + 0.01);
    }

    function impact(op = {}) {
        if (!actif) return;
        const { dans = 0, gain = 0.3, de = 150, vers = 42 } = op;
        const c = pret(() => impact(op));
        if (!c) return;
        const t = c.currentTime + dans;
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(de, t);
        o.frequency.exponentialRampToValueAtTime(vers, t + 0.22);
        const g = c.createGain();
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.31);
    }

    // La frappe : un souffle court et aigu (la lame qui passe), puis le
    // coup grave quand les deux moities se referment. Le 0,31 s n est pas
    // rond par hasard — c est le moment ou elles se touchent.
    const frappe = () => {
        if (!actif) return;
        if (!pret(frappe)) return;
        souffle({ de: 7000, vers: 1400, duree: 0.2, gain: 0.13, q: 4 });
        impact({ dans: 0.31 });
    };

    // 💥 LA CASSE — une serie qui tombe.
    //
    // ⚠️ IL EST SYNTHETISE, ET C EST LE POINT. Le Rush empruntait
    // « wrong.mp3 » a BombAnime pour casser une serie : le meme claquement
    // disait « tu t es trompe de personnage » dans un mode et « tu viens de
    // perdre douze portraits » dans l autre, et le second est bien plus
    // grave que le premier. Ici le son lui appartient.
    //
    // Trois couches, et chacune dit une partie de la chose :
    //   • un souffle qui DESCEND vite et large — la chute ;
    //   • un eclat de bruit filtre haut, tres court — le verre ;
    //   • et un coup grave decale, qui ferme. C est lui qui fait qu on
    //     sent le poids de ce qu on vient de perdre.
    const casse = () => {
        if (!actif) return;
        const c = pret(casse);
        if (!c) return;
        souffle({ de: 2600, vers: 120, duree: 0.34, gain: 0.13, q: 1.1 });
        const t = c.currentTime;
        // L eclat : du bruit blanc coupe tres court, passe-haut, qui
        // claque par-dessus le souffle sans le masquer.
        const duree = 0.09;
        const n = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
        const src = c.createBufferSource(); src.buffer = n;
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
        const g = c.createGain(); g.gain.setValueAtTime(0.16, t);
        src.connect(hp); hp.connect(g); g.connect(c.destination);
        src.start(t); src.stop(t + duree);
        impact({ dans: 0.06, gain: 0.26, de: 180, vers: 34 });
    };

    // ⚠️ DEUX NOTES, UNE QUARTE, ET RIEN DE PLUS — le son du passage de
    // tour. Il ne s agit pas d annoncer un evenement, il s agit de faire
    // tourner la tete vers la zone qui vient de s allumer : un accord
    // plus gros que son image s entend comme une erreur. Et le camp
    // s entend, Rouge une tierce sous Bleue, ce qui donne au tour une
    // couleur sonore sans qu on l explique.
    function tour(grave) {
        if (!actif) return;
        const c = pret(() => tour(grave));
        if (!c) return;
        const base = grave ? 294 : 349;
        [[base, 0, 0.13, 0.075], [base * 4 / 3, 0.085, 0.3, 0.055]].forEach(([f, dans, duree, gain]) => {
            const t = c.currentTime + dans;
            const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
            const g = c.createGain();
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(gain, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
            o.connect(g); g.connect(c.destination);
            o.start(t); o.stop(t + duree + 0.02);
        });
    }

    // ⚠️ L INDICE SONNE PLUS GROS QUE LE PASSAGE DE TOUR, et c est
    // voulu : le tour qui change est un etat que la couleur des rangs
    // donne en permanence, le mot de l espion n existe nulle part avant
    // d etre prononce et quatre personnes l attendent depuis une
    // minute. Un souffle qui descend, un accord qui s ouvre, et une
    // note plus haute au moment ou le mot part se ranger en bas —
    // trois temps pour un geste qui en a trois.
    function indice() {
        if (!actif) return;
        const c = pret(indice);
        if (!c) return;
        souffle({ de: 2600, vers: 600, duree: 0.3, gain: 0.07, q: 1.2 });
        [[262, 0.05, 0.55, 0.095, 'sine'], [392, 0.11, 0.45, 0.065, 'triangle'],
         [784, 0.62, 0.3, 0.045, 'sine']].forEach(([f, dans, duree, gain, type]) => {
            const t = c.currentTime + dans;
            const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
            const g = c.createGain();
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(gain, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
            o.connect(g); g.connect(c.destination);
            o.start(t); o.stop(t + duree + 0.02);
        });
    }

    // 🫧 LE « POP » ET LE BOIS — les pavés de l'accueil, refonte du
    // 5 décembre 2026. Choisis par Adem sur maquette : au clic, le pop
    // d'une bulle (une sinusoïde qui MONTE, plus un grain de bruit) ; au
    // survol, un tic de bois très bas, presque une texture. Le survol
    // doit rester en dessous du clic — sinon promener la souris sur
    // l'accueil devient un xylophone.
    function pop() {
        if (!actif) return;
        const c = pret(pop);
        if (!c) return;
        const t = c.currentTime;
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(380, t);
        o.frequency.exponentialRampToValueAtTime(1250, t + 0.07);
        const g = c.createGain();
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.09);
        const duree = 0.02;
        const n = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = c.createBufferSource(); src.buffer = n;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 2;
        const g2 = c.createGain(); g2.gain.value = 0.11;
        src.connect(bp); bp.connect(g2); g2.connect(c.destination);
        src.start(t); src.stop(t + duree);
    }
    // 装 ÉQUIPER (17 déc. 2026) — un objet qu'on enfile dans les préférences :
    // un coup sourd (le tampon), un claquement métallique, puis deux notes
    // claires qui montent. Composé : il se rejoue EN ENTIER, jamais par morceaux.
    function equipe() {
        if (!actif) return;
        const c = pret(equipe);
        if (!c) return;
        clic({ gain: 0.2, couleur: 4200, poids: 150, duree: 0.05 });
        const t0 = c.currentTime;
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(160, t0);
        o.frequency.exponentialRampToValueAtTime(55, t0 + 0.16);
        const g = c.createGain();
        g.gain.setValueAtTime(0.32, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.connect(g); g.connect(c.destination);
        o.start(t0); o.stop(t0 + 0.22);
        [[1318, 0.06, 0.35, 0.05, 'triangle'], [1760, 0.13, 0.5, 0.045, 'sine'],
         [2637, 0.13, 0.4, 0.018, 'sine']].forEach(([f, dans, duree, gain, type]) => {
            const t = t0 + dans;
            const x = c.createOscillator(); x.type = type; x.frequency.setValueAtTime(f, t);
            const gx = c.createGain();
            gx.gain.setValueAtTime(0, t);
            gx.gain.linearRampToValueAtTime(gain, t + 0.006);
            gx.gain.exponentialRampToValueAtTime(0.0001, t + duree);
            x.connect(gx); gx.connect(c.destination);
            x.start(t); x.stop(t + duree + 0.02);
        });
    }
    function bois() {
        if (!actif) return;
        // ⚠️ PAS DE `pret(bois)` : un survol qui arrive avant le contexte
        // n'a pas à être rejoué plus tard — un tic en retard sur la souris
        // sonne comme un bug, pas comme un retour.
        const c = ctx;
        if (!c || c.state !== 'running') return;
        const t = c.currentTime;
        const o = c.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(900, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.035, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.03);
    }

    // ⚔️ LES SONS DU RUSH « LA LAME » (8 déc. 2026), réglés au banc
    // /prototypes-rush-refonte.html et retenus par Adem.
    // Une note brève : une enveloppe d'attaque puis une chute exponentielle.
    function note(c, t, de, vers, duree, type, gain, attaque = 0.004) {
        const o = c.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(de, t);
        if (vers !== de) o.frequency.exponentialRampToValueAtTime(vers, t + duree);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + attaque);
        g.gain.exponentialRampToValueAtTime(0.0001, t + attaque + duree);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + attaque + duree + 0.05);
    }

    // La bonne réponse : un sifflement de lame, un anneau métallique, un
    // choc sourd. ⚠️ ELLE NE MONTE PAS AVEC LE COMBO (Adem) : le banc la
    // faisait grimper d'un demi-ton par réponse, et à vingt ça sifflait.
    function rushFrappe() {
        if (!actif) return;
        const c = pret(rushFrappe);
        if (!c) return;
        souffle({ de: 5000, vers: 1500, duree: 0.08, gain: 0.12, q: 2 });
        const t = c.currentTime;
        note(c, t + 0.03, 880, 880, 0.32, 'sine', 0.075, 0.002);
        note(c, t + 0.03, 1175, 1165, 0.26, 'sine', 0.05, 0.002);
        note(c, t + 0.02, 160, 90, 0.06, 'sine', 0.22);
    }

    // Un palier franchi : un coup de taiko, puis un arpège qui monte. Le
    // palier, lui, a le droit de monter — il arrive une fois toutes les
    // cinq à dix réponses, pas à chaque frappe.
    function rushPalier(k = 1) {
        if (!actif) return;
        const c = pret(() => rushPalier(k));
        if (!c) return;
        const t = c.currentTime;
        note(c, t, 130, 48, 0.42, 'sine', 0.4);
        const base = 392 * Math.pow(2, Math.min(k, 9) / 9);
        [0, 4, 7, 12, 16].forEach((s, i) => {
            const f = base * Math.pow(2, s / 12);
            note(c, t + 0.1 + i * 0.055, f, f, 0.28, 'triangle', 0.07);
        });
    }

    // 🕵️ L'ENTRÉE DU PLATEAU DE CODANIME (Adem, 10 déc. 2026) — le
    // « la partie commence ». ⚠️ CALÉ SUR LE CSS de `codEntree` : les rangs
    // s'assoient à 0,12 s, les cartes partent vers 0,5 s et la dernière des
    // NEUF diagonales finit à 1,36 s. D'où un coup sourd au départ, neuf
    // cartes posées (un clic de papier par diagonale, qui monte d'un cran à
    // chaque fois), puis un accord ouvert quand le plateau est complet.
    function codDebut() {
        if (!actif) return;
        const c = pret(codDebut);
        if (!c) return;
        const t = c.currentTime;
        note(c, t, 120, 46, 0.5, 'sine', 0.32);
        souffle({ de: 900, vers: 3200, duree: 0.45, gain: 0.05, q: 1.4 });
        for (let i = 0; i < 9; i++) {
            clic({ dans: 0.5 + i * 0.1, gain: 0.07 + i * 0.004, couleur: 2200 + i * 160, poids: 150 + i * 12, duree: 0.03 });
        }
        [[220, 0], [330, 0.03], [440, 0.06], [554, 0.09]].forEach(([f, d]) => {
            note(c, t + 1.36 + d, f, f, 0.9, 'triangle', 0.05, 0.01);
        });
    }

    // Les cinq dernières secondes : un tic, plus appuyé sur les trois dernières.
    function rushTic(fort) {
        if (!actif) return;
        const c = ctx;
        if (!c || c.state !== 'running') return;   // un tic en retard ne sert à rien
        const f = fort ? 1250 : 950;
        note(c, c.currentTime, f, f, 0.035, 'sine', fort ? 0.14 : 0.09, 0.001);
    }

    // 任 LES RUBIS QUI ARRIVENT (quetes-effet.js) : chaque pièce sonne un cran plus haut,
    // sur cinq notes qui vont toujours ensemble, puis un accord ferme. ⚠️ Plafonné à deux
    // octaves : « Tout récupérer » en envoie quarante.
    function piece(k = 0) {
        if (!actif) return;
        const c = pret(() => piece(k));
        if (!c) return;
        const i = Math.min(k, 10), f = 784 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5));
        note(c, c.currentTime, f, f, 0.1, 'sine', 0.085, 0.002);
        note(c, c.currentTime, f * 2, f * 2, 0.05, 'triangle', 0.03, 0.001);
    }
    function gain() {
        if (!actif) return;
        const c = pret(gain);
        if (!c) return;
        const t = c.currentTime + 0.03;
        [1047, 1319, 1568, 2093].forEach((f, i) => note(c, t + i * 0.045, f, f, 0.5, 'sine', 0.07, 0.003));
        note(c, t, 196, 131, 0.14, 'sine', 0.16);
    }

    // 友 LES DEMANDES D'AMI (banc /prototypes-sons-ami.html, « Goutte » et « Montée »).
    // ⚠️ L'arrivée ne vient pas d'un geste : sans contexte en marche, on se tait. Sinon elle
    // sonnerait au clic suivant, toute seule.
    function amiArrive() {
        if (!actif || !ctx || ctx.state !== 'running') return;
        note(ctx, ctx.currentTime, 430, 989, 0.075, 'sine', 0.2, 0.002);
    }
    function amiOui() {
        if (!actif) return;
        const c = pret(amiOui);
        if (!c) return;
        [523, 659, 784].forEach((f, i) => note(c, c.currentTime + i * 0.065, f, f, i === 2 ? 0.36 : 0.12, 'sine', 0.1));
    }

    return {
        piece, gain, amiArrive, amiOui,
        clic, frappe, souffle, tour, indice, casse, pop, bois, equipe,
        rushFrappe, rushPalier, rushTic, codDebut,
        estActif: () => actif,
        // 🌊 ⚠️ OUVERT POUR DIVE, ET C'EST UN PARTAGE VOLONTAIRE. Le mode
        // synthétise ses propres sons (plongée, atterrissage, remontée) dans
        // `dive-son.js`, mais il devait pouvoir le faire DANS CE
        // contexte-ci : un second `AudioContext` aurait sa propre horloge,
        // son propre déverrouillage au premier geste, et surtout il
        // ignorerait l'interrupteur de sourdine du site. Un seul moteur,
        // donc un seul interrupteur — c'est la règle écrite dans home.html,
        // et elle vaut aussi pour les modes.
        // Rend `null` tant que personne n'a bougé : l'appelant doit s'en
        // accommoder et réessayer, jamais forcer l'ouverture.
        contexte: () => ctx,
        ouvrirContexte: (rejouer) => ouvrir(rejouer),
        bascule() {
            actif = !actif;
            localStorage.setItem('sm-son', actif ? '1' : '0');
            if (actif) clic({ gain: 0.1 });   // on s entend se rallumer
            return actif;
        },
    };
})();
