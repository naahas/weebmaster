// ═══════════════════════════════════════════
// 🏔️ ASCENSION — Server Logic
// ═══════════════════════════════════════════

const ASCENSION_DATA = require('./ascensiondata.json');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ══════════ Ce qui ne doit pas sortir d'ici ══════════
// Le serveur est autoritaire, mais cela ne sert a rien si la reponse voyage
// dans le message. Trois vecteurs se cumulaient : le nom du fichier image, les
// identifiants, et les champs que le client n'affiche jamais.

// ── Le nom du fichier ──
// « sora.png » sous un portrait qu'on doit nommer, c'est la solution ecrite
// dans le DOM. Les images voyagent donc sous un jeton, que le serveur seul sait
// retourner en chemin. Le sel change a chaque demarrage : un jeton releve
// aujourd hui ne vaudra plus rien demain.
// Le Rush souffrait de la même fuite : le mécanisme vit maintenant dans son
// propre module, et les deux modes y puisent.
const JETONS = require('./jetons-images.js');
JETONS.recenser('ascensionpic');

const urlImage = (nom) => JETONS.urlImage('ascensionpic', nom);

// 👁️ LA CIBLE DE L'ŒIL, PORTRAIT COMPRIS — et le portrait sous un jeton
// MASQUÉ, ce qui est tout l'enjeu de cette fonction.
//
// L'étage montre six portraits, les retourne, puis demande « trouve Nagi ».
// Poser le visage de Nagi sous la consigne avec son adresse habituelle,
// c'était écrire la réponse dans la page : les six cartes portent déjà cette
// adresse, et comparer deux `src` suffisait à savoir laquelle cliquer. Le
// masque donne au même fichier une seconde adresse, qui ne se rapproche pas
// de la première.
//
// ⚠️ POURQUOI LE PORTRAIT, ALORS QUE LE NOM SUFFISAIT : l'Œil est le seul
// étage de la tour qui demande de la MÉMOIRE et non du savoir — il existe
// pour laisser une chance à qui ne connaît pas les séries. Ne donner qu'un
// nom le contredisait : il fallait d'abord savoir à quoi « Nagi » ressemble.
// Avec le visage, il ne reste que l'emplacement à retrouver, qui EST
// l'épreuve.
//
// ⚠️ CE N'EST PAS POUR LA CIBLE. Sa grille à elle reste FACE VISIBLE : y
// montrer le portrait demandé désignerait la carte, sans mémoire d'aucune
// sorte. Les deux étages se ressemblent, la raison les sépare.
//
// ℹ️ Ce que le masque ne couvre pas, et c'est assumé : rien n'empêche de
// télécharger les sept images et de comparer leurs octets. On ferme la page,
// pas le réseau — et c'est la ligne que tient déjà tout le reste du mode.
function cibleOeil(floorData, cible) {
    if (!cible) return null;
    const c = (floorData.characters || []).find(x => x.id === cible.id);
    return {
        name: cible.name,
        img: (c && c.img) ? JETONS.urlImageMasquee('ascensionpic', c.img, floorData.grain) : null,
    };
}

// ── Les portraits sans fichier ──
// Un personnage dont l'image manque tirait une carte vide, sur laquelle il n'y
// avait rien a reconnaitre — et le chronometre tournait quand meme. On l'ecarte
// des tirages plutot que de le montrer, en le disant assez fort pour qu'on
// pense a poser le fichier : il revient de lui-meme le jour ou il existe.
//
// ⚠️ Le retirer de « characters » ne suffit pas. Les tables de liaisons le
// designent par son IDENTIFIANT, et leurs generateurs retombent sur cet
// identifiant brut quand l'annuaire ne le connait plus : la Liaison affichait
// une carte vide portant « chichi » en minuscules, exactement ce qu'on
// cherchait a eviter. Le message disait « ecartes des tirages » et c'etait faux
// pour cinq epreuves sur neuf. On emporte donc les lignes qui le citent.
//
// La MEME carte vide sortait d'un identifiant simplement mal tape dans
// « couples », « rivals », « techniques », « weapons » ou « same_voice » : ces
// tables ne designent pas les personnages par leur nom mais par leur « id », et
// rien ne verifiait qu'il existe. Les deux cas se traitent donc ensemble — un
// personnage qu'on ne peut pas montrer, qu'il ait perdu son fichier ou n'ait
// jamais existe, ne doit pas atteindre l'ecran.
{
    const absents = (ASCENSION_DATA.characters || []).filter(c => c.img && !JETONS.connait('ascensionpic', c.img));
    const perdus = new Set(absents.map(c => c.id));
    if (perdus.size) {
        ASCENSION_DATA.characters = (ASCENSION_DATA.characters || []).filter(c => !perdus.has(c.id));
        console.warn('⚠️ Ascension : ' + absents.length + ' portrait(s) sans fichier, ecarte(s) des tirages — '
            + absents.map(c => c.id + ' (' + c.img + ')').join(', '));
    }

    // Chaque table designe ses personnages a sa facon.
    const connus = new Set((ASCENSION_DATA.characters || []).map(c => c.id));
    const CITES = {
        couples: (l) => [l.char1, l.char2],
        rivals: (l) => [l.char1, l.char2],
        techniques: (l) => [l.character],
        weapons: (l) => [l.character],
        same_voice: (l) => l.chars || [],
    };
    const emportees = [], inconnus = new Set();
    for (const table of Object.keys(CITES)) {
        const avant = (ASCENSION_DATA[table] || []).length;
        ASCENSION_DATA[table] = (ASCENSION_DATA[table] || []).filter(l => {
            const mauvais = CITES[table](l).filter(id => id && !connus.has(id));
            for (const id of mauvais) if (!perdus.has(id)) inconnus.add(table + '.' + id);
            // Une meme voix en reunit trois : on ne jette la ligne que s'il en
            // reste au moins deux, sinon un absent en emporterait deux valides.
            if (table === 'same_voice') {
                l.chars = (l.chars || []).filter(id => connus.has(id));
                return l.chars.length >= 2;
            }
            return mauvais.length === 0;
        });
        const perdues = avant - ASCENSION_DATA[table].length;
        if (perdues) emportees.push(perdues + ' ' + table);
    }

    if (inconnus.size) {
        console.warn('⚠️ Ascension : ' + inconnus.size + ' liaison(s) citent un personnage qui n\'existe pas — '
            + 'ces tables designent par l\'« id » de « characters », pas par le nom : ' + [...inconnus].join(', '));
    }
    if (emportees.length) {
        console.warn('⚠️ Ascension : ' + emportees.join(', ') + ' retiree(s) des tirages, faute d\'un personnage montrable.');
    }
}

// ── Les identifiants ──
// Ils portaient le nom du personnage (« sora »), et pire : a la Liaison, une
// paire portait le meme des deux cotes. Le fil se lisait dans le message sans
// regarder l'ecran. On renumerote donc tout ce qui sort, en reportant la
// correspondance sur les champs qui designent les reponses.
function anonymiserEtage(d) {
    if (!d) return d;

    if (d.type === 'guess' || d.type === 'silhouette') {
        d.characters.forEach((c, i) => { c.id = 'c' + i; });
        return d;
    }

    if (d.type === 'oeil') {
        // Sans ca l identifiant valait le nom : « naruto » sur la carte disait
        // qui elle montrait, et il n y avait plus rien a retenir.
        const neuf = new Map();
        d.characters.forEach((c, i) => { neuf.set(c.id, 'c' + i); c.id = 'c' + i; });
        if (d.targets) d.targets = d.targets.map(t => ({ id: neuf.get(t.id) || t.id, name: t.name }));
        return d;
    }

    if (d.type === 'target') {
        const neuf = new Map();
        d.characters.forEach((c, i) => { neuf.set(c.id, 'c' + i); c.id = 'c' + i; });
        // Une cible se reconnait par son nom : deux personnages homonymes
        // partagent la reponse, et le serveur l'accepte deja ainsi.
        d.targets = d.targets.map(t => ({ id: neuf.get(t.id) || t.id, name: t.name }));
        return d;
    }

    if (d.type === 'intruder') {
        const neuf = new Map();
        d.characters.forEach((c, i) => { neuf.set(c.id, 'c' + i); c.id = 'c' + i; });
        d.targetIds = (d.targetIds || []).map(id => neuf.get(id) || id);
        return d;
    }

    if (d.type === 'match') {
        const gauche = new Map(), droite = new Map();
        d.left.forEach((n, i) => { gauche.set(n.id, 'g' + i); });
        d.right.forEach((n, i) => { droite.set(n.id, 'd' + i); });
        d.pairs = (d.pairs || []).map(p => ({
            leftId: gauche.get(p.leftId) || p.leftId,
            rightId: droite.get(p.rightId) || p.rightId,
        }));
        d.left.forEach((n, i) => { n.id = 'g' + i; });
        d.right.forEach((n, i) => { n.id = 'd' + i; });
        return d;
    }

    return d;
}


// Cliquer au hasard sur les vingt-quatre cartes battait le jeu. Une erreur
// ferme donc la grille deux secondes — cote serveur, sinon un rechargement
// suffirait a s en affranchir.
const PENALITE_MS = 1000;

// L'ampoule de « Devine le perso » : un joker par étage, qui livre le nom d'un
// portrait. Elle ne s'allume qu'au bout de trois bonnes réponses — plus tôt,
// elle remplacerait le jeu au lieu de débloquer celui qui sèche sur un seul
// visage. Le compte est tenu ici : le client ne fait que l'afficher.
const SEUIL_JOKER_GUESS = 3;

// Un grimpeur qui ferme son onglet continuait de monter : personne ne répondait
// pour lui, mais chaque minuteur expiré le poussait d'un étage, et il finissait
// par atteindre le sommet — déclenchant la mort subite et gagnant la partie
// sans être là. On lui laisse de quoi revenir d'un rafraîchissement, puis on le
// fige. Le délai doit rester bien plus long qu'un rechargement (deux ou trois
// secondes) et guère plus qu'un étage, pour qu'un absent n'en gagne pas trois.
const GRACE_DECONNEXION_MS = parseInt(process.env.GRACE_DECONNEXION, 10) || 30000;

// Parti pour de bon, ou seulement en train de recharger sa page ?
function absentPourDeBon(gameState, pp) {
    if (pp.parti) return true;
    const joueur = gameState.players.get(pp.socketId);
    if (!joueur || !joueur.disconnectedAt) return false;
    return Date.now() - joueur.disconnectedAt > GRACE_DECONNEXION_MS;
}

// ⏳ Regarder un écran sans remonter toute la tour.
// « ASC_ETAGE_FORCE » impose le premier étage de chaque partie : « wordle », ou
// « match:anime_author » pour viser un sous-type de Liaison. Les étages suivants
// restent tirés au sort. Rien à défaire dans le code — on retire la variable et
// tout revient au hasard —, et un avertissement au démarrage évite de l'oublier
// en ligne.
const ETAGE_FORCE = (() => {
    const brut = (process.env.ASC_ETAGE_FORCE || '').trim();
    if (!brut) return null;
    const [type, subtype] = brut.split(':');
    return { type: type, subtype: subtype || null };
})();

// ⏳ Et « ASC_ETAGE_FORCE_TOUS » verrouille TOUTE la tour sur cet étage, au
// lieu du seul premier. Sans elle, éprouver un écran demandait de relancer une
// partie a chaque essai — les trois variantes de L Œil ne se voient pas en un
// tour. Elle ne sert a rien sans ASC_ETAGE_FORCE.
const TOUS_ETAGES_FORCES = !!ETAGE_FORCE && !!(process.env.ASC_ETAGE_FORCE_TOUS || '').trim();

if (ETAGE_FORCE) {
    console.warn('⏳ Ascension : ' + (TOUS_ETAGES_FORCES ? 'TOUS les étages forcés' : 'premier étage forcé')
        + ' sur « ' + ETAGE_FORCE.type
        + (ETAGE_FORCE.subtype ? ':' + ETAGE_FORCE.subtype : '')
        + ' » (ASC_ETAGE_FORCE). Retirer la variable pour revenir au tirage.');
}

// ═══ 🔡 Le sac du Wordle ═══
//
// L'indice affiché sous les cases — « Trouve le nom du personnage · Bleach »
// — est l'anime du personnage, retrouvé par son nom dans « characters ».
//
// ⚠️ Il faut chercher AUSSI dans les alias. « FRIEZA » n'est le nom principal
// de personne : c'est un alias de « Freezer ». Idem « MUSTANG » pour « Roy
// Mustang ». Ces mots-là sortaient sans indice, et rien ne le disait —
// quatre-vingt-douze personnages portent des alias, le trou était large.
//
// Reste le nom qui n'existe nulle part : Beerus, Ryûk. Pour ceux-là on écrit
// { "mot": "RYUK", "anime": "Death Note" } au lieu du mot seul.
//
// ⚠️ Et le mot est ECARTE quand son anime EST la réponse. Annoncer « Naruto »
// sous les lettres de NARUTO donnerait l'étage — mais se contenter de retirer
// l'indice ne suffisait pas : l'ABSENCE d'indice en est une. Un joueur qui
// voit la ligne vide sait que le personnage porte le nom de son anime, et il
// n'y en avait que deux dans tout le sac. On ne donnait pas la réponse, on
// donnait de quoi la trouver en deux essais. Un mot qui ne peut pas porter
// d'indice n'a donc rien à faire ici.
const WORDLE_SAC = (() => {
    const parNom = {};
    for (const c of ASCENSION_DATA.characters || []) {
        if (!c || !c.anime) continue;
        if (c.name) parNom[c.name.toUpperCase()] = c.anime;
        for (const a of c.aliases || []) if (a) parNom[a.toUpperCase()] = c.anime;
    }
    const sans = [];
    const sansIndice = [];
    const mots = (ASCENSION_DATA.wordle_words || []).map(e => {
        const objet = !!e && typeof e === 'object';
        const brut = objet ? e.mot : e;
        if (!brut) return null;
        const MOT = String(brut).toUpperCase();
        const anime = (objet && e.anime) || parNom[MOT] || null;
        if (!anime) sans.push(MOT);
        // Son anime porte son nom : on l'écarte plutôt que de le servir muet.
        if (anime && anime.toUpperCase() === MOT) { sansIndice.push(MOT); return null; }
        return { raw: MOT, groups: [MOT.length], anime };
    }).filter(Boolean);

    if (sans.length) {
        console.warn('⚠️ Wordle : ' + sans.length + ' mot(s) sans indice d\'anime — introuvables dans '
            + '« characters », alias compris. Écrire { "mot": "…", "anime": "…" } : ' + sans.join(', '));
    }
    if (sansIndice.length) {
        console.log('🔡 Wordle : ' + sansIndice.length + ' mot(s) écarté(s), leur anime porte leur nom — '
            + sansIndice.join(', '));
    }
    console.log('🔡 Wordle : ' + mots.length + ' nom(s) de personnage, tous avec indice');
    return mots;
})();

// ═══ 🔤 Le sac de l'Anagramme ═══
//
// Deux listes NOMMÉES dans « ascensiondata.json » — « scramble_characters » et
// « scramble_animes » —, sur le modèle de « wordle_words ».
//
// L'anagramme se servait auparavant dans « characters » et « animes » en
// entier, filtrés à la volée sur la forme du nom. On ne pouvait donc pas en
// retirer un mot sans le retirer aussi de Devine le perso, de Cible, de
// l'Intrus et de la Liaison. Or cet étage-ci demande du mainstream — remettre
// dans l'ordre les lettres d'un personnage qu'on ne connaît pas ne se devine
// pas, ça se subit —, là où les autres vivent très bien avec du plus pointu.
// D'où une liste à part : on y ajoute et on en retire sans toucher au reste.
//
// Les deux listes n'ont AUCUN effet ailleurs. Un nom qui n'y figure pas reste
// jouable partout ailleurs.
//
// Une liste vide ou absente fait retomber sa moitié sur l'ancien filtre : le
// mode ne peut pas se retrouver sans mots à cause d'une clef mal orthographiée.
const SCRAMBLE_MIN = 4, SCRAMBLE_MAX = 10;

// Un seul mot de lettres, ni espace ni tiret ni chiffre : mélanger les lettres
// de « One Piece » n'aurait pas de sens, et « C-18 » encore moins.
function scrambleFormeOk(nom) {
    return !!nom && /^[A-Z]+$/i.test(nom)
        && nom.length >= SCRAMBLE_MIN && nom.length <= SCRAMBLE_MAX;
}

// L'indice affiché sous les lettres — « Reconstitue le nom du personnage ·
// Bleach » — est l'anime du personnage. Il se retrouve TOUT SEUL, par le nom :
// le serveur cherche l'entrée dans « characters » et en tire son anime. Écrire
// le nom dans la liste suffit donc, dans l'immense majorité des cas.
//
// Reste le personnage qui n'existe nulle part ailleurs. Il n'a pas de portrait,
// donc rien à faire dans « characters » — l'y mettre le ferait tirer par Devine
// le perso, Cible et l'Intrus, qui montreraient une carte vide. Pour celui-là,
// on écrit { "nom": "Ryuk", "anime": "Death Note" } au lieu du nom seul, et
// l'indice est donné à la main.
//
// « hint » est enfin retiré quand le personnage porte le nom de son anime :
// annoncer « Naruto » sous les lettres de NARUTO donnerait la réponse.
// Fonction pure du contenu des listes : la suite de test lui donne des listes
// fabriquées et vérifie les trois écritures sans toucher au fichier de données.
// « parNom » est l'annuaire des personnages, name majuscule → entrée.
function construireSacScramble(listePersos, listeAnimes, parNom) {
    const refuses = [], inconnus = [];

    const persos = (listePersos || []).map(entree => {
        const objet = !!entree && typeof entree === 'object';
        const nom = objet ? entree.nom : entree;
        if (!scrambleFormeOk(nom)) { refuses.push(objet ? JSON.stringify(entree) : String(entree)); return null; }
        const donne = objet && entree.anime;
        const c = parNom[nom.toUpperCase()];
        if (!donne && !c) inconnus.push(nom);
        const anime = donne || (c && c.anime);
        return {
            word: nom.toUpperCase(),
            hint: anime && anime.toUpperCase() !== nom.toUpperCase() ? anime : null,
        };
    }).filter(Boolean);

    const animes = (listeAnimes || []).map(nom => {
        if (!scrambleFormeOk(nom)) { refuses.push(String(nom)); return null; }
        return { word: nom.toUpperCase(), hint: null };
    }).filter(Boolean);

    return { persos, animes, refuses, inconnus };
}

const SCRAMBLE_SAC = (() => {
    const parNom = {};
    for (const c of ASCENSION_DATA.characters || []) {
        if (c && c.name) parNom[c.name.toUpperCase()] = c;
    }
    const sac = construireSacScramble(
        ASCENSION_DATA.scramble_characters, ASCENSION_DATA.scramble_animes, parNom);

    // On ne jette rien en silence : une entrée mal formée disparaîtrait sans
    // que personne ne le sache, et la liste est faite pour être éditée à la main.
    if (sac.refuses.length) {
        console.warn('⚠️ Anagramme : ' + sac.refuses.length + ' entrée(s) écartée(s) — il faut un seul mot de '
            + SCRAMBLE_MIN + ' à ' + SCRAMBLE_MAX + ' lettres : ' + sac.refuses.join(', '));
    }
    if (sac.inconnus.length) {
        console.warn('⚠️ Anagramme : ' + sac.inconnus.length + ' nom(s) absent(s) de « characters », donc SANS '
            + 'INDICE d\'anime — écrire { "nom": "…", "anime": "…" } pour le donner à la main : '
            + sac.inconnus.join(', '));
    }
    const donnesMain = (ASCENSION_DATA.scramble_characters || []).filter(e => !!e && typeof e === 'object').length;
    console.log('🔤 Anagramme : ' + sac.persos.length + ' personnages, ' + sac.animes.length + ' animes'
        + (donnesMain ? ' (' + donnesMain + ' indice(s) donné(s) à la main)' : ''));
    return sac;
})();

// ═══ 🗓️ Ce que « l'ordre chronologique » peut servir ═══
//
// Une série n'entre dans le tirage que si elle réunit CINQ entrées, que chacune
// porte un titre, et que TOUTES ses vignettes sont sur le disque. Un titre vide
// est une donnée en cours de saisie, une vignette absente est une carte muette
// devant laquelle le chronomètre tourne quand même — c'est exactement ce qui
// est arrivé à un portrait de Liaison. On écarte la série entière plutôt que de
// la servir amputée, et elle revient d'elle-même le jour où elle est complète.
//
// Le compte est refait à chaque appel, et non figé au démarrage : poser les
// images pendant que le serveur tourne suffirait presque, s'il ne fallait pas
// aussi les recenser (« JETONS.recenser » ne passe qu'au lancement).
function ORDRE_JOUABLE() {
    const saveurs = [];
    for (const [subtype, source, dossier] of [
        ['arcs', ASCENSION_DATA.arcs, 'ascensionarcs'],
        ['openings', ASCENSION_DATA.openings, 'ascensionops'],
    ]) {
        for (const anime of Object.keys(source || {})) {
            const liste = source[anime] || [];
            if (liste.length < 5) continue;
            if (liste.some(x => !x || !x.name)) continue;
            const manquantes = liste.filter(x => {
                const img = x.img || ('arc_' + slugifyArc(x.name) + '.webp');
                return !JETONS.connait('ascensionpic', dossier + '/' + img);
            });
            if (manquantes.length) continue;
            saveurs.push({ subtype, anime, dossier, liste });
        }
    }
    return saveurs;
}

// Un état des lieux au démarrage : c'est la seule facon de savoir ce qui reste
// a produire sans lancer une partie et esperer tomber dessus.
{
    const pret = new Set(ORDRE_JOUABLE().map(s => s.subtype + '/' + s.anime));
    const attente = [];
    for (const [subtype, source, dossier] of [
        ['arcs', ASCENSION_DATA.arcs, 'ascensionarcs'],
        ['openings', ASCENSION_DATA.openings, 'ascensionops'],
    ]) {
        for (const anime of Object.keys(source || {})) {
            if (pret.has(subtype + '/' + anime)) continue;
            const liste = source[anime] || [];
            let raison;
            if (liste.length < 5) raison = liste.length + ' entree(s), il en faut 5';
            else if (liste.some(x => !x || !x.name)) raison = 'titre(s) a completer';
            else {
                const n = liste.filter(x => !JETONS.connait('ascensionpic',
                    dossier + '/' + (x.img || ('arc_' + slugifyArc(x.name) + '.webp')))).length;
                raison = n + ' vignette(s) sur ' + liste.length + ' a poser';
            }
            attente.push(anime + ' [' + subtype + '] : ' + raison);
        }
    }
    console.log('🗓️ Ordre chronologique : ' + pret.size + ' serie(s) jouable(s)');
    if (attente.length) console.warn('   en attente — ' + attente.join(' | '));
}

const GAME_TYPES = [
    'guess',      // Devine le perso (5 images, tape les noms)
    'target',     // Cible (30 persos, 5 consignes "clique sur X")
    'intruder',   // Intrus (30 persos, trouve les 3 pas du bon anime)
    // 'wordle' : RETIRÉ le 9 déc. 2026 (refonte). Son code reste, il n'est plus tiré.
    'order',      // Classer des arcs par ordre
    'match',      // Relie (perso→anime, couples, techniques, armes, rivaux, voix, studio)
    'scramble',   // Anagramme : lettres mélangées du nom d'un perso, à remettre dans l'ordre
    'oeil',       // L'Œil : cinq portraits clignotent puis se retournent — de mémoire
    'frise',      // Frise : cinq séries à ranger de la plus ancienne à la plus récente
    'jaquette',   // Jaquette : une jaquette zoomée qui se dévoile, on nomme la série
    'paires',     // Paires : douze cartes face cachée, deux personnages par série
    'silhouette', // Silhouette : un personnage en pied, noirci, à nommer
];

// ── Les silhouettes ──
// ⚠️ AUCUNE DONNÉE À TENIR : le dossier EST la liste. Un fichier
// `ascensionpic/ascensionsil/<id>.webp` suffit, où <id> est celui d'une fiche
// de `characters` — c'est elle qui donne le nom, la série et les ALIAS
// (Ryuzaki pour L, Rivaille pour Levi). Un fichier sans fiche est écarté et
// nommé au démarrage.
// L'image doit être DÉTOURÉE (fond transparent) : l'ombre est un
// `brightness(0)` côté client, qui noircirait un fond blanc avec le reste.
// `npm run silhouettes -- <dossier>` détoure les `sil_<id>.jpg` d'un dossier.
// Le nom du fichier dit la réponse, d'où le jeton, comme partout ailleurs.
const DOSSIER_SIL = 'ascensionsil';
const SIL_PAR_ETAGE = 3;
let SILHOUETTES = null;
function silhouettes() {
    if (SILHOUETTES) return SILHOUETTES;
    const dir = path.join(__dirname, 'src', 'img', 'ascensionpic', DOSSIER_SIL);
    let fichiers = [];
    try { fichiers = fs.readdirSync(dir).filter(f => /\.webp$/i.test(f)); } catch (e) { fichiers = []; }
    const parId = new Map(ASCENSION_DATA.characters.map(c => [String(c.id).toLowerCase(), c]));
    const orphelins = [];
    SILHOUETTES = [];
    for (const f of fichiers) {
        const c = parId.get(f.replace(/\.webp$/i, '').toLowerCase());
        if (!c) { orphelins.push(f); continue; }
        SILHOUETTES.push({ fichier: DOSSIER_SIL + '/' + f, name: c.name, anime: c.anime, aliases: c.aliases || [] });
    }
    console.log('🌑 Silhouettes : ' + SILHOUETTES.length + ' personnage(s)'
        + (orphelins.length ? ' — sans fiche dans characters : ' + orphelins.join(', ') : ''));
    return SILHOUETTES;
}
silhouettes();

// ── Les séries de Frise et de Jaquette ──
// L'axe Épisodes de Clash porte déjà ce qu'il faut : le nom, le titre MAL,
// la date de première diffusion et une jaquette dans `src/img/animepic`.
// On ne garde que les plus connues (au nombre de membres MAL) : une jaquette
// qu'on n'a jamais vue ne se reconnaît pas, elle se subit.
JETONS.recenser('animepic');
const SERIES_CONNUES_MAX = 150;
let SERIES_CONNUES = null;
function seriesConnues() {
    if (SERIES_CONNUES) return SERIES_CONNUES;
    let brut = [];
    try { brut = require('./clash-episodes.json'); } catch (e) { brut = []; }
    // Même fabrique de nom de fichier que Clash (`identifiant`, server-clash.js)
    const fichier = (nom) => String(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.webp';
    SERIES_CONNUES = brut
        .map(s => ({ nom: s.nom, titre: s.titre || s.nom, an: parseInt(String(s.debut || '').slice(0, 4), 10),
            membres: s.membres || 0, img: fichier(s.nom) }))
        .filter(s => s.an && JETONS.connait('animepic', s.img))
        .sort((a, b) => b.membres - a.membres)
        .slice(0, SERIES_CONNUES_MAX);
    return SERIES_CONNUES;
}
const urlJaquette = (img) => JETONS.urlImage('animepic', img);

// La jaquette d'une série de `ASCENSION_DATA.animes` (Liaison « série → auteur,
// studio, année »). Même fabrique de nom que Clash ; et pour les séries que la
// tour nomme autrement, une table à la main. Plusieurs saisons pointent sur la
// MÊME jaquette (les parties de JoJo) : le tirage n'en prend donc qu'une par
// grille, sinon deux cartes identiques réclameraient deux réponses.
const JAQUETTE_ALIAS = {
    'hunterhunter': 'hunter-x-hunter-2011.webp', 'onepunchmans1': 'one-punch-man.webp',
    'parasite': 'parasyte.webp', 'attackontitans1': 'attack-on-titan.webp', 'attackontitans3': 'attack-on-titan.webp',
    'jojopart3': 'jojo.webp', 'jojopart5': 'jojo.webp', 'jojopart7': 'jojo.webp', 'datealives3': 'date-a-live.webp',
};
function jaquetteDeSerie(nom) {
    const f = String(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.webp';
    if (JETONS.connait('animepic', f)) return f;
    const a = JAQUETTE_ALIAS[String(nom).toLowerCase().replace(/[^a-z0-9]/g, '')];
    return a && JETONS.connait('animepic', a) ? a : null;
}
// Cinq séries pour une Liaison « série → X » : une valeur de X par grille (sinon
// pas de solution), une jaquette par grille, et seulement des séries QUI EN ONT
// une — mêler cartes illustrées et cartes nues se lirait comme un oubli.
function cinqSeries(animes, cle) {
    const vues = new Set(), jaqs = new Set(), prises = [];
    for (const a of shuffle(animes)) {
        const jaq = jaquetteDeSerie(a.name), k = cle(a);
        if (!jaq || vues.has(k) || jaqs.has(jaq)) continue;
        vues.add(k); jaqs.add(jaq); prises.push(Object.assign({}, a, { jaq }));
        if (prises.length === 5) break;
    }
    return prises;
}

// Une réponse de Jaquette : le nom affiché, le titre MAL, ou le début de l'un
// des deux s'il en couvre au moins 60 % (« kaguya » pour Kaguya-sama).
function nomDeSerieOk(floorData, guess) {
    const v = normalize(guess);
    if (!v) return false;
    return [floorData.nom, floorData.titre].filter(Boolean).map(normalize)
        .some(b => b === v || (v.length >= 4 && b.startsWith(v) && v.length >= b.length * 0.6));
}

// Une seule façon de rendre ce qu’on a retenu : cliquer la carte.
//
// ⚠️ Deux autres ont existé et ont été retirées, pour la même raison :
// elles n'apportaient rien. « numeros » posait une rangée de chiffres sous
// des cartes qui portent déjà leur numéro au dos — un doublon. « saisie »
// demandait de TAPER le nom du personnage d’un rang donné : ce n’était plus
// de la mémoire mais de la connaissance, et cet étage existe justement pour
// laisser une chance à qui ne connaît pas les animes.
const OEIL_VARIANTES = ['places'];

// Une seconde, comme les autres étages (Adem, 10 déc. 2026 — trois secondes
// faisaient attendre pour rien). Ce n'est plus la pénalité qui empêche de
// cliquer en rafale : une erreur remet la série à ZÉRO, il faut tout refaire.
const OEIL_PENALITE_MS = 1000;

const MATCH_SUBTYPES = [
    'char_anime',   // Perso → anime
    'couples',      // Couples
    // 'techniques' (Perso → technique) RETIRÉ du tirage (Adem, 10 déc. 2026),
    // comme 'weapons' : le générateur reste, décommenter suffit.
    // 'weapons' (Perso → arme) est RETIRÉ du tirage (Adem, 10 déc. 2026). Son
    // générateur reste plus bas : le remettre, c'est décommenter cette ligne.
    'rivals',       // Rivaux
    'same_voice',   // Même voix
    'anime_studio', // Anime → studio
    'anime_year',   // Anime → année de sortie (1ère diffusion)
    'anime_author', // Anime → auteur (mangaka, ou romancier pour les light novels)
];

// ═══ State ═══

function createAscensionState() {
    return {
        active: false,
        floors: 15,
        timer: 30,
        syncEpreuves: true,
        currentFloor: 0,
        floorTimer: null,
        floorTimerEndTime: null,
        playerProgress: {},
        floorSequence: [],
        floorData: [],
        startedAt: null,
        countdownEndsAt: null,
        finishedPlayers: [],
    };
}

// ═══ Floor sequence generation ═══

function generateFloorSequence(numFloors) {
    // 🆕 Approche "bag" : on pioche dans un sac contenant 1 exemplaire de chaque type ;
    //    quand le sac est vide, on le remet à plein → on ne répète JAMAIS un type tant
    //    que tous les autres ne sont pas passés au moins 1x dans le cycle courant.
    //    Bonus : on évite aussi le back-to-back entre 2 cycles (le 1er d'un nouveau cycle
    //    ne peut pas être identique au dernier de l'ancien).
    const seq = [];
    let bag = [];
    for (let i = 0; i < numFloors; i++) {
        if (bag.length === 0) {
            // Cycle terminé : on refait un sac plein, mais on retire le dernier type
            //    pour empêcher le back-to-back (sera réinjecté juste après pioche).
            bag = GAME_TYPES.slice();
            const last = seq[seq.length - 1];
            if (last) {
                const idx = bag.indexOf(last);
                if (idx >= 0) {
                    bag.splice(idx, 1);
                    // Mémorise pour réinjecter après le 1er pick du nouveau cycle
                    bag._reinjectAfterPick = last;
                }
            }
        }
        const pickIdx = Math.floor(Math.random() * bag.length);
        const pick = bag.splice(pickIdx, 1)[0];
        seq.push(pick);
        if (bag._reinjectAfterPick) {
            bag.push(bag._reinjectAfterPick);
            delete bag._reinjectAfterPick;
        }
    }
    return seq;
}

// ═══ Floor data generation ═══

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function pickRandom(arr, n) {
    return shuffle(arr).slice(0, n);
}

// 🆕 Slugifier le nom d'un arc pour générer un id stable + le filename d'image
// "Examen Chunin" → "examen_chunin" → image "arc_examen_chunin.webp"
function slugifyArc(name) {
    return String(name)
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')  // retire les accents
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

// Toute epreuve passe par l anonymisation avant de quitter le generateur. Les
// appels de repli que celui-ci se fait a lui-meme la subissent donc deux fois :
// sans effet, renumeroter des numeros rend les memes.
function generateFloorData(type, usedData) {
    return anonymiserEtage(genererEtageBrut(type, usedData));
}

// Le vivier des épreuves à portraits, calculé une fois.
//
// On écarte les `match_only` (ils n'existent que comme cible de la Liaison),
// puis l'on DÉDOUBLONNE PAR IMAGE.
//
// ⚠️ Deux entrées peuvent désigner le même personnage sous deux noms —
// « todoroki » et « shoto », « hancock » et « boa hancock » — avec le MÊME
// fichier de portrait. Sans ce tri, une grille tirait les deux et affichait
// deux fois le même visage. Vu en partie, sur « trouve les persos de My Hero ».
//
// ⚠️ Et l'on ne PERD aucun nom : celui de l'entrée écartée rejoint les alias de
// celle qu'on garde, sinon « Devine le perso » refuserait une réponse juste.
// Chacune citait déjà l'autre en alias ; la fusion ne fait que l'assurer.
let VIVIER_GRILLES = null;
function vivierDesGrilles() {
    if (VIVIER_GRILLES) return VIVIER_GRILLES;
    const parImage = new Map();
    for (const c of (ASCENSION_DATA.characters || [])) {
        if (c.match_only) continue;
        const deja = parImage.get(c.img);
        if (!deja) {
            parImage.set(c.img, Object.assign({}, c, { aliases: [...(c.aliases || [])] }));
            continue;
        }
        const connus = new Set(deja.aliases.map(a => String(a).toLowerCase()));
        connus.add(String(deja.name).toLowerCase());
        for (const a of [c.name, ...(c.aliases || [])]) {
            const k = String(a || '').toLowerCase();
            if (k && !connus.has(k)) { deja.aliases.push(a); connus.add(k); }
        }
    }
    VIVIER_GRILLES = [...parImage.values()];
    const ecartes = (ASCENSION_DATA.characters || []).filter(c => !c.match_only).length
        - VIVIER_GRILLES.length;
    if (ecartes > 0) {
        console.log('🖼️ Ascension : ' + ecartes + ' portrait(s) en double écarté(s) des grilles.');
    }
    return VIVIER_GRILLES;
}

function genererEtageBrut(type, usedData) {
    // 🆕 Pour les jeux où le perso est la cible (guess/intruder/target/char_anime),
    //    on exclut les persos marqués `match_only: true` (ils n'existent que pour servir de
    //    cible dans couples/rivals/same_voice/techniques/weapons côté Liaison).
    const chars = vivierDesGrilles();
    const animes = ASCENSION_DATA.animes;
    
    switch (type) {
        case 'guess': {
            const picked = pickRandom(chars, 5);
            return {
                type: 'guess',
                label: 'Devine le perso',
                characters: picked.map(c => ({
                    id: c.id,
                    img: c.img,
                    name: c.name,
                    anime: c.anime,
                    aliases: c.aliases || [],  // 🆕 Noms alternatifs acceptés
                })),
                totalToGuess: 5,
            };
        }

        // ── L'Œil ──────────────────────────────────────────────────
        // Cinq portraits paraissent, clignotent, puis se retournent. Le seul
        // étage de la tour qui demande de la MÉMOIRE et non du savoir — un
        // joueur qui découvre les animes peut le passer.
        //
        // ⚠️ La cible se donne par son NOM, jamais par sa position ni son
        // identifiant : c'est le modèle de la Cible, et c'est ce qui évite
        // que la réponse se lise dans l'onglet réseau.
        case 'oeil': {
            // SIX portraits. Cinq tenaient dans un coup d oeil ; le sixieme
            // oblige a balayer la rangee, ce qui est exactement l epreuve.
            const picked = pickRandom(chars, 6);
            const variante = (usedData && usedData.oeilVariante)
                || OEIL_VARIANTES[Math.floor(Math.random() * OEIL_VARIANTES.length)];

            const base = {
                type: 'oeil', variante, label: 'L\u2019\u0152il',
                // \ud83c\udfad LE GRAIN DU MASQUE \u2014 il ne sort jamais d'ici.
                // La consigne montre le portrait de la cible ; il doit
                // para\u00eetre sous une adresse qui ne ressemble pas \u00e0 celle de
                // la carte qui le porte dans la rang\u00e9e. Voir `cibleOeil` et
                // `urlImageMasquee` dans jetons-images.js.
                // \u26a0\ufe0f UN GRAIN PAR \u00c9TAGE, pas par envoi : le m\u00eame portrait
                // garde la m\u00eame adresse masqu\u00e9e tant qu'on est dessus, donc
                // un rechargement ne la ret\u00e9l\u00e9charge pas et le registre des
                // masques ne gonfle pas d'une entr\u00e9e par affichage.
                grain: crypto.randomBytes(8).toString('hex'),
                characters: picked.map(c => ({
                    id: c.id, img: c.img, name: c.name,
                    anime: c.anime, aliases: c.aliases || [],
                })),
            };

            // LES SIX, dans cet ordre — donc toute la rangee. Trois laissaient
            // s en tirer en n ayant retenu que la moitie des visages ; a six,
            // aucune carte n est facultative. La penalite remet la serie a zero,
            // c est elle qui tient la difficulte, pas le nombre de cibles.
            return { ...base, targets: pickRandom(picked, 6).map(c => ({ id: c.id, name: c.name })), totalTargets: 6 };
        }

        case 'target': {
            // Grille 7x3 = 21 cartes (refonte du 9 déc. 2026). 5 cibles d'affilée.
            const pool = pickRandom(chars, 21);
            const targets = pickRandom(pool, 5);
            return {
                type: 'target',
                label: 'Cible',
                characters: pool.map(c => ({ id: c.id, img: c.img, name: c.name, anime: c.anime })),
                targets: targets.map(t => ({ id: t.id, name: t.name })),
                totalTargets: 5,
            };
        }

        case 'intruder': {
            // 🆕 2 variantes : 'not_in' (trouver les intrus), 'in' (trouver les persos de tel anime).
            //    Grille 6x4 = 24 cases.
            const animesWithChars = {};
            chars.forEach(c => {
                if (!animesWithChars[c.anime]) animesWithChars[c.anime] = [];
                animesWithChars[c.anime].push(c);
            });
            
            const TOTAL_CARDS = 21;   // grille 7x3 (refonte du 9 déc. 2026)
            // Pool de N possibles selon la variante
            const N_OPTIONS = [2, 3, 5, 7];
            
            // Choix de variante aléatoire (équiprobable)
            const variants = ['not_in', 'in'];
            const variant = variants[Math.floor(Math.random() * variants.length)];
            
            // Variantes 'not_in' / 'in' : on a besoin d'un anime cible avec assez de persos
            // N = nombre à trouver. On veut que (TOTAL_CARDS - N) <= persos dispo de l'anime cible
            // (pour 'not_in') ou N <= persos dispo (pour 'in').
            const N = N_OPTIONS[Math.floor(Math.random() * N_OPTIONS.length)];
            
            let validAnimes;
            if (variant === 'not_in') {
                // Il faut au moins (TOTAL_CARDS - N) persos de l'anime cible
                // Si pas assez d'animes garnis, on adapte le N à la baisse.
                validAnimes = Object.entries(animesWithChars).filter(([, v]) => v.length >= TOTAL_CARDS - N);
            } else { // 'in'
                // Il faut au moins N persos de l'anime cible (et 30-N persos d'autres animes au total)
                validAnimes = Object.entries(animesWithChars).filter(([, v]) => v.length >= N);
            }
            
            // Si aucun anime ne convient, fallback en réduisant N
            if (validAnimes.length === 0) {
                // Fallback : on prend l'anime le plus garni et on adapte N en conséquence
                const sortedAnimes = Object.entries(animesWithChars).sort((a, b) => b[1].length - a[1].length);
                if (sortedAnimes.length === 0) return generateFloorData('guess', usedData);
                const [biggestAnime, biggestChars] = sortedAnimes[0];
                
                if (variant === 'not_in') {
                    // 🆕 Stratégie de remplissage propre :
                    //   - On prend tous les persos de l'anime cible (insiders)
                    //   - On veut N intrus (vrais "non de cet anime" = targets à trouver)
                    //   - On complète avec des "non-cibles fillers" si insiders + N < TOTAL_CARDS
                    // 
                    // ⚠️ ATTENTION : tous les persos non-cibles affichés sont en réalité des "intrus"
                    // (ils ne sont pas de l'anime cible). Donc si on a 16 OP + 8 autres = 24 cartes,
                    // on a en fait 8 intrus visibles, pas N=7. La consigne "trouvez les N" devient fausse.
                    // 
                    // Pour rester cohérent avec la consigne : on FORCE intrudersN à être le total
                    // de persos non-cibles affichés (= nombre de targets réels).
                    const insiders = biggestChars;
                    const intrudersN = TOTAL_CARDS - insiders.length;  // Tous les non-cibles SONT des intrus
                    const otherChars = chars.filter(c => c.anime !== biggestAnime);
                    const intruders = pickRandom(otherChars, intrudersN);
                    const allChars = shuffle([...insiders, ...intruders]);
                    
                    return {
                        type: 'intruder',
                        label: 'Trouve les intrus',
                        variant: 'not_in',
                        targetAnime: biggestAnime,
                        instruction: `${intrudersN} intrus qui ne sont pas de ${biggestAnime}`,
                        characters: allChars.map(c => ({ id: c.id, img: c.img, name: c.name, anime: c.anime })),
                        targetIds: intruders.map(c => c.id),
                        totalTargets: intrudersN,
                    };
                } else {
                    // 'in' : on prend N persos de l'anime + le reste d'autres
                    const adjustedN = Math.min(N, biggestChars.length);
                    const insiders = pickRandom(biggestChars, adjustedN);
                    const otherChars = chars.filter(c => c.anime !== biggestAnime);
                    const others = pickRandom(otherChars, TOTAL_CARDS - adjustedN);
                    const allChars = shuffle([...insiders, ...others]);
                    
                    return {
                        type: 'intruder',
                        label: 'Recherche',
                        variant: 'in',
                        targetAnime: biggestAnime,
                        instruction: `${adjustedN} personnages de ${biggestAnime}`,
                        characters: allChars.map(c => ({ id: c.id, img: c.img, name: c.name, anime: c.anime })),
                        targetIds: insiders.map(c => c.id),
                        totalTargets: adjustedN,
                    };
                }
            }
            
            const [animeName, animeChars] = validAnimes[Math.floor(Math.random() * validAnimes.length)];
            const otherChars = chars.filter(c => c.anime !== animeName);
            
            if (variant === 'not_in') {
                // (TOTAL_CARDS - N) persos de l'anime + N intrus
                const insiders = pickRandom(animeChars, TOTAL_CARDS - N);
                const intruders = pickRandom(otherChars, N);
                const allChars = shuffle([...insiders, ...intruders]);
                
                return {
                    type: 'intruder',
                    label: 'Trouve les intrus',
                    variant: 'not_in',
                    targetAnime: animeName,
                    instruction: `${N} intrus qui ne sont pas de ${animeName}`,
                    characters: allChars.map(c => ({ id: c.id, img: c.img, name: c.name, anime: c.anime })),
                    targetIds: intruders.map(c => c.id),
                    totalTargets: N,
                };
            } else {
                // 'in' : N persos de l'anime + (TOTAL_CARDS - N) d'autres animes
                const insiders = pickRandom(animeChars, N);
                const others = pickRandom(otherChars, TOTAL_CARDS - N);
                const allChars = shuffle([...insiders, ...others]);
                
                return {
                    type: 'intruder',
                    label: 'Recherche',
                    variant: 'in',
                    targetAnime: animeName,
                    instruction: `${N} personnages de ${animeName}`,
                    characters: allChars.map(c => ({ id: c.id, img: c.img, name: c.name, anime: c.anime })),
                    targetIds: insiders.map(c => c.id),
                    totalTargets: N,
                };
            }
        }

        case 'wordle': {
            // Le sac est construit une fois au chargement — voir WORDLE_SAC.
            const personsPool = WORDLE_SAC;
            const animesPool = (ASCENSION_DATA.animes || [])
                .map(a => a.name.toUpperCase())
                .filter(n => /^[A-Z]+( [A-Z]+)*$/.test(n))
                .map(n => ({ raw: n, groups: n.split(' ').map(g => g.length) }));
            const pickFromAnimes = animesPool.length > 0 && Math.random() < 0.5;
            const pool = pickFromAnimes ? animesPool : personsPool;
            const picked = pool[Math.floor(Math.random() * pool.length)];
            const totalLetters = picked.groups.reduce((a, b) => a + b, 0);
            return {
                type: 'wordle',
                label: 'Wordle',
                word: picked.raw,                          // ex: "DEMON SLAYER" (avec espace) — strippé par getFloorDataForClient
                wordLength: totalLetters,                  // 11 (sans espaces)
                category: pickFromAnimes ? 'anime' : 'character',
                groups: picked.groups,                     // ex: [5, 6] pour rendre les cells avec un gap entre groupes
                animeHint: picked.anime || null,
            };
        }

        case 'order': {
            // Deux saveurs, même geste : les ARCS d'un anime, ou ses OPENINGS.
            // C'est un SOUS-TYPE et non un huitième type d'étage — le
            // glisser-déposer reviendrait sinon quatre fois sur quinze au lieu
            // de deux, et l'on se lasse d'un même geste bien avant d'en épuiser
            // le contenu. Même raisonnement que les neuf sous-types de Liaison.
            // « usedData.subtype » ne vient que de l'etage force (ASC_ETAGE_FORCE=
            // order:openings) : le tirage ordinaire ne le pose jamais.
            const vise = usedData && usedData.subtype;
            let jouables = ORDRE_JOUABLE();
            if (vise) {
                const filtres = jouables.filter(s => s.subtype === vise);
                // On le dit plutot que de servir autre chose en silence : une
                // saveur sans une seule serie complete retomberait sur « guess »,
                // et l'on chercherait longtemps pourquoi l'etage force n arrive pas.
                if (!filtres.length) console.warn('⚠️ Ascension : etage force sur « order:' + vise
                    + ' » mais aucune serie de cette saveur n est complete.');
                else jouables = filtres;
            }
            if (!jouables.length) return generateFloorData('guess', usedData);

            const choix = jouables[Math.floor(Math.random() * jouables.length)];
            const animeName = choix.anime;
            const allArcs = choix.liste;

            // 5 CONSÉCUTIFS, pour que la chronologie ait un sens. Si la série en
            // a plus de cinq, on choisit une fenêtre au hasard.
            const total = allArcs.length;
            const startIdx = total > 5 ? Math.floor(Math.random() * (total - 4)) : 0;
            const slice = allArcs.slice(startIdx, startIdx + 5);

            // ⚠️ L'identifiant part au client TEL QUEL : « order » ne passe pas
            // par « anonymiserEtage ». Il se dérive donc du TITRE et jamais du
            // nom de fichier — « op_naruto_03 » annoncerait le rang à qui ouvre
            // les outils du navigateur, et l'étage se gagnerait sans rien savoir.
            const enriched = slice.map(a => ({
                id: slugifyArc(a.name),
                name: a.name,
                img: a.img || ('arc_' + slugifyArc(a.name) + '.webp'),
                order: a.order,  // côté serveur seulement, retiré dans getFloorDataForClient
            }));
            
            // Ordre correct : trié par order (= ordre chronologique)
            const correctOrder = [...enriched].sort((a, b) => a.order - b.order).map(a => a.id);
            
            // 🆕 Shuffle avec garantie que l'ordre initial soit DIFFÉRENT du correctOrder
            //    (sinon le joueur n'a rien à faire, le serveur valide direct au 1er check).
            //    Fisher-Yates peut par hasard ressortir l'ordre identique → on re-shuffle si besoin.
            let shuffled;
            let attempts = 0;
            do {
                shuffled = shuffle([...enriched]);
                attempts++;
            } while (
                attempts < 10 &&
                shuffled.map(a => a.id).every((id, i) => id === correctOrder[i])
            );
            
            return {
                type: 'order',
                subtype: choix.subtype,   // 'arcs' ou 'openings' — change le libellé
                dossier: choix.dossier,   // les vignettes ne vivent pas au même endroit
                label: 'Ordre chronologique',
                anime: animeName,
                arcs: shuffled,
                correctOrder,             // côté serveur, anti-triche
            };
        }

        // ═══ Les trois épreuves de la refonte (9 déc. 2026) ═══
        // Frise et Jaquette puisent dans l'axe Épisodes de Clash (année de
        // première diffusion, jaquette), Paires dans les portraits de la tour.

        case 'frise': {
            // Cinq séries d'années TOUTES DIFFÉRENTES : deux séries de la même
            // année se rangeraient dans les deux sens, et le correcteur en
            // refuserait un pour rien.
            // ⚠️ Et aucune série dont le NOM porte une année (« Hunter x Hunter
            // (2011) », « Fullmetal Alchemist (2003) ») : le nom s'affiche sous
            // la jaquette, il donnerait la réponse.
            const vivier = shuffle(seriesConnues().filter(s => !/\b(19|20)\d\d\b/.test(s.nom)));
            const prises = [], annees = new Set();
            for (const s of vivier) {
                if (annees.has(s.an)) continue;
                prises.push(s); annees.add(s.an);
                if (prises.length === 5) break;
            }
            if (prises.length < 5) return generateFloorData('guess', usedData);
            // L'identifiant est opaque : il ne dit ni l'année ni le rang.
            const series = shuffle(prises).map((s, i) => ({ id: 'f' + i, nom: s.nom, img: s.img, an: s.an }));
            return {
                type: 'frise',
                label: 'Frise',
                series,
                correctOrder: [...series].sort((a, b) => a.an - b.an).map(s => s.id),
            };
        }

        case 'jaquette': {
            const s = seriesConnues()[Math.floor(Math.random() * seriesConnues().length)];
            if (!s) return generateFloorData('guess', usedData);
            // SIX propositions (Adem, 10 déc. 2026 — quatre, puis cinq, puis six
            // le jour même ; on écrivait le nom, à
            // la main, pendant qu'une image se dévoile : trop lent, et les fautes
            // de titre punissaient qui avait reconnu). Les cinq leurres ne
            // partagent pas le début du nom : « Dragon Ball » contre « Dragon
            // Ball Z » serait un piège de graphie, pas de reconnaissance.
            // ⚠️ Les identifiants sont tirés APRÈS le mélange : « j0 » est la
            // première case affichée, il ne dit rien de la bonne.
            const tete = (n) => normalize(n).slice(0, 6);
            const leurres = shuffle(seriesConnues().filter(x => x.nom !== s.nom && tete(x.nom) !== tete(s.nom)))
                .filter((x, i, t) => t.findIndex(y => tete(y.nom) === tete(x.nom)) === i).slice(0, 5);
            const choix = shuffle([s, ...leurres]).map((x, i) => ({ id: 'j' + i, nom: x.nom }));
            return { type: 'jaquette', label: 'Jaquette', nom: s.nom, titre: s.titre, img: s.img,
                choix, bonne: choix.find(c => c.nom === s.nom).id };
        }

        case 'silhouette': {
            // TROIS ombres par étage (Adem, 10 déc. 2026). Elles se jouent comme
            // « Devine le perso » — un champ sous chacune, validé à la frappe —
            // et passent donc par SON correcteur (handleAscensionCheckGuess) et
            // par SA reprise (guessProgress). Pas d'ampoule : elle s'allume à
            // trois trouvés, il n'en resterait aucun à révéler.
            // Pas deux fois le même dans une tour, tant que le vivier le permet.
            const vues = usedData.silhouettes || (usedData.silhouettes = []);
            let vivier = silhouettes().filter(s => !vues.includes(s.fichier));
            if (vivier.length < SIL_PAR_ETAGE) vivier = silhouettes();
            if (vivier.length < SIL_PAR_ETAGE) return generateFloorData('guess', usedData);
            const prises = pickRandom(vivier, SIL_PAR_ETAGE);
            prises.forEach(p => vues.push(p.fichier));
            return {
                type: 'silhouette', label: 'Silhouette', totalToGuess: SIL_PAR_ETAGE,
                characters: prises.map(p => ({ id: p.fichier, name: p.name, anime: p.anime, aliases: p.aliases, img: p.fichier })),
            };
        }

        case 'paires': {
            // Six séries, deux personnages chacune, douze cartes retournées.
            // Les faces ne quittent le serveur qu'une à une, au clic.
            const parAnime = {};
            chars.forEach(c => { if (c.img && c.anime) (parAnime[c.anime] ||= []).push(c); });
            const series = shuffle(Object.keys(parAnime).filter(a => parAnime[a].length >= 2)).slice(0, 6);
            if (series.length < 6) return generateFloorData('guess', usedData);
            const cartes = shuffle(series.flatMap(a => pickRandom(parAnime[a], 2)
                .map(c => ({ anime: a, name: c.name, img: c.img }))));
            return { type: 'paires', label: 'Paires', cartes, totalPaires: 6 };
        }

        case 'match': {
            // « usedData.subtype » ne vient que de l'étage forcé : le tirage
            // ordinaire ne le pose jamais.
            const subtype = (usedData && usedData.subtype)
                || MATCH_SUBTYPES[Math.floor(Math.random() * MATCH_SUBTYPES.length)];
            return generateMatchData(subtype);
        }

        case 'scramble': {
            // Le sac est nommé dans « ascensiondata.json » — voir SCRAMBLE_SAC.
            // Une liste vide retombe sur l'ancien filtre, appliqué aux données
            // entières : le mode ne peut pas se retrouver sans mots.
            const personsPool = SCRAMBLE_SAC.persos.length ? SCRAMBLE_SAC.persos
                : chars.filter(c => c.img && scrambleFormeOk(c.name))
                    .map(c => ({ word: c.name.toUpperCase(), hint: c.anime }));
            const animesPool = SCRAMBLE_SAC.animes.length ? SCRAMBLE_SAC.animes
                : (ASCENSION_DATA.animes || []).filter(a => scrambleFormeOk(a.name))
                    .map(a => ({ word: a.name.toUpperCase(), hint: null }));

            // 50/50 entre les deux sacs, et non au prorata de leur taille : les
            // titres sont bien moins nombreux que les personnages, et un tirage
            // proportionnel ne les sortirait presque jamais. Ce sont deux
            // épreuves différentes, on les alterne.
            const pickFromAnime = animesPool.length > 0 && Math.random() < 0.5;
            if (!pickFromAnime && personsPool.length === 0) return generateFloorData('guess', usedData);
            const sac = pickFromAnime ? animesPool : personsPool;
            const picked = sac[Math.floor(Math.random() * sac.length)];
            const word = picked.word;
            const hint = picked.hint;
            const category = pickFromAnime ? 'anime' : 'character';

            // Shuffle des lettres en garantissant un résultat différent du mot original
            let scrambled;
            let safety = 0;
            do {
                scrambled = shuffle(word.split(''));
                safety++;
            } while (safety < 20 && scrambled.join('') === word);

            return {
                type: 'scramble',
                label: 'Anagramme',
                word: word,                  // strippé client-side (anti-triche)
                scrambled: scrambled,
                wordLength: word.length,
                category: category,          // 'anime' ou 'character'
                hint: hint,                  // anime du perso (si character), null sinon
            };
        }

        default:
            return generateFloorData('guess', usedData);
    }
}

function generateMatchData(subtype) {
    const chars = ASCENSION_DATA.characters;
    const charMap = {};
    chars.forEach(c => charMap[c.id] = c);

    switch (subtype) {
        case 'char_anime': {
            // 5 persos d'animes différents → relier au nom de leur anime
            // 🆕 Exclut les `match_only` (ils n'apparaissent que comme partenaire dans couples/rivals/same_voice/techniques/weapons)
            const usedAnimes = new Set();
            const picked = [];
            const shuffled = shuffle(chars.filter(c => !c.match_only));
            for (const c of shuffled) {
                if (!usedAnimes.has(c.anime) && picked.length < 5) {
                    picked.push(c);
                    usedAnimes.add(c.anime);
                }
            }
            return {
                type: 'match', subtype: 'char_anime',
                label: 'Liaison',
                left: picked.map(c => ({ id: c.id, name: c.name, img: c.img })),
                right: shuffle(picked.map(c => ({ id: c.id, value: c.anime }))),
                pairs: picked.map(c => ({ leftId: c.id, rightId: c.id })),
            };
        }

        case 'couples': {
            const couples = ASCENSION_DATA.couples;
            const picked = pickRandom(couples, Math.min(5, couples.length));
            return {
                type: 'match', subtype: 'couples',
                label: 'Liaison',
                left: picked.map(c => ({ id: c.char1, name: charMap[c.char1]?.name || c.char1, img: charMap[c.char1]?.img })),
                // 🆕 right inclut img pour le layout image-image
                right: shuffle(picked.map(c => ({ id: c.char1, value: charMap[c.char2]?.name || c.char2_name || c.char2, img: charMap[c.char2]?.img }))),
                pairs: picked.map(c => ({ leftId: c.char1, rightId: c.char1 })),
            };
        }

        case 'techniques': {
            const techs = ASCENSION_DATA.techniques;
            const picked = pickRandom(techs, Math.min(5, techs.length));
            return {
                type: 'match', subtype: 'techniques',
                label: 'Liaison',
                left: picked.map(t => ({ id: t.character, name: charMap[t.character]?.name || t.character, img: charMap[t.character]?.img })),
                right: shuffle(picked.map(t => ({ id: t.character, value: t.technique }))),
                pairs: picked.map(t => ({ leftId: t.character, rightId: t.character })),
            };
        }

        case 'weapons': {
            const weapons = ASCENSION_DATA.weapons;
            const picked = pickRandom(weapons, Math.min(5, weapons.length));
            return {
                type: 'match', subtype: 'weapons',
                label: 'Liaison',
                left: picked.map(w => ({ id: w.character, name: charMap[w.character]?.name || w.character, img: charMap[w.character]?.img })),
                right: shuffle(picked.map(w => ({ id: w.character, value: w.weapon }))),
                pairs: picked.map(w => ({ leftId: w.character, rightId: w.character })),
            };
        }

        case 'rivals': {
            const rivals = ASCENSION_DATA.rivals;
            const picked = pickRandom(rivals, Math.min(5, rivals.length));
            return {
                type: 'match', subtype: 'rivals',
                label: 'Liaison',
                left: picked.map(r => ({ id: r.char1, name: charMap[r.char1]?.name || r.char1, img: charMap[r.char1]?.img })),
                // 🆕 right inclut img pour le layout image-image
                right: shuffle(picked.map(r => ({ id: r.char1, value: charMap[r.char2]?.name || r.char2, img: charMap[r.char2]?.img }))),
                pairs: picked.map(r => ({ leftId: r.char1, rightId: r.char1 })),
            };
        }

        case 'same_voice': {
            const voiceGroups = ASCENSION_DATA.same_voice;
            if (voiceGroups.length === 0) return generateMatchData('char_anime');
            const picked = pickRandom(voiceGroups, Math.min(5, voiceGroups.length));
            const pairs = [];
            picked.forEach(g => {
                if (g.chars.length >= 2) {
                    const [c1, c2] = pickRandom(g.chars, 2);
                    pairs.push({ char1: c1, char2: c2 });
                }
            });
            if (pairs.length < 4) return generateMatchData('char_anime');
            return {
                type: 'match', subtype: 'same_voice',
                label: 'Liaison',
                left: pairs.map(p => ({ id: p.char1, name: charMap[p.char1]?.name || p.char1, img: charMap[p.char1]?.img })),
                // 🆕 right inclut img pour le layout image-image
                right: shuffle(pairs.map(p => ({ id: p.char1, value: charMap[p.char2]?.name || p.char2, img: charMap[p.char2]?.img }))),
                pairs: pairs.map(p => ({ leftId: p.char1, rightId: p.char1 })),
            };
        }

        case 'anime_studio': {
            // 🆕 Exclut les animes `multi_studio: true` (studio a changé entre saisons, ambigu)
            const animes = (ASCENSION_DATA.animes || []).filter(a => !a.multi_studio && a.studio);
            const picked = cinqSeries(animes, a => a.studio);
            // 🆕 Si on a moins de 5 studios uniques (très improbable), fallback vers un autre subtype
            //    plutôt que d'autoriser des studios doublons (qui rendrait le jeu non-résolvable).
            if (picked.length < 5) {
                console.warn(`⚠️ Pas assez de studios uniques pour anime_studio (${picked.length}/5) → fallback sur char_anime`);
                return generateMatchData('char_anime');
            }
            return {
                type: 'match', subtype: 'anime_studio',
                label: 'Liaison',
                left: picked.map(a => ({ id: a.name, name: a.name, jaq: a.jaq })),
                right: shuffle(picked.map(a => ({ id: a.name, value: a.studio }))),
                pairs: picked.map(a => ({ leftId: a.name, rightId: a.name })),
            };
        }

        case 'anime_year': {
            // 🆕 Lie chaque anime à son année de 1ère diffusion (pas le manga)
            //    Exclut les animes sans `year` et garantit 5 années uniques (sinon non-résolvable).
            const animes = (ASCENSION_DATA.animes || []).filter(a => typeof a.year === 'number');
            const picked = cinqSeries(animes, a => a.year);
            if (picked.length < 5) {
                console.warn(`⚠️ Pas assez d'années uniques pour anime_year (${picked.length}/5) → fallback sur char_anime`);
                return generateMatchData('char_anime');
            }
            return {
                type: 'match', subtype: 'anime_year',
                label: 'Liaison',
                left: picked.map(a => ({ id: a.name, name: a.name, jaq: a.jaq })),
                right: shuffle(picked.map(a => ({ id: a.name, value: String(a.year) }))),
                pairs: picked.map(a => ({ leftId: a.name, rightId: a.name })),
            };
        }

        case 'anime_author': {
            // Le champ « author » est facultatif : les séries sans manga
            // d'origine n'ont pas d'auteur unique, et on ne va pas leur en
            // inventer un. Elles sont simplement hors du tirage.
            const animes = (ASCENSION_DATA.animes || []).filter(a => a.author);
            // Un auteur par étage, sinon la grille n'a pas de solution :
            // Togashi a écrit Hunter x Hunter et Yu Yu Hakusho, Araki trois
            // parties de Jojo, Isayama deux saisons de L'Attaque des Titans.
            // La comparaison passe par « normalize » : saisi a la main, un meme
            // auteur s ecrit « Hirohiko Araki » ici et « hirohiko araki » la, et
            // deux orthographes auraient compte pour deux personnes — la grille
            // aurait alors propose deux fois la meme reponse.
            const picked = cinqSeries(animes, a => normalize(a.author));
            if (picked.length < 5) {
                console.warn(`⚠️ Pas assez d'auteurs uniques pour anime_author (${picked.length}/5) → fallback sur char_anime`);
                return generateMatchData('char_anime');
            }
            return {
                type: 'match', subtype: 'anime_author',
                label: 'Liaison',
                left: picked.map(a => ({ id: a.name, name: a.name, jaq: a.jaq })),
                right: shuffle(picked.map(a => ({ id: a.name, value: a.author }))),
                pairs: picked.map(a => ({ leftId: a.name, rightId: a.name })),
            };
        }

        default:
            return generateMatchData('char_anime');
    }
}

// ═══ Game start ═══

function startAscensionGame(gameState, io, options = {}) {
    const ascension = gameState.ascension;

    ascension.active = true;
    // Les reglages du salon font foi : ce sont ceux que l hote a choisis, et
    // ils vivent deja dans l etat. « options » ne sert qu a les forcer depuis
    // un appel particulier — un test, par exemple. La v1 ecrasait tout par des
    // valeurs en dur, heritage du panneau d administration qui les portait.
    ascension.floors = options.floors || ascension.floors || 15;
    ascension.timer = options.timer || ascension.timer || 30;
    ascension.syncEpreuves = options.syncEpreuves !== undefined
        ? options.syncEpreuves
        : (ascension.syncEpreuves !== undefined ? ascension.syncEpreuves : true);

    // Le salon entre en partie. La fin le remet a false ; sans ce pendant,
    // rien ne fermait la jointure et le salon se disait libre en pleine montee.
    gameState.inProgress = true;
    ascension.startedAt = Date.now();
    ascension.finishedPlayers = [];
    // 🆕 Callback exécuté à la fin de la partie (server.js l'utilise pour distribuer rewards + tracker stats)
    ascension.onGameEnd = typeof options.onGameEnd === 'function' ? options.onGameEnd : null;
    
    ascension.floorSequence = generateFloorSequence(ascension.floors);
    
    ascension.floorData = [];
    const usedData = {};
    for (let i = 0; i < ascension.floors; i++) {
        // Le premier étage se laisse imposer, les suivants restent au hasard —
        // sauf si ASC_ETAGE_FORCE_TOUS verrouille toute la tour.
        const impose = (i === 0 || TOUS_ETAGES_FORCES) && ETAGE_FORCE;
        // ⚠️ « [i] » et non « [0] » : ecrit en dur, chaque tour de boucle
        // reecrivait le premier etage et les suivants restaient au hasard.
        if (impose) ascension.floorSequence[i] = ETAGE_FORCE.type;
        ascension.floorData.push(generateFloorData(
            ascension.floorSequence[i],
            impose ? Object.assign({}, usedData, { subtype: ETAGE_FORCE.subtype }) : usedData));
    }
    
    ascension.playerProgress = {};
    for (const [socketId, player] of gameState.players.entries()) {
        ascension.playerProgress[player.playerId] = {
            floor: 0,
            validated: false,
            username: player.username,
            avatarUrl: player.avatarUrl || null,
            socketId: socketId,
            colorIndex: player.colorIndex || 0,
            isGhost: !!player.isGhost,   // 🆕 Admin non-inscrit : joue mais invisible au classement
            // 🤖 LE MASTER. ⚠️ Rien a voir avec `isGhost` : le ghost joue sans
            // apparaitre, le Master apparait sans jouer. Il figure donc bien
            // dans la tour et au podium — c est l adversaire.
            // ⚠️ `estMaster` et non `estBot` : les bots de `dev-add-bots` sont
            // PASSIFS, ils remplissent la tour pour la juger en mouvement. Les
            // faire grimper aurait termine la partie a leur place.
            estMaster: !!player.estMaster,
            // 📖 CE QU'IL A FAIT DE CHAQUE ÉTAGE — { indice: true | false }.
            // Rempli par `advancePlayerToNextFloor`, lu seulement a la fin,
            // par la relecture de la tour.
            // ⚠️ UN ÉTAGE ABSENT N'EST PAS UN ÉCHEC : c'est un etage ou il
            // n'est jamais monte, ou celui qu'il avait sous les yeux quand la
            // partie s'est arretee. Trois etats, donc, et pas deux — d'ou un
            // objet creux plutot qu'un tableau de faux.
            resultats: {},
            // 🆕 Champs personnels (mode race indépendant par joueur)
            floorTimerEndTime: null,
            floorTimer: null,
            guessProgress: {},
            guessJokerUsed: {},   // 🆕 floorIndex → true si le joker a été utilisé pour cet étage
        };
        
        if (!ascension.syncEpreuves) {
            ascension.playerProgress[player.playerId].personalFloorData = [];
            const personalSeq = generateFloorSequence(ascension.floors);
            // Une mémoire PAR TOUR, partagée d'un étage à l'autre : c'est elle
            // qui empêche la même silhouette de revenir deux fois.
            const dejaVus = {};
            for (let i = 0; i < ascension.floors; i++) {
                ascension.playerProgress[player.playerId].personalFloorData.push(
                    generateFloorData(
                        ((i === 0 || TOUS_ETAGES_FORCES) && ETAGE_FORCE) ? ETAGE_FORCE.type : personalSeq[i],
                        ((i === 0 || TOUS_ETAGES_FORCES) && ETAGE_FORCE) ? Object.assign({}, dejaVus, { subtype: ETAGE_FORCE.subtype }) : dejaVus)
                );
            }
        }
    }
    
    // Trois secondes suffisent a se tenir pret : quatre faisaient attendre.
    const COUNTDOWN_MS = 3000;
    ascension.countdownEndsAt = Date.now() + COUNTDOWN_MS;
    
    io.to(gameState.roomCode).emit('ascension-game-started', {
        floors: ascension.floors,
        timer: ascension.timer,
        syncEpreuves: ascension.syncEpreuves,
        countdownEndsAt: ascension.countdownEndsAt,
        players: Object.entries(ascension.playerProgress).map(([tid, p]) => ({
            playerId: tid,
            username: p.username,
            floor: 0,
            colorIndex: p.colorIndex,
            avatarUrl: p.avatarUrl || null,   // 🆕 inclus l'avatar dès le démarrage (sinon initiale jusqu'au reload)
        })),
    });
    
    setTimeout(() => {
        if (ascension.active) {
            // 🆕 Démarrer floor 0 indépendamment pour chaque joueur (mode race avec timers persos)
            for (const tid in ascension.playerProgress) {
                // 🤖 Le Master ne joue aucune epreuve : il monte au chronometre.
                // Lui generer un etage serait du travail pour personne — il n a
                // pas de socket —, et surtout son rythme ne doit RIEN devoir au
                // contenu de l etage, sinon il serait lent sur un wordle et
                // rapide sur un scramble sans que ce soit voulu.
                if (ascension.playerProgress[tid].estMaster) {
                    masterProgrammer(gameState, io, tid);
                } else {
                    startPlayerFloor(gameState, io, tid, 0);
                }
            }
        }
    }, COUNTDOWN_MS);
    
    console.log(`🏔️ Ascension démarrée: ${ascension.floors} étages, ${ascension.timer}s, types: ${ascension.floorSequence.join(',')}`);
    
    return { success: true };
}

// ═══ 🤖 LE MASTER — il grimpe au chronometre, pas a l epreuve ═══
//
// Un etage toutes les MOITIES de minuteur : regle a 30 s, il monte toutes les
// 15 s, et une tour de quinze etages lui prend 3 min 45. Le joueur doit donc
// tenir une moyenne d une demi-epreuve par minuteur pour le devancer. Le pas
// suit le reglage de l hote plutot qu un chiffre ecrit ici : baisser le
// minuteur accelere le Master autant que le joueur, la course reste la meme.
//
// ⚠️ Son minuteur vit dans `pp.floorTimer`, comme celui d un vrai grimpeur :
// c est ce qui le fait nettoyer par `endAscensionGame` et par
// `quitterAscension` sans une ligne de plus. Un champ a part aurait survecu a
// la fin de partie, et l on aurait vu un Master grimper dans une tour vide.
function masterProgrammer(gameState, io, playerId) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return;

    const pp = ascension.playerProgress[playerId];
    if (!pp || pp.parti) return;

    // Au moins une seconde : un minuteur regle tres bas ne doit pas devenir
    // un pas de zero, qui ferait monter la tour entiere dans le meme tick.
    const pas = Math.max(1000, Math.round((ascension.timer / 2) * 1000));
    pp.floorTimerEndTime = Date.now() + pas;

    pp.floorTimer = setTimeout(() => {
        pp.floorTimer = null;
        // ⚠️ Relu ICI : la partie a pu se terminer pendant l attente.
        if (!ascension.active || pp.parti) return;

        pp.floor += 1;
        io.to(gameState.roomCode).emit('ascension-progress', {
            playerId: playerId,
            username: pp.username,
            floor: pp.floor,
            playerProgress: getPlayerProgressForClient(ascension),
        });

        if (pp.floor >= ascension.floors) {
            // Le sommet. `finalizePlayerFinish` declenche la mort subite
            // exactement comme pour un joueur : la partie s arrete, et le
            // Master est premier au podium.
            finalizePlayerFinish(gameState, io, playerId);
            return;
        }
        masterProgrammer(gameState, io, playerId);
    }, pas);
}

// ═══ Player Floor management (mode race indépendant) ═══

// 🆕 Démarre un étage pour UN joueur précis avec son timer perso
function startPlayerFloor(gameState, io, playerId, floorIndex) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;
    
    const pp = ascension.playerProgress[playerId];
    if (!pp || pp.parti) return;

    if (floorIndex >= ascension.floors) {
        // Joueur a complété tous les étages
        finalizePlayerFinish(gameState, io, playerId);
        return;
    }
    
    pp.floor = floorIndex;
    pp.validated = false;
    if (!pp.guessProgress) pp.guessProgress = {};
    if (!pp.guessProgress[floorIndex]) pp.guessProgress[floorIndex] = new Set();
    // 🆕 Reset le tracking Intruder pour ce nouvel étage
    pp.intruderFound = null;
    pp.bloqueJusqua = 0;
    
    if (pp.floorTimer) {
        clearTimeout(pp.floorTimer);
        pp.floorTimer = null;
    }
    
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);
    
    if (!floorData) {
        console.error(`🏔️ Pas de floor data pour étage ${floorIndex} (joueur ${pp.username})`);
        return;
    }
    
    const timerMs = ascension.timer * 1000;
    pp.floorTimerEndTime = Date.now() + timerMs;
    pp.floorTimer = setTimeout(() => {
        // Timer expiré sans validation → on avance quand même (échec)
        if (!pp.validated && pp.floor === floorIndex) {
            // … sauf s'il n'y a plus personne derrière l'écran : le faire monter
            // reviendrait à le laisser gagner en son absence.
            if (absentPourDeBon(gameState, pp)) {
                console.log(`🏔️ 👋 ${pp.username} absent, figé à l'étage ${floorIndex + 1}`);
                pp.parti = true;
                finalizePlayerFinish(gameState, io, playerId);
                return;
            }
            console.log(`🏔️ ⏰ ${pp.username} timer expiré étage ${floorIndex + 1}, passage forcé`);
            advancePlayerToNextFloor(gameState, io, playerId, false);
        }
    }, timerMs);
    
    const sock = io.sockets.sockets.get(pp.socketId);
    const clientData = getFloorDataForClient(floorData);
    
    const eventData = {
        floor: floorIndex,
        totalFloors: ascension.floors,
        floorData: clientData,
        timerEndTime: pp.floorTimerEndTime,
        timer: ascension.timer,
        playerProgress: getPlayerProgressForClient(ascension),
    };
    
    // 🆕 Emit via room playerId pour garantir la livraison (au cas où socketId est stale)
    //    Tous les sockets de ce user reçoivent (admin/joueur/refresh, peu importe).
    io.to((gameState.roomCode + ':asc:' + playerId)).emit('ascension-floor-start', eventData);
    if (sock) {
        sock.emit('ascension-floor-start', eventData);
    }
    
    // Broadcast la progression à tout le monde (pour la tour des joueurs)
    io.to(gameState.roomCode).emit('ascension-progress', {
        playerId: playerId,
        username: pp.username,
        floor: floorIndex,
        playerProgress: getPlayerProgressForClient(ascension),
    });

    console.log(`🏔️ ${pp.username} → étage ${floorIndex + 1}/${ascension.floors}: ${floorData.type}`);
}

// 🆕 Avance le joueur au floor suivant (avec délai pour l'animation côté client)
function advancePlayerToNextFloor(gameState, io, playerId, success, customDelay) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const pp = ascension.playerProgress[playerId];
    if (!pp || pp.parti) return;

    if (pp.floorTimer) {
        clearTimeout(pp.floorTimer);
        pp.floorTimer = null;
    }

    if (success) pp.validated = true;

    // 📖 ON NOTE L'ÉTAGE QU'IL VIENT DE QUITTER, et c'est ici qu'il faut le
    // faire : `pp.floor` ne vaut encore l'etage JOUÉ qu'avant la ligne
    // suivante, et sur un echec c'est `startPlayerFloor` qui le bougera,
    // beaucoup plus loin. Note ailleurs, on ecrirait le resultat d'un etage
    // sur le suivant.
    if (!pp.resultats) pp.resultats = {};
    pp.resultats[pp.floor] = !!success;

    const nextFloor = pp.floor + 1;

    if (nextFloor >= ascension.floors) {
        pp.floor = nextFloor;
        finalizePlayerFinish(gameState, io, playerId);
        return;
    }

    // 🆕 Bump immédiat du floor + emit ascension-progress → le client anime la tour
    //    tout de suite (à la validation), pas seulement au démarrage du mini-jeu suivant.
    if (success) {
        pp.floor = nextFloor;
        io.to(gameState.roomCode).emit('ascension-progress', {
            playerId: playerId,
            username: pp.username,
            floor: nextFloor,
            playerProgress: getPlayerProgressForClient(ascension),
            });
    }

    // Délai pour laisser jouer l'animation de validation côté client (~750ms pour wrap fade + breathing room)
    // En cas d'échec (timer expiré), on enchaîne plus vite (300ms)
    // customDelay : override pour les mini-jeux qui ont une animation de victoire plus longue (ex: wordle 2500ms)
    // 1 600 ms sur une reussite depuis la refonte (9 dec. 2026) : c est la duree
    // du passage d etage de l ecran (sceau, bande « montee », entree de la carte
    // suivante — 1 630 ms au banc). Plus court, l etage suivant arriverait sous
    // l animation et son minuteur tournerait pendant qu on ne le voit pas.
    // (Il a valu 1 100 puis 550, du temps de l ancien ecran.)
    const delay = customDelay !== undefined ? customDelay : (success ? 1600 : 300);
    setTimeout(() => {
        if (ascension.active && ascension.playerProgress[playerId]) {
            startPlayerFloor(gameState, io, playerId, nextFloor);
        }
    }, delay);
}

// Quitter la partie fige le grimpeur où il en est. Sans cela, le serveur
// continuait de le faire monter d'un étage à chaque minuteur expiré : parti au
// deuxième, il atteignait le sommet tout seul, déclenchait la mort subite et
// gagnait la partie sans être là. Il reste au classement, à l'étage où il s'est
// arrêté — comme au Rush, où l'on ne raye pas celui qui s'en va.
//
// C'est bien le départ volontaire, pas la coupure : un rafraîchissement doit
// laisser la montée intacte, c'est ce qui fait marcher la reprise.
function quitterAscension(gameState, io, socket, playerId) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return;
    const pp = ascension.playerProgress[playerId];
    if (!pp) return;

    pp.parti = true;
    // La socket quitte son salon personnel : sans quoi elle recevait encore les
    // étages, et l'on entendait le jeu depuis l'écran d'accueil. Un exclu n'en
    // a pas forcément une sous la main — le départ vaut quand même.
    if (socket) {
        try { socket.leave(gameState.roomCode + ':asc:' + playerId); } catch (e) { /* déjà partie */ }
    }

    finalizePlayerFinish(gameState, io, playerId);
}

// 🆕 Marque la fin du parcours du joueur (atteint l'étage final ou abandonné)
function finalizePlayerFinish(gameState, io, playerId) {
    const ascension = gameState.ascension;
    const pp = ascension.playerProgress[playerId];
    if (!pp) return;
    
    if (pp.floorTimer) {
        clearTimeout(pp.floorTimer);
        pp.floorTimer = null;
    }
    
    const reachedSummit = pp.floor >= ascension.floors;
    // 🆕 Les ghosts (admin non inscrits) n'apparaissent pas au classement
    if (!pp.isGhost && !ascension.finishedPlayers.find(f => f.playerId === playerId)) {
        ascension.finishedPlayers.push({
            playerId: playerId,
            username: pp.username,
            rank: ascension.finishedPlayers.length + 1,
            finishedAt: Date.now(),
            reachedSummit,
        });
        console.log(`🏔️ 🏁 ${pp.username} a fini la partie (rang ${ascension.finishedPlayers.length}${reachedSummit ? ' — SOMMET' : ''})`);
    }

    io.to(gameState.roomCode).emit('ascension-progress', {
        playerId: playerId,
        username: pp.username,
        floor: pp.floor,
        playerProgress: getPlayerProgressForClient(ascension),
    });

    // 🆕 Mort subite : dès qu'un VRAI joueur (pas un ghost admin) atteint le sommet → fin immédiate
    if (reachedSummit && !pp.isGhost) {
        endAscensionGame(gameState, io);
        return;
    }

    // Sinon, si tous les VRAIS joueurs ont fini sans atteindre le sommet → fin
    const realPlayers = Object.entries(ascension.playerProgress).filter(([_, pp]) => !pp.isGhost);
    const allFinished = realPlayers.every(([tid, _]) => {
        return !!ascension.finishedPlayers.find(f => f.playerId === tid);
    });
    if (allFinished && realPlayers.length > 0) {
        endAscensionGame(gameState, io);
    }
}

function getFloorDataForClient(floorData) {
    const data = { ...floorData };
    
    if (data.type === 'wordle') {
        const { word, ...rest } = data;
        return rest;
    }
    if (data.type === 'scramble') {
        // Strip word + characterName (anti-triche) — le joueur ne doit pas pouvoir lire la réponse dans le DOM
        const { word, characterName, ...rest } = data;
        return rest;
    }
    if (data.type === 'intruder') {
        // Le nom et l'anime de chaque carte suffisaient a trancher sans jouer :
        // on cherche justement ceux d'un anime donne. Ni l'un ni l'autre n'est
        // affiche — la grille ne montre que des visages.
        const { targetIds, characters, ...rest } = data;
        return {
            ...rest,
            characters: characters.map(c => ({ id: c.id, img: urlImage(c.img) })),
        };
    }
    if (data.type === 'order') {
        // 🆕 Anti-triche : retirer correctOrder ET le champ "order" individuel de chaque arc
        return {
            type: data.type,
            subtype: data.subtype,
            label: data.label,
            anime: data.anime,
            arcs: data.arcs.map(a => ({
                id: a.id, name: a.name,
                img: urlImage((data.dossier || 'ascensionarcs') + '/' + a.img),
            })),
        };
    }
    if (data.type === 'match') {
        const { pairs, left, right, ...rest } = data;
        return {
            ...rest,
            // Le nom ne part que sans portrait, la ou l'ecran l'affiche : avec
            // l'image, il donnait gratuitement le personnage a reconnaitre.
            // Une série, elle, garde son nom : c'est l'auteur, le studio ou
            // l'année qu'on cherche. Sa jaquette vient avec, sous jeton.
            left: left.map(n => (n.img ? { id: n.id, img: urlImage(n.img) }
                : n.jaq ? { id: n.id, name: n.name, img: urlJaquette(n.jaq) } : { id: n.id, name: n.name })),
            right: right.map(n => ({ id: n.id, value: n.value, img: urlImage(n.img) })),
        };
    }
    if (data.type === 'guess') {
        return {
            type: data.type, label: data.label, totalToGuess: data.totalToGuess,
            characters: data.characters.map(c => ({ id: c.id, img: urlImage(c.img) })),
        };
    }
    if (data.type === 'oeil') {
        const base = {
            type: data.type, variante: data.variante, label: data.label,
            totalTargets: data.totalTargets,
            // Les visages partent — il faut bien les montrer — mais rien
            // d'autre : ni nom, ni anime, ni alias. Le fichier passe sous
            // jeton, comme partout ailleurs dans la tour.
            characters: data.characters.map(c => ({ id: c.id, img: urlImage(c.img) })),
        };
        return {
            ...base,
            // ⚠️ `grain` reste DERRIÈRE : l'objet est construit champ par
            // champ, jamais étalé, et c'est ce qui le garde ici.
            currentTarget: cibleOeil(data, data.targets[0]),
        };
    }
    if (data.type === 'target') {
        return {
            type: data.type, label: data.label, totalTargets: data.totalTargets,
            characters: data.characters.map(c => ({ id: c.id, img: urlImage(c.img) })),
            // La cible se donne par son nom, jamais par son identifiant : celui-ci
            // aurait designe la carte a cliquer sans qu'on regarde le visage.
            currentTarget: data.targets[0] ? { name: data.targets[0].name } : null,
        };
    }
    if (data.type === 'frise') {
        // Les années restent ici : elles SONT la réponse.
        return { type: data.type, label: data.label,
            series: data.series.map(s => ({ id: s.id, nom: s.nom, img: urlJaquette(s.img) })) };
    }
    if (data.type === 'jaquette') {
        // L'image sous jeton et les quatre noms — jamais lequel est le bon.
        return { type: data.type, label: data.label, img: urlJaquette(data.img),
            choix: (data.choix || []).map(c => ({ id: c.id, nom: c.nom })) };
    }
    if (data.type === 'silhouette') {
        // Les images seules, sous jeton : leur nom de fichier EST la réponse.
        return {
            type: data.type, label: data.label, totalToGuess: data.totalToGuess,
            characters: data.characters.map(c => ({ id: c.id, img: urlImage(c.img) })),
        };
    }
    if (data.type === 'paires') {
        // Le nombre de cartes, rien d'autre : chaque face part au clic.
        return { type: data.type, label: data.label, total: data.cartes.length, totalPaires: data.totalPaires };
    }
    return data;
}

// ═══════════════════════════════════════════════════════════════
// 📖 LA RELECTURE DE LA TOUR
// ═══════════════════════════════════════════════════════════════
//
// La partie finie, chacun rouvre les quinze etages et lit ce qu'il fallait
// trouver. Rien de tout cela n'a jamais quitte le serveur pendant la montee
// — `getFloorDataForClient` retire la reponse etage par etage — et c'est
// exactement ce qui rend cette fonction necessaire : la tour n'existe en
// clair qu'ici.
//
// ⚠️ ON N'ENVOIE QUE LA RÉPONSE, JAMAIS LA GRILLE. L'Intrus pose
// vingt-quatre visages pour en faire trouver trois ; renvoyer les
// vingt-quatre ne dirait rien de plus et pesserait huit fois le message. Un
// etage de relecture tient en six lignes, quinze etages en une centaine.
//
// ⚠️ ET UNE SEULE FORME POUR LES HUIT ÉPREUVES. L'ecran qui les affiche n'en
// connait qu'une, et c'est voulu : huit gabarits, c'etait huit occasions de
// diverger. Un neuvieme type d'etage devrait d'abord se demander s'il ne
// rentre pas dans celui-la.
//
//   { n, type, label, consigne, reponses: [ { t, s, img, t2, img2 } ] }
//      n         le numero d'etage, de 1 a quinze
//      consigne  ce qui etait demande, dit comme sur l'ecran de jeu
//      t         ce qu'il fallait repondre
//      s         d'ou ca vient : la serie, le rang, la categorie
//      img       le portrait, sous jeton comme partout ailleurs
//      t2 / img2 l'autre bout du fil — la Liaison seule en a un
const LIAISON_CONSIGNE = {
    char_anime: 'Chaque personnage avec sa serie',
    couples: 'Chaque personnage avec celui qu’il aime',
    techniques: 'Chaque personnage avec sa technique',
    weapons: 'Chaque personnage avec son arme',
    rivals: 'Chaque personnage avec son rival',
    same_voice: 'Les personnages qui partagent une voix',
    anime_studio: 'Chaque serie avec son studio',
    anime_year: 'Chaque serie avec son annee de diffusion',
    anime_author: 'Chaque serie avec son auteur',
};

// 1re, 2e, 3e… — le rang s'ecrit pareil pour l'Œil, la Cible et l'Ordre.
const rangDit = (k) => (k + 1) + (k === 0 ? 're' : 'e');

function relireUnEtage(d, i) {
    const vide = {
        n: i + 1,
        type: (d && d.type) || 'inconnu',
        label: (d && d.label) || 'Etage',
        consigne: '',
        reponses: [],
    };
    if (!d) return vide;

    // ⚠️ LES CIBLES NE PORTENT QUE LEUR NOM, pas leur portrait : il faut
    // aller le chercher dans la grille. Les identifiants des deux cotes ont
    // ete renumerotes ENSEMBLE par `anonymiserEtage`, donc ils se repondent.
    const parId = new Map((d.characters || []).map(c => [c.id, c]));
    const jeton = (nom) => (nom ? urlImage(nom) : null);
    const vignette = (c) => (c ? jeton(c.img) : null);

    switch (d.type) {
        case 'guess':
            return Object.assign(vide, {
                consigne: 'Nommer les ' + (d.characters || []).length + ' portraits',
                reponses: (d.characters || []).map(c => ({
                    t: c.name, s: c.anime, img: vignette(c),
                })),
            });

        case 'oeil':
            return Object.assign(vide, {
                consigne: 'Les retrouver de memoire, dans cet ordre',
                reponses: (d.targets || []).map((t, k) => {
                    const c = parId.get(t.id);
                    return { t: t.name, s: rangDit(k), img: vignette(c) };
                }),
            });

        case 'target':
            return Object.assign(vide, {
                consigne: 'Cliquer dessus, dans cet ordre',
                reponses: (d.targets || []).map((t, k) => {
                    const c = parId.get(t.id);
                    return { t: t.name, s: rangDit(k), img: vignette(c) };
                }),
            });

        case 'intruder':
            return Object.assign(vide, {
                // La consigne est deja ecrite par le generateur, mot pour mot
                // comme le joueur l'a lue : « 3 intrus qui ne sont pas de
                // Naruto ». La reecrire ici, c'etait deux versions a tenir.
                consigne: d.instruction || '',
                reponses: (d.targetIds || []).map(id => {
                    const c = parId.get(id);
                    return { t: c ? c.name : '—', s: c ? c.anime : '', img: vignette(c) };
                }),
            });

        case 'wordle':
            return Object.assign(vide, {
                consigne: (d.category === 'anime' ? 'Une serie' : 'Un personnage')
                    + ', en ' + d.wordLength + ' lettres',
                reponses: [{ t: d.word, s: d.animeHint || '' }],
            });

        case 'scramble':
            return Object.assign(vide, {
                consigne: 'Les ' + (d.wordLength || (d.word || '').length)
                    + ' lettres, remises dans l’ordre',
                reponses: [{ t: d.word, s: d.hint || (d.category === 'anime' ? 'une serie' : '') }],
            });

        case 'order': {
            const parArc = new Map((d.arcs || []).map(a => [a.id, a]));
            // ⚠️ Les vignettes de l'Ordre ne vivent pas avec les portraits :
            // leur dossier voyage dans l'etage, et il faut le reprendre ici
            // comme le fait `getFloorDataForClient`.
            const dossier = d.dossier || 'ascensionarcs';
            return Object.assign(vide, {
                consigne: 'Les ' + (d.subtype === 'openings' ? 'openings' : 'arcs')
                    + ' de ' + d.anime + ', du plus ancien au plus recent',
                reponses: (d.correctOrder || []).map((id, k) => {
                    const a = parArc.get(id);
                    return {
                        t: a ? a.name : id,
                        s: rangDit(k),
                        img: a && a.img ? jeton(dossier + '/' + a.img) : null,
                    };
                }),
            });
        }

        case 'match': {
            const gauche = new Map((d.left || []).map(x => [x.id, x]));
            const droite = new Map((d.right || []).map(x => [x.id, x]));
            return Object.assign(vide, {
                consigne: LIAISON_CONSIGNE[d.subtype] || 'Relier les paires',
                reponses: (d.pairs || []).map(p => {
                    const a = gauche.get(p.leftId), b = droite.get(p.rightId);
                    // ⚠️ Un cote peut n'avoir PAS de portrait, et ce n'est pas
                    // un oubli : « serie → studio » relie deux textes. L'ecran
                    // doit donc savoir se passer de l'image des deux cotes.
                    return {
                        t: a ? a.name : '—', img: a ? (a.jaq ? urlJaquette(a.jaq) : jeton(a.img)) : null,
                        t2: b ? b.value : '—', img2: b ? jeton(b.img) : null,
                        s: '',
                    };
                }),
            });
        }

        case 'frise':
            return Object.assign(vide, {
                consigne: 'Les cinq series, de la plus ancienne a la plus recente',
                reponses: [...(d.series || [])].sort((a, b) => a.an - b.an)
                    .map(s => ({ t: s.nom, s: String(s.an), img: urlJaquette(s.img) })),
            });

        case 'jaquette':
            return Object.assign(vide, {
                consigne: 'Reconnaitre la serie a sa jaquette',
                reponses: [{ t: d.nom, s: d.titre && d.titre !== d.nom ? d.titre : '', img: urlJaquette(d.img) }],
            });

        case 'silhouette':
            return Object.assign(vide, {
                consigne: 'Reconnaitre les ' + (d.characters || []).length + ' silhouettes',
                reponses: (d.characters || []).map(c => ({ t: c.name, s: c.anime, img: urlImage(c.img) })),
            });

        case 'paires': {
            const parAnime = new Map();
            (d.cartes || []).forEach(c => { if (!parAnime.has(c.anime)) parAnime.set(c.anime, []); parAnime.get(c.anime).push(c); });
            return Object.assign(vide, {
                consigne: 'Les deux personnages de chaque serie',
                reponses: [...parAnime.entries()].map(([anime, [a, b]]) => ({
                    t: a ? a.name : '—', img: a ? jeton(a.img) : null,
                    t2: b ? b.name : '—', img2: b ? jeton(b.img) : null,
                    s: anime,
                })),
            });
        }
    }
    return vide;
}

// La tour d'un joueur : la commune, ou la sienne quand l'hote a decroche les
// epreuves les unes des autres (`syncEpreuves` a faux, chacun grimpe sa
// propre tour — il faut alors lui rendre LA SIENNE, pas celle du voisin).
function relireLaTour(ascension, pp) {
    const etages = (pp && pp.personalFloorData && pp.personalFloorData.length)
        ? pp.personalFloorData
        : (ascension.floorData || []);
    return etages.map(relireUnEtage);
}

function getFloorAnswers(floorData) {
    switch (floorData.type) {
        case 'wordle': return { word: floorData.word };
        case 'frise': return { correctOrder: floorData.correctOrder };
        case 'jaquette': return { nom: floorData.nom, bonne: floorData.bonne };
        case 'silhouette': return { characters: floorData.characters.map(c => ({ id: c.id, name: c.name })) };
        case 'paires': return { cartes: floorData.cartes.map(c => ({ anime: c.anime, name: c.name })) };
        case 'scramble': return { word: floorData.word };
        case 'intruder': return { targetIds: floorData.targetIds };
        case 'oeil': return { targets: floorData.targets };
        case 'order': return { correctOrder: floorData.correctOrder };
        case 'match': return { pairs: floorData.pairs };
        case 'guess': return { characters: floorData.characters.map(c => ({ id: c.id, name: c.name })) };
        case 'target': return { targets: floorData.targets };
        default: return {};
    }
}

// 🧪 La reponse de l etage ou se trouve un joueur, pour les suites automatisees.
// Depuis que les identifiants sont opaques et les images anonymes, aucun test ne
// peut plus jouer un etage en devinant depuis le fichier de donnees — et c est
// exactement le but. Cette porte-la est refusee en production et exige le jeton
// d hote, comme les bots de mise au point.
function solutionEtage(gameState, playerId) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return null;
    const pp = ascension.playerProgress[playerId];
    if (!pp) return null;
    const fd = ascension.syncEpreuves
        ? ascension.floorData[pp.floor]
        : (pp.personalFloorData?.[pp.floor] || ascension.floorData[pp.floor]);
    if (!fd) return null;
    return Object.assign({ type: fd.type, floor: pp.floor }, getFloorAnswers(fd));
}

// ═══ Answer validation ═══

// 🆕 Résout le `player` à partir du socket. Essai 1 : Map principale `gameState.players` (cas normal).
//    Essai 2 (fallback après refresh): recherche dans `playerProgress` un joueur dont le socketId
//    a été remappé via 'ascension-reconnect'. Sans ça, après refresh côté admin/joueur,
//    handleAscensionCheck* échouait silencieusement car `players.get(socket.id)` retournait undefined.
function resolvePlayerFromSocket(gameState, socket) {
    let player = gameState.players.get(socket.id);
    if (player) return player;
    
    // Fallback : chercher via le mapping playerProgress (mis à jour au reconnect)
    const ascension = gameState.ascension;
    if (!ascension?.playerProgress) return null;
    
    for (const [playerId, pp] of Object.entries(ascension.playerProgress)) {
        if (pp?.socketId === socket.id) {
            // Reconstruire un objet player minimal (juste playerId + username pour les usages)
            return { playerId, username: pp.username };
        }
    }
    return null;
}

function handleAscensionAnswer(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;
    
    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;
    
    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;
    
    // 🆕 Utiliser le floor PERSONNEL du joueur (pas ascension.currentFloor qui n'existe plus)
    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves 
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);
    
    if (!floorData) return;
    
    const isCorrect = validateAnswer(floorData, data);
    
    if (isCorrect) {
        console.log(`🏔️ ✅ ${player.username} valide étage ${floorIndex + 1}`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        // 🆕 Avance au floor suivant après délai pour l'animation côté client
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    } else {
        socket.emit('ascension-answer-result', { correct: false });
    }
}

function validateAnswer(floorData, answer) {
    switch (floorData.type) {
        case 'guess': {
            if (!answer.guesses) return false;
            const correct = floorData.characters;
            let allCorrect = true;
            for (const guess of answer.guesses) {
                const char = correct.find(c => c.id === guess.id);
                if (!char) { allCorrect = false; continue; }
                if (!matchesCharacterName(char, guess.name)) allCorrect = false;
            }
            return allCorrect && answer.guesses.length === floorData.totalToGuess;
        }

        case 'target': {
            if (!answer.clickedIds) return false;
            const targetIds = floorData.targets.map(t => t.id);
            return targetIds.every(tid => answer.clickedIds.includes(tid));
        }

        case 'intruder': {
            if (!answer.selectedIds || answer.selectedIds.length !== floorData.totalTargets) return false;
            const targetSet = new Set(floorData.targetIds);
            return answer.selectedIds.every(id => targetSet.has(id));
        }

        case 'wordle': {
            return normalize(answer.word) === normalize(floorData.word);
        }

        case 'order': {
            if (!answer.order) return false;
            return JSON.stringify(answer.order) === JSON.stringify(floorData.correctOrder);
        }

        case 'match': {
            if (!answer.matches) return false;
            const correctPairs = floorData.pairs;
            if (answer.matches.length !== correctPairs.length) return false;
            return correctPairs.every(cp => 
                answer.matches.some(m => m.leftId === cp.leftId && m.rightId === cp.rightId)
            );
        }

        default:
            return false;
    }
}

function normalize(str) {
    if (!str) return '';
    return str.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .trim();
}

// 🆕 Vérifie si `guess` correspond au nom du personnage (name + aliases)
function matchesCharacterName(character, guess) {
    if (!character || !guess) return false;
    const normalizedGuess = normalize(guess);
    if (!normalizedGuess) return false;
    if (normalize(character.name) === normalizedGuess) return true;
    if (Array.isArray(character.aliases)) {
        for (const alias of character.aliases) {
            if (normalize(alias) === normalizedGuess) return true;
        }
    }
    return false;
}

// ═══ Victory ═══

function endAscensionGame(gameState, io) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;
    
    // 🆕 Cleanup tous les timers personnels
    for (const tid in ascension.playerProgress) {
        const pp = ascension.playerProgress[tid];
        if (pp.floorTimer) {
            clearTimeout(pp.floorTimer);
            pp.floorTimer = null;
        }
    }
    
    const podium = Object.entries(ascension.playerProgress)
        .filter(([_, pp]) => !pp.isGhost)   // 🆕 ghosts (admin) exclus du podium
        .map(([tid, pp]) => {
            const finished = ascension.finishedPlayers.find(f => f.playerId === tid);
            return {
                playerId: tid, username: pp.username, floor: pp.floor,
                avatarUrl: pp.avatarUrl || null,
                colorIndex: pp.colorIndex,
                rank: finished ? finished.rank : null,
                finishedAt: finished ? finished.finishedAt : null,
                // Fini n est pas arrive : on tombe aussi de la tour au bout du
                // temps, et le classement final ne doit pas confondre les deux.
                sommet: !!(finished && finished.reachedSummit),
            };
        })
        .sort((a, b) => {
            // Ceux qui ont atteint le sommet d'abord, dans l'ordre où ils y sont
            // arrivés ; les autres ensuite, du plus haut au plus bas. Le tri se
            // faisait sur l'ordre d'arrivée dans « finishedPlayers », ce qui
            // valait tant qu'on n'y entrait qu'en touchant le sommet — depuis
            // qu'abandonner y fait entrer aussi, partir au premier étage y
            // décrochait la première place devant qui avait grimpé jusqu'au
            // huitième.
            if (a.sommet && b.sommet) return (a.finishedAt || 0) - (b.finishedAt || 0);
            if (a.sommet) return -1;
            if (b.sommet) return 1;
            return b.floor - a.floor;
        });
    
    // Le rang se donne après le tri, et à tout le monde : celui qui venait de
    // « finishedPlayers » ne disait que l'ordre d'arrivée au sommet.
    podium.forEach((p, i) => { p.rank = i + 1; });
    
    const winner = podium[0] || null;
    io.to(gameState.roomCode).emit('ascension-game-end', { podium, winner });
    // 🏆 L'écran de fin se garde, comme dans les autres modes : sans lui, un
    // rafraîchissement sur le podium renvoyait au salon. `totalFloors` voyage
    // avec, parce que le client lit le nombre d'étages dans l'état de montée
    // — qu'un rechargement n'a plus.
    gameState.winnerScreenData = { gameMode: 'ascension', podium, winner, totalFloors: ascension.floors };

    // 📖 LA RELECTURE PART À PART, ET À CHACUN LA SIENNE.
    //
    // Deux raisons de ne pas la glisser dans le message ci-dessus :
    //   • il part à TOUT le salon, et la tour n'est commune que si l'hôte a
    //     laissé `syncEpreuves`. Décrochée, chacun a grimpé la sienne, et le
    //     voisin lirait des réponses qu'il n'a jamais vues ;
    //   • les résultats étage par étage sont personnels par nature.
    //
    // Un spectateur n'en reçoit donc aucune, et c'est juste : il n'a rien à
    // relire. Son écran de fin n'affichera pas le bouton.
    //
    // ⚠️ L'ordre d'arrivée n'est pas garanti d'un canal à l'autre : le client
    // range la relecture dans son propre champ, jamais dans `gameEndData`,
    // pour qu'elle puisse arriver avant ou après sans se perdre.
    for (const [tid, pp] of Object.entries(ascension.playerProgress)) {
        const relecture = {
            etages: relireLaTour(ascension, pp),
            resultats: pp.resultats || {},
            // L'étage où il s'est arrêté : la relecture y pose son repère.
            arrete: pp.floor,
        };
        // La salle par identifiant d'abord — elle atteint tous ses onglets —
        // puis sa socket, au cas où elle n'y serait pas encore. C'est le
        // montage de `ascension-floor-start`, et la relecture supporte d'être
        // posée deux fois : elle ne fait que remplacer la même valeur.
        io.to(gameState.roomCode + ':asc:' + tid).emit('ascension-relecture', relecture);
        const sock = io.sockets.sockets.get(pp.socketId);
        if (sock) sock.emit('ascension-relecture', relecture);
    }

    // 🆕 Callback côté server.js : rewards (XP/coins) + stats DB
    if (ascension.onGameEnd) {
        try {
            ascension.onGameEnd(podium, winner);
        } catch (e) {
            console.error('⚠️ Ascension onGameEnd callback error:', e.message);
        }
    }

    ascension.active = false;
    gameState.inProgress = false;

    console.log(`🏔️ Ascension terminée! Podium:`, podium.map(p => `${p.rank}. ${p.username} (étage ${p.floor})`).join(', '));
}

// ═══ Helpers ═══

function getPlayerProgressForClient(ascension) {
    // 🆕 On filtre les ghosts (admin non-joueur) : ils jouent localement mais
    //    n'apparaissent pas dans le classement / la tour.
    return Object.entries(ascension.playerProgress)
        .filter(([_, pp]) => !pp.isGhost)
        .map(([tid, pp]) => ({
            playerId: tid, username: pp.username, floor: pp.floor, colorIndex: pp.colorIndex, avatarUrl: pp.avatarUrl || null,
        }));
}

function getAscensionStateForClient(gameState, playerId) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return null;
    
    // 🆕 État personnalisé par joueur (mode race indépendant)
    const pp = playerId ? ascension.playerProgress[playerId] : null;
    
    let currentFloor = 0;
    let floorTimerEndTime = null;
    let floorData = null;
    let myValidatedGuesses = [];
    let myValidatedNames = {};
    let myGuessJokerUsed = false;
    let myOeilProgress = 0;

    if (pp) {
        currentFloor = pp.floor;
        floorTimerEndTime = pp.floorTimerEndTime;
        const fd = ascension.syncEpreuves
            ? ascension.floorData[currentFloor]
            : (pp.personalFloorData?.[currentFloor] || ascension.floorData[currentFloor]);
        floorData = fd ? getFloorDataForClient(fd) : null;
        if (pp.guessProgress?.[currentFloor]) {
            myValidatedGuesses = Array.from(pp.guessProgress[currentFloor]);
            // Le nom d'un portrait déjà tombé n'est plus un secret. Sans lui,
            // recharger laissait son tampon vide — et l'ampoule aurait rendu
            // un nom qui disparaissait au premier rafraîchissement.
            if (fd && (fd.type === 'guess' || fd.type === 'silhouette')) {
                for (const c of fd.characters || []) {
                    if (pp.guessProgress[currentFloor].has(c.id)) myValidatedNames[c.id] = c.name;
                }
            }
        }
        if (pp.guessJokerUsed?.[currentFloor]) {
            myGuessJokerUsed = true;
        }

        // 🧠 L Œil. Le plateau neuf annonce toujours la PREMIERE cible ; a la
        // reprise il en faut une autre — celle ou le joueur en etait. Sans ca,
        // recharger renvoyait chercher un visage deja trouve pendant que le
        // serveur, lui, en attendait le suivant : le clic juste etait refuse.
        if (fd && fd.type === 'oeil' && floorData) {
            myOeilProgress = pp.oeilProgress || 0;
            const encours = (fd.targets || [])[myOeilProgress];
            floorData.currentTarget = cibleOeil(fd, encours);
        }
    } else {
        // Admin sans pp (avant ghost-add) : retour basique
        floorData = ascension.floorData[0] ? getFloorDataForClient(ascension.floorData[0]) : null;
    }

    return {
        active: true,
        floors: ascension.floors,
        timer: ascension.timer,
        currentFloor: currentFloor,
        countdownEndsAt: ascension.countdownEndsAt,
        floorTimerEndTime: floorTimerEndTime,
        floorData: floorData,
        playerProgress: getPlayerProgressForClient(ascension),
        myValidatedGuesses: myValidatedGuesses,
        myValidatedNames: myValidatedNames,
        myGuessJokerUsed: myGuessJokerUsed,
        myOeilProgress: myOeilProgress,
        // La penalite survit au rechargement : sans cette echeance, recharger
        // suffisait a reprendre la main tout de suite.
        bloqueJusqua: (pp && pp.bloqueJusqua) || 0,
        // La refonte : ce qui est déjà trouvé aux Paires (faces comprises — elles
        // ne sont plus un secret) et les fils déjà tirés à la Liaison.
        mesPaires: repriseDesPaires(gameState, pp),
        mesLiens: repriseDesLiens(gameState, pp),
    };
}

function etageDe(ascension, pp) {
    return ascension.syncEpreuves
        ? ascension.floorData[pp.floor]
        : (pp.personalFloorData?.[pp.floor] || ascension.floorData[pp.floor]);
}
function repriseDesPaires(gameState, pp) {
    if (!pp || !pp.paires || pp.paires.floor !== pp.floor) return [];
    const fd = etageDe(gameState.ascension, pp);
    if (!fd || fd.type !== 'paires') return [];
    // Une carte ouverte seule avant le rechargement n'est plus à l'écran :
    // on la referme aussi ici, sinon le prochain clic ferait paire avec elle.
    pp.paires.ouvertes = [];
    return pp.paires.trouvees.map(i => facePaire(fd, i));
}
function repriseDesLiens(gameState, pp) {
    if (!pp || !pp.liens || pp.liens.floor !== pp.floor) return [];
    const fd = etageDe(gameState.ascension, pp);
    if (!fd || fd.type !== 'match') return [];
    return fd.pairs.filter(p => pp.liens.faits.includes(p.leftId));
}

function resetAscensionState(gameState) {
    // Cleanup tous les timers personnels
    if (gameState.ascension?.playerProgress) {
        for (const tid in gameState.ascension.playerProgress) {
            const pp = gameState.ascension.playerProgress[tid];
            if (pp.floorTimer) clearTimeout(pp.floorTimer);
        }
    }
    gameState.ascension = createAscensionState();
}

// ═══ Socket handler registration ═══

// Le salon n est plus fige a l inscription : une socket peut changer de salon
// pendant sa vie, et les gestionnaires vivent aussi longtemps qu elle. On le
// resout donc a chaque evenement, comme partout ailleurs en v2.
function registerAscensionSocketHandlers(io, socket, resoudreSalon) {
    socket.on('ascension-answer', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionAnswer(gameState, io, socket, data);
    });
    
    // L'ampoule de « Devine le perso » : le nom n'est livré qu'ici
    socket.on('ascension-guess-joker', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionGuessJoker(gameState, io, socket, data);
    });

    // 🆕 Validation incrémentale d'une seule guess (mini-jeu Guess)
    // Le client envoie {characterId, name} — le serveur répond {correct, characterId}
    socket.on('ascension-check-guess', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckGuess(gameState, io, socket, data);
    });

    // 🆕 Bind admin / joueur via room par playerId (livraison fiable même au reconnect)
    //    Met aussi à jour pp.socketId + gameState.players pour les actions (resolvePlayerFromSocket).
    socket.on('ascension-admin-bind', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        if (!data || !data.playerId) return;
        // Rejoint la room du playerId pour recevoir les ascension-floor-start et autres events ciblés
        socket.join((gameState.roomCode + ':asc:' + data.playerId));

        const ascension = gameState.ascension;
        if (ascension?.playerProgress) {
            const pp = ascension.playerProgress[data.playerId];
            if (pp) {
                const oldSid = pp.socketId;
                pp.socketId = socket.id;
                // Met à jour gameState.players (retire ancienne entrée si stale, ajoute nouvelle)
                if (oldSid && oldSid !== socket.id) {
                    const oldPlayer = gameState.players.get(oldSid);
                    if (oldPlayer && oldPlayer.playerId === data.playerId) {
                        gameState.players.delete(oldSid);
                        gameState.players.set(socket.id, { ...oldPlayer, socketId: socket.id });
                    }
                }
                // Si l'entrée n'existe pas du tout dans gameState.players (cas extrême), la créer
                if (!gameState.players.get(socket.id)) {
                    gameState.players.set(socket.id, {
                        socketId: socket.id,
                        playerId: data.playerId,
                        username: pp.username,
                        avatarUrl: pp.avatarUrl || 'novice.png',
                        isGhost: !!pp.isGhost,
                        isAdmin: true,
                    });
                }
                console.log(`🏔️ admin-bind: ${pp.username} pp.socketId=${socket.id} (salon ${gameState.roomCode}:asc:${data.playerId})`);
            }
        }
    });



    // 🆕 Joker Guess utilisé : valide côté serveur + révèle le nom (anti-triche : le name n'est jamais envoyé d'avance)
    //    Réponse : 'ascension-guess-joker-revealed' avec { characterId, name }
    socket.on('ascension-guess-joker-used', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        const ascension = gameState.ascension;
        if (!ascension?.active) return;
        const player = gameState.players.get(socket.id);
        if (!player) return;
        const pp = ascension.playerProgress[player.playerId];
        if (!pp) return;

        // Vérifie que l'étage courant est bien un guess
        const fd = ascension.syncEpreuves
            ? ascension.floorData[pp.floor]
            : (pp.personalFloorData?.[pp.floor] || ascension.floorData[pp.floor]);
        if (!fd || fd.type !== 'guess') return;

        // Anti-spam : déjà utilisé
        if (!pp.guessJokerUsed) pp.guessJokerUsed = {};
        if (pp.guessJokerUsed[pp.floor]) return;

        // Charge la progression : besoin d'au moins 2 guesses validées
        const validated = pp.guessProgress?.[pp.floor];
        const validatedCount = validated ? validated.size : 0;
        if (validatedCount < 2) return;

        // Vérifie que le characterId est bien dans cet étage et pas déjà validé
        const charId = data && data.characterId;
        if (!charId) return;
        const char = fd.characters.find(c => c.id === charId);
        if (!char) return;
        if (validated && validated.has(charId)) return;

        // OK : marque consommé + envoie le nom
        pp.guessJokerUsed[pp.floor] = true;
        socket.emit('ascension-guess-joker-revealed', { characterId: charId, name: char.name });
    });
    
    // 🆕 Validation continue de l'ordre des arcs (mini-jeu Order)
    // Le client envoie {order: [arcId1, arcId2, ...]} après chaque drop
    // Le serveur ne répond QUE si l'ordre est correct → avance auto à l'étage suivant
    socket.on('ascension-check-order', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckOrder(gameState, io, socket, data);
    });
    
    // 🆕 Validation incrémentale d'un clic sur une carte (mini-jeu Intruder)
    // Le client envoie {characterId} à chaque clic. Le serveur répond:
    //   {correct: bool, characterId, foundCount, totalTargets}
    // Quand foundCount === totalTargets, l'étage est validé et on avance.
    socket.on('ascension-check-intruder', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckIntruder(gameState, io, socket, data);
    });

    // 🆕 Validation d'une tentative Wordle. Client envoie {guess: 'NARUTO'}.
    // Serveur répond {guess, statuses: ['green','yellow','red',...], isCorrect}.
    socket.on('ascension-check-wordle', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckWordle(gameState, io, socket, data);
    });

    // 🆕 Validation des connexions Match (relie 2 colonnes). Client envoie {connections: [{leftId, rightId}, ...]}.
    // Serveur répond {results: [{leftId, rightId, correct}], allCorrect}.
    socket.on('ascension-check-match', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckMatch(gameState, io, socket, data);
    });

    // 🆕 Validation incrémentale d'un clic sur le mini-jeu Target (clique sur 5 persos d'affilée).
    // Client envoie {characterId}. Serveur tracke pp.targetProgress et reset à 0 sur erreur.
    // 🧠 L’Œil. Le client envoie {position} : la place qu il croit bonne. Le
    // serveur tient la progression dans pp.oeilProgress et la remet a zero a
    // la moindre erreur.
    socket.on('ascension-check-oeil', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckOeil(gameState, io, socket, data);
    });

    socket.on('ascension-check-target', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckTarget(gameState, io, socket, data);
    });

    // 🆕 Validation d'une tentative Scramble (anagramme). Client envoie {guess: 'NARUTO'}.
    // Serveur compare au word et répond {correct, guess}.
    socket.on('ascension-check-scramble', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckScramble(gameState, io, socket, data);
    });

    // La refonte (9 déc. 2026) : Frise passe par le même rangement qu'Ordre,
    // la Liaison se joue lien par lien, Jaquette et Paires ont leur correcteur.
    socket.on('ascension-check-frise', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckOrder(gameState, io, socket, data);
    });
    socket.on('ascension-check-lien', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckLien(gameState, io, socket, data);
    });
    socket.on('ascension-check-jaquette', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionCheckJaquette(gameState, io, socket, data);
    });
    socket.on('ascension-flip-paire', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        handleAscensionFlipPaire(gameState, io, socket, data);
    });
    
    socket.on('ascension-reconnect', (data) => {
        const gameState = resoudreSalon();
        if (!gameState) return;
        const ascension = gameState.ascension;

        // 🆕 Rejoint la room playerId pour recevoir les emits ciblés
        if (data?.playerId) {
            socket.join((gameState.roomCode + ':asc:' + data.playerId));
        }

        // Remap socket ID for this player
        if (data?.playerId && ascension?.playerProgress) {
            const pp = ascension.playerProgress[data.playerId];
            if (pp) {
                pp.socketId = socket.id;
                console.log(`🏔️ Reconnect: ${pp.username} remappé → ${socket.id}`);
            }
        }
        
        // 🆕 Retourner l'état perso du joueur (son floor, timer, guesses validées)
        const state = getAscensionStateForClient(gameState, data?.playerId);
        if (state) {
            socket.emit('ascension-state', state);
        }
    });
}

// 🆕 Validation incrémentale d'une seule guess pour le mini-jeu Guess
function handleAscensionCheckGuess(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) { console.log('🐛 [server] check-guess: ascension not active'); return; }

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) {
        console.log('🐛 [server] check-guess: no player from socket.id=' + socket.id + ' | gameState.players keys=', Array.from(gameState.players.keys()).slice(0, 5), '| pp socketIds=', Object.values(ascension.playerProgress || {}).map(p => p.socketId).slice(0, 5));
        return;
    }
    console.log('🐛 [server] check-guess: player resolved tid=' + player.playerId + ' name=' + player.username);

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) { console.log('🐛 [server] check-guess: no pp or already validated'); return; }
    
    // 🆕 Utiliser le floor PERSONNEL du joueur (mode race indépendant)
    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);
    
    // La Silhouette se joue exactement comme ce portrait-ci : même correcteur.
    if (!floorData || (floorData.type !== 'guess' && floorData.type !== 'silhouette')) return;
    if (!data || !data.characterId || typeof data.name !== 'string') return;
    
    const character = floorData.characters.find(c => c.id === data.characterId);
    if (!character) {
        socket.emit('ascension-guess-result', { characterId: data.characterId, correct: false, source: data.source || null });
        return;
    }
    
    const isCorrect = matchesCharacterName(character, data.name);
    const reponse = { characterId: data.characterId, correct: isCorrect, source: data.source || null };
    // Une ombre trouvée reprend ses couleurs avec son nom ET sa série dessous
    if (isCorrect && floorData.type === 'silhouette') { reponse.nom = character.name; reponse.anime = character.anime; }
    socket.emit('ascension-guess-result', reponse);
    
    // Track les guesses validées du joueur pour cet étage
    if (!pp.guessProgress) pp.guessProgress = {};
    if (!pp.guessProgress[floorIndex]) pp.guessProgress[floorIndex] = new Set();
    
    if (isCorrect) {
        pp.guessProgress[floorIndex].add(data.characterId);
        
        // Si toutes les guesses sont correctes → valider l'étage et avancer au suivant
        if (pp.guessProgress[floorIndex].size >= floorData.totalToGuess) {
            console.log(`🏔️ ✅ ${player.username} valide étage ${floorData.type === 'silhouette' ? 'Silhouette' : 'Guess'} ${floorIndex + 1}`);
            socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
            // 🆕 Avance immédiatement au floor suivant (avec délai pour l'animation du stamp PERFECT)
            advancePlayerToNextFloor(gameState, io, player.playerId, true);
        }
    }
}

// L'ampoule : elle livre un nom, puis toutes s'éteignent pour cet étage.
// Tout se vérifie ici — le seuil, l'unicité, l'appartenance du personnage à
// l'étage — sinon un client bricolé s'en servirait cinq fois, ou d'entrée.
function handleAscensionGuessJoker(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'guess') return;
    if (!data || !data.characterId) return;

    // Une seule ampoule par étage
    if (!pp.guessJokerUsed) pp.guessJokerUsed = {};
    if (pp.guessJokerUsed[floorIndex]) return;

    if (!pp.guessProgress) pp.guessProgress = {};
    if (!pp.guessProgress[floorIndex]) pp.guessProgress[floorIndex] = new Set();
    const trouves = pp.guessProgress[floorIndex];
    if (trouves.size < SEUIL_JOKER_GUESS) return;

    const character = floorData.characters.find(c => c.id === data.characterId);
    if (!character || trouves.has(character.id)) return;

    // Le nom part maintenant, et seulement maintenant : jamais d'avance, sinon
    // il suffirait de lire ce que le serveur envoie au début de l'étage.
    pp.guessJokerUsed[floorIndex] = true;
    trouves.add(character.id);
    socket.emit('ascension-guess-joker', { characterId: character.id, name: character.name });

    // L'ampoule peut suffire à finir l'étage : c'est au serveur de le voir,
    // le client n'a rien renvoyé qui ressemble à une réponse.
    if (trouves.size >= floorData.totalToGuess) {
        console.log(`🏔️ ✅ ${player.username} valide étage Guess ${floorIndex + 1} (ampoule)`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// L'étage en cours d'un joueur, s'il est bien du type attendu et que rien ne
// le bloque. Tous les correcteurs de la refonte commencent par là.
function etageEnCours(gameState, socket, types) {
    const ascension = gameState.ascension;
    if (!ascension || !ascension.active) return null;
    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return null;
    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return null;
    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);
    if (!floorData || !types.includes(floorData.type)) return null;
    return { ascension, player, pp, floorIndex, floorData };
}

// Une erreur ferme l'étage une seconde, côté serveur — comme la Cible et la
// Recherche. Le client reçoit l'échéance pour l'afficher.
function penaliser(pp) {
    pp.bloqueJusqua = Date.now() + PENALITE_MS;
    return pp.bloqueJusqua;
}
const estBloque = (pp) => !!(pp.bloqueJusqua && Date.now() < pp.bloqueJusqua);

// 順 暦 Le rangement — Ordre (openings, arcs) et Frise (années).
// Le client envoie les cinq une fois posées : {order: [id, …]}. On répond case
// par case : les justes restent, les autres repartent au tas. ⚠️ Avant la
// refonte, le serveur ne répondait QUE sur un ordre juste ; l'écran ne
// pouvait donc pas dire lesquelles étaient bien placées.
// À la Frise, l'année d'une case juste part avec elle : elle n'est plus un
// secret, et c'est ce qui fait apparaître la date sous la jaquette.
function handleAscensionCheckOrder(gameState, io, socket, data) {
    const e = etageEnCours(gameState, socket, ['order', 'frise']);
    if (!e) return;
    const { pp, player, floorIndex, floorData } = e;
    if (!data || !Array.isArray(data.order)) return;
    if (estBloque(pp)) return;

    const correct = floorData.correctOrder;
    const proposed = data.order;
    if (proposed.length !== correct.length) return;

    const justes = proposed.map((id, i) => id === correct[i]);
    const isCorrect = justes.every(Boolean);
    const annees = {};
    if (floorData.type === 'frise') {
        const parId = new Map(floorData.series.map(s => [s.id, s.an]));
        justes.forEach((j, i) => { if (j) annees[i] = parId.get(proposed[i]); });
    }
    const evt = floorData.type === 'frise' ? 'ascension-frise-result' : 'ascension-order-result';
    const bloqueJusqua = isCorrect ? 0 : penaliser(pp);
    socket.emit(evt, { correct: isCorrect, justes, annees, bloqueJusqua });

    if (isCorrect) {
        console.log(`🏔️ ✅ ${player.username} valide étage ${floorData.type} ${floorIndex + 1}`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 表 Jaquette — une des cinq propositions ({ choix: 'j2' }). L'ancienne
// forme, un nom tapé ({ guess }), reste acceptée : un onglet pas encore
// rechargé ne doit pas se retrouver muet.
// ⚠️ Deux secondes de pénalité et non une : à quatre cases, une seconde
// laissait cliquer les quatre en rafale et gagner sans rien reconnaître.
const JAQUETTE_PENALITE_MS = 2000;
function handleAscensionCheckJaquette(gameState, io, socket, data) {
    const e = etageEnCours(gameState, socket, ['jaquette']);
    if (!e) return;
    const { pp, player, floorIndex, floorData } = e;
    if (!data || (typeof data.choix !== 'string' && typeof data.guess !== 'string')) return;
    if (estBloque(pp)) return;
    const ok = typeof data.choix === 'string' ? data.choix === floorData.bonne : nomDeSerieOk(floorData, data.guess);
    if (!ok) pp.bloqueJusqua = Date.now() + JAQUETTE_PENALITE_MS;
    socket.emit('ascension-jaquette-result', {
        correct: ok,
        choix: typeof data.choix === 'string' ? data.choix : null,
        nom: ok ? floorData.nom : null,
        bloqueJusqua: ok ? 0 : pp.bloqueJusqua,
    });
    if (ok) {
        console.log(`🏔️ ✅ ${player.username} valide étage Jaquette ${floorIndex + 1} (${floorData.nom})`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 対 Paires — une carte retournée à la fois. Le serveur tient ce qui est
// ouvert et ce qui est trouvé ; la face (portrait et série) ne part qu'au clic.
// Pas de pénalité : se tromper, c'est le jeu, et ça coûte déjà le temps.
function etatPaires(pp, floorIndex) {
    if (!pp.paires || pp.paires.floor !== floorIndex) pp.paires = { floor: floorIndex, ouvertes: [], trouvees: [] };
    return pp.paires;
}
function facePaire(floorData, i) {
    const c = floorData.cartes[i];
    return { index: i, img: urlImage(c.img), anime: c.anime };
}
function handleAscensionFlipPaire(gameState, io, socket, data) {
    const e = etageEnCours(gameState, socket, ['paires']);
    if (!e) return;
    const { pp, player, floorIndex, floorData } = e;
    const i = data && Number.isInteger(data.index) ? data.index : -1;
    if (i < 0 || i >= floorData.cartes.length) return;
    const st = etatPaires(pp, floorIndex);
    if (st.trouvees.includes(i) || st.ouvertes.includes(i)) return;
    st.ouvertes.push(i);
    socket.emit('ascension-paire-face', facePaire(floorData, i));
    if (st.ouvertes.length < 2) return;
    const [a, b] = st.ouvertes; st.ouvertes = [];
    const pair = floorData.cartes[a].anime === floorData.cartes[b].anime;
    if (pair) st.trouvees.push(a, b);
    socket.emit('ascension-paire-result', { a, b, pair });
    if (pair && st.trouvees.length >= floorData.cartes.length) {
        console.log(`🏔️ ✅ ${player.username} valide étage Paires ${floorIndex + 1}`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 結 Liaison, lien par lien — {lien: {leftId, rightId}}. Un fil juste reste,
// un faux coûte une seconde ; cinq fils justes franchissent l'étage.
// L'ancien envoi groupé ({connections}) reste accepté, plus bas.
function handleAscensionCheckLien(gameState, io, socket, data) {
    const e = etageEnCours(gameState, socket, ['match']);
    if (!e) return;
    const { pp, player, floorIndex, floorData } = e;
    const l = data && data.lien;
    if (!l || typeof l.leftId !== 'string' || typeof l.rightId !== 'string') return;
    if (estBloque(pp)) return;
    if (!pp.liens || pp.liens.floor !== floorIndex) pp.liens = { floor: floorIndex, faits: [] };
    if (pp.liens.faits.includes(l.leftId)) return;
    const attendu = floorData.pairs.find(p => p.leftId === l.leftId);
    const ok = !!attendu && attendu.rightId === l.rightId;
    if (ok) pp.liens.faits.push(l.leftId);
    socket.emit('ascension-lien-result', {
        leftId: l.leftId, rightId: l.rightId, correct: ok,
        bloqueJusqua: ok ? 0 : penaliser(pp),
    });
    if (ok && pp.liens.faits.length >= floorData.pairs.length) {
        console.log(`🏔️ ✅ ${player.username} valide étage Match ${floorIndex + 1} (${floorData.subtype})`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 🆕 Validation d'une tentative Wordle (essais infinis, le timer du floor gère la fin)
// Calcul des statuts par lettre avec gestion correcte des doublons (greens d'abord, puis yellows
// en consommant les positions disponibles dans le mot cible).
function handleAscensionCheckWordle(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'wordle') return;
    if (!data || typeof data.guess !== 'string') return;

    const guess = data.guess.toUpperCase();
    // 🆕 Strip les espaces pour la comparaison (multi-mots : "DEMON SLAYER" → "DEMONSLAYER")
    const word = floorData.word.replace(/\s+/g, '');
    if (guess.length !== word.length) return;

    const statuses = new Array(word.length).fill('red');
    const used = new Array(word.length).fill(false);

    // Pass 1 : greens (lettre + position correctes)
    for (let i = 0; i < word.length; i++) {
        if (guess[i] === word[i]) {
            statuses[i] = 'green';
            used[i] = true;
        }
    }
    // Pass 2 : yellows (lettre présente ailleurs, sans double-comptage)
    for (let i = 0; i < word.length; i++) {
        if (statuses[i] === 'green') continue;
        for (let j = 0; j < word.length; j++) {
            if (!used[j] && guess[i] === word[j]) {
                statuses[i] = 'yellow';
                used[j] = true;
                break;
            }
        }
    }

    const isCorrect = statuses.every(s => s === 'green');

    socket.emit('ascension-wordle-result', { guess, statuses, isCorrect });

    if (isCorrect) {
        console.log(`🏔️ ✅ ${player.username} valide étage Wordle ${floorIndex + 1} (${word})`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        // Délai 2500ms : laisse le temps de jouer le flip + pulse verte + fade-out du wrap côté client
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 🆕 Validation des connexions Match (relie). Le client envoie toutes les connexions en bloc
// (auto-submit quand toutes les paires sont faites). Serveur valide chaque paire individuellement.
// Si tout est correct → étage validé. Sinon, le client retire les wrongs et re-soumet après que le joueur les refasse.
function handleAscensionCheckMatch(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'match') return;
    if (!data || !Array.isArray(data.connections)) return;

    const pairs = floorData.pairs;
    const pairMap = new Map(pairs.map(p => [p.leftId, p.rightId]));

    const results = data.connections.map(c => {
        const expected = pairMap.get(c.leftId);
        return {
            leftId: c.leftId,
            rightId: c.rightId,
            correct: expected !== undefined && expected === c.rightId,
        };
    });

    const allCorrect = results.length === pairs.length && results.every(r => r.correct);

    socket.emit('ascension-match-result', { results, allCorrect });

    if (allCorrect) {
        console.log(`🏔️ ✅ ${player.username} valide étage Match ${floorIndex + 1} (${floorData.subtype})`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        // Délai pour laisser jouer la cascade de validation + wrap fade
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 🆕 Validation d'une tentative Scramble (anagramme).
// Le joueur réorganise les lettres et soumet → serveur compare au word.
// Si correct → étage validé. Sinon → renvoie correct: false, joueur peut réessayer.
function handleAscensionCheckScramble(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'scramble') return;
    if (!data || typeof data.guess !== 'string') return;

    const guess = data.guess.toUpperCase();
    const word = floorData.word;
    const isCorrect = guess === word;

    // 🆕 Marqueur par position : true = lettre était à la bonne place (hint en cas de wrong)
    const correctPositions = guess.split('').map((letter, i) => letter === word[i]);

    socket.emit('ascension-scramble-result', {
        correct: isCorrect,
        guess,
        correctPositions,
    });

    if (isCorrect) {
        console.log(`🏔️ ✅ ${player.username} valide étage Scramble ${floorIndex + 1} (${word})`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    }
}

// 🆕 Validation incrémentale du mini-jeu Target.
// Le joueur doit cliquer sur 5 persos d'affilée. Sur erreur, progress reset à 0 et 1er target ré-affiché.
// 🧠 L’Œil — valide un clic de position, ou un nom saisi.
//
// ⚠️ La position est tout ce que le client envoie : il ne connait pas
// l identifiant de la cible, seulement son nom. C est ce qui empeche de
// retrouver la bonne carte en lisant le message plutot qu en se souvenant.
function handleAscensionCheckOeil(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'oeil') return;
    if (!data) return;
    if (pp.bloqueJusqua && Date.now() < pp.bloqueJusqua) return;

    const rate = () => {
        pp.oeilProgress = 0;
        pp.bloqueJusqua = Date.now() + OEIL_PENALITE_MS;
        socket.emit('ascension-oeil-result', {
            correct: false,
            progress: 0,
            currentTarget: cibleOeil(floorData, (floorData.targets || [])[0]),
            isComplete: false,
            bloqueJusqua: pp.bloqueJusqua,
        });
    };

    const gagne = () => {
        console.log(`🏔️ ✅ ${player.username} valide l'Œil à l'étage ${floorIndex + 1}`);
        socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
        pp.oeilProgress = 0;
        advancePlayerToNextFloor(gameState, io, player.playerId, true);
    };

    // ── Trois positions d affilee.
    const position = parseInt(data.position, 10);
    if (!(position >= 1 && position <= floorData.characters.length)) return;

    if (typeof pp.oeilProgress !== 'number') pp.oeilProgress = 0;
    const attendue = floorData.targets[pp.oeilProgress];
    if (!attendue) return;

    const cliquee = floorData.characters[position - 1];
    // Par le nom autant que par l identifiant : deux homonymes dans la meme
    // grille rendraient sinon la bonne reponse indevinable.
    const juste = cliquee && (cliquee.id === attendue.id || cliquee.name === attendue.name);

    if (!juste) { rate(); return; }

    pp.oeilProgress++;
    const fini = pp.oeilProgress >= floorData.totalTargets;
    const suivante = fini ? null : floorData.targets[pp.oeilProgress];
    socket.emit('ascension-oeil-result', {
        correct: true,
        position,
        progress: pp.oeilProgress,
        currentTarget: cibleOeil(floorData, suivante),
        isComplete: fini,
    });
    if (fini) gagne();
}

function handleAscensionCheckTarget(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;

    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;

    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;

    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);

    if (!floorData || floorData.type !== 'target') return;
    if (!data || !data.characterId) return;
    if (pp.bloqueJusqua && Date.now() < pp.bloqueJusqua) return;

    if (typeof pp.targetProgress !== 'number') pp.targetProgress = 0;

    const expectedTarget = floorData.targets[pp.targetProgress];
    if (!expectedTarget) return;

    // 🆕 Match par id OU par name : si plusieurs persos partagent le même nom (ex: Hinata Naruto vs Hinata Haikyuu),
    //    cliquer n'importe quel perso de ce nom est validé (sinon le joueur ne peut pas savoir lequel est attendu).
    const clickedChar = floorData.characters.find(c => c.id === data.characterId);
    const isCorrect = data.characterId === expectedTarget.id
        || (clickedChar && clickedChar.name === expectedTarget.name);

    if (isCorrect) {
        pp.targetProgress++;
        const isComplete = pp.targetProgress >= floorData.totalTargets;
        const suivante = isComplete ? null : floorData.targets[pp.targetProgress];
        const nextTarget = suivante ? { name: suivante.name } : null;
        socket.emit('ascension-target-result', {
            correct: true,
            characterId: data.characterId,
            progress: pp.targetProgress,
            currentTarget: nextTarget,
            isComplete,
        });
        if (isComplete) {
            console.log(`🏔️ ✅ ${player.username} valide étage Target ${floorIndex + 1}`);
            socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
            pp.targetProgress = 0;
            advancePlayerToNextFloor(gameState, io, player.playerId, true);
        }
    } else {
        // Wrong → reset progress, ré-envoie le 1er target
        pp.targetProgress = 0;
        pp.bloqueJusqua = Date.now() + PENALITE_MS;
        socket.emit('ascension-target-result', {
            correct: false,
            characterId: data.characterId,
            progress: 0,
            // Le nom seul, comme partout ailleurs : l identifiant designait la
            // carte a cliquer sans qu on regarde le visage.
            currentTarget: floorData.targets[0] ? { name: floorData.targets[0].name } : null,
            isComplete: false,
            bloqueJusqua: pp.bloqueJusqua,
        });
    }
}

// 🆕 Validation incrémentale d'un clic sur une carte du mini-jeu Intruder
// Le client envoie {characterId} à chaque clic.
// Le serveur tracke la progression dans pp.intruderFound (Set d'ids déjà trouvés)
// et répond {correct, characterId, foundCount, totalTargets}.
// Quand foundCount === totalTargets → étage validé, on avance.
function handleAscensionCheckIntruder(gameState, io, socket, data) {
    const ascension = gameState.ascension;
    if (!ascension.active) return;
    
    const player = resolvePlayerFromSocket(gameState, socket);
    if (!player) return;
    
    const pp = ascension.playerProgress[player.playerId];
    if (!pp || pp.validated) return;
    
    const floorIndex = pp.floor;
    const floorData = ascension.syncEpreuves
        ? ascension.floorData[floorIndex]
        : (pp.personalFloorData?.[floorIndex] || ascension.floorData[floorIndex]);
    
    if (!floorData || floorData.type !== 'intruder') return;
    if (!data || !data.characterId) return;
    if (pp.bloqueJusqua && Date.now() < pp.bloqueJusqua) return;
    
    const characterId = data.characterId;
    const targetSet = new Set(floorData.targetIds);
    const isCorrect = targetSet.has(characterId);
    
    // Init le tracking pour ce joueur sur cet étage si pas déjà fait
    if (!pp.intruderFound) pp.intruderFound = new Set();
    
    // Si déjà trouvé, on ignore (mais on confirme au client comme déjà correct)
    if (pp.intruderFound.has(characterId)) {
        socket.emit('ascension-intruder-result', {
            correct: true,
            characterId,
            foundCount: pp.intruderFound.size,
            totalTargets: floorData.totalTargets,
            alreadyFound: true,
        });
        return;
    }
    
    if (isCorrect) {
        pp.intruderFound.add(characterId);
        const foundCount = pp.intruderFound.size;
        const totalTargets = floorData.totalTargets;
        
        socket.emit('ascension-intruder-result', {
            correct: true,
            characterId,
            foundCount,
            totalTargets,
        });
        
        // Tous les targets trouvés → valide l'étage et avance
        if (foundCount === totalTargets) {
            console.log(`🏔️ ✅ ${player.username} valide étage Intruder ${floorIndex + 1} (variant: ${floorData.variant})`);
            socket.emit('ascension-answer-result', { correct: true, floor: pp.floor + 1 });
            // Reset du tracking pour le prochain étage
            pp.intruderFound = null;
            advancePlayerToNextFloor(gameState, io, player.playerId, true);
        }
    } else {
        // Mauvaise carte : la grille se ferme deux secondes
        pp.bloqueJusqua = Date.now() + PENALITE_MS;
        socket.emit('ascension-intruder-result', {
            correct: false,
            bloqueJusqua: pp.bloqueJusqua,
            characterId,
            foundCount: pp.intruderFound.size,
            totalTargets: floorData.totalTargets,
        });
    }
}

module.exports = {
    createAscensionState,
    startAscensionGame,
    resetAscensionState,
    solutionEtage,
    quitterAscension,
    registerAscensionSocketHandlers,
    getAscensionStateForClient,

    // Exposes pour la suite de test : ce sont des fonctions pures du fichier
    // de donnees, elles s exercent sans serveur ni socket.
    _interne: {
        GAME_TYPES,
        MATCH_SUBTYPES,
        OEIL_VARIANTES,
        generateFloorSequence,
        generateFloorData,
        construireSacScramble,
        generateMatchData,
        getFloorDataForClient,
        getFloorAnswers,
        validateAnswer,
        relireUnEtage,
        relireLaTour,
    },
};