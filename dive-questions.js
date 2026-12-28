// ════════════════════════════════════════════════════════════════════
// 🌊 DIVE — la fabrique de questions.
// ════════════════════════════════════════════════════════════════════
// Elle produit des énoncés (« Cite un personnage de One Piece ») et, à la
// demande, la LISTE DES RÉPONSES ACCEPTÉES de chacun, avec le palier de
// rareté de chaque réponse.
//
// ⚠️ LA LISTE N'EST JAMAIS GARDÉE DANS LA QUESTION. Le catalogue compte
// 88 627 personnages ; si chacune des ~1 000 questions portait sa liste, on
// multiplierait la mémoire par dix pour un seul salon. On garde donc de quoi
// la RECONSTRUIRE (`src`), et `listeReponses()` la fabrique au moment où le
// joueur commence à taper. Le serveur la met en cache pour la question en
// cours, et la jette au tour suivant.
//
// ⚠️ ET LES ÉNONCÉS CONTIENNENT DU `<em>`. C'est du contenu que NOUS
// fabriquons, jamais une saisie de joueur — mais le jour où un pseudo
// entrerait dans un énoncé, il faudrait l'échapper d'abord.

const fs = require('fs');
const path = require('path');
const A = require('./anilist-donnees');

// ── Traductions ─────────────────────────────────────────────────────
// Reprises du prototype. Un genre AniList sans traduction ici ne produit
// aucune question : c'est voulu, mieux vaut une famille plus courte qu'un
// énoncé en anglais au milieu du français.
const GENRES_FR = {
    Action: 'd’action', Adventure: 'd’aventure', Comedy: 'de comédie',
    Drama: 'dramatique', Fantasy: 'de fantasy', Horror: 'd’horreur',
    'Mahou Shoujo': 'de magical girl', Mecha: 'de mecha', Music: 'musical',
    Mystery: 'à mystère', Psychological: 'psychologique', Romance: 'de romance',
    'Sci-Fi': 'de science-fiction', 'Slice of Life': 'slice of life',
    Sports: 'de sport', Supernatural: 'surnaturel', Thriller: 'thriller',
};

const TAGS_FR = {
    Isekai: 'un <em>isekai</em>',
    Swordplay: 'un anime/manga avec des <em>combats à l’épée</em>',
    Military: 'un anime/manga <em>militaire</em>',
    Space: 'un anime/manga qui se passe <em>dans l’espace</em>',
    Robots: 'un anime/manga avec des <em>robots</em>',
    Demons: 'un anime/manga avec des <em>démons</em>',
    Historical: 'un anime/manga <em>historique</em>',
    'Martial Arts': 'un anime/manga d’<em>arts martiaux</em>',
    Detective: 'un anime/manga de <em>détective</em>',
    Mythology: 'un anime/manga inspiré de la <em>mythologie</em>',
    'Post-Apocalyptic': 'un anime/manga <em>post-apocalyptique</em>',
    Revenge: 'un anime/manga de <em>vengeance</em>',
    Superhero: 'un anime/manga de <em>super-héros</em>',
    Survival: 'un anime/manga de <em>survie</em>',
    Cyberpunk: 'un anime/manga <em>cyberpunk</em>',
    'Time Manipulation': 'un anime/manga où l’on <em>manipule le temps</em>',
    Youkai: 'un anime/manga avec des <em>yōkai</em>',
    Food: 'un anime/manga sur la <em>cuisine</em>',
    Kaiju: 'un anime/manga de <em>kaijū</em>',
    Police: 'un anime/manga de <em>police</em>',
    Crime: 'un anime/manga sur le <em>crime</em>',
    'Super Power': 'un anime/manga de <em>super-pouvoirs</em>',
    Magic: 'un anime/manga de <em>magie</em>',
    'Anti-Hero': 'un anime/manga avec un <em>anti-héros</em>',
    Ninja: 'un anime/manga de <em>ninjas</em>',
    Samurai: 'un anime/manga de <em>samouraïs</em>',
    Pirates: 'un anime/manga de <em>pirates</em>',
    Vampire: 'un anime/manga de <em>vampires</em>',
    Zombie: 'un anime/manga de <em>zombies</em>',
    Dystopian: 'un anime/manga <em>dystopique</em>',
    'Battle Royale': 'un anime/manga <em>battle royale</em>',
    Football: 'un anime/manga de <em>foot</em>',
    Basketball: 'un anime/manga de <em>basket</em>',
    Volleyball: 'un anime/manga de <em>volley</em>',
    Baseball: 'un anime/manga de <em>baseball</em>',
    Boxing: 'un anime/manga de <em>boxe</em>',
};

// ⚠️ TOUT L'ALPHABET SAUF Q depuis le 12 déc. 2026 (Adem — Q retiré le même jour). Il en manquait dix
// (F, J, L, P, Q, U, V, W, X, Z), écartées faute de personnages connus en
// japonais romanisé. Celles que le compte de réponses connues laisse hors jeu
// sont forcées à un niveau dans `dive-sur-mesure.json` (`difficultes`).
const INITIALES = 'ABCDEFGHIJKLMNOPRSTUVWXYZ'.split(''); // sans Q (Adem, 12 déc. 2026)

// ⚠️ LES LISTES NE SONT PLUS TRONQUÉES — 3 décembre 2026 — ET IL FAUT
// SAVOIR CE QU'ON A DÉFAIT. Jusqu'ici une question par initiale gardait ses
// 500 réponses les plus connues et une question large d'œuvres ses 800 :
// c'était une correction d'exploit, mesurée sur la lettre R (5 330 réponses,
// dont 4 228 au palier Abyssale — quatre mille figurants anonymes qui
// payaient 1 700 m chacun, le maximum du jeu, pour un savoir qui n'en est
// pas un).
//
// Le prix de cette borne, mesuré le 3 décembre : les questions d'initiale
// n'atteignaient que **12 577 personnages sur 88 624**, soit 14 % du
// catalogue, et les questions larges 800 œuvres sur 29 325. Adem citait
// Shouichi Irie (REBORN!, 27 favoris, rang 2 129 de sa lettre) et le manga
// Himizu (rang 5 902) : tous deux PRÉSENTS dans le catalogue, tous deux
// refusés par la troncature. Une vraie connaissance de niche se faisait
// répondre « introuvable ». C'était le défaut le plus grave du mode.
//
// Ce qui remplace la borne : `plafondSerie` / `plafondOeuvre` dans le socle.
// La troncature coupait l'ACCÈS pour corriger le BARÈME — un instrument
// grossier. Le plafond corrige le barème directement : tout le catalogue est
// accepté, et ce qui est inconnu rapporte peu au lieu d'être refusé. Un
// figurant d'une série que personne n'a lue vaut 80 m ; Pandaman en vaut
// toujours 1 700.
//
// ⚠️ NE PAS REMETTRE DE BORNE ICI sans retirer le plafond, sinon on paie
// deux fois la même protection et on reperd la niche.

// « Connue » : ce qu'un fan moyen sait citer. Les deux seuils sont ceux du
// prototype, et ils ne se comparent pas entre eux — les favoris d'un
// personnage et la popularité d'une œuvre ne mesurent pas la même chose.
const CONNU_OEUVRE = 80000;
const CONNU_PERSO = 1500;
// ── Ce qui fait qu'une série célèbre est FACILE ─────────────────────
// Le rang dans `base.sr` EST la notoriété : 0 est la série la plus suivie du
// catalogue, 17 219 la moins. Trois cents, c'est large — Konosuba et Noragami
// y sont — et c'est voulu : au-delà on quitte ce que « tout le monde »
// connaît. Quatre personnages citables, parce qu'une manche à six joueurs
// demande six réponses et que les quatre connus entraînent les suivants.
// Voir `facile` sur les questions de série, et `jouable`.
const SERIE_CELEBRE = 300;
const CONNUS_CELEBRE = 4;

// ── Questions écrites à la main ─────────────────────────────────────
// ⚠️ CELLES-CI SONT IRREMPLAÇABLES, et c'est démontré : AniList ne sait pas
// ce qu'est l'Akatsuki, un Pilier ou un Grand Corsaire. Aucun tag, aucun
// champ. Ce sont pourtant les questions que les joueurs préfèrent, parce
// qu'elles demandent de connaître une ŒUVRE, pas un catalogue.
// Format : « Nom|Alias|Autre:palier ». Le palier est posé à la main, de 1
// (tout le monde) à 6 (il faut avoir lu le manga).
//
// ⚠️ CE N'EST PLUS ICI QU'ON LES ÉCRIT depuis le 3 décembre 2026 : la liste
// ci-dessous est le SOCLE DE SECOURS, et la vérité vit dans
// `dive-sur-mesure.json`, que la page `/saisie/dive` écrit. Voir plus bas.
const MANUELLES_SOCLE = [
    { famille: 'persos', texte: 'Cite un membre de <em>l’Akatsuki</em>',
      reponses: 'Itachi:1;Pain|Nagato|Pein:1;Deidara:1;Kisame:2;Konan:2;Sasori:2;Hidan:2;Kakuzu:2;Obito|Tobi:2;Zetsu:3;Orochimaru:4;Madara:4;Yahiko:5;Sasuke:6' },
    { famille: 'persos', texte: 'Cite un <em>Pilier</em> de Demon Slayer',
      reponses: 'Rengoku|Kyojuro Rengoku|Kyojuro:1;Giyu|Tomioka|Giyu Tomioka:1;Shinobu|Kocho Shinobu:1;Tengen|Uzui|Tengen Uzui:2;Mitsuri|Kanroji:2;Muichiro|Tokito:2;Gyomei|Himejima:3;Obanai|Iguro:3;Sanemi|Shinazugawa:3' },
    { famille: 'persos', texte: 'Cite un <em>Grand Corsaire</em> de One Piece',
      reponses: 'Mihawk|Dracule Mihawk:1;Crocodile:1;Doflamingo:1;Hancock|Boa Hancock:1;Kuma|Bartholomew Kuma:2;Moria|Gecko Moria:2;Jinbe|Jimbei:2;Law|Trafalgar Law:2;Barbe Noire|Blackbeard|Teach:3;Buggy|Baggy:3;Weevil|Edward Weevil:6' },
    { famille: 'industrie', texte: 'Cite un <em>studio d’animation</em> japonais',
      reponses: 'Ghibli|Studio Ghibli:1;MAPPA:1;Toei|Toei Animation:1;Ufotable:2;Kyoto Animation|KyoAni:2;Wit|Wit Studio:2;Madhouse:2;Bones:2;Pierrot|Studio Pierrot:3;Sunrise:3;A-1 Pictures|A1 Pictures:3;CloverWorks:3;Trigger|Studio Trigger:3;Production I.G|Production IG:3;Shaft:4;Science SARU:4;David Production:4;TMS|TMS Entertainment:4;Gainax:4;J.C.Staff|JC Staff:4;Studio Deen|Deen:4;P.A. Works|PA Works:5;White Fox:5;Kinema Citrus:5;Lerche:5;Doga Kobo:5;Silver Link:5;Gonzo:5;Orange:5;Tatsunoko:5;Studio 4C|4C:5;CoMix Wave|CoMix Wave Films:5;OLM:5;8bit:6;Studio Bind:6;Shuka:6;Studio Chizu:6;Feel:6;Manglobe:6;Tezuka Productions:6;Studio VOLN:6;Lay-duce:6;Bibury:6' },
    { famille: 'industrie', texte: 'Cite un <em>mangaka</em>',
      reponses: 'Eiichiro Oda|Oda:1;Akira Toriyama|Toriyama:1;Masashi Kishimoto|Kishimoto:1;Tite Kubo|Kubo:2;Hajime Isayama|Isayama:2;Gege Akutami|Akutami:2;Kohei Horikoshi|Horikoshi:2;Yoshihiro Togashi|Togashi:2;Koyoharu Gotouge|Gotouge:3;Tatsuki Fujimoto|Fujimoto:3;Kentaro Miura|Miura:3;Hirohiko Araki|Araki:3;Osamu Tezuka|Tezuka:3;Rumiko Takahashi:3;ONE:3;Takehiko Inoue|Inoue:3;Hiromu Arakawa|Arakawa:3;Junji Ito:3;Hiro Mashima|Mashima:3;Naoki Urasawa|Urasawa:4;Yusuke Murata|Murata:4;Tsugumi Ohba|Ohba:4;Takeshi Obata|Obata:4;Makoto Yukimura|Yukimura:4;Inio Asano|Asano:4;CLAMP:4;Naoko Takeuchi|Takeuchi:4;Sui Ishida:4;Tatsuya Endo|Endo:4;Kazuki Takahashi:4;Ken Akamatsu|Akamatsu:5;Atsushi Ohkubo|Ohkubo:5;Yuki Tabata|Tabata:5;Kazue Kato:5;Riichiro Inagaki|Inagaki:5;Boichi:5;Tetsuo Hara:5;Masami Kurumada|Kurumada:5;Nobuhiro Watsuki|Watsuki:5;Kaiu Shirai|Shirai:5;Go Nagai|Nagai:5;Ai Yazawa|Yazawa:5;Yana Toboso|Toboso:5;Haruichi Furudate|Furudate:5;Ryoko Kui:5;Kanehito Yamada:5;Aka Akasaka|Akasaka:5;Mitsuru Adachi|Adachi:6;Taiyo Matsumoto:6;Kaoru Mori:6;Q Hayashida|Hayashida:6;Yoshitoki Oima|Oima:6' },
    { famille: 'industrie', texte: 'Cite un manga publié dans le <em>Weekly Shōnen Jump</em>',
      reponses: 'One Piece:1;Naruto:1;Dragon Ball:1;Bleach:2;My Hero Academia|Boku no Hero Academia:2;Jujutsu Kaisen:2;Demon Slayer|Kimetsu no Yaiba:2;Hunter x Hunter|HxH:2;Death Note:3;Haikyu|Haikyuu:3;Kuroko no Basket:3;Slam Dunk:3;Yu-Gi-Oh|Yugioh:3;Yu Yu Hakusho:3;JoJo:3;Chainsaw Man:3;Black Clover:3;The Promised Neverland|Yakusoku no Neverland:4;Dr. Stone:4;Assassination Classroom|Ansatsu Kyoshitsu:4;Gintama:4;Kenshin|Rurouni Kenshin:4;Saint Seiya|Les Chevaliers du Zodiaque:4;Hokuto no Ken|Ken le Survivant:4;Captain Tsubasa|Olive et Tom:4;City Hunter|Nicky Larson:4;Reborn|Katekyo Hitman Reborn:4;Shaman King:4;D.Gray-man:4;Sakamoto Days:4;Mashle:4;Bakuman:4;Food Wars|Shokugeki no Soma:4;Hikaru no Go:5;Eyeshield 21:5;Toriko:5;Kagura Bachi:5;Undead Unluck:5;Blue Box|Ao no Hako:5;Beelzebub:5;World Trigger:5;Dr. Slump:5;Nisekoi:5;To Love-Ru:5;Medaka Box:6;Kochikame:6;Kinnikuman:6;Cat’s Eye:6;Psyren:6;Witch Watch:6' },
    { famille: 'persos', texte: 'Cite un <em>épéiste</em> d’anime/manga',
      reponses: 'Zoro|Roronoa Zoro:1;Tanjiro:1;Kirito:1;Ichigo|Kurosaki Ichigo:2;Guts:2;Kenshin|Himura Kenshin:2;Mihawk:2;Livai|Levi:3;Erza|Erza Scarlet:3;Trunks:3;Rengoku:3;Giyu|Tomioka:3;Asta:3;Gintoki|Gintoki Sakata:3;Kenpachi|Zaraki:3;Byakuya:3;Hitsugaya:3;Saber|Artoria:3;Inosuke:3;Zenitsu:3;Shanks:3;Inuyasha:3;Mikasa:3;Yoriichi:3;Sasuke:4;Musashi|Miyamoto Musashi:4;Kokushibo:4;Mugen:4;Jin:4;Sesshomaru:4;Brook:4;Oden:4;Tashigi:4;Maki|Maki Zenin:4;Yuta|Okkotsu:4;Grimmjow:4;Muichiro:4;Mitsuri:4;Kanao:4;Hiei:4;Griffith:4;Yamamoto|Genryusai:4;Kyoraku|Shunsui:4;Ryuma:5;Squalo:5;Jubei:5;Afro|Afro Samurai:5;Yuno:5;Kinemon:5;Kuina:5;Cavendish:5;Eugeo:5;Raphtalia:5;Okita|Sougo:5;Hijikata:5;Kuwabara:5;Hyakkimaru:5;Shishio:5;Saito|Hajime Saito:5;Atomic Samurai:5;Casca:5;Aoshi:6;Sojiro|Seta Sojiro:6;Serpico:6' },
];

// ── Le catalogue sur mesure ─────────────────────────────────────────
// ⚠️ LE CATALOGUE SE CURE DEPUIS UNE PAGE, PAS EN ÉDITANT CE FICHIER.
// `dive-sur-mesure.json` porte deux choses :
//   • `manuelles` — les questions écrites à la main, celles du socle
//     ci-dessus y étant recopiées telles quelles au départ ;
//   • `retirees` — les identifiants des questions GÉNÉRÉES qu'on ne veut
//     plus voir sortir (« Cite un anime produit par le studio Bibury »).
// La page `/saisie/dive` écrit ce fichier, le serveur le relit.
//
// ⚠️ IL EST VERSIONNÉ, comme `anilistdata.json` et pour la même raison : le
// disque d'Heroku est jetable, un fichier écrit en production disparaît au
// premier redémarrage. Ce qui est curé doit donc passer par un commit.
//
// ⚠️ ET IL PEUT MANQUER SANS QUE RIEN NE CASSE : on retombe alors sur le
// socle, qui reste la vérité de secours. Un fichier illisible fait pareil,
// avec un avertissement — refuser de démarrer pour une virgule en trop
// dans un fichier de confort serait disproportionné.
const FICHIER_SUR_MESURE = path.join(__dirname, 'dive-sur-mesure.json');
let MANUELLES = MANUELLES_SOCLE;
let RETIREES = new Set();
// Map<idQuestion, 'normal' | 'difficile'> — les difficultés tranchées à la
// main, qui priment sur le compte des réponses connues. Voir `jouable`.
let FORCEES = new Map();

// ⚠️ UNE MAP, PAS UN OBJET, et c'est pour la même raison que `RETIREES` est
// un Set : les identifiants de questions ressemblent à `studio:12` ou
// `serie:1419`, et un objet nu les mélangerait à ses propres propriétés
// héritées — `constructor` est un identifiant parfaitement possible.
function lireForcees(d) {
    const m = new Map();
    const brut = d && d.difficultes;
    if (!brut || typeof brut !== 'object') return m;
    Object.keys(brut).forEach((id) => {
        const v = brut[id];
        // L'ancien mot est accepté à la lecture : un fichier écrit avant le
        // renommage du 4 décembre 2026 ne doit pas perdre ses réglages.
        if (v === 'normal') m.set(id, 'normal');
        else if (v === 'difficile' || v === 'expert') m.set(id, 'difficile');
    });
    return m;
}

function lireSurMesure() {
    try {
        const d = JSON.parse(fs.readFileSync(FICHIER_SUR_MESURE, 'utf8'));
        MANUELLES = Array.isArray(d.manuelles) && d.manuelles.length
            ? d.manuelles : MANUELLES_SOCLE;
        RETIREES = new Set(Array.isArray(d.retirees) ? d.retirees : []);
        FORCEES = lireForcees(d);
        return d;
    } catch (e) {
        if (e.code !== 'ENOENT') {
            console.error(`⚠️ dive-sur-mesure.json illisible (${e.message}) — on garde le socle.`);
        }
        MANUELLES = MANUELLES_SOCLE;
        RETIREES = new Set();
        FORCEES = new Map();
        return null;
    }
}
lireSurMesure();

// ── État ────────────────────────────────────────────────────────────
let QUESTIONS = null;       // ce que le jeu tire : tout, moins les retirées
let TOUTES = null;          // tout, retirées comprises — pour la curation
let parSerie = null;        // Map<idxSérie, indices de personnages>
// ⚠️ LES QUATRE INDEX D'ŒUVRES, ET ILS SONT LA RAISON D'ÊTRE D'UN SEUL
// PARCOURS. Première version : une boucle sur les 29 325 œuvres POUR CHAQUE
// genre, chaque tag, chaque studio et chaque année — soit près de deux cents
// parcours complets, et 6,7 SECONDES mesurées pour construire le catalogue.
// Un salon aurait attendu sept secondes avant sa première question. Un seul
// parcours qui remplit les quatre tables tombe sous la seconde, et
// `listeReponses` les relit au lieu de chercher à nouveau.
let parGenre = null;        // Map<idxGenre, indices d'œuvres>
let parTag = null;
let parStudio = null;
let parAnnee = null;
let parInitiale = null;     // Map<lettre, indices de personnages>

function decouperManuelle(brut, famille) {
    const liste = brut.split(';').map((bloc) => bloc.trim()).filter(Boolean).map((bloc) => {
        const coupe = bloc.lastIndexOf(':');
        const noms = bloc.slice(0, coupe).split('|').map((x) => x.trim());
        // ⚠️ LES DEUX ORDRES DU NOM (Adem, 8 déc. 2026) : « Oda Eiichiro »
        // vaut « Eiichiro Oda ». L'ordre japonais (nom puis prénom) et
        // l'ordre occidental circulent tous les deux, et la normalisation
        // colle les mots — sans cette clef inversée, l'un des deux échouait.
        const inverses = noms.map((x) => x.split(/\s+/)).filter((m) => m.length >= 2)
            .map((m) => m.slice().reverse().join(' '));
        return {
            nom: noms[0], noms,
            palier: +bloc.slice(coupe + 1),
            clefs: [...new Set([...noms, ...inverses].map(A.norm))].filter(Boolean),
        };
    });
    // ⚠️ UN MOT DU NOM SUFFIT, S'IL N'EST À PERSONNE D'AUTRE (Adem, 8 déc.
    // 2026). Vu en stream : « Shun » refusé sur « un membre de Seirin »,
    // parce que la liste écrit « Izuki|Shun Izuki » — le nom de famille
    // seul passait, le prénom seul non. Le socle AniList donne déjà ses
    // mots en clefs ; les listes écrites à la main, elles, ne le faisaient
    // pas. Personnages seulement : sur des titres d'œuvres, « saga » ou
    // « academia » deviendraient des réponses. Et un mot porté par DEUX
    // entrées de la liste (« Tetsuya » : Kuroko et son chien) n'est la clef
    // d'aucune — on ne crédite pas au hasard.
    if (famille !== 'persos') return liste;
    const porteurs = new Map();
    const motsDe = (e) => new Set(e.noms.flatMap((x) => x.split(/[\s.\-]+/)).map(A.norm).filter((m) => m.length >= 3));
    liste.forEach((e) => e.clefs.forEach((k) => porteurs.set(k, (porteurs.get(k) || new Set()).add(e))));
    liste.forEach((e) => motsDe(e).forEach((m) => porteurs.set(m, (porteurs.get(m) || new Set()).add(e))));
    liste.forEach((e) => motsDe(e).forEach((m) => {
        if (porteurs.get(m).size === 1 && !e.clefs.includes(m)) e.clefs.push(m);
    }));
    liste.forEach((e) => delete e.noms);
    return liste;
}

// « Hachibi (八尾) » → « Hachibi ». On ne coupe que si la parenthèse ne
// contient aucune lettre latine, sinon on amputerait un vrai titre.
const sansOriginal = (n) => String(n).replace(/\s*[(（][^)）a-zA-Z]*[)）]\s*$/, '').trim() || String(n);

// ⚠️ UN SEUL PARCOURS DES 88 627 PERSONNAGES, et il sert à tout : le
// regroupement par série, et le compte de « connus » de chaque série.
// Refaire ce parcours par question coûtait 300 ms à chaque tour.
function grouperParSerie() {
    parSerie = new Map();
    parInitiale = new Map();
    A.base.c.forEach((p, i) => {
        (p[6] || []).forEach(([s]) => {
            if (!parSerie.has(s)) parSerie.set(s, []);
            parSerie.get(s).push(i);
        });
        // ⚠️ TOUS LES NOMS QU'IL PORTE, PAS SEULEMENT LE PREMIER. Signalé par
        // Adem le 4 décembre 2026, en partie : « Hachibi » était refusé sur
        // une question en H. Le personnage s'appelle Gyuuki au catalogue, et
        // « Hachibi » n'est qu'un de ses alias — il tombait donc dans le seul
        // seau G, et la liste des H ne le contenait pas. Or la question
        // demande un NOM qui commence par H, et Hachibi en est un.
        //
        // Un personnage peut donc figurer dans plusieurs seaux : Gyuuki est
        // dans G (son nom), H (Hachibi) et E (Eight-Tails). Ça ne permet pas
        // de tricher — `options.initiale` refuse en amont toute réponse dont
        // la PREMIÈRE LETTRE TAPÉE n'est pas la bonne, donc « Gyuki » reste
        // refusé sur la question en H.
        //
        // Les alias en japonais ou en cyrillique ne laissent rien après
        // `norm` et sont ignorés d'eux-mêmes.
        const lettres = new Set();
        const ajouter = (n) => {
            const k = n && A.norm(n);
            if (k && k[0]) lettres.add(k[0]);
        };
        ajouter(p[0]);
        (p[1] || []).forEach(ajouter);
        ajouter(p[2]);
        ajouter(p[3]);
        lettres.forEach((l) => {
            if (!parInitiale.has(l)) parInitiale.set(l, []);
            parInitiale.get(l).push(i);
        });
    });
    // `base.c` est trié par favoris décroissants, donc chaque seau l'est
    // aussi — et on les garde ENTIERS depuis le 3 décembre 2026 : c'est le
    // plafond de notoriété qui cote les inconnus, plus la troncature. Le
    // plus gros seau (« S ») tient 9 988 entrées, sans incidence mesurable.
}

// ⚠️ LE TITRE D'UNE SÉRIE S'AFFICHE DANS L'ÉNONCÉ, et AniList y colle
// l'année de l'adaptation : « Hunter x Hunter (2011) ». Dans une liste de
// catalogue c'est utile, dans une question posée à l'écran c'est du bruit —
// et pire, ça fait croire que la réponse doit porter sur CETTE version.
// On retire donc la parenthèse finale quand elle n'est qu'une année.
function titrePropre(t) {
    return String(t || '').replace(/\s*\((?:19|20)\d{2}\)\s*$/, '').trim();
}

// Le parcours unique des œuvres. Même principe, même raison.
function grouperOeuvres() {
    parGenre = new Map();
    parTag = new Map();
    parStudio = new Map();
    parAnnee = new Map();
    const pousser = (table, clef, i) => {
        if (!table.has(clef)) table.set(clef, []);
        table.get(clef).push(i);
    };
    // ⚠️ UN TAG DE SPORT NE SUFFIT PAS, IL FAUT AUSSI LE GENRE « SPORTS ».
    // Vu par Adem le 5 décembre 2026 : « un anime de foot » acceptait Great
    // Pretender et xxxHOLiC. AniList leur colle bien le tag « Football », mais
    // c'est un tag mineur (une scène, un épisode) — et notre export ne garde
    // pas la force des tags, on ne peut donc pas trier dessus. Le genre, lui,
    // dit de quoi parle l'œuvre : Inazuma Eleven, Blue Lock et Aoashi l'ont,
    // les deux intrus non.
    const iSports = A.base.g.indexOf('Sports');
    const TAGS_SPORT = new Set(['Football', 'Basketball', 'Volleyball', 'Baseball', 'Boxing']
        .map((n) => A.base.t.indexOf(n)).filter((i) => i >= 0));
    A.oeuvres.forEach((o, i) => {
        (o[5] || []).forEach((g) => pousser(parGenre, g, i));
        const sportive = (o[5] || []).includes(iSports);
        (o[6] || []).forEach((t) => {
            if (TAGS_SPORT.has(t) && !sportive) return;
            pousser(parTag, t, i);
        });
        (o[7] || []).forEach((s) => pousser(parStudio, s, i));
        if (o[3]) pousser(parAnnee, o[3], i);
    });
    // `A.oeuvres` est trié par popularité décroissante, donc chaque seau
    // l'est aussi — et il reste ENTIER depuis le 3 décembre 2026. L'ordre
    // sert toujours : `palierParRang` s'en sert pour le palier relatif, et
    // l'index y est le rang de notoriété absolu dont le plafond a besoin.
    // `parStudio` ne l'était déjà pas, pour la raison qui vaut maintenant
    // pour tous : citer un titre obscur de Madhouse est une connaissance.
}

// Construit le catalogue. Idempotent.
function construire() {
    if (QUESTIONS) return QUESTIONS;
    if (!A.estPret()) throw new Error('Socle AniList non chargé');
    grouperParSerie();
    grouperOeuvres();

    const q = [];
    const base = A.base;
    const oeuvres = A.oeuvres;

    // ── Personnages, par série ──
    // 40 personnages minimum : en dessous, les réponses s'épuisent avant la
    // fin d'un tour à six joueurs et tout le monde se retrouve à sec.
    //
    // ⚠️ SAUF POUR LES SÉRIES CÉLÈBRES, OÙ LE PLANCHER TOMBE À QUINZE.
    // Mesuré le 4 décembre 2026, en cherchant pourquoi Horimiya n'avait pas
    // de question : elle est la TRENTIÈME série la plus suivie du catalogue
    // et elle a trente personnages. Avec elle manquaient A Silent Voice
    // (rang 11), Steins;Gate, Toradora, Evangelion, No Game No Life, Bunny
    // Girl Senpai — que des titres que tout le monde cite.
    //
    // Et la raison du plancher ne tient pas pour elles : en tour par tour,
    // PLUSIEURS JOUEURS PEUVENT DONNER LA MÊME RÉPONSE — c'est la règle du
    // partage, le cœur du mode. Le vivier n'a donc jamais à couvrir un
    // joueur par réponse. Quinze noms dont quatre que chacun connaît
    // suffisent largement à une manche, et `facile` juste en dessous exige
    // déjà ces quatre-là.
    //
    // ⚠️ LE PLANCHER RESTE À 40 AILLEURS. Sur une série que personne ne
    // connaît, quinze personnages c'est une question qu'on subit.
    for (const [s, membres] of parSerie) {
        if (membres.length < (s < SERIE_CELEBRE ? 15 : 40)) continue;
        const connus = membres.filter((i) => (base.c[i][4] || 0) >= CONNU_PERSO).length;
        q.push({
            id: `serie:${s}`, famille: 'persos', genre: 'c', connus,
            // ⚠️ UNE SÉRIE CÉLÈBRE EST FACILE, MÊME À PETIT CASTING.
            // Mesuré le 4 décembre 2026, et le résultat était intenable :
            // Death Note, One Punch Man, Sword Art Online, Spy × Family,
            // Code Geass, Konosuba, Dr. Stone, Mob Psycho — tous classés
            // « difficile », parce que le seuil exige DIX personnages à plus
            // de 1 500 favoris et que Death Note n'en a que sept. Le critère
            // ne mesurait pas l'obscurité, il mesurait la LONGUEUR DU
            // CASTING : il punissait les œuvres courtes et bien écrites.
            //
            // Le rang dans `base.sr` est la notoriété de la série. Dans les
            // trois cents premières, quatre personnages citables suffisent —
            // à six joueurs il faut six réponses, et les quatre connus
            // entraînent les suivants, qu'on retrouve en cherchant.
            // Résultat : 23 séries en normale deviennent 79, et parmi les
            // trente plus connues il ne reste dehors que Violet Evergarden,
            // qui n'a que deux personnages citables — là c'est vrai.
            //
            // ⚠️ SEUL LE SEUIL DE LA NORMALE BOUGE. Rien ici ne rend jouable
            // une série qui ne l'était pas : à moins de trois connus elle
            // reste hors jeu, célèbre ou non.
            facile: s < SERIE_CELEBRE && connus >= CONNUS_CELEBRE,
            texte: `Cite un personnage de <em>${titrePropre(base.sr[s][0])}</em>`,
            src: { type: 'serie', s },
        });
    }

    // ── Personnages, par initiale ──
    // Le `must` est renvoyé au serveur : la validation refuse une réponse
    // juste qui ne commence pas par la bonne lettre, plutôt que de la
    // chercher dans une liste où elle ne peut pas être.
    for (const lettre of INITIALES) {
        const clef = lettre.toLowerCase();
        const membres = parInitiale.get(clef) || [];
        if (membres.length < 40) continue;
        q.push({
            id: `initiale:${clef}`, famille: 'persos', genre: 'c',
            connus: membres.filter((i) => (base.c[i][4] || 0) >= CONNU_PERSO).length,
            texte: `Cite un personnage dont le nom commence par <em>${lettre}</em>`,
            src: { type: 'initiale', clef },
        });
    }

    // ── Œuvres, par genre et par thème ──
    // ⚠️ ANIME ET MANGA CONFONDUS, et ce n'est pas un raccourci : Battle
    // Royale n'existe qu'en manga, et séparer les deux rendait la question
    // injouable. Le prototype avait déjà tranché ainsi.
    const parIndex = (table, traductions, type, phrase, index) => {
        table.forEach((nom, idx) => {
            const fr = traductions[nom];
            if (!fr) return;
            const membres = index.get(idx) || [];
            if (membres.length < 25) return;
            q.push({
                id: `${type}:${idx}`, famille: 'oeuvres', genre: 'm',
                connus: membres.filter((i) => (oeuvres[i][2] || 0) >= CONNU_OEUVRE).length,
                texte: phrase(fr),
                src: { type, idx },
            });
        });
    };
    parIndex(base.g, GENRES_FR, 'genre', (fr) => `Cite un anime/manga ${fr}`, parGenre);
    parIndex(base.t, TAGS_FR, 'tag', (fr) => `Cite ${fr}`, parTag);

    // ── Œuvres, par studio ──
    base.s.forEach((nom, idx) => {
        const membres = parStudio.get(idx) || [];
        if (membres.length < 30) return;
        q.push({
            id: `studio:${idx}`, famille: 'oeuvres', genre: 'm',
            connus: membres.filter((i) => (oeuvres[i][2] || 0) >= CONNU_OEUVRE).length,
            // ⚠️ « le studio Studio Ghibli » : AniList écrit parfois le mot
            // dans le nom, devant (Studio Deen) ou derrière (Wit Studio). On
            // ne le dit alors qu'une fois : « produit par Wit Studio ».
            texte: /\bstudios?\b/i.test(nom)
                ? `Cite un anime produit par <em>${nom}</em>`
                : `Cite un anime produit par le studio <em>${nom}</em>`,
            // ⚠️ Deux fois plus exigeant que les autres : un studio n'a de
            // sens comme question que si le joueur peut citer plusieurs de
            // ses titres sans réfléchir. À dix, seuls ses fans jouent.
            exigeDouble: true,
            src: { type: 'studio', idx },
        });
    });

    // ── Œuvres, par année ──
    for (let an = 1995; an <= 2025; an++) {
        const membres = parAnnee.get(an) || [];
        if (membres.length < 25) continue;
        q.push({
            id: `annee:${an}`, famille: 'oeuvres', genre: 'm',
            connus: membres.filter((i) => (oeuvres[i][2] || 0) >= CONNU_OEUVRE).length,
            texte: `Cite un anime/manga sorti en <em>${an}</em>`,
            src: { type: 'annee', an },
        });
    }

    // ── Les écrites à la main ──
    MANUELLES.forEach((m, i) => {
        const liste = decouperManuelle(m.reponses, m.famille);
        q.push({
            id: `main:${i}`, famille: m.famille, genre: 'main',
            // ⚠️ ICI LE SEUIL EST À 3, PAS À 2 COMME AILLEURS, et ce n'est
            // pas une faveur. Mesuré : à 2, mes trois questions d'industrie
            // comptaient huit réponses connues chacune, le seuil « normal »
            // en demande dix — et les questions les PLUS jouables du
            // catalogue étaient les seules écartées. La cause est que les
            // paliers manuels sont serrés : une liste écrite à la main n'a
            // pas de queue de figurants, son palier 3 vaut le palier 2
            // d'une liste AniList. On compare donc ce qui se compare.
            // ⚠️ ÉCRIT EN MÈTRES DEPUIS QUE L'ÉCHELLE A CENT CRANS. C'était
            // « palier <= 3 » ; sur cent crans, 3 ne vaut plus 200 m mais 35,
            // et les trois questions d'industrie ont aussitôt disparu du
            // normal. Le seuil n'a pas changé de valeur, il a changé
            // d'écriture : 200 m, c'est-à-dire l'ancien palier 3.
            connus: liste.filter((r) => A.PALIERS[r.palier] <= 200).length,
            texte: m.texte,
            // ⚠️ LA DIFFICULTÉ TRANCHÉE VOYAGE AVEC LA QUESTION, pas dans
            // `difficultes`. Ici l'identifiant est un INDICE (`main:4`) :
            // supprimer la quatrième question ferait glisser son réglage sur
            // la cinquième. Rangée dans l'objet, elle suit la question partout.
            force: m.difficulte === 'normal' || m.difficulte === 'difficile' ? m.difficulte : null,
            // Suggestions IMPOSÉES à la main (Adem, 9 déc. 2026) : une liste
            // courte n'en reçoit aucune d'office (voir `texteAffiche`), mais
            // certaines sont trop dures sans un premier nom pour amorcer —
            // « Shinsengumi (Hijikata) ». Elles passent avant la règle des dix.
            suggestions: Array.isArray(m.suggestions) && m.suggestions.length ? m.suggestions : null,
            src: { type: 'main', i },
        });
    });

    // ⚠️ LE RETRAIT SE FAIT ICI, APRÈS LA FABRICATION, et pas en sautant la
    // question dans les boucles ci-dessus. Une question retirée doit rester
    // CALCULÉE pour que la page de curation puisse la montrer barrée, avec
    // son compte de réponses — sans quoi on ne pourrait jamais la reprendre.
    // C'est `catalogue()` qui rend tout, `construire()` qui rend le jouable.
    TOUTES = q;
    QUESTIONS = RETIREES.size ? q.filter((x) => !RETIREES.has(x.id)) : q;
    return QUESTIONS;
}

// Tout le catalogue, retirées comprises. Pour la page de curation.
function catalogue() {
    construire();
    return TOUTES;
}

// Relit `dive-sur-mesure.json` et refabrique. Appelé après un
// enregistrement depuis la page : sans ça le serveur garderait en mémoire
// le catalogue d'avant jusqu'au prochain redémarrage.
function recharger() {
    lireSurMesure();
    QUESTIONS = null;
    TOUTES = null;
    construire();
    return { manuelles: MANUELLES.length, retirees: RETIREES.size,
             forcees: FORCEES.size, total: TOUTES.length };
}

// ── Tirage ──────────────────────────────────────────────────────────
// `difficulte` : 'normal' exige dix réponses connues de tous, 'difficile' se
// contente de trois. C'est le seul réglage qui change la SÉLECTION ; tout
// le reste du mode se joue à l'identique.
//
// ⚠️ LE NIVEAU S'APPELAIT « EXPERT » JUSQU'AU 4 DÉCEMBRE 2026. Adem l'a
// renommé « difficile » — le mot décrit la question, pas le joueur. L'ancien
// mot est encore accepté EN ENTRÉE, et nulle part ailleurs : un onglet resté
// ouvert sur l'ancienne page, ou une partie reprise, ne doivent pas se voir
// refuser un réglage qui était valide il y a cinq minutes.
const DIFFICILE = (d) => d === 'difficile' || d === 'expert';

// ⚠️ ET ELLE SE FORCE, DEPUIS LE 4 DÉCEMBRE 2026. Jusque-là la difficulté
// d'une question était ENTIÈREMENT DÉDUITE de son nombre de réponses connues,
// et Adem n'avait aucune prise dessus : une question large mais retorse
// sortait en normal, une question courte mais évidente n'y sortait jamais.
// Le compte reste le défaut — il a raison la plupart du temps — mais la page
// de saisie peut désormais trancher question par question.
//   · forcée 'normal'    : elle sort dans les deux difficultés ;
//   · forcée 'difficile' : elle ne sort qu'en difficile, quel que soit le
//     nombre de réponses.
// Pour la retirer complètement il y a déjà `retirees` ; forcer n'a donc que
// ces deux valeurs, et « hors jeu » reste une conséquence du compte, jamais
// un choix.
function jouable(question, difficulte) {
    const force = question.force || FORCEES.get(question.id);
    if (force) return force === 'normal' || DIFFICILE(difficulte);
    // Une série célèbre sort dans les deux difficultés : voir `facile`, posé
    // à la construction, et le commentaire qui l'accompagne.
    if (question.facile) return true;
    const seuil = (DIFFICILE(difficulte) ? 3 : 10) * (question.exigeDouble ? 2 : 1);
    return question.connus >= seuil;
}

// ⚠️ CHAQUE QUESTION A LA MÊME CHANCE, ET C'EST TOUT LE SUJET (28 déc. 2026).
// Le tirage donnait un tiers des places à chaque FAMILLE. C'était juste quand
// les manuelles étaient une poignée ; mais « industrie » n'a que quatre
// questions, donc sur quinze les quatre tombaient À TOUS LES COUPS (mesuré :
// 100 % des premières parties, « Cite un mangaka » compris), toujours aux
// mêmes rangs. Une part par famille ne marche que si les familles se valent.
//
// La variété se tient maintenant par l'ESPACEMENT, pas par des parts :
//   · deux questions de la même FORME (série, initiale, année, studio…) ne se
//     suivent jamais ;
//   · deux questions du même UNIVERS (One Piece : une douzaine de listes à la
//     main, plus « un personnage de One Piece ») ont `ECART_UNIVERS` autres
//     questions entre elles.
// Quand plus rien ne respecte les deux, on lâche l'écart le moins gênant :
// jamais une partie plus courte à cause d'une règle de confort.
//
// `dejaVues` : id → combien des joueurs présents l'ont eue récemment. Elle ne
// sert pas à exclure mais à PESER : à dix joueurs l'union de leurs mémoires
// couvrirait le catalogue, et il ne resterait rien à tirer.
const ECART_UNIVERS = 6;
const UNIVERS = [
    ['onepiece', /one piece|chapeau de paille|barbe blanche|barbe noire|kaido|big mom/i],
    ['naruto', /naruto|boruto|sharingan|brume|taka/i],
    ['bleach', /bleach|gotei/i],
    ['dragonball', /dragon ball/i],
    ['pokemon', /pok[ée]mon/i],
    ['hxh', /hunter|zoldyck/i],
    ['demonslayer', /demon slayer/i],
    ['jojo', /jojo/i],
    ['snk', /titan/i],
    ['mha', /hero academia/i],
    ['fairytail', /fairy tail/i],
    ['blackclover', /black clover/i],
    ['jjk', /jujutsu/i],
    ['csm', /chainsaw/i],
    ['reborn', /reborn/i],
    ['kuroko', /kuroko/i],
    ['fate', /fate/i],
    ['sds', /seven deadly|sept péchés/i],
    ['fma', /fullmetal/i],
    ['saintseiya', /saint seiya/i],
    ['deathnote', /death note/i],
    ['haikyu', /haikyu/i],
    ['gintama', /gintama/i],
    ['evangelion', /evangelion/i],
    ['opm', /one[- ]punch/i],
    ['bluelock', /blue lock/i],
    ['assassination', /assassination/i],
];
function universDe(q) {
    if (q.univers !== undefined) return q.univers;
    // Les quatre d'industrie se ressemblent (« un manga publié dans… ») : elles
    // s'espacent entre elles comme si elles parlaient de la même série.
    if (q.famille === 'industrie') return (q.univers = 'industrie');
    const u = q.src.type === 'main' || q.src.type === 'serie'
        ? UNIVERS.find(([, motif]) => motif.test(q.texte)) : null;
    return (q.univers = u ? u[0] : null);
}

function tirer({ nb = 7, familles = ['persos', 'oeuvres', 'industrie'], difficulte = 'normal', exclure = [], dejaVues = null } = {}) {
    const dehors = new Set(exclure);
    // Un énoncé n'entre qu'une fois : AniList a deux « Berserk », donc deux
    // questions qui se lisent pareil. La première est la plus connue.
    const enonces = new Set();
    const reste = construire().filter((x) => {
        if (!familles.includes(x.famille) || !jouable(x, difficulte) || dehors.has(x.id)) return false;
        if (enonces.has(x.texte)) return false;
        enonces.add(x.texte);
        return true;
    });
    const poids = (x) => 1 / (1 + 8 * ((dejaVues && dejaVues.get(x.id)) || 0));
    const choisies = [];
    const dernierRang = new Map();   // univers → rang de sa dernière question
    while (choisies.length < nb && reste.length) {
        const rang = choisies.length;
        const forme = rang ? choisies[rang - 1].src.type : null;
        // « main » n'est pas une forme : ces questions-là n'ont rien en commun.
        const formeLibre = (x) => x.src.type === 'main' || x.src.type !== forme;
        const universLibre = (x) => {
            const u = universDe(x);
            return !u || !dernierRang.has(u) || rang - dernierRang.get(u) > ECART_UNIVERS;
        };
        let candidats = reste.filter((x) => formeLibre(x) && universLibre(x));
        if (!candidats.length) candidats = reste.filter(universLibre);
        if (!candidats.length) candidats = reste.filter(formeLibre);
        if (!candidats.length) candidats = reste;
        let t = Math.random() * candidats.reduce((s, x) => s + poids(x), 0);
        let choix = candidats[candidats.length - 1];
        for (const x of candidats) { t -= poids(x); if (t <= 0) { choix = x; break; } }
        reste.splice(reste.indexOf(choix), 1);
        const u = universDe(choix);
        if (u) dernierRang.set(u, rang);
        choisies.push(choix);
    }
    return choisies;
}

// ── La liste des réponses d'une question ────────────────────────────
// ⚠️ C'est ici que les paliers se calculent, et les deux échelles ne sont
// pas interchangeables : voir `anilist-donnees`. Pour les personnages le
// maximum est celui DE LA LISTE, pas du catalogue — sinon dans une petite
// série tout le monde serait « obscur », y compris le héros.
function listeReponses(question) {
    const base = A.base;
    const oeuvres = A.oeuvres;
    const src = question.src;

    if (src.type === 'main') {
        return decouperManuelle(MANUELLES[src.i].reponses, MANUELLES[src.i].famille);
    }

    if (question.genre === 'c') {
        let membres = src.type === 'serie'
            ? (parSerie.get(src.s) || [])
            : (parInitiale.get(src.clef) || []);
        membres = membres.slice().sort((a, b) => (base.c[b][4] || 0) - (base.c[a][4] || 0));
        const max = membres.length ? (base.c[membres[0]][4] || 0) : 1;
        // ⚠️ UN PRÉNOM SEUL SUFFIT, ET IL DÉSIGNE LE PLUS CONNU.
        //
        // Le prototype exigeait qu'un prénom ne désigne qu'une seule
        // personne de la liste, sans quoi il le refusait. Résultat, signalé
        // par Adem le 2 décembre 2026 : sur « un personnage dont le nom
        // commence par I », taper « Iori » était refusé — il fallait écrire
        // « Iori Kitahara » en entier. Sur une liste de cinq cents
        // personnages, presque aucun prénom n'est unique, donc la règle
        // refusait à peu près tout ce qu'un joueur tape spontanément.
        //
        // La règle qui la remplace, et elle traite le PRÉNOM et le NOM DE
        // FAMILLE différemment — c'est tout l'objet de la correction
        // demandée par Adem le 2 décembre 2026 :
        //
        //   · LE PRÉNOM EST TOUJOURS ACCEPTÉ, et désigne le plus aimé.
        //     `membres` est trié par favoris décroissants et `correspondre`
        //     garde la PREMIÈRE clé posée, donc « Iori » tombe sur le Iori
        //     le plus connu. Celui qui visait un homonyme de niche écrit son
        //     nom complet, et il est reconnu exactement.
        //
        //   · LE NOM DE FAMILLE EST TOUJOURS ACCEPTÉ LUI AUSSI, et désigne
        //     le plus aimé, exactement comme le prénom. Tranché par Adem le
        //     4 décembre 2026, devant deux joueurs réels : « Rengoku » avait
        //     été refusé sur une question Demon Slayer.
        //
        //     ⚠️ CE QUI ÉTAIT ÉCRIT ICI, ET POURQUOI ÇA NE TENAIT PAS. Le
        //     nom de famille n'était posé que s'il était UNIQUE dans la
        //     liste, pour qu'« Uchiha » — un clan, pas quelqu'un — ne paie
        //     pas d'avance la réponse d'une question « Cite un Uchiha ».
        //     L'intention était bonne, l'effet non : Demon Slayer compte
        //     CINQ Rengoku, donc la clé disparaissait pour les cinq, y
        //     compris pour Kyojuro que tout le monde appelle ainsi. La règle
        //     punissait exactement les familles célèbres, puisque ce sont
        //     elles qui ont plusieurs membres connus.
        //
        //     La règle d'Adem est plus simple et se dit en une phrase :
        //     prénom seul ou nom seul, on prend le plus aimé ; qui veut
        //     désigner quelqu'un de précis écrit le nom complet. Le cas
        //     « Uchiha » reste vrai mais il coûte moins cher que celui-ci —
        //     il se réglera, si besoin, du côté de la question « Cite un
        //     Uchiha », pas en mutilant toutes les listes.
        return membres.map((i) => {
            const p = base.c[i];
            const clefs = new Set();
            const poser = (brut) => {
                // ⚠️ LA PARENTHÈSE D'ÉCRITURE D'ABORD, LE REFUS ENSUITE :
                // « Hachibi (八尾) » est un nom latin suivi de son original.
                // Refusé en bloc, l'alias sortait des clefs (26 déc. 2026).
                const n = sansOriginal(brut);
                const k = A.norm(n);
                // ⚠️ UN CHIFFRE SEUL N'EST PAS UNE CLÉ, UNE LETTRE SEULE SI.
                // Les alias d'AniList sont écrits dans toutes les langues, et
                // une fois le cyrillique ou le japonais retiré il ne reste
                // parfois qu'un chiffre : « Сага о Винланде 2 » laissait la
                // clé « 2 », et taper « 2 » payait 200 m.
                //
                // ⚠️ MAIS « AU MOINS DEUX CARACTÈRES » ÉTAIT TROP LARGE, et
                // la mesure l'a dit : l'anime qui s'appelle « K » devenait
                // injouable sous son propre nom. Un chiffre isolé n'est le
                // titre de rien ; une lettre isolée, si. Et ça n'ouvre
                // aucune porte : on ne donne qu'UNE réponse par question,
                // donc essayer les vingt-six lettres n'est pas une
                // stratégie, c'est un tour perdu.
                if (!k || (k.length < 2 && !/[a-z]/.test(k))) return;
                // ⚠️ UN NOM ÉCRIT DANS UNE AUTRE ÉCRITURE N'EST PAS UNE CLÉ
                // (18 déc. 2026). Ce qu'il en reste une fois le japonais ou
                // le cyrillique retiré est un débris : l'alias « ニコライ・G »
                // de Nikolai Gogol donnait la clé « g », et « G » payait Gogol
                // à la place de G. de Reborn, vu par Adem.
                if (/[^\P{L}\p{Script=Latin}]/u.test(String(n))) return;
                clefs.add(k);
                const mots = String(n).trim().split(/\s+/);
                if (mots.length > 1) clefs.add(A.norm(mots.slice().reverse().join(' ')));
            };
            const noms = [p[0], ...(p[1] || []), p[2], p[3]].filter(Boolean);
            noms.forEach(poser);
            // ⚠️ LES NOMS FRANÇAIS D'`ALIAS_FR` ENTRENT AUSSI DANS LA LISTE.
            // Ils n'existaient que dans l'index global : une question de
            // série compare aux clefs de SA liste, et « C-17 » tombait dans
            // le vide sur « Cite un personnage de Dragon Ball Z » alors que
            // c'est le nom de la VF (9 déc. 2026). Pas sur une question
            // d'initiale : « C-13 » n'est pas un nom qui commence par C.
            if (src.type !== 'initiale') {
                for (const [clef, cible] of Object.entries(A.ALIAS_FR)) {
                    if (clefs.has(A.norm(cible))) clefs.add(clef);
                }
            }
            // ⚠️ LA RARETÉ DIT COMBIEN ON GAGNE, LA NOTORIÉTÉ COMBIEN ON
            // PEUT GAGNER. Sans ce `min`, un figurant à deux favoris dans
            // une série que personne n'a lue vaudrait 1 700 m — et le mode
            // se gagnerait en apprenant vingt noms par cœur. Voir
            // `plafondSerie` dans le socle, qui explique le barème.
            // ⚠️ PALIER 1 = COMMUN, 6 = RARE : plafonner, c'est donc prendre
            // le PLUS PETIT des deux, pas le plus grand.
            // ⚠️ DEUX PLAFONDS, PAS UN : la notoriété de la SÉRIE, et le
            // cas des zéro favori, qui n'ont pas de rareté mesurable du
            // tout. C'est le second qui rend le catalogue complet jouable
            // — voir `plafondFavoris` dans le socle.
            // ── ⚠️ LE NOM AFFICHÉ DOIT ÊTRE UN NOM QU'ON PEUT TAPER ──────
            // Posé le 4 décembre 2026, après mesure : 0,91 % des entrées de
            // liste étaient injouables PAR LEUR PROPRE NOM AFFICHÉ.
            //
            // Deux causes, une seule réparation. La première est arrivée
            // avec le rangement par initiale sur TOUS les noms : « L
            // Lawliet » figure désormais dans la liste des R, par son alias
            // « Ryuga Hideki » — à bon droit, mais affiché « L Lawliet » sur
            // une question en R, il a l'air d'une erreur. Le dévoilement de
            // fin et les indices « les plus citées » le montraient tel quel.
            // La seconde est plus ancienne : « Ou » se normalise en « o »,
            // une seule lettre, donc ce n'est pas une clé — le personnage
            // n'était atteignable que par son alias « Wang ».
            //
            // On affiche donc LE NOM PAR LEQUEL IL ENTRE DANS CETTE
            // LISTE-CI : le premier qui soit à la fois une vraie clé et,
            // pour une question par initiale, de la bonne lettre.
            const utilisable = (n) => {
                const k = A.norm(n);
                if (!k || !clefs.has(k)) return false;
                return src.type !== 'initiale' || k[0] === src.clef;
            };
            // ⚠️ ET ON RETIRE LA PARENTHÈSE D'ÉCRITURE. Les alias d'AniList
            // trimballent souvent leur original : « Hachibi (八尾) ». Affiché
            // tel quel au dévoilement, c'est illisible et ça n'apprend rien.
            // On ne coupe QUE si la parenthèse ne contient aucune lettre
            // latine — sinon on amputerait un vrai titre.
            // (`sansOriginal`, en tête de fichier.)
            const propre = sansOriginal;
            const brut = A.palierParFavoris(p[4] || 0, max);
            // ⚠️ PAR INITIALE, LE NOM COMPLET PLUTÔT QUE LE NOM DE FAMILLE
            // SEUL. Vu le 5 décembre 2026 en suggestion : « Ackerman » sur une
            // question en A. On cherche d'abord un nom en plusieurs mots qui
            // passe, retournés compris — « Ackerman Mikasa » —, et seulement
            // ensuite un mot seul. Pas « Mikasa Ackerman » : il commence par M
            // et serait refusé sur une question en A.
            let affiche = null;
            if (src.type === 'initiale') {
                // Le VRAI nom seulement (le nom AniList, prénom + nom) : les
                // alias en plusieurs mots sont souvent des surnoms — « Auto
                // Memories Doll » pour Violet — et ne sont pas des noms.
                const vrais = [p[0], [p[2], p[3]].filter(Boolean).join(' ')].filter(Boolean);
                const complets = vrais.flatMap((n) => {
                    const m = String(n).trim().split(/\s+/);
                    return m.length > 1 ? [n, m.slice().reverse().join(' ')] : [];
                });
                affiche = complets.find(utilisable) || null;
            }
            // ⚠️ SUR UNE LETTRE, PAS DE REPLI SUR SON VRAI NOM : « Levi »
            // était suggéré sur une question en J, où il n'entrait que par
            // un alias devenu inutilisable (vu par Adem, 26 déc. 2026).
            // Aucun nom de la bonne lettre : il n'est pas de cette liste.
            const choisi = affiche || noms.find(utilisable)
                || (src.type === 'initiale' ? null : p[0]);
            if (!choisi) return null;
            // `parSurnom` : il n'entre dans cette liste que par un alias
            // (« Straw Hat » pour Luffy, en S). Valable comme réponse, mais
            // pas comme suggestion — voir `texteAffiche` dans server-dive.js.
            const parSurnom = ![p[0], p[2], p[3]].includes(choisi)
                && !(affiche && affiche === choisi);
            return { nom: propre(choisi), parSurnom,
                     palier: Math.min(brut, A.plafondSerie(p[6]), A.plafondFavoris(p[4])),
                     clefs: [...clefs], poids: p[4] || 0 };
        }).filter((e) => e && e.clefs.length);
    }

    // Œuvres : le rang décide, la liste est déjà triée par popularité.
    const table = src.type === 'genre' ? parGenre
        : src.type === 'tag' ? parTag
            : src.type === 'studio' ? parStudio : parAnnee;
    // ⚠️ Les index sont remplis DANS L'ORDRE de `A.oeuvres`, qui est trié par
    // popularité décroissante — donc la liste sort déjà classée, et le rang
    // vaut directement le percentile. Un `sort` ici serait non seulement
    // inutile mais faux : il casserait l'ordre sur les ex æquo.
    const membres = table.get(src.type === 'annee' ? src.an : src.idx) || [];
    // ⚠️ SEULES LES COTABLES SE CLASSENT ENTRE ELLES, et c'est tout l'objet
    // de ces deux lignes. `membres` arrive trié par popularité décroissante,
    // donc les cotables sont en tête : un compteur suffit, et il ne bouge
    // pas quand le catalogue s'ouvre. Compter `membres.length` ici, c'était
    // laisser 86 000 œuvres inconnues diluer le centile de toutes les
    // autres — voir `cotable` dans le socle, qui raconte la mesure.
    const total = membres.reduce((n, i) => n + (A.cotable(oeuvres[i][2]) ? 1 : 0), 0);
    let rang = -1;
    // La tête de la liste : l'œuvre cotable la plus suivie. Voir palierParEcart (socle).
    const tete = membres.reduce((m, i) => Math.max(m, A.cotable(oeuvres[i][2]) ? (oeuvres[i][2] || 0) : 0), 0);
    return membres.map((i) => {
        const o = oeuvres[i];
        const clefs = new Set();
        // ⚠️ POUR UNE ŒUVRE, ON N'ACCEPTE QUE LE TITRE ENTIER ET SES ALIAS —
        // jamais le premier mot seul, et c'est un retour en arrière assumé.
        //
        // J'avais ajouté « le premier mot du titre à partir de quatre
        // lettres », par symétrie avec les prénoms : « Shingeki » pour
        // Shingeki no Kyojin, « Jujutsu » pour Jujutsu Kaisen. Adem l'a
        // arrêté le 2 décembre 2026, et il avait raison — un prénom désigne
        // quelqu'un, le premier mot d'un titre ne désigne souvent rien :
        // « Dragon » vaut Dragon Ball ou Dragon Quest, « Attack » et « My »
        // n'identifient aucune œuvre, et « Shingeki » lui-même est partagé
        // avec Shingeki no Bahamut.
        //
        // Ce qu'on ne perd presque pas : AniList livre déjà plusieurs alias
        // par œuvre — « Shingeki no Kyojin » est reconnu comme alias
        // d'Attack on Titan, « AoT » aussi. Les variantes utiles sont donc
        // déjà là, nommées une par une plutôt que devinées par découpage.
        // ⚠️ ET ON ÉCARTE LES TITRES VOLÉS. Sans ce test, « demon slayer »
        // était compté « Onigiri » dans la liste d'une question même après
        // que le socle l'eut retiré de son index : la liste se fabrique ici,
        // à partir des titres bruts. Voir `repererLesVols`.
        // ⚠️ ET UN CHIFFRE SEUL N'EST PAS UNE CLÉ, pour la même raison que
        // chez les personnages : « Сага о Винланде 2 » ne laisse que « 2 »
        // une fois le cyrillique retiré, et taper « 2 » payait 200 m sur une
        // question MAPPA. Une LETTRE seule reste une clé, elle : l'anime
        // « K » s'appelle vraiment comme ça.
        [o[0], ...(o[1] || [])].forEach((n) => {
            const k = A.norm(n);
            if (k && (k.length >= 2 || /[a-z]/.test(k)) && !A.estVolee(k)) clefs.add(k);
        });
        // ⚠️ LE TITRE AVANT LES DEUX-POINTS EST UNE CLÉ (18 déc. 2026). Vu par
        // Adem sur « un anime de fantasy » : « Mushoku Tensei » était refusé,
        // AniList ne connaissant que « Mushoku Tensei: Jobless Reincarnation ».
        // Même trou pour Boruto, Seraph of the End, Danganronpa, Arifureta,
        // Wistoria, Wandering Witch… — une douzaine dans les 600 premières.
        // Six lettres au moins, et dix si ça commence par « the » (« The
        // Last: Naruto the Movie » ne s'appelle pas « The Last »). À clé
        // partagée le plus suivi gagne (`correspondre`).
        [o[0], ...(o[1] || [])].forEach((n) => {
            const m = /^(.+?)\s*:\s/.exec(n || '');
            if (!m) return;
            const k = A.norm(m[1]);
            if (!k || k.length < 6 || !/[a-z]/.test(k) || A.estVolee(k)) return;
            if (/^the/.test(k) && k.length < 10) return;
            clefs.add(k);
        });
        // Les abréviations d'un mot, nommées une par une dans le socle.
        const courts = A.raccourcisDe(o[0]);
        if (courts) courts.forEach((m) => clefs.add(m));
        // ⚠️ UNE SAISON RÉPOND AUSSI AU NOM DE SA SÉRIE, ET À SES SIGLES SANS
        // LE NUMÉRO (8 déc. 2026). Vu par Adem sur « un anime de 2018 » : la
        // suggestion affichait L'Attaque des Titans (Season 3), il tape
        // « aot »… et c'est le FILM « The Roar of Awakening » qui paie, 1 000 m
        // plus bas. AniList ne donne à la saison 3 que « AoT 3 » / « SnK 3 »,
        // et au film « AoT » / « SnK » tout courts : la seule clé exacte
        // était au film. On pose donc sur une saison la forme sans saison de
        // chaque titre (« Attack on Titan », « Shingeki no Kyojin ») et ses
        // sigles amputés du numéro final (« aot3 » → « aot ») ; à clé
        // partagée le plus suivi gagne (`correspondre`), donc la saison
        // passe devant le film. Les sigles seulement (six lettres au plus) :
        // amputer le chiffre d'un vrai titre en ferait un autre titre.
        if (A.sansSaison(o[0]) !== o[0]) {
            [o[0], ...(o[1] || [])].forEach((n) => {
                const k = A.norm(A.sansSaison(n));
                if (k && k.length >= 2 && !A.estVolee(k)) clefs.add(k);
                const brut = A.norm(n), sigle = brut.replace(/\d+$/, '');
                if (brut.length <= 6 && sigle !== brut && sigle.length >= 2 && /[a-z]/.test(sigle) && !A.estVolee(sigle)) clefs.add(sigle);
            });
        }
        // ⚠️ MÊME PLAFOND QUE POUR LES PERSONNAGES, et il est encore plus
        // nécessaire ici : `palierParRang` est RELATIF à la liste, donc le
        // bas d'une question large vaut 1 700 m quelle que soit la question.
        // `i` est l'index dans `A.oeuvres`, triée par popularité : c'est
        // donc le rang de notoriété ABSOLU, celui qu'il faut.
        // Une œuvre que moins de mille personnes suivent est citable, mais
        // au plancher : elle n'a pas de rareté mesurable, et l'apprendre
        // par cœur ne doit pas valoir une plongée.
        const palier = A.cotable(o[2])
            ? (++rang, Math.min(A.palierParEcart(o[2], tete), A.plafondOeuvre(i)))
            : A.PLANCHER;
        // ⚠️ ON AFFICHE LA SÉRIE, PAS LA SAISON, ET EN FRANÇAIS SI ON PEUT —
        // voir `titreAffiche` dans le socle. Le nom affiché devient aussi une
        // clé : ce qu'on montre doit pouvoir se taper (les bots le tapent).
        // Le titre AniList reste dans `titre`, c'est lui qui juge les débuts
        // de titre.
        const nom = A.titreAffiche(o[0]);
        if (nom !== o[0]) {
            const k = A.norm(nom);
            if (k && k.length >= 2 && !A.estVolee(k)) clefs.add(k);
        }
        return { nom, titre: o[0], palier, clefs: [...clefs], poids: o[2] || 0 };
    }).filter((e) => e.clefs.length);
}

module.exports = {
    construire, tirer, listeReponses, jouable,
    GENRES_FR, TAGS_FR, INITIALES,
    // ⚠️ UN ACCESSEUR, PAS LA VALEUR : `MANUELLES` est réaffectée quand on
    // relit `dive-sur-mesure.json`. Figée à l'export, elle rendrait pour
    // toujours le socle du démarrage.
    get MANUELLES() { return MANUELLES; },
    get RETIREES() { return RETIREES; },
    get FORCEES() { return FORCEES; },
    MANUELLES_SOCLE,
    catalogue, recharger, FICHIER_SUR_MESURE,
};
