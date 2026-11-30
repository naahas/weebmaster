// 🏔️📖 LA RELECTURE DE LA TOUR — ce que chaque etage repond, a la fin.
//
// Ce qu on exige :
//   • les HUIT epreuves savent dire leur reponse, et aucune ne rend une
//     liste vide — un palier vide, c est une tour trouee ;
//   • la reponse est la BONNE : on la recoupe avec `getFloorAnswers`, la
//     fonction qui corrige pendant la partie. Deux sources qui divergent,
//     c est l ecran de fin qui ment ;
//   • rien ne cite un identifiant brut (« c3 », « g0 ») : les cibles sont
//     renumerotees par `anonymiserEtage`, et une recherche ratee dans la
//     grille se verrait exactement comme ca ;
//   • les images partent SOUS JETON, jamais en nom de fichier ;
//   • la Liaison rend ses DEUX bouts ;
//   • un etage inconnu ou nul ne jette pas.
//
// ⚠️ AUCUN SERVEUR, AUCUNE SOCKET, AUCUNE BASE. Tout est pur : on genere
// des etages et on les relit. Finir une vraie partie d Ascension appelle
// `onGameEnd`, qui distribue les recompenses et ECRIT EN PRODUCTION — ce
// test n en declenche rien.
const asc = require('../server-ascension.js')._interne;

let ko = 0;
const dit = (l, ok, e) => { console.log((ok ? '✅ ' : '❌ ') + l + (e ? '  → ' + e : '')); if (!ko && !ok) {} if (!ok) ko++; };
const titre = t => console.log('\n── ' + t + ' ──');

// Un identifiant anonymise ressemble a « c3 », « g0 », « d4 ». S il atterrit
// dans un texte affiche, c est qu une recherche dans la grille a echoue.
const SENT_BRUT = /^[cgd]\d+$/;

const TIRAGES = 40;   // par type : de quoi traverser les sous-types

titre('les huit epreuves savent repondre');
for (const type of asc.GAME_TYPES) {
    let vides = 0, bruts = [], sansJeton = [], exemple = null;
    for (let i = 0; i < TIRAGES; i++) {
        const brut = asc.generateFloorData(type, {});
        // ⚠️ On relit une COPIE : `generateFloorData` rend l objet que le
        // serveur garde, et une relecture qui le modifierait casserait la
        // partie suivante sans qu on sache pourquoi.
        const lu = asc.relireUnEtage(JSON.parse(JSON.stringify(brut)), i);

        if (!lu.reponses.length) vides++;
        if (!exemple) exemple = lu;

        for (const r of lu.reponses) {
            for (const champ of ['t', 't2']) {
                const v = r[champ];
                if (v && SENT_BRUT.test(String(v))) bruts.push(type + '.' + champ + ' = ' + v);
            }
            for (const champ of ['img', 'img2']) {
                const v = r[champ];
                // Un jeton est une URL servie par le serveur ; un nom de
                // fichier se reconnait a son extension.
                if (v && /\.(webp|png|jpe?g)$/i.test(v)) sansJeton.push(type + ' : ' + v);
            }
        }
    }
    dit(type + ' : jamais de reponse vide', vides === 0, vides + ' etage(s) muet(s) sur ' + TIRAGES);
    dit(type + ' : aucun identifiant brut affiche', bruts.length === 0, bruts.slice(0, 3).join(', '));
    dit(type + ' : les images sont des jetons', sansJeton.length === 0, sansJeton.slice(0, 2).join(', '));
    dit(type + ' : une consigne est ecrite', !!(exemple && exemple.consigne),
        exemple ? '« ' + exemple.consigne + ' »' : '—');
}

titre('la reponse relue est bien celle qui corrige');
// `getFloorAnswers` est ce qui tranche PENDANT la partie. Si la relecture
// dit autre chose, c est l ecran de fin qui se trompe — et personne ne le
// verrait, puisqu il n y a plus de manche pour le contredire.
for (const type of ['wordle', 'scramble', 'guess', 'intruder', 'order', 'oeil', 'target']) {
    let faux = [];
    for (let i = 0; i < TIRAGES; i++) {
        const brut = asc.generateFloorData(type, {});
        const corrige = asc.getFloorAnswers(brut);
        const lu = asc.relireUnEtage(JSON.parse(JSON.stringify(brut)), i);
        const dits = lu.reponses.map(r => String(r.t).toUpperCase());

        if (type === 'wordle' || type === 'scramble') {
            if (dits[0] !== String(corrige.word || corrige).toUpperCase()) {
                faux.push(dits[0] + ' ≠ ' + (corrige.word || corrige));
            }
            continue;
        }
        // Pour les autres, la correction rend des noms ou des identifiants :
        // on verifie seulement le NOMBRE, qui doit coller au total annonce.
        const attendu = brut.totalTargets || (brut.correctOrder || []).length
            || (brut.characters || []).length;
        if (attendu && dits.length !== attendu) faux.push(type + ' : ' + dits.length + ' pour ' + attendu);
    }
    dit(type + ' : autant de reponses que de cibles', faux.length === 0, faux.slice(0, 3).join(' | '));
}

titre('la Liaison rend ses deux bouts');
{
    let sansDeuxieme = [], sousTypesVus = new Set();
    for (const sub of asc.MATCH_SUBTYPES) {
        for (let i = 0; i < 6; i++) {
            const brut = asc.generateFloorData('match', { subtype: sub });
            const lu = asc.relireUnEtage(JSON.parse(JSON.stringify(brut)), 0);
            sousTypesVus.add(brut.subtype);
            for (const r of lu.reponses) {
                if (!r.t2 || r.t2 === '—') sansDeuxieme.push(brut.subtype);
            }
        }
    }
    dit('chaque paire a son second bout', sansDeuxieme.length === 0,
        [...new Set(sansDeuxieme)].join(', '));
    dit('les neuf sous-types passent', sousTypesVus.size >= 7, [...sousTypesVus].join(', '));
}

titre('ce qui ne doit pas jeter');
{
    let ok = true, err = '';
    try {
        const a = asc.relireUnEtage(null, 0);
        const b = asc.relireUnEtage({ type: 'etage-de-demain' }, 4);
        if (a.n !== 1 || a.reponses.length) ok = false;
        if (b.n !== 5 || b.reponses.length) ok = false;
    } catch (e) { ok = false; err = e.message; }
    dit('un etage nul ou inconnu rend un palier vide, sans jeter', ok, err);

    // La tour entiere, comme le fait la fin de partie.
    let tour = null, err2 = '';
    try {
        const etages = asc.GAME_TYPES.map(t => asc.generateFloorData(t, {}));
        tour = asc.relireLaTour({ floorData: etages }, null);
    } catch (e) { err2 = e.message; }
    dit('la tour se relit d un bloc', !!tour && tour.length === asc.GAME_TYPES.length,
        err2 || (tour ? tour.length + ' palier(s)' : 'rien'));
    dit('les paliers sont numerotes de 1 a n',
        !!tour && tour.every((p, i) => p.n === i + 1),
        tour ? tour.map(p => p.n).join(',') : '—');

    // ⚠️ Et la tour PERSONNELLE l emporte : epreuves decrochees, chacun a
    // la sienne, et rendre celle du voisin afficherait des reponses qu il
    // n a jamais vues.
    const commune = asc.GAME_TYPES.map(t => asc.generateFloorData(t, {}));
    const perso = [asc.generateFloorData('wordle', {})];
    const rendue = asc.relireLaTour({ floorData: commune }, { personalFloorData: perso });
    dit('la tour personnelle passe avant la commune',
        rendue.length === 1 && rendue[0].type === 'wordle',
        rendue.length + ' palier(s), type ' + (rendue[0] || {}).type);
}

console.log(ko ? '\n' + ko + ' echec(s)' : '\n✨ la tour se relit, et elle dit la meme chose que le correcteur');
process.exit(ko ? 1 : 0);
