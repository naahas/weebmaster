// ════════════════════════════════════════════════════════════════════
// 🌊 LE SOCLE ANILIST — le catalogue, sa normalisation et ses index.
// ════════════════════════════════════════════════════════════════════
// Il ne connaît aucun mode de jeu. Dive s'en sert le premier, mais il est
// écrit pour les suivants : tout ce qui est propre à une règle (paliers,
// mètres, souffle) vit dans `server-dive.js`, pas ici.
//
// Source : `anilistdata.json`, 21 Mo, fabriqué par `build-deepcut.js`
// (hors dépôt, chez Adem, dans Documents/ShonenMaster/data) à partir des
// exports AniList complets.
//
// ⚠️ IL N'Y A PLUS AUCUN SEUIL, depuis le 3 décembre 2026 : le fichier est
// construit par `node build-deepcut.js <sortie> 0 0`, et il porte
// 171 859 personnages, 18 218 animes, 97 476 mangas, 17 220 séries.
// Avant, trois seuils taillaient dedans — 1 favori minimum pour un
// personnage, 1 000 de popularité pour un manga — et ils écartaient
// 83 232 personnages et 86 369 mangas.
//
// ⚠️ CE QUI A RENDU L'OUVERTURE POSSIBLE, ce ne sont pas les seuils qui
// étaient inutiles : c'est qu'on a remplacé l'EXCLUSION par un PRIX. Les
// seuils protégeaient un vrai danger — un personnage sans favori n'a pas
// de rareté mesurable, donc `palierParFavoris` lui rendait 6, le palier le
// plus cher, et vingt noms appris par cœur battaient quelqu'un qui connaît
// les œuvres. La réponse est plus bas, en deux règles jumelles :
// `plafondFavoris` et `cotable`. Ce qu'on ne sait pas coter est payé au
// plancher — citable, jamais rentable.
//
// ⚠️ ET LE RÉSULTAT EST MESURÉ, pas espéré : à l'ouverture, le nombre de
// personnages payés 900 ou 1 700 m est resté EXACTEMENT celui d'avant,
// 26 920. Naruto est passé de 420 à 586 réponses acceptées en gardant ses
// 353 chères. Les questions jouables en normal sont restées 124 : tout ce
// qui est entré est entré en « hors jeu », parce que `connus` ne compte
// que les favoris et que les nouveaux n'en ont pas. Plus de choses à dire,
// autant à farmer, même difficulté.
//
// ⚠️ LE FICHIER EST VERSIONNÉ, ET C'EST UN CHOIX. On ne commite pas un
// fichier généré d'ordinaire — on commite le script qui le fabrique. Mais
// `build-deepcut.js` vit hors du dépôt : sans la photo dans git, Heroku
// déploie un serveur où `charger()` ne trouve rien, `estPret()` reste faux
// et Dive refuse de démarrer, en annonçant « les données ne sont pas
// encore prêtes ». Le coût réel est de 7,9 Mo compressés par version, dans
// un dépôt qui en pèse 575 : un et demi pour cent.
//
// ⚠️ ON LA REPREND TOUS LES TROIS OU QUATRE MOIS — décidé avec Adem le
// 3 décembre 2026. Pas par hygiène : une saison d'animes qui sort n'existe
// pas dans une vieille photo et ses personnages sont refusés comme
// « introuvables » ; et surtout la popularité DÉRIVE, or c'est elle le
// barème. Un personnage qui explose en janvier resterait coté rare et
// rapporterait 1 700 m à ceux qui le citent alors que tout le monde le
// connaît. Le champ `at` du JSON porte la date de la photo.
//
// ⚠️ LE CHARGEMENT EST PARESSEUX, et depuis l'ouverture ce n'est plus un
// confort mais une nécessité : le catalogue complet pèse 233 Mo de tas et
// porte le processus à 294 Mo de RSS (mesuré, pas estimé), pour 2,3 s de
// travail, plus 0,4 s pour fabriquer les 966 questions. Un serveur où
// personne ne lance de partie qui s'en sert n'a aucune raison de porter
// ça. On appelle donc `charger()` à la création du premier salon qui en a
// besoin.
//
// ⚠️ ET C'EST LE CHIFFRE À SURVEILLER EN PRODUCTION : un dyno Heroku
// standard-1x plafonne à 512 Mo, au-delà desquels il swappe (R14) et tout
// ralentit visiblement. 294 Mo laissent de la marge pour les six autres
// modes, mais pas énormément. Si un jour ça coince, la sortie n'est pas de
// retailler le catalogue — c'est de passer le dyno à 1 Go.

const fs = require('fs');
const path = require('path');

const FICHIER = path.join(__dirname, 'anilistdata.json');

// ── Normalisation ───────────────────────────────────────────────────
// Reprise telle quelle du prototype, et il ne faut pas y toucher à la
// légère : les trois `replace` de la fin absorbent les romanisations
// concurrentes (Katekyou = Katekyo, Gokuu = Goku, Shippuuden = Shippuden).
// Sans eux, la moitié des titres japonais se valident dans une graphie et
// se refusent dans l'autre.
function norm(s) {
    return String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/ou/g, 'o')
        .replace(/uu/g, 'u')
        .replace(/oo/g, 'o');
}

// Distance de Levenshtein, en n'gardant que deux lignes de la matrice.
// Sert à pardonner une faute de frappe, jamais à deviner une réponse : le
// seuil est appliqué par l'appelant, pas ici.
function lev(a, b) {
    let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const cour = [i];
        for (let j = 1; j <= b.length; j++) {
            cour[j] = Math.min(
                prec[j] + 1,
                cour[j - 1] + 1,
                prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
        }
        prec = cour;
    }
    return prec[b.length];
}

// ── Les noms français qu'AniList ignore ─────────────────────────────
// ⚠️ CETTE TABLE EST UNE SÉCURITÉ, PAS UN CONFORT. Mesuré le 2 déc. 2026 :
// sans elle, « sangoku » ne tombe pas dans le vide, il tombe sur un figurant
// réel — « Taichi Sangoku », 13 favoris — donc classé au palier le plus rare.
// Le joueur qui tape le nom français le plus évident de France encaisserait
// 1 700 m. Chaque entrée ajoutée ici ferme un trou de ce genre.
//
// La clé est la graphie française normalisée ; la valeur, un nom que l'index
// AniList connaît déjà. Les alias que l'export porte DÉJÀ (« Freezer » est
// dans AniList) n'ont rien à faire ici.
const ALIAS_FR = {
    // ⚠️ LES CLÉS SONT DÉJÀ NORMALISÉES — pas d'accent, pas d'espace, pas
    // de majuscule : elles sont comparées telles quelles au texte normalisé
    // du joueur. Une clé « sasuké » ne serait jamais atteinte.
    //
    // Les fautes de frappe très courantes sur des noms courts. Depuis que
    // la tolérance est redescendue à cinq lettres, « zorro » se rattraperait
    // tout seul — mais il reste écrit ici, et les suivants aussi : un alias
    // nommé ne se trompe jamais de personnage, une distance d'édition si.
    // C'est aussi lui qui dit à `dejaUnNomDuCatalogue` que « zorro » et Zoro
    // sont la même personne, donc qu'il n'y a rien à refuser.
    zorro: 'Zoro',
    //
    sangoku: 'Son Goku',
    sangohan: 'Son Gohan',
    sangoten: 'Son Goten',
    tortuegeniale: 'Muten Roshi',
    kamesennin: 'Muten Roshi',
    petitcoeur: 'Piccolo',
    tenshinhan: 'Tenshinhan',
    krilin: 'Kuririn',
    // Les cyborgs, dans la graphie de la VF (« C-17 »). AniList ne connaît
    // que « Jinzouningen 17-gou » et « Android 17 » : « c17 » tombait dans
    // le vide sur « Cite un personnage de Dragon Ball Z » (9 déc. 2026).
    // « Cyborg 17 » est l'autre nom français courant.
    c8: 'Android 8', cyborg8: 'Android 8',
    c13: 'Android 13', cyborg13: 'Android 13',
    c14: 'Android 14', cyborg14: 'Android 14',
    c15: 'Android 15', cyborg15: 'Android 15',
    c16: 'Android 16', cyborg16: 'Android 16',
    c17: 'Android 17', cyborg17: 'Android 17',
    c18: 'Android 18', cyborg18: 'Android 18',
    c19: 'Android 19', cyborg19: 'Android 19',
    c20: 'Android 20', cyborg20: 'Android 20',
    c21: 'Android 21', cyborg21: 'Android 21',
    livai: 'Levi',
    livaii: 'Levi',
    hansi: 'Hange Zoe',
    olivietom: 'Captain Tsubasa',
    nickylarson: 'City Hunter',
    kenlesurvivant: 'Hokuto no Ken',
    lattaquedestitans: 'Attack on Titan',
    leschevaliersduzodiaque: 'Saint Seiya',
};

// ── Les titres qu'on peut abréger d'un mot ──────────────────────────
// ⚠️ UNE TABLE À LA MAIN, ET C'EST UNE DÉCISION PRISE CONTRE L'AUTOMATIQUE.
//
// Adem, le 2 décembre 2026 : « on peut juste dire Kabaneri, mais Shingeki
// c'est bof, il y a Shingeki no Bahamut ». J'ai cherché un critère qui
// sépare les deux tout seul, et il n'y en a pas. Mesuré sur le catalogue
// entier — nombre de titres contenant le mot :
//     kabaneri 6 · bahamut 7 · frieren 8 · jujutsu 16 · naruto 45
// « Kabaneri » (explicite) et « Bahamut » (ambigu) sont à un titre d'écart,
// et « Naruto », le cas le plus évident qui soit, en compte quarante-cinq.
// Aucun seuil ne passe entre les deux. Un découpage automatique du premier
// mot a donc été retiré : il acceptait « Dragon » (254 titres) et « Hero »
// (342).
//
// ⚠️ LES ABRÉVIATIONS N'ONT RIEN À FAIRE ICI : AniList les livre déjà en
// synonymes. Vérifié — mha, snk, aot, jjk, hxh, fma, opm, sao, kny, bnha et
// csm tombent tous sur la bonne œuvre sans qu'on écrive une ligne.
//
// Clé : le mot normalisé que le joueur tape. Valeur : le titre exact tel
// qu'AniList l'écrit. À étoffer au fil des parties — c'est fait pour.
const RACCOURCIS = {
    kabaneri: 'Kabaneri of the Iron Fortress',
    frieren: 'Frieren: Beyond Journey’s End',
    dorohedoro: 'Dorohedoro',
    vinland: 'Vinland Saga',
    mushoku: 'Mushoku Tensei: Jobless Reincarnation',
    steins: 'Steins;Gate',
    evangelion: 'Neon Genesis Evangelion',
    haikyu: 'HAIKYU!!',
    gintama: 'Gintama',
    berserk: 'Berserk',
    chainsaw: 'Chainsaw Man',
    jujutsu: 'JUJUTSU KAISEN',
    bleach: 'Bleach',
    naruto: 'Naruto',
    // L'ordre japonais du nom, qu'AniList ne donne jamais seul (18 déc. 2026).
    kamonohashiron: "Ron Kamonohashi's Forbidden Deductions",
    // ⚠️ CEUX-CI REPRENNENT UN TITRE VOLÉ, ajoutés le 3 décembre 2026 après
    // qu'Adem a tapé « demon slayer » et s'est vu créditer « Onigiri ». Voir
    // `repererLesVols` : la détection RETIRE la clé au petit, elle ne la
    // donne à personne. C'est ici, et seulement ici, qu'on dit à qui elle
    // revient — et on ne le dit que pour les noms qui ne désignent qu'une
    // œuvre. « attack », « princess », « samurai » ou « psycho » restent
    // sans propriétaire : ce sont des mots, pas des titres.
    demonslayer: 'Demon Slayer: Kimetsu no Yaiba',
    myhero: 'My Hero Academia',
    kuroko: 'Kuroko’s Basketball',
    kaguya: 'Kaguya-sama: Love is War',
    digimon: 'Digimon: Digital Monsters',
    lovelive: 'Love Live! School Idol Project',
    sakamoto: 'SAKAMOTO DAYS',
    tonikawa: 'TONIKAWA: Over The Moon For You',
    akudama: 'Akudama Drive',
    inazuma: 'Inazuma Eleven',
    eureka: 'Eureka Seven',
    azumanga: 'Azumanga Daioh',
    michiko: 'Michiko & Hatchin',
    seitokai: 'Seitokai Yakuindomo',
    maquia: 'Maquia: When the Promised Flower Blooms',
    oresuki: 'ORESUKI: Are you the only one who loves me?',
    majikoi: 'Majikoi: Oh! Samurai Girls',
    rosario: 'Rosario + Vampire',
    // ⚠️ CES TROIS-LÀ SONT LE NOM USUEL D'UNE SÉRIE À SAISONS, et personne
    // ne tape le sous-titre. Ils étaient déjà cassés avant la détection des
    // vols : « kaguya sama » tombait sur un homonyme minuscule. Repérés en
    // essayant cinquante titres tels que les joueurs les écrivent.
    kaguyasama: 'Kaguya-sama: Love is War',
    mobpsycho: 'Mob Psycho 100',
    codegeass: 'Code Geass: Lelouch of the Rebellion',
    // ⚠️ AniList donne « opm » à la saison 1 seulement (« opm2 », « opm3 »
    // aux suivantes), et rien au webcomic de 2009. Demandé par Adem le
    // 6 déc. 2026.
    opm: 'One-Punch Man',
    // Personne ne tape « Serial Experiments » : la serie s appelle Lain (Adem, 18 dec. 2026).
    lain: 'Serial Experiments Lain',
};

// ── Le titre qu'on AFFICHE ──────────────────────────────────────────
// ⚠️ DEMANDÉ PAR ADEM LE 5 DÉCEMBRE 2026, devant « (Attack on Titan Season 3,
// My Hero Academia Season 3) » en exemples : on montre la série, pas la
// saison, et le titre français quand la France en a un.
//
// ⚠️ ÇA NE TOUCHE QUE L'AFFICHAGE ET LES CLÉS EN PLUS. Le titre AniList reste
// dans `titre`, et c'est lui que juge `estFrontiere`.
//
// La table est écrite À LA MAIN et ne contient que des titres VRAIMENT
// employés en France. Aucune source n'en donne automatiquement : AniList
// mélange toutes les langues dans ses alias, MAL n'a pas de champ français.
// Beaucoup de séries gardent leur titre anglais ou japonais en France
// (Demon Slayer, Jujutsu Kaisen…) : elles n'ont rien à faire ici.
// Clé : le titre AniList SANS SAISON, tel quel (il est normalisé au chargement).
const TITRES_FR_BRUT = {
    // Ghibli et les films
    'Spirited Away': 'Le Voyage de Chihiro',
    'Howl‘s Moving Castle': 'Le Château ambulant',
    'Princess Mononoke': 'Princesse Mononoké',
    'My Neighbor Totoro': 'Mon voisin Totoro',
    "Kiki's Delivery Service": 'Kiki la petite sorcière',
    'Castle in the Sky': 'Le Château dans le ciel',
    'Grave of the Fireflies': 'Le Tombeau des lucioles',
    'Ponyo': 'Ponyo sur la falaise',
    'The Wind Rises': 'Le vent se lève',
    'Whisper of the Heart': "Si tu tends l'oreille",
    'The Cat Returns': 'Le Royaume des chats',
    'When Marnie Was There': 'Souvenirs de Marnie',
    'The Secret World of Arrietty': 'Arrietty, le petit monde des chapardeurs',
    'The Tale of The Princess Kaguya': 'Le Conte de la princesse Kaguya',
    'The Boy and the Heron': 'Le Garçon et le Héron',
    'From Up on Poppy Hill': 'La Colline aux coquelicots',
    'Tales from Earthsea': 'Les Contes de Terremer',
    'Only Yesterday': 'Souvenirs goutte à goutte',
    'Pom Poko': 'Pompoko',
    'Nausicaä of the Valley of the Wind': 'Nausicaä de la Vallée du Vent',
    'Wolf Children': 'Les Enfants loups, Ame et Yuki',
    'The Girl Who Leapt Through Time': 'La Traversée du temps',
    'The Boy and the Beast': 'Le Garçon et la Bête',
    'Mirai': 'Miraï, ma petite sœur',
    'Weathering With You': 'Les Enfants du temps',
    'I Want to Eat Your Pancreas': 'Je veux manger ton pancréas',
    'Children of the Sea': 'Les Enfants de la mer',
    // Les séries
    'Attack on Titan': "L'Attaque des Titans",
    'Detective Conan': 'Détective Conan',
    'Cells at Work!': 'Les Brigades immunitaires',
    'That Time I Got Reincarnated as a Slime': 'Moi, quand je me réincarne en Slime',
    'The Apothecary Diaries': "Les Carnets de l'apothicaire",
    'Witch Hat Atelier': "L'Atelier des sorciers",
    'Land of the Lustrous': "L'Ère des cristaux",
    'Blade of the Immortal': "L'Habitant de l'infini",
    'The Melancholy of Haruhi Suzumiya': 'La Mélancolie de Haruhi Suzumiya',
    'The Prince of Tennis': 'Prince du Tennis',
    'Record of Lodoss War': 'Les Chroniques de la guerre de Lodoss',
    // Le Club Dorothée et les classiques de la télé
    'Saint Seiya: Knights of the Zodiac': 'Les Chevaliers du Zodiaque',
    'Fist of the North Star': 'Ken le Survivant',
    'City Hunter': 'Nicky Larson',
    'Captain Tsubasa': 'Olive et Tom',
    'Captain Harlock Space Pirate': 'Albator',
    'UFO Robo Grendizer': 'Goldorak',
    'Captain Future': 'Capitaine Flam',
    'The Mysterious Cities of Gold': "Les Mystérieuses Cités d'or",
    'Maison Ikkoku': "Juliette je t'aime",
    'Kimagure Orange Road': 'Max et Compagnie',
    'High School! Kimengumi': 'Le Collège fou fou fou',
    'Urusei Yatsura': 'Lamu',
    'Lady Oscar: The Rose of Versailles': 'Lady Oscar',
    'The Rose of Versailles': 'Lady Oscar',
    'Attack No.1': 'Les Attaquantes',
    'Astro Boy': 'Astro, le petit robot',
    'Jungle Emperor Leo': 'Le Roi Léo',
    'Princess Knight': 'Princesse Saphir',
    'Heidi, Girl of the Alps': 'Heidi',
    'Fairy Princess Minky Momo': 'Gigi',
    'Magical Angel Creamy Mami': 'Creamy, merveilleuse Creamy',
    'Ulysses 31': 'Ulysse 31',
    '3000 Leagues in Search of Mother': 'Marco',
};

// Le titre sans sa saison. Prudent : on ne coupe que ce qui est sans
// ambiguïté une saison, une partie ou une année entre parenthèses — jamais
// un chiffre romain (« Lupin III » n'est pas une troisième saison).
function sansSaison(titre) {
    const avant = String(titre || '');
    const s = avant
        .replace(/\s*\((TV|\d{4})\)/gi, '')
        .replace(/[\s:\-–]*(The )?Final Season\b.*$/i, '')
        .replace(/[\s:\-–]*(Seasons? \d+|\d+(st|nd|rd|th) Season)\b.*$/i, '')
        .replace(/[\s:\-–]*(Part|Cour) \d+\s*$/i, '')
        .trim();
    return s || avant;
}

let TITRES_FR = null;
function titreAffiche(titre) {
    if (!TITRES_FR) {
        TITRES_FR = new Map();
        for (const [k, v] of Object.entries(TITRES_FR_BRUT)) TITRES_FR.set(norm(k), v);
    }
    const court = sansSaison(titre);
    return TITRES_FR.get(norm(court)) || TITRES_FR.get(norm(titre)) || court;
}

// ── Les franchises ──────────────────────────────────────────────────
// Clés normalisées qui valent « la plus aimée des œuvres de la liste dont le
// titre commence par ce mot ». Voir `correspondre`. À étoffer comme
// `RACCOURCIS` : un nom n'entre ici que s'il ouvre TOUS les titres de sa
// franchise et ne désigne rien d'autre.
const FRANCHISES = new Set(['fate', 'jojo']);

// ── Les titres volés ────────────────────────────────────────────────
// ⚠️ UN VRAI BUG, TROUVÉ EN JOUANT le 3 décembre 2026 : Adem répond
// « demon slayer » à une question sur les démons, et le jeu lui compte
// « Onigiri ». Ce n'était ni la tolérance aux fautes ni un hasard —
// AniList donne littéralement « Demon Slayer » comme titre anglais d'un
// ONA de 2016 appelé Onigiri, et Kimetsu no Yaiba, lui, est enregistré
// sous « Demon Slayer: Kimetsu no Yaiba ». La clé courte n'appartenait
// donc qu'au petit, sans la moindre ambiguïté à arbitrer.
//
// ⚠️ ET CE N'ÉTAIT PAS UN CAS ISOLÉ : 188 clés sont dans ce cas. « attack »
// rendait « Attack!! » (88 de popularité) et non Attack on Titan, « kuroko »
// rendait « KUROKO » et non Kuroko's Basketball, « kaguya », « goblin »,
// « rascal », « digimon », « sakamoto », « assassin »… à chaque fois une
// œuvre minuscule qui porte, en entier, le nom usuel d'un monument.
//
// La règle : si une œuvre au moins vingt fois plus connue a un titre qui
// COMMENCE par cette clé et continue, la clé est retirée au petit — et
// elle n'est donnée à personne. C'est voulu : « princess » ne désigne pas
// Princess Mononoke, « samurai » ne désigne pas Samurai Champloo, et les
// attribuer serait refaire le même bug dans l'autre sens. Seul `RACCOURCIS`
// nomme, à la main, les clés qui ne désignent vraiment qu'une œuvre.
const VOL_RATIO = 20;         // combien de fois plus connu il faut être
const VOL_MIN = 6;            // en dessous de six lettres, on ne touche à rien
const VOL_POPULAIRE = 50000;  // qui est assez connu pour se faire voler son nom
let CLEFS_VOLEES = new Set();

function repererLesVols() {
    CLEFS_VOLEES = new Set();
    // Tous les préfixes des titres connus, avec la popularité du plus connu
    // qui les porte. `OEUVRES` est triée, donc on s'arrête au premier petit.
    const prefixes = new Map();
    for (const o of OEUVRES) {
        const pop = o[2] || 0;
        if (pop < VOL_POPULAIRE) break;
        const t = norm(o[0]);
        for (let L = VOL_MIN; L < t.length; L++) {
            const p = t.slice(0, L);
            const d = prefixes.get(p);
            if (d === undefined || pop > d) prefixes.set(p, pop);
        }
    }
    // ⚠️ ON JUGE LA CLÉ SUR SON DÉTENTEUR LE PLUS CONNU, pas sur chacun de
    // ses détenteurs — et c'est une correction, pas un détail. Au premier
    // jet, il suffisait qu'un doujin obscur porte « my hero academia » pour
    // que la clé soit bannie À TOUT LE MONDE, My Hero Academia comprise :
    // taper le titre exact du quatrième anime le plus populaire du
    // catalogue rendait « réponse inconnue ».
    const tenue = new Map();
    for (const o of OEUVRES) {
        const pop = o[2] || 0;
        for (const n of [o[0], ...(o[1] || [])]) {
            const k = norm(n);
            if (!k || k.length < VOL_MIN) continue;
            const d = tenue.get(k);
            if (d === undefined || pop > d) tenue.set(k, pop);
        }
    }
    for (const [k, pop] of tenue) {
        const grand = prefixes.get(k);
        if (grand !== undefined && grand >= pop * VOL_RATIO) CLEFS_VOLEES.add(k);
    }
}
const estVolee = (clef) => CLEFS_VOLEES.has(clef);

// Index inverse, construit une fois : titre normalisé -> mots acceptés.
let parTitre = null;
function raccourcisDe(titre) {
    if (!parTitre) {
        parTitre = new Map();
        for (const [mot, cible] of Object.entries(RACCOURCIS)) {
            const k = norm(cible);
            if (!parTitre.has(k)) parTitre.set(k, []);
            parTitre.get(k).push(mot);
        }
    }
    // ⚠️ ET SES SAISONS AUSSI (6 déc. 2026) : « opm » ne passait pas sur
    // « One-Punch Man Season 2 », qu'AniList ne connaît que sous « opm2 ».
    // Une question par année de sortie tombe justement sur une saison.
    return parTitre.get(norm(titre)) || parTitre.get(norm(sansSaison(titre))) || null;
}

// ── État du module ──────────────────────────────────────────────────
let base = null;          // le JSON brut
let idxPersos = null;     // clé normalisée -> indice dans base.c
let idxOeuvres = null;    // clé normalisée -> indice dans OEUVRES
let OEUVRES = null;       // animes et mangas confondus, triés par popularité
let chargement = null;    // la promesse en cours, pour ne charger qu'une fois

function estPret() {
    return base !== null;
}

// ⚠️ « LE PLUS AIMÉ GAGNE », ET C'EST LA RÈGLE CENTRALE DE TOUT LE SOCLE.
// Elle a l'air anodine ; elle a pris trois essais. Les deux règles plus
// savantes essayées avant donnaient des résultats absurdes :
//   · « un prénom seul ne compte que s'il est unique » (celle du prototype)
//     rendait « Itachi » à The Minotaur, 7 favoris, parce qu'Itachi Uchiha
//     est indexé sous son nom complet et que son prénom était jugé ambigu ;
//   · « le nom complet l'emporte » rendait « Goku » à un figurant qui
//     s'appelle exactement Goku, devant Son Goku.
// Le plus aimé gagne, sans exception, et tout rentre dans l'ordre. Elle ne
// coûte rien non plus : `base.c` arrive déjà trié par favoris décroissants,
// donc il suffit de ne JAMAIS réécrire une clé déjà posée.
//
// Ce qu'on perd, assumé : un figurant qui porterait exactement le nom d'une
// vedette devient inatteignable. Personne ne le cherchait.
function indexer() {
    idxPersos = new Map();
    base.c.forEach((p, i) => {
        const poser = (n) => {
            const k = norm(n);
            if (k && !idxPersos.has(k)) idxPersos.set(k, i);
        };
        poser(p[0]);
        (p[1] || []).forEach(poser);
        if (p[2]) poser(p[2]);
        if (p[3]) poser(p[3]);
        // « Gokudera Hayato » vaut « Hayato Gokudera » : l'ordre occidental
        // et l'ordre japonais sont tous les deux employés par les joueurs.
        const mots = String(p[0] || '').trim().split(/\s+/);
        if (mots.length > 1) poser(mots.slice().reverse().join(' '));
    });

    // Les noms français, posés APRÈS coup et en écrasant : c'est tout
    // l'intérêt. « sangoku » pointe déjà sur un figurant à ce stade.
    for (const [clef, cible] of Object.entries(ALIAS_FR)) {
        const i = idxPersos.get(norm(cible));
        if (i !== undefined) idxPersos.set(clef, i);
    }

    OEUVRES = [...base.a, ...base.m].sort((x, y) => (y[2] || 0) - (x[2] || 0));
    repererLesVols();
    idxOeuvres = new Map();
    OEUVRES.forEach((o, i) => {
        [o[0], ...(o[1] || [])].forEach((n) => {
            const k = norm(n);
            // ⚠️ Une clé volée n'est posée par PERSONNE — voir `repererLesVols`.
            if (k && !CLEFS_VOLEES.has(k) && !idxOeuvres.has(k)) idxOeuvres.set(k, i);
        });
    });
    // ⚠️ ET LES RACCOURCIS NOMMÉS LA REPRENNENT, en écrasant : c'est le seul
    // endroit où l'on décide qu'un mot court désigne une œuvre précise.
    // L'avertissement n'est pas décoratif — un titre mal recopié ici échoue
    // en silence, et on ne s'en aperçoit qu'en jouant.
    for (const [mot, cible] of Object.entries(RACCOURCIS)) {
        const i = idxOeuvres.get(norm(cible));
        if (i === undefined) console.warn(`⚠️ RACCOURCIS : « ${cible} » introuvable (clé « ${mot} »)`);
        else idxOeuvres.set(mot, i);
    }
    for (const [clef, cible] of Object.entries(ALIAS_FR)) {
        const i = idxOeuvres.get(norm(cible));
        if (i !== undefined && !idxPersos.has(clef)) idxOeuvres.set(clef, i);
    }
    // Les titres français affichés sont aussi des noms du catalogue : sans
    // ça, « le voyage de chihiro » tapé ailleurs ne serait le titre de rien.
    for (const [titre, fr] of Object.entries(TITRES_FR_BRUT)) {
        const i = idxOeuvres.get(norm(titre));
        if (i === undefined) console.warn(`⚠️ TITRES_FR : « ${titre} » introuvable`);
        else if (!idxOeuvres.has(norm(fr))) idxOeuvres.set(norm(fr), i);
    }
}

// Charge et indexe. Idempotent, et sûr si deux salons démarrent ensemble :
// la promesse est mémorisée, le travail n'a lieu qu'une fois.
function charger() {
    if (base) return Promise.resolve(true);
    if (chargement) return chargement;
    chargement = fs.promises.readFile(FICHIER, 'utf8')
        .then((txt) => {
            const t0 = Date.now();
            base = JSON.parse(txt);
            indexer();
            console.log(`🌊 Socle AniList : ${base.c.length} persos · ${base.a.length} animes · `
                + `${base.m.length} mangas · ${base.sr.length} series · `
                + `${idxPersos.size} clefs (${Date.now() - t0} ms)`);
            return true;
        })
        .catch((e) => {
            // ⚠️ On n'abat pas le serveur : les six autres modes n'en ont pas
            // besoin. C'est l'ouverture d'un salon Dive qui devra refuser.
            console.error(`⚠️ Socle AniList indisponible (${FICHIER}) :`, e.message);
            chargement = null;
            return false;
        });
    return chargement;
}

// ── Accès ───────────────────────────────────────────────────────────
const persoAt = (i) => {
    const p = base.c[i];
    return p && { i, nom: p[0], alias: p[1] || [], prenom: p[2], famille: p[3],
                  favoris: p[4] || 0, genre: p[5], series: p[6] || [] };
};
const oeuvreAt = (i) => {
    const o = OEUVRES[i];
    return o && { i, titre: o[0], alias: o[1] || [], popularite: o[2] || 0,
                  annee: o[3], format: o[4], genres: o[5] || [], tags: o[6] || [], studios: o[7] || [] };
};

function trouverPerso(texte) {
    const k = norm(texte);
    if (!k) return null;
    const i = idxPersos.get(k);
    return i === undefined ? null : persoAt(i);
}

function trouverOeuvre(texte) {
    const k = norm(texte);
    if (!k) return null;
    const i = idxOeuvres.get(k);
    return i === undefined ? null : oeuvreAt(i);
}

// ── Rareté ──────────────────────────────────────────────────────────
// Deux échelles, et ce n'est pas un oubli : pour les PERSONNAGES les favoris
// s'étalent sur quatre ordres de grandeur, le log donne donc une courbe
// juste ; pour les ŒUVRES la popularité est bien trop resserrée en haut de
// tableau, et seul le rang en percentile sépare quelque chose.
// ── ⚠️ L'ÉCHELLE A CENT CRANS, ET AUCUN PRIX NE BOUGE ───────────────
// Demandé par Adem le 4 décembre 2026 : « permettre de donner des nombres de
// 1 à 100 dans saisie dive ». Huit crans pour trier soixante-quatre épéistes,
// c'est trop grossier — il range à la main et il lui faut de la place.
//
// ⚠️ ON INTERCALE, ON N'ÉTEND PAS. Ajouter des crans AU-DESSUS de 5 000 m
// était exclu : la fosse la plus profonde du monde est à 9 500 m, donc une
// seule réponse enverrait déjà à mi-chemin et deux toucheraient le fond. Ce
// qu'il demande, c'est de la FINESSE DE CLASSEMENT, pas des récompenses plus
// grosses. Les deux bornes ne bougent donc pas : 1 vaut 25 m, 100 vaut 5 000.
//
// ⚠️ ET LES HUIT ANCIENS CRANS SURVIVENT, AUX MÊMES MÈTRES, aux positions
// ci-dessous. C'est ce qui rend la bascule sûre : tout ce qui était écrit en
// 1..8 — les listes à la main d'Adem, les quatre plafonds, les deux échelles
// de rareté — se traduit par cette table, et le catalogue entier garde
// exactement le prix qu'il avait. Vérifiable, et vérifié.
//
// ⚠️ LA COURBE S'INTERPOLE ENTRE LES ANCRES, elle ne se recalcule pas. Une
// formule géométrique continue de 25 à 5 000 passait à 2 928 m là où l'ancien
// palier 7 valait 3 000 : propre sur le papier, mais c'est un catalogue qui
// change de prix en silence. On remplit donc segment par segment, et les huit
// ancres tombent juste par construction.
const ANCIENS = [0, 1, 23, 40, 55, 68, 80, 90, 100];
const ANCIENS_METRES = [0, 25, 80, 200, 450, 900, 1700, 3000, 5000];
const PALIER_MAX = 100;

const PALIERS = (() => {
    const t = new Array(PALIER_MAX + 1).fill(0);
    for (let k = 1; k < ANCIENS.length; k++) {
        const p0 = ANCIENS[k - 1] || 1, p1 = ANCIENS[k];
        const m0 = ANCIENS_METRES[k - 1] || 25, m1 = ANCIENS_METRES[k];
        for (let p = p0; p <= p1; p++) {
            const f = p1 === p0 ? 1 : (p - p0) / (p1 - p0);
            // Géométrique, comme l'échelle d'origine : chaque cran multiplie,
            // il n'ajoute pas. Arrondi à cinq mètres — un mètre près n'a
            // aucun sens à l'écran, et des prix ronds se relisent.
            t[p] = Math.round(m0 * Math.pow(m1 / m0, f) / 5) * 5;
        }
    }
    t[1] = 25;
    return t;
})();

// Traduit un palier de l'ancienne échelle (1..8) vers la neuve.
const depuisHuit = (p) => ANCIENS[Math.max(1, Math.min(8, p | 0))] || 1;

// Dans quelle des huit bandes d'origine tombe un palier ? C'est ce qui donne
// sa couleur et son mot : on garde HUIT noms pour cent crans, parce que cent
// adjectifs de rareté n'existent pas et que le joueur lit une bande, pas un
// numéro.
function bandeDePalier(p) {
    const n = Math.max(1, Math.min(PALIER_MAX, p | 0));
    for (let k = 1; k < ANCIENS.length; k++) if (n <= ANCIENS[k]) return k;
    return ANCIENS.length - 1;
}

function palierParFavoris(favoris, max) {
    const r = Math.log((favoris || 0) + 1) / Math.log((max || 1) + 1);
    return depuisHuit(r >= 0.86 ? 1 : r >= 0.74 ? 2 : r >= 0.62 ? 3
        : r >= 0.5 ? 4 : r >= 0.36 ? 5 : 6);
}
// ── ⚠️ LES ŒUVRES SE COTENT PAR ÉCART AU PLUS CONNU, PLUS PAR CENTILE ──
// Signalé par Adem le 8 déc. 2026 : « Hanebado » sur « anime de sport »
// rapportait 86 m. Le centile ne mesurait pas la rareté mais la LONGUEUR de
// la liste : sur 3 381 œuvres de sport, Hanebado est 68e en popularité,
// donc dans les 4 premiers pour cent — « connu », selon le centile. Or il
// compte 49 561 suiveurs AniList contre 596 290 pour Haikyu : douze fois
// moins. C'est cet écart que le joueur sent, pas le rang.
//
// On mesure donc l'écart en ordres de grandeur avec la tête de la liste :
// x = log10(tête / œuvre). Chaque ordre vaut ECART_PENTE bandes de
// l'ancienne échelle (25 m, 80, 200, 450, 900, 1 700), interpolées sur les
// cent crans. La bande 6 (1 700 m) reste le maximum, comme avant ; le
// plafond de notoriété GLOBALE (`plafondOeuvre`) s'applique toujours
// par-dessus — une œuvre obscure dans l'absolu reste payée bas.
// Repères sur « sport » : Haikyu 25 m, Ping Pong (×4,7) ~210 m,
// Ahiru no Sora (×9,8) ~470 m, Hanebado (×12) ~600 m.
const ECART_PENTE = 3.15;
function palierParEcart(popularite, tete) {
    const p = Math.max(1, popularite || 0), t = Math.max(p, tete || 0);
    const s = Math.min(6, 1 + Math.log10(t / p) * ECART_PENTE);
    const k = Math.floor(s), f = s - k;
    if (k >= 6) return ANCIENS[6];
    return Math.max(1, Math.round(ANCIENS[k] + f * (ANCIENS[k + 1] - ANCIENS[k])));
}

function palierParRang(rang, total) {
    const p = total ? rang / total : 1;
    return depuisHuit(p < 0.04 ? 1 : p < 0.12 ? 2 : p < 0.25 ? 3
        : p < 0.45 ? 4 : p < 0.7 ? 5 : 6);
}

// ── Le plafond de notoriété ─────────────────────────────────────────
// ⚠️ C'EST CE QUI REND LE CATALOGUE OUVRABLE, et il faut comprendre contre
// quoi il protège. Les deux échelles ci-dessus mesurent la RARETÉ : moins
// un personnage a de favoris, plus il rapporte. Prise seule, cette règle
// paie le maximum pour un figurant que personne ne peut vérifier — il
// suffirait d'apprendre vingt noms inconnus pour descendre plus vite que
// quelqu'un qui connaît vraiment les œuvres. C'est l'objection d'Adem du
// 3 décembre 2026, et elle est juste.
//
// La réponse tient en une phrase : **la rareté dit combien on gagne, la
// notoriété de l'ŒUVRE dit combien on PEUT gagner.** Un personnage obscur
// d'une série connue garde son palier maximum — c'est le beau coup, celui
// qu'on veut payer. Un figurant d'une série que personne n'a lue est
// plafonné bas, quel que soit son nombre de favoris.
//
// ⚠️ ET LA DONNÉE EST DÉJÀ LÀ, ce qui évite tout amorçage : `base.sr` est
// TRIÉE PAR NOTORIÉTÉ (vérifié le 3 décembre 2026 — 0 Attack on Titan,
// 150 Berserk, 534 REBORN!, 1500 Battle Angel Alita, 9000 Shiro Ali,
// 12 937 l'inconnu total) et chaque personnage porte l'index de ses séries.
// Rien à collecter, rien à attendre : la règle vaut dès le premier soir.
// Elle ne remplace pas l'idée de recalculer la rareté sur les vraies
// réponses des joueurs — celle-là reste bonne, mais elle viendra en
// CORRECTION par-dessus, et elle ne réglerait pas cet exploit-ci.
//
// Les bornes sont des rangs dans `base.sr`, lues « en dessous de, plafond ».
// ⚠️ ÉCRITS EN ANCIENNE ÉCHELLE, TRADUITS À L'USAGE. Les seuils de notoriété
// se raisonnent par bandes — « au-delà de la trois-centième série, on peut
// descendre jusqu'à l'avant-dernier cran » —, pas en nombres sur cent. On
// garde donc l'écriture d'origine, lisible, et `depuisHuit` fait la
// conversion : c'est aussi ce qui garantit que les plafonds tombent EXACTEMENT
// où ils tombaient avant.
const PLAFOND_SERIE = [[300, 6], [800, 5], [2000, 4], [5000, 3]];
// Idem pour les œuvres, mais le rang est celui de `OEUVRES`, triée par
// popularité : l'index EST le rang, sur 29 325.
const PLAFOND_OEUVRE = [[1000, 6], [3000, 5], [8000, 4], [15000, 3]];
// Ce qu'on paie en dessous de tout : 80 m. Assez pour que citer juste ne
// soit jamais puni, trop peu pour que l'apprendre par cœur vaille le coup.
const PLAFOND_PLANCHER = 2;

function plafondDepuis(bornes, rang) {
    if (!Number.isFinite(rang)) return depuisHuit(PLAFOND_PLANCHER);
    for (const [borne, p] of bornes) if (rang < borne) return depuisHuit(p);
    return depuisHuit(PLAFOND_PLANCHER);
}

// ⚠️ LA PLUS CONNUE DE SES SÉRIES, PAS LA PREMIÈRE. Un personnage qui
// apparaît dans un spin-off confidentiel ET dans la série mère est connu
// par la seconde : le plafonner sur la première reviendrait à punir un
// crossover. On prend donc le plus petit index, c'est-à-dire la plus célèbre.
function plafondSerie(series) {
    if (!series || !series.length) return depuisHuit(PLAFOND_PLANCHER);
    let meilleure = Infinity;
    for (const s of series) {
        const i = Array.isArray(s) ? s[0] : s;
        if (Number.isFinite(i) && i < meilleure) meilleure = i;
    }
    return plafondDepuis(PLAFOND_SERIE, meilleure);
}

function plafondOeuvre(rangGlobal) {
    return plafondDepuis(PLAFOND_OEUVRE, rangGlobal);
}

// ⚠️ ZÉRO FAVORI, DONC INCOTABLE — ET C'EST CE QUI A PERMIS D'OUVRIR LE
// CATALOGUE ENTIER, le 3 décembre 2026.
//
// Le barème des personnages vient du NOMBRE DE FAVORIS. À zéro, il n'y a
// plus rien à mesurer : `palierParFavoris` rend mécaniquement 6, le palier
// le plus rare, et un figurant que personne n'a jamais coché vaudrait
// 1 700 m. C'est exactement pour ça que le builder les écartait — 95 000
// personnages jetés pour une division par zéro déguisée.
//
// Les exclure n'était pas la bonne réponse : ils sont des réponses JUSTES,
// et Adem veut qu'on puisse les citer. La bonne réponse est de les PAYER AU
// PLANCHER, comme un personnage de série inconnue : citer juste n'est jamais
// puni, et l'apprendre par cœur ne vaut pas le coup.
//
// ⚠️ MESURÉ, et c'est le chiffre qui a emporté la décision : en ouvrant tout
// AVEC cette règle, le nombre de personnages payés 900 ou 1 700 m est
// EXACTEMENT celui d'avant — 26 920, au personnage près, puisque la règle ne
// touche que les nouveaux. Naruto passe de 420 à 586 réponses citables et
// garde ses 353 chères ; One Piece de 1 250 à 1 494, et garde ses 1 141.
// Strictement plus de choses à dire, exactement autant à farmer.
function plafondFavoris(favoris) {
    return depuisHuit((favoris || 0) > 0 ? 6 : PLAFOND_PLANCHER);
}

// ⚠️ LE MÊME RAISONNEMENT POUR LES ŒUVRES, et il fallait y venir : sans
// lui, ouvrir le catalogue des mangas rendait toute la famille « œuvres »
// moins chère d'un palier d'un coup. Mesuré le 3 décembre 2026 sur « Cite
// un anime/manga dramatique » : Himizu tombait de 450 m à 80 m, Death Note
// de 80 à 25, et plus aucune réponse n'atteignait 450.
//
// La cause n'est pas le plafond mais `palierParRang`, qui classe une œuvre
// DANS LA LISTE de sa question : la liste passant de 7 970 à 30 741
// entrées, le centile de chaque œuvre déjà présente était divisé par
// quatre, et son prix avec. Un barème relatif ne survit pas à un catalogue
// qui grossit — c'est la faiblesse que le commentaire de `dive-questions`
// signalait déjà.
//
// La règle : une œuvre que moins de mille personnes suivent n'est pas
// cotable, donc elle est payée au plancher ET ELLE NE PARTICIPE PAS AU
// CLASSEMENT. Les 29 284 cotables se classent entre elles, exactement comme
// avant l'ouverture — donc aux mêmes prix, au palier près. C'est l'ancien
// seuil du builder qui devient un prix au lieu d'une exclusion.
const POPULARITE_COTABLE = 1000;
function cotable(popularite) {
    return (popularite || 0) >= POPULARITE_COTABLE;
}

// ── Correspondance dans une liste de réponses ───────────────────────
// `liste` : [{ nom, clefs: [...], palier, ... }], fabriquée par l'appelant
// pour UNE question. L'index exact est construit à la volée et mémorisé sur
// la liste, sinon une question à 90 000 réponses relirait tout à chaque essai.
//
// La tolérance aux fautes ne s'ouvre qu'à partir de cinq lettres : en dessous,
// une faute transforme un mot en un autre mot (« Ace » / « Ice »), et on
// validerait une réponse que le joueur n'a pas donnée.
// Le texte tapé est-il un début de titre QUI S'ARRÊTE SUR UN MOT ? On
// recompose les préfixes du nom mot à mot et on compare : « vinlandsaga » est
// le préfixe de deux mots de « Vinland Saga Season 2 », « vinlandsa » ne l'est
// d'aucun.
//
// ⚠️ ON JUGE SUR LE NOM AFFICHÉ, PAS SUR LES ALIAS, et c'est délibérément
// conservateur : un alias peut être une traduction entière, découper dessus
// multiplierait les débuts acceptables sans qu'on puisse les relire. « sorcery »
// ne vaudra donc pas « Sorcery Fight » — il faudra le titre entier, qui est
// déjà une clé exacte.
function estFrontiere(e, t) {
    // `titre` est le titre AniList d'une œuvre ; `nom` peut être sa version
    // française ou sans saison (voir `titreAffiche`), et ne doit pas juger.
    const mots = String(e.titre || e.nom || '').trim().split(/\s+/);
    let cumul = '';
    for (const m of mots) {
        cumul += norm(m);
        if (!cumul) continue;
        if (cumul === t) return true;
        if (cumul.length > t.length) return false;
    }
    return false;
}

function correspondre(liste, texte, options = {}) {
    const t = norm(texte);
    if (!t) return null;
    if (options.initiale && t[0] !== options.initiale) return null;

    // ⚠️ À CLÉ PARTAGÉE, LE PLUS AIMÉ GAGNE — et pas « le premier posé ».
    // C'est la règle centrale du socle, déjà appliquée plus bas à égalité de
    // distance ; l'index exact, lui, gardait la première entrée rencontrée et
    // dépendait donc de l'ordre de la liste. Depuis que le nom de famille est
    // toujours une clé (4 décembre 2026), « Rengoku » est porté par cinq
    // personnages de Demon Slayer : il doit tomber sur Kyojuro, pas sur un
    // figurant que le tri aurait mis devant.
    if (!liste._idx) {
        liste._idx = new Map();
        liste.forEach((e) => e.clefs.forEach((k) => {
            const vu = liste._idx.get(k);
            if (!vu || (e.poids || 0) > (vu.poids || 0)) liste._idx.set(k, e);
        }));
    }
    const exact = liste._idx.get(t);
    if (exact) return exact;

    // ⚠️ LE NOM DE LA FRANCHISE SUFFIT, ET IL DÉSIGNE LA PLUS AIMÉE DE LA
    // LISTE. Demandé par Adem le 5 décembre 2026 : sur « un anime du studio
    // ufotable », taper « fate » doit passer et rendre Fate/Zero. Trois
    // gardes l'en empêchaient à la fois, plus bas : quatre lettres (le
    // plancher est à cinq), « fate » n'est le titre d'aucune œuvre, et
    // « Fate/Zero » ne fait qu'un mot, donc pas de frontière après « fate ».
    //
    // On ne desserre aucun des trois — ils tiennent « dragon » et
    // « shingeki » à distance. On NOMME à la place, une par une, les
    // franchises dont le nom est le début de tous les titres, comme
    // `RACCOURCIS` nomme les clés qui ne désignent qu'une œuvre. Le juge est
    // le NOM AFFICHÉ, pour que la règle ne s'étende pas aux alias traduits.
    if (FRANCHISES.has(t)) {
        let plusAimee = null;
        for (const e of liste) {
            if (!norm(e.titre || e.nom || '').startsWith(t)) continue;
            if (!plusAimee || (e.poids || 0) > (plusAimee.poids || 0)) plusAimee = e;
        }
        if (plusAimee) return plusAimee;
    }

    // ⚠️ LE DÉBUT DU TITRE SUFFIT, et c'est le cas « Vinland Saga » : la
    // question demandait un anime du studio MAPPA, la liste contient
    // « Vinland Saga Season 2 » — MAPPA — mais pas « Vinland Saga », qui est
    // de WIT. Le joueur tape le nom de la série, pas celui de la saison, et
    // il avait raison. Même chose pour « Naruto » quand la liste ne tient que
    // « Naruto Shippuden ».
    //
    // ⚠️ ET IL FAUT AVOIR TAPÉ UN VRAI TITRE, pas n'importe quel début de
    // mot. C'est le garde qui sépare « vinland saga » de « dragon », et il
    // m'a manqué au premier jet : sans lui, « dragon » payait Dragon Ball et
    // « shingeki » Shingeki no Kyojin, alors que la banque refuse ces deux
    // mots depuis toujours comme trop vagues. On exige donc que le texte
    // existe TEL QUEL au catalogue — « Vinland Saga » y est une œuvre à part
    // entière, « dragon » n'est le titre de rien. La règle se dit en une
    // phrase : tu as nommé une vraie œuvre, et la liste en contient une
    // suite.
    //
    // ⚠️ LE PLANCHER DE CINQ LETTRES S'APPLIQUE ICI AUSSI, et le préfixe doit
    // s'arrêter sur une FRONTIÈRE DE MOT du titre d'origine, sinon « naruto »
    // attraperait un « Narutomaki » quelconque. À plusieurs candidats, le
    // plus aimé — comme partout.
    // ⚠️ UNE ŒUVRE, ET SEULEMENT UNE ŒUVRE. J'avais écrit « œuvre OU
    // personnage », et ça rouvrait la porte en grand : il existe un
    // personnage nommé « Dragon » (le père de Luffy), donc « dragon » passait
    // le garde et payait Dragon Ball. Les saisons sont un problème d'œuvres —
    // « Vinland Saga Season 2 », « Naruto Shippuden » — et les personnages
    // n'en ont pas. Côté personnages, la règle d'Adem passe par les clés :
    // prénom seul et nom seul en sont déjà.
    if (t.length < 5) return null;
    if (idxOeuvres.has(t)) {
        let parDebut = null;
        for (const e of liste) {
            if (!e.clefs.some((k) => k.length > t.length && k.startsWith(t)
                                     && estFrontiere(e, t))) continue;
            if (!parDebut || (e.poids || 0) > (parDebut.poids || 0)) parDebut = e;
        }
        if (parDebut) return parDebut;
    }

    // ⚠️ CINQ LETTRES, COMME BOMBANIME — redescendu de sept le 3 décembre
    // 2026, à la demande d'Adem : il veut la même indulgence dans les deux
    // modes, une lettre fausse ou une lettre en trop ou en moins.
    //
    // Sept était une rustine, et elle coûtait cher : tout ce qui fait cinq
    // ou six lettres était refusé sec, faute de frappe ou pas. Ce qu'elle
    // réparait, c'est l'exploit mesuré le 2 décembre — taper « Ichigo »
    // dans une question sur Bungo Stray Dogs validait « Ichiyou Higuchi »
    // et payait 450 m, parce qu'une fois normalisés les deux ne sont qu'à
    // une substitution l'un de l'autre.
    //
    // Le garde juste en dessous règle ce cas-là à la racine, et il permet
    // de rouvrir le seuil. Voir `dejaUnNomDuCatalogue`.
    // (Le plancher lui-même est appliqué plus haut, avant la règle du début
    // de titre, qui en a besoin pour la même raison.)
    const tol = t.length >= 11 ? 2 : 1;
    let meilleur = null;
    let distance = 99;
    let exaequo = 0;
    for (const e of liste) {
        // La distance de l'ENTRÉE, c'est celle de sa meilleure clé : un
        // personnage reconnu par son prénom à une faute près ne doit pas
        // être classé sur son nom complet, qui est à dix.
        let d = 99;
        for (const k of e.clefs) {
            if (Math.abs(k.length - t.length) > tol) continue;
            if (options.initiale && k[0] !== options.initiale) continue;
            const x = lev(t, k);
            if (x < d) d = x;
            if (d === 0) break;
        }
        if (d > tol) continue;
        if (d < distance) { distance = d; meilleur = e; exaequo = 1; continue; }
        if (d > distance) continue;
        // ⚠️ À ÉGALITÉ DE DISTANCE, LE PLUS AIMÉ GAGNE — la règle centrale du
        // socle, celle qui sert déjà à poser l'index exact, appliquée ici
        // aussi. Posé le 3 décembre 2026, et c'est ce qui rend la marge
        // utilisable : sur une liste générée, « Nami » cohabite avec « Nami
        // Koyama » et « Sanji » avec un homonyme à zéro favori. Refuser
        // l'égalité revenait à refuser « namii » et « sanjii », c'est-à-dire
        // précisément les fautes de frappe qu'on venait d'ouvrir.
        //
        // ⚠️ ET CE N'EST PAS UNE BRÈCHE, parce que le plus aimé est aussi le
        // MOINS cher : plus un personnage est connu, plus son palier est bas.
        // Trancher vers lui ne peut jamais payer davantage que refuser.
        const pe = e.poids || 0;
        const pm = meilleur.poids || 0;
        if (pe > pm) { meilleur = e; exaequo = 1; }
        else if (pe === pm) exaequo++;
    }
    // ⚠️ IL RESTE UN CAS QUI NE PARDONNE RIEN : deux entrées à la même
    // distance ET aussi aimées l'une que l'autre. Là, il n'y a plus de règle
    // pour départager — en choisir une revient à tirer au sort, et le tirage
    // se paierait en mètres.
    if (exaequo > 1) return null;
    return meilleur && dejaUnNomDuCatalogue(t, meilleur) ? null : meilleur;
}

// ── Le garde qui rouvre la tolérance ────────────────────────────────
// ⚠️ ON NE CORRIGE JAMAIS UN MOT QUI EST DÉJÀ JUSTE. Repris de BombAnime,
// où il rend le même service depuis le 29 novembre 2026.
//
// Le raisonnement : si le texte tapé est, tel quel, le nom d'un personnage
// ou d'une œuvre que le catalogue connaît, le joueur ne s'est pas trompé de
// FRAPPE. Il s'est trompé de question — il pense à quelqu'un de réel qui
// n'est pas dans cette liste-ci. Le créditer du voisin le plus proche,
// c'est tirer au sort à sa place et lui payer le résultat au palier.
//
// C'est ce garde, et lui seul, qui permet de redescendre le seuil à cinq
// lettres : « ichigo » est un vrai nom, donc il ne corrige plus rien ;
// « sakamto » n'en est pas un, donc il se rattrape.
//
// ⚠️ ET IL COMPARE AU NOM CANONIQUE, PAS AU TEXTE. Sans ça il mangerait
// les alias français : « zorro » est une clé d'`ALIAS_FR`, donc un « vrai
// nom » de l'index — mais il pointe sur Roronoa Zoro, qui est exactement
// l'entrée qu'on s'apprêtait à créditer. Même chose, donc on laisse passer.
// Pour « ichigo » l'index rend Ichigo Kurosaki, qui n'a rien à voir avec
// Ichiyou Higuchi : on refuse.
function dejaUnNomDuCatalogue(t, candidat) {
    if (!base) return false;
    let canon = null;
    const ip = idxPersos && idxPersos.get(t);
    if (ip !== undefined && ip !== null) canon = norm(base.c[ip][0]);
    else {
        const io = idxOeuvres && idxOeuvres.get(t);
        if (io !== undefined && io !== null) canon = norm(OEUVRES[io][0]);
    }
    if (!canon) return false;
    return !candidat.clefs.includes(canon);
}

module.exports = {
    charger, estPret, norm, lev,
    trouverPerso, trouverOeuvre,
    palierParFavoris, palierParRang, palierParEcart,
    plafondSerie, plafondOeuvre, plafondFavoris,
    // ⚠️ `PLANCHER` SORT EN NOUVELLE ÉCHELLE. `dive-questions` s'en sert
    // comme d'un palier, pas comme d'un repère : le laisser à 2 paierait
    // 30 m là où il en vaut 80.
    cotable, POPULARITE_COTABLE, PLANCHER: depuisHuit(PLAFOND_PLANCHER),
    // L'échelle elle-même, pour le serveur et la page de saisie : un seul
    // endroit la définit.
    PALIERS, PALIER_MAX, depuisHuit, bandeDePalier,
    correspondre,
    ALIAS_FR, RACCOURCIS, raccourcisDe, estVolee, titreAffiche, sansSaison,
    get CLEFS_VOLEES() { return CLEFS_VOLEES; },
    // Accès brut, pour la génération des questions (étape suivante).
    get base() { return base; },
    get oeuvres() { return OEUVRES; },
    persoAt, oeuvreAt,
};
