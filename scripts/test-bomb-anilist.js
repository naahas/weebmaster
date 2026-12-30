// ════════════════════════════════════════════════════════════════
// 🎬 npm run test:bomb-anilist — le second étage du Manganime
// ════════════════════════════════════════════════════════════════
// SANS SERVEUR NI BASE. Les fonctions éprouvées sont les VRAIES : elles sont
// découpées dans server.js et rejouées dans un bac à sable (vm), avec la vraie
// liste, les vrais groupes et le vrai bomb-anilist.json. Une copie ici aurait
// fini par diverger du jeu, et le test aurait vérifié la copie.
//
// Ce qu'il tient :
//   1. TES ENTRÉES SE COMPORTENT COMME AVANT — chacune est acceptée sous le
//      même nom qu'avant AniList, et rien de ce qu'elle bloquait ne cesse de
//      l'être. Le « avant » est le même code, AniList débranché.
//   2. Le fichier connaît toutes tes entrées, et une clé qui est le nom
//      d'une entrée lui appartient toujours.
//   3. Les cas qui ont motivé le chantier, dans une vraie manche simulée :
//      l'œuvre passe, puis tous ses noms sont « déjà cités », dans les deux
//      sens (titre AniList puis entrée, entrée puis titre AniList).
//   4. Hors Manganime, AniList ne joue pas.
//   5. La vitesse : la validation reste instantanée.
// ════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const R = path.join(__dirname, '..');

let ok = 0, ko = 0;
const vrai = (c, msg) => { if (c) ok++; else { ko++; console.log('  ❌ ' + msg); } };

// ── Le découpage ──
const src = fs.readFileSync(path.join(R, 'server.js'), 'utf8');
function fonction(nom) {
    const i = src.search(new RegExp('^function ' + nom + '\\(', 'm'));
    if (i < 0) throw new Error('fonction introuvable dans server.js : ' + nom);
    let p = src.indexOf('{', i), n = 0;
    for (let j = p; j < src.length; j++) {
        if (src[j] === '{') n++;
        else if (src[j] === '}' && --n === 0) return src.slice(i, j + 1);
    }
    throw new Error('accolades : ' + nom);
}
const NOMS = ['formeSouple', 'bombUneLettreDEcart', 'bombMemePersonnage', 'bombToutesLesFormes',
    'bombCorrigerUneLettre', 'estManganime', 'bombNomsABloquer', 'lettreImposeeDe', 'validateBombanimeCharacter'];
const code = 'const BOMB_PLANCHER_TOLERANCE = ' + src.match(/^const BOMB_PLANCHER_TOLERANCE = (\d+);/m)[1] + ';\n'
    + 'let BOMB_TOUTES_FORMES = null;\n' + NOMS.map(fonction).join('\n\n');

const CV = require(path.join(R, 'character-variants.js'));
const BOMBANIME_CHARACTERS = JSON.parse(fs.readFileSync(path.join(R, 'bombdata.json'), 'utf8')).Character;
const vraiAnilist = require(path.join(R, 'bomb-anilist.js'));
const t0 = Date.now();
const charge = vraiAnilist.charger();
if (!charge.ok) { console.error('❌ bomb-anilist.json illisible : ' + charge.erreur + ' — `npm run bomb:anilist`'); process.exit(1); }
console.log(`📦 bomb-anilist.json : ${charge.oeuvres} œuvres, ${charge.cles} titres, lu en ${Date.now() - t0} ms`);
// AniList débranché : le jeu d'avant le 7 déc. 2026, au code près.
const debranche = { estPret: () => false, chercher: () => null, oeuvreDuManuel: () => null, manuelsDe: () => [], jeton: () => '' };

function bac(anilist) {
    const ctx = { BOMBANIME_CHARACTERS, getAllNamesToBlock: CV.getAllNamesToBlock, BOMB_THEME_MAPPING: CV.THEME_MAPPING, bombAnilist: anilist };
    vm.createContext(ctx);
    new vm.Script(code + '\n;({ validateBombanimeCharacter, bombNomsABloquer })', { filename: 'server.js (extraits)' });
    return new vm.Script(code + '\n;({ validateBombanimeCharacter, bombNomsABloquer })').runInContext(ctx);
}
const NEUF = bac(vraiAnilist);
const AVANT = bac(debranche);

const SERIE = 'Manganime';
const liste = BOMBANIME_CHARACTERS[SERIE];
const etat = () => ({ bombanime: { usedNames: new Set(), correcteur: true } });
// Une réponse dans une manche : valider, puis bloquer comme le jeu.
function repondre(J, st, nom, serie = SERIE) {
    const v = J.validateBombanimeCharacter(st, nom, serie);
    if (v.valid) for (const x of J.bombNomsABloquer(v.normalizedName, BOMBANIME_CHARACTERS[serie], serie, v.oeuvre)) st.bombanime.usedNames.add(x.toUpperCase());
    return v;
}

// ── 1. Tes entrées, comme avant ──
console.log('\n1. Tes ' + liste.length + ' entrées se comportent comme avant');
{
    let memeNom = 0, blocageTenu = 0, elargis = 0;
    const exemples = [];
    for (const e of liste) {
        // Écrite telle quelle, en minuscules, et tassée sans espaces.
        for (const saisie of [e, e.toLowerCase(), e.replace(/[\s'.\-]/g, '').toLowerCase()]) {
            const a = AVANT.validateBombanimeCharacter(etat(), saisie, SERIE);
            const n = NEUF.validateBombanimeCharacter(etat(), saisie, SERIE);
            if (a.valid) {
                vrai(n.valid && n.normalizedName === a.normalizedName, `« ${saisie} » : avant ${a.normalizedName}, maintenant ${n.valid ? n.normalizedName : n.reason}`);
                if (n.valid && n.normalizedName === a.normalizedName) memeNom++;
            }
        }
        const avant = new Set(AVANT.bombNomsABloquer(e, liste, SERIE).map(x => x.toUpperCase()));
        const neuf = new Set(NEUF.bombNomsABloquer(e, liste, SERIE).map(x => x.toUpperCase()));
        const perdus = [...avant].filter(x => !neuf.has(x));
        vrai(!perdus.length, `« ${e} » ne bloque plus : ${perdus.join(', ')}`);
        if (!perdus.length) blocageTenu++;
        const enPlus = [...neuf].filter(x => !avant.has(x) && !x.startsWith('§'));
        if (enPlus.length) { elargis++; if (exemples.length < (process.env.TOUT ? 999 : 6)) exemples.push(e + ' → ' + enPlus.join(', ')); }
        // ⚠️ Une fusion qui emporterait vingt entrées serait une erreur de
        // rattachement, pas une œuvre : JoJo, la plus large, en réunit sept.
        vrai(enPlus.length <= 10, `« ${e} » bloque désormais ${enPlus.length} autres entrées : ${enPlus.slice(0, 12).join(', ')}`);
    }
    console.log(`  ✓ ${memeNom} saisies acceptées sous le même nom · ${blocageTenu} entrées bloquent au moins autant qu'avant`);
    console.log(`  ℹ️ ${elargis} entrées bloquent en plus d'autres entrées de la même œuvre, p. ex. :`);
    for (const x of exemples) console.log('     ' + x);
}

// ── 2. Le fichier connaît tes entrées, et leurs noms leur appartiennent ──
console.log('\n2. Le fichier et ta liste');
{
    let inconnues = [], volees = [];
    for (const e of liste) {
        const w = vraiAnilist.oeuvreDuManuel(e);
        if (w === null) { inconnues.push(e); continue; }
        if (vraiAnilist.chercher(e) !== w) volees.push(e + ' → ' + vraiAnilist.titreDe(vraiAnilist.chercher(e)));
    }
    vrai(!inconnues.length, `${inconnues.length} entrée(s) absentes du fichier (relancer npm run bomb:anilist) : ${inconnues.slice(0, 10).join(', ')}`);
    vrai(!volees.length, `${volees.length} nom(s) d'entrée que le fichier donne à une autre œuvre : ${volees.slice(0, 10).join(' · ')}`);
    if (!inconnues.length && !volees.length) console.log('  ✓ les ' + liste.length + ' entrées sont rattachées, et chacune garde son nom');
}

// ── 3. Les cas du chantier, dans une manche ──
console.log('\n3. Dans une manche');
{
    const passe = (st, nom) => { const v = repondre(NEUF, st, nom); vrai(v.valid, `« ${nom} » devrait passer — ${v.reason}`); return v; };
    const refuse = (st, nom, raison) => { const v = repondre(NEUF, st, nom); vrai(!v.valid && v.reason === raison, `« ${nom} » devrait être refusé (${raison}) — ${v.valid ? 'accepté' : v.reason}`); };

    // Une œuvre absente de ta liste, et tous ses noms ensuite.
    let st = etat();
    passe(st, 'Hataraku Maou-sama!');
    refuse(st, 'The Devil is a Part-Timer!', 'already_used');
    refuse(st, 'hataraku maou sama', 'already_used');
    refuse(st, 'Hataraku Maou-sama!! 2nd Season', 'already_used');

    // Titre AniList d'abord, puis ton entrée : l'entrée est prise.
    st = etat();
    passe(st, 'Attack on Titan Season 3');
    refuse(st, 'SHINGEKI NO KYOJIN', 'already_used');
    refuse(st, 'SNK', 'already_used');
    // Et l'inverse.
    st = etat();
    passe(st, 'SNK');
    refuse(st, 'Attack on Titan: The Final Season', 'already_used');
    refuse(st, 'shingeki no kyojin season 2', 'already_used');

    // Les morceaux de titre qu'on tape vraiment.
    st = etat();
    for (const n of ['Golden Wind', 'Nozaki-kun', 'Uzaki-chan', 'Komi-san', 'Quintessential Quintuplets', 'Eminence in Shadow']) passe(st, n);
    refuse(st, 'Gekkan Shoujo Nozaki-kun', 'already_used');
    refuse(st, 'Uzaki-chan wa Asobitai!', 'already_used');

    // Les signes qui portent un titre : deux œuvres.
    st = etat();
    passe(st, 'Blood+');
    passe(st, 'Blood');
    refuse(st, 'BLOOD +', 'already_used');

    // DB et DBZ : un seul groupe chez toi, une seule œuvre ici. DB Super, non.
    st = etat();
    passe(st, 'DBZ');
    refuse(st, 'Dragon Ball', 'already_used');
    passe(st, 'Dragon Ball Super');
    // Yu-Gi-Oh! et GX : deux œuvres.
    passe(st, 'Yu-Gi-Oh!');
    passe(st, 'Yu-Gi-Oh! GX');

    // Rien de flou : une faute sur un titre AniList ne passe pas.
    st = etat();
    refuse(st, 'Hataraku Maou-samaa', 'character_not_found');
    refuse(st, 'zzqqxxkw', 'character_not_found');
    if (!ko) console.log('  ✓ œuvres AniList, morceaux de titre, saisons, Blood / Blood+, DB / DBZ / Super, Yu-Gi-Oh / GX');
}

// ── 4. Hors Manganime ──
console.log('\n4. Hors Manganime, rien ne change');
{
    const autre = Object.keys(BOMBANIME_CHARACTERS).find(s => s !== SERIE && s !== 'Prota');
    const st = etat();
    const v = repondre(NEUF, st, 'Hataraku Maou-sama!', autre);
    vrai(!v.valid, `« Hataraku Maou-sama! » accepté dans ${autre}`);
    let diff = 0;
    for (const n of BOMBANIME_CHARACTERS[autre]) {
        const a = AVANT.bombNomsABloquer(n, BOMBANIME_CHARACTERS[autre], autre).sort().join('|');
        const b = NEUF.bombNomsABloquer(n, BOMBANIME_CHARACTERS[autre], autre).sort().join('|');
        if (a !== b) diff++;
    }
    vrai(diff === 0, `${diff} nom(s) de ${autre} bloquent autre chose qu'avant`);
    if (v.valid === false && diff === 0) console.log(`  ✓ ${autre} : AniList ignoré, blocages identiques`);
}

// ── 4 bis. Une lettre d'écart sur les titres AniList (30 déc. 2026) ──
console.log('\n4 bis. La faute d une lettre');
{
    const st = (o = {}) => { const e = etat(); Object.assign(e.bombanime, o); return e; };
    for (const [faute, juste] of [['ANGERL VOICE', 'ANGEL VOICE'], ['I WANT TO EAT YOUR PANCRES', 'I WANT TO EAT YOUR PANCREAS'], ['ASSASSIN PRIDE', 'ASSASSINS PRIDE']]) {
        const v = NEUF.validateBombanimeCharacter(st(), faute, SERIE);
        vrai(v.valid && v.normalizedName === juste, `« ${faute} » devrait donner « ${juste} » : ${JSON.stringify(v)}`);
        const non = NEUF.validateBombanimeCharacter(st({ correcteur: false }), faute, SERIE);
        vrai(!non.valid, `correcteur éteint, « ${faute} » passe quand même`);
        if (v.valid) console.log(`  ✓ ${faute} → ${v.normalizedName}`);
    }
    for (const n of ['ZZQQXXKW', 'MONKEY D LUFFY', 'PORTGAS D ACE']) {
        const v = NEUF.validateBombanimeCharacter(st(), n, SERIE);
        vrai(!v.valid, `« ${n} » est accepté : ${JSON.stringify(v)}`);
    }
}

// ── 5. La vitesse ──
console.log('\n5. La vitesse');
{
    const saisies = [];
    const mots = ['Hataraku Maou-sama!', 'Golden Wind', 'NARUTO', 'attack on titan season 3', 'zzqqxxkw', 'Blood+', 'Komi-san', 'Monster', 'kimi no na wa', 'the apothecary diaries'];
    for (let i = 0; i < 5000; i++) saisies.push(mots[i % mots.length]);
    let t = process.hrtime.bigint();
    for (const s of saisies) NEUF.validateBombanimeCharacter(etat(), s, SERIE);
    const parValidation = Number(process.hrtime.bigint() - t) / 1e6 / saisies.length;
    t = process.hrtime.bigint();
    for (const s of ['SNK', 'DBZ', 'JOJO', 'NARUTO', 'ONE PIECE']) for (let i = 0; i < 100; i++) NEUF.bombNomsABloquer(s, liste, SERIE);
    const parBlocage = Number(process.hrtime.bigint() - t) / 1e6 / 500;
    console.log(`  ⏱️ validation : ${parValidation.toFixed(3)} ms · blocage d'une œuvre : ${parBlocage.toFixed(3)} ms`);
    vrai(parValidation < 5, `validation trop lente : ${parValidation.toFixed(2)} ms`);
    vrai(parBlocage < 20, `blocage trop lent : ${parBlocage.toFixed(2)} ms`);
}

console.log(`\n${ko ? '❌' : '✅'} ${ok} contrôles verts${ko ? ', ' + ko + ' rouges' : ''}`);
process.exit(ko ? 1 : 0);
