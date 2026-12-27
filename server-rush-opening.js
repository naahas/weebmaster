// ═══════════════════════════════════════════════════════════════════════
// 🎵 RUSH OPENING — le Rush, mais à l'oreille
// ═══════════════════════════════════════════════════════════════════════
// Un extrait d'opening (ou d'ending) se lance sur la jaquette floutée de la
// série ; on tape l'anime. Réglage « Contenu » du Rush : tout le reste du mode
// (séquence, série, jokers, multiplicateur, galerie, classement) est celui du
// Rush. Ce module ne fournit que ce qui change : le vivier, ce qui part sur le
// fil, la correction, les suggestions et le son.
//
// Données : `rush-opening.json`, produit par `node scripts/rush-opening-releve.js`
// depuis la sélection d'Adem (`rush-opening-choix.json`, identifiants MAL des
// chansons cochées sur /prototypes/clash-openings-candidats).
//
// ⚠️ LA RÉPONSE EST UNE ŒUVRE ANILIST, PAS UN NOM. Les suites y sont fondues
// dans l'œuvre d'origine (bomb-anilist.json) : toutes les saisons d'Attack on
// Titan, les arcs de Demon Slayer, FMA et Brotherhood… valent une seule
// réponse, et une seule suggestion. C'est ce que voulait Adem (« pas 42
// propositions de SNK »).
//
// ⚠️ RIEN NE PART EN CLAIR PENDANT L'EXTRAIT. L'image passe sous jeton
// (`/pic/`, famille `animepic` — son nom de fichier EST le nom de la série) et
// le son aussi (`/son/<jeton>`) : un lien Deezer dans la page donnerait le titre
// de la chanson en une recherche. Le relais par le serveur a une seconde
// raison : l'analyse du son (AnalyserNode, le flou qui bouge) rend du silence
// sur un audio d'une autre origine.
//
// ⚠️ Le lien d'extrait Deezer EXPIRE (quelques heures) : on ne garde que
// l'identifiant du morceau, et l'on redemande le lien à l'API au besoin.
//
// 🍎 Deux sources : Deezer (`deezerId`, MP3) et, en secours pour ce que Deezer
// n'a pas, le magasin japonais d'iTunes (`itunesId`, AAC en M4A). Une chanson
// porte l'un OU l'autre ; le client ne voit que /son/<jeton> et ne sait pas lequel.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const SEL = crypto.randomBytes(16).toString('hex');

// Le temps d'un extrait avant qu'il compte comme raté. Un extrait Deezer dure
// trente secondes. ⏱️ RÉGLABLE depuis le 12 déc. 2026 (« Timer son », de 5 à
// 20 s, 15 par défaut) : `LIMITE` n'est plus que le plafond, le salon porte
// sa valeur dans `rush.tempsSon`.
const LIMITE = 20;
const LIMITE_MIN = 5;
const LIMITE_DEFAUT = 15;
// La révélation se joue côté client avant l'extrait suivant : le serveur
// l'ajoute à la limite, sinon elle mangerait le temps de la chanson d'après.
const PAUSE_REVELATION = 0.9;
const TYPES = ['OP', 'ED', 'tout'];
const TYPE_DEFAUT = 'OP';
const NB_SUGGESTIONS = 5;
const POPULAIRES = 1500;
// Des clés AniList qui ne désignent rien : sous-titres de films, mots seuls.
const CLES_VIDES = new Set(['the', 'lefilm', 'movie', 'film', 'special', 'specials', 'ova', 'season', 'saison', 'final', 'part']);
// Une série que la recherche AniList ne retrouve pas sous notre nom.
const MANUEL = { 'Baka to Test': 'Baka to Test to Shoukanjuu', 'Grisaia': 'Grisaia no Kajitsu' };

let A = null;                 // bomb-anilist.js
let J = null;                 // jetons-images.js
let CHANSONS = [];            // { id, serie, saison, type, num, titre, artiste, img, deezerId, w }
const parId = new Map();
const parJeton = new Map();   // jeton du son → chanson
let SUGG = [];                // { w, nom, pop, cles: [souples] }
const clesDe = new Map();     // w → Set de clés souples (la correction)

function oeuvre(nom, titres) {
    if (!A || !A.estPret()) return null;
    for (const t of [MANUEL[nom], nom, ...(titres || [])]) {
        if (!t) continue;
        const w = A.chercher(t);
        if (w !== null) return w;
    }
    return null;
}

function charger({ anilist, jetons, fichier }) {
    A = anilist; J = jetons;
    CHANSONS = []; parId.clear(); parJeton.clear(); clesDe.clear(); SUGG = [];
    let brut = [];
    try { brut = JSON.parse(fs.readFileSync(fichier || path.join(__dirname, 'rush-opening.json'), 'utf8')); }
    catch (e) { return { ok: false, erreur: 'rush-opening.json illisible (' + e.message + ')' }; }
    const orphelines = [];
    for (const e of brut) {
        if (!e.deezerId && !e.itunesId) continue;
        const w = oeuvre(e.serie, [e.saison]);
        if (w === null) { orphelines.push(e.serie); continue; }
        // 🎯 LA SAISON VAUT AUSSI RÉPONSE quand AniList en fait une autre œuvre (27 déc. 2026) :
        // sur un opening de Boruto, Tokyo Ghoul:re ou Nisemonogatari, taper le vrai nom était refusé.
        const s = e.saison && e.saison !== e.serie ? A.chercher(e.saison) : null;
        const c = { ...e, id: 'op:' + e.id, w, w2: s !== null && s !== w ? s : null, cleSaison: A.cleSouple(e.saison || '') };
        CHANSONS.push(c);
        parId.set(c.id, c);
        const jeton = crypto.createHash('sha256').update(SEL + ':son:' + (e.deezerId || 'it' + e.itunesId)).digest('hex').slice(0, 20);
        c.jeton = jeton;
        parJeton.set(jeton, c);
    }

    // Les suggestions : les œuvres populaires (des leurres — sinon la liste
    // dirait qu'il n'y a que six réponses possibles) et toutes celles du vivier.
    const garde = new Map(); // w → nom affiché
    if (A && A.estPret()) for (const w of A.populaires(POPULAIRES)) garde.set(w, A.titreDe(w));
    for (const c of CHANSONS) if (c.w2 !== null && !garde.has(c.w2)) garde.set(c.w2, A.titreDe(c.w2));
    const nosNoms = new Map();
    for (const c of CHANSONS) {
        if (!nosNoms.has(c.w)) nosNoms.set(c.w, new Set());
        nosNoms.get(c.w).add(c.serie);
    }
    // Une œuvre du vivier s'affiche sous NOTRE nom quand il est seul à la désigner.
    for (const [w, noms] of nosNoms) garde.set(w, noms.size === 1 ? [...noms][0] : A.titreDe(w));
    const cles = A ? A.clesDesOeuvres(new Set(garde.keys())) : new Map();
    for (const [w, nom] of garde) {
        const s = new Set();
        for (const k of cles.get(w) || []) {
            const ks = A.cleSouple(k);
            if (ks.length >= 2 && !CLES_VIDES.has(ks)) s.add(ks);
        }
        // Le nom affiché est toujours une réponse valable, même si AniList ne l'a pas.
        const kn = A.cleSouple(nom);
        if (kn) s.add(kn);
        clesDe.set(w, s);
        SUGG.push({ w, nom, pop: A.popularite(w), cles: [...s] });
    }
    SUGG.sort((a, b) => b.pop - a.pop);
    return { ok: true, chansons: CHANSONS.length, series: nosNoms.size, suggestions: SUGG.length, orphelines };
}

function estPret() { return CHANSONS.length > 0; }
function typeValide(t) { return TYPES.includes(t); }

// Le vivier d'un réglage : les identifiants des chansons de ce type.
function lot(type) {
    return CHANSONS.filter(c => !c.muette && (type === 'tout' || c.type === type)).map(c => c.id);
}
function compte(type) { return lot(type).length; }
function chanson(id) { return parId.get(id) || null; }
function estChanson(id) { return typeof id === 'string' && id.startsWith('op:'); }

// Ce qui part sur le fil PENDANT l'extrait : deux adresses sous jeton, rien d'autre.
function pourJoueur(id) {
    const c = chanson(id);
    if (!c) return null;
    return { img: J.urlImage('animepic', path.basename(c.img)), son: '/son/' + c.jeton };
}

// Ce qui part APRÈS : de quoi écrire la révélation.
function info(id) {
    const c = chanson(id);
    return c ? { serie: c.serie, titre: c.titre, artiste: c.artiste, type: c.type, num: c.num } : null;
}

// Taper le nom en entier valide tout seul, comme au Rush.
function valideTexte(id, texte) {
    const c = chanson(id);
    if (!c || !A) return false;
    const k = A.cleSouple(texte);
    if (k.length < 2 || CLES_VIDES.has(k)) return false;
    return k === c.cleSaison || [c.w, c.w2].some(w => w !== null && (clesDe.get(w) || new Set()).has(k));
}
function valideOeuvre(id, w) {
    const c = chanson(id);
    return !!c && (Number(w) === c.w || (c.w2 !== null && Number(w) === c.w2));
}

// Cinq suggestions : d'abord les œuvres dont une clé COMMENCE par la saisie,
// puis (dès quatre lettres) celles qui la contiennent. Par popularité.
function suggerer(texte) {
    if (!A) return [];
    const k = A.cleSouple(texte);
    if (k.length < 2) return [];
    const debut = [], dedans = [];
    for (const o of SUGG) {
        if (debut.length >= NB_SUGGESTIONS) break;
        let rang = -1;
        for (const c of o.cles) {
            if (c.length < 3 && c !== k) continue;
            if (c.startsWith(k)) { rang = 0; break; }
            if (rang < 0 && k.length >= 4 && c.includes(k)) rang = 1;
        }
        if (rang === 0) debut.push(o); else if (rang === 1 && dedans.length < NB_SUGGESTIONS) dedans.push(o);
    }
    return debut.concat(dedans).slice(0, NB_SUGGESTIONS).map(o => ({ w: o.w, nom: o.nom }));
}

// 🔊 Le son, relayé. Le lien Deezer est gardé une demi-heure (il expire au
// bout de quelques heures) ; les octets ne sont PAS gardés en mémoire — trente
// extraits de 500 Ko pèseraient sur un dyno de 512 Mo, et le relais en flux
// ne coûte rien.
const liens = new Map(); // 'dz<id>' / 'it<id>' → { url, t }
async function lienExtrait(c, frais) {
    const cle = c.deezerId ? 'dz' + c.deezerId : 'it' + c.itunesId;
    const l = liens.get(cle);
    if (!frais && l && Date.now() - l.t < 30 * 60 * 1000) return l.url;
    let url = null;
    if (c.deezerId) {
        const t = await (await fetch('https://api.deezer.com/track/' + c.deezerId)).json();
        if (t && t.error && t.error.code === 4) throw new Error('quota Deezer');   // passager, pas muette
        url = t && t.preview;
    } else {
        const d = await (await fetch('https://itunes.apple.com/lookup?country=JP&id=' + c.itunesId)).json();
        url = d && d.results && d.results[0] && d.results[0].previewUrl;
    }
    if (!url) return null;
    liens.set(cle, { url, t: Date.now() });
    if (liens.size > 500) liens.delete(liens.keys().next().value);
    return url;
}
async function servirSon(jeton, res) {
    const c = parJeton.get(jeton);
    if (!c) return res.status(404).end();
    try {
        let url = await lienExtrait(c);
        let r = url && await fetch(url);
        if (!r || !r.ok) {                       // lien périmé : on en redemande un
            url = await lienExtrait(c, true);
            r = url && await fetch(url);
        }
        // 🔇 Aucun lien alors que le service a répondu : la chanson n'existe pas dans le PAYS DU
        // SERVEUR (Heroku est aux États-Unis, Deezer en retient quelques-unes) ou a été retirée.
        // Elle ne sort plus au tirage jusqu'au redémarrage. ⚠️ En local, depuis la France, on
        // ne le voit pas : regarder `available_countries` → US avant d'ajouter une chanson.
        if (!url) {
            c.muette = true;
            console.warn('🔇 Rush Opening : pas de son pour ' + c.serie + ' ' + c.type + c.num + ' « ' + c.titre + ' » (' + (c.deezerId || 'it' + c.itunesId) + ')');
        }
        if (!r || !r.ok) return res.status(502).end();
        res.set({ 'Content-Type': c.deezerId ? 'audio/mpeg' : 'audio/mp4', 'Cache-Control': 'private, max-age=3600' });
        const n = r.headers.get('content-length');
        if (n) res.set('Content-Length', n);
        Readable.fromWeb(r.body).pipe(res);
    } catch (e) {
        if (!res.headersSent) res.status(502).end();
    }
}

module.exports = {
    LIMITE, LIMITE_MIN, LIMITE_DEFAUT, PAUSE_REVELATION, TYPES, TYPE_DEFAUT,
    charger, estPret, typeValide, lot, compte, chanson, estChanson,
    pourJoueur, info, valideTexte, valideOeuvre, suggerer, servirSon,
};
