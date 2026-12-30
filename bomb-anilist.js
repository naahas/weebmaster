// ════════════════════════════════════════════════════════════════════
// 🎬 MANGANIME × ANILIST — LE SECOND ÉTAGE (7 déc. 2026)
// ════════════════════════════════════════════════════════════════════
// Le filtre Manganime de BombAnime accepte les titres de `bombdata.json`,
// écrits à la main. Les connaisseurs tapaient des œuvres réelles qui n'y
// étaient pas, et se faisaient refuser. Ce module ajoute derrière la liste
// un second étage : tous les titres AniList, rattachés à une ŒUVRE.
//
// Décisions d'Adem, et chacune tient une partie du code :
//   · LA LISTE MANUELLE PASSE D'ABORD, et elle n'est jamais contredite.
//     `validateBombanimeCharacter` ne vient ici qu'après ses deux premiers
//     étages (exact, forme souple) ; et dans le fichier, une clé qui est
//     déjà le nom d'une de tes entrées lui appartient, quoi qu'AniList dise.
//   · UNE ŒUVRE = L'ŒUVRE D'ORIGINE. Toutes les saisons, les suites, le
//     manga et son anime ne font qu'une ; citer l'une bloque toutes les
//     autres, ET les entrées manuelles qui la désignent.
//   · UNE LETTRE D'ÉCART, PAS PLUS, depuis le 30 déc. 2026 (`corriger`), et
//     en tout dernier. Avant : rien de flou, seulement les écritures d'un
//     même titre (`cle` plus bas).
//   · INSTANTANÉ : aucune requête pendant la partie. Le fichier est
//     préparé d'avance par `npm run bomb:anilist` et lu au démarrage.
//
// Le fichier `bomb-anilist.json` :
//   o : [ [titre, popularité, jaquette?], … ] — les œuvres, par indice ;
//       la jaquette est « anime/<fichier> » ou « manga/<fichier> »
//   s : { cléStricte: indice }               — les clés qui gardent + % & !
//   l : { cléSouple: indice }                — celles sans, quand elles
//                                              diffèrent ou manquent dans `s`
//   m : { ENTRÉE MANUELLE: indice }          — tes entrées et leur œuvre
//   n : nombre d'entrées Manganime vues à la fabrication
// ════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

// ⚠️ CES DEUX FONCTIONS SONT LUES PAR LE GÉNÉRATEUR ET PAR LE JEU. Les
// dupliquer, c'est fabriquer des clés que le jeu ne retrouve plus.
//
// La clé reprend `norm` du socle AniList (ou→o, uu→u, oo→o — c'est elle qui
// fait de « kyoushiroou » et « kyoshiro » le même titre), mais en GARDANT
// les quatre signes qui portent un titre : « BLOOD+ » n'est pas « BLOOD »,
// « YOTSUBA& » n'est pas « YOTSUBA ». Voir `formeSouple` dans server.js,
// qui a mesuré le même piège sur la liste manuelle.
function cle(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/[^a-z0-9+%&!]/g, '').replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o');
}
// La même sans les quatre signes : « Hataraku Maou-sama! » se tape sans
// son point d'exclamation. Elle ne sert qu'en second, voir `chercher`.
function cleSouple(s) {
    return cle(s).replace(/[+%&!]/g, '');
}

let D = null;
let essaye = false;

function charger(fichier) {
    essaye = true;
    const f = fichier || path.join(__dirname, 'bomb-anilist.json');
    try {
        const t0 = Date.now();
        D = JSON.parse(fs.readFileSync(f, 'utf8'));
        D.sm = new Map(Object.entries(D.s));
        D.lm = new Map(Object.entries(D.l));
        D.mm = new Map(Object.entries(D.m));
        // L'inverse de `m` : les entrées manuelles d'une œuvre.
        D.manuels = new Map();
        for (const [e, w] of D.mm) {
            if (!D.manuels.has(w)) D.manuels.set(w, []);
            D.manuels.get(w).push(e);
        }
        delete D.s; delete D.l; delete D.m;
        return { ok: true, oeuvres: D.o.length, cles: D.sm.size + D.lm.size, ms: Date.now() - t0 };
    } catch (e) {
        D = null;
        return { ok: false, erreur: e.message };
    }
}
function estPret() { return !!D; }

// Rend l'indice de l'œuvre que désigne une saisie, ou `null`.
// ⚠️ L'ORDRE : la clé stricte d'abord, puis la souple chez les stricts (une
// œuvre dont le titre n'a aucun signe), puis seulement la souple d'une œuvre
// qui en a. Sans ça, « blood » tomberait sur « Blood+ ».
// ⚠️ PUIS, SANS SA MENTION DE SAISON : « Attack on Titan: The Final Season »
// n'est écrit ainsi nulle part, mais personne ne doute de l'œuvre. Ce n'est
// pas une tolérance — on retire « saison 3 » ou « (2016) », jamais une
// lettre d'un titre.
const SAISON_SAISIE = /(?:\s*[:\-–]\s*|\s+)(?:(?:the\s+)?(?:final|last)\s+(?:season|saison|part|chapters?)|(?:season|saison|part|partie|cour|s)\s*\d+|\d+(?:st|nd|rd|th|e|eme|ème)?\s+(?:season|saison)|(?:the\s+)?movie|le film)\s*$|\s*\([^)]*\)\s*$/i;
function chercherBrut(saisi) {
    const k = cle(saisi);
    if (k.length < 2) return null;
    if (D.sm.has(k)) return D.sm.get(k);
    const ks = cleSouple(saisi);
    if (D.sm.has(ks)) return D.sm.get(ks);
    if (D.lm.has(ks)) return D.lm.get(ks);
    return null;
}
function chercher(saisi) {
    if (!D) return null;
    const w = chercherBrut(saisi);
    if (w !== null) return w;
    const court = String(saisi).replace(SAISON_SAISIE, '').trim();
    return court && court !== String(saisi).trim() ? chercherBrut(court) : null;
}

// 🔤 UNE LETTRE D'ÉCART (30 déc. 2026) — « ANGERL VOICE », « …YOUR PANCRES ».
// Même promesse que `bombCorrigerUneLettre` : une seule œuvre à cette
// distance, sinon on refuse. Si tu visais X, X est forcément parmi elles.
// ⚠️ HUIT LETTRES AU MOINS. Mesuré : à partir de 8, 227 fautes sur 240
// rattrapées et aucun mauvais titre ; à 6-7, un nom quelconque tombait une
// fois sur cinq à une lettre d'une œuvre obscure.
// On cherche d'abord sur la CLÉ (≈ 2 000 lectures de table, aucune regex),
// puis on refait la correction sur la saisie : c'est elle qu'on affiche.
const PLANCHER_FAUTE = 8;
const SIGNES = 'abcdefghijklmnopqrstuvwxyz0123456789';
function voisins(s, signes, voir) {
    for (let i = 0; i <= s.length; i++) {
        const a = s.slice(0, i), b = s.slice(i), c = s.slice(i + 1);
        if (i < s.length && voir(a + c)) return;
        for (const x of signes) {
            if (voir(a + x + b)) return;
            if (i < s.length && voir(a + x + c)) return;
        }
    }
}
function corriger(saisi) {
    if (!D) return null;
    const k = cleSouple(saisi);
    if (k.length < PLANCHER_FAUTE || k.length > 60) return null;
    const trouvees = new Set();
    voisins(k, SIGNES, x => {
        const w = D.sm.has(x) ? D.sm.get(x) : D.lm.get(x);
        if (w !== undefined) trouvees.add(w);
        return trouvees.size > 1;
    });
    if (trouvees.size !== 1) return null;
    const [w] = trouvees;
    let titre = null;
    voisins(String(saisi).toUpperCase(), SIGNES.toUpperCase(), x => {
        if (chercherBrut(x) !== w) return false;
        titre = x;
        return true;
    });
    return { oeuvre: w, titre: titre || titreDe(w).toUpperCase() };
}
function oeuvreDuManuel(nom) {
    if (!D) return null;
    const w = D.mm.get(String(nom).toUpperCase());
    return w === undefined ? null : w;
}
function manuelsDe(w) { return (D && D.manuels.get(w)) || []; }
function titreDe(w) { return D && D.o[w] ? D.o[w][0] : null; }
// 🖼️ La jaquette AniList de l'œuvre (format « medium », 230×320 — celui des
// portraits MAL des persos, il tient dans le même cadre). C'est celle de la
// fiche de TÊTE, la plus vue : taper « Shippuden » montre la jaquette de Naruto,
// l'œuvre étant une. Une œuvre sans fiche AniList (entrée manuelle inconnue)
// n'en a pas : null, comme un perso sans portrait.
function jaquetteDe(w) {
    const c = D && w !== null && w !== undefined && D.o[w] ? D.o[w][2] : null;
    return c ? 'https://s4.anilist.co/file/anilistcdn/media/' + c.replace('/', '/cover/medium/') : null;
}
// Le jeton qui marque une œuvre dans `usedNames`. Le « § » ne peut sortir
// d'aucune saisie : `formeSouple` et `cle` ne le gardent pas, et un nom de
// la liste ne le porte pas.
function jeton(w) { return '§AL' + w; }
function entreesVues() { return D ? D.n : 0; }

// 🎵 Pour le Rush Opening (server-rush-opening.js) : les œuvres les plus
// populaires, et toutes les clés de recherche d'un ensemble d'œuvres. Ce sont
// les suggestions de la saisie — une par œuvre, donc une par franchise.
function populaires(n) {
    if (!D) return [];
    return D.o.map((o, w) => [w, o[1] || 0]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}
function popularite(w) { return D && D.o[w] ? D.o[w][1] || 0 : 0; }
function clesDesOeuvres(garde) {
    const m = new Map();
    if (!D) return m;
    for (const tab of [D.sm, D.lm]) for (const [k, w] of tab) {
        if (!garde.has(w)) continue;
        if (!m.has(w)) m.set(w, new Set());
        m.get(w).add(k);
    }
    return m;
}

module.exports = { cle, cleSouple, charger, estPret, chercher, corriger, oeuvreDuManuel, manuelsDe, titreDe, jaquetteDe, jeton, entreesVues,
    populaires, popularite, clesDesOeuvres, essaye: () => essaye };
