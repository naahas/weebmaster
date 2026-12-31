// ⚔️ RUMBLE — le même défi pour tout le monde, en même temps.
//
// Une suite de petits défis (sept sortes) : tout le salon reçoit LE MÊME au même
// instant, et c'est une course. Deux modes :
//   · Points  : 5 / 3 / 2 puis 1 par défi fini ; 10, 15 ou 20 défis.
//   · Survie  : une partie des joueurs se qualifie à chaque manche, les autres
//               tombent ; le dernier en lice gagne.
// Règles et mise en scène décidées au banc /prototypes-mode-defis.html.
//
// ⚠️ LE MODULE NE CONNAÎT DU SERVEUR QUE CE QU'ON LUI PASSE, comme Clash : c'est
// ce qui permet d'éprouver le moteur sans rien lancer.
//
// ⚠️ LE SERVEUR SEUL TIENT LES PLACES. La page juge un geste sur-le-champ grâce
// aux empreintes (voir rumble-cle.js), mais chaque geste est revérifié ici, et
// c'est l'ordre d'arrivée ICI qui fait foi.
const fs = require('fs');
const path = require('path');
const { rumbleCle } = require('./src/script/rumble-cle.js');

const INTRO = 2300;          // le nom du défi et la consigne, avant de jouer
const DUREE = 30000;         // le même plafond pour tous les défis
const GRACE = 250;           // le trajet du dernier clic
const BILAN = 5000;          // de la clôture d'un défi au suivant
const BLANCS_MAX = 3;        // manches de Survie de suite sans personne à l'arrivée, donc sans éliminé
const FIN = 3100;            // de la clôture du dernier défi au podium
const ABSENCE = 5000;        // un onglet coupé depuis ce temps n'est plus attendu
const POINTS = [5, 3, 2];    // puis 1 pour chacun de ceux qui finissent
const QUALIFIES = 0.62;      // la part qui passe en Survie

const REGLAGES = {
    mode: ['points', 'survie'],
    nbDefis: [10, 15, 20],
    fin: ['temps', 'top'],
    format: ['solo', 'equipe'],
};

function etatNeuf() {
    return {
        // les réglages du salon
        mode: 'points',
        nbDefis: 10,
        fin: 'temps',        // 'temps' : tout le monde peut finir ; 'top' : les trois premiers closent
        format: 'solo',      // 'equipe' : en Points seulement
        // la partie
        active: false,
        demarreA: 0,
        n: 0,
        defi: null,
        joueurs: {},
        sac: [],
        dernier: null,
    };
}
const enEquipes = (etat) => etat.mode !== 'survie' && etat.format === 'equipe';

// ════════════════════════════════════════════════════════════════════
// LE VIVIER
// ════════════════════════════════════════════════════════════════════
const alea = (n) => Math.floor(Math.random() * n);
const melange = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = alea(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
};
const pris = (a, n) => melange(a).slice(0, n);
const un = (a) => a[alea(a.length)];

let V = null;
function charger() {
    if (V) return V;
    const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    const main = lire('rumbledata.json');
    const rush = lire('rushdata.json');
    const animes = new Set(rush.filtres.mainstream.animes);
    // Le Rush écrit ce drapeau pour les personnages réservés à Romance et Sport.
    const retenus = rush.personnages.filter((p) => animes.has(p.anime) && !p.exclusif);
    const clash = lire('clash-favoris.json');
    const heros = new Set((Array.isArray(clash) ? clash : clash.personnages)
        .filter((p) => p.principal === true).map((p) => p.img));
    const femmes = new Set(main.femmes);
    const flou = new Set(main.flou);
    const P = retenus.map((p) => ({
        id: p.id, nom: p.nom, serie: p.anime, img: p.img,
        femme: femmes.has(p.id), flou: flou.has(p.id), heros: heros.has(p.img),
    }));
    const parId = new Map(P.map((p) => [p.id, p]));
    const inconnus = [];
    const connu = (id) => { if (parId.has(id)) return true; inconnus.push(id); return false; };
    main.femmes.forEach(connu);

    const series = new Map();
    for (const p of P) { if (!series.has(p.serie)) series.set(p.serie, []); series.get(p.serie).push(p); }

    const jaquette = (nom) => fs.existsSync(path.join(__dirname, 'src', 'img', 'animepic', nom + '.webp'));
    const affiches = new Map();
    for (const s of series.keys()) {
        const f = main.affiches[s] || s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (jaquette(f)) affiches.set(s, f + '.webp');
    }
    // Les mots des anagrammes, et tous ceux qui partagent leurs lettres : un autre
    // personnage connu écrit avec les mêmes est une bonne réponse.
    const cle = (m) => [...m].sort().join('');
    const mots = P.filter((p) => /^[A-Za-z]{4,9}$/.test(p.nom)).map((p) => ({ mot: p.nom.toUpperCase(), serie: p.serie }));
    const jumeaux = new Map();
    for (const p of P) {
        if (!/^[A-Za-z]+$/.test(p.nom)) continue;
        const m = p.nom.toUpperCase(), k = cle(m);
        if (!jumeaux.has(k)) jumeaux.set(k, new Set());
        jumeaux.get(k).add(m);
    }
    V = {
        P, parId, series, affiches, mots,
        memesLettres: (m) => jumeaux.get(cle(m)) || new Set([m]),
        nomSerie: (s) => main.noms[s] || s,
        couples: main.couples.filter((c) => c.every(connu)),
        groupes: main.groupes.map((g) => ({ ...g, ids: g.ids.filter(connu) })),
        jaquettes: main.jaquettes.filter(jaquette).map((f) => f + '.webp'),
        grosses: (n) => [...series.keys()].filter((s) => series.get(s).length >= n),
    };
    if (inconnus.length) console.warn('⚠️ Rumble : identifiants inconnus dans rumbledata.json — ' + [...new Set(inconnus)].join(', '));
    return V;
}

// ════════════════════════════════════════════════════════════════════
// LES DÉFIS
// ════════════════════════════════════════════════════════════════════
// Chacun rend { total, consigne, donnees, justes, gel } :
//   · `donnees` part au client tel quel — ⚠️ jamais un nom, un identifiant ni la
//     bonne réponse, et les images sont remplacées par leur jeton dans `defi()` ;
//   · `justes` : les gestes acceptés, sous leur forme écrite ("3", "2-7", "5>1") ;
//   · `gel` : la pénalité d'un geste faux, en millisecondes.
const portrait = (p) => ({ famille: 'rushpic', img: p.img });
const jaquetteDe = (f) => ({ famille: 'animepic', img: f });
const paire = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
const BIG3 = ['One Piece', 'Naruto', 'Bleach'];

const CHASSES = {
    serie(v, k) {
        const s = un(v.grosses(10));
        return { t: `tous les persos de <b>${v.nomSerie(s)}</b>`, b: pris(v.series.get(s), k), l: v.P.filter((p) => p.serie !== s) };
    },
    big3(v, k) {
        return { t: 'tous les persos du <b>Big 3</b>', b: pris(v.P.filter((p) => BIG3.includes(p.serie)), k), l: v.P.filter((p) => !BIG3.includes(p.serie)) };
    },
    femmes(v, k) {
        return { t: 'tous les persos <b>féminins</b>', b: pris(v.P.filter((p) => p.femme), k), l: v.P.filter((p) => !p.femme && !p.flou) };
    },
    femmesSerie(v, k) {
        const s = un([...v.series.keys()].filter((x) => v.series.get(x).filter((p) => p.femme).length >= Math.max(6, k)));
        return {
            t: `tous les persos <b>féminins de ${v.nomSerie(s)}</b>`,
            b: pris(v.series.get(s).filter((p) => p.femme), k),
            l: [...pris(v.series.get(s).filter((p) => !p.femme && !p.flou), 8),
                ...pris(v.P.filter((p) => p.femme && p.serie !== s), 8),
                ...pris(v.P.filter((p) => !p.femme && p.serie !== s && !p.flou), 12)],
        };
    },
    heros(v, k) {
        return { t: 'tous les <b>protagonistes</b>', b: pris(v.P.filter((p) => p.heros), k), l: v.P.filter((p) => !p.heros) };
    },
    groupe(v, k) {
        const g = un(v.groupes.filter((x) => x.ids.length >= k));
        const dedans = new Set([...g.ids, ...g.flou]);
        const serie = v.series.get(g.serie).filter((p) => !dedans.has(p.id));
        return {
            t: g.texte,
            b: pris(g.ids.map((i) => v.parId.get(i)), k),
            // `leurres` (même vide) : personne d'une autre série, et ces images en renfort.
            // ⚠️ Il en faut 22 en tout, au niveau 3.
            l: g.leurres ? [...serie, ...g.leurres.map((img) => ({ serie: g.serie, img }))]
                : [...pris(serie, 9), ...pris(v.P.filter((p) => p.serie !== g.serie), 14)],
        };
    },
};

function nuee(bons, leurres, consigne) {
    const t = melange([...bons.map((p) => [p, 1]), ...leurres.map((p) => [p, 0])]);
    return {
        total: bons.length, consigne, gel: 2000,
        donnees: { cartes: t.map(([p]) => portrait(p)) },
        justes: t.flatMap(([, b], i) => (b ? [String(i)] : [])),
    };
}

const DEFIS = {
    chasse: {
        nom: 'La chasse', kanji: '狩',
        faire(v, niv, variante) {
            const c = CHASSES[variante || un(Object.keys(CHASSES))](v, [5, 6, 7][niv - 1]);
            return nuee(c.b, pris(c.l, [13, 17, 22][niv - 1]), 'Trouve ' + c.t);
        },
    },
    intrus: {
        nom: 'Les intrus', kanji: '偽',
        faire(v, niv) {
            const s = un(v.grosses(19));
            return nuee(pris(v.P.filter((p) => p.serie !== s), [4, 5, 6][niv - 1]), pris(v.series.get(s), [13, 16, 19][niv - 1]),
                `Trouve ceux qui ne sont <b>pas</b> de <b>${v.nomSerie(s)}</b>`);
        },
    },
    couples: {
        nom: 'Les couples', kanji: '恋',
        faire(v, niv) {
            // ⚠️ Un personnage ne doit pas être dans deux couples de la même grille.
            const vus = new Set(), c = [];
            for (const x of melange(v.couples)) {
                if (c.length === [5, 6, 7][niv - 1]) break;
                if (x.some((i) => vus.has(i))) continue;
                x.forEach((i) => vus.add(i)); c.push(x);
            }
            const t = melange(c.flatMap((x, i) => x.map((id) => [v.parId.get(id), i])));
            return {
                total: c.length, consigne: 'Reforme les <b>couples</b>, deux par deux', gel: 0,
                donnees: { cartes: t.map(([p]) => portrait(p)) },
                justes: c.map((_, i) => paire(...t.flatMap(([, k], j) => (k === i ? [j] : [])))),
            };
        },
    },
    paires: {
        nom: 'Les paires', kanji: '双',
        faire(v, niv) {
            const ss = pris(v.grosses(5), [5, 6, 7][niv - 1]);
            const t = melange(ss.flatMap((s, i) => pris(v.series.get(s), 2).map((p) => [p, i])));
            return {
                total: ss.length, consigne: 'Retourne les cartes : trouve les duos de la <b>même série</b>', gel: 0,
                donnees: { cartes: t.map(([p]) => portrait(p)) },
                justes: ss.map((_, i) => paire(...t.flatMap(([, k], j) => (k === i ? [j] : [])))),
            };
        },
    },
    camps: {
        nom: 'Les camps', kanji: '陣',
        faire(v, niv) {
            const N = niv > 1 ? 4 : 2, n = [10, 12, 16][niv - 1];
            const K = pris(v.grosses(16).filter((s) => v.affiches.has(s)), N);
            const q = melange(K.flatMap((s, i) => pris(v.series.get(s), Math.floor(n / N) + (i < n % N ? 1 : 0)).map((p) => [p, i])));
            return {
                total: n, consigne: 'Range chaque personnage dans <b>son camp</b>', gel: 620,
                donnees: { cartes: q.map(([p]) => portrait(p)), camps: K.map((s) => ({ nom: v.nomSerie(s), ...jaquetteDe(v.affiches.get(s)) })) },
                justes: q.map(([, k], i) => i + '>' + k),
            };
        },
    },
    puzzle: {
        nom: 'Le puzzle', kanji: '絵',
        // Pas d'empreinte : le modèle est à côté, il n'y a rien à cacher. Un geste
        // est un ÉCHANGE "i/j", et le serveur tient l'ordre de chaque joueur.
        faire(v, niv) {
            const [c, r] = [[3, 3], [3, 4], [4, 4]][niv - 1], n = c * r;
            let ordre;
            do ordre = melange([...Array(n).keys()]); while (ordre.some((x, i) => x === i));
            return {
                total: n, consigne: 'Remets l’image <b>en place</b>', gel: 0,
                donnees: { image: jaquetteDe(un(v.jaquettes)), c, r, ordre }, justes: [],
            };
        },
    },
    anagrammes: {
        nom: 'Les anagrammes', kanji: '字',
        faire(v, niv) {
            const [mi, ma] = [[4, 5], [5, 7], [6, 9]][niv - 1];
            const m = [];
            for (const x of melange(v.mots)) {
                if (m.length === 3) break;
                if (x.mot.length < mi || x.mot.length > ma || m.some((y) => y.mot === x.mot)) continue;
                m.push(x);
            }
            return {
                total: 3, consigne: 'Remets les lettres <b>dans l’ordre</b>', gel: 0,
                donnees: {
                    mots: m.map((x) => {
                        const bons = v.memesLettres(x.mot);
                        let l; do l = melange([...x.mot]); while (bons.has(l.join('')));
                        return { serie: v.nomSerie(x.serie), lettres: l };
                    }),
                },
                justes: m.flatMap((x, i) => [...v.memesLettres(x.mot)].map((y) => i + ':' + y)),
            };
        },
    },
};
const IDS = Object.keys(DEFIS);

// ════════════════════════════════════════════════════════════════════
function creerModule(deps) {
    const { diffuser, versJoueur, recordFinishedGame, urlImage } = deps;
    const minuteurs = new WeakMap();
    function mins(gs) {
        let m = minuteurs.get(gs);
        if (!m) { m = { suite: null, absences: new Set() }; minuteurs.set(gs, m); }
        return m;
    }
    function couper(gs) {
        const m = mins(gs);
        clearTimeout(m.suite); m.suite = null;
        for (const t of m.absences) clearTimeout(t);
        m.absences.clear();
    }

    const enLice = (etat) => Object.entries(etat.joueurs).filter(([, j]) => !j.elimine && !j.parti);
    const sesPlaces = (etat, n) => {
        if (etat.mode === 'survie') return n <= 3 ? Math.max(1, n - 1) : Math.round(n * QUALIFIES);
        return etat.fin === 'top' ? Math.min(3, Math.ceil(n / 2)) : n;
    };
    function present(gs, pid) {
        for (const p of gs.players.values()) if (p.playerId === pid && !p.disconnectedAt) return true;
        return false;
    }

    function reglagesDeJeu(etat) {
        const survie = etat.mode === 'survie';
        return {
            mode: survie ? 'survie' : 'points',
            nbDefis: survie ? 0 : etat.nbDefis,
            fin: survie ? 'top' : etat.fin,
            format: enEquipes(etat) ? 'equipe' : 'solo',
        };
    }
    const listeJoueurs = (etat) => Object.entries(etat.joueurs).map(([playerId, j]) => ({
        playerId, username: j.nom, avatarUrl: j.avatar, team: j.team, pts: j.pts, elimine: j.elimine, parti: j.parti,
    }));

    // Les images d'un défi passent sous jeton : leur nom de fichier dit qui c'est.
    const masquer = (o) => {
        if (Array.isArray(o)) return o.map(masquer);
        if (!o || typeof o !== 'object') return o;
        if (o.famille) { const { famille, img, ...r } = o; return { ...r, src: urlImage(famille, img) }; }
        return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, masquer(v)]));
    };

    // ── un défi ──────────────────────────────────────────────────────
    function ouvrir(gs) {
        const etat = gs.rumble, v = charger();
        const vivants = enLice(etat);
        const survie = etat.mode === 'survie';
        if (survie ? vivants.length < 2 : (!vivants.length || etat.n >= etat.nbDefis)) return terminer(gs);

        // Le sac : un défi ne revient qu'après tous les autres, jamais deux fois de suite.
        if (!etat.sac.length) {
            etat.sac = melange(IDS);
            if (etat.sac[0] === etat.dernier) etat.sac.push(etat.sac.shift());
        }
        const id = process.env.RUMBLE_FORCE && DEFIS[process.env.RUMBLE_FORCE] ? process.env.RUMBLE_FORCE : etat.sac.shift();
        etat.dernier = id;
        const niv = Math.min(3, 1 + Math.floor(etat.n / IDS.length) + (survie && etat.n > 2 ? 1 : 0));
        const d = DEFIS[id].faire(v, niv);
        etat.n++;
        const grain = Math.random().toString(36).slice(2, 10);
        const m = Date.now();
        etat.defi = {
            n: etat.n, id, niv, grain, total: d.total, gel: d.gel,
            ordre: d.donnees.ordre || null, colonnes: d.donnees.c,
            justes: new Set(d.justes),
            places: sesPlaces(etat, vivants.length), rang: 0, clos: false, bilan: null,
            ouvreA: m + INTRO, fermeA: m + INTRO + DUREE,
            vue: {
                n: etat.n, id, nom: DEFIS[id].nom, kanji: DEFIS[id].kanji, consigne: d.consigne, niv,
                total: d.total, gel: d.gel, grain, cles: d.justes.map((g) => rumbleCle(grain, g)), donnees: masquer(d.donnees),
            },
        };
        for (const j of Object.values(etat.joueurs)) {
            Object.assign(j, { prog: 0, rang: 0, faits: new Set(), gelA: 0, dernierA: 0, ordre: etat.defi.ordre ? [...etat.defi.ordre] : null, joue: !j.elimine && !j.parti });
        }
        diffuser(gs, 'rumble-defi', { ...vueDefi(etat), joueurs: listeJoueurs(etat) });
        const mm = mins(gs);
        clearTimeout(mm.suite);
        mm.suite = setTimeout(() => clore(gs), INTRO + DUREE + GRACE);
        // 🧪 Les bots de mise au point finissent à une heure tirée au sort (un sur cinq échoue) :
        // sans eux on ne verrait ni l'attente, ni les places, en jouant seul chez soi.
        const D = etat.defi;
        for (const [pid, j] of Object.entries(etat.joueurs)) {
            if (!j.bot || !j.joue || Math.random() < .2) continue;
            const t = setTimeout(() => {
                mm.absences.delete(t);
                if (!etat.active || etat.defi !== D || D.clos || j.rang) return;
                j.prog = D.total; j.dernierA = Date.now(); arriver(gs, pid);
            }, INTRO + 7000 + Math.random() * 21000);
            mm.absences.add(t);
        }
    }

    // ⚠️ DES DURÉES, jamais des dates : l'horloge du joueur n'est pas la nôtre.
    function vueDefi(etat) {
        const d = etat.defi, m = Date.now();
        return { ...d.vue, places: d.places, intro: Math.max(0, d.ouvreA - m), reste: Math.max(0, d.fermeA - Math.max(m, d.ouvreA)), duree: DUREE, ...reglagesDeJeu(etat) };
    }

    // ── un geste ─────────────────────────────────────────────────────
    function geste(gs, pid, n, g) {
        const etat = gs.rumble, d = etat.defi, j = etat.joueurs[pid];
        if (!etat.active || !d || d.clos || !j || !j.joue || j.parti || j.rang) return;
        if (n !== d.n || typeof g !== 'string' || g.length > 24) return;
        const m = Date.now();
        // GRACE dans les deux sens : le trajet d'un clic n'est jamais tout à fait le même.
        if (m < d.ouvreA - GRACE) return;
        // Un bon geste arrivé en pleine pénalité ne peut venir que d'une page trafiquée
        // ou d'un décalage : on la remet d'accord avec nous.
        if (m < j.gelA - GRACE) return versJoueur(gs, pid, 'rumble-reprise', etatPour(gs, pid));

        if (d.id === 'puzzle') {
            const q = /^(\d+)\/(\d+)$/.exec(g);
            if (!q) return;
            const a = +q[1], b = +q[2], o = j.ordre;
            if (a === b || a >= d.total || b >= d.total || o[a] === a || o[b] === b) return;
            [o[a], o[b]] = [o[b], o[a]];
            const p = o.filter((x, i) => x === i).length;
            if (p > j.prog) { j.prog = p; j.dernierA = m; }
        } else if (d.justes.has(g)) {
            if (j.faits.has(g)) return;
            // Les anagrammes se font dans l'ordre : un mot ne compte que s'il est le suivant.
            if (d.id === 'anagrammes' && +g.split(':')[0] !== j.prog) return;
            j.faits.add(g); j.prog++; j.dernierA = m;
        } else {
            if (d.gel) j.gelA = m + d.gel;
            return;
        }
        if (j.prog >= d.total) arriver(gs, pid);
    }

    function arriver(gs, pid) {
        const etat = gs.rumble, d = etat.defi, j = etat.joueurs[pid];
        j.rang = ++d.rang;
        j.finis++;
        j.temps += Date.now() - d.ouvreA;
        diffuser(gs, 'rumble-arrive', { n: d.n, playerId: pid, rang: j.rang, places: d.places });
        verifier(gs);
    }

    // Clos dès que les places sont prises, ou qu'on n'attend plus personne.
    function verifier(gs) {
        const etat = gs.rumble, d = etat.defi;
        if (!etat.active || !d || d.clos) return;
        const attendus = enLice(etat).filter(([pid, j]) => j.joue && !j.rang && present(gs, pid));
        if (d.rang >= d.places || !attendus.length) clore(gs);
    }

    function clore(gs) {
        const etat = gs.rumble, d = etat.defi;
        if (!etat.active || !d || d.clos) return;
        d.clos = true;
        const survie = etat.mode === 'survie';
        const table = enLice(etat).filter(([, j]) => j.joue).map(([pid, j]) => ({ pid, j, sort: Math.random() }));
        table.sort((a, b) => (a.j.rang || 1e9) - (b.j.rang || 1e9) || b.j.prog - a.j.prog
            || a.j.dernierA - b.j.dernierA || a.sort - b.sort);
        // Personne n'a fini à temps : personne n'est éliminé (Adem). ⚠️ Trois fois de suite au
        // plus, sinon un salon où tout le monde est parti tournerait pour toujours.
        etat.blancs = survie && !d.rang ? (etat.blancs || 0) + 1 : 0;
        if (survie && !(etat.blancs && etat.blancs <= BLANCS_MAX)) {
            table.slice(d.places).forEach(({ j }, i) => { j.elimine = true; j.elimineAu = d.n; j.chute = i; });
        } else if (!survie) {
            for (const { j } of table) {
                j.gain = j.rang ? (POINTS[j.rang - 1] || 1) : 0;
                j.pts += j.gain;
                if (j.rang === 1) j.premiers++;
            }
        }
        const dernier = survie ? enLice(etat).length < 2 : etat.n >= etat.nbDefis;
        d.bilan = {
            n: d.n, dernier,
            // Le classement du défi en Survie, celui de la partie en Points.
            lignes: survie
                ? table.map(({ pid, j }) => ({ playerId: pid, rang: j.rang, elimine: j.elimine }))
                : Object.entries(etat.joueurs).filter(([, j]) => !j.parti)
                    .sort(([, a], [, b]) => parPoints(a, b))
                    .map(([pid, j]) => ({ playerId: pid, rang: j.rang, gain: j.joue ? j.gain : 0, pts: j.pts })),
            equipes: enEquipes(etat) ? equipes(etat) : null,
        };
        d.suiteA = Date.now() + (dernier ? FIN : BILAN);
        diffuser(gs, 'rumble-bilan', { ...d.bilan, suite: dernier ? FIN : BILAN });
        const mm = mins(gs);
        clearTimeout(mm.suite);
        mm.suite = setTimeout(() => (dernier ? terminer(gs) : ouvrir(gs)), dernier ? FIN : BILAN);
    }

    const parPoints = (a, b) => b.pts - a.pts || b.premiers - a.premiers || b.finis - a.finis || a.temps - b.temps;
    // ⚠️ La MOYENNE par joueur, arrondie au dixième : à la somme, le camp le plus
    // nombreux gagnerait d'avance (chaque défi fini rapporte un point au moins).
    function equipes(etat) {
        const t = new Map();
        for (const j of Object.values(etat.joueurs)) {
            if (!j.team || j.parti) continue;
            if (!t.has(j.team)) t.set(j.team, { team: j.team, total: 0, n: 0 });
            const e = t.get(j.team); e.total += j.pts; e.n++;
        }
        return [...t.values()].map((e) => ({ ...e, score: Math.round(e.total / e.n * 10) / 10 }))
            .sort((a, b) => b.score - a.score || b.total - a.total);
    }

    // ── la partie ────────────────────────────────────────────────────
    function demarrer(gs, joueurs) {
        const etat = gs.rumble;
        try { charger(); } catch (e) { console.error('Rumble', e); return { success: false, error: 'Les données de Rumble sont introuvables.' }; }
        const uniques = new Map();
        for (const p of joueurs) if (p && p.playerId && !uniques.has(p.playerId)) uniques.set(p.playerId, p);
        if (etat.mode === 'survie' && uniques.size < 2) return { success: false, error: 'La Survie se joue à deux au moins.' };
        const parCamps = enEquipes(etat);
        if (parCamps && new Set([...uniques.values()].map((p) => p.team).filter(Boolean)).size < 2) {
            return { success: false, error: 'Il faut au moins deux équipes avec des joueurs.' };
        }
        couper(gs);
        Object.assign(etat, { active: true, demarreA: Date.now(), n: 0, blancs: 0, defi: null, sac: [], dernier: null, joueurs: {} });
        gs.inProgress = true;
        for (const [pid, p] of uniques) {
            etat.joueurs[pid] = {
                nom: p.username, avatar: p.avatarUrl || null, team: parCamps ? (p.team || null) : null,
                pts: 0, gain: 0, premiers: 0, finis: 0, temps: 0, prog: 0, rang: 0, joue: true,
                bot: !!p.estBot, elimine: false, elimineAu: 0, chute: 0, parti: false, faits: new Set(), gelA: 0, dernierA: 0, ordre: null,
            };
        }
        diffuser(gs, 'rumble-game-started', { ...reglagesDeJeu(etat), joueurs: listeJoueurs(etat) });
        ouvrir(gs);
        return { success: true };
    }

    function classement(gs) {
        const etat = gs.rumble;
        const l = Object.entries(etat.joueurs);
        if (etat.mode === 'survie') {
            l.sort(([, a], [, b]) => (a.elimine - b.elimine) || (b.elimineAu - a.elimineAu) || (a.chute - b.chute) || (b.finis - a.finis));
        } else l.sort(([, a], [, b]) => (a.parti - b.parti) || parPoints(a, b));
        return l.map(([playerId, j]) => ({
            playerId, username: j.nom, avatarUrl: j.avatar, team: j.team, points: j.pts, premiers: j.premiers,
            finis: j.finis, elimine: j.elimine, elimineAu: j.elimineAu, parti: j.parti,
        }));
    }

    function terminer(gs, { annoncer = true } = {}) {
        const etat = gs.rumble;
        if (!etat.active) return;
        couper(gs);
        etat.active = false;
        gs.inProgress = false;
        const table = classement(gs);
        const parCamps = enEquipes(etat) ? equipes(etat) : null;
        let gagnants = [], nom = null;
        if (etat.mode === 'survie') {
            const debout = table.filter((l) => !l.elimine);
            if (debout.length === 1 && table.length > 1) gagnants = [debout[0]];
        } else if (parCamps) {
            if (parCamps.length && parCamps[0].total > 0) gagnants = table.filter((l) => l.team === parCamps[0].team && !l.parti);
        } else if (table.length && table[0].points > 0) gagnants = [table[0]];
        if (gagnants.length) {
            nom = parCamps ? ((gs.teamNames || {})[parCamps[0].team] || 'Équipe ' + 'ABCDE'[parCamps[0].team - 1]) : gagnants[0].username;
        }
        if (annoncer) {
            diffuser(gs, 'rumble-fin', {
                ...reglagesDeJeu(etat), defis: etat.n,
                gagnant: gagnants.length && !parCamps ? gagnants[0].playerId : null,
                classement: table, equipes: parCamps, teamNames: parCamps ? gs.teamNames : null,
            });
        }
        if (recordFinishedGame) {
            recordFinishedGame({
                mode: 'rumble',
                playersCount: table.length,
                winnerName: nom,
                gagnants: gagnants.map((l) => l.playerId),
                duration: etat.demarreA ? Math.round((Date.now() - etat.demarreA) / 1000) : 0,
                ordre: parCamps ? null : table.map((l) => l.playerId),
                gameState: gs,
            });
        }
    }

    // Ce qu'un joueur qui revient (ou un spectateur) doit retrouver.
    function etatPour(gs, pid) {
        const etat = gs.rumble;
        if (!etat || !etat.active || !etat.defi) return { active: false };
        const d = etat.defi, j = etat.joueurs[pid];
        return {
            active: true, ...reglagesDeJeu(etat), joueurs: listeJoueurs(etat),
            defi: vueDefi(etat),
            arrives: Object.entries(etat.joueurs).filter(([, x]) => x.rang).map(([playerId, x]) => ({ playerId, rang: x.rang })),
            moi: j && j.joue ? { prog: j.prog, rang: j.rang, faits: [...j.faits], ordre: j.ordre, gel: Math.max(0, j.gelA - Date.now()) } : null,
            bilan: d.bilan && { ...d.bilan, suite: Math.max(0, d.suiteA - Date.now()) },
        };
    }

    function quitter(gs, pid) {
        const etat = gs.rumble, j = etat && etat.joueurs && etat.joueurs[pid];
        if (!j || j.parti) return;
        j.parti = true;
        if (etat.mode === 'survie' && !j.elimine) { j.elimine = true; j.elimineAu = etat.n; j.chute = 1e6; }
        if (!etat.active) return;
        diffuser(gs, 'rumble-parti', { playerId: pid });
        const reste = enLice(etat).length;
        if (!reste) return terminer(gs);
        if (etat.mode === 'survie' && reste < 2) return terminer(gs);
        verifier(gs);
    }

    // Un onglet coupé : on ne l'attend plus, mais un rafraîchissement a le temps de revenir.
    function deconnecte(gs) {
        const etat = gs.rumble;
        if (!etat || !etat.active) return;
        const m = mins(gs);
        const t = setTimeout(() => { m.absences.delete(t); verifier(gs); }, ABSENCE);
        m.absences.add(t);
    }

    return { demarrer, geste, terminer, classement, etatPour, quitter, deconnecte, _interne: { clore, ouvrir, couper } };
}

module.exports = { etatNeuf, creerModule, charger, REGLAGES, DEFIS, CHASSES, enEquipes, INTRO, DUREE };
