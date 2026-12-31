// ════════════════════════════════════════════════════════════════
// 任 LES QUÊTES (30 déc. 2026) — docs/quetes.sql
// ════════════════════════════════════════════════════════════════
// Trois quêtes par jour, vingt par semaine (cinq générales, trois par mode),
// les mêmes pour tout le monde. Textes, chiffres et récompenses : Adem.
//
// ⚠️ RIEN N'EST COMPTÉ AU FIL DE L'EAU. L'avancée se LIT dans `parties_jouees`,
// la table du classement : une ligne par joueur et par partie finie. Pas de
// compteur qui puisse diverger, et une quête qu'on découvre le soir compte déjà
// les parties de l'après-midi. Seule la récompense PRISE a sa table.
// ⚠️ LE TIRAGE VIENT DE LA DATE (heure de Paris), pas d'une table : le même jour
// donne toujours les mêmes quêtes, même après un redémarrage du dyno. Donc
// toucher au CATALOGUE change le tirage EN COURS — à faire un lundi.
// ⚠️ LA RÉCOMPENSE SE PREND D'ABORD, ELLE SE DONNE ENSUITE, comme au courrier :
// la clef primaire de `quetes_prises` fait qu'un double clic n'en paie qu'un.
const { supabase, toutesLesLignes } = require('./dbs');
const courrier = require('./server-courrier');
const COS = require('./src/script/cosmetiques.js');

// ── LE CATALOGUE ────────────────────────────────────────────────
// n: [min, max, pas]     v: variantes tirées au hasard     prix: rubis
// t(n, v): le texte      a(parties, n, v): l'avancée       u: unité affichée
const estClash8 = (r) => r.mode === 'clash' && R(r).mode === 'marathon' && !R(r).nbDuels;
const R = (r) => r.reglages || {}, D = (r) => r.details || {};
const mode = (r) => (r.mode === 'rivalry' ? 'classic' : r.mode);
const de = (l, m) => l.filter((r) => mode(r) === m);
const equipe = (r) => r.mode === 'rivalry' || R(r).equipes === true;
// Une victoire se compte dès trois joueurs, la règle du classement : seul contre
// soi-même, on gagne à tous les coups. `joueurs` ne compte que des humains : jamais le bot.
const gagne = (r) => !!r.gagnant && r.joueurs >= 3;
const somme = (l, f) => l.reduce((s, r) => s + (Number(f(r)) || 0), 0);
const max = (l, f) => l.reduce((m, r) => Math.max(m, Number(f(r)) || 0), 0);
const distincts = (l, f) => new Set(l.map(f).filter(Boolean)).size;
const s = (n) => (n > 1 ? 's' : '');
const nb = (n) => n.toLocaleString('fr-FR').replace(/\s/g, '\u00a0');

const SERIES = { Manganime: 'Manganime', OnePiece: 'One Piece', Naruto: 'Naruto', Dbz: 'Dragon Ball', Prota: 'Protagonistes', Bleach: 'Bleach' };
const RUSH = {
    portraits: { nom: 'Portraits', ok: (r) => R(r).contenu !== 'openings' && R(r).rendu !== 'pixel' },
    pixel: { nom: 'Pixel', ok: (r) => R(r).contenu !== 'openings' && R(r).rendu === 'pixel' },
    openings: { nom: 'Openings', ok: (r) => R(r).contenu === 'openings' },
};

// Écrit en petit sous la quête : la règle de `gagne`, là où le joueur la cherche.
const A_TROIS = '3 joueurs minimum';
// Le Classique ne se lance qu'à cinq : `MIN_CLASSIQUE` (app.js), à changer ensemble.
const A_CINQ = '5 joueurs minimum';
const JOUR = [
    { id: 'parties', n: [1, 3, 1], prix: (n) => 400 + n * 100, t: (n) => `Joue ${n} partie${s(n)}`, a: (l) => l.length },
    { id: 'gagne', n: 1, note: A_TROIS, prix: () => 800, t: () => 'Gagne une partie', a: (l) => l.filter(gagne).length },
    // « 1 mode différent » ne veut rien dire : deux ou trois.
    { id: 'modes', n: [2, 3, 1], prix: (n) => 200 + n * 200, t: (n) => `Joue à ${n} modes différents`, a: (l) => distincts(l, mode) },
    { id: 'podium', n: 2, note: '4 joueurs minimum', prix: () => 1000, t: (n) => `Finis ${n} fois dans les 3 premiers`, a: (l) => l.filter((r) => r.joueurs >= 4 && D(r).rang >= 1 && D(r).rang <= 3).length },
];
// Trois par jour, tirées parmi les quatre (Adem, 30 déc. 2026).
const PAR_JOUR = 3;
const BONUS_JOUR = 700;

const SEMAINE = {
    general: [
        { id: 'parties', n: [10, 30, 5], prix: 2000, t: (n) => `Joue ${n} parties`, a: (l) => l.length },
        { id: 'gagne', n: [10, 15, 1], note: A_TROIS, prix: 4000, t: (n) => `Gagne ${n} parties`, a: (l) => l.filter(gagne).length },
        { id: 'modes', n: 5, prix: 1500, t: (n) => `Joue à ${n} modes différents`, a: (l) => distincts(l, mode) },
        { id: 'foule', n: 1, v: [5, 6, 7, 8, 9, 10], prix: 1900, t: (n, v) => `Joue une partie à ${v} joueurs ou plus`, a: (l, n, v) => l.filter((r) => r.joueurs >= v).length },
        { id: 'groupe', n: [5, 10, 1], prix: 3000, t: (n) => `Joue ${n} parties à 3 joueurs ou plus`, a: (l) => l.filter((r) => r.joueurs >= 3).length },
    ],
    rush: [
        { id: 'serie', n: [7, 20, 1], v: Object.keys(RUSH), prix: 2800, t: (n, v) => `Fais une série de ${n} en ${RUSH[v].nom}`, a: (l, n, v) => max(l.filter(RUSH[v].ok), (r) => D(r).serie) },
        { id: 'romance', n: [5, 10, 1], prix: 1800, t: (n) => `Fais une série de ${n} en Portraits, filtre Romance`, a: (l) => max(l.filter((r) => RUSH.portraits.ok(r) && R(r).filtre === 'romance'), (r) => D(r).serie) },
        { id: 'gagne', n: 5, note: A_TROIS, prix: 3200, t: (n) => `Gagne ${n} parties`, a: (l) => l.filter(gagne).length },
    ],
    bombanime: [
        { id: 'noms', n: [50, 150, 10], prix: 1300, t: (n) => `Valide ${n} noms`, a: (l) => somme(l, (r) => D(r).persos) },
        { id: 'unefois', n: [10, 30, 5], prix: 800, t: (n) => `Valide ${n} noms dans une seule partie`, a: (l) => max(l, (r) => D(r).persos) },
        { id: 'series', n: [3, 6, 1], prix: 800, t: (n) => `Joue sur ${n} filtres différents`, a: (l) => distincts(l, (r) => R(r).serie) },
        { id: 'filtre', n: [15, 25, 5], v: Object.keys(SERIES), prix: 2500, t: (n, v) => `Valide ${n} noms en ${SERIES[v]}`, a: (l, n, v) => somme(l.filter((r) => R(r).serie === v), (r) => D(r).persos) },
        { id: 'gagne', n: 5, note: A_TROIS, prix: 3000, t: (n) => `Gagne ${n} parties`, a: (l) => l.filter(gagne).length },
        { id: 'shirigagne', n: 1, note: A_TROIS, prix: 1100, t: () => 'Gagne une partie en Shiritori', a: (l) => l.filter((r) => R(r).shiritori && gagne(r)).length },
        { id: 'shiri', n: [3, 5, 1], prix: 900, t: (n) => `Joue ${n} parties en Shiritori`, a: (l) => l.filter((r) => R(r).shiritori).length },
    ],
    classic: [
        { id: 'parties', n: [1, 3, 1], note: A_CINQ, prix: 1500, t: (n) => `Joue ${n} partie${s(n)}`, a: (l) => l.length },
        { id: 'equipegagne', n: 1, note: A_CINQ, prix: 3500, t: () => 'Gagne une partie en équipe', a: (l) => l.filter((r) => equipe(r) && gagne(r)).length },
        { id: 'equipe', n: 1, note: A_CINQ, prix: 2000, t: () => 'Joue une partie en équipe', a: (l) => l.filter(equipe).length },
        { id: 'bonnes', n: [10, 30, 5], note: A_CINQ, prix: 2200, t: (n) => `Trouve ${n} bonnes réponses`, a: (l) => somme(l, (r) => D(r).bonnes) },
        { id: 'aleatoire', n: 1, note: A_CINQ, prix: 1000, t: () => 'Joue une partie en difficulté aléatoire', a: (l) => l.filter((r) => R(r).difficulte === 'aleatoire').length },
    ],
    dive: [
        { id: 'metres', n: [3000, 5000, 500], u: 'm', prix: 2100, t: (n) => `Descends à ${nb(n)}\u00a0m dans une partie`, a: (l) => max(l, (r) => D(r).metres) },
        { id: 'gagne', n: 5, note: A_TROIS, prix: 3300, t: (n) => `Gagne ${n} parties`, a: (l) => l.filter(gagne).length },
        { id: 'parties', n: [10, 20, 5], prix: 2000, t: (n) => `Joue ${n} parties`, a: (l) => l.length },
    ],
    clash: [
        { id: 'serie', n: [10, 20, 5], prix: 2000, t: (n) => `Fais une série de ${n}`, a: (l) => max(l, (r) => D(r).serie) },
        // Se joue à deux au moins, bot compris : une victoire contre le bot suffit.
        { id: 'survie', n: 1, note: A_TROIS, prix: 1500, t: () => 'Gagne une partie en Survie', a: (l) => l.filter((r) => R(r).mode === 'survie' && gagne(r)).length },
        { id: 'parties', n: [5, 10, 1], prix: 1000, t: (n) => `Joue ${n} parties`, a: (l) => l.length },
    ],
};
const PAR_MODE = 3;
const BULLE_DEJA = 2000;
// Tous les cinq quêtes finies. `lot` : [rayon, objet], donné tant que le joueur ne l'a pas ; ensuite
// le palier rend sa récompense d'habitude. La bulle change chaque semaine ; possédée, elle vaut des rubis.
const PALIERS = [{ n: 5, rubis: 1000 }, { n: 10, bulle: true, rubis: BULLE_DEJA }, { n: 15, lot: ['bateaux', 'nelson'], rubis: 1500 }, { n: 20, rubis: 5000 }];
// Une par semaine, dans cet ordre, à partir du lundi 28 déc. 2026 (Trésor le 4 janv.). Au bout, on recommence.
const BULLES = ['lanterne', 'tresor', 'foudre', 'papillon', 'neon', 'kintsugi', 'planche', 'nuage', 'lune', 'prime', 'vitrail', 'holo'];

// ── LE HASARD, le même pour tous ────────────────────────────────
function des(graine) {
    let h = 2166136261;
    for (const c of graine) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const parmi = (d, l) => l[Math.floor(d() * l.length)];
function poser(q, periode, groupe) {
    // Une graine par quête : en ajouter une ne bouge pas les chiffres des autres.
    const d = des(`${periode}|${groupe}|${q.id}`), [a, b, pas] = Array.isArray(q.n) ? q.n : [q.n, q.n, 1];
    const n = a + pas * Math.floor(d() * (Math.floor((b - a) / pas) + 1)), v = q.v ? parmi(d, q.v) : null;
    return { cle: `${periode}:${groupe}.${q.id}`, mode: groupe, n, texte: q.t(n, v), note: q.note || '', unite: q.u || '', prix: typeof q.prix === 'function' ? q.prix(n) : q.prix, avance: (l) => q.a(l, n, v) };
}
// `n` quêtes au hasard d'une liste, dans l'ordre du catalogue.
function tirer(liste, n, graine) {
    const d = des(graine), reste = [...liste];
    while (reste.length > n) reste.splice(Math.floor(d() * reste.length), 1);
    return reste;
}
function quetesDuJour(jour) { return tirer(JOUR, PAR_JOUR, 'j' + jour).map((q) => poser(q, 'j' + jour, 'general')); }
function quetesDeLaSemaine(lundi) {
    const p = 's' + lundi;
    return Object.entries(SEMAINE).flatMap(([m, liste]) => {
        const l = m === 'general' ? liste : tirer(liste, PAR_MODE, `${p}|${m}`);
        return l.map((q) => poser(q, p, m));
    });
}
function bulleDeLaSemaine(lundi) {
    const i = Math.round((Date.parse(lundi) - Date.parse('2026-12-28')) / (7 * 864e5));
    return BULLES[((i % BULLES.length) + BULLES.length) % BULLES.length];
}

// ── LE CALENDRIER, à l'heure de Paris ───────────────────────────
const HORLOGE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function paris(ms) {
    const p = Object.fromEntries(HORLOGE.formatToParts(ms).map((x) => [x.type, x.value]));
    return { jour: `${p.year}-${p.month}-${p.day}`, ecart: Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000 };
}
// Minuit à Paris ce jour-là. Deux passes : l'écart avec UTC change deux fois par an.
function minuit(jour) { const brut = Date.parse(jour + 'T00:00:00Z'); return brut - paris(brut - paris(brut).ecart).ecart; }
const plus = (jour, n) => new Date(Date.parse(jour + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function periodes(ms = Date.now()) {
    const jour = paris(ms).jour, js = new Date(jour + 'T12:00:00Z').getUTCDay();   // 0 = dimanche
    const lundi = plus(jour, -((js + 6) % 7));
    return { jour, lundi, debutJour: minuit(jour), finJour: minuit(plus(jour, 1)), debutSemaine: minuit(lundi), finSemaine: minuit(plus(lundi, 7)) };
}

// ── LES PARTIES D'UN COMPTE ─────────────────────────────────────
// Hors production `parties_jouees` n'est pas écrite : on garde les parties d'essai en mémoire,
// sinon une quête ne bougerait jamais en local.
const ESSAIS = [];
function noterEssai(lignes) { const t = new Date().toISOString(); ESSAIS.push(...lignes.map((l) => ({ ...l, cree_le: t }))); ESSAIS.splice(0, Math.max(0, ESSAIS.length - 500)); }

// ⚠️ Une ligne d'abandon n'est pas une partie finie : qui part ne touche rien, ici non plus.
// Sauf le Marathon à l'infini de Clash, écrit ainsi faute de vraie fin : dix duels en font une partie.
const compte = (r) => !r.abandon || (estClash8(r) && (D(r).duels || 0) >= 10);
async function partiesDepuis(idCompte, debut) {
    const depuis = new Date(debut).toISOString();
    const base = await toutesLesLignes(() => supabase.from('parties_jouees')
        .select('id, mode, gagnant, joueurs, reglages, details, cree_le, abandon')
        .eq('compte_id', idCompte).gte('cree_le', depuis).order('id'));
    return [...base, ...ESSAIS.filter((l) => l.compte_id === idCompte && l.cree_le >= depuis)].filter(compte);
}

// ── CE QUI EST DÉJÀ PRIS ────────────────────────────────────────
let ditA = 0;
function absente(error) {
    if (!error || !(error.code === '42P01' || error.code === 'PGRST205')) return false;
    if (Date.now() - ditA > 60000) { ditA = Date.now(); console.error('🚨 Table « quetes_prises » absente — passe docs/quetes.sql. Les quêtes restent cachées.'); }
    return true;
}
// Table pas encore passée et hors production : on retient les prises en mémoire, pour essayer.
const LOCAL = process.env.NODE_ENV !== 'production' ? new Set() : null;
const enMemoire = (error) => absente(error) && !!LOCAL;
async function prises(idCompte, p) {
    const { data, error } = await supabase.from('quetes_prises').select('cle').eq('compte_id', idCompte)
        .or(`cle.like.j${p.jour}*,cle.like.s${p.lundi}*`);
    if (error && !enMemoire(error)) throw error;
    return new Set(error ? [...LOCAL].filter((x) => x.startsWith(idCompte)).map((x) => x.slice(idCompte.length)) : data.map((x) => x.cle));
}
async function marquer(idCompte, cle) {
    const { error } = await supabase.from('quetes_prises').insert({ compte_id: idCompte, cle });
    if (!error) return 'ok';
    if (error.code === '23505') return 'deja';
    if (!enMemoire(error)) return 'ecriture';
    if (LOCAL.has(idCompte + cle)) return 'deja';
    LOCAL.add(idCompte + cle);
    return 'ok';
}
async function rendre(idCompte, cle) { if (LOCAL) LOCAL.delete(idCompte + cle); await supabase.from('quetes_prises').delete().match({ compte_id: idCompte, cle }); }

async function possede(idCompte) {
    const { data } = await supabase.from('comptes').select('cosmetiques').eq('id', idCompte).maybeSingle();
    const p = (data && data.cosmetiques && data.cosmetiques.possede) || {};
    return (rayon, id) => Array.isArray(p[rayon]) && p[rayon].includes(id);
}

// ── CE QUE LA PAGE REÇOIT ───────────────────────────────────────
// Sans compte : les mêmes quêtes, à zéro.
async function etat(idCompte, ms = Date.now()) {
    const p = periodes(ms);
    let lignes = [], pris = new Set(), aLui = () => false;
    if (idCompte) [lignes, pris, aLui] = await Promise.all([partiesDepuis(idCompte, p.debutSemaine), prises(idCompte, p), possede(idCompte)]);
    else { const { error } = await supabase.from('quetes_prises').select('cle').limit(1); if (error && !enMemoire(error)) throw error; }
    const duJour = lignes.filter((r) => Date.parse(r.cree_le) >= p.debutJour);
    const lire = (l) => (q) => { const n = Math.min(q.n, q.avance(q.mode === 'general' ? l : de(l, q.mode))); return { cle: q.cle, mode: q.mode, texte: q.texte, note: q.note, unite: q.unite, prix: q.prix, n, but: q.n, fini: n >= q.n, pris: pris.has(q.cle) }; };
    const jour = quetesDuJour(p.jour).map(lire(duJour)), semaine = quetesDeLaSemaine(p.lundi).map(lire(lignes));
    const finis = (l) => l.filter((q) => q.fini || q.pris).length, fj = finis(jour), fs = finis(semaine), bulle = bulleDeLaSemaine(p.lundi);
    const palier = (cle, n, but, lot) => ({ cle, n: Math.min(n, but), but, fini: n >= but, pris: pris.has(cle), ...lot });
    // ⚠️ Le lot a SA clef (`palier.15.nelson`) : pris cette semaine, c'est lui qu'on montre coché, et non
    // la bulle d'habitude — elle serait à prendre en plus, puisque le joueur possède désormais l'objet.
    const unPalier = (x) => {
        const cle = `s${p.lundi}:palier.${x.n}`, [rayon, id] = x.lot || [], clLot = `${cle}.${id}`;
        const o = x.lot && COS.objetCosmetique(rayon, id), b = x.bulle && bulle && COS.objetCosmetique('bulles', bulle);
        if (o && (pris.has(clLot) || (!pris.has(cle) && !aLui(rayon, id)))) {
            return palier(clLot, fs, x.n, { lot: { rayon, id }, nom: o.nom, ...(rayon === 'bulles' ? { bulle: id } : { img: o.img }) });
        }
        // Plus rien à offrir (déjà possédé, ou rien au calendrier) : des rubis, affichés comme tels.
        return palier(cle, fs, x.n, b && (pris.has(cle) || !aLui('bulles', bulle)) ? { bulle, nom: 'Bulle ' + b.nom } : { prix: x.rubis });
    };
    return {
        invite: !idCompte,
        jour: { reste: p.finJour - ms, quetes: jour, bonus: palier(`j${p.jour}:bonus`, fj, jour.length, { prix: BONUS_JOUR }) },
        semaine: {
            reste: p.finSemaine - ms, quetes: semaine, finies: fs,
            paliers: PALIERS.map(unPalier),
        },
    };
}

// Une quête, ou plusieurs d'un coup (« Tout récupérer ») : tout ce qui est prêt parmi `cles`
// se prend, puis se verse en UNE écriture. Le reste de la liste est ignoré.
async function prendre(idCompte, cles) {
    const e = await etat(idCompte), voulues = new Set([].concat(cles).slice(0, 40).map(String));
    const l = [...e.jour.quetes, e.jour.bonus, ...e.semaine.quetes, ...e.semaine.paliers].filter((q) => voulues.has(q.cle));
    if (!l.length) return { ok: false, raison: 'introuvable' };   // la veille, ou une clef inventée
    const pretes = l.filter((x) => x.fini && !x.pris);
    if (!pretes.length) return { ok: false, raison: l.some((x) => x.pris) ? 'deja' : 'pasfini' };
    const lots = [], marquees = [];
    let refus = null;
    for (const x of pretes) {
        const m = await marquer(idCompte, x.cle);
        if (m !== 'ok') { refus = m; continue; }
        marquees.push(x.cle);
        if (x.lot) lots.push(x.lot);
        else if (!x.bulle) lots.push({ rubis: x.prix });
        else lots.push((await possede(idCompte))('bulles', x.bulle) ? { rubis: BULLE_DEJA } : { rayon: 'bulles', id: x.bulle });
    }
    if (!lots.length) return { ok: false, raison: refus };
    if (!(await courrier.donner(idCompte, { objets: lots }))) {
        for (const c of marquees) await rendre(idCompte, c);
        return { ok: false, raison: 'ecriture' };
    }
    return { ok: true, lots, prises: marquees };
}

module.exports = { etat, prendre, noterEssai, JOUR, SEMAINE, PALIERS, BONUS_JOUR, BULLES, quetesDuJour, quetesDeLaSemaine, bulleDeLaSemaine, periodes, compte };
