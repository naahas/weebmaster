// ══════════════════════════════════════════════════════════════════
// 🖼️ LES IMAGES D'UNE QUESTION DU QUIZ — qui est nommé, de quelle série
// ══════════════════════════════════════════════════════════════════
// Le Classique n'avait aucune image. Ce module relie une question aux
// portraits qu'on a déjà (rushpic, trois viviers : Rush, Codanime, Clash)
// et à la jaquette de sa série (animepic). Rien n'est saisi à la main :
// tout se déduit du TEXTE de la question et de sa série.
//
// Mesuré sur la banque le 14 déc. 2026 (2 071 questions) : 1 827 ont une
// série illustrable, 1 055 nomment un perso dont on a le portrait, et
// 236 ont un perso pour BONNE RÉPONSE.
//
// ⚠️ TROIS RÈGLES, et ce sont elles qui empêchent l'image de souffler :
// - `persos` : seulement les persos nommés dans la QUESTION — jamais un
//   perso qui serait aussi le nom d'une réponse ;
// - `distribution` : le reste du casting de la série, MOINS tout perso dont
//   le nom figure dans UNE des réponses (pas seulement la bonne : sinon on
//   élimine les mauvaises en regardant qui n'est pas à l'écran) ;
// - `reponse` : le portrait de la bonne réponse, qui ne doit partir qu'À LA
//   RÉVÉLATION — jamais avec la question.
// ══════════════════════════════════════════════════════════════════
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const cle = (s) => norm(s).replace(/[^a-z0-9]/g, '');
const mots = (t) => ' ' + norm(t).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const identifiant = (nom) => norm(nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Le quiz et les viviers n'écrivent pas les séries pareil.
const ALIAS = {
    shingekinokyojin: 'attackontitan', nanatsunotaizai: 'sevendeadlysins',
    jojosbizarreadventure: 'jojo', katekyohitmanreborn: 'reborn',
    hunterxhunter: 'hunterhunter', kimetsunoyaiba: 'demonslayer',
};
const serieCle = (s) => { const k = cle(s); return ALIAS[k] || k; };
// Et la jaquette porte encore un autre nom de fichier.
const JAQUETTE = {
    shingekinokyojin: 'attackontitan', nanatsunotaizai: 'sevendeadlysins',
    jojosbizarreadventure: 'jojo', katekyohitmanreborn: 'reborn',
    hunterhunter: 'hunterxhunter2011', kimetsunoyaiba: 'demonslayer',
};

let INDEX = null;
function charger() {
    if (INDEX) return INDEX;
    const fs = require('fs');
    const path = require('path');
    const casting = {};   // serieCle → Map(img → { noms:Set, nom, img })
    const ajouter = (anime, nom, alias, img) => {
        if (!anime || !nom || !img) return;
        if (!fs.existsSync(path.join(__dirname, 'src/img/rushpic', img))) return;
        const k = serieCle(anime);
        const m = casting[k] || (casting[k] = new Map());
        // Un même perso peut avoir deux fichiers (erza / erza-fairytail) :
        // on ne garde que le premier nom vu.
        for (const e of m.values()) if (cle(e.nom) === cle(nom)) { for (const a of alias || []) e.noms.add(a); return; }
        if (!m.has(img)) m.set(img, { nom, img, noms: new Set([nom, ...(alias || [])]) });
    };
    const lire = (f) => { try { const d = require('./' + f); return d.personnages || d; } catch (e) { return []; } };
    for (const p of lire('rushdata.json')) ajouter(p.anime, p.nom, p.alias, p.img);
    for (const p of lire('codanimedata.json')) ajouter(p.anime, p.nom, [], p.img);
    for (const p of lire('clash-favoris.json')) ajouter(p.anime, p.nom, [], p.img);
    // Les jaquettes : celles de l'anime (animepic) d'abord, puis les couvertures
    // de manga (mangapic), où vivent aussi les 21 séries de la banque qui
    // n'avaient rien — récupérées sur AniList le 14 déc. 2026, et nommées
    // `identifiant(nom de la série DANS LE QUIZ)`.
    const jaquettes = {};
    for (const dossier of ['mangapic', 'animepic']) {
        for (const f of fs.readdirSync(path.join(__dirname, 'src/img', dossier))) {
            jaquettes[cle(f.replace(/\.\w+$/, ''))] = '/' + dossier + '/' + f;
        }
    }
    // Les planches : src/img/planches/<serie>/*.webp, quatre ou cinq pages par
    // série, choisies à la main. Le dossier porte le nom de la série du quiz.
    const planches = {};
    const racine = path.join(__dirname, 'src/img/planches');
    if (fs.existsSync(racine)) for (const d of fs.readdirSync(racine)) {
        const dir = path.join(racine, d);
        if (!fs.statSync(dir).isDirectory()) continue;
        const f = fs.readdirSync(dir).filter((n) => /.webp$/i.test(n)).sort();
        if (f.length) planches[cle(d)] = f.map((n) => '/planches/' + d + '/' + n);
    }
    INDEX = { casting, jaquettes, planches };
    return INDEX;
}

// Un nom est « dans » un texte s'il y est en mots entiers, trois lettres au moins.
const contient = (texte, e) => [...e.noms].some((n) => { const m = mots(n).trim(); return m.length >= 3 && texte.includes(' ' + m + ' '); });

function illustrer(q, { tailleDistribution = 8 } = {}) {
    const { casting, jaquettes, planches } = charger();
    const k = serieCle(q.serie);
    const C = casting[k] ? [...casting[k].values()] : [];
    const reponses = [1, 2, 3, 4, 5, 6].map((i) => q['answer' + i]).filter(Boolean);
    const T = mots(q.question);
    const R = reponses.map(mots);
    const dansUneReponse = (e) => R.some((r) => contient(r, e));
    const bonne = mots(q['answer' + q.coanswer]).trim();
    const persos = C.filter((e) => contient(T, e) && !dansUneReponse(e)).map((e) => ({ nom: e.nom, img: '/rushpic/' + e.img }));
    const rep = C.find((e) => [...e.noms].some((n) => mots(n).trim() === bonne));
    const pris = new Set(persos.map((p) => p.img));
    const distribution = C.filter((e) => !dansUneReponse(e) && !pris.has('/rushpic/' + e.img))
        .slice(0, 60).sort(() => Math.random() - 0.5).slice(0, tailleDistribution)
        .map((e) => ({ nom: e.nom, img: '/rushpic/' + e.img }));
    return {
        jaquette: jaquettes[JAQUETTE[cle(q.serie)] || cle(q.serie)] || null,
        planches: planches[cle(q.serie)] || planches[JAQUETTE[cle(q.serie)] || ''] || [],
        persos,
        distribution,
        reponse: rep ? { nom: rep.nom, img: '/rushpic/' + rep.img } : null,
    };
}

// La seule chose que le quiz EN JEU envoie : la jaquette de la série, pour le
// tome posé à gauche de la carte. La série est déjà écrite sur la carte, la
// couverture ne dit rien de plus — elle peut voyager avec la question.
function jaquetteDe(serie) {
    if (!serie) return null;
    const { jaquettes } = charger();
    return jaquettes[JAQUETTE[cle(serie)] || cle(serie)] || null;
}

module.exports = { illustrer, serieCle, jaquetteDe };
