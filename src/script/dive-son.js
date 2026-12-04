// ════════════════════════════════════════════════════════════════════
// 🌊 DIVE — les sons de la descente.
// ════════════════════════════════════════════════════════════════════
// Entièrement synthétisés : pas un seul fichier à télécharger. Portés du
// prototype d'Adem, où ils étaient déjà réglés.
//
// ⚠️ IL N'OUVRE PAS SON PROPRE AUDIOCONTEXT. Il emprunte celui de `son.js`
// (`Son.contexte()`), et ce n'est pas une économie : un second contexte
// aurait sa propre horloge, son propre déverrouillage au premier geste, et
// surtout il IGNORERAIT l'interrupteur de sourdine du site. Un joueur qui
// coupe le son doit couper tout le son.
//
// ⚠️ ET IL SE TAIT SANS BRUIT. Tant que personne n'a bougé la souris, le
// contexte n'existe pas : chaque fonction rend la main en silence plutôt
// que de lever. C'est voulu — la première question peut tomber avant le
// premier geste du joueur, et une exception y casserait le mode entier.

(function (global) {
    'use strict';

    let bruit = null;   // le tampon de bruit blanc, fabriqué une fois

    // ⚠️ `Son` SE LIT PAR SON NOM, PAS SUR `window`, et c'est ce qui rendait
    // Dive muet. `son.js` déclare son moteur avec `const Son = …` : au
    // niveau global, un `const` (comme un `let` ou une `class`) vit dans la
    // portée du script SANS être attaché à l'objet global — seul `var` le
    // fait encore. `window.Son` valait donc `undefined`, `ctx()` rendait
    // `null`, et chaque son sortait en silence sans la moindre erreur.
    // Le `typeof` est indispensable : lire un nom qui n'existe pas lève,
    // là où lire une propriété absente rend seulement `undefined`.
    function moteur() {
        return typeof Son !== 'undefined' ? Son : null;
    }

    function ctx() {
        const S = moteur();
        if (!S || !S.estActif || !S.estActif()) return null;
        const c = S.contexte ? S.contexte() : null;
        // Pas encore ouvert : on le demande, et ce son-ci passe à la
        // trappe. Le suivant l'aura — ça n'arrive qu'avant le premier geste.
        if (!c && S.ouvrirContexte) S.ouvrirContexte();
        // ⚠️ ET ON LE RÉVEILLE S'IL DORT. Un contexte né d'un `pointermove`
        // peut arriver « suspended » : le navigateur ne compte pas le
        // survol comme un geste d'activation, seuls le clic et la touche le
        // sont. Sans ce `resume`, tout part dans le vide.
        if (c && c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} }
        return c;
    }

    function tampon(c) {
        if (bruit && bruit.sampleRate === c.sampleRate) return bruit;
        const n = Math.floor(c.sampleRate * 2);
        bruit = c.createBuffer(1, n, c.sampleRate);
        const d = bruit.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        return bruit;
    }

    // Un balayage de bruit filtré : c'est lui qui fait le « souffle » de
    // l'eau qui défile. La fréquence du filtre descend, donc le son
    // s'enfonce — exactement ce que fait le plongeur.
    function balayage({ duree, f0, f1, q = 1.2, g = 0.5, type = 'bandpass', dans = 0 }) {
        const c = ctx();
        if (!c) return;
        try {
            const t = c.currentTime + dans;
            const s = c.createBufferSource();
            const f = c.createBiquadFilter();
            const v = c.createGain();
            s.buffer = tampon(c); s.loop = true;
            f.type = type; f.Q.value = q;
            f.frequency.setValueAtTime(f0, t);
            f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
            v.gain.setValueAtTime(0.0001, t);
            v.gain.exponentialRampToValueAtTime(g, t + Math.min(0.06, duree * 0.2));
            v.gain.exponentialRampToValueAtTime(0.0001, t + duree);
            s.connect(f).connect(v).connect(c.destination);
            s.start(t); s.stop(t + duree + 0.05);
        } catch (e) { /* un navigateur qui refuse : on se tait */ }
    }

    function note({ f0, f1, duree, type = 'sine', g = 0.3, dans = 0 }) {
        const c = ctx();
        if (!c) return;
        try {
            const t = c.currentTime + dans;
            const o = c.createOscillator();
            const v = c.createGain();
            o.type = type;
            o.frequency.setValueAtTime(f0, t);
            if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
            v.gain.setValueAtTime(0.0001, t);
            v.gain.exponentialRampToValueAtTime(g, t + 0.015);
            v.gain.exponentialRampToValueAtTime(0.0001, t + duree);
            o.connect(v).connect(c.destination);
            o.start(t); o.stop(t + duree + 0.05);
        } catch (e) { /* idem */ }
    }

    const API = {
        // ⚠️ LA PLONGÉE DURE EXACTEMENT LE VOYAGE. `ms` vient de
        // `DiveMonde.aller()`, qui rend sa propre durée : le son et l'image
        // s'arrêtent ensemble. Un son de durée fixe sonnerait juste une fois
        // sur dix, puisqu'un plongeon de 25 m et un de 1 700 m ne prennent
        // pas le même temps.
        plonger(palier, ms) {
            const d = Math.max(0.15, (ms || 600) / 1000);
            balayage({ duree: d, f0: 2600, f1: 160, q: 1.5, g: 0.3 + palier * 0.05 });
            note({ f0: 260, f1: 45, duree: d * 0.95, g: 0.26 });
            // L'arpège descendant ne sort qu'à partir du palier 4 : c'est la
            // récompense, elle doit rester rare pour valoir quelque chose.
            if (palier >= 4) {
                [1568, 1319, 1047, 880, 659].slice(0, palier - 1).forEach((f, i) => {
                    note({ f0: f, duree: 0.4, type: 'triangle', g: 0.05, dans: i * 0.06 });
                });
            }
        },

        atterrir(palier) {
            note({ f0: 120, f1: 36, duree: 0.5, g: 0.5 });
            balayage({ duree: 0.3, f0: 1200, f1: 120, q: 0.7, g: 0.22, type: 'lowpass' });
            if (palier >= 5) {
                [523, 659, 784, 1047].forEach((f, i) =>
                    note({ f0: f, duree: 1.5, g: 0.065, dans: 0.03 * i }));
            }
            if (palier >= 6) {
                note({ f0: 2093, duree: 2, g: 0.045, dans: 0.12 });
                balayage({ duree: 1.2, f0: 6000, f1: 2500, q: 4, g: 0.05, dans: 0.05 });
            }
        },

        // La remontée monte : le balayage va dans l'autre sens, et c'est tout
        // ce qu'il faut pour que l'oreille comprenne avant l'œil.
        remonter() {
            balayage({ duree: 0.75, f0: 180, f1: 1700, q: 1.2, g: 0.28 });
            note({ f0: 70, f1: 230, duree: 0.65, type: 'sawtooth', g: 0.045 });
        },

        strate() {
            [880, 1320, 1760].forEach((f, i) => note({ f0: f, duree: 1, g: 0.045, dans: i * 0.1 }));
        },

        rate() { note({ f0: 190, f1: 120, duree: 0.18, type: 'square', g: 0.05 }); },
        tic() { note({ f0: 1500, duree: 0.04, type: 'square', g: 0.025 }); },
    };

    global.DiveSon = API;
}(window));
