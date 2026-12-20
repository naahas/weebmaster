// ══════════════════════════════════════════════════════════════
// 🕵️ CODANIME — le moteur, puis son raccord au salon
// ══════════════════════════════════════════════════════════════
//
// Deux équipes, une grille de 25 portraits communs. Chaque équipe doit
// retrouver LES SIENS avant l'autre, guidée par un espion qui seul voit la
// répartition. L'espion annonce UN MOT et UN NOMBRE ; ses agents marquent les
// cartes ; à la clôture elles se retournent une par une, et la première qui
// n'est pas la leur coupe tout.
//
// ── Ce qui ne se devine pas en lisant le code ──────────────────────
//
// ⚠️ L'ESPION EST FIXE POUR TOUTE LA PARTIE, et ce n'est pas un choix de
// confort : il a vu la clef. S'il redevenait agent au tour suivant, il
// connaîtrait les 25 cartes et devinerait sans se tromper. Une rotation n'est
// possible qu'ENTRE deux manches, jamais à l'intérieur de l'une.
//
// ⚠️ LES PORTRAITS VOYAGENT SOUS JETON. Le nom du fichier dit qui est le
// personnage, et comme on n'affiche pas les noms, le lire dans l'onglet réseau
// rendrait la moitié du jeu gratuite. Même raison que Rush et Ascension —
// voir jetons-images.js.
//
// ⚠️ LA COULEUR D'UNE CARTE NE SORT JAMAIS VERS UN AGENT. `grillePourAgent`
// ne renvoie que ce qui est déjà retourné. Masquer côté client aurait laissé
// la clef entière dans la charge réseau, ce qui est exactement ce qu'on
// protège ici.
//
// ⚠️ L'INDICE N'EST PAS TAPÉ. Il se dit à la voix — il est public de toute
// façon, seule la répartition est secrète. L'espion ne transmet que le NOMBRE.
// C'est ce qui évite la saisie de texte au doigt.
//
// ⚠️ « MÊME SÉRIE » EST UN INDICE INTERDIT, mais le serveur ne peut pas
// l'arbitrer puisqu'il ne voit pas le mot. La règle vit donc dans l'écran de
// l'espion, qui la rappelle. Le jour où l'indice passera par le serveur, c'est
// ici qu'il faudra le refuser — on a le champ `anime` sur chaque carte.

const TAILLE = 25;
// Le côté de la grille : cinq. Écrit une fois — la position d une carte
// dans le journal (« 3x5 ») s en déduit, et un 5 posé en dur à côté d un
// autre 5 finit toujours par diverger.
const COTE = 5;
// 9 / 8 / 7 / 1 — la répartition du jeu d'origine à 25 cartes. Celle qui a 9
// commence, et ce surnombre est exactement ce qui compense le fait de jouer
// en premier : ne pas les délier.
const CAMP_PREMIER = 9;
const CAMP_SECOND = 8;
const NEUTRES = 7;

// ⚠️ NEUF, et deux valeurs spéciales. L'indice annonce combien de cartes le
// mot couvre, et l'équipe a droit à `n + 1` coups — le « +1 » sert à rattraper
// un ancien indice resté en plan, et c'est la meilleure couche de stratégie
// du jeu. Deux cas donnent des coups ILLIMITÉS :
//
//   0  — « évitez tout ça ». L'espion ne couvre aucune carte, il en écarte.
//   ∞  — « débrouillez-vous avec tous les indices d'avant ». Fin de partie.
//
// Les deux sont mécaniquement identiques ; seule l'intention diffère, et
// c'est l'espion qui la porte à la voix. Le jeu d'origine fait exactement ça.
const INDICE_MAX = 9;
// ⚠️ `-1` ET PAS `Infinity` : la valeur traverse une socket, donc JSON, et
// `Infinity` s'y sérialise en `null`. Le client recevait alors un indice sans
// nombre, impossible à distinguer d'un indice cassé.
const INDICE_INFINI = -1;
const AGENTS_MAX = 3;
// ⚠️ Au plus trois portraits de la même série dans une grille. Sans ce
// plafond, Naruto et One Piece pèsent 60 % du vivier et l'on se retrouve avec
// six bandeaux frontaux côte à côte : les crochets visuels s'annulent, et
// comme « nommer une série » est un indice interdit, ces cartes deviennent
// muettes. Mesuré sur le vivier d'amorce.
const MAX_PAR_SERIE = 3;

// ══════════════════════════════════════════════════════════════
// 🎬 LE RÉGLAGE « SÉRIE »
// ══════════════════════════════════════════════════════════════
//
// ⚠️ UNE SÉRIE N'EST PROPOSÉE QUE SI ELLE A DE QUOI REMPLIR UN PLATEAU, soit
// vingt-cinq portraits tous différents. Le tiroir se construit donc depuis les
// DONNÉES, au démarrage : on ajoute des portraits, la série apparaît toute
// seule. Une liste écrite à la main à côté aurait vieilli au premier ajout, et
// proposé une série qui n'a pas de quoi jouer.
//
// ℹ️ À exactement vingt-cinq, le plateau montre chaque fois les mêmes visages
// — mais jamais aux mêmes places, et jamais des mêmes couleurs : le tirage
// mélange les deux séparément. C'est assumé, une série de niche vaut mieux
// jouée que pas proposée.
const SERIE_DEFAUT = 'overall';
// Les agrégats, qui ne sont pas des séries. ⚠️ `big3` est écrit ici et nulle
// part ailleurs : c'est le même trio que le filtre du quiz et du Rush, et deux
// définitions auraient fini par diverger.
const GROUPES = {
    big3: { nom: 'Big 3', animes: ['One Piece', 'Naruto', 'Bleach'] },
    // ⚠️ CELUI-CI SE LIT SUR LES PERSONNAGES, pas sur leur série : être le
    // héros de son manga n'est pas une propriété de la série. Le drapeau vit
    // donc dans les données, sur l'entrée — une liste d'identifiants écrite
    // ici aurait été une seconde écriture du vivier, qui aurait silencieusement
    // désigné des personnages retirés depuis.
    //
    // ℹ️ C'est le seul filtre dont les cartes viennent toutes de séries
    // DIFFÉRENTES. L'indice y change de nature : on ne peut plus s'appuyer sur
    // un uniforme ou un village commun, il reste la couleur, l'arme, l'âge —
    // ce qui le rend plus facile pour une table qui ne partage pas les mêmes
    // lectures, et c'est précisément à ça qu'il sert.
    protago: { nom: 'Protagonistes', drapeau: 'protago' },
};

// L'identifiant d'une série, pour l'URL et l'état : « My Hero Academia » →
// « myheroacademia ». ⚠️ Le NOM reste la vérité, l'identifiant n'est qu'une
// clef — on ne reconstruit jamais le nom depuis lui.
const clefSerie = (anime) => String(anime).toLowerCase().replace(/[^a-z0-9]+/g, '');

// ════════════════════════════════════════════════════════════════
// ⚠️ `serieSeule` — LE PORTRAIT QUI NE SORT QUE CHEZ LUI
// ════════════════════════════════════════════════════════════════
// Un personnage marqué ainsi n'est tiré QUE si sa propre série est cochée. Il
// n'entre ni dans Overall, ni dans Big 3, ni dans aucun groupe.
//
// Il existe pour une raison précise : pousser une série jusqu'à vingt-cinq
// demande d'aller chercher des SECONDS RÔLES, et un second rôle est une bonne
// carte entre gens qui connaissent la série, une carte muette ailleurs. Versés
// dans Overall, ces portraits-là ne font pas grandir le jeu, ils le diluent —
// une grille mélangée où trois visages sur vingt-cinq ne parlent à personne
// rend l'indice impossible à donner autant qu'à lire. Le drapeau permet donc
// d'approfondir une série SANS toucher au vivier commun.
//
// ⚠️ IL NE SE DEVINE PAS DEPUIS LES DONNÉES et ne doit pas essayer : « ce
// personnage est-il connu ? » n'est pas une question que le code peut trancher.
// C'est un choix porté à la main, entrée par entrée.
//
// ℹ️ LES CINQUANTE-ET-UNE VIGNETTES D'AVANT N'EN PORTENT PAS. Demon Slayer,
// JoJo, Attack on Titan et Hunter Hunter ont été menés à vingt-six par des
// seconds rôles qui, eux, sont bien dans Overall. On ne les rattrape pas
// rétroactivement : c'est du jeu déjà éprouvé, et le drapeau ne vaut que pour
// la suite. Le jour où l'on voudra trancher, c'est une passe de données, pas
// une passe de code.
const horsMelange = (p) => !p.serieSeule;

// ⚠️ UN GROUPE SE DIT DE DEUX FAÇONS, et il faut les deux : par ses SÉRIES
// (Big 3) ou par un DRAPEAU porté par le personnage (Protagonistes). Écrit
// deux fois — une fois pour compter, une fois pour filtrer — le jour où l'on
// ajoute un genre de groupe, le tiroir proposerait une entrée que le tirage ne
// saurait pas remplir. Une seule fonction, lue par les deux.
// ⚠️ UN GROUPE NE PREND JAMAIS UN `serieSeule`, quelle que soit sa façon de
// se dire : c'est ici, à l'entrée unique, que la règle se tient. L'écrire
// dans chaque appelant aurait laissé passer le prochain groupe ajouté.
function membresDuGroupe(vivier, g) {
    if (!g) return [];
    const ouvert = vivier.filter(horsMelange);
    if (g.drapeau) return ouvert.filter(p => p[g.drapeau]);
    return ouvert.filter(p => g.animes.includes(p.anime));
}

// Ce que le tiroir a le droit de proposer, vivier en main.
function seriesJouables(vivier, taille = TAILLE) {
    const parAnime = new Map();
    for (const p of vivier) parAnime.set(p.anime, (parAnime.get(p.anime) || 0) + 1);

    // ⚠️ OVERALL NE COMPTE QUE CE QU'IL TIRE. Compter tout le vivier ici
    // annoncerait « Overall (317) » pour un tirage qui n'en voit que 312 — et
    // ce genre d'écart ne se remarque jamais, il se subit.
    // ℹ️ Les SÉRIES, elles, comptent tout : cocher Naruto donne bien ses
    // quarante-et-un portraits, drapeau ou pas. C'est exactement l'asymétrie
    // que le drapeau existe pour produire.
    const liste = [{ id: SERIE_DEFAUT, nom: 'Overall', n: vivier.filter(horsMelange).length }];
    for (const [id, g] of Object.entries(GROUPES)) {
        const n = membresDuGroupe(vivier, g).length;
        if (n >= taille) liste.push({ id, nom: g.nom, n });
    }
    // Les séries, de la mieux fournie à la moins fournie : c'est l'ordre dans
    // lequel on les regarde quand on cherche de la variété.
    [...parAnime.entries()]
        .filter(([, n]) => n >= taille)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .forEach(([anime, n]) => liste.push({ id: clefSerie(anime), nom: anime, n }));
    return liste;
}

// Le vivier réduit au réglage. ⚠️ Il RETOMBE SUR TOUT si le filtre ne donne
// pas de quoi jouer : un portrait retiré des données ne doit pas rendre un
// salon impossible à démarrer, surtout un salon ouvert avant le retrait.
//
// ════════════════════════════════════════════════════════════════
// ⚠️ IL PREND MAINTENANT PLUSIEURS SÉRIES, ET IL ACCEPTE ENCORE UNE
// CHAÎNE. Le réglage était une série unique ; il devient une liste, et
// les salons déjà ouverts — comme les appels directs à la route —
// continuent de passer une chaîne. Normaliser ici plutôt qu'aux six
// endroits qui appellent cette fonction, c'est une seule ligne à tenir.
//
// ⚠️ « OVERALL » DANS LA LISTE ANNULE LA LISTE. Choisir « tout » ET
// « Naruto » ne veut rien dire de plus que « tout » : la réunion des
// deux EST tout. Plutôt que d'empêcher la combinaison dans l'écran, on
// la rend inoffensive ici.
//
// ⚠️ ET LA RÉUNION DÉDOUBLONNE PAR IDENTITÉ D'OBJET. Un personnage peut
// appartenir à plusieurs groupes — un héros de Jump est dans sa série ET
// dans le groupe qui la contient. Sans le crible, cocher les deux lui
// donnerait deux chances d'être tiré, et la grille pencherait vers lui
// sans que personne ne comprenne pourquoi.
// ════════════════════════════════════════════════════════════════
function vivierPour(vivier, series, taille = TAILLE) {
    const liste = (Array.isArray(series) ? series : [series]).filter(Boolean);
    // Le vivier commun, celui d'« Overall » : tout sauf les portraits réservés
    // à leur série. C'est aussi le filet de secours plus bas.
    const ouvert = vivier.filter(horsMelange);
    if (!liste.length || liste.includes(SERIE_DEFAUT)) return ouvert;

    const vus = new Set();
    const reduit = [];
    for (const serie of liste) {
        const g = GROUPES[serie];
        const part = g
            ? membresDuGroupe(vivier, g)
            : vivier.filter(p => clefSerie(p.anime) === serie);
        for (const p of part) {
            if (vus.has(p)) continue;
            vus.add(p);
            reduit.push(p);
        }
    }
    // ⚠️ LE FILET RETOMBE SUR LE VIVIER OUVERT, pas sur tout. Un salon dont le
    // filtre ne donne plus de quoi jouer doit pouvoir démarrer — mais en
    // mélangé, et un mélangé ne contient pas de `serieSeule`.
    return reduit.length >= taille ? reduit : ouvert;
}

const serieValide = (vivier, serie) => seriesJouables(vivier).some(s => s.id === serie);

// ⚠️ UNE LISTE VIDE EST VALIDE, et elle veut dire « tout ». Refuser le
// vide obligerait l'écran à garder au moins une case cochée, donc à
// empêcher de décocher la dernière — un bouton qui ne répond pas, pour
// protéger un état qui a déjà un sens parfaitement clair.
function seriesValides(vivier, liste) {
    if (!Array.isArray(liste)) return false;
    if (liste.length > 24) return false;   // garde-fou : on coche, on ne colle pas
    return liste.every(s => serieValide(vivier, s));
}

// ════════════════════════════════════════════════════════════════
// LE TEMPS DE RÉFLEXION DE L'ESPION — désormais réglable
// ════════════════════════════════════════════════════════════════
// ⚠️ IL ÉTAIT FIXE À 30 s, ET C'ÉTAIT DÉFENDABLE : on l'avait écrit comme
// « un garde-fou contre un espion absent, pas un paramètre de jeu ».
// L'usage a tranché autrement. Trente secondes suffisent à TROUVER un
// mot quand la grille est faite de séries qu'on connaît par cœur ; elles
// ne suffisent pas à en trouver un bon quand il faut relier quatre
// portraits de quatre animes différents. Et un espion pressé donne un
// indice à 1, ce qui vide le mode de ce qui en fait l'intérêt.
// ⚠️ LE PAS EST DE 20 s, PAS DE 15 COMME « PAR CARTE ». Les deux curseurs
// ne mesurent pas la même chose : l'un borne UN coup, l'autre toute une
// réflexion. Un pas plus large se lit mieux sur une plage qui va jusqu'à
// trois minutes, et il évite de confondre les deux réglages d'un coup
// d'œil puisqu'ils n'affichent jamais les mêmes nombres.
const DUREE_INDICE_MIN = 20;
const DUREE_INDICE_MAX = 180;
const DUREE_INDICE_PAS = 20;
const DUREE_INDICE_DEFAUT = 40;
function dureeIndiceValide(d) {
    return Number.isInteger(d) && d >= DUREE_INDICE_MIN
        && d <= DUREE_INDICE_MAX && d % DUREE_INDICE_PAS === 0;
}

// ⚠️ Un INTERVALLE, pas une liste de trois valeurs. Le temps qu'il faut à un
// espion dépend trop du salon — quatre habitués vont trois fois plus vite que
// quatre curieux — pour qu'on puisse deviner trois bons crans. Le pas de 15 s
// garde le curseur lisible sans lui donner 150 positions.
// ⚠️ C'EST UN TEMPS PAR TOUR, pas par carte — et le défaut remonte donc de
// 45 s à 90. Il était tombé à 45 quand l'horloge se rechargeait à chaque
// bonne carte : quarante-cinq secondes pour désigner UNE carte, c'était
// confortable. Maintenant que les mêmes secondes doivent couvrir le tour
// entier, les garder reviendrait à diviser le temps par trois sans que
// personne ne l'ait demandé. Quatre-vingt-dix est la valeur qu'avait le
// mode la dernière fois que le chrono portait sur le tour.
// ⚠️ Et ça ne touche QUE les salons neufs : un salon déjà ouvert garde le
// réglage qu'il a en mémoire, l'hôte le déplace au curseur.
const DUREE_MIN = 30;
const DUREE_MAX = 180;
const DUREE_PAS = 15;
const DUREE_TOUR_DEFAUT = 90;
// ⚠️ ANCIEN DÉFAUT, GARDÉ COMME SEUL REPLI. Ce nombre a longtemps été LA
// durée de réflexion de l'espion, fixe et non réglable. Elle l'est
// désormais (voir `dureeIndiceValide` plus haut, et `etat.dureeIndice`).
// La constante ne sert plus qu'aux salons ouverts avant le changement,
// dont l'état en mémoire n'a pas encore le champ.
const DUREE_INDICE = 30;
function dureeValide(d) {
    return Number.isInteger(d) && d >= DUREE_MIN && d <= DUREE_MAX && d % DUREE_PAS === 0;
}
// Le temps qu'on laisse à la DERNIÈRE carte avant d'annoncer le vainqueur.
//
// ⚠️ IL EN FAUT, et il ne faut pas plus. Sans pause, la fin partait à
// l'instant où la carte se retournait : on passait au classement sans avoir
// vu l'assassin noircir, c'est-à-dire qu'on ratait le seul moment où le mode
// fait peur. Mais deux secondes, essayées en jeu, traînaient — le balayage
// finit à 560 ms, et le reste n'est plus qu'une image fixe sur laquelle on
// attend. Une seconde laisse l'animation se jouer en entier et un battement
// pour lire la couleur, puis le plateau s'efface en fondu (520 ms de plus,
// côté client) et le classement arrive.
const FIN_PAUSE = 1000;

// Le battement entre deux cartes d'une même salve. C'est le suspense : on ne
// sait pas encore si le tour continue. Trop court, la salve devient un bloc.
const BATTEMENT = 1400;

// ── IL N'Y A PLUS DE SEUIL DE VOIX ─────────────────────────────────
//
// ⚠️⚠️ IL Y A EU UNE FONCTION `seuil(nbAgents)` ICI, ET ELLE A GOUVERNÉ LE
// MODE. Elle rendait l'UNANIMITÉ des agents présents — 1→1, 2→2, 3→3 — et
// deux gestes en dépendaient : retourner une carte, et rendre la main. Elle
// était arrivée avec la règle « une erreur arrête le tour », l'idée étant
// que personne ne doit être mis en minorité sur un clic qui coûte le tour
// entier.
//
// CE QUI L'A FAIT TOMBER : le jeu réel à plusieurs agents. Un camp qui
// vient de se mettre d'accord à voix haute devait ressaisir cet accord en
// clics, chacun sur sa carte, et le chrono ne s'arrêtait pas pendant ce
// temps-là. L'unanimité n'achetait donc pas de la prudence — la table se la
// donne déjà en parlant — elle achetait de l'attente. Et le pire cas était
// le plus courant : trois agents, deux qui ont cliqué, un qui regarde
// ailleurs, et un tour qui meurt sur une carte que tout le monde avait vue.
//
// CE QUI LA REMPLACE, DES DEUX CÔTÉS :
//   · une carte → un agent engage SEUL, sur sa propre marque. Voir
//     `peutEngager` et la doctrine des marques juste en dessous.
//   · « on s'arrête » → le premier clic rend la main pour le camp. Voir
//     `passer`.
//
// ⚠️ IL NE RESTE DONC AUCUN COMPTE DE VOIX DANS LES RÈGLES. Les marques
// subsistent, mais comme un LANGAGE entre agents — « je suis dessus toi
// aussi ? » — jamais comme un compteur qui déclenche quelque chose. C'est
// aussi pourquoi le client ne reçoit plus de champ `seuil` : rien ne se
// compare plus à rien.

// Combien de cartes l'équipe a le droit de retourner avec cet indice.
//
// ⚠️ `n + 1`, et c'est la règle qui porte tout le mode : le « +1 » est le
// coup de rattrapage, celui où l'on retente un indice du tour d'avant resté
// en plan. Sans lui, un indice à 2 n'est qu'une liste de deux cartes.
// ⚠️ `0` et `∞` donnent des coups ILLIMITÉS, pas `1` et pas `∞+1` : voir
// INDICE_MAX. Le tour ne s'arrête alors que sur une erreur, sur le chrono, ou
// parce que l'équipe choisit de s'arrêter — d'où le bouton, qui n'est plus
// facultatif dans ces deux cas.
function coupsPour(nombre) {
    if (nombre === INDICE_INFINI || nombre === 0) return Infinity;
    return nombre + 1;
}

// L'indice est-il recevable ? 0 et ∞ passent toujours ; au-delà, on borne au
// plafond ET à ce qu'il reste à trouver — annoncer 7 quand il reste 2 cartes
// ne veut rien dire.
function indiceValide(nombre, restant) {
    if (nombre === INDICE_INFINI || nombre === 0) return true;
    if (!Number.isInteger(nombre) || nombre < 0) return false;
    return nombre <= Math.min(INDICE_MAX, restant);
}

function melanger(tab, alea) {
    const t = tab.slice();
    for (let i = t.length - 1; i > 0; i--) {
        const j = Math.floor(alea() * (i + 1));
        [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
}

// ── Le tirage de la grille ─────────────────────────────────────────
//
// On ne pioche pas 25 portraits au hasard : on plafonne par série (voir
// MAX_PAR_SERIE). Le tirage passe donc par les séries, puis par les
// personnages de chacune.
//
// ⚠️ Si le vivier est trop pauvre pour honorer le plafond, on complète en
// l'ignorant plutôt que de rendre une grille incomplète : une grille à 23
// cartes casserait la répartition 9/8/7/1 en silence.
function tirerPersonnages(vivier, alea, taille = TAILLE, maxParSerie = MAX_PAR_SERIE) {
    const parSerie = new Map();
    for (const p of vivier) {
        if (!parSerie.has(p.anime)) parSerie.set(p.anime, []);
        parSerie.get(p.anime).push(p);
    }

    const choisis = [];
    const series = melanger([...parSerie.keys()], alea);
    // ⚠️ LE PLAFOND SAUTE QUAND IL N'Y A QU'UNE SÉRIE. Il existe pour répartir
    // — sans lui, Naruto et One Piece pèsent 60 % d'un vivier mélangé. Sur un
    // vivier d'une seule série il n'a plus rien à répartir : il laissait le
    // tour de table prendre trois cartes, et les vingt-deux autres tombaient
    // dans la voie de secours plus bas. Le résultat était bon par accident ;
    // ici il l'est par construction, et c'est ce que le réglage promet —
    // vingt-cinq au hasard parmi tous ceux de la série.
    if (parSerie.size <= 1) maxParSerie = taille;
    // Un tour de table par série, autant de fois qu'il faut : ça répartit au
    // lieu de vider la première série rencontrée.
    for (let passe = 0; passe < maxParSerie && choisis.length < taille; passe++) {
        for (const s of series) {
            if (choisis.length >= taille) break;
            const restants = parSerie.get(s).filter(p => !choisis.includes(p));
            if (!restants.length) continue;
            choisis.push(melanger(restants, alea)[0]);
        }
    }

    if (choisis.length < taille) {
        const reste = melanger(vivier.filter(p => !choisis.includes(p)), alea);
        for (const p of reste) {
            if (choisis.length >= taille) break;
            choisis.push(p);
        }
    }

    return melanger(choisis.slice(0, taille), alea);
}

// Distribue les camps sur des portraits déjà tirés.
// ⚠️ `avecAssassin` à faux ne RETIRE pas une carte, il la change en
// PASSANT. La grille doit rester à vingt-cinq : c'est le 5×5 qu'on scanne,
// et les deux camps gardent leurs 9 et 8 — sans quoi désactiver le piège
// raccourcirait aussi la partie, ce que personne ne demande en le faisant.
function distribuerCamps(personnages, premier, alea, avecAssassin) {
    const second = premier === 'A' ? 'B' : 'A';
    const camps = [];
    for (let i = 0; i < CAMP_PREMIER; i++) camps.push(premier);
    for (let i = 0; i < CAMP_SECOND; i++) camps.push(second);
    for (let i = 0; i < NEUTRES; i++) camps.push('neutre');
    camps.push(avecAssassin === false ? 'neutre' : 'assassin');

    const melanges = melanger(camps, alea);
    return personnages.map((p, i) => ({
        id: p.id,
        nom: p.nom,
        anime: p.anime,
        img: p.img,
        camp: melanges[i],
        revelee: false,
    }));
}

function construireGrille(vivier, premier, alea, avecAssassin) {
    return distribuerCamps(tirerPersonnages(vivier, alea), premier, alea, avecAssassin);
}

// ── Le mot de l'indice ─────────────────────────────────────────────
//
// ⚠️ Il est TAPÉ, et il part à tout le monde — y compris au camp adverse,
// comme dans le vrai jeu : c'est la moitié du plaisir de voir les autres
// se tromper sur un mot qu'on a entendu. Il passe donc par un nettoyage,
// parce qu'un champ libre rediffusé à huit personnes est un salon de
// discussion déguisé s'il n'est pas borné.
//
// ⚠️ UN SEUL MOT, ET RIEN QUE DES LETTRES. La règle de Codenames tient en
// un mot, et c'est elle qui rend le jeu difficile : « lame tranchante »
// laisse passer deux indices pour le prix d'un. On ne garde donc que le
// PREMIER mot, et l'on jette tout ce qui n'est ni lettre ni chiffre.
//
// Et ce n'est pas qu'une règle de jeu : le champ est libre et son contenu
// repart vers huit personnes. Sans ce filtre, c'est une messagerie — avec
// ses liens, sa ponctuation et ses émojis.
//
// ℹ️ Le TIRET survit, seul signe admis : « sous-marin » est un mot, et
// l'interdire obligerait à écrire « sousmarin ». Il est écrasé en rafale
// et retiré des deux bouts, pour qu'il ne serve pas de décoration.
//
// ⚠️ `\p{L}` exige le drapeau `u`. Sans lui, `é`, `ñ` et `ü` tomberaient —
// et la moitié des indices français avec.
const MOT_MAX = 24;
function nettoyerMot(brut) {
    if (typeof brut !== 'string') return '';
    const premier = brut.trim().split(/\s+/)[0] || '';
    return premier
        .replace(/[^\p{L}\p{N}-]/gu, '')
        .replace(/-{2,}/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, MOT_MAX);
}

// ── L'état d'un salon ──────────────────────────────────────────────
function etatNeuf() {
    return {
        active: false,
        // Réglages du salon
        // ⚠️ `series` AU PLURIEL, et `serie` n'existe plus. Le réglage est
        // une LISTE : vide, elle veut dire « tout le vivier », ce qui est
        // exactement ce que faisait `SERIE_DEFAUT`. Garder les deux champs
        // aurait voulu dire tenir leur accord à chaque écriture.
        series: [],
        chrono: true,
        dureeTour: DUREE_TOUR_DEFAUT,
        dureeIndice: DUREE_INDICE_DEFAUT,
        // ⚠️ Le piège est là PAR DÉFAUT : c'est lui qui fait qu'un indice à 4
        // est un pari et non un calcul. Éteint, le mode devient une course au
        // score — plus doux pour un premier salon, et c'est le seul usage
        // qu'on lui connaisse.
        piege: true,
        // ⚠️ LES NOMS SONT AFFICHÉS PAR DÉFAUT, et c'est un arbitrage, pas
        // une évidence. Les montrer ôte la barrière « je ne reconnais pas
        // ce personnage », qui est la première raison qu'un salon a de
        // caler — l'indice porte sur le SENS, pas sur l'identification,
        // donc celui qui reconnaît le visage ne gagne rien à ce que les
        // autres l'ignorent.
        // Ce qu'on paie en échange, et qui justifie le réglage : la SÉRIE
        // s'affiche avec le nom, or « même série » est un indice interdit
        // que le serveur ne sait pas arbitrer. Avec les séries écrites
        // sous les cartes, la déduction par série devient gratuite, même
        // quand l'espion ne l'a pas cherchée. Un salon qui veut le mode
        // dans sa forme stricte coupe ici.
        noms: true,
        // Composition, décidée dans le salon par l'hôte
        equipes: {
            A: { espion: null, agents: [] },
            B: { espion: null, agents: [] },
        },
        // ── LES SPECTATEURS ──
        //
        // Des joueurs du salon que l'hôte met DE CÔTÉ : ils voient la grille
        // de l'espion et ne jouent pas.
        //
        // ⚠️ C'EST UNE LISTE À PART, PAS UN TROISIÈME CAMP. Tout le mode lit
        // `equipes` — les rangs, le podium, `recordFinishedGame`,
        // `compositionValide` — et y ajouter une entrée `S` aurait obligé
        // chacun de ces endroits à l'écarter, c'est-à-dire à ne pas
        // l'oublier. Dehors, un spectateur n'existe pour aucun d'eux.
        //
        // ⚠️ ET C'EST UN ÉTAT DE SALON, PAS DE PARTIE : l'hôte le pose avant
        // le départ, et `placerAuto` doit le respecter — sans quoi la
        // réparation à la lecture (voir `synchroniser`) remettrait le
        // spectateur dans un camp à la première diffusion.
        spectateurs: [],
        // La partie
        grille: [],
        restant: { A: 0, B: 0 },
        tourDe: null,
        phase: 'repos',     // repos | indice | vote | revelation | fini
        indice: null,       // { mot, nombre } — nombre : 0..9 ou INDICE_INFINI
        votes: {},          // idxCarte -> [playerId]
        // Les coups qu'il reste à l'équipe sur cet indice. `Infinity` pour 0
        // et ∞. Décompté à chaque carte TROUVÉE, jamais à chaque clic : une
        // erreur arrête le tour de toute façon.
        coups: 0,
        historique: [],     // { equipe, mot, nombre, trouvees }
        gagnant: null,
        finTour: 0,
        // ⚠️ L'HORLOGE GELÉE PENDANT LA RÉVÉLATION. `finTour` tombe à zéro
        // le temps du battement — le chrono appartient au tour et ce
        // battement n'est pas du temps de réflexion — mais la JAUGE, elle,
        // doit rester à l'écran, arrêtée sur ce qu'il reste. Sans cette
        // valeur, « pas d'échéance » et « pas de chrono » se disaient de la
        // même façon (zéro), et la barre disparaissait à chaque carte.
        resteGele: 0,
        debut: 0,           // l'heure du départ de la manche, pour sa durée
        manche: 0,
        timeouts: [],
    };
}

// ── Les marques ────────────────────────────────────────────────────
//
// AUTANT DE MARQUES QUE L'ON VEUT, et la carte ne part que SUR VALIDATION.
//
// ⚠️ LE MODÈLE A CHANGÉ DEUX FOIS, ET LE SECOND REVIENT EN PARTIE SUR LE
// PREMIER. Il y a d'abord eu un plateau qu'on engageait par salves ; puis
// « une carte à la fois, une voix par agent », où cliquer ailleurs
// DÉPLAÇAIT sa voix et où l'unanimité retournait la carte sur-le-champ.
// Ce qui clochait dans le second : le dernier à cliquer décidait pour tout
// le monde sans l'avoir voulu — il marquait une piste, et la carte partait.
// Marquer et s'engager étaient le même geste.
//
// Maintenant les deux sont séparés. Un agent marque librement toutes les
// cartes qu'il soupçonne et démarque en recliquant : ça ne risque rien.
// Et c'est un SECOND geste, sur sa propre marque, qui engage la carte pour
// l'équipe entière — voir `peutEngager`.
//
// ⚠️⚠️ L'UNANIMITÉ A ÉTÉ LA CONDITION DE CE SECOND GESTE, ELLE NE L'EST
// PLUS. Le bouton ne paraissait que sur une carte marquée par TOUT le camp.
// En partie, à trois agents, ça donnait des tours passés à attendre un
// troisième clic sur une carte dont on venait de se mettre d'accord à voix
// haute — l'accord existait, il fallait le ressaisir. Le chrono, lui,
// courait toujours. La prudence que l'unanimité devait acheter, la table se
// la donne déjà en parlant ; ce qu'elle coûtait, c'était le temps.
//
// ⚠️ PLUSIEURS CARTES PEUVENT ÊTRE MÛRES EN MÊME TEMPS, et c'est voulu :
// une équipe qui voit trois cartes d'un indice les marque toutes les trois,
// puis les valide dans l'ordre qu'elle choisit. C'est précisément ce que
// l'ancien modèle interdisait.
function voixDe(etat, idx) {
    return etat.votes[idx] || [];
}

function retirerVoix(etat, playerId, idx) {
    const reste = voixDe(etat, idx).filter(p => p !== playerId);
    if (reste.length) etat.votes[idx] = reste;
    else delete etat.votes[idx];
}

// Cet agent-là peut-il engager cette carte ?
//
// ⚠️ IL LUI SUFFIT D'AVOIR SA PROPRE MARQUE DESSUS. C'était
// `carteMure(etat, idx, nbAgents)`, qui comparait le nombre de marques à
// l'unanimité des présents ; le compte a disparu avec elle.
//
// ⚠️ ET C'EST SA MARQUE, PAS N'IMPORTE LAQUELLE. Un agent ne peut donc pas
// engager une carte que seul son voisin a marquée : il doit d'abord la
// marquer lui-même, ce qui garde les DEUX gestes du mode — on désigne, puis
// on s'engage — et garde aussi un auteur à la ligne du journal. Sans cette
// condition, « valider » redeviendrait un simple clic sur une carte, et
// marquer ne servirait plus à rien.
function peutEngager(etat, playerId, idx) {
    return voixDe(etat, idx).includes(playerId);
}

// Rend { ok, raison } — jamais d'exception : un clic refusé n'est pas une panne.
//
// ⚠️ PLUS DE DÉPLACEMENT DE VOIX. L'ancienne version cherchait d'abord où
// était la voix du joueur pour l'enlever de là : c'était la règle « une
// seule carte ». Une marque est désormais locale à sa carte, et rien
// d'autre que son propre second clic ne l'enlève.
function basculerVote(etat, playerId, idx) {
    if (etat.phase !== 'vote') return { ok: false, raison: 'pas-en-vote' };
    const carte = etat.grille[idx];
    if (!carte) return { ok: false, raison: 'carte-inconnue' };
    if (carte.revelee) return { ok: false, raison: 'deja-revelee' };

    if (voixDe(etat, idx).includes(playerId)) {
        retirerVoix(etat, playerId, idx);
        return { ok: true, pose: false };
    }
    etat.votes[idx] = voixDe(etat, idx).concat([playerId]);
    return { ok: true, pose: true };
}

// ── La révélation ──────────────────────────────────────────────────
//
// Rend ce qu'était la carte : 'bonne' | 'adverse' | 'neutre' | 'assassin'.
function revelerCarte(etat, idx, parNom) {
    const carte = etat.grille[idx];
    if (!carte || carte.revelee) return null;
    carte.revelee = true;

    // ⚠️ LE JOURNAL ENREGISTRE AUSSI LES CARTES ENGAGÉES, pas seulement
    // les indices. Avec des portraits, « l'indice couvrait 3, on en a
    // trouvé 1 » ne dit pas LESQUELLES : il fallait se rappeler les
    // visages.
    // ⚠️ ET IL LES NOMME, MAINTENANT. Il disait « 3×5 », la position dans
    // la grille — ce que les joueurs se montrent du doigt à l'oral. Mais
    // un journal se relit APRÈS, souvent plusieurs tours plus tard, et
    // « 3×5 » oblige alors à retourner compter des cases pour se
    // rappeler de qui il s'agissait. Le nom, lui, est la chose même. La
    // position reste dans l'infobulle, pour qui veut la montrer.
    // ⚠️ SAUF SI LE SALON JOUE SANS LES NOMS. Le réglage veut dire que
    // les identités ne SORTENT PAS du serveur ; les écrire dans le
    // journal les rendrait par la bande, et le client retombe alors sur
    // la position. Ligne puis colonne, en partant de 1 : c'est l'ordre
    // dans lequel on lit la grille.
    // ⚠️ LA LIGNE NOMME LE JOUEUR, PLUS L'ÉQUIPE. Tant que la carte partait
    // d'elle-même à l'unanimité, il n'y avait personne à citer : le journal
    // disait donc « BLEUE sélectionne 3×5 ». Maintenant que quelqu'un
    // appuie sur un bouton, c'est un GESTE, et un geste a un auteur — c'est
    // la seule ligne du journal qui dit qui a tranché. Le camp reste porté
    // par `equipe`, qui donne sa couleur à la ligne.
    etat.historique.push({
        type: 'carte',
        equipe: etat.tourDe,
        par: parNom || '—',
        nom: sansNoms(etat) ? null : carte.nom,
        ligne: Math.floor(idx / COTE) + 1,
        colonne: (idx % COTE) + 1,
        camp: carte.camp,
    });

    if (carte.camp === 'assassin') return 'assassin';
    if (carte.camp === 'neutre') return 'neutre';

    etat.restant[carte.camp] = Math.max(0, etat.restant[carte.camp] - 1);
    return carte.camp === etat.tourDe ? 'bonne' : 'adverse';
}

function equipeAdverse(e) { return e === 'A' ? 'B' : 'A'; }

// Qui a gagné, s'il y a lieu. `parAssassin` dit quelle équipe l'a touché.
function vainqueur(etat, parAssassin) {
    if (parAssassin) return equipeAdverse(parAssassin);
    if (etat.restant.A === 0) return 'A';
    if (etat.restant.B === 0) return 'B';
    return null;
}

// ── Ce que chacun a le droit de voir ───────────────────────────────
//
// ⚠️ Deux vues, et c'est tout l'intérêt du serveur : l'espion voit les camps,
// l'agent ne voit que ce qui est retourné. La différence se fait ICI, pas à
// l'affichage.
// ⚠️ LE NOM ET LA SÉRIE PARTENT MAINTENANT AVEC LA CARTE, et c'est un
// changement de ce que le mode protège. Jusqu'ici les portraits
// arrivaient sous jeton, précisément pour que le nom du fichier ne dise
// pas qui est le personnage. Ce n'est plus la peine : le survol d'une
// carte les affiche sous le plateau, donc ils sont publics par
// construction.
// ⚠️ CE QUI RESTE SECRET N'A PAS BOUGÉ : la COULEUR. C'est elle, et elle
// seule, que `grillePourAgent` continue de taire tant que la carte n'est
// pas retournée — un agent qui connaît tous les noms ne sait toujours pas
// lesquels sont à lui.
// ⚠️ LE RÉGLAGE SE TIENT ICI, PAS À L'AFFICHAGE. « Noms : non » doit
// vouloir dire que les noms ne SORTENT PAS du serveur — les masquer
// côté client laisserait les vingt-cinq identités dans la charge
// réseau, à portée d'un onglet de développement. C'est la même règle
// que pour les couleurs, et pour la même raison : ce qu'un écran ne
// montre pas, un serveur ne doit pas l'envoyer.
function sansNoms(etat) { return etat.noms === false; }

function grillePourAgent(etat, urlImage) {
    const muet = sansNoms(etat);
    return etat.grille.map((c, i) => ({
        i,
        img: urlImage ? urlImage(c.img) : c.img,
        ...(muet ? {} : { nom: c.nom, anime: c.anime }),
        revelee: c.revelee,
        camp: c.revelee ? c.camp : null,
    }));
}

function grillePourEspion(etat, urlImage) {
    const muet = sansNoms(etat);
    return etat.grille.map((c, i) => ({
        i,
        img: urlImage ? urlImage(c.img) : c.img,
        ...(muet ? {} : { nom: c.nom, anime: c.anime }),
        revelee: c.revelee,
        camp: c.camp,
    }));
}

function estEspion(etat, playerId) {
    return etat.equipes.A.espion === playerId || etat.equipes.B.espion === playerId;
}

function estSpectateur(etat, playerId) {
    return (etat.spectateurs || []).includes(playerId);
}

function equipeDe(etat, playerId) {
    for (const e of ['A', 'B']) {
        if (etat.equipes[e].espion === playerId) return e;
        if (etat.equipes[e].agents.includes(playerId)) return e;
    }
    return null;
}

function agentsPresents(etat, equipe, estPresent) {
    const l = etat.equipes[equipe].agents;
    return estPresent ? l.filter(estPresent) : l;
}

// ══════════════════════════════════════════════════════════════
// 🔌 Le raccord au salon
// ══════════════════════════════════════════════════════════════
function creerModule(deps) {
    // ⚠️ `getIo` et non `io` : au moment où ce module est construit, le
    // serveur de sockets n'existe pas encore. On va le chercher au moment de
    // s'en servir — c'est-à-dire une fois une partie lancée.
    const { diffuser, getIo, urlImage, recordFinishedGame, vivier } = deps;

    const nettoyerTimeouts = (etat) => {
        etat.timeouts.forEach(t => clearTimeout(t));
        etat.timeouts = [];
    };
    const plusTard = (etat, fn, ms) => {
        const t = setTimeout(fn, ms);
        etat.timeouts.push(t);
        return t;
    };

    const joueursDuSalon = (gameState) => [...gameState.players.values()];
    const nomDe = (gameState, playerId) => {
        for (const p of gameState.players.values()) {
            if (p.playerId === playerId) return p.username;
        }
        return '—';
    };
    // ⚠️ `gameState.players` est indexée par socket.id, jamais par playerId :
    // un `get(playerId)` rend toujours undefined. On cherche sur le CHAMP.
    const estPresent = (gameState) => {
        const vus = new Set(joueursDuSalon(gameState).map(p => p.playerId));
        return (playerId) => vus.has(playerId);
    };

    // ── La composition ─────────────────────────────────────────────
    //
    // L'hôte la décide dans le salon. S'il n'a rien touché, on répartit
    // nous-mêmes : un mode qui refuse de démarrer parce que personne n'a
    // cliqué sur les bons boutons est un mode qu'on ne lance jamais.
    function composerAuto(gameState) {
        const etat = gameState.codanime;
        // ⚠️ « Mélanger » NE REDISTRIBUE PAS LES SPECTATEURS. Le badge est un
        // choix de l'hôte sur une personne — « toi tu regardes » — pas une
        // place dans une répartition. Le bouton brasse les joueurs ; il ne
        // doit pas défaire ce choix-là, sinon l'hôte devrait rebadger tout
        // le monde après chaque mélange.
        const ids = joueursDuSalon(gameState)
            .map(p => p.playerId)
            .filter(id => !estSpectateur(etat, id));
        const melanges = melanger(ids, Math.random);
        etat.equipes = { A: { espion: null, agents: [] }, B: { espion: null, agents: [] } };
        let tour = 'A';
        for (const id of melanges) {
            const e = etat.equipes[tour];
            if (!e.espion) e.espion = id;
            else if (e.agents.length < AGENTS_MAX) e.agents.push(id);
            else {
                const autre = etat.equipes[tour === 'A' ? 'B' : 'A'];
                if (!autre.espion) autre.espion = id;
                else if (autre.agents.length < AGENTS_MAX) autre.agents.push(id);
                // Au-delà, le joueur reste spectateur : le mode plafonne à 8.
            }
            tour = tour === 'A' ? 'B' : 'A';
        }
    }

    // ── Le placement a l'arrivée ───────────────────────────────────
    //
    // On remplit A, puis B, dans l'ordre d'arrivée. Donc :
    //   1er (l'hôte) → espion bleu · 2 à 4 → agents bleus
    //   5e           → espion rouge · 6 à 8 → agents rouges
    //
    // ⚠️ Ça n'est pas qu'un confort : sans placement automatique, un salon
    // où l'hôte n'a touché à rien ne peut pas démarrer, et rien à l'écran ne
    // dit pourquoi. Le mode doit être jouable en cliquant « Démarrer ».
    function placerAuto(gameState, playerId) {
        const etat = gameState.codanime;
        if (etat.active) return false;
        if (equipeDe(etat, playerId)) return false;
        // ⚠️ UN SPECTATEUR N'EST PAS « SANS ÉQUIPE », IL EST MIS DE CÔTÉ.
        // Sans ce garde-fou, `synchroniser` — qui repasse `placerAuto` sur
        // TOUT LE SALON à chaque diffusion, pour qu'une place libérée
        // profite à quelqu'un — le rejetterait dans un camp dans la
        // milliseconde qui suit son badge, et l'hôte verrait son clic
        // s'annuler tout seul.
        if (estSpectateur(etat, playerId)) return false;

        // ⚠️ LES DEUX ESPIONS D'ABORD, puis les agents en alternance.
        //
        // La consigne d'origine était « on remplit A en entier, puis B ».
        // Elle rend le salon INJOUABLE À QUATRE : les quatre premiers vont
        // tous en bleu, le rouge n'a son espion qu'au cinquième et son agent
        // qu'au sixième — alors que le mode annonce « 4 – 8 » et qu'on exige
        // maintenant deux espions et un agent de chaque côté pour démarrer.
        // Un salon de quatre resterait bloqué sans que rien ne le dise.
        //
        // L'hôte reste l'espion bleu, ce qui était le cœur de la demande.
        if (!etat.equipes.A.espion) { etat.equipes.A.espion = playerId; return true; }
        if (!etat.equipes.B.espion) { etat.equipes.B.espion = playerId; return true; }

        // Puis le camp le MOINS fourni, à égalité le bleu. À quatre on a
        // donc 1+1 de chaque côté, et à huit 4+4.
        const a = etat.equipes.A.agents.length;
        const b = etat.equipes.B.agents.length;
        const ordre = a <= b ? ['A', 'B'] : ['B', 'A'];
        for (const e of ordre) {
            if (etat.equipes[e].agents.length < AGENTS_MAX) {
                etat.equipes[e].agents.push(playerId);
                return true;
            }
        }
        return false;
    }

    // ⚠️ Un joueur qui part AVANT la partie libère sa place, sinon le suivant
    // tombe dans un camp plein et reste spectateur. En COURS de partie, au
    // contraire, on ne touche à rien : son équipe doit continuer à exister,
    // et le classement doit pouvoir le nommer.
    function retirerDuSalon(gameState, playerId) {
        const etat = gameState.codanime;
        if (etat.active) return;
        etat.spectateurs = (etat.spectateurs || []).filter(id => id !== playerId);
        for (const e of ['A', 'B']) {
            if (etat.equipes[e].espion === playerId) etat.equipes[e].espion = null;
            etat.equipes[e].agents = etat.equipes[e].agents.filter(id => id !== playerId);
        }
        // Un camp sans espion mais avec des agents en promeut un : sinon le
        // départ de l'hôte bloque le salon pour tout le monde.
        for (const e of ['A', 'B']) {
            if (!etat.equipes[e].espion && etat.equipes[e].agents.length) {
                etat.equipes[e].espion = etat.equipes[e].agents.shift();
            }
        }
    }

    // ── LE BADGE SPECTATEUR ────────────────────────────────────────
    //
    // L'hôte le pose et le retire. Poser le badge sur quelqu'un qui joue le
    // sort de son camp d'abord : sans ça il resterait espion ET spectateur,
    // et `estEspion` l'emporterait sur tout.
    //
    // ⚠️ ET SON CAMP DOIT SURVIVRE À SON DÉPART, exactement comme pour un
    // joueur qui ferme son onglet : badger l'espion bleu doit promouvoir un
    // de ses agents, sinon le salon n'est plus jouable et rien ne dit
    // pourquoi. C'est la même réparation que `retirerDuSalon`, pour la même
    // raison — on fait donc appel à elle plutôt que de la réécrire.
    //
    // Rend `true` si l'état a changé, pour que l'appelant sache s'il doit
    // diffuser.
    function basculerSpectateur(gameState, playerId, veut) {
        const etat = gameState.codanime;
        if (etat.active) return false;
        etat.spectateurs = etat.spectateurs || [];
        const deja = etat.spectateurs.includes(playerId);
        const cible = veut === undefined ? !deja : !!veut;
        if (cible === deja) return false;

        if (cible) {
            // ⚠️ DANS CET ORDRE. `retirerDuSalon` libère la place et promeut
            // un remplaçant ; l'inscrire sur la liste APRÈS évite que
            // `synchroniser`, appelé nulle part ici mais appelé juste après
            // par la diffusion, ne le voie à moitié des deux côtés.
            retirerDuSalon(gameState, playerId);
            etat.spectateurs.push(playerId);
        } else {
            etat.spectateurs = etat.spectateurs.filter(id => id !== playerId);
            // On lui rend une place s'il en reste une. S'il n'en reste
            // aucune, il devient « sans équipe » — un état que le salon sait
            // déjà afficher, et que l'hôte corrige en déplaçant quelqu'un.
            placerAuto(gameState, playerId);
        }
        return true;
    }

    // Une composition est jouable s'il y a deux espions et au moins un agent
    // de chaque côté.
    // ⚠️ LES SPECTATEURS N'Y ENTRENT PAS, et c'est ce qu'on veut : un salon
    // de six dont deux regardent est jouable à quatre, et un salon de quatre
    // dont un regarde ne l'est pas. La règle ne parle que de camps, donc
    // elle le dit déjà toute seule.
    function compositionValide(etat) {
        for (const e of ['A', 'B']) {
            if (!etat.equipes[e].espion) return false;
            if (!etat.equipes[e].agents.length) return false;
        }
        return true;
    }

    // ⚠️ LA COMPOSITION SE RÉPARE TOUTE SEULE, et il le faut absolument :
    // un joueur peut disparaître de `players` par des chemins qui ignorent
    // Codanime — `dev-clear-bots` en est un, qui vide la table sans rien
    // dire à personne. Les places restaient alors prises par des absents, le
    // tiroir annonçait « 4 · 4 » dans un salon de quatre, et tout nouvel
    // arrivant tombait en « sans équipe ».
    //
    // Corriger chaque chemin de sortie un par un, c'est en oublier un : on
    // répare donc À LA LECTURE, dans la seule fonction par laquelle passent
    // toutes les diffusions.
    //
    // ⚠️ Jamais PENDANT une partie : un joueur parti doit garder sa place,
    // son équipe doit continuer d'exister et le résultat doit pouvoir le
    // nommer.
    function synchroniser(gameState) {
        const etat = gameState.codanime;
        if (etat.active) return;
        const present = estPresent(gameState);

        // ⚠️ La même réparation pour les spectateurs : un badge qui survit au
        // départ de son joueur ferait monter le plafond du salon pour
        // personne (voir `plafondDuSalon`), et le rendrait à nouveau
        // spectateur s'il revenait — alors que l'hôte, lui, a vu sa vignette
        // disparaître et croirait le badge parti avec elle.
        etat.spectateurs = (etat.spectateurs || []).filter(present);

        for (const e of ['A', 'B']) {
            if (etat.equipes[e].espion && !present(etat.equipes[e].espion)) {
                etat.equipes[e].espion = null;
            }
            etat.equipes[e].agents = etat.equipes[e].agents.filter(present);
            if (!etat.equipes[e].espion && etat.equipes[e].agents.length) {
                etat.equipes[e].espion = etat.equipes[e].agents.shift();
            }
        }
        // Et l'on replace ceux qui attendent : une place libérée doit
        // profiter à quelqu'un, sinon le salon reste bloqué sous le plafond.
        for (const p of joueursDuSalon(gameState)) placerAuto(gameState, p.playerId);
    }

    // ── Les vues ───────────────────────────────────────────────────
    // ⚠️ L'avatar part en NOM DE FICHIER, pas en URL : c'est `srcAvatar()`
    // côté client qui y colle le jeton de version, et le dossier est servi
    // en « immutable » pour un an. Fabriquer l'adresse ici la ferait diverger
    // de celle que le reste de la page écrit — exactement le défaut qu'a déjà
    // eu le panneau /admin.
    const vignette = (gameState, playerId) => {
        for (const p of gameState.players.values()) {
            if (p.playerId === playerId) {
                return { playerId, username: p.username, avatar: p.avatarUrl || null };
            }
        }
        // Un joueur parti garde sa place dans la composition : on le nomme
        // quand même, plutôt que de laisser un trou dans le rang.
        return { playerId, username: '—', avatar: null };
    };

    function vueDesEquipes(gameState) {
        synchroniser(gameState);
        const etat = gameState.codanime;
        const paquet = {};
        for (const e of ['A', 'B']) {
            paquet[e] = {
                espion: etat.equipes[e].espion,
                espionNom: etat.equipes[e].espion ? nomDe(gameState, etat.equipes[e].espion) : null,
                // La vignette complète de l'espion, pour le rang de côté : son
                // seul nom suffisait au tiroir du salon, pas à un portrait.
                espionFiche: etat.equipes[e].espion ? vignette(gameState, etat.equipes[e].espion) : null,
                agents: etat.equipes[e].agents.map(id => vignette(gameState, id)),
                restant: etat.restant[e],
            };
        }
        // ⚠️ LES SPECTATEURS VOYAGENT AVEC, mais À PART des deux camps. Le
        // salon doit pouvoir dessiner leur badge et l'hôte le retirer ; la
        // partie, elle, ne les lit jamais — rien dans `A`/`B` ne les porte,
        // donc aucun rang, aucun podium, aucun compte ne les ramasse par
        // accident. Ce sont des `playerId` nus : les vignettes se fabriquent
        // là où l'on affiche, comme pour les camps.
        paquet.spectateurs = (etat.spectateurs || []).slice();
        return paquet;
    }

    // ⚠️ La seule fonction qui décide QUI VOIT QUOI. Un agent ne reçoit
    // jamais les camps des cartes cachées — pas même pour les masquer à
    // l'affichage, ce qui laisserait la clef dans l'onglet réseau.
    // ⚠️ ET LE SPECTATEUR VOIT COMME UN ESPION. C'est tout le sens du badge :
    // il n'a aucun camp, donc aucun geste — chaque action du module le refuse
    // sur `monEquipe !== tourDe` — mais il reçoit les vingt-cinq camps. Un
    // spectateur à qui l'on donnerait la vue d'agent regarderait une grille
    // de portraits anonymes en écoutant les autres parler de couleurs : il
    // ne verrait pas la partie, il verrait son dos.
    //
    // ⚠️ Et comme il n'est dans aucun camp, il n'apparaît nulle part : les
    // rangs des deux côtés se dessinent depuis `equipes`, le podium et
    // `recordFinishedGame` aussi. Il n'y a rien à filtrer, il n'y est
    // simplement pas.
    function etatPourLeClient(gameState, playerId) {
        const etat = gameState.codanime;
        const espion = estEspion(etat, playerId);
        const spectateur = estSpectateur(etat, playerId);
        const monEquipe = equipeDe(etat, playerId);

        return {
            active: etat.active,
            phase: etat.phase,
            tourDe: etat.tourDe,
            monEquipe,
            jeSuisEspion: espion,
            jeSuisSpectateur: spectateur,
            grille: (espion || spectateur)
                ? grillePourEspion(etat, urlImage) : grillePourAgent(etat, urlImage),
            equipes: vueDesEquipes(gameState),
            indice: etat.indice,
            // Les marques, visibles de TOUS : c'est la convergence qui se
            // regarde monter, et c'est elle qui remplace les mains tendues
            // autour d'une table.
            // ⚠️ ELLES NE COMPTENT PLUS RIEN. Il partait d'ici un `seuil` et
            // un `passe` — le compte de l'unanimité, et qui avait voté
            // « on s'arrête ». Les deux ont disparu avec elle : un agent
            // engage seul, et le premier Skip rend la main. Les marques
            // restent, mais comme un langage entre agents, pas comme un
            // compteur.
            votes: etat.votes,
            // Les coups qu'il reste. ⚠️ `Infinity` ne traverse pas JSON — il
            // s'y sérialise en `null`. On envoie `-1`, comme pour le nombre
            // de l'indice, et le client lit les deux de la même façon.
            coups: etat.coups === Infinity ? INDICE_INFINI : etat.coups,
            historique: etat.historique,
            restant: etat.restant,
            // ⚠️ Un RESTE en millisecondes, jamais une échéance : l'horloge du
            // client n'est pas celle du serveur. Voir la note de Rush.
            // ⚠️ ET IL SURVIT À LA RÉVÉLATION. Pendant le battement l'horloge
            // est arrêtée (`finTour = 0`), mais on continue d'envoyer ce
            // qu'il reste : la jauge se fige à l'écran au lieu de
            // disparaître puis de renaître une seconde et demie plus tard.
            reste: etat.finTour
                ? Math.max(0, etat.finTour - Date.now())
                : (etat.resteGele || 0),
            // Le client ne doit pas ANIMER ce reste-là : il ne s'écoule pas.
            gele: !etat.finTour && !!etat.resteGele,
            chrono: etat.chrono,
            dureeTour: etat.dureeTour,
            piege: etat.piege !== false,
            noms: etat.noms !== false,
            // ⚠️ La durée de RÉFÉRENCE change selon la phase : la jauge se
            // remplirait de travers si le client divisait toujours par la
            // durée du tour, alors que la phase d'indice en dure trente.
            dureeIndice: etat.dureeIndice || DUREE_INDICE,
            series: Array.isArray(etat.series) ? etat.series : [],
            dureePhase: etat.phase === 'indice'
                ? (etat.dureeIndice || DUREE_INDICE)
                : etat.dureeTour,
            gagnant: etat.gagnant,
            manche: etat.manche,
        };
    }

    // ⚠️ Chacun reçoit SA vue, donc PAS de diffusion groupée : l'espion voit
    // les 25 camps, l'agent n'en voit aucun. Un `diffuser()` unique enverrait
    // la même charge à tout le monde, c'est-à-dire la clef à tout le monde.
    function diffuserEtat(gameState) {
        const io = getIo && getIo();
        if (!io) return;
        for (const [sid, p] of gameState.players) {
            const socket = io.sockets.sockets.get(sid);
            if (socket) socket.emit('codanime-etat', etatPourLeClient(gameState, p.playerId));
        }
        // 👁 La tribune (arrivés en pleine partie) : ils sont dans `etat.spectateurs`
        // (voir `join-lobby`), donc ils reçoivent la vue de l'espion, sans geste.
        if (gameState.spectateurs) {
            for (const [sid, s] of gameState.spectateurs) {
                const socket = io.sockets.sockets.get(sid);
                if (socket) socket.emit('codanime-etat', etatPourLeClient(gameState, s.playerId));
            }
        }
    }

    // ── Le déroulé ─────────────────────────────────────────────────
    // ⚠️ LA PHASE D'INDICE A SON PROPRE CHRONO, et il manquait : rien ne
    // bornait le temps de réflexion de l'espion. Un espion absent, ou qui
    // ne trouve rien, figeait la partie pour les sept autres — sans que
    // rien à l'écran ne dise qu'on attendait quelqu'un.
    //
    // À l'échéance, on passe la main : annoncer de force un nombre au
    // hasard serait pire, l'équipe engagerait des cartes sur un mot que
    // personne n'a dit.
    function ouvrirTour(gameState, equipe) {
        const etat = gameState.codanime;
        nettoyerTimeouts(etat);
        etat.tourDe = equipe;
        etat.phase = 'indice';
        etat.indice = null;
        etat.votes = {};
        etat.coups = 0;
        // ⚠️ LA DURÉE EST LUE UNE FOIS, DANS UNE VARIABLE. L'échéance et le
        // minuteur doivent porter EXACTEMENT la même valeur : les relire
        // séparément dans `etat` laisserait la porte ouverte à un réglage
        // changé entre les deux lignes, et la jauge finirait avant ou après
        // le couperet.
        const tIndice = (etat.dureeIndice || DUREE_INDICE) * 1000;
        etat.resteGele = 0;
        etat.finTour = etat.chrono ? Date.now() + tIndice : 0;
        if (etat.chrono) {
            plusTard(etat, () => {
                // Toujours vérifier qu'on est encore là où l'on croit : le
                // minuteur peut survivre d'un battement à l'annonce.
                if (!etat.active || etat.phase !== 'indice') return;
                diffuser(gameState, 'codanime-indice-rate', { equipe: etat.tourDe });
                finirTour(gameState);
            }, tIndice);
        }
        diffuserEtat(gameState);
    }

    function demarrer(gameState) {
        const etat = gameState.codanime;
        if (etat.active) return { ok: false, raison: 'deja-en-cours' };

        if (!compositionValide(etat)) composerAuto(gameState);
        if (!compositionValide(etat)) {
            return { ok: false, raison: 'composition' };
        }

        const premier = Math.random() < 0.5 ? 'A' : 'B';
        // ⚠️ Le vivier est réduit au réglage ICI et pas à l'ouverture du
        // salon : l'hôte peut changer de série jusqu'au dernier moment, et
        // deux manches d'affilée doivent suivre le réglage courant.
        etat.grille = construireGrille(
            vivierPour(vivier(), etat.series), premier, Math.random, etat.piege !== false);
        etat.restant = {
            A: premier === 'A' ? CAMP_PREMIER : CAMP_SECOND,
            B: premier === 'B' ? CAMP_PREMIER : CAMP_SECOND,
        };
        etat.historique = [];
        etat.gagnant = null;
        etat.manche++;
        etat.active = true;
        // ⚠️ L'HEURE DU DÉPART, pour la durée enregistrée à la fin. Elle
        // valait 0 en dur, et ça ne se voyait nulle part dans le jeu : c'est
        // le panneau qui classe les modes AU TEMPS de jeu, et Codanime y
        // restait donc à 0 % quoi qu'on joue.
        // ⚠️ Elle se pose à CHAQUE manche et non à l'ouverture du salon : une
        // partie, c'est une manche — le salon, lui, peut rester ouvert une
        // heure entre deux.
        etat.debut = Date.now();
        gameState.inProgress = true;
        gameState.winnerScreenData = null;

        diffuser(gameState, 'codanime-debut', { premier });
        ouvrirTour(gameState, premier);
        return { ok: true, premier };
    }

    // L'espion annonce SON NOMBRE. Le mot, lui, se dit à la voix.
    function annoncerIndice(gameState, playerId, nombre, mot) {
        const etat = gameState.codanime;
        if (!etat.active || etat.phase !== 'indice') return { ok: false, raison: 'phase' };
        if (etat.equipes[etat.tourDe].espion !== playerId) return { ok: false, raison: 'pas-espion' };

        const n = parseInt(nombre, 10);
        if (!Number.isInteger(n)) return { ok: false, raison: 'nombre' };
        if (!indiceValide(n, etat.restant[etat.tourDe])) {
            return { ok: false, raison: 'trop-grand', max: Math.min(INDICE_MAX, etat.restant[etat.tourDe]) };
        }

        // ⚠️ Le MOT est exigé, et nettoyé ici — jamais au client, qui est
        // justement la pièce qu'on ne contrôle pas. Un indice vide laisserait
        // l'équipe deviner sans rien, ce qui est pire qu'un tour passé.
        const m = nettoyerMot(mot);
        if (!m) return { ok: false, raison: 'mot-vide' };

        etat.indice = { mot: m, nombre: n };
        etat.coups = coupsPour(n);

        // ⚠️ LA LIGNE D'HISTORIQUE NAÎT ICI, plus à la fin du tour. Elle était
        // écrite à la clôture pour citer l'espion même s'il partait en
        // route ; maintenant qu'il n'y a plus de clôture, l'écrire à
        // l'annonce est même PLUS juste — celui qui vient d'annoncer est
        // présent par définition. Et `trouvees` monte carte par carte.
        etat.historique.push({
            equipe: etat.tourDe,
            espion: etat.equipes[etat.tourDe].espion
                ? nomDe(gameState, etat.equipes[etat.tourDe].espion) : '—',
            mot: m,
            nombre: n,
            trouvees: 0,
        });

        ouvrirCoup(gameState);
        return { ok: true, nombre: n };
    }

    // ── UN COUP ────────────────────────────────────────────────────
    // Un coup, c'est : les agents désignent une carte, l'unanimité la
    // retourne.
    //
    // ⚠️ LE CHRONO EST PAR TOUR, PAS PAR COUP — comme dans le vrai jeu. Il
    // a été par coup, et c'était un confort qu'aucune table ne demande :
    // une équipe qui enchaînait quatre bonnes cartes récupérait quatre fois
    // la durée pleine, donc plus elle réussissait, plus elle avait de
    // temps. L'horloge ne voulait plus rien dire. Elle part maintenant à
    // l'annonce de l'indice et ne se recharge qu'au tour suivant : trouver
    // vite est ce qui laisse de quoi chercher la carte d'après.
    //
    // `restant` est ce qu'il en reste quand on rouvre après une bonne
    // carte. Absent, on pose un tour neuf. À l'échéance, le tour s'arrête —
    // un camp qui n'arrive pas à se mettre d'accord perd son tour, il ne
    // bloque pas la partie. C'est ce qui rend l'unanimité tenable.
    function ouvrirCoup(gameState, restant) {
        const etat = gameState.codanime;
        nettoyerTimeouts(etat);
        etat.phase = 'vote';
        // ⚠️ LES MARQUES NE SONT PLUS EFFACÉES ICI, et c'est voulu.
        // Un indice à quatre, c'est quatre cartes qu'on marque ENSEMBLE,
        // puis qu'on engage une par une. Tout remettre à zéro à chaque
        // carte validée obligeait l'équipe à refaire les trois marques
        // restantes après chaque révélation — le travail de désignation
        // était à recommencer alors que l'accord, lui, tenait toujours.
        // La carte qu'on vient de retourner perd la sienne, les autres
        // gardent les leurs : voir `delete etat.votes[idx]` dans la
        // révélation.
        // ⚠️ Rien à craindre du PREMIER coup d'un tour : `ouvrirTour` a
        // déjà vidé les marques, et l'on ne peut pas marquer pendant la
        // phase d'indice (`voter` exige `phase === 'vote'`). Elles sont
        // donc vides en arrivant ici la première fois.
        const ms = restant == null ? etat.dureeTour * 1000 : Math.max(0, restant);
        etat.resteGele = 0;
        etat.finTour = etat.chrono ? Date.now() + ms : 0;
        if (etat.chrono) {
            plusTard(etat, () => {
                if (!etat.active || etat.phase !== 'vote') return;
                finirTour(gameState);
            }, ms);
        }
        diffuserEtat(gameState);
    }

    function voter(gameState, playerId, idx) {
        const etat = gameState.codanime;
        if (!etat.active || etat.phase !== 'vote') return { ok: false, raison: 'phase' };
        const monEquipe = equipeDe(etat, playerId);
        if (monEquipe !== etat.tourDe) return { ok: false, raison: 'pas-ton-tour' };
        // ⚠️ L'espion ne vote pas et ne pose aucune marque : il désignerait
        // du doigt, ce qui est exactement ce que l'indice doit remplacer.
        if (estEspion(etat, playerId)) return { ok: false, raison: 'espion-ne-vote-pas' };

        const r = basculerVote(etat, playerId, idx);
        if (!r.ok) return r;

        // ⚠️ MARQUER NE RETOURNE PLUS RIEN. C'est ici que se trouvait le
        // `if (unanimité) resoudre(...)` : le dernier à cliquer engageait
        // l'équipe sans l'avoir décidé. La révélation est passée dans
        // `valider`, qui demande un second geste, explicite.
        diffuserEtat(gameState);
        return r;
    }

    // ── La validation ──────────────────────────────────────────────
    //
    // ⚠️ UN AGENT ENGAGE SEUL, SUR SA PROPRE MARQUE. Le bouton attendait
    // l'unanimité du camp ; il n'attend plus personne. Ce qui a changé et
    // pourquoi est écrit là où vivait `seuil`.
    //
    // ⚠️ IL FAUT TOUT DE MÊME QUE CE SOIT SA MARQUE, et c'est ce qui garde
    // les deux gestes du mode. Un agent qui n'a rien marqué ne peut rien
    // engager : il clique la carte (il la marque), puis son propre visage
    // (il l'engage). Deux gestes, deux endroits — la carte pour désigner,
    // son avatar pour s'engager.
    //
    // ⚠️ LA CONDITION EST REVÉRIFIÉE ICI, pas seulement à l'affichage. Entre
    // le moment où le visage devient cliquable et celui où l'on appuie, la
    // phase peut avoir changé — un autre agent a engagé une carte, la
    // révélation est en cours. Un bouton visible n'est jamais une
    // autorisation.
    function valider(gameState, playerId, idx) {
        const etat = gameState.codanime;
        if (!etat.active || etat.phase !== 'vote') return { ok: false, raison: 'phase' };
        const monEquipe = equipeDe(etat, playerId);
        if (monEquipe !== etat.tourDe) return { ok: false, raison: 'pas-ton-tour' };
        if (estEspion(etat, playerId)) return { ok: false, raison: 'espion-ne-vote-pas' };

        const carte = etat.grille[idx];
        if (!carte) return { ok: false, raison: 'carte-inconnue' };
        if (carte.revelee) return { ok: false, raison: 'deja-revelee' };

        if (!peutEngager(etat, playerId, idx)) return { ok: false, raison: 'marque-la-dabord' };

        resoudre(gameState, idx, nomDe(gameState, playerId));
        return { ok: true };
    }

    // « On s'arrête » : LE PREMIER CLIC REND LA MAIN, pour tout le camp.
    //
    // ⚠️ IL N'EST PLUS FACULTATIF. Avec un indice à 0 ou à ∞ les coups sont
    // illimités : sans ce bouton, le seul moyen de rendre la main serait de
    // se tromper ou d'attendre le chrono.
    //
    // ⚠️ ET IL N'EST PLUS UN VOTE. Il a demandé l'unanimité, comme une
    // carte : on cliquait, une pastille affichait « 1/3 », et le tour ne
    // finissait qu'au dernier. Même raison de l'abandonner qu'ailleurs — ce
    // compte-là se discute à la voix bien avant d'être cliqué, et pendant
    // qu'on l'attendait le chrono descendait quand même. Le geste est donc
    // devenu immédiat : il n'y a plus de `etat.passe`, plus rien à
    // accumuler, et le bouton n'a plus d'état « j'ai voté ».
    //
    // ⚠️ CE QUE ÇA COÛTE, ET QUI EST ASSUMÉ : un agent peut clore le tour de
    // son camp sans l'accord des autres. C'est le même pouvoir que celui
    // d'engager une carte — plus doux, même, puisqu'une carte peut donner un
    // point à l'adversaire ou perdre la partie, alors que rendre la main ne
    // fait que rendre la main.
    function passer(gameState, playerId) {
        const etat = gameState.codanime;
        if (!etat.active || etat.phase !== 'vote') return { ok: false, raison: 'phase' };
        if (equipeDe(etat, playerId) !== etat.tourDe) return { ok: false, raison: 'pas-ton-tour' };
        if (estEspion(etat, playerId)) return { ok: false, raison: 'espion-ne-vote-pas' };

        finirTour(gameState);
        return { ok: true };
    }

    // ── La résolution d'un coup ────────────────────────────────────
    //
    // La carte part TOUT DE SUITE — c'est elle qu'on regarde, et le balayage
    // joue dessus. Ce qui attend `BATTEMENT`, c'est la SUITE : on laisse le
    // temps de lire la couleur avant d'enchaîner ou de rendre la main.
    function resoudre(gameState, idx, parNom) {
        const etat = gameState.codanime;
        if (!etat.active || etat.phase !== 'vote') return;
        nettoyerTimeouts(etat);
        // ⚠️ ON RELÈVE L'HEURE AVANT DE L'EFFACER. Le chrono appartient au
        // TOUR : si la carte est bonne, le coup suivant reprend là où
        // celui-ci s'arrête, et c'est cette valeur-là qu'il reprend.
        // ⚠️ ET IL SE FIGE PENDANT LA RÉVÉLATION. Le battement de 1,4 s
        // n'est pas du temps de réflexion — c'est une animation qu'on
        // regarde. La laisser courir aurait volé une seconde et demie par
        // carte à l'équipe qui trouve, c'est-à-dire puni la réussite.
        // ⚠️ MAIS LA JAUGE RESTE À L'ÉCRAN, ARRÊTÉE. C'est `resteGele` qui
        // la tient : l'échéance disparaît, le reste non. Elle clignotait —
        // absente pendant la révélation, de retour au coup suivant — et un
        // compteur qui s'éclipse à chaque bonne carte se lit comme une
        // panne, pas comme une pause.
        const resteDuTour = etat.finTour ? Math.max(0, etat.finTour - Date.now()) : 0;
        etat.phase = 'revelation';
        etat.finTour = 0;
        etat.resteGele = resteDuTour;
        // ⚠️ SEULE LA CARTE RETOURNÉE PERD SA MARQUE. C'était
        // `etat.votes = {}` : valider une carte effaçait les marques de
        // TOUTES les autres, et l'équipe devait refaire son travail de
        // désignation après chaque révélation. Or un indice à quatre se
        // marque en une fois et s'engage en quatre.
        delete etat.votes[idx];

        const issue = revelerCarte(etat, idx, parNom);
        // ⚠️ C'EST LA LIGNE D'INDICE QU'ON INCRÉMENTE, PAS LA DERNIÈRE.
        // `revelerCarte` vient de pousser la ligne de la CARTE : prendre le
        // dernier élément revenait donc à faire `undefined++` dessus, c'est-
        // à-dire à écrire `NaN` sur la carte et à laisser le compteur de
        // l'indice à zéro pour toujours. L'info-bulle « 0 trouvée(s) sur 3 »
        // venait de là. On remonte jusqu'à la dernière ligne qui n'est pas
        // une carte : c'est l'indice en cours.
        if (issue === 'bonne') {
            for (let k = etat.historique.length - 1; k >= 0; k--) {
                if (etat.historique[k].type !== 'carte') { etat.historique[k].trouvees++; break; }
            }
        }

        diffuser(gameState, 'codanime-carte', {
            i: idx,
            camp: etat.grille[idx].camp,
            issue,
            restant: etat.restant,
        });
        diffuserEtat(gameState);

        // ⚠️ LA DERNIÈRE CARTE A DROIT À SON TEMPS. La fin partait à
        // l'instant où la carte se retournait : on passait au classement sans
        // avoir vu l'assassin noircir, c'est-à-dire qu'on ratait le seul
        // moment où le mode fait peur. Deux secondes, le temps que le
        // balayage se joue et qu'on lise la couleur — et le client s'efface
        // ensuite en fondu avant le podium.
        // ⚠️ La victoire y a droit aussi : c'est la même carte qui tombe, et
        // la laisser filer d'un côté pendant qu'on l'attend de l'autre aurait
        // été un défaut de plus, pas un choix.
        if (issue === 'assassin') {
            plusTard(etat, () => terminer(gameState, 'assassin', etat.tourDe), FIN_PAUSE);
            return;
        }

        const gagne = vainqueur(etat, null);
        if (gagne) {
            plusTard(etat, () => terminer(gameState, 'complet', null, gagne), FIN_PAUSE);
            return;
        }

        // ⚠️ UNE SEULE ERREUR ARRÊTE LE TOUR, et c'est tout le sel du mode :
        // une carte adverse, un passant, et la main passe sur-le-champ. Les
        // coups qui restaient sont perdus.
        if (issue !== 'bonne') {
            plusTard(etat, () => finirTour(gameState), BATTEMENT);
            return;
        }

        // ⚠️ Le décompte se fait sur les cartes TROUVÉES. Une erreur ne
        // consomme pas un coup — elle les consomme tous.
        etat.coups--;
        if (etat.coups <= 0) {
            plusTard(etat, () => finirTour(gameState), BATTEMENT);
            return;
        }
        // ⚠️ SI L'HORLOGE EST À SEC, LE TOUR S'ARRÊTE ICI. Rouvrir un coup
        // avec zéro milliseconde afficherait une phase de vote qui meurt
        // dans la même image — un clignotement, pas un tour. Le cas est
        // rare (il faut valider à l'instant du couperet) mais il existe.
        if (etat.chrono && resteDuTour <= 0) {
            plusTard(etat, () => finirTour(gameState), BATTEMENT);
            return;
        }
        plusTard(etat, () => {
            if (!etat.active || etat.phase !== 'revelation') return;
            ouvrirCoup(gameState, resteDuTour);
        }, BATTEMENT);
    }

    function finirTour(gameState) {
        const etat = gameState.codanime;
        if (!etat.active) return;
        nettoyerTimeouts(etat);
        ouvrirTour(gameState, equipeAdverse(etat.tourDe));
    }

    function terminer(gameState, raison, parAssassin, gagnantDirect) {
        const etat = gameState.codanime;
        if (!etat.active) return;
        etat.active = false;
        nettoyerTimeouts(etat);
        gameState.inProgress = false;

        const gagnant = gagnantDirect || vainqueur(etat, parAssassin);
        etat.gagnant = gagnant;
        etat.phase = 'fini';

        const fin = {
            gameMode: 'codanime',
            gagnant,
            raison: raison || null,
            equipes: vueDesEquipes(gameState),
            // Tout se dévoile à la fin : c'est le moment « ahhh c'était ÇA »,
            // et la capture d'écran que les gens postent.
            grille: grillePourEspion(etat, urlImage),
            historique: etat.historique,
        };

        diffuser(gameState, 'codanime-fin', fin);
        // ⚠️ Le podium doit survivre à un rafraîchissement, comme partout
        // ailleurs : sans ça, celui qui recharge est renvoyé au salon pendant
        // que les autres lisent encore le résultat.
        gameState.winnerScreenData = fin;

        if (recordFinishedGame) {
            const joueurs = [].concat(
                etat.equipes.A.espion ? [etat.equipes.A.espion] : [], etat.equipes.A.agents,
                etat.equipes.B.espion ? [etat.equipes.B.espion] : [], etat.equipes.B.agents);
            recordFinishedGame({
                mode: 'codanime',
                playersCount: joueurs.length,
                winnerName: gagnant ? ('Équipe ' + gagnant) : null,
                // 🤝 TOUT LE CAMP GAGNANT, espion compris. C est le seul mode
                // purement par equipe du site : ne payer que l espion, ou que
                // les agents, recompenserait la moitie d un travail qui ne se
                // fait qu a deux bouts.
                //
                // ⚠️ `etat.equipes[x].agents` est une liste de playerId, et
                // `espion` un playerId seul — pas des vignettes. Les vignettes
                // se fabriquent a l affichage (`vueDesEquipes`), elles ne sont
                // pas ce qui est stocke.
                gagnants: gagnant
                    ? [].concat(
                        etat.equipes[gagnant].espion ? [etat.equipes[gagnant].espion] : [],
                        etat.equipes[gagnant].agents || [])
                    : [],
                // En SECONDES, comme les autres modes. ⚠️ Et jamais négative
                // si `debut` manque — une partie reprise d'un vieil état, par
                // exemple : mieux vaut zéro qu'un chiffre absurde dans un
                // classement qui fait des moyennes.
                duration: etat.debut ? Math.max(0, Math.round((Date.now() - etat.debut) / 1000)) : 0,
                gameState,
            });
        }
    }

    // ⚠️ Les votes d'un joueur parti RESTENT sur le plateau — décision
    // assumée. Conséquence à connaître : à trois agents dont un parti, le
    // seuil reste 2, donc un agent vivant qui clique une carte déjà marquée
    // par l'absent l'engage à lui seul. L'hôte peut toujours arrêter la
    // partie, comme dans les autres modes.
    function quitter(gameState, playerId) {
        const etat = gameState.codanime;
        if (!etat.active) return;
        diffuserEtat(gameState);
    }

    function arreter(gameState) {
        const etat = gameState.codanime;
        nettoyerTimeouts(etat);
        etat.active = false;
        etat.phase = 'repos';
        etat.grille = [];
        etat.votes = {};
        etat.coups = 0;
    }

    return {
        demarrer, annoncerIndice, voter, valider, passer,
        quitter, arreter, terminer,
        etatPourLeClient, diffuserEtat, vueDesEquipes,
        composerAuto, compositionValide, placerAuto, retirerDuSalon, synchroniser,
        basculerSpectateur,
    };
}

module.exports = {
    etatNeuf, creerModule,
    // Le moteur, éprouvable sans serveur
    coupsPour, indiceValide, melanger,
    tirerPersonnages, distribuerCamps, construireGrille,
    basculerVote, voixDe, peutEngager,
    revelerCarte, vainqueur, equipeAdverse,
    grillePourAgent, grillePourEspion, estEspion, estSpectateur, equipeDe, agentsPresents,
    seriesJouables, vivierPour, serieValide, seriesValides, clefSerie, membresDuGroupe,
    horsMelange,
    dureeIndiceValide, DUREE_INDICE_MIN, DUREE_INDICE_MAX, DUREE_INDICE_PAS, DUREE_INDICE_DEFAUT,
    SERIE_DEFAUT, GROUPES,
    TAILLE, CAMP_PREMIER, CAMP_SECOND, NEUTRES,
    INDICE_MAX, INDICE_INFINI, AGENTS_MAX, MAX_PAR_SERIE,
    DUREE_MIN, DUREE_MAX, DUREE_PAS, DUREE_TOUR_DEFAUT, DUREE_INDICE, dureeValide, BATTEMENT,
    MOT_MAX, nettoyerMot,
};
