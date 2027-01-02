// ============================================
// WEEBMASTER - Server Principal - TIEBREAKER FIX
// ============================================

require('dotenv').config();
const express = require('express');
const compression = require('compression');
const { randomUUID } = require('crypto');
const { Server } = require('socket.io');
const { db, supabase, SERIES_FILTERS, getFilterSeries, invaliderBanque, toutesLesLignes,
        assurerBanqueVF, invaliderBanqueVF } = require('./dbs');
// 🔑 La connexion Discord / Google. ⚠️ Tout y est facultatif : sans clef
// publique, `comptes.ACTIF` vaut false et le jeu tourne exactement comme
// avant, sans bouton de connexion. Un compte n est JAMAIS requis pour jouer.
const comptes = require('./server-comptes');
const courrier = require('./server-courrier');
const amis = require('./server-amis');
const quetes = require('./server-quetes');
// 📕 La jaquette de la série d'une question, pour le tome du Classique.
const { jaquetteDe } = require('./quiz-illustrations');
// ⚠️ LE MEME FICHIER QUE CELUI QUE LE NAVIGATEUR CHARGE (home.html le prend
// en <script> avant app.js). Le panneau /admin affiche le niveau de chaque
// compte : le recalculer ici aurait fait deux courbes a tenir d accord, et
// elles auraient diverge au premier changement de bareme.
const niveaux = require('./src/script/niveaux');
// 🎖️ Le catalogue des titres, lui aussi charge des deux cotes : le serveur
// valide ce que le panneau envoie, le navigateur compose ce qu il affiche.
const titres = require('./src/script/titres');

const app = express();

// Rien n'était compressé : le CSS et le script partaient bruts, soit près d'un
// méga-octet de texte à chaque première visite.
app.use(compression());
const PORT = process.env.PORT || 7000;

const REFRESH_COOLDOWN_MS = 20000;

let connectionsByIP = new Map();
// Plusieurs joueurs derrière la même box partagent une seule IP publique :
// une limite à 5 excluait le sixième d'un groupe d'amis. Réglable par variable
// d'environnement si un abus se présentait.
// Ce plafond vise un client qui ouvrirait des sockets en boucle, pas une salle
// de classe. Les opérateurs mobiles passent leurs abonnés derrière une même IP
// (CGNAT) : à 16, la moitié du public d'un live TikTok se serait fait refuser
// sans comprendre pourquoi.
const MAX_CONNECTIONS_PER_IP = parseInt(process.env.MAX_CONNECTIONS_PER_IP, 10) || 100;

// Le plafond d'événements qu'une socket peut envoyer par seconde. Le client le
// plus bavard est celui du Rush : il se limite lui-même à un envoi toutes les
// 60 ms, soit seize par seconde. Vingt-cinq laisse donc de la marge à un
// joueur normal, et ramène un client bricolé de plusieurs milliers par seconde
// à vingt-cinq. Sur un seul dyno, sans quoi un salon peut geler tous les autres.
const EVENEMENTS_PAR_SECONDE = parseInt(process.env.EVENEMENTS_PAR_SECONDE, 10) || 25;
const RAFALE = EVENEMENTS_PAR_SECONDE * 2;   // ce qu'on tolère d'un coup
const REFUS_AVANT_COUPURE = 300;             // au-delà, ce n'est plus un accident





const STATS_THROTTLE_MS = 500; // Max 2 updates par seconde


const PLAYER_COLORS = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8B739', '#52B788', '#E76F51', '#8E44AD'
];

// ============================================
// BOMBANIME - Données et Configuration
// ============================================
const fs = require('fs');
const path = require('path');
const { getAllNamesToBlock, CHARACTER_VARIANTS: BOMB_VARIANTS, THEME_MAPPING: BOMB_THEME_MAPPING } = require('./character-variants');

// Charger les personnages depuis le JSON
let BOMBANIME_CHARACTERS = {};
try {
    const bombDataPath = path.join(__dirname, 'bombdata.json');
    const bombData = JSON.parse(fs.readFileSync(bombDataPath, 'utf8'));
    BOMBANIME_CHARACTERS = bombData.Character || {};
    console.log('✅ BombAnime: Données chargées -', Object.keys(BOMBANIME_CHARACTERS).length, 'séries');

    // Log du nombre de personnages par série
    for (const [serie, chars] of Object.entries(BOMBANIME_CHARACTERS)) {
        console.log(`   📌 ${serie}: ${chars.length} personnages`);
    }
} catch (error) {
    console.error('❌ Erreur chargement bombdata.json:', error.message);
}

// 🔢 Combien de PERSONNAGES par série — ce que le tiroir du salon annonce.
//
// ⚠️ Ce n est PAS `chars.length`. Une série liste ses alias comme autant
// d entrées (« GOKU », « SON GOKU », « KAKAROT »), et citer l un condamne les
// autres : il y a donc moins de personnages citables que de noms. 28 % de moins
// sur l ensemble de la banque — One Piece annonçait 927 là où l on peut en
// citer 689.
//
// ⚠️ Et le regroupement ne vient pas que de `character-variants.js` : la règle
// du MOT ENTIER relie « Mihawk » à « Dracule Mihawk » sans qu aucune entrée ne
// le dise. C est pour ça que le compte se fait avec la VRAIE fonction du jeu,
// dans `npm run bomb:compter`, et pas avec une approximation.
//
// ⚠️ Pourquoi un fichier et pas un calcul ici : 25 secondes, en bloquant la
// boucle du processus, où vivent TOUS les salons.
//
// Le fichier vieillit dès qu on ajoute un nom. On ne lui fait donc pas
// confiance les yeux fermés : on compare le nombre de noms qu il a vu à celui
// qu on a, et toute série qui a bougé retombe sur son compte brut — jamais de
// chiffre faux, au pire un chiffre trop généreux, et le démarrage le dit.
let BOMBANIME_VOLUMES = {};
{
    let comptes = {};
    try {
        comptes = (JSON.parse(fs.readFileSync(path.join(__dirname, 'bombcounts.json'), 'utf8')).series) || {};
    } catch (e) {
        console.warn('⚠️  bombcounts.json illisible — le tiroir comptera les noms. `npm run bomb:compter`');
    }
    const perimees = [];
    for (const [serie, noms] of Object.entries(BOMBANIME_CHARACTERS)) {
        const c = comptes[serie];
        if (c && c.noms === noms.length) {
            BOMBANIME_VOLUMES[serie] = c.persos;
        } else {
            BOMBANIME_VOLUMES[serie] = noms.length;
            if (Object.keys(comptes).length) perimees.push(serie);
        }
    }
    if (perimees.length) {
        console.warn(`⚠️  bombcounts.json a vieilli sur ${perimees.length} série(s) : ${perimees.join(', ')}`
            + ' — elles comptent leurs noms. `npm run bomb:compter`');
    }
}

// 🎬 MANGANIME × ANILIST — le second étage du filtre Manganime (bomb-anilist.js).
// ⚠️ LU ICI, AU DÉMARRAGE, et jamais à la première partie : 1,4 s de lecture
// qui bloquent la boucle, c'est indolore avant l'ouverture du port et
// insupportable au milieu de quinze salons. Le prix en mémoire : ~40 Mo.
// ⚠️ ABSENT OU ILLISIBLE, LE JEU NE CHANGE PAS : la liste manuelle reste
// seule, comme avant le 7 déc. 2026.
const bombAnilist = require('./bomb-anilist.js');
{
    const r = bombAnilist.charger();
    if (!r.ok) {
        console.warn('⚠️  bomb-anilist.json illisible — Manganime sur sa seule liste. `npm run bomb:anilist` (' + r.erreur + ')');
    } else {
        console.log(`✅ Manganime × AniList : ${r.oeuvres} œuvres, ${r.cles} titres (${r.ms} ms)`);
        // Le fichier vieillit dès qu'on touche à la liste. Une entrée qu'il ne
        // connaît pas MARCHE quand même — la liste passe d'abord —, mais elle
        // n'est rattachée à aucune œuvre : on pourrait la citer, puis son titre
        // AniList, et compter deux fois. On le dit au démarrage.
        const inconnues = (BOMBANIME_CHARACTERS.Manganime || []).filter(e => bombAnilist.oeuvreDuManuel(e) === null);
        if (inconnues.length) {
            console.warn(`⚠️  bomb-anilist.json ne connaît pas ${inconnues.length} entrée(s) Manganime : `
                + inconnues.slice(0, 8).join(', ') + (inconnues.length > 8 ? '…' : '') + ' — `npm run bomb:anilist`');
        }
    }
}

// 🖼️ Charger les images des personnages BombAnime
let BOMBANIME_IMAGES = {};
try {
    const bombImagesPath = path.join(__dirname, 'bombimages.json');
    if (fs.existsSync(bombImagesPath)) {
        BOMBANIME_IMAGES = JSON.parse(fs.readFileSync(bombImagesPath, 'utf8'));
        const totalImages = Object.values(BOMBANIME_IMAGES).reduce((sum, serie) => sum + Object.keys(serie).length, 0);
        console.log('✅ BombImages: Données chargées -', totalImages, 'images');
    } else {
        console.log('⚠️ bombimages.json non trouvé - Images désactivées');
    }
} catch (error) {
    console.error('❌ Erreur chargement bombimages.json:', error.message);
}

// 🖼️ Trouver l'image d'un personnage par son nom (gère les variantes)
function getCharacterImage(name, serie) {
    const serieImages = BOMBANIME_IMAGES[serie];
    if (!serieImages) return null;
    
    const upperName = name.toUpperCase();
    
    // 1. Match exact dans bombimages
    if (serieImages[upperName]) return serieImages[upperName];
    
    // 2. Chercher parmi les clés (case-insensitive)
    for (const [mainName, imgUrl] of Object.entries(serieImages)) {
        if (upperName === mainName.toUpperCase()) return imgUrl;
    }
    
    // 3. Chercher via les variantes de bombdata
    // Si le nom soumis est une variante, trouver le nom principal qui a une image
    const characters = BOMBANIME_CHARACTERS[serie] || [];
    const allVariants = getAllNamesToBlock(upperName, characters, serie);
    for (const variant of allVariants) {
        const variantUpper = variant.toUpperCase();
        for (const [mainName, imgUrl] of Object.entries(serieImages)) {
            if (variantUpper === mainName.toUpperCase()) return imgUrl;
        }
    }
    
    return null;
}

// Configuration BombAnime
// ⚡ RUSH — 308 portraits, leurs alias, et les filtres d'anime
// 🏔️ Ascension : le moteur vit dans son propre fichier. Il ne connaît ni
// Supabase ni les autres modes, et prend l'état du salon en paramètre.
const ascension = require('./server-ascension.js');
const collect = require('./server-collect.js');
const choixVF = require('./server-choice.js');
const codanimeMoteur = require('./server-codanime.js');
// 🌊 Le socle AniList. Le `require` ne lit RIEN du disque : le module se
// contente d'exister tant que personne n'appelle `charger()`.
const anilist = require('./anilist-donnees.js');
const diveMoteur = require('./server-dive.js');
// ⚔️ Clash. Le `require` ne lit pas `clash-favoris.json` : le vivier n'est
// chargé qu'au premier `demarrer`, comme le socle AniList.
const clashMoteur = require('./server-clash.js');
// 闘 Rumble : le même défi pour tous, au même moment.
const rumbleMoteur = require('./server-rumble.js');
// ⚠️ LES QUATRE TAILLES DE VIVIER, en clair : « les 120 plus connus » donne
// des duels qu'on tranche de mémoire, « les 556 » en donne qu'on devine.
// 300 est le défaut, assez large pour surprendre sans tomber dans l'inconnu.
// ⚠️ PAS DE BORNE DE VIVIER POUR CLASH. Un réglage « Personnages »
// (120 · 200 · 300 · Tous) a vécu quelques heures le 5 décembre 2026 ; Adem
// l'a retiré — « par défaut ce sera toujours tout » — au profit de FILTRES à
// venir (une série, les protagonistes…), qui choisissent un sous-ensemble par
// son SENS et non par son rang. Et sa dernière valeur portait déjà le défaut
// classique du compte écrit en dur : elle valait 556, le fichier est passé à
// 692, et « Tous » en excluait 136 en prétendant les prendre.
const jetons = require('./jetons-images.js');
const interdits = require('./pseudos-interdits.js');
jetons.recenser('rushpic');
// 🎵 Les jaquettes des séries, servies sous jeton au Rush Opening : leur nom de
// fichier EST le nom de la série. Clash les sert toujours en clair sous
// /animepic/ (il affiche le nom de toute façon) — les deux adresses coexistent.
jetons.recenser('animepic');

// 🎵 RUSH OPENING — le réglage « Contenu » du Rush (server-rush-opening.js).
// ⚠️ APRÈS bomb-anilist (la réponse est une œuvre AniList) et après les jetons.
const rushOpening = require('./server-rush-opening.js');
{
    const r = rushOpening.charger({ anilist: bombAnilist, jetons });
    if (!r.ok) console.warn('⚠️  Rush Opening indisponible : ' + r.erreur);
    else {
        console.log(`🎵 Rush Opening : ${r.chansons} extraits sur ${r.series} séries, ${r.suggestions} suggestions`);
        if (r.orphelines.length) console.warn('⚠️  Rush Opening : sans œuvre AniList — ' + r.orphelines.join(', '));
    }
}

// Les barèmes que l'hôte peut choisir. Quinze étages à trente secondes font
// une partie d'environ sept minutes pour qui ne bloque nulle part.
const ASCENSION_ETAGES = [10, 15, 20];
const ASCENSION_TIMERS = [20, 30, 45];

const RUSH_DATA = require('./rushdata.json');

// 🎲 Le mélange des réponses du quiz (Fisher-Yates) : chaque place a la même chance.
// ⚠️ Surtout pas `sort(() => 0.5 - Math.random())` : la bonne réponse, placée en tête
// avant le mélange, ressortait première 29 % du temps au lieu de 17.
function melangerReponses(liste) {
    const t = [...liste];
    for (let i = t.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
}
// 🖼 Le décor du quiz : UN fond et UN minuteur pour toute la partie, les mêmes pour tout
// le salon (Adem, 2 janv. 2027). Il voyage dans chaque question, donc aussi dans
// `/game/state` : un rafraîchissement ou un spectateur retrouve le même.
// Les dessins vivent dans quiz-fonds.js et quiz-minuteurs.js ; les noms doivent y exister.
const QUIZ_FONDS = ['ville', 'biblio', 'mur', 'cerisier'];
const QUIZ_MINUTEURS = ['chat', 'bougie', 'eventail'];
function tirerDecorQuiz(avant) {
    const un = (noms, sauf) => { const n = noms.filter((x) => x !== sauf); return n[Math.floor(Math.random() * n.length)]; };
    return { fond: un(QUIZ_FONDS, avant && avant.fond), minuteur: un(QUIZ_MINUTEURS, avant && avant.minuteur) };
}
const RUSH_PERSOS = RUSH_DATA.personnages;
const RUSH_FILTRES = RUSH_DATA.filtres;

// ⚠️ LE COMPTE DE CHAQUE FILTRE SE CALCULE ICI, il n'est plus lu du fichier.
// `rushdata.json` le portait EN DUR à côté de la liste des personnages : deux
// écritures de la même chose, et la première qui bouge fait mentir l'autre en
// silence. Mesuré le jour où 115 portraits ont été versés — le tiroir
// annonçait « Tout (366) » alors que le vivier en comptait 481.
//
// Compter coûte une boucle sur quelques centaines d'entrées, une fois, au
// démarrage : il n'y a aucune raison de le retenir à la main. ⚠️ Et le calcul
// reprend EXACTEMENT la règle de `rushPiocher` — une liste d'animes vide veut
// dire « tout le vivier », pas « aucun personnage ».
for (const f of Object.values(RUSH_FILTRES)) {
    f.compte = (f.animes && f.animes.length)
        ? RUSH_PERSOS.filter(p => f.animes.includes(p.anime)).length
        : RUSH_PERSOS.length;
}

// 🌊 DIVE — les bornes des reglages d hote. Tout ce qui n y figure pas est
// refuse par les routes, comme chez Rush : le client n est jamais la source
// de verite sur ce qui est jouable.
const DIVE_CONFIG = {
    MIN_PLAYERS: 1,             // jouable seul, comme Rush : on descend contre son record
    // ⚠️ TRENTE, ET C EST LA LARGEUR DE L EAU QUI LE DIT. Voir
    // `plafondDuSalon` : le moteur en tient cinquante sans broncher, c est
    // l ecran qui plafonne. Changer ce nombre sans toucher a `colonnes`
    // dans `dive-monde.js` rendrait les bulles trop petites pour etre lues.
    MAX_PLAYERS: 30,
    DECORS: ['ocean', 'gouffre', 'cosmos', 'abime'],
    DECOR_DEFAUT: 'ocean',
    // ⚠️ UNE PLAGE, ET PLUS UNE LISTE, depuis le 4 decembre 2026 : l hote
    // regle le nombre de questions au curseur, de dix a trente. Les trois
    // choix d avant (5, 7, 10) allaient avec un souffle de vingt secondes ;
    // les parties se sont allongees, et sept questions passaient en trois
    // minutes. Quinze par defaut.
    QUESTIONS_MIN: 10,
    QUESTIONS_MAX: 30,
    // Par pas de cinq (26 dec. 2026) : un nombre au hasard ouvrait son propre
    // palmares au classement, ou l on se retrouvait seul (« 23 »).
    QUESTIONS_PAS: 5,
    QUESTIONS_DEFAUT: 15,
    // ⚠️ « DIFFICILE », PLUS « EXPERT », depuis le 4 décembre 2026 : Adem a
    // tranché le mot, qui décrit la question et non le joueur. L'ancien reste
    // accepté EN ENTRÉE par `set-difficulte`, le temps qu'un onglet resté
    // ouvert sur l'ancienne page se recharge.
    DIFFICULTES: ['normal', 'difficile'],
    // ⚠️ L ECHELLE A MONTE DE DIX SECONDES le 3 decembre 2026, en deux fois
    // et sur la meme soiree : 15/20/25 au depart, puis 20/25/30, puis
    // 25/30/35 — Adem a rejoue entre les deux et trouvait toujours le debut
    // trop serre. C est le DEPART qui monte ; la degressivite ci-dessous ne
    // bouge pas, et elle n est pas reglable.
    // ⚠️ PUIS IL EST REDESCENDU le 6 decembre 2026, demande d Adem : une
    // reglette de 10 a 30 par pas de 5, et 15 PAR DEFAUT. Le defaut s ecrit
    // dans `etatNeuf` (server-dive.js) — cette constante ne fait que le dire.
    SOUFFLES: [10, 15, 20, 25, 30],
    SOUFFLE_DEFAUT: 15,
    // ⚠️ Ce que l on retire au souffle a chaque palier franchi, en secondes.
    // C est l anti-triche du mode : vingt secondes laissent le temps d ouvrir
    // un autre onglet, dix non. La liste est volontairement plus courte que le
    // nombre de questions possibles — au-dela, on reste sur la derniere valeur.
    // Avec le depart a 30 : 30, 28, 26, 24, 22, 21, 20.
    // ⚠️ ET LE GARDE-FOU NE MORD PLUS EN NORMAL : a 30 de depart, la
    // septieme question a encore 20 s, soit le temps d ouvrir un onglet.
    // C est assume — Adem a joue et trouvait trop court — mais si la triche
    // se voit un jour, c est ici qu il faut creuser, pas sur le depart.
    SOUFFLE_PALIERS: [0, 2, 4, 6, 8, 9, 10],
    FAMILLES: ['persos', 'oeuvres', 'industrie'],
    // L echelle de rarete, en metres. Elle n est pas reglee par l hote :
    // c est l echelle du mode.
    // ⚠️ DEUX PALIERS DE PLUS depuis le 3 decembre 2026, demandes par Adem
    // pour les questions ecrites a la main : six crans ne suffisaient pas a
    // etaler une liste qu on classe soi-meme. Les valeurs continuent la
    // courbe, dont le rapport se resserre a chaque cran (3,2 puis 2,5 ·
    // 2,25 · 2 · 1,9) : 1700 -> 3000 -> 5000.
    // ⚠️ CENT CRANS DEPUIS LE 4 DECEMBRE 2026, ET L ECHELLE VIT DANS LE
    // SOCLE. Elle y est definie une seule fois (`anilist.PALIERS`), parce
    // que c est le socle qui fabrique les paliers generes : deux tables a
    // tenir d accord, c est une table de trop.
    // Les huit anciens crans existent toujours, aux memes metres, aux
    // positions 1, 23, 40, 55, 68, 80, 90 et 100. Verifie sur les 171 859
    // personnages : aucun ne change de prix.
    // ⚠️ RIEN DE GENERE N ATTEINT LE HAUT : `palierParFavoris` et
    // `palierParRang` s arretent a l equivalent de l ancien 6, soit 80, et
    // les plafonds aussi. Au-dela, c est une liste posee a la main.
    PALIERS: anilist.PALIERS,
    BONUS_VITESSE: 0.15,        // jusqu a +15 % pour une reponse donnee tot
    // 📜 LE BONUS DES LISTES EXHAUSTIVES (Adem, 12 dec. 2026) — les questions
    // ecrites a la main (« Cite un Namek »). Une liste fermee, on peut la
    // connaitre EN ENTIER : Saonel ou Pirina sont un vrai savoir, et au bareme
    // commun ils ne valaient que 585 m. Au-dela du cran `seuil`, le prix
    // devient `prix × facteur + plus`. Sous le seuil rien ne bouge — Piccolo
    // reste a 25 m — et une suggestion recopiee (cran 1) n en touche rien.
    // ⚠️ Les questions fabriquees depuis AniList ne sont PAS concernees.
    BONUS_LISTE: { seuil: 40, plus: 350, facteur: 1.5 },
    // Temps ecoule sans reponse : on remonte, sans jamais repasser au-dessus
    // de la surface. Douze pour cent, et au moins soixante metres.
    REMONTEE_PART: 0.12,
    REMONTEE_MIN: 60,
    // Le temps de lire qui a trouvé quoi avant la question suivante. Assez
    // long pour voir le partage — c'est le moment où l'on comprend qu'on
    // s'est fait prendre sa réponse —, assez court pour ne pas casser le
    // rythme sur sept questions.
    // ⚠️ UN PLAFOND, PAS UN DÉLAI. C'est le joueur qui avance (Entrée ou le
    // bouton), et cette valeur ne sert qu'à débloquer un salon où quelqu'un
    // est parti sans cliquer. Généreuse exprès : à six, le dernier à lire ne
    // doit pas être bousculé par le premier.
    // ⚠️ 10 s DEPUIS LE 6 DÉC. 2026 (22 avant, puis 7 le même jour), demandé par Adem : c'est
    // désormais lui SEUL qui fait avancer un plongeur parti ou endormi —
    // l'exclusion au bout de trois silences a été retirée —, et 22 s par
    // question faisaient d'un absent un boulet pour la finale.
    PLAFOND_REVEIL: 10000,
    // 🏁 LE COMPTE À REBOURS FINAL de la mêlée (réglage `finale`, oui par
    // défaut — 6 déc. 2026, Adem). Dès que la MOITIÉ des plongeurs a fini,
    // les autres ont une minute, puis tout le monde remonte avec ses mètres
    // du moment. Sans lui, ceux qui avaient fini attendaient le dernier
    // jusqu'à ses quinze souffles. `DIVE_FINALE_MS` ne sert qu'aux suites.
    FINALE_MS: parseInt(process.env.DIVE_FINALE_MS, 10) || 60000,
};

const RUSH_CONFIG = {
    // ⏱️ « Passer » a un délai d une seconde (12 déc. 2026, Adem) : marteler le
    // bouton faisait défiler cinq portraits par seconde. Compté depuis le
    // dernier « passer », pas depuis l arrivée du portrait — un passer isolé
    // reste immédiat. Tenu ICI : le grisé du client n est qu un affichage.
    PASSER_DELAI_MS: 1000,
    MIN_PLAYERS: 1,             // jouable seul : c'est une course contre soi
    // Pas de plafond : le mode est solo-simultane, personne n attend son tour.
    // La constante MAX_PLAYERS vivait ici sans etre lue nulle part — elle
    // laissait croire a une limite de trente qui n a jamais ete appliquee.
    // ⚠️ 30 s A ETE RETIRE, et c est volontaire. Une manche de 30 s payait
    // 80 xp de participation : le meilleur rapport du jeu, et rien
    // d anormal a detecter puisque la manche etait vraie. Le plancher d xp
    // de Rush est passe a 55 s (XP_MODES, server-comptes.js) ; laisser le
    // reglage descendre a 30 aurait donne une manche jouable mais qui ne
    // rapporte RIEN, ce qui est pire qu une manche absente — on ne comprend
    // pas pourquoi.
    // 120 prend sa place : trois choix restent trois choix.
    DUREES: [60, 90, 120],      // durée de la manche, en secondes
    DUREE_DEFAUT: 60,
    PERSO_DEFAUT: 8,            // secondes par personnage, 0 = sans limite
    PERSO_MIN: 5,
    PERSO_MAX: 12,
    // Un joueur rapide enchaîne une quarantaine de portraits : on en prépare
    // largement plus, car celui qui échoue souvent avance encore plus vite.
    LONGUEUR_SEQUENCE: 120,
    // Le multiplicateur monte d'un cran toutes les dix bonnes réponses D'AFFILÉE.
    // Le palier se compte en RÉPONSES, jamais en points : dix réponses valent
    // dix points, dix de plus à ×2 en valent vingt, si bien qu'on ouvre le ×3
    // avec trente points au compteur. Compter le palier sur le score aurait
    // ouvert le ×3 après quinze réponses, puis le ×4 après quatre de plus —
    // l'emballement se serait mangé lui-même.
    MULT_PALIER: 10,
    // Les jokers d'une manche : passer un portrait SANS casser la série.
    // Deux, et pas trois — la série est tout ce que le mode compte, et un
    // joker est la seule façon d'en garder une sans reconnaître. Trop
    // nombreux, ils feraient du Rush un mode où l'on esquive ce qu'on ne sait
    // pas ; deux couvrent le coup de malchance, pas une stratégie.
    JOKERS: 2,
};

const BOMBANIME_CONFIG = {
    MIN_PLAYERS: 2,
    MAX_PLAYERS: 15,
    DEFAULT_LIVES: 2,
    DEFAULT_TIMER: 8,
    MIN_TIMER: 5,
    MAX_TIMER: 12,
    ALPHABET_BONUS_LIVES: 1,
    // Combien de lettres sont demandées — LE MÊME NOMBRE POUR TOUTES LES
    // SÉRIES. C est la plus pauvre qui fixe le chiffre : Demon Slayer ne
    // fournit que vingt lettres dans au moins trois de ses cent cinquante-cinq
    // noms. Sa vingt et unième serait un F présent dans UN SEUL nom.
    //
    // ⚠️ Vingt est donc un maximum, pas un choix : monter à vingt et un
    // rendrait l alphabet de Demon Slayer suspendu à un nom précis, et à
    // vingt-deux il redeviendrait carrément impossible.
    LETTRES_ALPHABET: 20,
    // Et une lettre ne compte que si la série la fournit dans au moins tant
    // de noms : à un seul nom, elle est atteignable en théorie et pas en jeu.
    LETTRES_MIN_NOMS: 3,

    // ── Les défis ──
    DEFI_SERIE: 10,      // bonnes réponses d affilée
    DEFI_LONGUEUR: 7,    // « plus de sept lettres » — mesuré, toutes les séries suivent
    // Le perso caché : bornes de longueur, et le rythme des indices.
    CACHE_MIN: 4,
    CACHE_MAX: 12,
    // ⚠️ Une lettre de plus toutes les N réponses DE LA TABLE, pas du joueur :
    // l indice est commun, il doit avancer au même rythme pour tout le monde.
    CACHE_INDICE_TOUS_LES: 30,

    // ── Mèche CONTINUE ──
    // Une seule mèche pour toute la manche, tirée au sort au départ.
    //
    // ⚠️ Elle ne garantit PAS un tour complet, et c est voulu. Une mèche assez
    // longue pour que chacun joue une fois rendrait le premier tour sans
    // danger : la bombe ne POURRAIT pas partir, tout le monde le sentirait au
    // bout de deux parties, et le mode ne commencerait qu au second tour. Or
    // la tension, c est « elle peut partir maintenant ».
    //
    // La durée vaut « joueurs vivants × B × aléa », B étant réglé par l hôte.
    // À dix joueurs et B = 3,5 ça boucle presque toujours ; si le groupe
    // traîne, elle part au huitième, et c est mérité.
    MECHE_B_DEFAUT: 3.5,        // secondes de mèche par joueur
    MECHE_B_MIN: 2,
    MECHE_B_MAX: 5,
    MECHE_ALEA_MIN: 0.8,        // l aléa, sans quoi on compterait
    MECHE_ALEA_MAX: 1.3,
    MECHE_PLANCHER: 12,         // à deux, la formule donnerait 7 s
    MECHE_PLAFOND: 75           // à quinze, elle donnerait plus d une minute
};


// 💣 Set pour réserver les places pendant le traitement async (évite les race conditions)


// SERIES_FILTERS importé depuis dbs.js


// ============================================
// Middleware
// ============================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set('trust proxy', 1);


// ============================================
// 📊 STATS PUBLIQUES (page d'accueil)
// ============================================

// Historique des parties : en mémoire d'abord (aucune dépendance), persisté dans
// la table `game_history` si elle existe. SQL de création : docs/game-history.sql
const recentGames = [];
let gamesPlayedTotal = 0;   // parties terminées (depuis la base si game_history existe)
// null = pas encore su, true = la colonne « reglages » existe, false = absente.
let colonneReglagesOk = null;
const RECENT_GAMES_MAX = 8;

// Ajouté au compteur de questions affiché sur l'accueil — c'est un chiffre de
// vitrine, pas le contenu de la base. Le back-office /question, lui, montre le
// vrai nombre.
const QUESTIONS_VITRINE = 500;

// Délai entre la révélation d'une question et la suivante, en mode auto.
// Les deux minuteries valaient déjà 5 s, mais logs et commentaires annonçaient
// 3 s : l'anneau de décompte affiché à l'hôte doit suivre la vraie valeur.
const AUTO_DELAI_MS = parseInt(process.env.AUTO_DELAI_MS, 10) || 5000;

// Sursis laissé à un joueur qui se déconnecte DU SALON — jamais en cours de
// partie, où il est conservé quoi qu'il arrive.
//
// ⚠️ Cinq secondes ne suffisaient pas, et le défaut ne se voyait qu'à
// plusieurs sur téléphone : verrouiller son écran, passer sur le chat du
// stream ou changer d'antenne coupe la socket bien au-delà. Le joueur était
// alors retiré du salon ; à son retour « register-authenticated » ne trouvait
// plus aucun salon à son nom, et « join-lobby » le refusait dès que l'hôte
// avait relancé (« Partie déjà en cours »). Il restait devant SON écran de
// salon sans être nulle part — « j'étais dans le salon, pourquoi je ne suis
// pas en jeu ». Constaté en direct, entre deux manches, sur un stream à douze.
//
// Une minute laisse le temps de lire le chat et de revenir. Le risque inverse
// — un fantôme dans la liste — est bénin : l'hôte peut l'exclure, et rien
// n'attend un joueur absent au démarrage.
const DELAI_RETRAIT_JOUEUR_MS = parseInt(process.env.GRACE_LOBBY_MS, 10) || 60000;
// 🚫 Un joueur exclu par l hote ne peut pas revenir dans le salon avant ce delai (voir join-lobby).
const EXCLUSION_MS = parseInt(process.env.EXCLUSION_MS, 10) || 15000;

// ── Deux seuils, deux questions ──
// Le compteur de l'accueil et la liste qui l'accompagne ne disent pas la même
// chose. Le compteur dit combien on a joué : une partie à trois en est une, et
// c'est ce chiffre qui renseigne sur le trafic du site. La liste montre les
// dernières parties dignes d'être montrées — cinq joueurs, quel que soit le
// mode, une manche en dessous n'apprend rien à qui arrive sur la page.
//
// Le seuil ne dépend plus du mode. Il valait quinze au quiz et cinq ailleurs,
// ce qui écartait de la liste des parties de quiz tout à fait honorables.
//
// ⏳ LES DEUX TOMBENT A UN HORS PRODUCTION (docs/restrictions-levees.md). Une
// partie d essai se joue a deux, parfois a un avec un bot : aux seuils de
// production, l accueil local n aurait JAMAIS rien montre, et l on reglerait
// une liste qu on ne voit pas. Une variable d environnement passe quand meme
// devant, pour pouvoir eprouver les vrais seuils sans quitter sa machine.
//
// ⚠️ Sans effet sur la production, et sans effet sur SA base : ce seuil
// filtre ce qu on LIT, pas ce qu on ecrit. Les parties a deux etaient deja
// enregistrees, elles etaient seulement ecartees de l affichage.
const SEUIL_DEV = comptes.SANS_LIMITES ? 1 : 0;
const MIN_JOUEURS_COMPTEUR = parseInt(process.env.MIN_JOUEURS_COMPTEUR, 10) || SEUIL_DEV || 3;
const MIN_JOUEURS_LISTE = parseInt(process.env.MIN_JOUEURS_LISTE, 10) || SEUIL_DEV || 5;
let gameHistoryTableOk = null; // null = pas encore testé, false = table absente

let questionsCountCache = { value: null, at: 0 };
const QUESTIONS_COUNT_TTL = 5 * 60 * 1000;

// ============================================
// 🖼️ AVATARS — la liste blanche
// ============================================
// ⚠️ `avatarUrl` est diffusé à TOUS les joueurs et rendu dans un <img src>.
// Laisser le client en choisir la valeur reviendrait à lui laisser faire
// charger ce qu'il veut par le navigateur de tous les autres : une image
// distante qui relève leurs IP, ou pire. On n'accepte donc qu'un nom de la
// liste, et tout le reste retombe sur le défaut.
//
// ⚠️ Cette liste est la SEULE, et le commentaire d'avant disait le contraire.
// Il annonçait un jumeau `AVATARS` dans app.js à tenir à jour en même temps :
// il n'existe plus. Le tiroir de l'accueil reçoit la liste par /api/avatars
// (voir `chargerAvatars` dans app.js) et ne connaît en dur que le défaut.
// Ajouter un avatar demande donc le fichier et cette ligne, rien d'autre.
// Les fichiers vivent dans src/img/avatarpic (servi à la racine), sauf le
// défaut, dans src/img/avatar.
const AVATAR_DEFAUT = 'novice.png';
const AVATARS_AUTORISES = new Set([
    AVATAR_DEFAUT,
    // Naruto
    'naruto.webp',
    'sasuke.webp',
    // One Piece
    'luffy.webp',
    'zoro.webp',
    'sanji.webp',
    'nami.webp',
    'robin.webp',
    // Dragon Ball
    'goku.webp',
    'vegeta.webp',
    'trunks.webp',
    // Bleach
    'ichigo.webp',
    'rukia.webp',
    'aizen.webp',
    // My Hero Academia
    'deku.webp',
    'bakugo.webp',
    'shoto.webp',
    // L Attaque des Titans
    'eren.webp',
    'mikasa.webp',
    'levi.webp',
    // Demon Slayer
    'tanjiro.webp',
    'rengoku.webp',
    'mitsuri.webp',
    // Fairy Tail
    'natsu.webp',
    'erza.webp',
    'lucy.webp',
    // Death Note
    'light.webp',
    // Hunter x Hunter
    'killua.webp',
    'kurapika.webp',
    // Jujutsu Kaisen
    'sukuna.webp',
    'gojo.webp',
    // Reborn
    'tsuna.webp',
    'fran.webp',
    // JoJo
    'giorno.webp',
    'dio.webp',
    // Haikyū
    // ⚠️ Le fichier s'appelle « hinata », et il était rangé sous Naruto —
    //    mais c'est Hinata SHŌYŌ, le roux de Haikyū, pas Hinata Hyūga. Deux
    //    personnages très connus pour un seul prénom : le nom de fichier ne
    //    tranche pas, seule l'image le dit. Le renommer casserait l'avatar de
    //    ceux qui le portent (ils retomberaient sur le défaut), donc il garde
    //    son nom et c'est ce commentaire qui fait foi.
    'hinata.webp',
    // Frieren
    'fern.webp',
    // Fate
    'rin.webp',
    // Steins Gate
    'makise.webp',
    // Persona 5
    'joker.webp',
    // Code Geass
    'lelouch.webp',
    'cc.webp',
    // Bocchi the Rock!
    'bocchi.webp',
    // (Chuunibyou — Rikka — et Higurashi — Satoko — retirés le 22 déc. 2026, Adem)
    // Yu-Gi-Oh!
    'yugi.webp',
    // A Sign of Affection
    'yuki.webp',
    // Chainsaw Man
    'denji.webp',
    'makima.webp',
    // (Power retirée le 22 déc. 2026, Adem)
    'reze.webp',
    // ⚠️ « yoru » est le DÉMON DE LA GUERRE, deuxième partie — la vignette
    //    montre Asa Mitaka avec la cicatrice en travers du visage. Rien dans
    //    le nom ne le dit, et « Yoru » tout court se retrouve ailleurs ; si
    //    un jour un autre Yoru arrive, c'est le nouveau qui prendra un
    //    suffixe, pas celui-ci — le renommer casserait l'avatar de ceux qui
    //    le portent, comme pour « hinata » plus haut.
    'yoru.webp',
    // The Quintessential Quintuplets
    'nino.webp',
    // Fullmetal Alchemist
    'edward.webp',
    // Blue Lock
    // ⚠️ « nagi2 » et non « nagi » : src/img porte deja un nagi.webp, et ce
    //    dossier est servi a la racine AVANT avatarpic. Express rend le
    //    premier trouve — l avatar affichait donc l image du mode, sans que
    //    rien ne le signale. Voir le garde-fou au demarrage.
    'nagi2.webp',
    // GTO
    'onizuka.webp',
    // Vinland Saga
    'thorfinn.webp',
    // Re:Zero
    'rem.webp',
    // Sword Art Online
    'asuna.webp',
    'sinon.webp',
    // Food Wars
    'erina.webp',
    'soma.webp',
    // Evangelion
    'rei.webp',
    // Sakamoto Days
    'nagumo.webp',
    'sakamoto.webp',
]);

// ⚠️ Un nom listé dont le FICHIER manque laisse une vignette cassée dans le
// tiroir et un carré vide dans l'hexagone, sans rien dire. On le dit ici,
// au démarrage, comme le fait pseudos-interdits.js pour ses termes écartés.
{
    const dossiers = [__dirname + '/src/img/avatarpic/', __dirname + '/src/img/avatar/'];
    const absents = [...AVATARS_AUTORISES].filter(f =>
        !dossiers.some(d => require('fs').existsSync(d + f)));
    if (absents.length) {
        console.warn('⚠️ Avatars : ' + absents.length + ' fichier(s) manquant(s) — '
            + absents.join(', ') + '. Listés mais absents de src/img/avatarpic.');
    }

    // ⚠️ ET LE CAS INVERSE : un avatar bien présent, mais MASQUÉ.
    //
    // `src/img` est servi à la racine AVANT `src/img/avatarpic`, et Express
    // rend le premier fichier trouvé. Un avatar qui porte le nom d'une image
    // de `src/img` n'est donc jamais servi : c'est l'autre qui sort, à la
    // bonne adresse, avec le bon code HTTP, sans un mot.
    //
    // C'est arrivé avec `nagi.webp` — l'avatar montrait l'image du mode. Rien
    // ne pouvait le dire : le fichier existe, la liste est juste, la requête
    // réussit. Seul le contenu est faux, et il faut le voir à l'œil.
    const masques = [...AVATARS_AUTORISES].filter(f =>
        fs.existsSync(__dirname + '/src/img/' + f)
        || fs.existsSync(__dirname + '/src/img/questionpic/' + f));
    if (masques.length) {
        console.warn('⚠️ Avatars MASQUÉS : ' + masques.join(', ')
            + ' — un fichier du même nom vit dans src/img (ou questionpic), servi'
            + ' avant avatarpic. C est lui qui sort. Renommer l avatar.');
    }
}

// ⚠️ LE JETON DE VERSION.
//
// Un avatar remplacé garde son nom de fichier : le navigateur, qui le tient
// en cache pour une semaine, continuait de servir l'ancienne image sans même
// demander au serveur. Un rafraîchissement forcé n'y suffisait pas — le
// panneau ne charge ses vignettes qu'à son ouverture, donc APRÈS la
// navigation, et elles échappaient au contournement du cache.
//
// Chaque fichier porte donc un jeton tiré de sa date de modification.
// Remplacer l'image change le jeton, donc l'URL, donc le cache tombe de
// lui-même. En échange, le dossier peut être mis en cache pour un an.
//
// ⚠️ Le jeton ne voyage QUE dans le src des images. Le nom qui circule sur
// le fil — ce que le client envoie à la jointure, ce que `avatarUrl` porte
// dans les diffusions — reste nu, sans quoi la liste blanche le refuserait.
const AVATARS_VERSIONS = new Map();
{
    const fsx = require('fs');
    const dossiers = [__dirname + '/src/img/avatarpic/', __dirname + '/src/img/avatar/'];
    for (const f of AVATARS_AUTORISES) {
        const chemin = dossiers.map(d => d + f).find(c => fsx.existsSync(c));
        // Un fichier absent a déjà été signalé juste au-dessus : on lui donne
        // un jeton quand même, pour que la liste garde la même forme.
        AVATARS_VERSIONS.set(f, chemin
            ? Math.floor(fsx.statSync(chemin).mtimeMs).toString(36)
            : '0');
    }
}

// L adresse d un avatar, telle qu une page doit l ecrire. Les deux dossiers
// sont servis a la racine, le jeton de version vient d AVATARS_VERSIONS.
// C est le pendant serveur de `srcAvatar()` dans app.js.
function srcAvatarServeur(f) {
    const nom = f || AVATAR_DEFAUT;
    const v = AVATARS_VERSIONS.get(nom);
    return '/' + nom + (v ? '?v=' + v : '');
}

// 🤖 LE VIVIER DU PARTENAIRE.
//
// Le bot de BombAnime ne puise pas dans la liste des joueurs : il a son propre
// dossier, src/img/avatarpic/bot/, et celui-ci est LU AU DEMARRAGE plutot
// qu'ecrit en dur. Poser un fichier dedans suffit donc a l'ajouter — c'est le
// seul endroit du projet ou l'on ajoute une image sans toucher au code, et
// c'est voulu : ces portraits-la n'ont aucune contrainte de nom, personne ne
// les envoie sur le fil, et le serveur seul les attribue.
//
// ⚠️ Ils sont EXCLUS de la liste blanche des joueurs. Le tiroir de l'accueil ne
// les propose donc pas, et un joueur ne peut pas se faire passer pour le
// partenaire : le vivier du bot doit rester le sien.
const AVATARS_BOT = [];
{
    const fsx = require('fs');
    const dossier = __dirname + '/src/img/avatarpic/bot/';
    let misDeCote = 0;
    if (fsx.existsSync(dossier)) {
        for (const f of fsx.readdirSync(dossier).sort()) {
            if (!/\.(webp|png|jpe?g|gif)$/i.test(f)) continue;
            // ⚠️ Un nom qui commence par « _ » est MIS DE COTE : le fichier reste
            // dans le dossier, mais il ne sort plus au tirage. C'est la seule
            // facon de retirer un portrait sans le supprimer — et il en fallait
            // une, le dossier etant lu tel quel. Un simple renommage le remet
            // en jeu, et le demarrage dit combien sont ecartes pour qu'on ne
            // cherche pas pourquoi un visage ne revient jamais.
            if (f.startsWith('_')) { misDeCote++; continue; }

            AVATARS_BOT.push('bot/' + f);
            AVATARS_VERSIONS.set('bot/' + f,
                Math.floor(fsx.statSync(dossier + f).mtimeMs).toString(36));
        }
    }
    // Dossier vide ou absent : le partenaire garde le portrait par defaut, et
    // on le dit, sinon on croirait le tirage casse.
    console.log(AVATARS_BOT.length
        ? '🤖 Partenaire BombAnime : ' + AVATARS_BOT.length + ' portrait(s) au tirage'
          + (misDeCote ? ', ' + misDeCote + ' mis de cote (prefixe _).' : '.')
        : '🤖 Partenaire BombAnime : aucun portrait dans src/img/avatarpic/bot/, il gardera ' + AVATAR_DEFAUT + '.');
}

// Le portrait du partenaire, tire au sort. Retombe sur le defaut si le vivier
// est vide, pour que l'appelant n'ait jamais a s'en soucier.
function avatarDeBot() {
    if (!AVATARS_BOT.length) return AVATAR_DEFAUT;
    return AVATARS_BOT[Math.floor(Math.random() * AVATARS_BOT.length)];
}

// 🫧 Le partenaire porte une bulle de la BOUTIQUE, tirée au sort (Adem,
// 20 déc. 2026) : c'est la vitrine — on voit en jeu ce qu'on pourrait acheter.
// Jamais « Papier », la gratuite : elle ne montrerait rien. Retirée tous les
// départs de manche, comme le portrait. Posée dans `cosmetiquesJoueurs` comme
// celle d'un joueur : `cosmetiquesDuSalon` et la diffusion la portent sans rien
// savoir du bot.
function habillerBot(playerId) {
    const COS = require('./src/script/cosmetiques.js');
    const payantes = (COS.BULLES || []).filter((b) => !b.gratuit && b.prix);
    if (!payantes.length) return;
    const b = payantes[Math.floor(Math.random() * payantes.length)];
    cosmetiquesJoueurs.set(playerId, { bulle: b.id });
    diffuserCosmetiques(playerId);
}

// La liste que le client peint. Elle sort d'ici et de nulle part ailleurs :
// c'est ce qui supprime le risque d'une liste cliente désynchronisée, où un
// avatar visible dans le tiroir était refusé une fois en partie.
// 💣 Combien de personnages par serie de BombAnime. Le client tient la liste
// des series — leurs noms d affichage sont a lui — mais pas leur volume, qui
// vit dans bombdata.json. Sans cette route, le panneau de choix afficherait
// des nombres ecrits en dur, qui deriveraient au premier ajout.
app.get('/api/bombanime-series', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    // Des PERSONNAGES, pas des noms : voir BOMBANIME_VOLUMES plus haut.
    res.json(Object.keys(BOMBANIME_CHARACTERS)
        .map(id => ({ id, n: BOMBANIME_VOLUMES[id] })));
});

// 🔑 De quoi ouvrir une connexion depuis le navigateur.
//
// ⚠️ La clef publique n est PAS ecrite en dur dans app.js. Elle est publique
// par conception — RLS la borne, et la seule politique de `comptes` est
// « chacun lit sa ligne » —, mais LE DEPOT EST PUBLIC : une clef commitee ne
// se change plus sans reecrire l historique. Servie depuis l environnement,
// elle se fait tourner sans toucher au code.
//
// ⚠️ Et `server-comptes.js` REFUSE de la servir si elle se trouve etre la
// service_role : une confusion entre les deux ne casserait rien a l ecran et
// ouvrirait la base entiere a qui ouvre l onglet reseau.
//
// Sans configuration, rend `{ actif: false }` : le client n affiche alors
// aucun bouton de connexion, plutot que d en montrer un qui echoue.
app.get('/api/auth-config', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.json(comptes.configPourNavigateur());
});

// 🧪 Banc d essai de la connexion — MISE AU POINT SEULEMENT.
//
// ⚠️ FERMEE EN PRODUCTION, comme les bots de mise au point et
// /admin/ascension/solution. Elle rend le fournisseur et le debut de
// l identifiant : rien de secret, mais c est une surface d examen qui n a
// aucune raison d etre ouverte en ligne.
//
// Elle existe parce que la chaine a SIX maillons — provider declare, URL de
// retour, liste blanche, jeton rendu, jeton verifie, ligne ecrite — et qu un
// seul qui casse donne le meme symptome a l ecran : « ca marche pas ». Celle-ci
// dit LEQUEL.
app.post('/api/auth-essai', async (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.json({ ok: false, ou: 'le jeton n est pas valide pour Supabase' });
    const r = await comptes.identifier(req.body.jeton, {
        pseudo: req.body.pseudo, avatar: req.body.avatar,
        // ⚠️ Le pseudo venu de Discord passe par le MEME tamis que les autres :
        // il s affichera sur l ecran d un streamer devant son audience.
        nettoyer: pseudoPropre,
    });
    res.json({
        ok: true,
        fournisseur: u.fournisseur,
        // ⚠️ On ne renvoie que le DEBUT de l identifiant : il sert de playerId,
        // et le journal d un direct n a pas a le porter en entier.
        playerId: String(r.playerId).slice(0, 8) + '…',
        aUnEmail: !!u.email,
        profil: r.profil ? 'ligne ecrite dans « comptes »' : 'pas de ligne (table absente ?)',
        xp: r.profil ? r.profil.xp : null,
        parties: r.profil ? r.profil.parties : null,
    });
});

app.get('/api/avatars', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.json({
        defaut: AVATAR_DEFAUT,
        avatars: [...AVATARS_AUTORISES].map(f => ({ f, v: AVATARS_VERSIONS.get(f) })),
        // ⚠️ Les portraits du bot voyagent a part : le tiroir ne doit pas les
        // proposer, mais le client a besoin de leur jeton de version, sans quoi
        // un fichier remplace resterait en cache un an — ce dossier est servi
        // en « immutable ».
        bots: AVATARS_BOT.map(f => ({ f, v: AVATARS_VERSIONS.get(f) })),
    });
});

// Rend un nom d'avatar sûr, ou le défaut. Jamais null : le gabarit s'attend
// à une chaîne et retomberait sur son propre défaut, en désordre.
function avatarPropre(brut) {
    return AVATARS_AUTORISES.has(brut) ? brut : AVATAR_DEFAUT;
}

// ⚠️ UN MODE ABSENT D'ICI S'AFFICHE EN MINUSCULES dans l'historique et le
// panneau — c'est `MODE_LABELS[mode] || mode` partout. Dive y manquait
// depuis sa sortie ; il est ajouté en même temps que Clash.
const MODE_LABELS = { classic: 'Classique', rivalry: 'Rivalité', bombanime: 'BombAnime', rush: 'Rush', ascension: 'Ascension', collect: 'Collect', choice: 'Choice', codanime: 'Codanime', dive: 'Dive', clash: 'Clash', rumble: 'Rumble' };

// Les réglages d une partie, résumés pour le panneau. On les prend À LA FIN :
// l hôte peut les avoir changés entre l ouverture du salon et le départ.
//
// ⚠️ Rien de sensible ici, mais rien d inutile non plus : seulement ce qui
// change la partie. Le libellé lisible est fabriqué côté panneau, on ne stocke
// que les valeurs brutes — un libellé figé en base vieillirait mal.
// 🎛️ TOUS les réglages d'un salon, pour que le client AFFICHE ce qui est,
// au lieu de garder ce qu'il avait.
//
// ⚠️ Ce n'est pas `reglagesDeLaPartie` (juste en dessous), qui résume une
// partie FINIE pour le panneau, en libellés. Celui-ci rend des valeurs brutes,
// à l'ouverture du salon, et il doit couvrir CHAQUE réglage du tiroir — un
// oublié ici est un réglage qui restera figé sur l'écran de l'hôte.
//
// ⚠️ Et surtout : il n'y a qu'UN endroit où les défauts sont écrits, c'est
// `etatNeuf()`. Les redonner côté client les aurait fait diverger — c'est
// exactement ce qui causait le bug : le client gardait « Bleach » à l'écran
// pendant que le serveur jouait son défaut « Naruto ».
function reglagesDuSalon(gameState) {
    return {
        // Le quiz, et ce que les autres modes partagent
        lobbyMode: gameState.lobbyMode,
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode,
        serieFilter: gameState.serieFilter,
        noSpoil: gameState.noSpoil,
        speedBonus: gameState.speedBonus,
        bonusEnabled: gameState.bonusEnabled,
        teamNames: gameState.teamNames,
        // 🔐 Commun aux sept modes, comme le format : il décide qui peut
        // entrer, pas comment on joue.
        // ⚠️ L'ÉTAT RÉEL DE LA PORTE, pas le drapeau : voir
        // `porteOuverteAuxInvites`. L'interrupteur doit montrer ce que le
        // salon fait, sinon il annonce une restriction qui n'existe pas.
        invitesAutorises: porteOuverteAuxInvites(gameState),
        public: !!gameState.public,
        chatActif: gameState.chatActif !== false,   // 💬 le réglage « Chat »

        bombanime: {
            serie: gameState.bombanime.serie,
            timer: gameState.bombanime.timer,
            lives: gameState.bombanime.lives,
            meche: gameState.bombanime.meche,
            mecheVisuelle: gameState.bombanime.mecheVisuelle,
            ordre: gameState.bombanime.ordre,
            correcteur: gameState.bombanime.correcteur,
            shiritori: !!gameState.bombanime.shiritori,
        },
        rush: {
            duree: gameState.rush.duree,
            limite: gameState.rush.tempsParPerso,
            filtre: gameState.rush.filtre,
            multiplicateur: gameState.rush.multiplicateur,
            jokers: gameState.rush.jokers,
            sequencePartagee: gameState.rush.sequencePartagee,
            contenu: gameState.rush.contenu,
            rendu: gameState.rush.rendu,
            opType: gameState.rush.opType,
            tempsSon: gameState.rush.tempsSon,
            opComptes: rushOpeningComptes(),
        },
        // 🌊 Les six reglages d hote de Dive, et eux seuls : `brulees`,
        // `reponses` et les profondeurs sont de l etat de manche, ils partent
        // par `dive-etat` pendant la partie et n ont rien a faire ici.
        dive: {
            decor: gameState.dive.decor,
            questions: gameState.dive.questions,
            difficulte: gameState.dive.difficulte,
            souffle: gameState.dive.souffle,
            familles: gameState.dive.familles.slice(),
            tourParTour: gameState.dive.tourParTour !== false,
            sansFond: !!gameState.dive.sansFond,
            finale: gameState.dive.finale !== false,
            redites: gameState.dive.redites !== false,
        },
        // ⚔️ Les deux réglages de Clash. ⚠️ CE CONSTRUCTEUR-CI EST CELUI DE
        // L'OUVERTURE DU SALON, et il n'est pas le même que la section
        // `clash` de `/game/state` : un réglage ajouté là-bas et oublié ici
        // resterait figé sur l'écran de l'hôte, qui ne verrait jamais sa
        // vraie valeur.
        clash: {
            sousMode: gameState.clash.sousMode,
            montee: gameState.clash.montee !== false,
            // 🎯 L'axe comparé, et LA LISTE des axes. Même raison que les
            // filtres juste en dessous.
            theme: clashMoteur.themeDe(gameState.clash),
            themes: clashMoteur.themesDisponibles(),
            // 🔍 Le filtre joué, et LA LISTE de ce qui existe. Le client ne
            // recopie pas les filtres : il les reçoit, avec le nombre de
            // personnages de chacun. Une liste écrite des deux côtés, c'est
            // exactement la maladie des défauts écrits deux fois.
            // ⚠️ ET LA LISTE DÉPEND DU THÈME : « Protagonistes » n'a aucun
            // sens sur des séries. La proposer quand même aurait donné un
            // réglage qui vide le vivier et fait refuser le démarrage.
            filtre: gameState.clash.filtre || 'tout',
            filtres: clashMoteur.filtresDisponibles(clashMoteur.themeDe(gameState.clash)),
            // ⚔️ Marathon et Survie : voir `reglagesModeClash`.
            ...reglagesModeClash(gameState),
        },
        rumble: reglagesRumble(gameState),
        collect: {
            main: gameState.collect.main,
            animes: gameState.collect.nbAnimes,
        },
        ascension: {
            etages: gameState.ascension.floors,
            timer: gameState.ascension.timer,
        },
        // ⚠️ Un réglage ajouté au tiroir DOIT être ajouté ici, sans quoi il
        // reste figé d'un salon à l'autre, en silence. C'est la maladie des
        // défauts écrits deux fois — npm run test:reglages la guette.
        choice: {
            vies: gameState.choice.vies,
            duree: gameState.choice.duree,
            voirLesAutres: gameState.choice.voirLesAutres,
            serieFiltre: gameState.choice.serieFiltre,
        },
        codanime: {
            // ⚠️ `series` AU PLURIEL, comme `codanime-config` : `serie` n'existe
            // plus dans l'état, il partait `undefined` et l'hôte qui rouvrait
            // un salon gardait à l'écran les séries de la session d'avant.
            // `dureeIndice` et `noms` manquaient aussi — même maladie.
            series: Array.isArray(gameState.codanime.series) ? gameState.codanime.series : [],
            chrono: gameState.codanime.chrono,
            dureeTour: gameState.codanime.dureeTour,
            dureeIndice: gameState.codanime.dureeIndice,
            noms: gameState.codanime.noms,
            piege: gameState.codanime.piege,
        },
    };
}

function reglagesDeLaPartie(gameState) {
    if (!gameState) return null;
    const g = gameState;

    // Qui a ouvert le salon. ⚠️ `players` est indexee par SOCKET.ID, pas par
    // playerId : on cherche dans les valeurs. Et on le releve MAINTENANT, a la
    // fin — l hote a pu partir, et son entree ne sera plus la dans une seconde.
    const h = g.hostPlayerId
        ? [...g.players.values()].find(p => p.playerId === g.hostPlayerId)
        : null;
    const hote = h ? h.username : null;

    // ⚠️ `invites` est commun AUX SEPT MODES, donc il vit dans le socle et
    // non dans chaque branche : un reglage ajoute a un mode doit l etre le
    // JOUR MEME, sinon les parties de l intervalle ne l auront jamais. En le
    // posant ici, les sept le recoivent d un coup et aucune branche ne peut
    // l oublier.
    // ⚠️ L etat REEL de la porte, pas le drapeau — `porteOuverteAuxInvites`.
    const avec = x => Object.assign({ hote, invites: porteOuverteAuxInvites(g), chat: g.chatActif !== false }, x);

    switch (g.lobbyMode) {
        case 'bombanime': {
            const b = g.bombanime || {};
            return avec({
                serie: b.serie,
                temps: b.timer,
                vies: b.lives,
                meche: b.meche,
                mecheVisuelle: b.mecheVisuelle !== false,
                ordre: b.ordre,
                // ⚠️ `!== false`, comme `mecheVisuelle` juste au-dessus : `b`
                // vaut `g.bombanime || {}`, donc un champ absent doit se lire
                // comme le DÉFAUT du réglage, et non comme « non ».
                correcteur: b.correcteur !== false,
                shiritori: !!b.shiritori,
                // Le bot ne se lit pas dans un réglage : il EST un joueur.
                bot: [...g.players.values()].some(p => p.estBot),
            });
        }
        case 'rush': {
            const x = g.rush || {};
            return avec({
                filtre: x.filtre,
                duree: x.duree,
                limite: x.tempsParPerso,
                multiplicateur: !!x.multiplicateur,
                sequence: x.sequencePartagee !== false,
                jokers: !!x.jokers,
                // 🎵 ⚠️ Écrit DÈS LE PREMIER JOUR : le palmarès du Rush s'en sert
                // pour écarter les manches d'openings (`CLASSEMENT_RECORDS.rush`).
                contenu: x.contenu || 'portraits',
                // 🟪 ⚠️ Écrit dès le premier jour, comme contenu : le palmarès
                // sépare les manches en pixel (CLASSEMENT_RECORDS.rush.second).
                rendu: x.contenu === 'openings' ? undefined : (x.rendu || 'normal'),
                opType: x.contenu === 'openings' ? x.opType : undefined,
                tempsSon: x.contenu === 'openings' ? x.tempsSon : undefined,
            });
        }
        case 'classic':
        case 'rivalry':
            return avec({
                filtre: g.serieFilter,
                bareme: g.mode,            // 'lives' ou 'points'
                vies: g.lives,
                temps: g.questionTime,
                reponses: g.answersCount,
                questions: g.questionsCount,
                difficulte: g.difficultyMode,
                spoil: !g.noSpoil,         // on enregistre ce qui est MONTRÉ
                rapidite: !!g.speedBonus,
                bonus: !!g.bonusEnabled,
                equipes: g.lobbyMode === 'rivalry',
            });
        case 'collect':
            return avec({ main: g.collect && g.collect.main, animes: g.collect && g.collect.nbAnimes });
        case 'ascension':
            return avec({ etages: g.ascension && g.ascension.floors, temps: g.ascension && g.ascension.timer });
        // ⚠️ Codanime et Choice tombaient dans le `default` et ne gardaient
        // donc que le nom de l hote. C est le seul trou de cette fonction qui
        // ne se rattrape pas : ce qui n est pas ecrit a la fin d une partie
        // est perdu pour toujours, on ne peut pas y revenir apres coup.
        case 'codanime': {
            const c = g.codanime || {};
            return avec({
                serie: c.serie || 'overall',
                chrono: !!c.chrono,
                // ⚠️ Le temps est PAR CARTE, pas par tour, et le nom du champ
                // le dit mal. On l enregistre tel quel — le libelle se
                // fabrique dans la page, les valeurs brutes restent justes.
                dureeTour: c.dureeTour,
                piege: !!c.piege,
                // Combien de manches ont ete jouees : une partie de Codanime
                // en enchaine plusieurs, et c est ce qui dit si le salon est
                // alle au bout ou s est arrete a la premiere.
                manches: c.manche || 0,
            });
        }
        case 'choice':
            return avec({
                vies: g.choice && g.choice.vies,
                duree: g.choice && g.choice.duree,
                voirLesAutres: !!(g.choice && g.choice.voirLesAutres),
                filtre: g.choice && g.choice.serieFiltre,
            });
        case 'dive': {
            const d = g.dive || {};
            return avec({
                decor: d.decor,
                souffle: d.souffle,
                // ⚠️ PAS DE NOMBRE DE QUESTIONS EN SANS-FOND, et ce n'est pas
                // un oubli : on y descend tant qu'on tient. Afficher « 15 »
                // ferait lire une partie bornée là où il n'y en avait pas.
                // (Au demeurant une plongée sans fond ne s'enregistre pas —
                // voir `terminer` — mais le réglage doit rester honnête si
                // ça change un jour.)
                questions: d.sansFond ? undefined : d.questions,
                sansFond: !!d.sansFond,
                // ⚠️ `!== false` : la mêlée est le défaut depuis le
                // 3 décembre 2026, donc un champ absent se lit « mêlée ».
                tourParTour: d.tourParTour === true,
                // Le compte à rebours final ne joue qu'en mêlée bornée.
                finale: d.finale !== false,
                // 🔁 Les réponses déjà dites, acceptées ou non (7 déc. 2026).
                redites: d.redites !== false,
                difficulte: d.difficulte,
            });
        }
        // ⚔️ ⚠️ CES DEUX CHAMPS SONT CE QUI FAIT LE PALMARES DE CLASH. La page
        // classement ne retient que les parties aux regles par defaut, et elle
        // le decide en lisant `reglages->>sousMode` et `reglages->>montee`
        // (`CLASSEMENT_RECORDS.clash.filtres`). Sans ce bloc, `reglagesDeLaPartie`
        // serait tombe sur le `default` ci-dessous, les deux champs n auraient
        // jamais ete ecrits, et le filtre n aurait JAMAIS rien rendu : un
        // palmares vide, sans rien a l ecran pour dire pourquoi.
        case 'clash': {
            const c = g.clash || {};
            return avec({
                sousMode: c.sousMode,
                // ⚠️ `!== false` : la montee est le defaut, un champ absent
                // se lit donc « oui ». Tester la verite de la valeur aurait
                // range les vieilles parties du mauvais cote du filtre.
                montee: c.montee !== false,
                // ⚠️ `|| 'tout'` pour la meme raison : les parties jouees
                // AVANT le reglage n en portaient pas, et elles se sont bien
                // jouees sur le casting entier. Les laisser sans valeur les
                // aurait sorties du palmares retroactivement.
                filtre: c.filtre || 'tout',
                // 🎯 ⚠️ L AXE COMPARE, et il est ECRIT LE JOUR MEME ou il
                // existe : ce qui n entre pas en base a la fin d une partie
                // est perdu pour toujours. Les parties d avant ne le portent
                // pas — elles se sont toutes jouees sur les favoris, d ou le
                // repli `|| 'fans'`, exactement la meme raison que `filtre`.
                theme: c.theme || 'fans',
                // ⚔️ MARATHON ET SURVIE, écrits LE JOUR MÊME (10 déc. 2026).
                // ⚠️ Le palmarès lit `mode` et `nbDuels` en acceptant NULL
                // (voir `CLASSEMENT_RECORDS.clash.ouNul`) : les parties d'avant
                // ne les portent pas, et elles se sont toutes jouées en
                // Marathon à l'infini.
                mode: c.mode === 'survie' ? 'survie' : 'marathon',
                nbDuels: c.mode === 'survie' ? 0 : (c.nbDuels || 0),
                communs: clashMoteur.enCommun(c),
                chrono: c.chrono !== false,
                ...(c.mode === 'survie' ? { vies: c.vies || 1, mouvement: c.mouvement !== false } : {}),
            });
        }
        case 'rumble': {
            const r = reglagesRumble(g);
            return avec(r.mode === 'survie' ? { mode: 'survie' }
                : { mode: 'points', nbDefis: r.nbDefis, fin: r.fin, equipes: r.format === 'equipe' });
        }
        default:
            // Meme sans reglage connu, l hote vaut la peine d etre garde.
            return hote ? { hote } : null;
    }
}

// 🧪 LES PARTIES DE MISE AU POINT N ENTRENT PLUS EN BASE.
//
// Le serveur local parle a la base de PRODUCTION — c est la meme
// `SUPABASE_URL` des deux cotes, et il n y en a jamais eu qu une. Chaque
// partie jouee pour eprouver un mode atterrissait donc dans l historique du
// site, melee aux vraies, et il fallait aller les cocher a la main dans
// /admin.
//
// ⚠️ ET LE SENS DE LA GARDE COMPTE. En production on ecrit TOUJOURS, et
// aucune variable ne peut l eteindre : ce qui n est pas ecrit a la fin d une
// partie est perdu pour toujours, alors qu une ligne de test en trop se
// supprime d un clic. On se trompe donc du cote qui se rattrape — c est la
// meme lecon que `MIN_JOUEURS_COMPTEUR`, qui filtrait A L ECRITURE et faisait
// disparaitre les parties a deux joueurs.
//
// ⚠️ Elle ne coupe QUE l insertion. L xp, le podium, le compteur et la liste
// de l accueil continuent de vivre en memoire : sans eux on ne pourrait plus
// eprouver en local ni la montee de niveau, ni l ecran de fin.
//
// `HISTORIQUE_LOCAL=1` remet l ecriture hors production. `test:panneau` en a
// besoin — il verifie justement qu une partie a deux entre en base.
const SANS_HISTORIQUE = process.env.NODE_ENV !== 'production'
    && process.env.HISTORIQUE_LOCAL !== '1';
const HOTES_SANS_HISTORIQUE = new Set(['naahas', 'nahass', 'slayer']);

// ═══ 📣 « UNE PARTIE SE LANCE » — la notif Discord d'Adem (30 déc. 2026) ═════
// Un message dans son salon Discord privé quand quelqu'un d'autre que lui lance
// une partie. L'adresse du webhook vit dans DISCORD_WEBHOOK_PARTIES (Heroku) :
// le dépôt est public, et qui la connaît peut écrire dans le salon.
// · Sans la variable, rien. Hors production, rien non plus, même si elle est posée.
// · Une fois par salon et par demi-heure : dix Rush d'affilée ne sonnent pas dix fois.
// · Adem se reconnaît à son COMPTE (empreinte, `cleDeCompte`) : il change de pseudo.
//   S'il est déjà dans le salon, joueur ou spectateur, on ne lui apprend rien.
// ⚠️ Jamais d'`await` ni d'erreur qui remonte : Discord en panne ne doit rien coûter à la partie.
const COMPTES_ADEM = new Set(['55f1e693762e5963', '38c2143dadcf836b']);
const NOTIF_REPOS_MS = 30 * 60 * 1000;
function estAdem(p) {
    return !!p && (COMPTES_ADEM.has(cleDeCompte(p.playerId))
        || HOTES_SANS_HISTORIQUE.has(String(p.username || '').trim().toLowerCase()));
}
function prevenirAdem(g) {
    try {
        const url = process.env.DISCORD_WEBHOOK_PARTIES;
        if (!url || process.env.NODE_ENV !== 'production') return;
        if (g.notifA && Date.now() - g.notifA < NOTIF_REPOS_MS) return;
        const gens = humainsDuSalon(g);
        if ([...gens, ...g.spectateurs.values(), { playerId: g.hostPlayerId }].some(estAdem)) return;
        g.notifA = Date.now();

        const hote = gens.find(p => p.playerId === g.hostPlayerId) || gens[0];
        // Un pseudo est du texte libre : on neutralise la mise en forme de Discord.
        const nom = String((hote && hote.username) || 'Quelqu’un').replace(/[\\*_~`|>[\]()#]/g, '\\$&');
        const mode = MODE_LABELS[g.lobbyMode === 'rivalry' ? 'classic' : g.lobbyMode] || g.lobbyMode;
        const n = gens.length;
        fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify({
                content: `🎮 **${nom}** lance un **${mode}** · ${[tagsSalon(g)[0], n + (n > 1 ? ' joueurs' : ' joueur')].filter(Boolean).join(' · ')}\n`
                    + `https://shonenmaster.com/${g.roomCode}`,
                allowed_mentions: { parse: [] },   // un pseudo « @everyone » ne sonne personne
                flags: 4,                          // pas d'aperçu du lien
            }),
        }).then(r => { if (!r.ok) console.warn('📣 Notif Discord refusée :', r.status); })
          .catch(e => console.warn('📣 Notif Discord perdue :', e.name));
    } catch (e) { console.warn('📣 Notif Discord :', e.message); }
}

// ═══ 🌍 LA LANGUE DES VISITEURS (20 déc. 2026) ═══════════════════════════
// Une mesure, pas une fonction : savoir quelle part du trafic est anglophone
// AVANT de traduire quoi que ce soit. La langue vient de l'en-tête
// `Accept-Language` de la connexion socket — rien à changer côté client.
// · Un visiteur compte UNE fois par jour (clef : IP + langue, en mémoire,
//   vidée au changement de jour). Les opérateurs mobiles mettent plusieurs
//   abonnés derrière une IP : on sous-compte un peu, on ne gonfle jamais.
// · Les comptes partent en base toutes les 5 min dans `langues_visiteurs`
//   (docs/langues-visiteurs.sql), en INCRÉMENTS : le dyno est recyclé chaque
//   jour, un total écrasé repartirait de zéro.
// · ⚠️ Table absente (SQL pas encore joué) : on le retient au premier refus et
//   l'on garde les comptes en mémoire — la mesure vit alors jusqu'au prochain
//   redémarrage, et le panneau le dit.
// · Hors production rien n'est écrit, comme l'historique (SANS_HISTORIQUE).
const LANGUES = { vus: new Set(), jourVus: '', jours: new Map(), enAttente: new Map(), tableOk: true };
function jourUTC() { return new Date().toISOString().slice(0, 10); }
function langueDeLEntete(h) {
    const t = String(h || '').split(',')[0].trim().split(/[-_;]/)[0].toLowerCase();
    return /^[a-z]{2,3}$/.test(t) ? t : 'inconnu';
}
function noterLangue(ip, entete) {
    const jour = jourUTC();
    if (LANGUES.jourVus !== jour) { LANGUES.vus.clear(); LANGUES.jourVus = jour; }
    const langue = langueDeLEntete(entete);
    const clef = ip + '|' + langue;
    if (LANGUES.vus.has(clef)) return;
    LANGUES.vus.add(clef);
    for (const table of [LANGUES.jours, LANGUES.enAttente]) {
        if (!table.has(jour)) table.set(jour, new Map());
        const m = table.get(jour);
        m.set(langue, (m.get(langue) || 0) + 1);
    }
    // La mémoire ne garde que quinze jours.
    if (LANGUES.jours.size > 15) LANGUES.jours.delete([...LANGUES.jours.keys()].sort()[0]);
}
async function viderLangues() {
    if (!LANGUES.enAttente.size || !LANGUES.tableOk || SANS_HISTORIQUE) return;
    const lot = LANGUES.enAttente;
    LANGUES.enAttente = new Map();
    for (const [jour, m] of lot) for (const [langue, delta] of m) {
        try {
            const { data, error } = await supabase.from('langues_visiteurs').select('n').eq('jour', jour).eq('langue', langue).maybeSingle();
            if (error) throw error;
            const { error: e2 } = await supabase.from('langues_visiteurs').upsert({ jour, langue, n: ((data && data.n) || 0) + delta });
            if (e2) throw e2;
        } catch (e) {
            if (e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|Could not find the table/i.test(e.message || ''))) {
                LANGUES.tableOk = false;
                console.log('🌍 Table langues_visiteurs absente — langues gardées en mémoire (jouer docs/langues-visiteurs.sql)');
                return;
            }
            // Échec passager : on remet le delta, il repartira au prochain tour.
            if (!LANGUES.enAttente.has(jour)) LANGUES.enAttente.set(jour, new Map());
            const r = LANGUES.enAttente.get(jour); r.set(langue, (r.get(langue) || 0) + delta);
        }
    }
}
setInterval(() => { viderLangues().catch(() => {}); }, 5 * 60 * 1000).unref();

// ⚠️ `gagnants` est une liste de **playerId**, jamais de pseudos. Deux
// joueurs peuvent porter le meme pseudo dans un salon — rien ne l interdit —
// et resoudre le vainqueur par son nom aurait donc credite les deux. C est
// aussi le seul trou qu un joueur aurait eu interet a creuser : deux comptes,
// le meme pseudo, et le bonus de victoire tombe deux fois.
//
// `ordre` : les playerId du premier au dernier, tels que le podium les montre. Il donne le
// rang de chacun parmi les HUMAINS, invités compris (`details.rang`) — la colonne `place`, elle,
// ne classe que les comptes et sur le score du palmarès. Absent en camps : seul le camp gagnant est premier.
async function recordFinishedGame({ mode, playersCount, winnerName, duration, gagnants, gameState, ordre }) {
    // 🎖️ L XP des inscrits. Lancee AVANT l ecriture de l historique et SANS
    // `await` : les deux sont independantes, et une table `game_history`
    // absente ne doit pas empecher un joueur de monter de niveau.
    crediterXpDeLaPartie(gameState, mode, gagnants, duration, ordre).catch(() => {});
    // ⏳ Le podium commence ici : voir `INACTIF_PODIUM_MS`.
    if (gameState) gameState.podiumDepuis = Date.now();

    const entry = {
        mode,
        modeLabel: MODE_LABELS[mode] || mode,
        playersCount: playersCount || 0,
        winnerName: winnerName || null,
        duration: duration || 0,
        endedAt: new Date().toISOString(),
        reglages: reglagesDeLaPartie(gameState),
    };
    // 🏅 Le score de CHAQUE joueur, invités compris, pour le panneau (13 déc.
    // 2026). ⚠️ Relevé ICI, avant le moindre `await` : la remise à zéro du
    // mode passe pendant le crédit d'XP (voir la récolte plus bas). Rangé dans
    // `reglages`, colonne jsonb déjà là : pas de migration, et le panneau
    // n'affiche des réglages que les clefs qu'il nomme.
    try {
        const sc = scoresDeLaPartie(gameState, mode, winnerName);
        if (sc && entry.reglages) entry.reglages.scores = sc;
    } catch (e) { /* un score manquant n'arrête pas l'historique */ }

    // ⚠️ On n écarte plus rien À L ÉCRITURE. Une partie à deux joueurs n est
    // pas comptée dans le chiffre public, mais elle ENTRE en base : sinon elle
    // serait perdue pour toujours, et le panneau ne pourrait pas la montrer.
    // Le tri se fait à la lecture, où les requêtes publiques filtrent déjà sur
    // players_count.
    const compteAuPublic = entry.playersCount >= MIN_JOUEURS_COMPTEUR;
    if (compteAuPublic) gamesPlayedTotal++;

    // La liste de l accueil, elle, ne montre qu au-dessus de cinq.
    //
    // ⚠️ On pousse une COPIE SANS les réglages. `recentGames` part tel quel sur
    // /api/home-stats, qui est public : y laisser l entrée complète ferait
    // sortir la série, le barème et les vies de chaque partie sur l accueil.
    // Le trou ne se serait vu qu après la première partie terminée — au
    // démarrage, loadRecentGamesFromDb() refabrique des entrées propres.
    if (compteAuPublic && entry.playersCount >= MIN_JOUEURS_LISTE) {
        const { reglages, ...publique } = entry;
        recentGames.unshift(publique);
        if (recentGames.length > RECENT_GAMES_MAX) recentGames.length = RECENT_GAMES_MAX;
    }

    // 🧪 Hors production, la partie s arrete ici : voir `SANS_HISTORIQUE`.
    // ⚠️ Et ca se DIT a chaque fois. Un interrupteur muet, c est une soiree a
    // chercher pourquoi le panneau ne montre pas la partie qu on vient de
    // jouer — la meme lecon que `XP_SANS_LIMITES`, dont les deux etats
    // s annoncent depuis qu il est ouvert par defaut.
    if (SANS_HISTORIQUE) {
        console.log(`🧪 ${entry.modeLabel} a ${entry.playersCount} joueur(s) — PAS enregistree `
            + '(mise au point). `HISTORIQUE_LOCAL=1` pour l ecrire en base.');
        return;
    }

    // 🙈 Les parties dont l HOTE est Adem n entrent pas dans le panneau
    // (demande du 11 dec. 2026) : ce sont ses essais et ses streams, elles
    // noyaient les vraies. Reconnu au PSEUDO de l hote, sans casse — un
    // inconnu qui prendrait l un de ces pseudos sortirait donc aussi de
    // l historique, ce qui est sans gravite. ⚠️ Seul `game_history` est
    // coupe : l XP et le classement (`parties_jouees`) suivent leur cours.
    const hote = entry.reglages && entry.reglages.hote;
    if (hote && HOTES_SANS_HISTORIQUE.has(String(hote).trim().toLowerCase())) {
        console.log(`🙈 ${entry.modeLabel} hebergee par ${hote} — pas dans l historique.`);
        return;
    }

    if (gameHistoryTableOk === false) return;

    const ligne = {
        mode: entry.mode,
        players_count: entry.playersCount,
        winner_name: entry.winnerName,
        duration: entry.duration,
    };

    try {
        // ⚠️ La colonne « reglages » est arrivée après la table. Si elle
        // manque — SQL pas encore joué en production —, l insertion ENTIÈRE
        // échouerait et l on perdrait l historique au complet, pas seulement
        // les réglages. On réessaie donc sans, une fois, et l on note que la
        // colonne n est pas là pour ne pas repayer l aller-retour à chaque
        // partie.
        const avec = colonneReglagesOk !== false && entry.reglages
            ? Object.assign({ reglages: entry.reglages }, ligne)
            : ligne;
        let { error } = await supabase.from('game_history').insert(avec);
        if (error && avec !== ligne) {
            console.log('ℹ️ Colonne game_history.reglages absente — voir docs/game-history.sql');
            colonneReglagesOk = false;
            ({ error } = await supabase.from('game_history').insert(ligne));
        } else if (!error && avec !== ligne) {
            colonneReglagesOk = true;
        }
        if (error) throw error;
        gameHistoryTableOk = true;
    } catch (e) {
        if (gameHistoryTableOk === null) {
            console.log('ℹ️ Table game_history absente — historique gardé en mémoire uniquement');
        }
        gameHistoryTableOk = false;
    }
}

// ════════════════════════════════════════════════════════════════
// 🎖️ L XP DE FIN DE PARTIE
// ════════════════════════════════════════════════════════════════
// Le bareme vit dans server-comptes.js. Ici on ne fait que repondre a deux
// questions : QUI a joue, et QUI a gagne.
//
// ⚠️ ELLE S ECRIT A LA FIN DE LA MANCHE, jamais au fil de l eau. Les salons
// vivent dans la memoire du dyno, qui est recycle tous les jours : une partie
// coupee en plein milieu n ecrit rien, et c est architectural. Crediter au fil
// de l eau n y changerait rien de bon — ca multiplierait seulement les ecritures
// pour un resultat aussi perdu.
// ════════════════════════════════════════════════════════════════
// 🏆 LE RECORD DE LA MANCHE, MODE PAR MODE (docs/classement.md)
// ════════════════════════════════════════════════════════════════
// 🏅 Les scores de la partie, pour le panneau : `{ u: unité, l: [{ n, s, g?, b? }] }`
// triés du meilleur au moins bon (g = gagnant, b = bot). Le chiffre est celui
// qui dit le mieux la partie, pas forcément celui du palmarès : en Classique
// Points ce sont les POINTS, en Vies les bonnes réponses. Rien pour Codanime
// (jeu d'équipe) ni pour les modes sans chiffre.
function scoresDeLaPartie(gameState, mode, winnerName) {
    if (!gameState || !gameState.players) return null;
    let u = '', val = null, sens = 'max';
    if (mode === 'classic' || mode === 'rivalry') {
        const pts = gameState.mode === 'points';
        u = pts ? 'pts' : 'bonnes';
        const par = new Map();
        for (const p of gameState.players.values()) if (p.playerId) par.set(p.playerId, p);
        val = (id) => { const p = par.get(id); return p ? (pts ? (p.points || 0) : (p.correctAnswers || 0)) : null; };
    } else {
        const UNITES = { rush: 'série', bombanime: 'persos', dive: 'm', clash: 'série', ascension: 's', rumble: (gameState.rumble || {}).mode === 'survie' ? 'défis' : 'pts' };
        if (!UNITES[mode]) return null;
        u = UNITES[mode];
        if (mode === 'ascension') sens = 'min';
        const r = recoltePourLeClassement(gameState, mode);
        if (!r.score) return null;
        val = r.score;
    }
    const vus = new Set(), l = [];
    for (const p of gameState.players.values()) {
        if (!p.playerId || vus.has(p.playerId)) continue;
        vus.add(p.playerId);
        const v = val(p.playerId);
        if (v === null || v === undefined) continue;
        const e = { n: String(p.username || '?').slice(0, 24), s: v };
        if (p.estBot) e.b = 1;
        if (winnerName && p.username === winnerName) e.g = 1;
        l.push(e);
    }
    if (!l.length) return null;
    l.sort((a, b) => (b.g || 0) - (a.g || 0) || (sens === 'min' ? a.s - b.s : b.s - a.s));
    return { u, l: l.slice(0, 20) };
}

// Rend deux fonctions, `score(playerId)` et `details(playerId)`, ou rien
// quand le mode n a pas de record defendable.
//
// ⚠️ LE SENS N EST PAS LE MEME PARTOUT : on cherche le PLUS GRAND en
// BombAnime, en Rush et en Classique, le PLUS PETIT en Ascension et en
// Collect, ou le record est un temps. La colonne `score` ne le dit pas —
// c est la page qui trie, et elle doit le savoir. Ecrit ici une fois pour
// qu on ne le redevine pas a chaque requete.
//
// ⚠️ ET LE RECORD NE VAUT QU A REGLAGES EGAUX. L hote regle la partie : il
// peut mettre Ascension a trois etages et signer le meilleur temps de
// l histoire. C est `reglages`, ecrit sur la meme ligne, qui fait le seau —
// sans lui, cette colonne serait un piege.
function recoltePourLeClassement(gameState, mode) {
    if (!gameState) return {};

    switch (mode) {
        // 💣 Les personnages que CE joueur a trouves. ⚠️ Pas
        // `persosTrouves`, qui est le compteur du salon : a huit joueurs,
        // les huit auraient le meme record.
        case 'bombanime': {
            const parJoueur = (gameState.bombanime || {}).persosParJoueur;
            if (!parJoueur) return {};
            return {
                score: (id) => parJoueur.get(id) || 0,
                details: (id) => ({ persos: parJoueur.get(id) || 0 }),
            };
        }

        // ⚡ La plus longue enfilade, pas le score : le score depend du
        // multiplicateur, donc de la duree reglee. La serie, non.
        case 'rush': {
            const joueurs = (gameState.rush || {}).joueurs;
            if (!joueurs || typeof joueurs.get !== 'function') return {};
            return {
                score: (id) => (joueurs.get(id) || {}).serieMax || 0,
                details: (id) => {
                    const e = joueurs.get(id) || {};
                    return { serie: e.serieMax || 0, points: e.record || 0,
                             trouves: e.trouves || 0, rates: e.rates || 0 };
                },
            };
        }

        // 🏔️ Le temps pour atteindre le SOMMET, en secondes. ⚠️ `null` pour
        // qui n y est pas arrive : un temps de celui qui s est arrete au
        // quatrieme etage serait le meilleur de tous, et le palmares
        // recompenserait l abandon le plus rapide.
        case 'ascension': {
            const a = gameState.ascension || {};
            if (!a.startedAt || !Array.isArray(a.finishedPlayers)) return {};
            const temps = (id) => {
                const f = a.finishedPlayers.find((x) => x.playerId === id);
                if (!f || !f.reachedSummit || !f.finishedAt) return null;
                return Math.round((f.finishedAt - a.startedAt) / 1000);
            };
            return {
                score: temps,
                details: (id) => {
                    const f = a.finishedPlayers.find((x) => x.playerId === id) || {};
                    return { secondes: temps(id), sommet: !!f.reachedSummit, rang: f.rank || null };
                },
            };
        }

        // 🧪 Le temps du VAINQUEUR seul : les autres n ont pas fini, et la
        // duree de la manche est la meme pour tout le monde — elle ne dirait
        // rien d eux.
        case 'collect': {
            const c = gameState.collect || {};
            if (!c.debut) return {};
            const secondes = Math.round((Date.now() - c.debut) / 1000);
            return {
                score: (id) => (c.vainqueur && c.vainqueur === id ? secondes : null),
                details: (id) => (c.vainqueur === id ? { secondes } : {}),
            };
        }

        // 🎯 La plus longue suite de bonnes reponses. ⚠️ Le SEUL chiffre du
        // Classique qui se compare sans seau : il ne depend ni du nombre de
        // questions, ni du bonus de vitesse, ni du nombre de joueurs. Le
        // score, lui, depend des trois.
        case 'classic':
        case 'rivalry': {
            const par = new Map();
            for (const p of gameState.players.values()) {
                if (p.playerId) par.set(p.playerId, p);
            }
            return {
                score: (id) => (par.get(id) || {}).serieMax || 0,
                details: (id) => {
                    const p = par.get(id) || {};
                    return { serie: p.serieMax || 0, bonnes: p.correctAnswers || 0 };
                },
            };
        }

        // 🌊 Les metres atteints a la fin de SA plongee. ⚠️ `profondeur`, pas
        // `record` : avec fond on ne coule pas, les deux se confondent — et
        // c est la profondeur de fin qui fait le classement de la partie, donc
        // la place. La sans-fond n arrive jamais ici : `terminer` sort avant
        // `recordFinishedGame` (decide avec Adem, et redit le 5 dec. 2026 :
        // pas de record sans fond).
        case 'dive': {
            const joueurs = (gameState.dive || {}).joueurs;
            if (!joueurs || typeof joueurs.get !== 'function') return {};
            return {
                score: (id) => {
                    const e = joueurs.get(id);
                    return e && !e.master ? Math.round(e.profondeur || 0) : null;
                },
                details: (id) => {
                    const e = joueurs.get(id) || {};
                    return { metres: Math.round(e.profondeur || 0),
                             questions: (e.resultats || []).length,
                             sorti: e.raisonFin === 'absent' };
                },
            };
        }

        // ⚔️ La plus longue serie de duels gagnes, et PAS le nombre de duels
        // joues : celui-ci monte tout seul en se trompant une fois sur deux,
        // il suffirait de rester longtemps. `record` est le meilleur de la
        // partie, pas la serie en cours — elle vaut zero au moment ou l on
        // quitte, c est-a-dire exactement quand on recolte.
        case 'clash': {
            const j = (gameState.clash || {}).joueurs || {};
            return {
                score: (id) => (j[id] ? j[id].record || 0 : null),
                details: (id) => {
                    const e = j[id] || {};
                    return { serie: e.record || 0, duels: e.duels || 0 };
                },
            };
        }

        // 闘 Rumble : les points en Points, les défis finis en Survie.
        // ⚠️ Pas de palmarès : dix défis et vingt ne se comparent pas.
        case 'rumble': {
            const etat = gameState.rumble || {}, j = etat.joueurs || {};
            return {
                score: (id) => (j[id] ? (etat.mode === 'survie' ? j[id].finis : j[id].pts) : null),
                details: (id) => { const e = j[id] || {}; return { points: e.pts || 0, premiers: e.premiers || 0, finis: e.finis || 0, defis: etat.n || 0 }; },
            };
        }

        // 🕵️ Codanime : rien. C est un jeu d equipe ou la performance est
        // collective — un record individuel y mentirait, et un chiffre faux
        // coute plus cher qu un chiffre absent.
        default:
            return {};
    }
}

async function crediterXpDeLaPartie(gameState, mode, gagnants, duree, ordre) {
    if (!comptes.ACTIF || !gameState || !gameState.players) return;
    // ⚔️ UNE PARTIE QUI NE PAIE RIEN : les modes de `SANS_CREDIT`, et le
    // MARATHON A L INFINI de Clash (10 dec. 2026). Marathon a N duels et
    // Survie ont une vraie fin et un vainqueur : ils paient. L infini ne
    // finit que si l on s arrete, et « qui part ne touche rien » partout
    // ailleurs — le payer, ce serait payer l abandon.
    const gratuit = comptes.SANS_CREDIT.has(mode)
        || (mode === 'clash' && clashMoteur.sansFin(gameState.clash));

    // ⏱️ TROP COURTE POUR COMPTER — ni xp, ni victoire, ni « +1 partie ».
    // Le plancher est par mode (`XP_MODES[…].duree`, server-comptes.js) : une
    // manche de Rush dure legitimement 30 s la ou un Classique en prend cinq.
    //
    // ⚠️ La partie reste ENREGISTREE dans l historique, c est le credit seul
    // qui saute. Le panneau doit continuer de montrer ce qui s est joue, y
    // compris les parties ratees — ce qui n entre pas en base est perdu pour
    // toujours, pas l inverse.
    //
    // On le dit dans le journal : refuser en silence rendrait indiscernables
    // « le joueur n est pas inscrit » et « la partie etait trop courte ».
    if (!comptes.partieAssezLongue(mode, duree)) {
        const min = (comptes.XP_MODES[mode] || {}).duree;
        console.log(`⏱️ ${mode} : ${Math.round(Number(duree) || 0)}s — trop court pour l xp${min ? ` (${min}s requis)` : ''}`);
        return;
    }

    // ⚠️ Le plancher de la victoire se compte en HUMAINS. Le bot de BombAnime
    // siege dans `players` comme un joueur : trois amis plus un bot auraient
    // ouvert un bonus qui demande quatre joueurs.
    const humains = humainsDuSalon(gameState);
    if (!humains.length) return;

    // ⚠️ Et en joueurs DISTINCTS. Un joueur peut figurer deux fois dans
    // `players` — une entree laissee par une socket morte, une neuve a cote —
    // et le compter deux fois gonflerait le salon jusqu au seuil.
    const distincts = new Set();
    for (const p of humains) if (p.playerId) distincts.add(p.playerId);
    const nbJoueurs = distincts.size || humains.length;

    const gagne = new Set((gagnants || []).filter(Boolean));
    const vus = new Set();
    const lignes = [];
    // 🚪 CEUX QUI ONT LACHE, et dont on garde quand meme le RECORD.
    // Voir le bloc juste en dessous : ils n ont ni xp, ni rubis, ni partie
    // comptee — seulement leur chiffre, qui est deja gagne.
    const abandons = [];
    // 👤 L INVITE APPREND CE QU IL AURAIT GAGNE (podium de fin, 7 dec. 2026).
    // Sa note « Partie non enregistree » montre l xp et les rubis qu un compte
    // aurait touches : c est ce qui donne une raison de se connecter. Meme
    // bareme que les inscrits (`xpDeLaPartie`), et rien n est credite nulle part.
    // ⚠️ Pas pour qui est parti, ni pour un mode qui ne paie personne.
    const invites = [];
    for (const p of humains) {
        if (!p.playerId || vus.has(p.playerId)) continue;
        vus.add(p.playerId);
        // Un invite ne cumule rien : il n a pas de ligne ou l ecrire. C est la
        // seule difference que le compte fait pendant une partie.
        // ⚠️ `p.compte` ET NON `estUnCompte(p.playerId)`. Le second ne
        // regarde qu un identifiant, que tout le salon a sous les yeux :
        // qui en recopiait un se faisait crediter SUR LE COMPTE DE L AUTRE —
        // xp, rubis, et jusqu au pseudo, que `crediter` reecrit. `p.compte`
        // est pose a l entree a partir de ce que la SOCKET a prouve.
        //
        // ⚠️ CE TEST PASSE EN PREMIER depuis qu il y a des abandons : un
        // invite qui part n a rien a garder non plus, et le ranger dans
        // `abandons` aurait fabrique une ligne sans compte ou l ecrire.
        if (!p.compte) {
            if (!gratuit && !p.parti && !p.disconnectedAt) {
                const g = comptes.xpDeLaPartie(mode, { gagnant: gagne.has(p.playerId), joueurs: nbJoueurs });
                invites.push({ id: p.playerId, xp: g.xp, rubis: g.rubis });
            }
            continue;
        }
        // 🚪 PARTI EN COURS DE ROUTE, OU DECONNECTE A LA FIN : pas d xp, pas
        // de rubis, pas de victoire, pas de partie comptee. Mais SON RECORD
        // EST GARDE, et c est un changement du 21 nov. 2026.
        //
        // ⚠️ Ces deux filtres existent contre le FARM D XP, pas contre les
        // records — et un record ne se farme pas en partant, il se perd. Or
        // dans une partie de BombAnime a quatorze qui dure neuf minutes,
        // celui qui saute a la premiere minute ferme son onglet : il ne va
        // pas regarder les huit autres. Ses personnages trouves disparaissaient
        // avec lui, et le palmares ne montrait plus que les finalistes — ce
        // qui donnait l impression, juste, que « les records ne tiennent pas ».
        //
        // Une coupure breve ne coute toujours rien : `disconnectedAt` est
        // efface des le retour, et la partie dure plus longtemps qu elle.
        // ⏳ LEVE HORS PRODUCTION — voir docs/restrictions-levees.md, qui
        // tient la liste des cinq et dit comment les remettre.
        // ⚔️ LES MODES QUI NE CREDITENT RIEN prennent exactement ce chemin :
        // le record est garde, rien n est paye. Il existait deja pour les
        // abandons, et il fait mot pour mot ce qu on veut — inutile d en
        // ecrire un second qui en aurait diverge.
        //
        // ⚠️ AVANT le filtre des abandons et SANS `SANS_LIMITES` : ce n est
        // pas un plancher anti-farm qu on leve en developpement, c est une
        // decision de bareme. La lever rendrait le mode payant en local et
        // gratuit en ligne, soit la seule difference qu on ne veut jamais.
        if (gratuit) {
            abandons.push({ id: p.playerId, pseudo: p.username });
            continue;
        }
        if ((p.parti || p.disconnectedAt) && !comptes.SANS_LIMITES) {
            abandons.push({ id: p.playerId, pseudo: p.username });
            continue;
        }
        const r = comptes.xpDeLaPartie(mode, {
            gagnant: gagne.has(p.playerId),
            joueurs: nbJoueurs,
        });
        // 🏷️ LA SECONDE COUCHE DE SYNCHRONISATION DU PSEUDO. La premiere est
        // la connexion de socket ; celle-ci rattrape le joueur qui change de
        // pseudo EN COURS DE SESSION, sans recharger — sa socket est deja
        // enregistree, `register-authenticated` ne repassera pas.
        // `crediter` ne l ecrit que s il a change.
        lignes.push({ id: p.playerId, xp: r.xp, rubis: r.rubis, victoire: r.victoire, pseudo: p.username });
    }
    // Par socket, comme `compte-profil` : ce que gagnerait l un ne regarde pas les autres.
    if (invites.length) {
        const parInvite = new Map(invites.map((g) => [g.id, g]));
        for (const [socketId, p] of gameState.players) {
            const g = p.playerId && parInvite.get(p.playerId);
            if (g) io.to(socketId).emit('gain-invite', { xp: g.xp, rubis: g.rubis, mode });
        }
    }
    // ⚠️ `abandons` suffit a continuer : une manche ou tout le monde a ferme
    // son onglet n a personne a crediter, mais elle a des records a garder.
    if (!lignes.length && !abandons.length) return;

    // 🏆 ⚠️ LA RECOLTE SE FAIT ICI, AVANT LE MOINDRE `await`, ET C EST UNE
    // CORRECTION DE BUG, PAS UN RANGEMENT.
    //
    // Elle vivait plus bas, apres `comptes.crediter`. Or la fin d une partie
    // s enchaine ainsi :
    //
    //     emitBombanimeGameEnded()  -> recordFinishedGame()
    //                               -> crediterXpDeLaPartie()   (sans await)
    //                                      await comptes.crediter(...)  ⬅ rend la main
    //     resetBombanimeState()     -> persosParJoueur = new Map()   💥
    //                                      ...reprend, et recolte du vide
    //
    // `crediterXpDeLaPartie` n est pas attendue : pendant son aller-retour
    // Supabase, la remise a zero du mode passe. Au retour, les compteurs
    // etaient effaces et CHAQUE record partait a zero — pour tous les modes,
    // depuis toujours. Mesure du 20 nov. 2026 : les deux seuls records
    // BombAnime en base valaient 0 alors que les manches avaient dure
    // plusieurs tours.
    //
    // ⚠️ ET ON MATERIALISE LES VALEURS, on ne garde pas le recueil. Ses
    // fonctions sont des fermetures sur les Map vivantes du salon : deplacer
    // l appel sans lire les valeurs tout de suite n aurait rien change, elles
    // auraient lu la Map vide au moment de s executer.
    const recueil = recoltePourLeClassement(gameState, mode);
    const scores = new Map();
    const detailsParJoueur = new Map();
    // ⚠️ LES ABANDONS AUSSI, et c est tout l interet : leur chiffre vit dans
    // les memes Map du salon, que la remise a zero videra dans un instant.
    for (const l of [...lignes, ...abandons]) {
        scores.set(l.id, recueil.score ? recueil.score(l.id) : null);
        detailsParJoueur.set(l.id, recueil.details ? recueil.details(l.id) : {});
    }
    // 🥇 Le rang d'arrivée (« finis dans les 3 premiers »), écrit dans `details`.
    const arrivee = (ordre || []).filter((id) => distincts.has(id));
    for (const l of lignes) {
        const rang = gagne.has(l.id) ? 1 : arrivee.indexOf(l.id) + 1;   // un départage laisse deux ex aequo aux points
        if (rang) detailsParJoueur.set(l.id, { ...detailsParJoueur.get(l.id), rang });
    }
    // ⚠️ Meme raison pour ces deux-la : `reglages` survit a la remise a zero
    // (ce sont des reglages de SALON, gardes expres), mais `players` peut
    // avoir ete vide par `resetGameState`. On les fige pendant qu ils existent
    // plutot que de dependre de ce que chaque mode efface ou non.
    const reglagesFiges = reglagesDeLaPartie(gameState) || {};
    const avecBotsFige = [...gameState.players.values()].some((p) => p.estBot);

    // ⚠️ On ne credite QUE s il y a quelqu un a crediter, et un echec du
    // credit n emporte plus l enregistrement : quand la manche n a que des
    // abandons, `lignes` est vide et il reste pourtant des records a ecrire.
    const profils = lignes.length ? await comptes.crediter(lignes) : [];
    if (lignes.length && (!profils || !profils.length)) return;

    // 🏆 UNE LIGNE PAR JOUEUR DANS `parties_jouees` (docs/classement.md).
    //
    // ⚠️ ICI ET NON AILLEURS, et c est le seul endroit qui convienne : on y a
    // deja sous la main la liste des comptes RETENUS — ceux qui n ont ni
    // abandonne ni ete coupes, dedoublonnes, bots ecartes —, le nombre de
    // joueurs distincts, la duree, le mode et les reglages. Ecrire ces
    // lignes ailleurs demanderait de refaire ce tri, et deux tris qui se
    // ressemblent finissent toujours par diverger.
    //
    // ⚠️ PAS D `await`, et l echec ne remonte pas : un classement est un
    // agrement, le credit d xp est le jeu. Une table absente le dit une fois
    // dans le journal et n arrete rien.
    //
    // ⚠️ `partie_id` EST TIRE UNE FOIS POUR TOUT LE MONDE : c est lui qui dit
    // que cette victoire et cette defaite sont la MEME manche. Un identifiant
    // par ligne aurait rendu la table illisible pour tout ce qui compare des
    // joueurs entre eux.
    const partieId = randomUUID();
    // ℹ️ Figes AVANT l `await`, plus haut : a cet endroit le salon a pu etre
    // remis a zero. Voir le commentaire de la recolte.
    const reglages = reglagesFiges;
    // 🤖 La regle retenue est « pas de record dans une partie avec bot ».
    //
    // ⚠️ ON L ECRIT, ON NE L APPLIQUE PAS ICI. Mettre `score` a null quand un
    // bot est present rendrait la decision irreversible : le jour ou l on
    // voudrait un palmares « avec partenaire », ou seulement savoir combien
    // de parties en comptaient un, il n y aurait plus rien a lire. C est une
    // regle de CLASSEMENT, donc de lecture — la ligne dit ce qui s est passe,
    // la requete dit ce qui compte.
    const avecBots = avecBotsFige;

    // 🥇 LA PLACE DE CHACUN DANS CETTE PARTIE.
    //
    // ⚠️ `gagnant` NE SUFFISAIT PAS, et c est tout l interet de cette colonne :
    // un booleen dit « premier ou pas premier ». Il ne distingue pas celui qui
    // a fini deuxieme de celui qui a fini dernier, alors que c est exactement
    // ce qu on veut lire au survol d un pseudo en salon — la forme du jour,
    // pas le palmares.
    //
    // ⚠️ ELLE SE DEDUIT DU SCORE DEJA RECOLTE pour le classement, mode par
    // mode. Aucun mode n a eu a changer : `recoltePourLeClassement` sait deja
    // ordonner ses joueurs, c est sa raison d etre.
    //
    // ⚠️ LES EX AEQUO PARTAGENT LEUR PLACE — 1, 2, 2, 4 et non 1, 2, 3, 4. Deux
    // joueurs au meme score ont fait la meme partie ; les departager par leur
    // ordre dans un tableau aurait invente une difference que le jeu n a pas
    // tranchee.
    //
    // ⚠️ ET ELLE VAUT `null` QUAND LE MODE N A PAS DE SCORE. Mieux vaut une
    // case vide qu un classement fabrique : un mode sans ordre de fin n en a
    // pas, et lui en inventer un se lirait comme une donnee sure.
    const placeDe = (() => {
        // ⚠️ Les scores FIGES, pas `recueil.score` : relire le recueil ici,
        // c est relire une Map que la remise a zero du mode a peut-etre deja
        // videe. Toutes les places auraient valu 1, a egalite sur zero.
        if (!recueil || typeof recueil.score !== 'function') return () => null;
        const classes = lignes
            .map((l) => ({ id: l.id, s: Number(scores.get(l.id)) || 0 }))
            .sort((a, b) => b.s - a.s);
        const rangs = new Map();
        let dernierScore = null;
        let rang = 0;
        classes.forEach((c, i) => {
            if (c.s !== dernierScore) { rang = i + 1; dernierScore = c.s; }
            rangs.set(c.id, rang);
        });
        return (id) => rangs.get(id) || null;
    })();

    // 🧪 ⚠️ LE MEME GARDE-FOU QUE L HISTORIQUE, ET IL EST PLUS IMPORTANT ICI.
    //
    // `SANS_HISTORIQUE` ne couvrait d abord que `game_history`, c est-a-dire
    // le panneau. Or `parties_jouees` alimente la PAGE CLASSEMENT, qui est
    // publique : une manche d essai jouee en local depuis un compte serait
    // entree dans le palmares du site, sous le pseudo de quelqu un. Le trou
    // etait plus grave que celui qu on venait de fermer.
    //
    // ℹ️ Ce qui N EST PAS couvert, et volontairement : le credit d xp sur
    // `comptes`. Ce n est pas une PARTIE enregistree mais un total de profil,
    // il se corrige depuis /admin, et `XP_SANS_LIMITES` existe justement pour
    // eprouver le bareme en local. Couper les trois rendrait l xp
    // inessayable.
    //
    // ⚠️⚠️ PAS DE `return` ICI — il y en avait un jusqu au 7 dec. 2026, et il
    // sautait AUSSI l envoi de `compte-profil` plus bas. En local l xp etait
    // donc bien ecrite sur le compte, mais l ecran ne recevait jamais le gain :
    // podium sans « +XP », jauge figee, et l impression que rien n etait
    // credite. Seule l ecriture des lignes de classement est coupee.
    const aEcrire = lignes.map((l) => ({
        compte_id: l.id,
        partie_id: partieId,
        mode,
        // 🏆 A-T-IL GAGNE LA PARTIE — pas « sa victoire a-t-elle rapporte ».
        //
        // ⚠️ `gagne` ET NON `l.victoire`, et la nuance est tout sauf un
        // detail. `l.victoire` vaut faux des que le salon n atteint pas le
        // seuil du bonus : une vraie victoire a deux en Rush, qui en demande
        // quatre, s y serait ecrite `gagnant: false`. Le classement aurait
        // alors compte zero victoire a quelqu un qui en a gagne vingt, et
        // l erreur aurait ete INVISIBLE — le profil, lui, affiche bien zero,
        // puisque son compteur suit volontairement le bonus.
        //
        // La ligne dit ce qui s est passe ; `joueurs` est sur la meme ligne,
        // donc une requete qui ne veut que les parties « serieuses » les
        // filtre d elle-meme. Ecrire la regle dans la donnee l aurait rendue
        // irreversible — meme raison que pour `avec_bots`.
        gagnant: gagne.has(l.id),
        // 🥇 Voir `placeDe` ci-dessus. ⚠️ Si la colonne n existe pas encore en
        // base, `enregistrerParties` la retire et reessaie : la ligne passe
        // sans elle plutot que de ne pas passer du tout.
        place: placeDe(l.id),
        joueurs: nbJoueurs,
        duree: Math.round(Number(duree) || 0),
        xp_gagne: l.xp || 0,
        rubis_gagnes: l.rubis || 0,
        hote: l.id === gameState.hostPlayerId,
        avec_bots: avecBots,
        reglages,
        // `null` quand le mode n a pas de record : la colonne est indexee en
        // `nulls last`, ces lignes ne remonteront jamais dans un palmares.
        // Figes avant l `await`, voir plus haut.
        score: scores.has(l.id) ? scores.get(l.id) : null,
        details: detailsParJoueur.get(l.id) || {},
        // Une partie normale n est pas un abandon. ⚠️ Le champ est pose
        // explicitement plutot que laisse au defaut de la colonne : s il
        // manque encore en base, `sansColonnesAbsentes` le retire ici sans
        // consequence, la ou une ligne d abandon, elle, est ecartee entiere.
        abandon: false,
    })).concat(abandons.map((a) => ({
        compte_id: a.id,
        partie_id: partieId,
        mode,
        // ⚠️ TOUT CE QUI SE COMPTE EST A ZERO OU A FAUX : cette ligne n existe
        // que pour son `score`. Les vues du classement l ecartent sur
        // `abandon`, donc elle ne grossit ni « parties », ni le taux de
        // victoire, et elle ne coupe aucune serie de victoires.
        gagnant: false,
        // ⚠️ `place: null`, ET IL N ENTRE PAS DANS LE CLASSEMENT DE LA MANCHE
        // — `placeDe` ne lit que `lignes`. Lui donner une place aurait decale
        // celle des autres : un joueur parti serait passe « deuxieme » devant
        // ceux qui sont restes jusqu au bout.
        place: null,
        joueurs: nbJoueurs,
        duree: Math.round(Number(duree) || 0),
        xp_gagne: 0,
        rubis_gagnes: 0,
        hote: a.id === gameState.hostPlayerId,
        avec_bots: avecBots,
        reglages,
        score: scores.has(a.id) ? scores.get(a.id) : null,
        details: detailsParJoueur.get(a.id) || {},
        abandon: true,
    })));
    // 任 Les quêtes se lisent dans ces lignes : on prévient chacun une fois qu elles sont écrites.
    const quetesOnt = new Set(aEcrire.map((l) => l.compte_id));
    const prevenirQuetes = () => { for (const [socketId, p] of gameState.players) if (quetesOnt.has(p.playerId)) io.to(socketId).emit('quetes-maj'); };
    // 友 Le parrainage : la première partie finie à trois humains ou plus. Le filleul reçoit son
    // cadeau au courrier, le parrain voit son palier avancer (server-amis.js).
    amis.valider(lignes.map((l) => l.id), nbJoueurs).then((faits) => {
        if (!faits.length) return;
        for (const x of faits) versCompte(x.filleul, 'courrier-neuf');
        for (const x of faits) versCompte(x.parrain, 'amis-maj');
    }).catch((e) => console.error('Parrainage :', e.message));
    if (SANS_HISTORIQUE) {
        console.log(`🧪 ${mode} — ${aEcrire.length} ligne(s) de classement `
            + 'NON ecrites (mise au point).');
        quetes.noterEssai(aEcrire);
        prevenirQuetes();
    } else comptes.enregistrerParties(aEcrire).then(prevenirQuetes).catch(() => { /* le jeu n en depend pas */ });

    // Renvoyer a chacun SON total : c est ce qui fait monter la barre sans
    // rechargement.
    //
    // ⚠️ Un envoi par SOCKET, jamais un `diffuser` au salon : l xp d un joueur
    // ne regarde pas les quatorze autres, et l evenement porte son profil.
    const parId = new Map(profils.map((r) => [r.id, r]));
    // 🎁 CE QUE LA PARTIE A RAPPORTE, a cote du total. C est `lignes` qui le
    // porte deja — le meme objet qui vient d etre credite —, donc le chiffre
    // montre a l ecran est EXACTEMENT celui qui est entre en base.
    //
    // ⚠️ Il voyage a part, et le client ne le deduit PAS par difference. Le
    // meme evenement part aussi a la connexion et depuis le panneau : une
    // difference y vaudrait le total entier la premiere fois, et l ecran
    // annoncerait « +22 800 XP » a qui vient d ouvrir la page. Un champ
    // present veut dire « ceci est la recompense d une partie », et rien
    // d autre ne le dit.
    const gains = new Map(lignes.map((l) => [l.id, l]));
    for (const [socketId, p] of gameState.players) {
        const r = p.playerId && parId.get(p.playerId);
        if (!r) continue;
        const g = gains.get(p.playerId);
        io.to(socketId).emit('compte-profil', {
            parties: r.parties || 0,
            victoires: r.victoires || 0,
            xp: r.xp || 0,
            rubis: r.rubis || 0,
            titre: r.titre || null,
            titrePrefixe: r.titre_prefixe || titres.TITRE_DEPART.prefixe,
            titreSuffixe: r.titre_suffixe || titres.TITRE_DEPART.suffixe,
            gain: g ? { xp: g.xp, rubis: g.rubis, victoire: !!g.victoire, mode } : null,
        });
    }
}

// 🏆 Qui a gagne le quiz ? La seule fin de partie dont le vainqueur ait
// plusieurs formes : un joueur, plusieurs ex aequo, un camp, ou personne.
function gagnantsDuQuiz(gameState, payload) {
    const w = payload && payload.winner;
    if (!w || w.isDraw) return [];

    // 🤝 EN CAMPS, TOUT LE CAMP GAGNANT — et pas son meilleur score. Un camp
    // gagne ensemble ; ne payer que le premier ferait jouer chacun pour soi
    // dans le seul format qui demande le contraire.
    if (w.team) {
        return [...gameState.players.values()]
            .filter((p) => p.team === w.team && !p.estBot)
            .map((p) => p.playerId)
            .filter(Boolean);
    }

    // Egalite en solo : les ex aequo gagnent tous. `revealTiebreakerAnswers`
    // relance tant que les deux savent, donc on n arrive ici qu une fois le
    // departage epuise — personne n a vole sa place.
    if (Array.isArray(w.winners)) return w.winners.map((x) => x && x.playerId).filter(Boolean);

    return w.playerId ? [w.playerId] : [];
}

async function loadRecentGamesFromDb() {
    try {
        // On ratisse au seuil du compteur — le plus bas de tous — puis on trie
        // ici par mode. Filtrer à quinze faisait disparaître toutes les parties
        // de BombAnime au premier redémarrage, alors qu'elles comptent dès cinq ;
        // filtrer à cinq écarterait de même les petites parties, qui ne comptent
        // que dans le total mais y comptent bel et bien.
        const { data, error } = await supabase
            .from('game_history')
            .select('mode, players_count, winner_name, duration, created_at')
            .gte('players_count', MIN_JOUEURS_COMPTEUR)
            .order('created_at', { ascending: false })
            .limit(RECENT_GAMES_MAX * 8);
        if (error) throw error;

        gameHistoryTableOk = true;
        recentGames.length = 0;
        (data || [])
            .filter(g => (g.players_count || 0) >= MIN_JOUEURS_LISTE)
            .slice(0, RECENT_GAMES_MAX)
            .forEach(g => recentGames.push({
            mode: g.mode,
            modeLabel: MODE_LABELS[g.mode] || g.mode,
            playersCount: g.players_count || 0,
            winnerName: g.winner_name || null,
            duration: g.duration || 0,
            endedAt: g.created_at,
        }));
        // Une seule requête, un seul seuil : le compte dit combien de parties on
        // a jouées, tous modes confondus. Les deux requêtes d avant comptaient
        // Rush et Ascension au seuil du quiz — quinze — alors qu ils comptent
        // des cinq : trois manches de Rush a douze joueurs figuraient dans la
        // liste sans figurer dans le total.
        const { count } = await supabase.from('game_history')
            .select('id', { count: 'exact', head: true })
            .gte('players_count', MIN_JOUEURS_COMPTEUR);
        gamesPlayedTotal = count || recentGames.length;
        console.log(`📊 ${recentGames.length} partie(s) récente(s) chargée(s), ${gamesPlayedTotal} au total`);
    } catch (e) {
        // Silencieux jusqu'ici : on ne voyait pas que la table manquait
        console.log('ℹ️ Historique des parties indisponible (' + e.message + ') — mémoire seule');
        gameHistoryTableOk = false;
    }
}

async function getQuestionsCount() {
    const now = Date.now();
    if (questionsCountCache.value !== null && now - questionsCountCache.at < QUESTIONS_COUNT_TTL) {
        return questionsCountCache.value;
    }
    try {
        const { count, error } = await supabase
            .from('questions')
            .select('id', { count: 'exact', head: true });
        if (error) throw error;
        questionsCountCache = { value: count || 0, at: now };
    } catch (e) {
        console.error('⚠️ Comptage des questions impossible:', e.message);
        questionsCountCache = { value: questionsCountCache.value || 0, at: now };
    }
    return questionsCountCache.value;
}

// 🔑 Code de salon — alphabet sans caractères ambigus (ni 0/O, ni 1/I/L)
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function generateRoomCode(length = 4) {
    let code = '';
    for (let i = 0; i < length; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
    }
    return code;
}

// Émet game-ended et enregistre la partie dans l'historique.
// Toutes les fins de partie passent par ici — ne pas diffuser 'game-ended' directement.
// 📜 L HISTORIQUE DES QUESTIONS, RENDU AU COMPTE DE L HOTE.
//
// ⚠️ ICI, ET PAS DANS `crediterXpDeLaPartie`. Le credit d xp a ses propres
// planchers — une partie trop courte n y entre pas — alors qu une question
// posee est une question VUE, meme si la partie n a dure que vingt
// secondes. Les deux repondent a des questions differentes.
//
// ⚠️ On ecrit la liste ENTIERE du salon, pas les ajouts : `getRandomQuestions`
// la purge en place quand une difficulte est epuisee, et un ajout
// incrementiel aurait remis aussitot ce qu il venait d en retirer.
//
// ⚠️ Et sans `await` : personne n attend cette ecriture pour voir le
// podium. Un echec se dit dans le journal, il n arrete rien.
function rendreLHistoriqueAuCompte(gameState) {
    const id = gameState && gameState._vuesDuCompte;
    if (!id || !Array.isArray(gameState.usedQuestionIds)) return;
    gameState._vuesDuCompte = null;
    comptes.enregistrerQuestionsVues(id, gameState.usedQuestionIds)
        .then((ok) => {
            if (ok) console.log(`📜 ${gameState.usedQuestionIds.length} question(s) retenues pour l hote`);
        })
        .catch(() => { /* le jeu n en depend pas */ });
}

function emitGameEnded(gameState, payload) {
    diffuser(gameState, 'game-ended', payload);
    rendreLHistoriqueAuCompte(gameState);
    recordFinishedGame({
        mode: gameState.lobbyMode,
        playersCount: gameState.initialPlayerCount || (payload.playersData || []).length,
        winnerName: payload.winner?.username || payload.winner?.name || null,
        duration: payload.duration,
        gagnants: gagnantsDuQuiz(gameState, payload),
        // Le même tri que le podium (app.js) ; rien en camps.
        ordre: gameState.lobbyMode === 'rivalry' ? null : [...(payload.playersData || [])].sort((a, b) => (gameState.mode === 'points'
            ? (b.points || 0) - (a.points || 0)
            : (b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0))).map((p) => p.playerId),
        gameState,
    });
}

function emitBombanimeGameEnded(gameState, payload) {
    diffuser(gameState, 'bombanime-game-ended', payload);
    recordFinishedGame({
        mode: 'bombanime',
        playersCount: gameState.initialPlayerCount || (payload.ranking || []).length,
        winnerName: payload.winner?.username || null,
        duration: payload.duration,
        // ⚠️ Le bot peut etre le dernier debout. Il porte un `playerId` comme
        // les autres, mais aucun compte : `estUnCompte` l ecarte de lui-meme,
        // il n y a rien a filtrer ici.
        gagnants: payload.winner?.playerId ? [payload.winner.playerId] : [],
        ordre: (payload.ranking || []).map((r) => r.playerId),
        gameState,
    });
}

// Stats affichées sur la page d'accueil — toutes réelles.
// ============================================
// 🌐 LES PARTIES PUBLIQUES (19 déc. 2026)
// ============================================
// Les salons ouverts, publics ET privés (le code des privés ne part pas),
// tant que la partie n'a pas commencé. ⚠️ ON NE LISTE PAS UN SALON EN PARTIE : on ne peut pas y
// entrer (pas d'arrivée en cours de partie), et le montrer ferait cliquer
// pour rien. ⚠️ Ni un salon plein, ni un salon dont l'hôte n'est plus là :
// personne ne pourrait le lancer.
// Ce qui part : de quoi dessiner la carte et le code pour entrer — jamais
// le jeton, jamais les playerId.
// 🏷️ LES RÉGLAGES MONTRÉS SUR LA CARTE (20 déc. 2026, choisis par Adem,
// dans cet ordre de priorité). Des libellés prêts à afficher, sauf la série
// de BombAnime qui part en identifiant : ses noms vivent côté client
// (`bombanimeSeries`), et les recopier ici les ferait diverger.
// ⚠️ Rien de secret : ce sont les réglages que l'hôte voit dans son tiroir.
function tagsSalon(g) {
    const t = [];
    switch (g.lobbyMode) {
        case 'classic':
        case 'rivalry': {
            if (g.lobbyMode === 'rivalry') t.push('Équipes');
            t.push(g.mode === 'points' ? 'Points' : 'Vies');
            t.push(g.difficultyMode === 'aleatoire' ? 'Difficulté aléatoire' : 'Difficulté croissante');
            const f = SERIES_FILTERS[g.serieFilter];
            t.push(f ? (f.name === 'Overall' ? 'Toutes séries' : f.name) : 'Toutes séries');
            break;
        }
        case 'bombanime': {
            const b = g.bombanime;
            t.push(b.serie || '');
            t.push((b.lives || 2) + (b.lives === 1 ? ' vie' : ' vies'));
            t.push(b.ordre === 'aleatoire' ? 'Ordre aléatoire' : 'Ordre horaire');
            t.push(b.meche === 'continue' ? 'Mèche continue' : 'Mèche par tour');
            if (b.shiritori) t.push('Shiritori');
            break;
        }
        case 'rush': {
            const r = g.rush;
            t.push((r.duree || 60) + ' s');
            const sons = r.contenu === 'openings';
            if (!sons) t.push(r.rendu === 'pixel' ? 'Pixel' : 'Normal');
            t.push(sons ? 'Openings' : 'Portraits');
            if (sons) t.push(r.opType === 'OP' || r.opType === 'ED' ? r.opType : 'OP & ED');
            else { const f = RUSH_FILTRES[r.filtre]; t.push(f ? f.label : 'Tout'); }
            break;
        }
        case 'codanime': {
            const c = g.codanime;
            const ser = Array.isArray(c.series) ? c.series : [];
            t.push(!ser.length ? 'Toutes séries' : ser[0] + (ser.length > 1 ? ' +' + (ser.length - 1) : ''));
            t.push(c.piege === false ? 'Sans assassin' : 'Assassin');
            break;
        }
        case 'dive': {
            const d = g.dive;
            // ⚠️ En sans fond il n'y a pas de nombre de questions : on n'en
            // affiche pas, et le rythme y vaut toujours « Mêlée ».
            t.push(d.sansFond ? 'Sans fond' : (d.questions || 10) + ' questions');
            t.push(d.sansFond || d.tourParTour === false ? 'Mêlée' : 'Tour par tour');
            break;
        }
        case 'clash': {
            const m = reglagesModeClash(g);
            t.push(m.mode === 'survie' ? 'Survie' : 'Marathon' + (m.nbDuels ? ' · ' + m.nbDuels : ' ∞'));
            const th = clashMoteur.themeDe(g.clash);
            const T = clashMoteur.themesDisponibles().find(x => x.id === th);
            if (T) t.push(T.nom);
            const F = clashMoteur.filtresDisponibles(th).find(x => x.id === (g.clash.filtre || 'tout'));
            if (F) t.push(F.nom);
            break;
        }
        case 'rumble': {
            const r = reglagesRumble(g);
            t.push(r.mode === 'survie' ? 'Survie' : r.nbDefis + ' défis');
            if (r.mode !== 'survie') t.push(r.format === 'equipe' ? 'Équipes' : 'Solo');
            break;
        }
    }
    return t.filter(Boolean).map(String);
}
// 👁 LES SPECTATEURS (20 déc. 2026). Les modes où l'on peut entrer pendant une
// partie pour la regarder, et le plafond de la tribune. Ils ne sont JAMAIS dans
// `players` : voir `join-lobby`.
const MODES_SPECTATEUR = new Set(['bombanime', 'classic', 'rivalry', 'clash', 'dive', 'rush', 'codanime', 'rumble']);
// 👁 LE JOUEUR SUIVI. Dans les modes où chacun avance à son rythme (Rush, Dive,
// Clash Marathon), il n'y a pas UNE partie à regarder : le spectateur suit
// l'HÔTE (Adem, 20 déc. 2026), et au Rush il change en cliquant le classement
// (`suivre-joueur`). Plutôt que « le meilleur » : il change toutes les secondes.
// Si celui qu'on suit n'est plus là, on retombe sur l'hôte, puis sur le premier.
function suiviDe(g, s) {
    const present = (pid) => {
        if (!pid) return false;
        for (const p of g.players.values()) if (p.playerId === pid && !p.estBot) return true;
        return false;
    };
    if (s && present(s.suit)) return s.suit;
    if (present(g.hostPlayerId)) return g.hostPlayerId;
    for (const p of g.players.values()) if (!p.estBot) return p.playerId;
    return null;
}
// Le joueur dont une socket lit l'état : elle-même si elle joue, sinon celui
// que suit le spectateur. ⚠️ POUR LES LECTURES SEULEMENT (`*-get-state`) —
// jamais dans un gestionnaire qui agit, sinon la tribune jouerait à sa place.
// 👁 Dit au spectateur QUI il suit (étiquette du bas, ligne du classement).
function annoncerSuivi(g, socket, pid) {
    if (!pid || !g.spectateurs || !g.spectateurs.has(socket.id)) return;
    let nom = '';
    for (const p of g.players.values()) if (p.playerId === pid) { nom = p.username; break; }
    socket.emit('suivi', { playerId: pid, username: nom });
}
function joueurVu(g, socket) {
    const j = g.players.get(socket.id);
    if (j) return j;
    const s = g.spectateurs && g.spectateurs.get(socket.id);
    if (!s) return null;
    const pid = suiviDe(g, s);
    return pid ? { playerId: pid, spectateur: true } : null;
}
const SPECTATEURS_MAX = 50;
function nbSpectateurs(g) { return g && g.spectateurs ? g.spectateurs.size : 0; }
function diffuserSpectateurs(g) { diffuser(g, 'spectateurs', { n: nbSpectateurs(g) }); }
function retirerSpectateur(g, socketId) {
    if (g && g.spectateurs && g.spectateurs.delete(socketId)) diffuserSpectateurs(g);
}
// 👁 Place en tribune. `attente` : il est arrivé (ou revenu à « Rejouer ») dans un
// salon PLEIN qui n'a pas commencé — il regarde le salon et entre dès qu'une
// place se libère (`promouvoirSpectateurs`). Sans `attente`, il regarde une
// partie en cours et entrera à « Rejouer ». Rend faux si la tribune est pleine.
function ajouterSpectateur(g, socket, data, attente) {
    if (!g.spectateurs) g.spectateurs = new Map();
    for (const [sid, s] of g.spectateurs) {
        if (s.playerId === data.playerId) g.spectateurs.delete(sid);
    }
    if (g.spectateurs.size >= SPECTATEURS_MAX) {
        socket.emit('error', { message: 'Trop de spectateurs pour cette partie' });
        return false;
    }
    g.spectateurs.set(socket.id, { playerId: String(data.playerId || ''), username: String(data.username || '').slice(0, 30), avatar: avatarPropre(data.avatar), attente: !!attente, suit: null });
    // 💬 « X regarde la partie » — seulement pendant une partie, pas dans l attente d une place
    if (!attente) chatAnnoncer(g, 'r:' + data.playerId, String(data.username || 'Quelqu un').slice(0, 30) + ' regarde la partie');
    // 🕵️ Codanime : la tribune lit la grille de l'ESPION, comme le badge. Le
    // moteur le décide sur `etat.spectateurs` ; on l'y inscrit pour la partie,
    // et `synchroniser` l'en retire au retour au salon (il n'est pas joueur).
    if (!attente && g.lobbyMode === 'codanime' && g.codanime && g.codanime.active) {
        g.codanime.spectateurs = g.codanime.spectateurs || [];
        if (!g.codanime.spectateurs.includes(String(data.playerId))) g.codanime.spectateurs.push(String(data.playerId));
        // Noté à part : à « Rejouer », il entre comme JOUEUR, pas avec un badge.
        g.codanime.tribune = g.codanime.tribune || new Set();
        g.codanime.tribune.add(String(data.playerId));
    }
    quitterLesAutresSalons(socket, data.playerId, g);
    socket.join(g.roomCode);
    socket.data.roomCode = g.roomCode;
    socket.emit('spectateur-ok', { code: g.roomCode, lobbyMode: g.lobbyMode, plein: !!attente, hote: g.hostPlayerId || null });   // hote : la tribune montre SA bombe
    diffuserSpectateurs(g);
    // 🎨 Ce que porte chaque joueur (bulles, bombes, bateaux, cadres) : la table ne partait qu au `join-lobby`
    // d un JOUEUR, le spectateur voyait donc tout le monde avec les peaux par defaut (22 dec. 2026).
    socket.emit('cosmetiques-salon', cosmetiquesDuSalon(g));
    return true;
}
// ══════════════════════════════════════════════════════════════
// 💬 LE CHAT EN PARTIE (23 dec. 2026) — piste « Verre » du banc /prototypes/chat
// ══════════════════════════════════════════════════════════════
// Joueurs ET spectateurs dans UN SEUL fil, par salon. Il vit en mémoire avec le
// salon (jamais en base), du salon d attente à la partie. Le réglage « Chat » ne le
// coupe qu EN PARTIE : en attendant le lancement, il est toujours ouvert.
// ⚠️ Le pseudo et l avatar viennent de l ENTRÉE du salon (players / spectateurs),
// jamais du message : un client bricolé ne peut pas écrire au nom d un autre.
// ⚠️ Le texte part brut : le client le rend en {{ }}, jamais en HTML.
const CHAT_GARDE = 40;           // messages rejoués à qui arrive
const CHAT_LONGUEUR = 140;
const CHAT_INTERVALLE_MS = 700;  // un message toutes les 0,7 s au plus, par socket
const CHAT_DEPART_MS = 20 * 1000;   // un onglet fermé ne « quitte » qu après ce délai (un rafraîchissement revient avant)
// Seule la liste PARTOUT des pseudos interdits : ENTIERS refuserait « con », qui
// est de la ponctuation dans un chat français.
const CHAT_INTERDITS = interdits.PARTOUT.map(t => interdits.reduire(t)).filter(n => n && n.length >= 4);
function chatPousser(g, m) {
    if (!g.chat) g.chat = [];
    g.chatId = (g.chatId || 0) + 1;
    m.id = g.chatId;
    m.t = Date.now();
    g.chat.push(m);
    if (g.chat.length > CHAT_GARDE) g.chat.shift();
    if (!m.entreSpect) return diffuser(g, 'chat-message', m);
    // Socket par socket : le message ne doit même pas ATTEINDRE un joueur.
    for (const sid of [...g.players.keys(), ...(g.spectateurs ? g.spectateurs.keys() : [])]) {
        if (chatVoitLesSpect(g, sid)) io.to(sid).emit('chat-message', m);
    }
}
// 🕵️ CODANIME : les spectateurs voient la grille de l espion, un mot de leur part
// livrerait la partie. Leurs messages restent donc ENTRE EUX tant qu elle dure ;
// eux lisent tout. Deux sortes : la tribune (`g.spectateurs`) et le badge posé
// par l hôte, qui vit dans `players` (`codanime.spectateurs`).
function chatVoitLesSpect(g, sid) {
    if (g.spectateurs && g.spectateurs.has(sid)) return true;
    const p = g.players.get(sid);
    return !!p && g.lobbyMode === 'codanime' && !!g.codanime && (g.codanime.spectateurs || []).includes(p.playerId);
}
// Les allées et venues : une seule fois par personne et par partie, sans quoi
// chaque rafraîchissement d un spectateur redirait « X regarde la partie ».
function chatAnnoncer(g, cle, texte) {
    if (!g || !g.inProgress || g.chatActif === false) return;
    if (!g.chatAnnonces) g.chatAnnonces = new Set();
    if (g.chatAnnonces.has(cle)) return;
    g.chatAnnonces.add(cle);
    chatPousser(g, { sys: true, texte });
}
function chatAuteur(g, socket) {
    const p = g.players.get(socket.id);
    if (p && !p.estBot) return { playerId: p.playerId, pseudo: p.username, avatar: srcAvatarServeur(p.avatarUrl), spect: false };
    const s = g.spectateurs && g.spectateurs.get(socket.id);
    if (s) return { playerId: s.playerId, pseudo: s.username, avatar: srcAvatarServeur(s.avatar), spect: true };
    return null;
}

// 🎟️ LES PLACES PROMISES. Quand une place se libère, le premier spectateur en
// attente est prévenu (`place-libre`) et son client renvoie `join-lobby` —
// un aller-retour pendant lequel un inconnu arrivé par la liste des salons
// prendrait la place. Elle lui est donc RÉSERVÉE huit secondes : la porte de
// `join-lobby` la compte comme occupée pour tous les autres.
const RESERVE_PLACE_MS = 8000;
function reservesDesAutres(g, playerId) {
    if (!g.reserves || !g.reserves.size) return 0;
    const now = Date.now();
    let n = 0;
    for (const [pid, fin] of g.reserves) {
        if (fin <= now) g.reserves.delete(pid);
        else if (pid !== playerId) n++;
    }
    return n;
}
// Balayé toutes les 800 ms plutôt que branché sur chaque départ : une place se
// libère par six chemins (quitter, exclusion, sursis expiré, bot retiré…), et
// un oubli en laisserait un attendre pour rien. Le balayage ne coûte rien —
// il saute tout salon sans spectateur en attente.
function promouvoirSpectateurs() {
    for (const g of rooms.values()) {
        if (!g.isActive || g.inProgress || !g.spectateurs || !g.spectateurs.size) continue;
        let attendent = false;
        for (const s of g.spectateurs.values()) if (s.attente) { attendent = true; break; }
        if (!attendent) continue;
        const max = plafondDuSalon(g);
        let libres = max - g.players.size - (g.pendingJoins ? g.pendingJoins.size : 0) - reservesDesAutres(g, null);
        for (const [sid, s] of g.spectateurs) {
            if (libres <= 0) break;
            if (!s.attente || (g.reserves && g.reserves.has(s.playerId))) continue;
            const so = io && io.sockets.sockets.get(sid);
            if (!so) { g.spectateurs.delete(sid); diffuserSpectateurs(g); continue; }
            if (!g.reserves) g.reserves = new Map();
            g.reserves.set(s.playerId, Date.now() + RESERVE_PLACE_MS);
            so.emit('place-libre', { code: g.roomCode });
            libres--;
        }
    }
}
setInterval(promouvoirSpectateurs, 800);
function listeSalonsOuverts() {
    const liste = [];
    for (const g of rooms.values()) {
        if (!g.isActive) continue;
        // 👁 Une partie en cours reste listée là où l'on peut la regarder.
        const enCours = !!g.inProgress;
        if (enCours && !MODES_SPECTATEUR.has(g.lobbyMode)) continue;
        const gens = humainsDuSalon(g).filter(p => !p.pendingRemoval && !p.parti);
        const h = g.hostPlayerId ? gens.find(p => p.playerId === g.hostPlayerId) : null;
        if (!h || h.disconnectedAt) continue;
        const max = plafondDuSalon(g);
        // 🤖 Le bot de BombAnime COMPTE pour un (Adem, 20 déc. 2026) : il occupe
        // une vraie place à la porte de `join-lobby`, qui compte `players` en
        // entier. Sans lui la carte annonçait « 14 /15 » d'un salon que la
        // porte disait déjà plein.
        const bots = [...g.players.values()].filter(p => p.estBot).length;
        const n = new Set(gens.map(p => p.playerId)).size + bots;
        // 👁 Plein mais regardable (BombAnime) : il RESTE listé (Adem, 20 déc.
        // 2026) — l'arrivant entre en tribune et prend la première place libre.
        const regardable = MODES_SPECTATEUR.has(g.lobbyMode);
        if (!enCours && !regardable && n >= max) continue;
        // Et l'on retire le salon dès que la porte le refuserait, en comptant
        // comme elle (entrées pas encore nettoyées et arrivées en vol comprises).
        if (!enCours && !regardable && g.players.size + (g.pendingJoins ? g.pendingJoins.size : 0) >= max) continue;
        // ⚠️ Un salon PRIVÉ est listé aussi (demandé le 20 déc. 2026 : « un
        // salon ouvert est un salon ouvert »), mais SANS SON CODE — il part
        // sous un identifiant opaque, tiré une fois par salon, et le joueur
        // tape le code que son ami lui a donné. Le code n'est jamais déductible
        // de ce qui voyage ici.
        if (!g.idAnnonce) g.idAnnonce = randomUUID().slice(0, 12);
        liste.push({
            id: g.idAnnonce,
            prive: !g.public,
            code: g.public ? g.roomCode : null,
            mode: g.lobbyMode === 'rivalry' ? 'classic' : g.lobbyMode,
            tags: tagsSalon(g),
            hote: h.username || 'Hôte',
            avatar: srcAvatarServeur(h.avatarUrl),
            n,
            max: Number.isFinite(max) ? max : null,
            invites: porteOuverteAuxInvites(g),
            enCours,
            regardent: nbSpectateurs(g),
        });
    }
    // Les salons qui attendent d'abord : c'est là qu'on joue tout de suite.
    liste.sort((a, b) => (a.enCours - b.enCours) || (b.n - a.n));
    return liste.slice(0, 60);
}
app.get('/api/salons-publics', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ salons: listeSalonsOuverts() });
});

// 📡 LA LISTE EST POUSSÉE, PAS RELEVÉE (20 déc. 2026). Le client de l'accueil
// et de la page des salons rejoint le groupe socket `SUIVI_SALONS`
// (`suivre-salons`) ; toutes les 1,5 s le serveur refait la liste — une
// boucle sur au plus cinquante salons, rien — et ne l'envoie QUE si elle a
// changé. Une requête toutes les trois secondes par visiteur aurait coûté
// vingt allers-retours par minute et par personne pour une liste qui ne bouge
// presque jamais. ⚠️ `io.to(groupe)`, jamais `io.emit` : seuls ceux qui
// suivent reçoivent, et personne en partie.
const SUIVI_SALONS = 'suivi-salons';
let dernierEnvoiSalons = '';
setInterval(() => {
    if (!io) return;
    const g = io.sockets.adapter.rooms.get(SUIVI_SALONS);
    if (!g || !g.size) { dernierEnvoiSalons = ''; return; }
    const salons = listeSalonsOuverts();
    const json = JSON.stringify(salons);
    if (json === dernierEnvoiSalons) return;
    dernierEnvoiSalons = json;
    io.to(SUIVI_SALONS).emit('salons-ouverts', { salons });
}, 1500).unref();

app.get('/api/home-stats', async (req, res) => {
    res.json({
        playersOnline: io ? io.engine.clientsCount : 0,
        activeRooms: rooms.size,
        // Le client n'affiche l'outil de remplissage que hors production
        dev: process.env.NODE_ENV !== 'production',
        inGame: [...rooms.values()].reduce((n, r) => n + (r.inProgress ? r.players.size : 0), 0),
        questionsCount: (await getQuestionsCount()) + QUESTIONS_VITRINE,
        gamesPlayed: gamesPlayedTotal,
        recentGames,
        // 📏 LES DEUX SEUILS EN VIGUEUR, pour que le filet puisse eprouver
        // l invariant au lieu de recopier un chiffre. `smoke` verifiait
        // « aucune partie sous CINQ dans la liste » avec un 5 ecrit a la
        // main : le jour ou le seuil a bouge hors production, le controle
        // est devenu faux alors que la regle, elle, etait toujours tenue.
        // Un filet qui connait la valeur attendue par coeur ne protege que
        // la valeur, pas la regle.
        seuils: { compteur: MIN_JOUEURS_COMPTEUR, liste: MIN_JOUEURS_LISTE },
    });
});


// L'état d'un salon, pour se remettre en phase après un rechargement.
// Le code est la seule clé : sans lui, il n'y a rien à raconter.
// ── Le pseudo, repassé au tamis ──
// Le formulaire le filtre déjà, mais un client bricolé n'y passe pas : rien
// n'empêchait de rejoindre avec quinze mille caractères, ou avec du balisage.
// Aucun écran ne l'injecte tel quel aujourd'hui — Vue échappe tout ce qu'il
// affiche —, mais ce pseudo voyage à tous les joueurs, entre dans l'historique
// et finit en base : il n'a aucune raison de sortir du même jeu de caractères
// que celui qu'on demande à l'écran.
function pseudoPropre(brut) {
    const nom = String(brut === undefined || brut === null ? '' : brut)
        .normalize('NFC')
        .replace(/[^\p{L}\p{N}_\- ]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 16);
    if (nom.length < 2) return '';

    // Un pseudo inconvenant s'affiche sur l'écran d'un streamer : on le refuse
    // plutôt que de le rogner, sinon « Connard » deviendrait « rd » et
    // personne ne comprendrait pourquoi.
    const faute = interdits.motInterdit(nom);
    if (faute) {
        console.log(`🚫 Pseudo refusé : « ${nom} » (terme « ${faute} »)`);
        return '';
    }

    return nom;
}

// Le pseudo se choisit avant d entrer dans un salon, et rien ne partait au
// serveur a ce moment-la : un pseudo refuse ne se voyait donc qu au moment de
// rejoindre, une fois le code saisi. Cette porte permet de le dire tout de
// suite, sans livrer la liste au navigateur — qui la donnerait a contourner.
app.post('/api/pseudo', (req, res) => {
    const propre = pseudoPropre(req.body && req.body.pseudo);
    if (!propre) return res.status(400).json({ ok: false, error: 'Ce pseudo n est pas accepte.' });
    res.json({ ok: true, pseudo: propre });
});

// Ce que le client a le droit de savoir d une question en cours : tout, sauf
// laquelle est la bonne.
// ⚠️ « proofUrl » part avec « correctAnswer », et pour la meme raison : l URL de
// la preuve nomme souvent la reponse, et cette porte-ci s ouvre avec le seul code
// du salon, pendant que la question est posee. Le client la recoit par
// « question-results », une fois la reponse dite.
function questionSansReponse(q) {
    if (!q) return q;
    const { correctAnswer, proofUrl, ...reste } = q;
    return reste;
}

// Combien de joueurs un salon accepte, selon son mode. Deux modes ont un vrai
// plafond — quinze pour BombAnime, cinq pour Collect —, les autres n en ont
// pas. Il se lit A LA PORTE et plus seulement au demarrage : Collect ne le
// verifiait qu au lancement, si bien qu un joueur de trop entrait et que
// l hote ne pouvait plus lancer sans savoir pourquoi.
// 🤖 LES MODES QUI ACCEPTENT LE MASTER, et pour trois raisons differentes :
// BombAnime a besoin de quelqu un pour faire tourner la bombe quand on est
// seul ou a deux ; le Rush et l Ascension ont besoin de quelqu un A BATTRE.
//
// ⚠️ UNE SEULE LISTE, lue par l evenement qui l ajoute ET par l ecran qui
// propose le reglage. Une seconde liste ecrite cote client aurait offert le
// bouton dans un mode ou le serveur refuse — c est la maladie du plafond
// ecrit deux fois, deja vue sur `dev-add-bots`.
const MODES_AVEC_MASTER = ['bombanime', 'rush', 'ascension'];
// ⚔️ Clash l accepte en SURVIE seulement (30 dec. 2026) : elle se joue a deux au
// moins, il faut donc un adversaire a qui est seul. Le Marathon n en a pas l usage.
function masterPermis(g) {
    return MODES_AVEC_MASTER.includes(g.lobbyMode) || (g.lobbyMode === 'clash' && g.clash.mode === 'survie');
}
function retirerMaster(gameState) {
    for (const [id, p] of gameState.players) if (p.estMaster) { gameState.players.delete(id); cosmetiquesJoueurs.delete(p.playerId); return true; }
    return false;
}

function plafondDuSalon(gameState) {
    if (gameState.lobbyMode === 'bombanime') return BOMBANIME_CONFIG.MAX_PLAYERS;
    if (gameState.lobbyMode === 'collect') return collect.CONFIG.MAX_JOUEURS;
    // 🕵️ Codanime : 2 espions + 3 agents par camp. Au-delà, le joueur
    // resterait spectateur toute la partie sans qu'on le lui dise — la carte
    // du mode annonce « 4 – 8 », la porte doit tenir la même promesse.
    if (gameState.lobbyMode === 'codanime') {
        // ⚠️ CHAQUE SPECTATEUR MONTE LE PLAFOND D'UN. Sans ça, badger
        // quelqu'un dans un salon plein voudrait dire JOUER À SEPT : le
        // badge mangeait une des huit places sans la rendre à personne. Le
        // plafond compte donc les places JOUABLES, et les regards viennent
        // en plus — l'hôte badge un joueur, une place s'ouvre, le suivant
        // entre et `placerAuto` l'y met.
        const regardent = (gameState.codanime.spectateurs || []).length;
        return 2 * (1 + codanimeMoteur.AGENTS_MAX) + regardent;
    }
    // 🌊 Dive : trente, et c est la LARGEUR DE L EAU qui le dit, pas le
    // serveur — mesure du 3 decembre 2026, une partie a cinquante tient
    // sans broncher cote moteur (1,3 Mo de reseau, 13 ms au pire). C est a
    // l ecran que ca se joue : les bateaux se rangent de part et d autre du
    // joueur et se resserrent a mesure qu ils sont nombreux. A vingt-neuf
    // voisins il reste 38 px entre deux bulles de 34, et les pseudos ont
    // deja disparu faute de place. Au-dela, on empilerait.
    if (gameState.lobbyMode === 'dive') return DIVE_CONFIG.MAX_PLAYERS;
    return Infinity;
}

app.get('/game/state', (req, res) => {
    const gameState = roomParCode(req.query.code) || roomParJeton(req.get('X-Host-Token'));
    if (!gameState) {
        return res.json({ isActive: false, inProgress: false, playerCount: 0, players: [] });
    }

    let timeRemaining = null;
    if (gameState.questionStartTime && gameState.inProgress) {
        const elapsed = Math.floor((Date.now() - gameState.questionStartTime) / 1000);
        timeRemaining = Math.max(0, gameState.questionTime - elapsed);
    }
    
    // 🆕 Mettre à jour les compteurs d'équipe
    if (gameState.lobbyMode === 'rivalry') {
        updateTeamCounts(gameState);
        updateTeamScores(gameState); // 🆕 Calculer les scores d'équipe
    }
    
    // 💣 Le salon est-il plein ? Deux modes ont un plafond, et il doit se lire
    // À LA PORTE : Collect ne le vérifiait qu'au démarrage, si bien qu'un
    // sixième joueur entrait et que l'hôte ne pouvait plus lancer sans savoir
    // pourquoi.
    const isBombanimeMode = gameState.lobbyMode === 'bombanime';
    const maxPlayers = plafondDuSalon(gameState);
    const isLobbyFull = gameState.players.size >= maxPlayers;

    // 🔥 Construire les données des joueurs avec leurs réponses
    const playersData = Array.from(gameState.players.values()).map(player => {
        // Chercher les bonus par playerId
        let comboData = null;
        for (const [sid, bonusData] of gameState.playerBonuses.entries()) {
            const bonusPlayer = gameState.players.get(sid);
            if (bonusPlayer && bonusPlayer.playerId === player.playerId) {
                comboData = {
                    comboLevel: bonusData.comboLevel,
                    comboProgress: bonusData.comboProgress,
                    bonusInventory: bonusData.bonusInventory
                };
                break;
            }
        }

        // 🔥 NOUVEAU: Récupérer la réponse du joueur
        const playerAnswer = gameState.answers.get(player.socketId);

        return {
            socketId: player.socketId,
            playerId: player.playerId,
            username: player.username,
            title: player.title || 'Novice courageux',
            lives: gameState.mode === 'lives' ? player.lives : null,
            points: gameState.mode === 'points' ? (player.points || 0) : null,
            isLastGlobalWinner: player.playerId === gameState.lastGlobalWinner,
            correctAnswers: player.correctAnswers,
            hasAnswered: !!playerAnswer,
            selectedAnswerIndex: playerAnswer?.answer || null,
            responseTime: playerAnswer?.time || null,
            comboData: comboData,
            team: player.team || null  // 🆕 Équipe du joueur
        };
    });

    // 🔥 Compter les réponses par option — mais seulement une fois la question
    // close : avant, cette route publique disait à qui la demandait comment la
    // salle avait voté, ce qu'aucun écran ne montre à ce moment-là.
    const answerCounts = {};
    if (gameState.showResults) {
        gameState.liveAnswers.forEach((answerIndex) => {
            if (!answerCounts[answerIndex]) {
                answerCounts[answerIndex] = 0;
            }
            answerCounts[answerIndex]++;
        });
    }

    res.json({
        isActive: gameState.isActive,
        roomCode: gameState.roomCode,
        inProgress: gameState.inProgress,
        currentQuestionIndex: gameState.currentQuestionIndex,
        playerCount: gameState.players.size,
        spectateurs: nbSpectateurs(gameState),
        chatActif: gameState.chatActif !== false,
        // La question sans sa reponse. « gameState.currentQuestion » garde
        // « correctAnswer » pour la validation ; cette route est publique — il
        // suffisait du code du salon, lisible a l ecran pendant un direct, pour
        // lire la bonne reponse avant de repondre. Le socket, lui, n a jamais
        // envoye que « questionData », deja propre.
        currentQuestion: questionSansReponse(gameState.currentQuestion),
        timeRemaining: timeRemaining,
        players: playersData,
        showResults: gameState.showResults,
        lastQuestionResults: gameState.lastQuestionResults,
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode,
        serieFilter: gameState.serieFilter,
        noSpoil: gameState.noSpoil, // 🚫 Filtre anti-spoil
        bonusEnabled: gameState.bonusEnabled, // 🎮 Bonus activés
        speedBonus: gameState.speedBonus, // ⚡ +500 au plus rapide (mode points)
        isTiebreaker: gameState.isTiebreaker,
        liveAnswerCounts: answerCounts,
        showingWinner: !!gameState.winnerScreenData,
        winnerScreenData: gameState.winnerScreenData,
        answeredCount: gameState.liveAnswers.size,
        autoMode: gameState.autoMode,
        // 🆕 Mode Rivalité
        lobbyMode: gameState.lobbyMode,
        teamNames: gameState.teamNames,
        teamCounts: gameState.teamCounts,
        // 🌐 La porte et les invités : sans eux un rafraîchissement remettait
        // l'interrupteur de l'hôte sur « Privé » (20 déc. 2026). Rien de secret,
        // la liste des salons dit déjà la porte.
        public: !!gameState.public,
        chatActif: gameState.chatActif !== false,   // 💬 le réglage « Chat »
        invitesAutorises: porteOuverteAuxInvites(gameState),
        teamScores: gameState.lobbyMode === 'rivalry' ? gameState.teamScores : null, // 🆕 Scores d'équipe
        // 💣 BombAnime - Lobby plein
        maxPlayers: maxPlayers,
        isLobbyFull: isLobbyFull,
        tiebreakerPlayers: gameState.isTiebreaker
            ? Array.from(gameState.players.values())
                .filter(p => gameState.tiebreakerPlayers.includes(p.playerId))
                .map(p => ({ playerId: p.playerId, username: p.username }))
            : [],
        // 💣 Mode BombAnime
        ascension: gameState.lobbyMode === 'ascension' ? {
            active: gameState.ascension.active,
            floors: gameState.ascension.floors,
            timer: gameState.ascension.timer,
            syncEpreuves: gameState.ascension.syncEpreuves,
        } : null,
        collect: gameState.lobbyMode === 'collect' ? {
            active: gameState.collect.active,
            main: gameState.collect.main,
            animes: gameState.collect.nbAnimes,
            regles: collect.BAREMES[gameState.collect.main],
            baremes: Object.values(collect.BAREMES),
            mainsPossibles: collect.CONFIG.MAINS_POSSIBLES,
            animesPossibles: collect.CONFIG.ANIMES_POSSIBLES,
            maxJoueurs: collect.CONFIG.MAX_JOUEURS,
        } : null,
        // 🌊 Les réglages ET les listes de valeurs possibles : `/game/state`
        // s'ouvre avec le seul code du salon, et c'est ce qui permet à un
        // tableau de bord externe d'afficher les choix sans connaître le code
        // du site. Rien de la manche en cours ici.
        dive: gameState.lobbyMode === 'dive' ? {
            active: gameState.dive.active,
            decor: gameState.dive.decor,
            questions: gameState.dive.questions,
            difficulte: gameState.dive.difficulte,
            souffle: gameState.dive.souffle,
            familles: gameState.dive.familles.slice(),
            tourParTour: gameState.dive.tourParTour !== false,
            sansFond: !!gameState.dive.sansFond,
            finale: gameState.dive.finale !== false,
            redites: gameState.dive.redites !== false,
            decorsPossibles: DIVE_CONFIG.DECORS,
            questionsMin: DIVE_CONFIG.QUESTIONS_MIN,
            questionsMax: DIVE_CONFIG.QUESTIONS_MAX,
            soufflesPossibles: DIVE_CONFIG.SOUFFLES,
            famillesPossibles: DIVE_CONFIG.FAMILLES,
        } : null,
        // ⚔️ Les réglages de Clash, et EUX SEULS. ⚠️ RIEN DE LA MANCHE EN
        // COURS ICI : `/game/state` s'ouvre avec le seul code du salon, et le
        // duel en cours porte la réponse.
        // ℹ️ Le filtre n'est pas un secret — c'est un réglage, comme le
        // `piege` de Codanime, qui voyage ici pour la même raison.
        clash: gameState.lobbyMode === 'clash' ? {
            active: gameState.clash.active,
            sousMode: gameState.clash.sousMode,
            montee: gameState.clash.montee !== false,
            filtre: gameState.clash.filtre || 'tout',
            // 🎯 Le thème non plus n'est pas un secret : il dit ce qu'on
            // compare, pas quelle carte vaut le plus.
            theme: clashMoteur.themeDe(gameState.clash),
            ...reglagesModeClash(gameState),
        } : null,
        // 闘 Les réglages, jamais le défi en cours : cette route s'ouvre avec le
        // seul code du salon, et le défi porte les empreintes de ses réponses.
        rumble: gameState.lobbyMode === 'rumble' ? { active: gameState.rumble.active, ...reglagesRumble(gameState) } : null,
        rush: gameState.lobbyMode === 'rush' ? {
            duree: gameState.rush.duree,
            limite: gameState.rush.tempsParPerso,
            filtre: gameState.rush.filtre,
            multiplicateur: gameState.rush.multiplicateur,
            // Le réglage, pas le compte de quiconque : `/game/state` s'ouvre
            // avec le seul code du salon, il n'a rien à dire d'un joueur.
            jokers: gameState.rush.jokers,
            sequencePartagee: gameState.rush.sequencePartagee,
            contenu: gameState.rush.contenu,
            rendu: gameState.rush.rendu,
            opType: gameState.rush.opType,
            tempsSon: gameState.rush.tempsSon,
            opComptes: rushOpeningComptes(),
            filtres: Object.entries(RUSH_FILTRES).map(([id, f]) => ({
                id, label: f.label, compte: f.compte,
            })),
        } : null,
        // ✅❌ Choice. ⚠️ On y met les RÉGLAGES et l'état de la manche, mais
        // JAMAIS l'énoncé en cours ni sa réponse : `/game/state` s'ouvre avec
        // le seul code du salon, pendant que la question est posée. Le quiz a
        // déjà vécu ça avec `proof_url`, qui nommait la réponse. Celui qui
        // veut l'énoncé le reçoit par la socket, comme tout le monde.
        choice: gameState.lobbyMode === 'choice' ? {
            active: gameState.choice.active,
            vies: gameState.choice.vies,
            duree: gameState.choice.duree,
            voirLesAutres: gameState.choice.voirLesAutres,
            serieFiltre: gameState.choice.serieFiltre,
            manche: gameState.choice.manche,
        } : null,
        // ⚠️ Même règle que Choice, et elle compte double ici : `/game/state`
        // s'ouvre avec le SEUL code du salon. La grille et les camps n'y
        // figurent donc pas — un curieux y lirait la clef entière. Ils
        // voyagent par la socket, et chacun ne reçoit que sa vue.
        codanime: gameState.lobbyMode === 'codanime' ? {
            active: gameState.codanime.active,
            phase: gameState.codanime.phase,
            // ⚠️ La série n'est PAS un secret : elle est annoncée dans le
            // salon avant la partie, et elle ne dit rien des camps. Ce qui ne
            // sort pas d'ici, c'est la grille.
            series: Array.isArray(gameState.codanime.series) ? gameState.codanime.series : [],
            chrono: gameState.codanime.chrono,
            dureeTour: gameState.codanime.dureeTour,
            dureeIndice: gameState.codanime.dureeIndice,
            noms: gameState.codanime.noms,
            piege: gameState.codanime.piege,
            manche: gameState.codanime.manche,
        } : null,
        bombanime: gameState.lobbyMode === 'bombanime' ? {
            active: gameState.bombanime.active,
            serie: gameState.bombanime.serie,
            timer: gameState.bombanime.timer,
            lives: gameState.bombanime.lives,
            currentPlayerId: gameState.bombanime.currentPlayerId,
            playersOrder: gameState.bombanime.playersOrder,
            playersData: gameState.bombanime.active ? getBombanimePlayersData(gameState) : [],
            usedNamesCount: gameState.bombanime.persosTrouves,
            direction: gameState.bombanime.bombDirection,
            ordre: gameState.bombanime.ordre,
            meche: gameState.bombanime.meche,
            mecheVisuelle: gameState.bombanime.mecheVisuelle,
            shiritori: !!gameState.bombanime.shiritori,
            lettreImposee: gameState.bombanime.shiritori ? gameState.bombanime.lettreImposee : null,
            lettreDe: gameState.bombanime.lettreDe,
            mecheTotal: gameState.bombanime.mecheTotal,
            // ⚠️ Passe par mecheRestante() : en continue le temps ne se déduit
            // pas du début du tour, la mèche ne repart pas avec lui.
            timeRemaining: gameState.bombanime.active
                ? mecheRestante(gameState)
                : gameState.bombanime.timer
        } : null
    });
});

// ============================================
// Fichiers statiques (APRÈS les routes API)
// ============================================
// Le code (html, css, js) garde une revalidation par ETag : un déploiement doit
// être vu tout de suite, et le 304 ne coûte que quelques octets.
// Les images des modes où l'image EST la question passent par un jeton : leur
// nom de fichier disait la réponse — « naruto.png » sous un portrait qu'on doit
// nommer. Le serveur seul sait le retourner en chemin (voir jetons-images.js).
// 🎵 L'extrait d'un opening, relayé sous jeton (server-rush-opening.js).
app.get('/son/:jeton', (req, res) => rushOpening.servirSon(req.params.jeton, res));

app.get('/pic/:jeton', (req, res) => {
    const fichier = jetons.fichierPourJeton(req.params.jeton);
    if (!fichier) return res.status(404).end();
    res.sendFile(fichier, { maxAge: '30d' });
});

app.use(express.static('src/html'));
app.use(express.static('src/style'));
app.use(express.static('src/script'));

// Sons et images ne changent pas sans changer de nom : ils peuvent rester en cache
const MEDIA = { maxAge: '7d' };
app.use(express.static('src/sound', MEDIA));
app.use(express.static('src/img', MEDIA));
app.use(express.static('src/img/questionpic', MEDIA));
// Les avatars portent un jeton de version dans leur URL (voir
// AVATARS_VERSIONS) : une image remplacée change d'adresse, donc le cache
// tombe tout seul. On peut donc les garder un an au lieu d'une semaine.
const MEDIA_AVATARS = { maxAge: '365d', immutable: true };
app.use(express.static('src/img/avatarpic', MEDIA_AVATARS));
app.use(express.static('src/img/avatar', MEDIA_AVATARS));




// Toute diffusion passe par ici : une partie ne parle qu'aux sockets de sa
// room. Les sockets y entrent en rejoignant le salon (socket.join).
function diffuser(gameState, evt, payload) {
    if (!gameState || !gameState.roomCode) return;
    if (payload === undefined) io.to(gameState.roomCode).emit(evt);
    else io.to(gameState.roomCode).emit(evt, payload);
}

// ✅❌ Le moteur de Choice, raccordé une fois. Il ne connaît du serveur que
// ce qu'on lui passe ici — c'est ce qui permet d'éprouver son moteur sans
// lancer quoi que ce soit (voir npm run test:choice).
const choice = choixVF.creerModule({
    diffuser,
    assurerBanqueVF,
    supabase,
    recordFinishedGame: (args) => recordFinishedGame(args),
    MIN_JOUEURS: 2,
});

// 🌊 Dive, raccordé de la même façon.
// ⚠️ `versJoueur` est pris PARESSEUSEMENT, comme `io` l'est pour Codanime :
// `rushVersJoueur` est déclaré quelque dix mille lignes plus bas, et une
// référence directe ici capturerait `undefined`.
const dive = diveMoteur.creerModule({
    diffuser,
    versJoueur: (gs, pid, evt, data) => rushVersJoueur(gs, pid, evt, data),
    recordFinishedGame: (args) => recordFinishedGame(args),
    CONFIG: DIVE_CONFIG,
});

// 🕵️ Codanime, raccordé de la même façon. Le vivier est relu à CHAQUE
// partie — Adem remplace sa liste de personnages à la main, et il ne doit
// pas avoir à redémarrer le dyno pour la voir.
//
// ⚠️ `urlImage` passe par les jetons : le nom du fichier dit qui est le
// personnage, et comme le mode n'affiche pas les noms, le lire dans
// l'onglet réseau rendrait la moitié du jeu gratuite.
const codanime = codanimeMoteur.creerModule({
    diffuser,
    // ⚠️ `io` n'existe pas encore ici — il est construit huit mille lignes
    // plus bas, avec le serveur HTTP. On le prend donc PARESSEUSEMENT : le
    // module n'en a besoin qu'une fois une partie lancée, et à ce
    // moment-là il est là. Le passer directement plantait au démarrage.
    getIo: () => io,
    urlImage: (nom) => jetons.urlImage('rushpic', nom),
    recordFinishedGame: (args) => recordFinishedGame(args),
    // ⚠️ La MÊME fonction que celle dont se servent les routes du réglage
    // « série », déclarée plus bas (une déclaration de fonction remonte). Deux
    // lectures du fichier écrites à deux endroits auraient fini par ne plus
    // lire la même chose — le tiroir proposerait une série que le tirage ne
    // connaîtrait pas.
    vivier: () => vivierCodanime(),
});

// ⚔️ Clash, raccordé de la même façon. `versJoueur` est pris
// PARESSEUSEMENT comme pour Dive : `rushVersJoueur` est déclaré bien plus
// bas, et une référence directe ici capturerait `undefined`.
const clash = clashMoteur.creerModule({
    diffuser,
    versJoueur: (gs, pid, evt, data) => rushVersJoueur(gs, pid, evt, data),
    recordFinishedGame: (args) => recordFinishedGame(args),
});

// 闘 Rumble. Les images passent sous jeton : le nom du fichier dit qui c'est.
const rumble = rumbleMoteur.creerModule({
    // La fin est retenue : le podium survit à un rafraîchissement.
    diffuser: (gs, evt, data) => {
        if (evt === 'rumble-fin') gs.winnerScreenData = { ...data, gameMode: 'rumble' };
        diffuser(gs, evt, data);
    },
    versJoueur: (gs, pid, evt, data) => rushVersJoueur(gs, pid, evt, data),
    recordFinishedGame: (args) => recordFinishedGame(args),
    urlImage: (famille, nom) => jetons.urlImage(famille, nom),
});

// ============================================
// Les salons
// ============================================
// Une room = une partie complète et indépendante, rangée sous son code.
// Tout ce qui décrit une partie vit ici : rien d'autre au niveau du module.
const rooms = new Map();

function roomParCode(code) {
    if (!code) return null;
    return rooms.get(String(code).trim().toUpperCase()) || null;
}

// L'hôte ne se reconnaît qu'à son jeton : il est tiré à la création du salon
// et n'est renvoyé qu'à son créateur.
function roomParJeton(jeton) {
    if (!jeton) return null;
    for (const r of rooms.values()) if (r.hostToken === jeton) return r;
    return null;
}

// Une AUTRE socket que celle-ci est-elle encore branchée ?
function socketVivante(id, socket) {
    const s = id && id !== socket.id ? io.sockets.sockets.get(id) : null;
    return !!(s && s.connected);
}
// 🚪 UN JOUEUR N'EST QUE DANS UN SALON (3 janv. 2027). Entrer quelque part le sort d'ailleurs.
// Rien ne le faisait : qui ouvrait un salon sans avoir fermé le précédent (autre appareil, retour
// par un lien) restait compté présent dans les deux, et la liste montrait deux fois le même hôte.
// ⚠️ L'identifiant ne prouve rien (il circule dans `lobby-update`) : il faut être sur la MÊME
// socket, ou avoir prouvé son compte. Sinon n'importe qui fermerait le salon d'un autre.
function quitterLesAutresSalons(socket, playerId, garde) {
    const prouve = socketInscrite(socket, playerId);
    for (const r of [...rooms.values()]) {
        if (r === garde) continue;
        if (r.spectateurs && r.spectateurs.has(socket.id)) retirerSpectateur(r, socket.id);
        for (const [sid, p] of [...r.players]) {
            if (p.playerId !== playerId || p.estBot || !(prouve || sid === socket.id)) continue;
            const hote = r.hostPlayerId === playerId;
            // Il est vraiment là-bas, sur un autre appareil : on n'y touche que s'il tient les
            // DEUX salons et que l'ancien ne joue pas.
            if (socketVivante(sid, socket) && (r.inProgress || !hote || garde.hostPlayerId !== playerId)) continue;
            // ⚠️ AVANT de congédier : sa socket recevrait « salon fermé » pour celui où il arrive.
            if (sid === socket.id) socket.leave(r.roomCode);
            if (r.inProgress) {
                p.parti = true;
                if (!p.disconnectedAt) { p.disconnectedAt = Date.now(); p.disconnectedSocketId = sid; }
                continue;
            }
            if (p.pendingRemoval) { clearTimeout(p.pendingRemoval); delete p.pendingRemoval; }
            if (hote) {
                console.log(`🚪 Salon ${r.roomCode} fermé : son hôte est passé dans ${garde.roomCode}`);
                congedierSalon(r);
                break;
            }
            r.players.delete(sid);
            r.answers.delete(sid);
            if (r.lobbyMode === 'codanime') {
                codanime.retirerDuSalon(r, playerId);
                diffuserReglagesCodanime(r);
            }
            broadcastLobbyUpdate(r);
        }
        if (rooms.has(r.roomCode)) socket.leave(r.roomCode);
    }
}
function roomDeSocket(socket) {
    return roomParCode(socket.data && socket.data.roomCode);
}

// Rien n'empêchait d'ouvrir des salons en boucle. Le plafond est un garde-fou
// contre l'abus, pas un objectif : à cinquante salons pleins on aurait déjà
// changé d'hébergement.
const MAX_ROOMS = parseInt(process.env.MAX_ROOMS, 10) || 50;

// Avant de refuser, on récupère les salons que plus personne n'occupe : sinon
// cinquante ouvertures abandonnées bloqueraient le site dix minutes durant.
// ⚠️ Un salon qui vient d'ouvrir est vide : son hôte n'a pas encore eu le temps
// d'y entrer. Le récupérer serait lui prendre son salon sous les pieds.
const AGE_MINIMUM_RECUPERATION = 60 * 1000;

// ⚠️ Le partenaire de BombAnime N'EST PAS quelqu'un. Il siège dans `players`
// comme un joueur, mais personne ne l'attend et il ne partira jamais de
// lui-même : un salon où il ne reste que lui est un salon vide.
//
// Les deux ménages ci-dessous le comptaient. Un hôte qui posait un bot puis
// fermait son onglet laissait donc un salon ouvert POUR TOUJOURS — vu en
// ligne, un salon resté la matinée entière avec le seul bot dedans.
function humainsDuSalon(r) {
    return [...r.players.values()].filter(p => !p.estBot);
}

function libererSalonsVides() {
    const maintenant = Date.now();
    let n = 0;
    for (const r of [...rooms.values()]) {
        if (humainsDuSalon(r).length || r.inProgress) continue;
        if (maintenant - r.creeA < AGE_MINIMUM_RECUPERATION) continue;
        fermerRoom(r);
        n++;
    }
    if (n) console.log(`🧹 ${n} salon(s) abandonné(s) libéré(s) pour faire de la place`);
    return n;
}

function creerRoom() {
    if (rooms.size >= MAX_ROOMS) {
        libererSalonsVides();
        if (rooms.size >= MAX_ROOMS) return null;
    }

    const gameState = etatNeuf();
    // ⚠️ Un code tire au hasard peut deja exister. « rooms.set » ecrasait alors
    // l entree du premier salon : son hote gardait le sien en memoire, mais
    // quiconque entrait avec le code atterrissait dans le SECOND. L hote ne
    // voyait jamais arriver personne, sans qu aucune erreur ne le dise.
    //
    // A trente et un caracteres sur quatre positions et cinquante salons au
    // plus, la collision reste rare — mais elle est silencieuse et incomprise
    // par celui qui la subit, ce qui en fait le pire genre de defaut.
    do { gameState.roomCode = generateRoomCode(); } while (rooms.has(gameState.roomCode));
    gameState.hostToken = randomUUID();
    gameState.isActive = true;
    gameState.creeA = Date.now();
    gameState.derniereActivite = gameState.creeA;
    rooms.set(gameState.roomCode, gameState);
    console.log(`✅ Salon ouvert : ${gameState.roomCode} (${rooms.size} au total)`);
    return gameState;
}

// Un salon vide ne s'annonce nulle part : sans ménage, il resterait en
// mémoire pour toujours. On laisse un délai de grâce — le temps qu'un hôte
// qui rafraîchit sa page revienne.
const GRACE_SALON_VIDE = parseInt(process.env.GRACE_SALON_VIDE, 10) || 10 * 60 * 1000;

// ⏳ Fermeture après inactivité, demandée par Adem le 5 déc. 2026 : dix minutes
// sur un podium sans « Rejouer » ni « Retour », vingt minutes dans un salon
// d'attente sans action de l'hôte ni nouvel arrivant. Une partie EN COURS
// n'est jamais concernée. Variables d'environnement pour les essais.
const INACTIF_PODIUM_MS = parseInt(process.env.INACTIF_PODIUM_MS, 10) || 10 * 60 * 1000;
const INACTIF_SALON_MS = parseInt(process.env.INACTIF_SALON_MS, 10) || 20 * 60 * 1000;

// Ferme un salon en prévenant ceux qui y sont, comme le bouton de l'hôte.
function congedierSalon(gameState, payload) {
    diffuser(gameState, 'game-deactivated', payload);
    for (const s of [...(io.sockets.adapter.rooms.get(gameState.roomCode) || [])]) {
        const sock = io.sockets.sockets.get(s);
        if (!sock) continue;
        sock.leave(gameState.roomCode);
        if (sock.data.roomCode === gameState.roomCode) sock.data.roomCode = null;
    }
    fermerRoom(gameState);
}

setInterval(() => {
    const maintenant = Date.now();
    for (const r of [...rooms.values()]) {
        // Une partie dont plus personne n'est connecté est abandonnée, même si
        // ses joueurs restent inscrits en attendant un retour.
        //
        // ⚠️ Le bot est écarté du compte : il n'a pas de socket, donc pas de
        // `disconnectedAt`, et il faisait échouer les DEUX tests ci-dessous à
        // lui tout seul. Un salon ne contenant plus que lui ne se fermait
        // jamais.
        const joueurs = humainsDuSalon(r);
        const desert = joueurs.length === 0 ||
            joueurs.every(p => p.disconnectedAt && maintenant - p.disconnectedAt > GRACE_SALON_VIDE);

        // ⏳ L'INACTIVITÉ — un onglet oublié ouvert garde sa socket, donc le
        // test « désert » ci-dessous ne le voit jamais : sans ceci, un salon ou
        // un podium laissé là sur un PC restait ouvert indéfiniment.
        // Filet pour une fin de partie qui ne passerait pas par
        // `recordFinishedGame` : on voit la partie retomber à l'arrêt.
        if (r.inProgress) r._enJeu = true;
        else if (r._enJeu) { r._enJeu = false; if (!r.podiumDepuis) r.podiumDepuis = maintenant; }
        if (!r.inProgress) {
            if (r.podiumDepuis && maintenant - r.podiumDepuis > INACTIF_PODIUM_MS) {
                console.log(`🧹 Salon ${r.roomCode} : podium sans suite depuis ${Math.round(INACTIF_PODIUM_MS / 60000)} min — fermé`);
                congedierSalon(r, { raison: 'inactivite' });
                continue;
            }
            if (!r.podiumDepuis && maintenant - (r.derniereActivite || r.creeA || maintenant) > INACTIF_SALON_MS) {
                console.log(`🧹 Salon ${r.roomCode} : aucune activité depuis ${Math.round(INACTIF_SALON_MS / 60000)} min — fermé`);
                congedierSalon(r, { raison: 'inactivite' });
                continue;
            }
        }

        if (!desert) { r.videDepuis = null; continue; }
        if (!r.videDepuis) { r.videDepuis = maintenant; continue; }
        if (maintenant - r.videDepuis > GRACE_SALON_VIDE) {
            console.log(`🧹 Salon ${r.roomCode} sans personne depuis 10 min — fermé`);
            fermerRoom(r);
        }
    }
}, Math.min(60 * 1000, Math.max(1000, GRACE_SALON_VIDE)));

function fermerRoom(gameState) {
    if (!gameState) return;
    // Les minuteries d'une partie fermée continueraient de tourner dans le vide
    for (const t of ['rivalryTiebreakerTimeout', 'rivalryRevealTimeout',
                     'rivalryEndGameTimeout', 'autoModeTimeout']) {
        if (gameState[t]) clearTimeout(gameState[t]);
    }
    if (gameState.bombanime && gameState.bombanime.turnTimeout) clearTimeout(gameState.bombanime.turnTimeout);
    if (gameState.bombanime && gameState.bombanime.mecheTimeout) clearTimeout(gameState.bombanime.mecheTimeout);
    // Rush en porte une par joueur, plus celle de fin de manche
    if (gameState.rush) {
        if (gameState.rush.timeoutFin) clearTimeout(gameState.rush.timeoutFin);
        for (const t of gameState.rush.timeoutsPerso.values()) clearTimeout(t);
    }
    // Ascension en porte une par grimpeur, et chacune en arme une autre en
    // finissant : sans cette coupure, un salon fermé continuait de gravir sa
    // tour jusqu'au sommet — dix minutes d'état retenu pour personne.
    // « resetAscensionState » éteint les minuteries et rabat le drapeau qui
    // relance la chaîne.
    if (gameState.ascension && gameState.ascension.active) {
        ascension.resetAscensionState(gameState);
    }
    // Même raison pour Collect : ses minuteries de tour et de duel tourneraient
    // sinon pour un salon que plus personne ne regarde.
    collect.reinitialiser(gameState);
    // Codanime arme une minuterie par carte révélée : un salon fermé
    // continuerait sinon à retourner sa salve pour personne.
    if (gameState.codanime) codanime.arreter(gameState);
    // Rumble arme le défi suivant tout seul : même raison.
    if (gameState.rumble) { rumble._interne.couper(gameState); gameState.rumble.active = false; }
    rooms.delete(gameState.roomCode);
    console.log(`❌ Salon fermé : ${gameState.roomCode} (${rooms.size} restant(s))`);
}

function etatNeuf() {
    return {
    // Ces sept-là étaient des variables de module. Elles décrivent pourtant une
    // partie précise : à plusieurs rooms, elles se seraient marché dessus.
    winnerScreenData: null,     // l'écran de victoire à rejouer pour qui arrive après
    lastGlobalWinner: null,     // le vainqueur de la partie précédente, pour son liseré
    chatActif: true,            // 💬 réglage « Chat » du salon (tous les modes), oui par défaut
    spectateurs: new Map(),     // 👁 socketId → { playerId, username } : ils regardent une partie en cours
    pendingJoins: new Set(),    // jointures en cours, contre les doubles arrivées
    lastStatsUpdate: 0,         // limitation du débit des stats en direct
    pendingStatsUpdate: false,
    lastRefreshPlayersTime: 0,  // délai entre deux rafraîchissements de la liste

    isActive: false,
    inProgress: false,
    currentGameId: null,
    currentQuestionIndex: 0,
    currentQuestion: null,
    players: new Map(),
    questionStartTime: null,
    answers: new Map(),
    gameStartTime: null,
    showResults: false,
    lastQuestionResults: null,

    recentSeries: [],

    mode: 'lives',
    lives: 3,
    questionTime: 10,
    answersCount: 4,
    questionsCount: 20,
    usedQuestionIds: [],
    speedBonus: true, // 🆕 Bonus rapidité (500 pts au plus rapide en mode points)
    bonusEnabled: true, // 🎮 Bonus activés (jauge combo, bonus, défis)

    // 🔐 LES INVITÉS SONT-ILS ADMIS DANS CE SALON ?
    //
    // Posé à VRAI : par défaut, on entre sans compte. C'est un choix de
    // produit, et il se change ICI, d'un mot — aucune autre ligne du projet
    // ne dépend de sa valeur.
    //
    // ⚠️ IL ÉTAIT À FAUX, ET C'ÉTAIT LE MAUVAIS DÉFAUT POUR CE JEU. Le public
    // visé est celui d'un streamer qui jette un code en direct : la moitié
    // des arrivants n'a pas de compte, et une porte fermée les renvoyait sur
    // un refus au moment précis où l'émission attend qu'ils entrent. L'hôte
    // qui veut une partie « entre inscrits » peut toujours fermer d'un clic ;
    // celui qui veut simplement remplir son salon n'a plus rien à faire —
    // et c'est lui, le cas courant.
    //
    // ⚠️ Son intérêt arrive avec le CLASSEMENT : un hôte voudra une partie où
    // tout le monde compte. Aujourd'hui un invité ne gagne rien, donc il ne
    // coûte rien aux inscrits — le réglage protège surtout l'intention de
    // l'hôte, pas l'équité.
    //
    // ⚠️ ET CE RÉGLAGE NE CHASSE PERSONNE. Les invités déjà entrés restent,
    // quoi qu'on en fasse ensuite — sinon un hôte viderait son salon d'un
    // clic, sans rien pour annuler. Voir le contrôle dans `join-lobby`.
    invitesAutorises: true,

    // 🌐 SALON PUBLIC (19 déc. 2026) — listé sur la page « Parties publiques »
    // tant que sa partie n'a pas commencé. Privé par défaut : un salon ne
    // s'affiche jamais chez des inconnus sans que l'hôte l'ait choisi.
    // Le code reste la seule clef d'entrée : être listé ne donne aucun droit.
    public: false,

    liveAnswers: new Map(),

    // Tiebreaker
    isTiebreaker: false,
    tiebreakerPlayers: [],
    isRivalryTiebreaker: false, // 🆕 Tiebreaker en mode Rivalité
    rivalryTiebreakerTimeout: null, // 🆕 Timeout pour le tiebreaker rivalry
    rivalryRevealTimeout: null, // 🆕 Timeout pour révéler les réponses du tiebreaker
    rivalryEndGameTimeout: null, // 🔥 Timeout pour endGameRivalryPoints (5s delay)

    difficultyMode: 'croissante',
    lastDifficulty: null,

    autoMode: false,
    autoModeTimeout: null,
    
    initialPlayerCount: 0, // Nombre de joueurs au début de la partie

    serieFilter: 'overall',
    noSpoil: false, // 🚫 Filtre anti-spoil (exclure les questions spoil)

    playerBonuses: new Map(),
    
    // 🆕 Mode Rivalité
    lobbyMode: 'classic', // 'classic' | 'rivalry' | 'bombanime'
    roomCode: null,       // 🔑 code du salon ouvert (phase 2 : cle de la Map des rooms)
    // Tiré à l'ouverture du salon et connu du seul créateur : c'est lui qui
    // distingue l'hôte de n'importe quel visiteur sur les routes /admin.
    hostToken: null,
    // Qui a ouvert le salon. Le jeton dit qu on EST l hote, il ne dit pas QUI.
    // Le panneau veut un nom : le client le donne en ouvrant, et on le
    // résout dans `players` au moment de l afficher — un pseudo peut avoir
    // changé, et l hôte peut être parti.
    hostPlayerId: null,
    // ⚠️ CINQ CAMPS AU PLUS, et le nombre n est PAS un réglage : il émerge de
    // ce que l hôte assigne. Un camp « configuré mais vide » ne peut donc pas
    // exister, ni un joueur sans camp — deux cas qu il aurait fallu traiter
    // avec un curseur « nombre d équipes ».
    //
    // Les cinq couleurs vivent dans le CSS. A et B sont exactement celles
    // d aujourd hui : une partie à deux camps ne bouge pas d un pixel.
    teamNames: { 1: 'Team A', 2: 'Team B', 3: 'Team C', 4: 'Team D', 5: 'Team E' },
    teamCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    // ⚠️ VIDE au départ, et non les cinq à zéro : `updateTeamScores` n y met
    // que les camps qui participent. Un salon neuf ne doit annoncer aucun
    // camp, sinon cinq lignes à zéro apparaissent avant que quiconque ait
    // choisi quoi que ce soit.
    teamScores: {}, // Vies restantes ou points totaux par camp EN JEU
    // L ordre dans lequel les camps sont tombés, en mode Vies. Le premier
    // éliminé est dernier au classement. Voir `campEliminé()`.
    campsElimines: [],
    
    // 🆕 Système de défis
    activeChallenges: [],           // Les 3 défis de la partie actuelle
    playerChallenges: new Map(),     // Progression des défis par joueur
    
    // ============================================
    // 💣 BOMBANIME - État du mode
    // ============================================
    // 🏔️ Ascension : sa fabrique vit dans son module, l'état est isolé par salon
    ascension: ascension.createAscensionState(),

    // 🎴 Collect : même principe, un jeu de cartes par salon
    collect: collect.etatNeuf(),

    // ✅❌ Choice : les vrai/faux à deux bords
    choice: choixVF.etatNeuf(),

    // 🕵️ Codanime : la grille de portraits et ses deux espions
    codanime: codanimeMoteur.etatNeuf(),

    // 🌊 Dive : « plus la reponse est rare, plus on descend ».
    //
    // ⚠️ `brulees` EST A L ECHELLE DU SALON, pas de la question, et c est le
    // seul etat du mode qui ne se remet pas a zero entre deux questions. Une
    // reponse donnee une fois est morte pour toute la partie : Zoro cite sur
    // « un perso de One Piece » ne comptera plus sur « un epeiste ». Les
    // questions etant toutes differentes, le recoupement reste rare — c est
    // voulu, c est du sel et non la regle centrale.
    //
    // ⚠️ La regle centrale, c est le PARTAGE : au sein d une meme question,
    // ceux qui donnent la meme reponse se divisent les metres. D ou
    // `reponses`, qui groupe par cle normalisee et n est vide qu entre deux
    // questions. On ne peut donc pas resoudre une question avant que tout le
    // monde ait repondu ou que le souffle soit tombe.
    // L etat neuf vient du moteur, comme pour Choice et Codanime : les
    // champs sont decrits la-bas, aupres du code qui s en sert.
    dive: diveMoteur.etatNeuf(),

    // ⚔️ Clash. Chacun sa suite de duels, comme Dive en mêlée : tout ce qui
    // bouge est rangé par joueur dans `clash.joueurs`.
    clash: clashMoteur.etatNeuf(),

    // 闘 Rumble : réglages et partie, décrits dans le moteur.
    rumble: rumbleMoteur.etatNeuf(),

    rush: {
        active: false,
        duree: RUSH_CONFIG.DUREE_DEFAUT,          // secondes de jeu
        tempsParPerso: RUSH_CONFIG.PERSO_DEFAUT,  // 0 = pas de limite par portrait
        filtre: 'overall',                        // cle dans RUSH_FILTRES
        multiplicateur: false,                    // par defaut non : le mode reste une pure course a la serie
        // Les jokers : OUI par defaut. Reglage eteint, ils ne sont pas
        // seulement inutilisables — ils ne s affichent pas du tout.
        jokers: true,
        sequencePartagee: true,                   // meme ordre pour tous, sinon le classement ne compare rien
        // 🎵 Le contenu : des portraits (le Rush de toujours) ou des extraits
        // d openings. `opType` ne sert qu au second : OP, ED ou tout.
        contenu: 'portraits',
        // 🟪 Le rendu du portrait : 'normal' ou 'pixel' (13 déc. 2026). En pixel
        // le portrait arrive en gros blocs qui s affinent sur la limite ; le
        // contenu est alors forcé à « portraits » (des sons pixelisés n ont
        // pas de sens).
        rendu: 'normal',
        opType: rushOpening.TYPE_DEFAUT,
        tempsSon: rushOpening.LIMITE_DEFAUT,       // « Timer son » : secondes par extrait, 5 à 20
        sequence: [],                             // les portraits de la manche, dans l ordre
        sequencesJoueur: new Map(),               // Map<playerId, string[]> quand chacun a la sienne
        joueurs: new Map(),                       // Map<playerId, {curseur, serie, score, record, trouves, rates}>
        finA: null,                               // horodatage de fin de manche
        timeoutFin: null,
        timeoutsPerso: new Map(),                 // Map<playerId, Timeout> pour la limite par portrait
        dejaVus: [],                              // portraits deja servis dans ce salon
    },
    bombanime: {
        active: false,              // Mode BombAnime actif
        serie: 'Manganime',         // Série sélectionnée — Manganime par défaut depuis le 9 déc. 2026
        timer: 8,                   // Timer par défaut (secondes)
        // La mèche : 'tour' remet le minuteur à zéro à chaque réponse (ce qui
        // se fait depuis toujours), 'continue' laisse UNE mèche brûler pour
        // toute la manche et exploser sur celui qui la tient.
        meche: 'tour',
        // La meche se consume-t-elle A L ECRAN ? Oui par defaut, comme depuis
        // toujours. Non, elle reste pleine : la bombe part sans prevenir.
        mecheVisuelle: true,
        mecheB: 3.5,                // secondes de mèche par joueur, en continue
        mecheFin: null,             // quand elle part (timestamp)
        mecheTotal: 0,              // ce qui a été tiré, pour dessiner la mèche
        mecheTimeout: null,         // ⚠️ SÉPARÉ de turnTimeout : ce dernier est
                                    // annulé à chaque tour, la mèche ne doit pas
                                    // l être — c est tout l intérêt du mode
        lives: 2,                   // Vies par joueur
        // ⌨️ LE CORRECTEUR — une lettre de tolérance sur ce qui est tapé.
        // OUI par défaut, parce que c'est le comportement de toujours : il
        // rattrape 85 % des fautes de frappe. Éteint, il faut écrire juste.
        // Ce qu'il rattrape et ce qu'il refuse : `bombCorrigerUneLettre`.
        correcteur: true,
        // 🔤 SHIRITORI (24 dec. 2026, banc /prototypes/bomb-shiritori) : le perso
        // doit commencer par la DERNIERE lettre du precedent. Non par defaut.
        // `lettreImposee` vaut null quand la lettre est libre : debut de manche,
        // apres une explosion, ou quand plus AUCUN perso de la serie ne commence
        // par elle (une lettre rare reste imposee tant qu il en reste un).
        shiritori: false,
        lettreImposee: null,
        lettreDe: null,             // le playerId dont la bulle porte la lettre
        playersOrder: [],           // Ordre des joueurs (playerIds) dans le cercle
        ordre: 'horaire',           // 'horaire' ou 'aleatoire' — voir prochainAuHasard()
        tourJoues: [],              // qui a déjà reçu la bombe dans le tour en cours
        currentPlayerIndex: 0,      // Index du joueur actuel dans playersOrder
        currentPlayerId: null,// PlayerId du joueur qui doit jouer
        usedNames: new Set(),       // Noms déjà utilisés dans la partie
        // ⚠️ COMBIEN DE PERSONNAGES, et surtout pas « usedNames.size ».
        // Citer « Goku » bloque aussi Son Goku, Songoku et Kakarot : le Set
        // en gagne quatre d un coup, et l écran de fin annonçait quatre
        // personnages pour un. Le surcompte vaut 28 % sur l ensemble de la
        // banque, et il ne vient pas que des groupes d alias — la règle du
        // MOT ENTIER relie « Mihawk » à « Dracule Mihawk » sans qu aucune
        // entrée ne le dise. Ici on compte les noms ACCEPTÉS : un nom n est
        // accepté que s il n était pas déjà bloqué, donc chaque acceptation
        // vaut exactement un personnage neuf. Exact par construction, et
        // sans rien à tenir à jour quand la banque change.
        persosTrouves: 0,
        playerAlphabets: new Map(), // Map<playerId, Set<lettre>> - Lettres collectées par joueur
        // Les lettres DEMANDÉES cette manche : vingt et une tirées sur les
        // vingt-six, renouvelées à chaque départ. Vide hors partie.
        lettresAlphabet: [],
        // ── Le perso caché ──
        // ⚠️ `persoCache` porte le NOM EN CLAIR et ne doit jamais partir tel
        // quel : tout ce qui sort passe par `persoCachePublic()`.
        persoCache: null,
        // Les POSITIONS revelees, dans l ordre ou elles sont tombees.
        // Un simple compte ne suffit plus : les lettres sortent au hasard.
        persoCacheRevelees: [],
        persoCacheReponses: 0,      // réponses de la table depuis le départ
        persoCacheTrouvePar: null,  // playerId, une fois trouvé
        playerLastAnswers: new Map(), // Map<playerId, string> - Dernière réponse de chaque joueur
        turnTimeout: null,          // Timeout du tour actuel
        turnId: 0,                  // Identifiant unique du tour (pour éviter race conditions)
        turnStartTime: null,        // Timestamp du début du tour
        lastValidName: null,        // Dernier nom validé
        bombDirection: 1,           // 1 = sens horaire, -1 = anti-horaire
        isPaused: false,            // Pause entre les tours
        eliminatedPlayers: [],      // Joueurs éliminés (pour affichage)
        // 🎯 DÉFIS BOMBANIME
        challenges: [],             // Les 2 défis [{id, letter, target, reward, name, description}]
        playerChallenges: new Map(), // Map<playerId, {challenges: {id: {progress, target, completed}}, lettersGiven: Map}>
        playerBonuses: new Map()    // Map<playerId, {freeCharacter: 0, extraLife: 0}>
        },
    };
}

// ============================================
// 🆕 HELPER - BROADCAST LOBBY UPDATE
// ============================================

// ⚠️ CINQ CAMPS AU PLUS. Au-delà, un camp n a plus assez de monde pour
// vouloir dire quelque chose, et le menu de choix devient illisible.
const CAMPS_MAX = 5;
const TOUS_LES_CAMPS = [1, 2, 3, 4, 5];

// Les camps qui ont AU MOINS UN joueur. C est la seule définition d un camp
// qui existe : il n y a pas de liste de camps déclarés quelque part.
function campsEnJeu(gameState) {
    const vus = new Set();
    for (const p of gameState.players.values()) {
        if (p.team) vus.add(p.team);
    }
    return TOUS_LES_CAMPS.filter(c => vus.has(c));
}

function updateTeamCounts(gameState) {
    const c = {};
    for (const n of TOUS_LES_CAMPS) c[n] = 0;
    for (const player of gameState.players.values()) {
        if (c[player.team] !== undefined) c[player.team]++;
    }
    gameState.teamCounts = c;
}

// 🆕 Calculer les scores d'équipe (vies restantes ou points totaux)
// Camp le moins peuplé, tiré au sort en cas d'égalité pour ne pas
// remplir toujours le même en premier.
//
// ⚠️ On choisit parmi les camps DÉJÀ EN JEU, jamais parmi les cinq. Un
// arrivant ne doit pas créer un camp C dans une partie qui en a deux : le
// nombre de camps appartient à l hôte, pas au hasard des arrivées.
function campLeMoinsFourni(gameState) {
    updateTeamCounts(gameState);

    // ⚠️ TOUJOURS A ET B, plus les camps que l hôte a créés.
    //
    // Se limiter aux camps « en jeu » se mordait la queue : le premier
    // arrivant crée un camp, qui devient aussitôt le seul candidat, et tout
    // le monde s y entasse. Mesuré — six joueurs dans le même camp.
    //
    // Les deux premiers sont donc toujours offerts, ce qui fait que le salon
    // se remplit en deux camps comme avant. Les suivants n apparaissent que
    // si l hôte y a mis quelqu un : un arrivant ne crée jamais un camp C.
    const ouverts = new Set([1, 2]);
    for (const c of campsEnJeu(gameState)) ouverts.add(c);
    const candidats = TOUS_LES_CAMPS.filter(c => ouverts.has(c));
    let mini = Infinity;
    for (const c of candidats) mini = Math.min(mini, gameState.teamCounts[c] || 0);
    const exaequo = candidats.filter(c => (gameState.teamCounts[c] || 0) === mini);
    return exaequo[Math.floor(Math.random() * exaequo.length)];
}

function updateTeamScores(gameState) {
    // ⚠️ SEULS LES CAMPS QUI PARTICIPENT. Les cinq étaient initialisés d
    // office, si bien qu une partie à quatre camps affichait « Team E — 0 en
    // vie » : un camp qui n a jamais existé, présenté comme un perdant.
    //
    // Un camp existe dès qu il a un joueur, même éliminé — il garde donc sa
    // ligne à zéro jusqu à la fin, ce qui est juste : il a joué.
    gameState.teamScores = {};
    for (const n of campsEnJeu(gameState)) gameState.teamScores[n] = 0;

    for (const player of gameState.players.values()) {
        if (!player.team) continue;
        
        if (gameState.mode === 'lives') {
            // 🆕 Compter les joueurs encore en vie (lives > 0)
            if (player.lives > 0) {
                gameState.teamScores[player.team] += 1;
            }
        } else {
            // Additionner les points
            gameState.teamScores[player.team] += player.points || 0;
        }
    }
}

// 🆕 Vérifier si une équipe a gagné (mode rivalité)
function checkRivalryWinner(gameState) {
    if (gameState.lobbyMode !== 'rivalry') return null;
    
    updateTeamScores(gameState);
    
    if (gameState.mode === 'lives') {
        // ⚠️ LE DERNIER CAMP DEBOUT, et plus « l autre est à zéro ».
        //
        // À deux camps la règle d avant disait la même chose ; à trois elle
        // n avait plus de sens — un camp qui tombe laisse deux adversaires
        // qui doivent continuer à s affronter.
        const enJeu = campsEnJeu(gameState);
        const debout = enJeu.filter(c => gameState.teamScores[c] > 0);

        // On note les camps qui viennent de tomber, dans l ordre : c est ce
        // qui fera le classement final.
        noterCampsTombes(gameState, enJeu, debout);

        if (debout.length === 1) return debout[0];
        // ⚠️ Zéro camp debout ne devrait pas arriver : quand tous les joueurs
        // vivants ont une seule vie et que personne ne répond juste, la règle
        // `allWillLose` leur épargne à tous la perte. On garde le cas par
        // sécurité, il rend l égalité générale d avant.
        if (debout.length === 0 && enJeu.length > 0) return 'draw';
    }
    // En mode points : pas de victoire anticipée, on continue jusqu'à la fin

    return null;
}

// ⚠️ L ORDRE D ÉLIMINATION, qui EST le classement en mode Vies. Le premier
// camp tombé est dernier.
//
// Plusieurs camps peuvent tomber sur LA MÊME question. On les départage
// alors sur ce qu ils avaient AVANT elle — total de vies d abord, puis
// nombre de joueurs vivants, puis au hasard. Les comparer après n aurait
// rien donné : ils sont tous à zéro.
function noterCampsTombes(gameState, enJeu, debout) {
    const dejaNotes = new Set(gameState.campsElimines.map(e => e.camp));
    const tombes = enJeu.filter(c => !debout.includes(c) && !dejaNotes.has(c));
    if (!tombes.length) return;

    const avant = gameState.campsAvantQuestion || {};
    tombes.sort((a, b) => {
        const va = avant[a] || { vies: 0, joueurs: 0 };
        const vb = avant[b] || { vies: 0, joueurs: 0 };
        if (vb.vies !== va.vies) return vb.vies - va.vies;
        if (vb.joueurs !== va.joueurs) return vb.joueurs - va.joueurs;
        return Math.random() < 0.5 ? -1 : 1;
    });
    // Le mieux placé des tombés est noté EN DERNIER : `campsElimines` se lit
    // du premier tombé au dernier, et le classement final le renverse.
    for (const c of tombes.reverse()) {
        gameState.campsElimines.push({ camp: c, quand: Date.now() });
    }
}

// Photographie de chaque camp AVANT qu une question ne soit corrigée.
// ⚠️ À appeler avant d entamer les pertes de vies, sinon la photo est prise
// après le coup et ne sert plus à départager.
function photographierCamps(gameState) {
    const photo = {};
    for (const c of TOUS_LES_CAMPS) photo[c] = { vies: 0, joueurs: 0 };
    for (const p of gameState.players.values()) {
        if (!p.team || !photo[p.team]) continue;
        if ((p.lives || 0) > 0) {
            photo[p.team].vies += p.lives;
            photo[p.team].joueurs++;
        }
    }
    gameState.campsAvantQuestion = photo;
}

// Le classement des camps en mode Vies : le survivant d abord, puis les
// éliminés du plus récent au plus ancien.
function classementCampsVies(gameState) {
    const tombes = gameState.campsElimines.map(e => e.camp);
    const debout = campsEnJeu(gameState).filter(c => !tombes.includes(c));
    return debout.concat(tombes.slice().reverse());
}

// ⚠️ LE CLASSEMENT DES CAMPS EN MODE POINTS, et sa règle de départage.
//
// Deux camps à égalité AILLEURS QU EN TÊTE ne déclenchent pas de question :
// on tranche sur ce qui s est déjà passé. Le camp dont le MEILLEUR joueur a
// le plus de points passe devant ; à égalité on descend au deuxième joueur,
// puis au troisième, et ainsi de suite.
//
// Une égalité en TÊTE, elle, se joue — voir le départage.
function classementCampsPoints(gameState) {
    const parCamp = {};
    for (const c of TOUS_LES_CAMPS) parCamp[c] = [];
    for (const p of gameState.players.values()) {
        if (parCamp[p.team]) parCamp[p.team].push(p.points || 0);
    }
    // Chaque camp présente ses joueurs du meilleur au moins bon : c est dans
    // cet ordre qu on les compare un à un.
    for (const c of TOUS_LES_CAMPS) parCamp[c].sort((a, b) => b - a);

    return campsEnJeu(gameState).slice().sort((a, b) => {
        const sa = gameState.teamScores[a] || 0;
        const sb = gameState.teamScores[b] || 0;
        if (sb !== sa) return sb - sa;

        const ja = parCamp[a], jb = parCamp[b];
        const n = Math.max(ja.length, jb.length);
        for (let i = 0; i < n; i++) {
            const va = ja[i] || 0, vb = jb[i] || 0;
            if (vb !== va) return vb - va;
        }
        // Rigoureusement identiques jusqu au dernier joueur : ex æquo, et
        // l ordre des lettres tranche plutôt que le hasard — au moins il est
        // stable d un affichage à l autre.
        return a - b;
    });
}

// Le classement, quel que soit le mode. C est ce que l écran de fin affiche.
function classementCamps(gameState) {
    return gameState.mode === 'lives'
        ? classementCampsVies(gameState)
        : classementCampsPoints(gameState);
}

// ════════════════════════════════════════════════════════════════
// 👤 Les comptes dont le jeton a DÉJÀ été vérifié, par playerId
// ════════════════════════════════════════════════════════════════
// ⚠️ EN MÉMOIRE DU PROCESSUS, comme les salons. Un recyclage du dyno l'oublie,
// et c'est sans conséquence : le client renvoie son jeton à chaque
// reconnexion de socket. Supabase tient la vérité ; cet ensemble n'est qu'un
// relevé de ce qui a déjà été vérifié, pour ne pas redemander un aller-retour
// à chaque jointure de salon.
//
// ⚠️ On n'y entre QUE par `identifier()`, c'est-à-dire après qu'un jeton a été
// validé par Supabase ET que son porteur correspond au playerId annoncé. Rien
// de ce qui vient du client n'y arrive directement.
const comptesVerifies = new Set();

// ⚠️ CETTE FONCTION NE DIT PAS « CETTE CONNEXION EST CE COMPTE ». Elle dit
// « cet identifiant a, un jour, prouve un compte sur ce processus ». C est
// une question sur un ID, pas sur un interlocuteur, et elle ne sert plus qu a
// une chose : savoir si l HOTE d un salon est inscrit.
//
// ⚠️ ELLE NE DOIT JAMAIS SERVIR DE PREUVE A L ENTREE. Le `playerId` vient du
// client, et les identifiants circulent : `lobby-update` les envoie a tout le
// salon. Posee a la porte, cette fonction laissait donc passer quiconque
// recopiait l identifiant d un inscrit — sans jeton, sans rien. Pire, ce
// faux inscrit touchait l xp de la partie, qui s ecrit SUR LE COMPTE de
// l identifiant annonce, pseudo compris. Pour l entree, c est
// `socketInscrite`.
function estUnCompte(playerId) {
    return !!playerId && comptesVerifies.has(playerId);
}

// 👤 LA PREUVE, ET ELLE TIENT A LA CONNEXION.
//
// `socket.data.compteId` n est pose qu une fois : dans le retour de
// `comptes.identifier`, c est-a-dire apres que Supabase a valide le jeton ET
// que son porteur a ete reconnu comme etant bien le `playerId` annonce. Rien
// venu du client ne l ecrit.
//
// ⚠️ ET ELLE S EFFACE A LA DECONNEXION (`compte-deconnecte`). C est tout le
// defaut qu on vient de corriger : un joueur deconnecte dans son onglet
// gardait son `playerId` de compte — volontairement, pour ne pas devenir
// quelqu un d autre en plein salon — et le serveur, lui, n avait aucune
// raison de l oublier. Il entrait donc dans un salon ferme aux invites, avec
// le losange des inscrits, alors que sa carte affichait « Profil local ».
function socketInscrite(socket, playerId) {
    return !!playerId && !!socket && !!socket.data && socket.data.compteId === playerId;
}

// 🔐 LA PORTE, EN UN SEUL ENDROIT.
//
// `invitesAutorises` dit ce que l'hôte VEUT ; cette fonction dit ce que le
// salon FAIT. Les deux divergent dans un cas, et c'est voulu : un hôte sans
// compte ne peut pas exiger un compte des autres — sans quoi il se
// verrouillerait hors de son propre salon à la première coupure de socket —
// donc sa porte reste ouverte quoi que dise le drapeau.
//
// ⚠️ C'EST ELLE QU'ON AFFICHE, et plus le drapeau brut. Montrer le drapeau
// faisait mentir l'interrupteur chez un hôte sans compte : éteint par défaut,
// il annonçait un salon restreint qui laissait pourtant tout le monde entrer,
// et une fois ouvert il ne se refermait plus — le serveur refusait de
// reproduire l'état même dans lequel il était né. Un interrupteur à sens
// unique, bloqué sur un état qu'il n'avait jamais vraiment eu.
//
// ⚠️ Elle se recalcule à chaque lecture, elle ne se range nulle part. Ce
// n'est pas pour un écran de connexion dans le salon : il n'y en a PAS —
// `.v2-home`, qui porte l'avatar et les boutons, s'efface dès qu'on est hôte
// d'un salon actif, et il faut fermer pour revenir se connecter. C'est pour
// la course du chargement : le navigateur présente son jeton par socket
// pendant que la page s'ouvre, et rien ne garantit qu'il soit vérifié avant
// le clic sur « créer un salon ». Rangée une fois pour toutes, la porte
// d'un inscrit pressé serait restée ouverte pour la vie du salon.
function porteOuverteAuxInvites(gameState) {
    return !!gameState.invitesAutorises || !estUnCompte(gameState.hostPlayerId);
}

// Le jeton vient d'être vérifié : on allume le losange partout où ce joueur
// figure déjà. ⚠️ Il PEUT figurer dans plusieurs salons à la fois — c'est le
// cas courant de qui enchaîne deux parties —, donc on les parcourt tous
// plutôt que de chercher « son » salon, qui n'existe pas toujours.
// ⚠️ `socketId` EST OBLIGATOIRE, et c est une correction de securite. La
// version d avant allumait le losange sur TOUTE entree portant ce
// `playerId`, dans tous les salons — y compris celle d un inconnu qui avait
// recopie l identifiant. On ne marque donc que l entree de la socket QUI
// VIENT DE PROUVER, et seulement celle-la.
function marquerCompte(playerId, socketId) {
    if (!playerId) return;
    comptesVerifies.add(playerId);
    if (!socketId) return;
    for (const gs of rooms.values()) {
        const p = gs.players.get(socketId);
        if (!p || p.playerId !== playerId || p.compte) continue;
        p.compte = true;
        // On ne rediffuse que les salons qui ont vraiment bougé : à cinquante
        // salons ouverts, une diffusion par connexion coûterait pour rien.
        broadcastLobbyUpdate(gs);
    }
}

// 🚪 LA DECONNEXION, COTE SERVEUR. Le navigateur revoque sa session Supabase
// de son cote ; sans ce message, le serveur gardait la preuve posee sur la
// socket et continuait de traiter l onglet comme un inscrit jusqu a sa
// fermeture.
//
// ⚠️ On ne touche PAS a `comptesVerifies` : ce compte existe toujours, c est
// seulement CETTE connexion qui ne le prouve plus. L effacer rouvrirait la
// porte d un salon dont l hote s est deconnecte ailleurs.
function oublierCompteDeLaSocket(socket) {
    if (!socket || !socket.data || !socket.data.compteId) return;
    socket.data.compteId = null;
    for (const gs of rooms.values()) {
        const p = gs.players.get(socket.id);
        if (!p || !p.compte) continue;
        p.compte = false;
        broadcastLobbyUpdate(gs);
    }
}

// ════════════════════════════════════════════════════════════════
// 🪑 LE JETON DE SIEGE
// ════════════════════════════════════════════════════════════════
// Reprendre sa place apres une coupure ne demandait qu un `playerId`. Or
// `playerId` N EST PAS UN SECRET : `broadcastLobbyUpdate` l envoie a TOUS
// les joueurs du salon, pour chacun d eux. N importe qui dans la partie le
// lisait dans la console, se reconnectait en l annoncant, et le serveur lui
// transferait le siege d un autre — score, vies, reponses — en sortant la
// victime de la table. Le code du salon, lui, s affiche a l ecran pendant un
// direct : il n ajoutait aucune difficulte.
//
// ⚠️ UN SECRET PAR SIEGE, pas par joueur ni par compte. Il est cree quand on
// entre dans un salon, il meurt avec l entree, et il ne vaut que la. Un
// secret de compte vole aurait tout ouvert ; celui-ci ne rend qu une place
// dans une partie qui se termine.
//
// ⚠️ AUCUN ALLER-RETOUR : c est un nombre tire sur place et compare sur
// place. La version naive — reverifier le jeton Supabase a chaque
// reconnexion — ajoutait deux cents millisecondes au milieu d une manche,
// pendant lesquelles le joueur voyait son ecran vide.
//
// ⚠️ ET IL NE VOYAGE JAMAIS DANS UNE DIFFUSION. Il part par `socket.emit`
// vers la seule socket concernee. Mis dans `lobby-update` par distraction,
// il aurait recree exactement le trou qu il ferme.
function nouveauJetonSiege() {
    return randomUUID();
}

// Le client renvoie ses jetons sous la forme `{ ABCD: '…', EFGH: '…' }` : il
// peut etre assis dans plusieurs salons a la fois, et c est le cas courant —
// un joueur qui quitte une partie y reste inscrit dix minutes.
//
// ⚠️ UNE ENTREE SANS JETON EST ACCEPTEE, et ce n est pas un trou. Les salons
// vivent en memoire : un deploiement les efface tous, donc toute entree creee
// apres cette mise en ligne en porte un. Le cas « sans jeton » ne couvre que
// les bots, qui ne se reconnectent jamais, et d eventuelles entrees d avant.
// Refuser ces cas-la aurait enferme des joueurs hors de leur propre partie
// pour fermer une porte qui n existe plus.
function siegeProuve(data, gameState, entree) {
    if (!entree || !entree.jetonSiege) return true;
    const sieges = data && data.sieges;
    if (!sieges || typeof sieges !== 'object') return false;
    return sieges[gameState.roomCode] === entree.jetonSiege;
}

function broadcastLobbyUpdate(gameState) {
    // Mettre à jour les compteurs d'équipe
    if (salonEnCamps(gameState)) {
        updateTeamCounts(gameState);
    }
    
    // 💣 Vérifier si le lobby BombAnime est plein
    const isBombanimeMode = gameState.lobbyMode === 'bombanime';
    const maxPlayers = plafondDuSalon(gameState);
    const isLobbyFull = gameState.players.size >= maxPlayers;
    
    diffuser(gameState, 'lobby-update', {
        playerCount: gameState.players.size,
        spectateurs: nbSpectateurs(gameState),
        chatActif: gameState.chatActif !== false,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        // Mode Rivalité
        lobbyMode: gameState.lobbyMode,
        teamNames: gameState.teamNames,
        teamCounts: gameState.teamCounts,
        // BombAnime - Lobby plein
        maxPlayers: maxPlayers,
        isLobbyFull: isLobbyFull,
        // 🤖 Ce mode accepte-t-il le Master ? ⚠️ LA REPONSE VIENT D ICI, pas
        // d une liste recopiee dans app.js : c est le serveur qui accepte ou
        // refuse la bascule, c est donc a lui de dire si le bouton a un sens.
        // Une liste cote client aurait propose le Master dans un mode ou
        // l evenement part dans le vide, sans un mot.
        masterPossible: masterPermis(gameState),
        // 🕵️ La composition de Codanime voyage AVEC la liste des joueurs.
        //
        // ⚠️ C'est le seul endroit où elle ne peut pas être périmée. Elle
        // vivait sur sa propre diffusion, qu'il fallait penser à appeler
        // depuis chaque chemin de départ — or un joueur qui ferme son onglet
        // reste SOIXANTE SECONDES dans la table (GRACE_LOBBY_MS), et c'est
        // un minuteur, pas un événement, qui le retire ensuite. Personne ne
        // rediffusait alors : le tiroir annonçait « 4 · 4 » dans un salon de
        // deux, et le bouton Démarrer restait allumé sur une partie
        // impossible. Ici, toute modification de la liste la remet à jour,
        // quelle qu'en soit la cause.
        codanimeEquipes: gameState.lobbyMode === 'codanime'
            ? codanime.vueDesEquipes(gameState) : null,
        // Liste des joueurs
        players: Array.from(gameState.players.values()).map(p => ({
            playerId: p.playerId,
            username: p.username,
            lives: p.lives,
            title: p.title || 'Novice courageux',
            avatarUrl: p.avatarUrl,
            team: p.team || null,
            // Le client en déduit l'état du réglage « Bot » : pas besoin
            // d'un second champ à tenir synchronisé.
            estBot: !!p.estBot,
            // 🤖 Et celui-ci dit lequel est LE MASTER. ⚠️ Sans lui, le
            // réglage se serait affiché « Oui » dès qu'un bot de mise au
            // point occupait une place, sur un Master qui n'est pas là.
            estMaster: !!p.estMaster,
            // 💠 Joueur inscrit : le client en tire le losange devant le pseudo.
            // ⚠️ C'est le SERVEUR qui le dit, et ce sera un jeton Supabase
            // vérifié — jamais une affirmation du client. Sans ça, une page
            // bricolée se décernerait le badge toute seule, et le signe ne
            // vaudrait plus rien. Vaut `false` partout tant que la connexion
            // n'est pas branchée.
            compte: !!p.compte,
            isLastGlobalWinner: p.playerId === gameState.lastGlobalWinner,
        }))
    });
}

// ============================================
// 🆕 SYSTÈME DE DÉFIS
// ============================================

const CHALLENGE_POOLS = {
    // Pool 50/50 - Facile
    '5050': [
        { id: 'speed3s', name: 'Éclair', description: 'Bonne réponse en moins de 3s', target: 1, type: 'speed' },
        { id: 'streak3', name: 'Précis', description: '3 bonnes réponses d\'affilée', target: 3, type: 'streak' },
        { id: 'total5', name: 'Quintuplé', description: '5 bonnes réponses', target: 5, type: 'total' }
    ],
    // Pool Joker - Moyen
    'reveal': [
        { id: 'first', name: 'Rapide', description: 'Etre le plus rapide à bien répondre', target: 1, type: 'first' },
        { id: 'streak5', name: 'Déchaîné', description: '5 bonnes réponses d\'affilée', target: 5, type: 'streak' },
        { id: 'hard', name: 'Téméraire', description: 'Bien répondre à une question Hard', target: 1, type: 'difficulty' }
    ],
    // Pool Bouclier/x2 - Difficile
    'shield': [
        { id: 'veryhard', name: 'Expert', description: 'Bien répondre à question VeryHard+', target: 1, type: 'difficulty' },
        { id: 'series7', name: 'Polyvalent', description: 'Bien répondre sur 7 séries différentes', target: 7, type: 'series' },
        { id: 'streak12', name: 'Légendaire', description: '12 bonnes réponses d\'affilée', target: 12, type: 'streak' }
    ]
};

// Générer les 3 défis pour une partie
function generateChallenges(gameState) {
    const challenges = [];
    
    // 1. Tirer un défi 50/50
    const pool5050 = CHALLENGE_POOLS['5050'];
    const challenge5050 = { ...pool5050[Math.floor(Math.random() * pool5050.length)], reward: '5050' };
    challenges.push(challenge5050);
    
    // 2. Tirer un défi Joker
    const poolReveal = CHALLENGE_POOLS['reveal'];
    const challengeReveal = { ...poolReveal[Math.floor(Math.random() * poolReveal.length)], reward: 'reveal' };
    challenges.push(challengeReveal);
    
    // 3. Tirer un défi Bouclier/x2 (avec restriction si filtre actif)
    let poolShield = [...CHALLENGE_POOLS['shield']];
    
    // Option A : Exclure series7 si filtre ≠ overall/mainstream
    if (gameState.serieFilter !== 'overall' && gameState.serieFilter !== 'mainstream') {
        poolShield = poolShield.filter(c => c.id !== 'series7');
    }
    
    const challengeShield = { ...poolShield[Math.floor(Math.random() * poolShield.length)], reward: gameState.mode === 'lives' ? 'shield' : 'doublex2' };
    challenges.push(challengeShield);
    
    console.log(`🎯 Défis générés: ${challenges.map(c => c.id).join(', ')}`);
    return challenges;
}

// Initialiser la progression des défis pour un joueur
function initPlayerChallenges(gameState, socketId) {
    const progress = {
        challenges: {},
        currentStreak: 0,
        seriesAnswered: new Set()
    };
    
    // Initialiser chaque défi actif
    gameState.activeChallenges.forEach(challenge => {
        progress.challenges[challenge.id] = {
            progress: 0,
            target: challenge.target,
            completed: false
        };
    });
    
    gameState.playerChallenges.set(socketId, progress);
}

// Vérifier et mettre à jour les défis après une réponse
function checkChallenges(gameState, socketId, answerData) {
    const playerProgress = gameState.playerChallenges.get(socketId);
    if (!playerProgress) return [];
    
    const { correct, responseTime, difficulty, series, isFirst } = answerData;
    const completedChallenges = [];
    
    // Mettre à jour le streak
    if (correct) {
        playerProgress.currentStreak++;
        if (series) {
            playerProgress.seriesAnswered.add(series);
        }
    } else {
        playerProgress.currentStreak = 0;
    }
    
    // Vérifier chaque défi actif
    gameState.activeChallenges.forEach(challenge => {
        const cp = playerProgress.challenges[challenge.id];
        if (!cp || cp.completed) return;
        
        let progressMade = false;
        
        switch (challenge.type) {
            case 'speed':
                // Bonne réponse en moins de 3s
                if (correct && responseTime < 3000) {
                    cp.progress = 1;
                    progressMade = true;
                }
                break;
                
            case 'streak':
                // X bonnes réponses d'affilée
                if (correct) {
                    cp.progress = playerProgress.currentStreak;
                    progressMade = true;
                } else {
                    cp.progress = 0; // Reset à 0 si mauvaise réponse
                }
                break;
                
            case 'total':
                // X bonnes réponses au total
                if (correct) {
                    cp.progress++;
                    progressMade = true;
                }
                break;
                
            case 'first':
                // Premier à bien répondre
                if (correct && isFirst) {
                    cp.progress = 1;
                    progressMade = true;
                }
                break;
                
            case 'difficulty':
                // Réussir une question de difficulté spécifique
                if (correct) {
                    if (challenge.id === 'hard' && difficulty === 'hard') {
                        cp.progress = 1;
                        progressMade = true;
                    } else if (challenge.id === 'veryhard' && (difficulty === 'veryhard' || difficulty === 'extreme')) {
                        cp.progress = 1;
                        progressMade = true;
                    }
                }
                break;
                
            case 'series':
                // Réussir sur X séries différentes
                if (correct) {
                    cp.progress = playerProgress.seriesAnswered.size;
                    progressMade = true;
                }
                break;
        }
        
        // Vérifier si défi complété
        if (progressMade && cp.progress >= cp.target && !cp.completed) {
            cp.completed = true;
            completedChallenges.push({
                challengeId: challenge.id,
                reward: challenge.reward
            });
            console.log(`🏆 Défi "${challenge.name}" complété par ${socketId} ! Récompense: ${challenge.reward}`);
        }
    });
    
    return completedChallenges;
}

// Obtenir l'état des défis pour un joueur (pour envoi au client)
function getPlayerChallengesState(gameState, socketId) {
    const playerProgress = gameState.playerChallenges.get(socketId);
    if (!playerProgress) return [];
    
    return gameState.activeChallenges.map(challenge => {
        const cp = playerProgress.challenges[challenge.id];
        return {
            id: challenge.id,
            name: challenge.name,
            description: challenge.description,
            reward: challenge.reward,
            progress: cp ? cp.progress : 0,
            target: challenge.target,
            completed: cp ? cp.completed : false,
            // C est ce drapeau-là qui grise le bouton, et lui seul : le
            // compteur partagé ne disait pas QUEL défi avait été dépensé.
            used: cp ? !!cp.used : false
        };
    });
}

const authenticatedUsers = new Map();

// ============================================
// Helpers
// ============================================

// 🆕 Vérifie si on doit appliquer le cooldown de série
function shouldApplySerieCooldown(gameState) {
    return gameState.serieFilter === 'overall' || gameState.serieFilter === 'mainstream';
}

// 🆕 Ajoute une série à l'historique récent (garde les 5 dernières)
function addToRecentSeries(gameState, serie) {
    if (!shouldApplySerieCooldown(gameState)) return;

    gameState.recentSeries.push(serie);
    if (gameState.recentSeries.length > 5) {
        gameState.recentSeries.shift(); // Retirer la plus ancienne
    }
    console.log(`📚 Séries récentes: [${gameState.recentSeries.join(', ')}]`);
}


function getDifficultyForQuestion(gameState, questionNumber) {
    if (gameState.difficultyMode === 'aleatoire') {
        // 🆕 MODE ALÉATOIRE PONDÉRÉ - sqrt des tailles de pool pour un entre-deux équilibré
        // Poids approximatifs basés sur les pools (recalculés dynamiquement serait mieux mais ça suffit)
        const difficultyWeights = {
            veryeasy: Math.sqrt(98),   // ~9.9
            easy: Math.sqrt(178),      // ~13.3
            medium: Math.sqrt(208),    // ~14.4
            hard: Math.sqrt(195),      // ~14.0
            veryhard: Math.sqrt(115),  // ~10.7
            extreme: Math.sqrt(10)     // ~3.2 → ~5%
        };
        // Résultat approx: veryeasy 15.1%, easy 20.3%, medium 22.0%, hard 21.4%, veryhard 16.3%, extreme ~5%
        
        const difficulties = Object.keys(difficultyWeights);
        
        // Filtrer pour éviter la dernière difficulté utilisée
        const available = gameState.lastDifficulty
            ? difficulties.filter(d => d !== gameState.lastDifficulty)
            : difficulties;
        
        // Tirage pondéré
        const totalWeight = available.reduce((sum, d) => sum + difficultyWeights[d], 0);
        let roll = Math.random() * totalWeight;
        let picked = available[0];
        for (const d of available) {
            roll -= difficultyWeights[d];
            if (roll <= 0) { picked = d; break; }
        }
        
        gameState.lastDifficulty = picked;
        return picked;
    }

    // MODE CROISSANTE (logique actuelle)
    if (gameState.mode === 'lives') {
        if (questionNumber <= 5) return 'veryeasy';
        if (questionNumber <= 12) return 'easy';
        if (questionNumber <= 25) return 'medium';
        if (questionNumber <= 35) return 'hard';
        if (questionNumber <= 45) return 'veryhard';
        return 'extreme';
    } else {
        const distribution = getQuestionDistribution(gameState.questionsCount);
        let cumulative = 0;
        const difficulties = ['veryeasy', 'easy', 'medium', 'hard', 'veryhard', 'extreme'];

        for (const diff of difficulties) {
            cumulative += distribution[diff];
            if (questionNumber <= cumulative) {
                return diff;
            }
        }
        return 'extreme';
    }
}

function getAlivePlayers(gameState) {
    return Array.from(gameState.players.values()).filter(p => p.lives > 0);
}



// 🧪 Page de travail : prototypes de mise en page de l'accueil
// Les pages de prototypes sont des pages de travail : elles n ont rien a faire
// sur le site public. Une seule garde suffit, montee avant toutes leurs routes.
app.use('/prototypes', (req, res, next) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    next();
});

app.get('/prototypes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes.html');
});

// 🖼️ Le Classique en manga : le banc, et ses questions. ⚠️ Les questions
// partent par CETTE route et jamais dans le fichier HTML : `src/html` est servi
// tel quel en production, la garde /prototypes ne couvre que les routes.
app.get('/prototypes/quiz-manga', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-quiz-manga.html');
});
app.get('/prototypes/quiz-manga/donnees', async (req, res) => {
    try {
        const { illustrer } = require('./quiz-illustrations');
        const toutes = (await db.getAllQuestions()).slice().sort(() => Math.random() - 0.5);
        const lot = [];
        const compte = { planches: 0, casting: 0, obscure: 0, divers: 0 };
        const quota = { planches: 14, casting: 20, obscure: 10, divers: 6 };
        for (const q of toutes) {
            const ill = illustrer(q, { tailleDistribution: 16 });
            // casting : la planche a des persos ; obscure : la jaquette seule ; divers : rien.
            const genre = ill.planches.length ? 'planches' : !ill.jaquette ? 'divers' : ill.distribution.length >= 6 ? 'casting' : 'obscure';
            if (compte[genre] >= quota[genre]) continue;
            compte[genre]++;
            const reponses = [1, 2, 3, 4, 5, 6].map((i) => q['answer' + i]).filter(Boolean);
            lot.push({ genre, texte: q.question, serie: q.serie, diff: q.difficulty, reponses, bon: (q.coanswer || 1) - 1, ill });
            if (lot.length >= 50) break;
        }
        res.json({ questions: lot });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 🔊 Clash : huit sons pour la carte qui casse quand on a vu juste.
// La boutique refaite : quatre pistes de DA sur les cinq rayons.
app.get('/prototypes/boutique', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique.html');
});
// Cinq boutiques completes en DA papier (A Catalogue … E Noren).
app.get('/prototypes/boutique-papier', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-papier.html');
});
app.get('/prototypes/boutique-carrousel', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-carrousel.html');
});
app.get('/prototypes/boutique-concepts', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-concepts.html');
});
// Une mise en page (affiche + mini carrousel), cinq themes.
app.get('/prototypes/boutique-affiches', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-affiches.html');
});
// 🏮 La Vitrine (17 dec. 2026) : une piece en grand, en situation, et un index
// typographique a cote. Branchee sur les vraies routes d achat et d equipement.
app.get('/prototypes/boutique-vitrine', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-vitrine.html');
});
// ✨ Clean & premium (22 dec. 2026) : trois pistes (Galerie, Ecrin, Bento), vrais articles, rien d achetable.
// 💬 Le chat en partie (23 dec. 2026) : cinq pistes sobres, en bas a droite, repliables.
app.get('/prototypes/chat', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-chat.html');
});
app.get('/prototypes/boutique-clean', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-clean.html');
});
// La meme page, sans apercu : une grille geante sous les intercalaires.
app.get('/prototypes/boutique-grille', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutique-affiches.html');
});
// 💣 Les peaux de bombe : l etat des lieux et les candidates, cote a cote,
// avec le MEME balisage que la boutique — ce qui est retenu se recopie.
// 🎖️ Les titres candidats : on coche, on copie la selection (18 dec. 2026).
app.get('/prototypes/titres-candidats', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-titres-candidats.html');
});
app.get('/prototypes/cartes-rarete', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-cartes-rarete.html');
});
// 🫧 Les bulles de BombAnime, visibles par tous, et l effet de frappe (18 dec. 2026).
// 🃏 Cartes de collection : huit DA de cartes premium et un booster.
app.get('/prototypes/cartes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-cartes.html');
});
// 📒 Le classeur de la collection : classeur a pochettes, sets, vitrine.
app.get('/prototypes/classeur', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-classeur.html');
});
// 🌐 Salons publics : ou choisir prive / public sur l accueil, et ou vit « Partie rapide ».
app.get('/prototypes/salons-publics', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salons-publics.html');
});
// Banc du compteur « x salons ouverts » et du bouton d'actualisation (20 déc. 2026).
// Banc du compteur de spectateurs : l étiquette noire et son animation d incrément (20 déc. 2026).
app.get('/prototypes/spect-compteur', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-spect-compteur.html');
});
app.get('/prototypes/salons-compteur', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salons-compteur.html');
});
// Banc du pavé « Créer salon », dans l'esprit des mots décalés de Trouver (20 déc. 2026).
app.get('/prototypes/creer-salon', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-creer-salon.html');
});
// Banc de l'attente sur les boutons (rejoindre, démarrer) — 21 déc. 2026.
app.get('/prototypes/chargement', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-chargement.html');
});
// Banc des transitions de page, légères (21 déc. 2026) : la coupe actuelle lague.
app.get('/prototypes/transitions', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-transitions.html');
});
// Banc de l'écran de chargement au rechargement de la page (21 déc. 2026).
app.get('/prototypes/ecran-chargement', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ecran-chargement.html');
});
// Banc des kanji des pavés de l'accueil, incrustés en grand (20 déc. 2026).
app.get('/prototypes/kanji-paves', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-kanji-paves.html');
});
// Banc des cartes de salon : place du nom du mode et du sceau de porte (20 déc. 2026).
app.get('/prototypes/salons-cartes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salons-cartes.html');
});
app.get('/prototypes/bomb-syllabe', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-syllabe.html');
});
// La vraie banque d'une série, pour tirer des syllabes jouables au banc.
app.get('/prototypes/bomb-syllabe/noms', (req, res) => {
    res.json(BOMBANIME_CHARACTERS[req.query.serie] || []);
});
app.get('/prototypes/bomb-lettre', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-lettre.html');
});
app.get('/prototypes/bomb-bandeau', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-bandeau.html');
});
app.get('/prototypes/rumble-haut', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rumble-haut.html');
});

app.get('/prototypes/bomb-shiritori', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-shiritori.html');
});
app.get('/prototypes/bomb-bulles', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-bulles.html');
});
// 🎄 Noel : cinq bombes, cinq bulles, des titres.
app.get('/prototypes/noel', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-noel.html');
});
// 🎁 Le cadeau de Noel, cliquable : le vrai accueil, isole (voir le fragment). Rien n est envoye.
app.get('/prototypes/cadeau', (req, res) => {
    const lire = (f) => fs.readFileSync(__dirname + '/src/html/' + f, 'utf8');
    res.type('html').send(lire('home.html').replace('<head>', () => '<head>' + lire('prototypes-cadeau.html')));
});
app.get('/prototypes/bombes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bombes.html');
});

app.get('/prototypes/clash-casse', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-clash-casse.html');
});

// 💥 Clash : sept façons de marquer le clic sur une carte, chacune avec son son.
app.get('/prototypes/clash-clic', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-clash-clic.html');
});

// 帰 Le perso du mot d'accueil « Bon retour » : dix découpes, six poses,
// et les fonds de l'accueil en illustration de fond.
app.get('/prototypes/retour-perso', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-retour-perso.html');
});

// Le drapeau de signalement : six poses sur le vrai panneau de question.
// 🧪 Le banc de la connexion : il ne dessine rien, il dit QUEL maillon casse.
app.get('/prototypes/connexion', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-connexion.html');
});

// 🃏 La carte du joueur, au survol d un pseudo en salon : six peaux, les
// memes donnees. ⚠️ Elle charge `/niveaux.js` pour en deduire le niveau et
// le rang exactement comme l accueil — une carte qui recalculerait la courbe
// de son cote finirait par annoncer un autre rang que le profil.
app.get('/prototypes/carte-joueur', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-carte-joueur.html');
});

// 🎨 La MEME carte dans ses huit couleurs de palier, plus les deux etats qui
// n en ont pas (l invite, et le salon dont le mode n est pas classe).
// ⚠️ Ce banc-ci ne redessine RIEN : il charge `home.css` et `niveaux.js` et
// pose le vrai gabarit dix fois. Un banc qui recopie le dessin repond a « de
// quoi ca a l air » par ce que la copie veut bien montrer — c est
// exactement l erreur qui avait produit un banc de profil ou rien ne se
// chevauchait, donc ou il n y avait aucun probleme a voir.
app.get('/prototypes/carte-couleurs', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-carte-couleurs.html');
});

// 🜲 Neuf effets pour l embleme de la barre du bas (telephone).
// ⚠️ Chacun est montre DANS la vraie barre, sur un fond qui a des lignes
// claires derriere lui : un halo se juge sur ce qu il doit couvrir, pas sur
// du noir ou tout fonctionne. Meme lecon que le banc du panneau de profil.
app.get('/prototypes/embleme', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-embleme.html');
});

// 🎲 Le MEME plateau de jeu en CSS 3D puis en Three.js, pour chiffrer ce que
// la seconde technique achete. ⚠️ Ce banc ne decide pas d un mode : il
// repond a « peut-on etendre nos possibilites avec un moteur », et la
// reponse ne se lit pas dans des fiches techniques — il faut le meme chemin,
// les memes pions et le meme de dans les deux.
app.get('/prototypes/plateau', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-plateau.html');
});

// 🔘 Sept refontes du couple CREER / REJOINDRE. ⚠️ On y juge le COUPLE et
// jamais un bouton seul : ces deux-la ne sont pas deux boutons mais un
// CHOIX, et un bouton montre isole parait toujours bon.
app.get('/prototypes/boutons', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutons.html');
});

// 👤 La FORME du panneau du profil : cinq, sur une reduction de la vraie page
// d accueil. ⚠️ Le fond n y est pas un decor, c est l unite de mesure : depuis
// que l avatar s est centre, la bulle d aujourd hui s ouvre au milieu de
// l ecran et se pose sur CREER et REJOINDRE. On ne juge donc pas le dessin du
// panneau mais CE QU IL LAISSE VOIR — et une forme jugee sur fond noir parait
// toujours correcte, ce qui est exactement l erreur a l origine du probleme.
app.get('/prototypes/profil', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-profil.html');
});

// 💎 Ou poser le SOLDE a cote de l avatar : huit formes, sur une maquette du
// vrai coin haut-droit. ⚠️ Le fond n y est pas decoratif — un badge dore se
// juge sur le degrade d or de l accueil, pas sur du noir, et c est justement
// la qu il disparait. Trois soldes au curseur (0, 3 333, 128 450) : un badge
// qui tient a quatre chiffres peut deborder a six.
app.get('/prototypes/monnaie', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-monnaie.html');
});

// 🎁 Six facons d annoncer ce qu une partie a rapporte, posees sur une
// maquette du VRAI ecran de fin — podium compris. ⚠️ Une annonce se juge sur
// ce qu elle recouvre, pas sur du noir. Deux interrupteurs croisent les cas
// qui changent tout : le bonus de victoire TRIPLE les nombres, et le passage
// de niveau est le seul vrai evenement de l ecran.
app.get('/prototypes/gain', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-gain.html');
});

// 🎬 La ceremonie de fin : un voile sur le podium, un bloc au centre.
// ⚠️ Ce qui s y juge n est PAS la pose — elle est la meme partout — mais le
// LANGAGE VISUEL, et d abord le caractere. Cinq directions typographiques,
// plus l etat actuel en Poppins pour comparer : le cote « cartoon » vient de
// cette grotesque geometrique arrondie, pas des couleurs.
app.get('/prototypes/ceremonie', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ceremonie.html');
});

// 🎆 La suite : la direction « Monument » retenue, et son MOMENT DE
// PROMOTION en trois traitements — eclats, onde de choc, colonne de lumiere.
// S y reglent aussi l incrementation des deux nombres et la fermeture (croix
// sobre, ou clic a cote). La ceremonie arrive UNE SECONDE apres la fin du
// podium : posee pendant, elle volerait le seul moment que les autres
// joueurs regardent.
app.get('/prototypes/ceremonie2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ceremonie2.html');
});

// 🎖️ La police du titre porte, six traitements sur la VRAIE carte.
// ⚠️ Ce banc charge `home.css` plutot que de recopier le panneau : une copie
// aurait diverge au premier reglage, et l on aurait choisi une police sur un
// objet qui n est pas celui du jeu.
app.get('/prototypes/titre', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-titre.html');
});

// 🔥 La montee de la jauge d xp, six effets sur la VRAIE barre. Meme parti
// que le banc du titre : `home.css` est charge, seul l effet change.
app.get('/prototypes/jauge', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-jauge.html');
});

// 🔑 Ou pose-t-on « Se connecter » : la barre du haut ou le tiroir du pseudo.
// ⚠️ Ecarte — les deux chargeaient la barre. Garde comme trace du pourquoi.
app.get('/prototypes/compte-place', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-place.html');
});

// 🔑 La piste retenue : la barre retombe a DEUX elements (pseudo + avatar),
// et l avatar ouvre un panneau qui remplace a lui seul le tiroir des avatars,
// la modale du pseudo et la connexion. Trois formes de panneau.
app.get('/prototypes/compte-modal', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-modal.html');
});

// 🔑 Quatre NATURES de panneau, pas quatre boites : la carte de joueur, le
// volet, le plein ecran, le bandeau. Le banc d avant posait la meme carte a
// trois endroits — le choix se reduisait a « ou » au lieu de « quoi ».
app.get('/prototypes/compte-formes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-formes.html');
});

// 🔑 La forme RETENUE — une petite carte ancree sous l avatar — en cinq
// densites. Ce qui s y juge n est plus « ou » mais COMBIEN on retire sans
// qu elle cesse d etre comprehensible. Et plus une seule phrase d explication.
app.get('/prototypes/compte-carte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-carte.html');
});

// 🔑 Six CADRES pour la carte retenue, et la ligne qui dit ce qu on est.
// ⚠️ Poses sur une maquette de l accueil : un fond noir uni ne permet pas de
// juger une transparence — le verre depoli et le plein y rendent pareil.
app.get('/prototypes/compte-cadre', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-cadre.html');
});

// 🔑 Comment le panneau SORT de l avatar, et y rentre. Quatre facons,
// rejouables, avec un curseur de duree — une transition se juge en la
// rejouant, jamais sur une capture.
app.get('/prototypes/compte-anim', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-anim.html');
});

// 🔑 Refonte : six STRUCTURES de panneau (les bancs d avant ne proposaient que
// des densites de la meme carte), et six traitements du pseudo dans la barre.
app.get('/prototypes/compte-refonte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-refonte.html');
});

// 🔑 Le crayon colle a l avatar : la pastille du pseudo part de la barre, donc
// plus rien n y dit qu on peut changer quoi que ce soit. Six facons, chacune
// montree a DEUX tailles — une pastille qui tient a 3rem devient un point
// illisible a 2,35.
app.get('/prototypes/compte-crayon', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-crayon.html');
});

// 🔑 Niveau, titre et statistiques dans la carte du joueur. Cinq mises en page,
// avec l anneau de progression autour de l avatar et un curseur d xp qui le
// remplit pour de vrai — un indicateur de progression ne se juge pas a l arret.
app.get('/prototypes/compte-stats', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-compte-stats.html');
});

app.get('/prototypes/signalement', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-signalement.html');
});

// Les deux boutons de l accueil : six pistes, montrees en paire sur le vrai fond.
app.get('/prototypes/hub-boutons', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-hub-boutons.html');
});

app.get('/prototypes/boutons', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutons.html');
});

app.get('/prototypes/modes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-modes.html');
});

app.get('/prototypes/modes-2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-modes2.html');
});

app.get('/prototypes/rush-multi', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rush-multi.html');
});

// Le choix de la serie de BombAnime : cinq facons de presenter dix-sept
// entrees dans une fenetre etroite, sur le vrai panneau de reglages.
app.get('/prototypes/serie', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-serie.html');
});

// Six declinaisons des ECLATS, la piste retenue. Ce qui change n est jamais la
// couleur : le nombre de morceaux, leur taille, la trainee, et s ils partent en
// une fois ou en deux. Trois curseurs agissent sur toutes les pistes a la fois,
// pour regler celle qu on garde sans toucher au code.
app.get('/prototypes/bomb-eclats', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-eclats.html');
});

// L explosion au centre du cercle : six eclats. ⚠️ Le budget est tres court —
// le serveur annonce le tour suivant CENT MILLISECONDES apres l explosion, et
// un effet qui masque le centre une seconde cache le moment ou l on decouvre
// qui doit jouer. Le bouton « une manche entiere » rejoue exactement ce delai.
app.get('/prototypes/bomb-explosion', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-explosion.html');
});

// Le visuel de la bombe de BombAnime : six pistes, jouees en vrai. La bombe
// DESIGNE quelqu un (sa meche pivote vers le joueur dont c est le tour) et elle
// est PETITE — 60 px, moins a huit joueurs. Les deux curseurs de la page servent
// exactement a eprouver ces deux contraintes-la.
app.get('/prototypes/bomb-visuel', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-visuel.html');
});

app.get('/prototypes/ascension-grimpeurs', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ascension-grimpeurs.html');
});

app.get('/prototypes/collect-regles', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-regles.html');
});

// Choice : le salon et l arene du mode a deux bords. Aucune regle n y est
// cablee — la page ne sert qu a juger le MOUVEMENT (s engager se voit, la
// sanction doit faire mal une demi-seconde). Le mode n existe pas encore
// cote serveur, et c est pour ca qu il vit ici et pas dans le jeu.
app.get('/prototypes/choice', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-choice.html');
});

// Le bandeau de question de Choice : cinq facons de le poser, sur le VRAI
// fond des deux bords — c est dessus qu il doit se detacher, pas sur du noir.
app.get('/prototypes/choice-question', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-choice-question.html');
});

// 🧪 L'indicateur « a choisi » quand le bord reste secret — huit pistes.
app.get('/prototypes/choice-pret', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-choice-pret.html');
});

app.get('/prototypes/collect-duel', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-duel.html');
});

app.get('/prototypes/collect-sons', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-sons.html');
});

app.get('/prototypes/collect-attente', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-attente.html');
});

app.get('/prototypes/collect-gestes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-gestes.html');
});

app.get('/prototypes/collect-lueur2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-lueur2.html');
});

app.get('/prototypes/collect-lueur', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-lueur.html');
});

// 🕵️ Marquer le camp d'une carte de Codanime : six pistes sur une vraie
// grille de vingt-cinq.
app.get('/prototypes/codanime-cartes', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-cartes.html');
});

// 🕵️ Quelle icône pour l'espion ? Huit pistes dans le vrai badge, à la
// taille réelle — 26 px, sur un aplat vif.
app.get('/prototypes/codanime-espion', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-espion.html');
});

// Où poser la couleur du camp SANS repeindre le portrait : cinq pistes,
// jugées sur une vraie grille de vingt-cinq et non sur quatre cartes.
app.get('/prototypes/codanime-couleurs', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-couleurs.html');
});

// La barre d'indice : quatre façons de choisir le NOMBRE sans étaler
// quatre boutons, et trois arrivées du mot en haut du plateau.
app.get('/prototypes/codanime-indice', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-indice.html');
});

// L'épaisseur du cadre : cinq dosages de la bande cernée de noir, sur une
// vraie grille de vingt-cinq et aux trois tailles de carte qui existent.
app.get('/prototypes/codanime-cadre', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-cadre.html');
});

// LA MAIN qui se pose sur une carte : six ARRIVÉES du même dessin. Ce
// n'est plus le compte qu'on dessine mais le geste — une main, et un
// nombre à côté seulement à partir de deux voix.
// ⚠️ Deux mouvements voisins ne se distinguent qu'enchaînés : la page
// les rejoue tous les six d'un bouton, et en boucle.
app.get('/prototypes/codanime-main', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-main.html');
});

// La RÉVÉLATION d'une carte : six façons de remplacer le retournement
// 3D. ⚠️ Lui se voit à mi-course EN MIROIR — il n'a pas de face arrière,
// et une demi-rotation montre le recto retourné.
app.get('/prototypes/codanime-revelation', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-revelation.html');
});

// La marque d'une carte : sept pistes (l'actuelle comprise) sur une vraie
// grille de vingt-cinq, CLIQUABLES — on pose sa propre marque, c'est le
// geste qu'on juge. ⚠️ Et aux deux vues : une marque qui emprunte le cadre
// marche chez l'agent et disparaît chez l'espion, qui en a le plus besoin.
app.get('/prototypes/codanime-selection', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-selection.html');
});

// Le temps en haut du plateau : six pistes jouées sur une seule horloge,
// et surtout AUX DEUX DURÉES — 30 s pour l'indice, jusqu'à 180 pour le
// vote. C'est là que la plupart se cassent.
app.get('/prototypes/codanime-timer', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-timer.html');
});

// Huit façons de marquer l'assassin, le coin plié d'aujourd'hui compris.
// ⚠️ Elles se jugent AU MILIEU DES VOISINES, jamais seules : l'espion voit
// vingt-cinq cartes d'un coup, et la question est de savoir si l'œil tombe
// dessus avant les vingt-quatre autres. D'où la vue « plateau complet ».
app.get('/prototypes/codanime-assassin', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-assassin.html');
});

// Le second tour, et il part d'un DÉFAUT du premier : la carte porte
// `overflow: hidden`, donc tout ce qui déborde d'elle est coupé net — le
// liseré tournant n'était pas mal réglé, il était rogné sur ses quatre côtés.
// Ce qui déborde vit ici dans la CASE, comme les visages des votants en jeu.
app.get('/prototypes/codanime-assassin2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-assassin2.html');
});

// Le vivier série par série, pour décider ce qu'un réglage « série » peut
// proposer : un plateau fait 25 cartes toutes différentes, donc une série en
// dessous de 25 n'est pas jouable seule.
//
// ⚠️ FERMÉE EN PRODUCTION, les deux routes. Elle sert les portraits sous leur
// VRAI NOM de fichier, et ce nom est la réponse du Rush. Publier la
// correspondance « nom → image » donnerait la table de solution du Rush pour
// toute la journée : le sel des jetons ne change qu'au redémarrage du dyno.
app.get('/prototypes/codanime-series', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-codanime-series.html');
});

// 📱 La grille d avatars en cinq variantes, pour trouver laquelle bave sur
// iPhone. ⚠️ A OUVRIR DEPUIS LE TELEPHONE, SUR LE RESEAU LOCAL : le defaut
// ne se reproduit pas dans Chrome, et les pages de travail sont fermees en
// production. L adresse est celle du PC, pas `localhost`.
app.get('/prototypes/avatars-ios', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-avatars-ios.html');
});

// 🌊 Les cinq effets possibles pour la bannière « prochain mode ». Une
// animation ne se juge ni sur une capture ni sur une description : il faut
// les voir tourner côte à côte.
app.get('/prototypes/teaser', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-teaser.html');
});

app.get('/prototypes/teaser-perso', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-teaser-perso.html');
});

app.get('/prototypes/codanime-series/data', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    // ⚠️ LES DEUX VIVIERS, et c'est ce qui rend la page utile. Celui de
    // Codanime dit ce qui se joue ; celui du Rush dit ce qu'on peut encore y
    // verser SANS PRODUIRE UNE SEULE IMAGE — les portraits sont déjà là, il
    // ne manque qu'une ligne de données. Sans ce second compte, on croit
    // devoir dessiner douze personnages pour Jujutsu Kaisen alors que douze
    // attendent dans le dossier.
    delete require.cache[require.resolve('./rushdata.json')];
    delete require.cache[require.resolve('./codanimedata.json')];
    const brut = require('./rushdata.json');
    const rush = Array.isArray(brut) ? brut : (brut.personnages || []);
    const cod = require('./codanimedata.json').personnages || [];
    const dansCod = new Set(cod.map(p => p.id));
    res.json({
        taille: codanimeMoteur.TAILLE,
        personnages: [].concat(
            // ⚠️ `serieSeule` DOIT REMONTER, sinon la page compte un Overall
            // qui n'existe pas : un portrait réservé à sa série gonfle le
            // total sans jamais être tiré en mélangé.
            cod.map(p => ({ id: p.id, nom: p.nom, anime: p.anime, img: p.img,
                            dedans: true, protago: !!p.protago,
                            serieSeule: !!p.serieSeule })),
            rush.filter(p => !dansCod.has(p.id))
                .map(p => ({ id: p.id, nom: p.nom, anime: p.anime, img: p.img,
                             dedans: false, protago: false, serieSeule: false }))),
    });
});

// ⚠️ LES DEUX DOSSIERS DE PORTRAITS, MIS FACE A FACE. `rushpic` sert Rush,
// Ascension et Codanime ; `collectpic` sert Collect. 279 fichiers y portent
// le MEME NOM, et seuls 86 sont le meme fichier — les 193 autres sont deux
// images differentes du meme personnage. La question « est-ce le meme
// format ? » ne se tranche pas au chiffre, elle se regarde : cette route
// donne la matiere, la page les affiche cote a cote.
app.get('/prototypes/portraits-compare/data', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    const fs = require('fs');
    const crypto = require('crypto');
    const dim = (p) => {
        const b = fs.readFileSync(p);
        const t = b.toString('ascii', 12, 16);
        if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
        if (t === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3FFF), 1 + ((n >> 14) & 0x3FFF)]; }
        if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3FFF, b.readUInt16LE(28) & 0x3FFF];
        return [0, 0];
    };
    const sha = (p) => crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex');
    const lis = (d) => fs.readdirSync('src/img/' + d).filter(f => f.endsWith('.webp'));
    const rush = lis('rushpic');
    const col = new Set(lis('collectpic'));
    const fiche = (f) => {
        const pr = 'src/img/rushpic/' + f, pc = 'src/img/collectpic/' + f;
        const [rw, rh] = dim(pr), [cw, ch] = dim(pc);
        return { f, rw, rh, cw, ch,
                 rk: Math.round(fs.statSync(pr).size / 1024),
                 ck: Math.round(fs.statSync(pc).size / 1024) };
    };
    const paires = rush.filter(f => col.has(f) && sha('src/img/rushpic/' + f) !== sha('src/img/collectpic/' + f))
                       .map(fiche);

    // Ce que Collect pourrait verser a Codanime : present chez lui, nulle
    // part dans `rushpic`. Aucune version concurrente, donc aucun arbitrage.
    delete require.cache[require.resolve('./codanimedata.json')];
    delete require.cache[require.resolve('./collectdata.json')];
    const cod = require('./codanimedata.json').personnages || [];
    const cartes = require('./collectdata.json').cartes || [];
    const nz = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const dejaNom = new Set(cod.map(p => nz(p.nom)));
    const seulsCollect = cartes
        .filter(c => !rush.includes(c.img) && !dejaNom.has(nz(c.nom)))
        .map(c => ({ nom: c.nom, anime: c.anime, img: c.img,
                     ...(() => { const [w, h] = dim('src/img/collectpic/' + c.img);
                                 return { cw: w, ch: h }; })() }));

    res.json({
        identiques: rush.filter(f => col.has(f) && sha('src/img/rushpic/' + f) === sha('src/img/collectpic/' + f)).length,
        paires, seulsCollect,
    });
});

app.get('/prototypes/portraits-compare', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-portraits-compare.html');
});

// Les visages de ceux qui votent : six façons de les rendre visibles, avec
// deux curseurs qui décident de tout — la TAILLE du visage et l'ÉCART entre
// deux. La page affiche ce qu'ils donnent à 69 px, le côté d'une carte sur
// téléphone : c'est là que la moitié des pistes meurt.
app.get('/prototypes/codanime-votants', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-votants.html');
});

// ⚠️ Les portraits passent par la VRAIE route sous jeton, comme en jeu.
// Une page de prototype qui les servirait en clair ne dirait rien du
// rendu réel — et les noms de fichiers sont justement ce que le mode
// cache.
app.get('/prototypes/codanime-cartes/portraits', (req, res) => {
    delete require.cache[require.resolve('./codanimedata.json')];
    const vivier = require('./codanimedata.json').personnages || [];
    res.json({ portraits: vivier.map(p => jetons.urlImage('rushpic', p.img)) });
});

app.get('/prototypes/collect-hud', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-hud.html');
});

app.get('/prototypes/collect-triangle', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-collect-triangle.html');
});

app.get('/prototypes/quiz-clic', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-quiz-clic.html');
});

// ⚠️ CE QU'ON POURRAIT VERSER AU RUSH, dans le vrai cadre du mode.
// Trois gisements, et ils ne coutent pas le meme travail :
//   · « surPlace »  — le fichier est DEJA dans rushpic (ajoute pour Codanime,
//                     jamais verse au Rush) : une ligne de donnees suffit ;
//   · « aCopier »   — il est dans collectpic : une copie de fichier en plus ;
//   · « orphelins » — le fichier existe dans collectpic et AUCUNE donnee ne le
//                     cite : ni nom ni serie, tout est a saisir a la main.
//
// ⚠️ La route sert les images EN CLAIR, sous leur vrai nom de fichier — ce nom
// EST la reponse du Rush. Elle est donc fermee en production.
app.get('/prototypes/rush-ajouts/data', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    const fs = require('fs');
    ['./rushdata.json', './codanimedata.json', './collectdata.json']
        .forEach(f => delete require.cache[require.resolve(f)]);
    const brut = require('./rushdata.json');
    const rush = Array.isArray(brut) ? brut : (brut.personnages || []);
    const cod = require('./codanimedata.json').personnages || [];
    const col = require('./collectdata.json').cartes || [];
    const lis = (d) => new Set(fs.readdirSync('src/img/' + d).filter(f => f.endsWith('.webp')));
    const R = lis('rushpic'), C = lis('collectpic');
    const nz = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

    // Qui est deja jouable : par nom, par ALIAS declare, et par fichier.
    const parNom = new Set();
    const parFichier = new Set(rush.map(p => p.img));
    rush.forEach(p => { parNom.add(nz(p.nom)); (p.alias || []).forEach(a => parNom.add(nz(a))); });

    // ⚠️ Un meme personnage arrive des DEUX viviers (chad.webp est dans
    // rushpic et dans collectpic) : on deduplique par fichier ET par nom,
    // sans quoi la page l'afficherait deux fois et le compte mentirait.
    const vus = new Set();
    const cands = [];
    const ajoute = (nom, anime, img, ou, dossier) => {
        if (parNom.has(nz(nom)) || parFichier.has(img)) return;
        if (vus.has('f:' + img) || vus.has('n:' + nz(nom))) return;
        vus.add('f:' + img); vus.add('n:' + nz(nom));
        cands.push({ nom, anime, img, ou, url: '/' + dossier + '/' + img });
    };
    cod.forEach(p => { if (R.has(p.img)) ajoute(p.nom, p.anime, p.img, 'surPlace', 'rushpic'); });
    col.forEach(c => { if (C.has(c.img)) ajoute(c.nom, c.anime, c.img, 'aCopier', 'collectpic'); });

    // Les orphelins : un fichier, rien d'autre. Le nom affiche est celui du
    // fichier — c'est tout ce qu'on sait de lui.
    const citesCol = new Set(col.map(c => c.img));
    const orphelins = [...C]
        .filter(f => !citesCol.has(f) && !R.has(f) && !parFichier.has(f))
        .map(f => ({ nom: f.replace('.webp', ''), anime: '—', img: f,
                     ou: 'orphelin', url: '/collectpic/' + f }));

    res.json({ dansLeRush: rush.length, candidats: cands, orphelins });
});

app.get('/prototypes/rush-ajouts', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).send('Introuvable');
    res.sendFile(__dirname + '/src/html/prototypes-rush-ajouts.html');
});

app.get('/prototypes/badge-compte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-badge-compte.html');
});

app.get('/prototypes/navbar', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-navbar.html');
});

app.get('/prototypes/annonce', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-annonce.html');
});

app.get('/prototypes/quiz-gicle', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-quiz-gicle.html');
});

app.get('/prototypes/bomb-cadenas', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-cadenas.html');
});

app.get('/prototypes/bomb-cadenas2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-cadenas2.html');
});

app.get('/prototypes/bomb-cadenas3', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-cadenas3.html');
});

app.get('/prototypes/bomb-ellipse', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-ellipse.html');
});

app.get('/prototypes/modes-mobile', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-modes-mobile.html');
});

app.get('/prototypes/code', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-code.html');
});

app.get('/prototypes/rush-passage', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rush-passage.html');
});

app.get('/prototypes/jeu', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-jeu.html');
});

app.get('/prototypes/lobby-mobile', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-lobby-mobile.html');
});

app.get('/prototypes/boutons-mobile', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-boutons-mobile.html');
});

app.get('/prototypes/reveal', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-reveal.html');
});

app.get('/prototypes/podium', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-podium.html');
});

// 🏆 Le podium premium, quatre pistes (7 déc. 2026) : le dévoilement, le gain
// d'XP et de rubis joué PENDANT le podium, et ce que voit un invité — le gain
// qu'il aurait eu, sous verrou. Mode, place, invité et passage de rang se
// croisent depuis la barre du bas, et l'adresse retient le choix.
app.get('/prototypes/podium-premium', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-podium-premium.html');
});

app.get('/prototypes/stats', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-stats.html');
});

app.get('/prototypes/bombanime', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bombanime.html');
});

app.get('/prototypes/rush-cadre', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rush-cadre.html');
});

app.get('/prototypes/ascension-tour', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ascension-tour.html');
});

app.get('/prototypes/ascension-liaison', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ascension-liaison.html');
});

app.get('/prototypes/rush-timer', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rush-timer.html');
});

app.get('/prototypes/bombanime-2', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bombanime2.html');
});

app.get('/prototypes/bombanime-effets', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bombanime-effets.html');
});

app.get('/prototypes/points', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-points.html');
});

app.get('/prototypes/coeurs', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-coeurs.html');
});

app.get('/prototypes/hud', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-hud.html');
});

app.get('/prototypes/vies', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-vies.html');
});

app.get('/prototypes/timer', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-timer.html');
});

app.get('/prototypes/effets', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-effets.html');
});

app.get('/prototypes/lancer', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-lancer.html');
});

app.get('/prototypes/parametres', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-parametres.html');
});

// 🧪 Choisir un camp : cinq facons de presenter les cinq camps.
app.get('/prototypes/camps', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-camps.html');
});

// 🧪 La FORME des vies, et la facon dont elles se BRISENT.
app.get('/prototypes/coeurs-eclats', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-coeurs-eclats.html');
});

// 🧪 La planche des personnages de Rush, pour composer des listes.
// ⚠️ Elle vit a la RACINE du depot et non dans src/html : c est une page
// GENEREE (`npm run rush:page`), pas une page du site, et la ranger avec les
// autres ferait croire qu on peut l editer a la main. Elle a besoin d une
// route parce qu elle charge les portraits depuis src/img/rushpic : ouverte
// en `file://`, le navigateur refuse ces requetes.
app.get('/prototypes/rush-personnages', (req, res) => {
    res.sendFile(__dirname + '/rush-personnages.html');
});

// ⚔️ Le casting de Clash, par série. ⚠️ C'est un INSTANTANÉ bâti par
// `npm run clash:page` : à régénérer après chaque ajout de personnages,
// sinon la page montre le casting d'avant sans rien dire. Son bandeau
// affiche la date de génération pour qu'on s'en aperçoive.
app.get('/prototypes/clash-personnages', (req, res) => {
    res.sendFile(__dirname + '/clash-personnages.html');
});

// 📺 L autre axe : les 151 series et le nombre d episodes que le duel compare.
// `npm run clash:episodes`, meme instantane et meme mise en garde.
// ⚠️ Elle existe pour RELIRE les nombres : chaque carte ouvre sa fiche MAL, et
// le titre MAL s affiche sous le nom quand ils different — c est ce qui revele
// qu on a releve la mauvaise oeuvre. Quatre erreurs ont ete trouvees comme ca.
// 📚 L axe des tomes : la page de relecture, `npm run clash:tomes`.
// 🎵 Les candidats du futur thème Openings : `node scripts/clash-openings-candidats.js`.
// Les chansons déjà retenues pour le Rush Opening : la page de sélection
// les coche d'office.
app.get('/prototypes/rush-opening/choix', (req, res) => {
    try { res.json(JSON.parse(fs.readFileSync(__dirname + '/rush-opening-choix.json', 'utf8')).ids || []); }
    catch (e) { res.json([]); }
});
// 🎧 Ce que la page de sélection fait écouter : la chanson déjà relevée (et
// corrigée) si elle l'est, sinon la MÊME recherche que le relevé. Rend aussi
// `doute` (titre différent) pour que la page le dise.
app.get('/prototypes/rush-opening/ecouter/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const deja = rushOpeningDonnees().find(e => e.id === id);
        let dz;
        if (deja && deja.deezerId) dz = await (await fetch('https://api.deezer.com/track/' + deja.deezerId)).json();
        else if (deja && deja.itunesId) {
            // 🍎 Le secours Apple : même forme qu'un morceau Deezer pour la page.
            const x = ((await (await fetch('https://itunes.apple.com/lookup?country=JP&id=' + deja.itunesId)).json()).results || [])[0];
            dz = x && { title: x.trackName, artist: { name: x.artistName }, preview: x.previewUrl };
        }
        else if (deja && deja.corrige) return res.json({ rien: true, note: deja.corrige });
        else {
            let t = null;
            for (const s of require('./clash-openings-releve.json')) for (const sa of s.saisons) for (const x of sa.themes) if (x.id === id) t = x;
            if (!t) return res.json({ rien: true });
            dz = await require('./scripts/rush-opening-releve.js').trouver(t);
        }
        if (!dz || !dz.preview) return res.json({ rien: true });
        res.json({ titre: dz.title, artiste: dz.artist && dz.artist.name, preview: dz.preview, doute: dz._doute || false, retenu: !!(deja && (deja.deezerId || deja.itunesId)), apple: !!(dz.source === 'itunes' || (deja && deja.itunesId)) });
    } catch (e) { res.json({ rien: true, erreur: e.message }); }
});
// 🎵 La SECONDE sélection (`node scripts/rush-opening-candidats.js`) : les
// chansons non choisies, vérifiées. L'écoute part de l'identifiant VÉRIFIÉ
// (rush-opening-verif.json) et redirige vers un lien d'extrait frais — le lien
// expire, l'identifiant non. Simple lecture, pas d'analyse : l'origine importe peu.
app.get('/prototypes/rush-opening-candidats', (req, res) => {
    res.sendFile(__dirname + '/rush-opening-candidats.html');
});
app.get('/prototypes/rush-opening/verif/:id', async (req, res) => {
    try {
        const v = JSON.parse(fs.readFileSync(__dirname + '/rush-opening-verif.json', 'utf8'))[req.params.id];
        if (!v || v.rien) return res.status(404).end();
        let lien = null;
        if (v.src === 'it') lien = (((await (await fetch('https://itunes.apple.com/lookup?country=JP&id=' + v.id)).json()).results || [])[0] || {}).previewUrl;
        else lien = (await (await fetch('https://api.deezer.com/track/' + v.id)).json()).preview;
        if (!lien) return res.status(404).end();
        res.redirect(lien);
    } catch (e) { res.status(500).end(); }
});
// 🎵 La playlist YouTube rapprochée du catalogue (scripts/rush-opening-playlist.js).
// L'extrait se rejoue depuis l'identifiant vérifié, Deezer ou Apple.
app.get('/prototypes/rush-opening-playlist', (req, res) => {
    res.sendFile(__dirname + '/rush-opening-playlist.html');
});
app.get('/prototypes/rush-opening/extrait/:src/:id', async (req, res) => {
    try {
        const id = String(req.params.id).replace(/\D/g, '');
        let lien = null;
        if (req.params.src === 'it') lien = (((await (await fetch('https://itunes.apple.com/lookup?country=JP&id=' + id)).json()).results || [])[0] || {}).previewUrl;
        else if (req.params.src === 'dz') lien = (await (await fetch('https://api.deezer.com/track/' + id)).json()).preview;
        if (!lien) return res.status(404).end();
        res.redirect(lien);
    } catch (e) { res.status(500).end(); }
});
app.get('/prototypes/clash-openings-candidats', (req, res) => {
    res.sendFile(__dirname + '/clash-openings-candidats.html');
});
// 🎵 Le banc du Rush Opening : flou, son qui bouge, révélation.
// ⚠️ L'extrait passe PAR LE SERVEUR, pour deux raisons : un lien Deezer dans
// la page dirait la chanson (donc l'anime) dans l'onglet réseau, et l'analyse
// du son (AnalyserNode) rend du SILENCE sur un audio d'une autre origine.
// Le lien d'extrait expire : on garde l'identifiant, on redemande le lien,
// et l'on garde les octets en mémoire (borné). Seuls les identifiants de
// rush-opening.json passent — sinon ce serait un relais ouvert vers Deezer.
const rushOpeningCache = new Map();
function rushOpeningDonnees() {
    try { return JSON.parse(fs.readFileSync(__dirname + '/rush-opening.json', 'utf8')); } catch (e) { return []; }
}
app.get('/prototypes/rush-opening', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-rush-opening.html');
});
// L'œuvre AniList d'une série : c'est elle qui valide, pas le nom. Les suites
// sont déjà fondues dans l'œuvre d'origine (Attack on Titan S1 à Final Season
// = une seule œuvre), donc une seule suggestion pour toute la franchise.
const RUSH_OPENING_MANUEL = { 'Baka to Test': 'Baka to Test to Shoukanjuu' };
function rushOpeningOeuvre(nom, titres) {
    if (!bombAnilist.estPret()) return null;
    for (const t of [RUSH_OPENING_MANUEL[nom], nom, ...(titres || [])]) {
        if (!t) continue;
        const w = bombAnilist.chercher(t);
        if (w !== null) return w;
    }
    return null;
}
app.get('/prototypes/rush-opening/donnees', (req, res) => {
    res.json(rushOpeningDonnees().filter(e => e.deezerId).map(e => ({ ...e, w: rushOpeningOeuvre(e.serie, [e.saison]) })));
});
// Les suggestions : les œuvres les plus populaires d'AniList (des leurres, sinon
// la liste dirait qu'il n'y a que six réponses possibles) plus toutes celles du
// catalogue des openings. Chaque œuvre porte ses clés de recherche, normalisées
// par `cle` de bomb-anilist — le client cherche dedans.
let rushOpeningSugg = null;
app.get('/prototypes/rush-opening/suggestions', (req, res) => {
    if (!rushOpeningSugg) {
        const brut = JSON.parse(fs.readFileSync(__dirname + '/bomb-anilist.json', 'utf8'));
        const garde = new Map(); // w → nom affiché
        brut.o.map((o, w) => [w, o[1] || 0]).sort((a, b) => b[1] - a[1]).slice(0, 1500)
            .forEach(([w]) => garde.set(w, brut.o[w][0]));
        let catalogue = [];
        try { catalogue = JSON.parse(fs.readFileSync(__dirname + '/clash-openings-releve.json', 'utf8')); } catch (e) {}
        const parOeuvre = new Map();
        for (const s of catalogue) {
            const w = rushOpeningOeuvre(s.nom, s.saisons.map(x => x.titre));
            if (w === null) continue;
            if (!parOeuvre.has(w)) parOeuvre.set(w, []);
            parOeuvre.get(w).push(s.nom);
        }
        // Une œuvre du catalogue s'affiche sous NOTRE nom quand il est seul à la
        // désigner ; deux (FMA et Brotherhood) gardent le titre AniList.
        for (const [w, noms] of parOeuvre) garde.set(w, noms.length === 1 ? noms[0] : brut.o[w][0]);
        const cles = new Map();
        for (const tab of [brut.s, brut.l]) for (const [k, w] of Object.entries(tab)) {
            if (!garde.has(w)) continue;
            if (!cles.has(w)) cles.set(w, new Set());
            cles.get(w).add(k);
        }
        rushOpeningSugg = [...garde].map(([w, nom]) => ({ w, nom, pop: brut.o[w][1] || 0, k: [...(cles.get(w) || [])] }))
            .sort((a, b) => b.pop - a.pop);
    }
    res.json(rushOpeningSugg);
});
app.get('/prototypes/rush-opening/extrait/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!rushOpeningDonnees().some(e => e.deezerId === id)) return res.status(404).end();
    try {
        let buf = rushOpeningCache.get(id);
        if (!buf) {
            const t = await (await fetch('https://api.deezer.com/track/' + id)).json();
            if (!t || !t.preview) return res.status(404).end();
            buf = Buffer.from(await (await fetch(t.preview)).arrayBuffer());
            if (rushOpeningCache.size > 200) rushOpeningCache.delete(rushOpeningCache.keys().next().value);
            rushOpeningCache.set(id, buf);
        }
        res.set({ 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=3600' });
        res.end(buf);
    } catch (e) {
        res.status(502).end();
    }
});
app.get('/prototypes/clash-tomes-candidats', (req, res) => {
    res.sendFile(__dirname + '/clash-tomes-candidats.html');
});
app.get('/prototypes/clash-tomes', (req, res) => {
    res.sendFile(__dirname + '/clash-tomes.html');
});
app.get('/prototypes/clash-episodes', (req, res) => {
    res.sendFile(__dirname + '/clash-episodes.html');
});

// 🆕 Les series CANDIDATES a l axe : les plus connues de MAL qui n y sont pas
// encore, a cocher. `npm run clash:candidats` — lent, il interroge MAL et
// descend la chaine de chaque candidate pour en donner le compte de TOUTE la
// franchise. Le bouton du pied recopie la selection.
app.get('/prototypes/clash-candidats', (req, res) => {
    res.sendFile(__dirname + '/clash-candidats.html');
});

// ⚔️ Clash sur téléphone : six façons de placer le VS entre les deux
// cartes empilées (le badge mordait sur les stats de la carte du haut).
// Six façons de montrer un joueur qui choisit son camp (Clash, duels communs).
app.get('/prototypes/clash-camps', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-clash-camps.html');
});
// ⚔️ L'écran de jeu de Clash dans la DA papier : six pistes sur une vraie partie (10 déc. 2026).
app.get('/prototypes/clash-papier', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-clash-papier.html');
});
app.get('/prototypes/clash-mobile', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-clash-mobile.html');
});

// 🏆 La page classement dans la DA de l accueil : quatre directions,
// nourries par la vraie route /api/classement (lecture seule).
app.get('/prototypes/classement-refonte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-classement-refonte.html');
});

// 🧪 Les auras du salon d attente : sept tailles et sept matieres, chacune
// avec son pulse et son eclat. On clique une aura, ou le ciel pour toutes.
app.get('/prototypes/auras', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-auras.html');
});

// 🏆 Le classement, cinq pistes. Un curseur change la MESURE (xp, victoires,
// serie, mois) et le NOMBRE DE LIGNES : une piste belle a huit lignes et
// illisible a cinquante n en est pas une.
app.get('/prototypes/classement', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-classement.html');
});

// 🥇 Le TOP 3 du classement, cinq traitements, chacun avec ses particules
// et ses lueurs en continu. Un selecteur change le palier du premier :
// tout l effet prend sa couleur, du vert d Oracle a l or de Master.
app.get('/prototypes/classement-podium', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-classement-podium.html');
});

// ⏳ L ecran d attente du joueur qui vient de rejoindre : six pistes, le
// meme contenu, et un curseur qui pousse les six de 2 a 60 joueurs d un
// coup. C est la vraie epreuve — la carte ne doit pas grandir d un pixel.
app.get('/prototypes/salon-attente', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salon-attente.html');
});
// 🎴 Le meme ecran, passe a la DA de l accueil (papier, encre, or) : cinq
// pistes, avec mode, nombre de joueurs et vue telephone au banc.
// Banc des réglages du salon : planche, marque-pages, touches (25 déc. 2026).
app.get('/prototypes/messagerie', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-messagerie.html');
});
app.get('/prototypes/salon-reglages', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salon-reglages.html');
});
app.get('/prototypes/salon-hote', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salon-hote.html');
});

app.get('/prototypes/salon-rejoint', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-salon-rejoint.html');
});
// 📰 L icone qui rouvre le journal de mise a jour : douze pistes, chacune
// posee a gauche du solde dans une vraie barre du haut, neuve ou deja vue.
// 💣 La refonte de l'écran de BombAnime : six pistes sur une même partie simulée.
app.get('/prototypes/bomb-refonte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-refonte.html');
});
// 📝 La refonte du Classique : une question jouée en boucle, une piste par élément.
app.get('/prototypes/quiz-refonte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-quiz-refonte.html');
});
// 📝 « Qui répond en direct » : quatre pistes posées sur le vrai écran du quiz.
// 🗼 Le banc de la refonte d'Ascension : deux pistes (papier, nuit), sept épreuves dont quatre neuves.
app.get('/prototypes/ascension-refonte', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-ascension-refonte.html');
});
// 🕵️ Codanime dans la nouvelle DA : trois pistes (Dossier, Encre, Sceau), papier ou nuit.
app.get('/prototypes/codanime-papier', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-codanime-papier.html');
});

app.get('/prototypes/quiz-direct', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-quiz-direct.html');
});
app.get('/prototypes/bomb-papier', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-bomb-papier.html');
});
app.get('/prototypes/journal-icone', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-journal-icone.html');
});
// 🔗 La vignette d un lien de salon : la source des images og-salon-*.jpg,
// capturees par npm run apercus. ?mode=x rend une carte seule a 1200 x 630.
app.get('/prototypes/apercu-salon', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-apercu-salon.html');
});
// 🎬 Manganime x AniList : le rapport de la mesure a blanc (npm run bomb:anilist).
// Un INSTANTANE : sans regeneration il montre l etat d avant sans le dire.
app.get('/prototypes/bomb-anilist', (req, res) => {
    res.sendFile(__dirname + '/src/html/bomb-anilist-rapport.html');
});

// 🧪 Les avatars a l essai, dans le vrai cercle de BombAnime.
app.get('/prototypes/avatars', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-avatars.html');
});

// 🪪 Le bandeau de l invite en fin de partie : six natures, posees sur une
// reproduction de l ecran de fin aux vraies valeurs. Le decor compte autant
// que la variante — tout le defaut actuel est un rapport au titre « VICTOIRE »
// qui le suit, et sur une page blanche il ne se verrait pas.
app.get('/prototypes/invite-bandeau', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-invite-bandeau.html');
});

// 🧪 Les VIGNETTES D'OPENINGS, à l'essai. Même esprit que la page des avatars
// — tout voir d'un coup, au poids près — mais les deux ne pouvaient pas
// partager la page : celle des avatars simule les SIÈGES de BombAnime, des
// ronds de 3 rem, et une vignette d'opening est un 16/10 de 23 rem.
app.get('/prototypes/openings', (req, res) => {
    res.sendFile(__dirname + '/src/html/prototypes-openings.html');
});

// Le dossier CROISÉ avec les données. C'est tout l'objet : un fichier peut
// être là sans être déclaré (il ne sortira jamais au tirage) ou déclaré sans
// être là (l'étage affichera une carte vide). Ni l'un ni l'autre ne se voit
// en ouvrant le dossier, et aucun des deux ne lève d'erreur.
app.get('/prototypes/openings/liste', (req, res) => {
    const DOSSIER = __dirname + '/src/img/ascensionpic/ascensionops/';
    let surDisque = [];
    try { surDisque = fs.readdirSync(DOSSIER).filter(f => /\.(webp|png|jpe?g|gif)$/i.test(f)); }
    catch (e) { /* dossier absent : la page le dira */ }

    const poidsDe = (f) => { try { return fs.statSync(DOSSIER + f).size; } catch (e) { return 0; } };
    const restants = new Set(surDisque);

    let data = {};
    try { data = require('./ascensiondata.json').openings || {}; } catch (e) {}

    const series = Object.entries(data).map(([serie, liste]) => ({
        serie,
        openings: (liste || []).slice()
            .sort((a, b) => (a.order || 0) - (b.order || 0))
            .map(o => {
                // ⚠️ Le nom de fichier peut porter un chemin dans les données :
                // on ne garde que le dernier segment pour chercher sur le disque.
                const f = String(o.img || '').split('/').pop();
                restants.delete(f);
                const poids = poidsDe(f);
                return {
                    nom: o.name, ordre: o.order, f,
                    url: '/ascensionpic/ascensionops/' + f,
                    poids,
                    manquante: poids === 0,
                    lourde: poids > 90 * 1024,     // le seuil de npm run openings
                    pasWebp: !/\.webp$/i.test(f),
                };
            }),
    })).sort((a, b) => a.serie.localeCompare(b.serie, 'fr'));

    // Ce qui traîne dans le dossier sans qu'aucune série ne le cite.
    const orphelines = [...restants].sort().map(f => ({
        f, url: '/ascensionpic/ascensionops/' + f, poids: poidsDe(f),
    }));

    res.json({ series, orphelines, surDisque: surDisque.length });
});

// Les avatars tels qu ils sont SUR LE DISQUE, et non tels qu AVATARS_AUTORISES
// les connait.
//
// ⚠️ C est tout l objet de la page, et la raison pour laquelle /api/avatars ne
// pouvait pas servir : on juge un portrait AVANT de decider s il entre en jeu,
// donc avant qu il figure dans la liste blanche. Un fichier tout juste depose
// n y est pas encore — c est justement celui qu on veut voir.
//
// Le drapeau « autorise » dit de quel cote du seuil chacun se trouve, et le
// poids signale les PNG oublies : a 225x350 de trait manga le format pese dix
// fois son equivalent WebP, et rien d autre ne le dit.
app.get('/prototypes/avatars/liste', (req, res) => {
    const lire = (dossier, bot) => {
        try {
            return fs.readdirSync(__dirname + dossier)
                .filter(f => /\.(webp|png|jpe?g|gif)$/i.test(f))
                .map(f => {
                    let poids = 0;
                    try { poids = fs.statSync(__dirname + dossier + f).size; } catch (e) {}
                    return {
                        f,
                        bot,
                        poids,
                        // ⚠️ L adresse est fabriquee ICI. Le dossier des
                        // avatars est servi a la racine, donc les portraits de
                        // bot sortent sous « /bot/… » : la page ne doit pas
                        // avoir a le deviner. Et elle est ABSOLUE — servie sous
                        // /prototypes/, elle chercherait sinon
                        // /prototypes/naruto.webp, qui n existe pas.
                        url: '/' + (bot ? 'bot/' : '') + f,
                        // Prefixe « _ » : le fichier est servi mais mis de cote
                        // au tirage (voir le dossier des portraits de bot).
                        ecarte: f.startsWith('_'),
                        autorise: AVATARS_AUTORISES.has(f),
                        v: AVATARS_VERSIONS.get(f) || null,
                    };
                });
        } catch (e) { return []; }
    };
    // 🧪 UN DOSSIER DE PASSAGE. Les portraits qu'on veut juger ne sont pas
    // toujours déjà dans `avatarpic` : on les reçoit, on les pose quelque part,
    // et c'est AVANT de les adopter qu'on veut les voir sur un siège. Le
    // paramètre « dossier » laisse donc viser n'importe quel chemin de la
    // machine, et les fichiers sont servis par la route ci-dessous.
    //
    // ⚠️ Ça n'ouvre rien : tout /prototypes est déjà en 404 en production
    // (garde montée plus haut), donc ce chemin n'existe que sur la machine de
    // développement, où l'on a de toute façon le disque entier.
    const externe = typeof req.query.dossier === 'string' ? req.query.dossier.trim() : '';
    if (externe) {
        let liste = [];
        try {
            liste = fs.readdirSync(externe)
                .filter(f => /\.(webp|png|jpe?g|gif)$/i.test(f))
                .map(f => {
                    let poids = 0;
                    try { poids = fs.statSync(path.join(externe, f)).size; } catch (e) {}
                    return {
                        f, bot: false, poids,
                        // Servis par /prototypes/avatars/fichier, qui relit le
                        // même dossier : rien n'est copié dans le dépôt tant
                        // qu'on n'a pas décidé de garder le portrait.
                        url: '/prototypes/avatars/fichier?dossier='
                           + encodeURIComponent(externe) + '&f=' + encodeURIComponent(f),
                        ecarte: f.startsWith('_'),
                        autorise: false,   // par définition : il n'est pas encore en jeu
                        v: null,
                    };
                });
        } catch (e) {
            return res.json({ defaut: AVATAR_DEFAUT, avatars: [], erreur: 'Dossier illisible : ' + externe });
        }
        res.set('Cache-Control', 'no-cache');
        return res.json({ defaut: AVATAR_DEFAUT, avatars: liste, dossier: externe });
    }

    res.set('Cache-Control', 'no-cache');
    res.json({
        defaut: AVATAR_DEFAUT,
        avatars: lire('/src/img/avatarpic/', false).concat(lire('/src/img/avatarpic/bot/', true)),
    });
});

// Sert UN fichier d'un dossier de passage. Même raison d'être que ci-dessus,
// et même garde : /prototypes est en 404 en production.
// ⚠️ On recompose le chemin avec `path.join` puis on vérifie que le résultat
// est bien DANS le dossier demandé — sinon « ../../.env » serait un nom de
// fichier valable.
app.get('/prototypes/avatars/fichier', (req, res) => {
    const dossier = typeof req.query.dossier === 'string' ? req.query.dossier : '';
    const f = typeof req.query.f === 'string' ? req.query.f : '';
    if (!dossier || !f || !/\.(webp|png|jpe?g|gif)$/i.test(f)) return res.status(400).end();
    const cible = path.resolve(dossier, f);
    if (path.dirname(cible) !== path.resolve(dossier)) return res.status(400).end();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(cible, (e) => { if (e && !res.headersSent) res.status(404).end(); });
});

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/src/html/home.html');
});

// ⚖️ Les deux pages legales.
//
// Elles ne sont pas la pour faire joli : GOOGLE REFUSE DE PUBLIER l application
// OAuth sans un lien public vers la politique de confidentialite, et tant qu elle
// reste « en Test » seuls des comptes inscrits a la main peuvent se connecter —
// avec, en prime, une session qui expire au bout de sept jours. Les retirer
// casserait donc la connexion Google, pas seulement l affichage.
//
// ⚠️ Les adresses sont SANS extension parce que c est ce qui est declare chez
// Google ; `express.static('src/html')` sert aussi `/confidentialite.html`, et
// c est sans importance ici — contrairement a l ancien `/question.html`, ces
// deux pages n ont rien a cacher.
//
// ℹ️ Le motif a quatre caracteres de `/:code` juste en dessous ne peut pas les
// avaler (quinze et dix lettres), mais on les declare avant par principe : c est
// l ordre qui protege toutes les autres adresses du site.
app.get('/confidentialite', (req, res) => {
    res.sendFile(__dirname + '/src/html/confidentialite.html');
});

app.get('/conditions', (req, res) => {
    res.sendFile(__dirname + '/src/html/conditions.html');
});

// 📮 LA PAGE DES RETOURS — bugs, suggestions, remarques.
// ⚠️ Declaree AVANT `/:code`, comme ses deux voisines : le motif a quatre
// caracteres ne peut pas l avaler (huit lettres), mais c est l ordre qui
// protege toutes les adresses du site, et on ne compte pas sur la longueur
// d un mot pour tenir une route.
app.get('/signaler', (req, res) => {
    res.sendFile(__dirname + '/src/html/signaler.html');
});

// 📖 LES REGLES DES MODES. Meme famille que les deux pages legales : les
// pages « a cote du jeu », celles du pied de page.
app.get('/regles', (req, res) => {
    res.sendFile(__dirname + '/src/html/regles.html');
});

// ❓ LA FAQ. Meme famille encore, meme feuille (legal.css). Une ancre
// (/faq#rejoindre) ouvre la question visee : c est ce qu on colle en chat.
app.get('/faq', (req, res) => {
    res.sendFile(__dirname + '/src/html/faq.html');
});

// 🏅 LES RANGS : les neuf paliers, et comment on gagne xp et rubis.
// ⚠️ La page charge `niveaux.js` par une balise `<script>` — le MEME fichier
// que le jeu. Recopier l echelle l aurait fait diverger au premier palier
// ajoute, et la page se serait mise a mentir sans que rien ne le signale.
app.get('/rangs', (req, res) => {
    res.sendFile(__dirname + '/src/html/rangs.html');
});

app.get('/classement', (req, res) => {
    res.sendFile(__dirname + '/src/html/classement.html');
});

// ════════════════════════════════════════════════════════════════
// 💎 LA BOUTIQUE
// ════════════════════════════════════════════════════════════════
// ⚠️ La page charge `titres.js` par une balise `<script>`, comme /rangs
// charge `niveaux.js` : le catalogue, les raretés et les prix vivent à UN
// endroit. Recopier soixante-cinq prix dans une page les aurait fait
// diverger au premier réglage, et la boutique se serait mise à afficher un
// prix que le serveur refuse.
// 🛍️ LA BOUTIQUE EST OUVERTE EN PRODUCTION depuis le 18 dec. 2026 (1.7). Elle avait ete
// fermee le 30 nov. 2026 ; ce qui suit explique pourquoi la garde, le jour ou il en
// faudrait une, va ICI et sur la route d achat, pas seulement dans le gabarit.
//
// ⚠️ LA GARDE EST ICI ET PAS SEULEMENT DANS LE GABARIT. Cacher les deux
// liens de l accueil ne ferme rien : l adresse se tape, et elle a deja ete
// partagee. On REDIRIGE plutot que de rendre 404 — la page a existe, un
// joueur qui revient dessus par un favori doit retomber sur le jeu, pas sur
// une erreur.
// ⚠️ ET LA ROUTE D ACHAT SE FERME AVEC ELLE, plus bas. Cacher la page en
// laissant `/api/boutique/acheter` ouverte, ce n est pas desactiver la
// boutique : c est la rendre invisible a ceux qui la cherchent et laisser
// depenser des rubis a ceux qui savent ou taper.
app.get('/boutique', (req, res) => {
    // 🛍️ OUVERTE EN PRODUCTION le 18 dec. 2026 (Adem), avec la 1.7. La garde d avant
    // (redirection vers / en production) est dans git.
    res.sendFile(__dirname + '/src/html/boutique.html');
});

app.get('/quetes', (req, res) => res.sendFile(__dirname + '/src/html/quetes.html'));

// 💰 ACHETER UN TITRE.
//
// ⚠️ LE PRIX NE VIENT JAMAIS DU NAVIGATEUR. La requête ne porte qu un
// identifiant ; le prix est relu dans le catalogue, ici. Accepter un prix
// envoyé par la page reviendrait à laisser le client fixer ce qu il paie.
//
// ⚠️ ET L IDENTITE NON PLUS. On ne lit pas un `playerId` du corps de la
// requête — n importe qui écrirait celui d un autre. C est le jeton Supabase
// qui dit qui achète, et c est Supabase qui le valide.
app.post('/api/boutique/acheter', async (req, res) => {
    // 🔒 Fermee en production avec la page, le 30 nov. 2026. ⚠️ Le message
    // est celui d un joueur, pas d un 404 : quelqu un peut arriver ici par un
    // onglet reste ouvert avant la fermeture.
    // 🛍️ Ouverte en production le 18 dec. 2026, avec la page. Seul « tout rendre » reste ferme en ligne.
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi pour acheter.' });

    // 🎨 UN OBJET DE RAYON (cadre, fond, bombe, bateau) : meme route, meme
    // garde, meme ecriture conditionnelle. Le titre garde son chemin d avant.
    const rayon = req.body && req.body.rayon;
    if (rayon && rayon !== 'titres') {
        const r = await comptes.acheterObjet(u.id, rayon, req.body.id);
        if (!r.ok) {
            const dits = {
                pas_en_vente: [400, 'Cet objet n’est pas en vente.'],
                colonnes_absentes: [503, 'La boutique est indisponible pour le moment.'],
                introuvable: [404, 'Compte introuvable.'],
                deja_possede: [409, 'Tu l’as déjà.'],
                trop_cher: [402, 'Il te manque ' + ((r.prix - r.solde) || 0).toLocaleString('fr-FR') + ' rubis.'],
                collision: [409, 'Ton solde vient de changer. Réessaie.'],
            };
            const [code, message] = dits[r.raison] || [500, 'L’achat a échoué.'];
            return res.status(code).json({ error: message, raison: r.raison });
        }
        poserCosmetiques(u.id, r.cos);
        comptes.noterAchat(u.id, rayon, req.body.id, r.depense);   // 🧾 sans l attendre
        const c = await comptes.lireCompte(u.id);
        if (c) poussierProfil(u.id, c);
        return res.json({ success: true, rubis: r.rubis, cosmetiques: r.cos, depense: r.depense });
    }

    const t = titres.TITRES_PAR_ID[req.body && req.body.titre];
    if (!t) return res.status(400).json({ error: 'Ce titre n’existe pas.' });
    // ⚠️ Les trois refus sont SEPARES et disent des choses différentes : un
    // titre qui se gagne n est pas un titre dont on n a pas fixé le prix.
    if (t.source !== 'boutique') return res.status(400).json({ error: 'Ce titre ne s’achète pas, il se gagne.' });
    if (t.prix === null) return res.status(400).json({ error: 'Ce titre n’est pas encore en vente.' });

    const r = await comptes.acheterTitre(u.id, t);
    if (!r.ok) {
        const dits = {
            eteint: [503, 'La boutique est indisponible pour le moment.'],
            introuvable: [404, 'Compte introuvable.'],
            colonnes_absentes: [503, 'La boutique est indisponible pour le moment.'],
            deja_possede: [409, 'Tu possèdes déjà ce titre.'],
            trop_cher: [402, 'Il te manque ' + ((r.prix - r.solde) || 0).toLocaleString('fr-FR') + ' rubis.'],
            // ⚠️ La collision n est PAS une erreur du joueur : deux écritures
            // se sont croisées. On le lui dit comme tel, et un second clic
            // passera.
            collision: [409, 'Ton solde vient de changer. Réessaie.'],
            ecriture: [500, 'L’achat n’a pas pu être enregistré.'],
        };
        const [code, message] = dits[r.raison] || [500, 'L’achat a échoué.'];
        return res.status(code).json({ error: message, raison: r.raison });
    }

    // ⚠️ LE PROFIL EST POUSSE SUR LES SOCKETS DU JOUEUR. Sans ça, la pastille
    // de rubis de l onglet où il joue garderait l ancien solde jusqu'à la fin
    // de la partie suivante — et il croirait avoir payé deux fois.
    poussierProfil(u.id, r.compte);
    comptes.noterAchat(u.id, 'titres', t.id, r.depense);   // 🧾 sans l attendre

    res.json({
        success: true,
        rubis: r.compte.rubis || 0,
        titres: Array.isArray(r.compte.titres) ? r.compte.titres : [],
        depense: r.depense,
    });
});

// 🎽 EQUIPER — un cosmetique, ou un titre (prefixe / suffixe).
// ⚠️ Le titre se PORTE ici aussi : la boutique est le seul endroit ou un
// joueur choisit ce qu il affiche. On ne porte que ce qu on possede.
app.post('/api/boutique/equiper', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    const rayon = req.body.rayon, id = req.body.id === undefined ? null : req.body.id;
    if (rayon === 'titres') {
        const c = await comptes.lireCompte(u.id);
        if (!c || !('titres' in c)) return res.status(503).json({ error: 'Indisponible.' });
        // ⚠️ PLUS D EMPLACEMENT VIDE (17 déc. 2026, Adem) : on ne retire pas un
        // titre, on en porte un autre. Le titre de depart est a tout le monde.
        const t = id ? titres.TITRES_PAR_ID[id] : null;
        if (!t) return res.status(400).json({ error: id ? 'Ce titre n’existe pas.' : 'Choisis un titre.' });
        const possedes = Array.isArray(c.titres) ? c.titres : [];
        if (t.source !== 'depart' && !possedes.includes(t.id)) return res.status(403).json({ error: 'Tu ne possèdes pas ce titre.' });
        const place = req.body.place === 'suffixe' ? 'suffixe' : 'prefixe';
        if (t && t.type !== place) return res.status(400).json({ error: 'Mauvais emplacement.' });
        const maj = await comptes.majCompte(u.id, { ['titre_' + place]: t ? t.id : null });
        if (!maj) return res.status(500).json({ error: 'Écriture impossible.' });
        poussierProfil(u.id, maj);
        return res.json({ success: true, prefixe: maj.titre_prefixe || titres.TITRE_DEPART.prefixe, suffixe: maj.titre_suffixe || titres.TITRE_DEPART.suffixe });
    }
    const r = await comptes.equiperObjet(u.id, rayon, id);
    if (!r.ok) return res.status(r.raison === 'pas_possede' ? 403 : 400).json({ error: 'Impossible d’équiper.', raison: r.raison });
    poserCosmetiques(u.id, r.cos);
    res.json({ success: true, cosmetiques: r.cos });
});

// 🧪 RENDRE TOUS MES ACHATS — pour reacheter et eprouver la boutique.
// ⚠️ FERMEE EN PRODUCTION : un remboursement integral a la demande serait
// une boutique ou rien ne coute. En local, la base est celle de prod, mais
// seul son propre compte est touche (le jeton dit qui).
app.post('/api/boutique/rendre-tout', async (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'Indisponible.' });
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    const r = await comptes.rendreAchats(u.id);
    if (!r.ok) return res.status(r.raison === 'collision' ? 409 : 500).json({ error: 'Impossible pour le moment.', raison: r.raison });
    poserCosmetiques(u.id, r.cos);
    await comptes.effacerAchats(u.id);   // le panneau ne garde pas trace de ce qui a ete rembourse
    const c = await comptes.lireCompte(u.id);
    if (c) poussierProfil(u.id, c);
    res.json({ success: true, rendus: r.rendus, rembourse: r.rembourse, rubis: r.rubis, titres: r.titres, prefixe: r.prefixe, suffixe: r.suffixe, cosmetiques: r.cos });
});

// 👁 LES VISITES DE LA BOUTIQUE (22 déc. 2026, docs/visites-boutique.sql)
// Qui ouvre la boutique, connecté ou non — un seul achat en quatre jours, et
// rien ne disait si c est l envie ou le chemin qui manque.
// ⚠️ Seule la PAGE /boutique pose `visite: true` : l accueil appelle aussi
// /api/boutique/moi (préférences « Titres »), ce ne serait pas une visite.
// Au plus une ligne par visiteur et par demi-heure (un F5 n est pas une visite).
// Hors production on n écrit rien, comme l historique (SANS_HISTORIQUE).
// Table absente : on se tait une minute, puis on réessaie.
const VISITES_VUES = new Map();
let visitesAbsenteA = 0;
function noterVisiteBoutique(corps, compte) {
    if (!corps || corps.visite !== true || !supabase || SANS_HISTORIQUE) return;
    if (Date.now() - visitesAbsenteA < 60000) return;
    const joueur = typeof corps.joueur === 'string' ? corps.joueur.slice(0, 60) : null;
    const clef = compte ? 'c:' + compte.id : (joueur ? 'j:' + joueur : null);
    if (!clef) return;
    const avant = VISITES_VUES.get(clef);
    if (avant && Date.now() - avant < 30 * 60000) return;
    VISITES_VUES.set(clef, Date.now());
    if (VISITES_VUES.size > 5000) VISITES_VUES.delete(VISITES_VUES.keys().next().value);
    const pseudo = compte ? (compte.pseudo || null)
        : (typeof corps.pseudo === 'string' ? corps.pseudo.slice(0, 30) : null);
    supabase.from('visites_boutique').insert({
        compte_id: compte ? compte.id : null, joueur, pseudo,
        connecte: !!compte, rubis: compte ? (compte.rubis || 0) : null,
    }).then(({ error }) => {
        if (!error) return;
        if (error.code === '42P01' || /visites_boutique/.test(error.message || '')) {
            visitesAbsenteA = Date.now();
            console.error('🚨 Table « visites_boutique » absente — passe docs/visites-boutique.sql.');
        } else console.error('Visites boutique :', error.message);
    }, () => {});
}

// 🖱️ QUI OUVRE QUOI : les icônes de l accueil et les pages (docs/clics-accueil.sql, onglet Visites du panneau).
// Même forme que les visites de la boutique : une ligne au plus par personne, par icône et
// par dix minutes, rien hors production, et une table absente ne gêne personne.
const CLICS_SUIVIS = ['notes', 'courrier', 'amis', 'quetes', 'page-quetes', 'page-classement', 'page-rangs'];
const CLICS_VUS = new Map();
let clicsAbsentsA = 0;
app.post('/api/clic', async (req, res) => {
    res.status(204).end();   // la page n attend rien
    try {
        const b = req.body || {};
        if (!CLICS_SUIVIS.includes(b.icone) || !supabase || SANS_HISTORIQUE || Date.now() - clicsAbsentsA < 60000) return;
        const u = b.jeton ? await comptes.verifierJeton(b.jeton) : null;
        const joueur = typeof b.joueur === 'string' && b.joueur ? b.joueur.slice(0, 60) : null;
        if (!u && !joueur) return;
        const clef = b.icone + ':' + (u ? u.id : joueur), avant = CLICS_VUS.get(clef);
        if (avant && Date.now() - avant < 10 * 60000) return;
        CLICS_VUS.set(clef, Date.now());
        if (CLICS_VUS.size > 5000) CLICS_VUS.delete(CLICS_VUS.keys().next().value);
        const { error } = await supabase.from('clics_accueil').insert({ icone: b.icone, compte_id: u ? u.id : null, joueur,
            pseudo: typeof b.pseudo === 'string' ? b.pseudo.slice(0, 30) : null });
        if (error) { clicsAbsentsA = Date.now(); console.error('🚨 Clics de l accueil :', error.message, '(docs/clics-accueil.sql passé ?)'); }
    } catch (e) { /* un compteur ne casse jamais rien */ }
});

// ════════════════════════════════════════════════════════════════
// 友 LES AMIS ET LE PARRAINAGE — le raccord de server-amis.js
// ════════════════════════════════════════════════════════════════
// Tout passe par la socket (`amis.ecouter`), dont l identite est prouvee. Seule l arrivee par
// un lien est une route : le visiteur n a pas encore de compte.
function versCompte(id, evt, d) {
    for (const [socketId, s] of io.sockets.sockets) if (s.data && s.data.compteId === id) io.to(socketId).emit(evt, d);
}
// Ou sont ces comptes en ce moment : { ligne } sur le site, { mode, code } dans un salon ou l on
// peut entrer (ou regarder). ⚠️ Un salon PRIVE donne son code lui aussi : c est un ami.
function presenceDe(ids) {
    const voulus = new Set(ids), la = new Map();
    if (!voulus.size) return la;
    for (const s of io.sockets.sockets.values()) if (s.data && voulus.has(s.data.compteId)) la.set(s.data.compteId, { ligne: true });
    for (const g of rooms.values()) {
        if (!g.isActive) continue;
        // 🔒 Salon privé : même un ami tape le code (Adem, 1er janv. 2027), donc il ne part pas.
        const ouvert = !g.inProgress || MODES_SPECTATEUR.has(g.lobbyMode), code = ouvert && g.public ? g.roomCode : null, prive = ouvert && !g.public, mode = g.lobbyMode === 'rivalry' ? 'classic' : g.lobbyMode;
        for (const p of [...g.players.values(), ...(g.spectateurs ? g.spectateurs.values() : [])]) {
            if (la.has(p.playerId) && !p.disconnectedAt && !p.parti && !p.pendingRemoval) la.set(p.playerId, { ligne: true, mode, code, prive });
        }
    }
    return la;
}
app.get('/ami/:code', (req, res) => res.redirect('/?ami=' + encodeURIComponent(String(req.params.code).slice(0, 8))));
app.get('/api/ami/:code', async (req, res) => {
    try { const q = await amis.quiInvite(req.params.code); res.json(q ? { ...q, trouve: true } : { trouve: false }); }
    catch (e) { res.json({ trouve: false }); }
});
function brancherAmis() {
    amis.brancher({
        cleDeCompte, presence: presenceDe, avatar: srcAvatarServeur,
        prevenir: (ids) => ids.forEach((id) => versCompte(id, 'amis-maj')),
        // Un palier recupere : son solde, sa bombe, ou son badge, sur toutes ses fenetres.
        recompense: async (id, r) => {
            const c = await comptes.lireCompte(id);
            if (c) poussierProfil(id, c);
            const l = (r.vip || (r.lot && r.lot.rayon)) && await comptes.lireCosmetiques(id);
            if (l) poserCosmetiques(id, l.cos);
            return c ? c.rubis || 0 : null;
        },
    });
}

// ✉️ LA MESSAGERIE — l enveloppe de la zone de profil (server-courrier.js).
// ⚠️ Le jeton du compte a chaque appel, comme la boutique : c est lui, jamais un
// identifiant envoye par la page, qui dit de quelle boite il s agit.
app.post('/api/courrier', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    try { res.json({ messages: await courrier.lire(u.id) }); }
    catch (e) { res.json({ messages: [] }); }
});
app.post('/api/courrier/lu', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    try { res.json({ success: await courrier.marquerLus(u.id, req.body.ids) }); }
    catch (e) { res.json({ success: false }); }
});
app.post('/api/courrier/prendre', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    try {
        const r = await courrier.prendre(u.id, req.body.id);
        if (!r.ok && r.raison !== 'deja') return res.status(r.raison === 'introuvable' ? 404 : 500).json({ error: 'Réessaie dans un instant.' });
        const c = await comptes.lireCompte(u.id);
        if (r.ok && c) {
            poussierProfil(u.id, c);
            if ((r.lot.objets || [r.lot]).some((x) => x.rayon && x.rayon !== 'titres')) {
                const lu = await comptes.lireCosmetiques(u.id);
                if (lu) poserCosmetiques(u.id, lu.cos);
            }
        }
        res.json({ success: true, deja: !r.ok, rubis: c ? c.rubis || 0 : null });
    } catch (e) { res.status(500).json({ error: 'Réessaie dans un instant.' }); }
});

// 任 LES QUÊTES (server-quetes.js). Sans jeton, les mêmes quêtes à zéro : un invité voit ce
// qu il gagnerait. Table absente ou base muette : `ferme`, et rien ne s affiche.
app.post('/api/quetes', async (req, res) => {
    const jeton = req.body && req.body.jeton;
    const u = jeton ? await comptes.verifierJeton(jeton) : null;
    if (jeton && !u) return res.status(401).json({ error: 'Connecte-toi.' });
    try {
        const [e, c] = await Promise.all([quetes.etat(u ? u.id : null), u ? comptes.lireCompte(u.id) : null]);
        res.json({ ...e, rubis: c ? c.rubis || 0 : null });
    } catch (e) { res.json({ ferme: true }); }
});
app.post('/api/quetes/prendre', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    if (!u) return res.status(401).json({ error: 'Connecte-toi.' });
    try {
        const r = await quetes.prendre(u.id, req.body.cles || req.body.cle);
        if (!r.ok && r.raison !== 'deja') return res.status(r.raison === 'ecriture' ? 500 : 409).json({ error: r.raison === 'introuvable' ? 'Cette quête est terminée.' : 'Réessaie dans un instant.' });
        const c = await comptes.lireCompte(u.id);
        if (r.ok && c) {
            poussierProfil(u.id, c);
            if (r.lots.some((x) => x.rayon)) { const lu = await comptes.lireCosmetiques(u.id); if (lu) poserCosmetiques(u.id, lu.cos); }
        }
        res.json({ success: true, deja: !r.ok, lots: r.lots || [], rubis: c ? c.rubis || 0 : null });
    } catch (e) { res.status(500).json({ error: 'Réessaie dans un instant.' }); }
});

// 👤 CE QUE LE JOUEUR POSSEDE ET CE QU IL PORTE, pour la boutique.
//
// ⚠️ Elle existe parce que la boutique est une page A PART : elle n a ni la
// socket de l accueil ni l évènement `compte-profil` qui porte le profil au
// jeu. Sans cette route, la page ne saurait ni le solde, ni la collection —
// elle afficherait soixante-cinq boutons « Acheter » sans savoir lesquels
// sont déjà payés.
app.post('/api/boutique/moi', async (req, res) => {
    const u = await comptes.verifierJeton(req.body && req.body.jeton);
    // ⚠️ PAS une erreur : un visiteur non connecté a le droit de REGARDER la
    // boutique. On rend un profil vide, la page affiche les prix et invite à
    // se connecter au moment d acheter.
    if (!u) {
        noterVisiteBoutique(req.body, null);
        return res.json({ connecte: false, rubis: 0, titres: [], prefixe: null, suffixe: null });
    }

    const c = await comptes.lireCompte(u.id);
    noterVisiteBoutique(req.body, c ? { id: u.id, pseudo: c.pseudo, rubis: c.rubis } : null);
    if (!c) return res.json({ connecte: false, rubis: 0, titres: [], prefixe: null, suffixe: null });
    const lu = await comptes.lireCosmetiques(u.id);
    res.json({
        connecte: true,
        // 🎨 null si la colonne manque : la page grise alors les quatre rayons.
        cosmetiques: lu ? lu.cos : null,
        pseudo: c.pseudo || null,
        // ⚠️ `avatar` et `xp` SERVENT LA CARTE, pas la vente. La boutique
        // rejoue la carte du salon pour montrer le titre en situation : sans
        // le portrait ni le rang (qui se déduit de l XP par `niveaux.js`),
        // ce serait un cadre vide avec un pseudo dedans.
        avatar: c.avatar || 'novice.png',
        xp: c.xp || 0,
        rubis: c.rubis || 0,
        titres: Array.isArray(c.titres) ? c.titres : [],
        prefixe: c.titre_prefixe || titres.TITRE_DEPART.prefixe,
        suffixe: c.titre_suffixe || titres.TITRE_DEPART.suffixe,
    });
});

// ════════════════════════════════════════════════════════════════
// 🏆 LE CLASSEMENT (docs/classement.md, docs/classement-vues.sql)
// ════════════════════════════════════════════════════════════════
// Une seule route pour tous les tableaux : le type, le mode et la période
// sont des paramètres. Six routes auraient partagé le même plancher, le
// même départage et la même mise en forme — et auraient divergé à la
// première retouche de l'une d'elles.
//
// ⚠️ LE NAVIGATEUR NE TOUCHE JAMAIS LA BASE. Les vues sont lues par
// `service_role`, depuis ici. C'est aussi ce qui permet d'appliquer les
// règles de lecture — plancher, bots, départage — à un seul endroit.

// Le plancher d'apparition, TOUS MODES CONFONDUS, comme en v1. Il se compte
// sur le TOTAL des parties du compte, jamais sur celles du mode affiché :
// « cinq parties de BombAnime pour figurer au classement de BombAnime »
// enfermerait chaque tableau dans ses habitués.
// 🚪 COMBIEN DE PARTIES POUR FIGURER AUX TABLEAUX CUMULES. Le Rang et les
// Records y échappent : voir leurs routes.
//
// ⚠️ PASSÉ DE DIX À UN LE 20 NOVEMBRE 2026, et c'est un arbitrage daté, pas un
// réglage définitif. Avec trois comptes inscrits, un plancher de dix laissait
// le classement VIDE — et un classement vide est pire qu'un classement
// imparfait : il donne l'impression que personne ne joue.
//
// ⚠️ MAIS UN SEUL NOMBRE POUR TOUS LES ONGLETS ÉTAIT UN AMALGAME, et c'est ce
// que le plancher par onglet ci-dessous répare. Les onglets ne mesurent pas la
// même chose :
//
//   • Parties, Série, 30 jours sont des CUMULS. À une partie on y est dernier,
//     ce qui est exact — le petit nombre n'y fausse rien, il s'y voit.
//   • Le taux de victoire est une MOYENNE. À une partie gagnée il affiche
//     100 %, trône en tête, et personne ne peut plus le lui prendre. Ce n'est
//     pas un classement, c'est une loterie que le premier arrivé remporte.
//
// D'où deux planchers : un pour le taux, un pour le reste.
//
// ℹ️ Et ça se corrige SANS DÉPLOIEMENT : les deux sont des variables
// d'environnement, relevables depuis Heroku — et la page suit toute seule,
// elle tient le nombre du serveur, onglet par onglet.
// ⚠️ CINQ PARTIES, ET PARTOUT, depuis le 7 déc. 2026 (demandé par Adem) :
// Rang et Records compris, qui n'avaient aucun plancher. Un compte ouvert
// pour une partie remplissait le bas de chaque tableau de lignes « 0
// d'affilée » ; cinq parties, c'est un joueur qui est revenu.
const CLASSEMENT_MIN_PARTIES = parseInt(process.env.CLASSEMENT_MIN_PARTIES, 10) || 5;
const CLASSEMENT_MIN_TAUX = parseInt(process.env.CLASSEMENT_MIN_TAUX, 10) || 5;
const CLASSEMENT_LIGNES = 50;

// 🚪 Le plancher de CET onglet-là, en un seul endroit — la route du tableau et
// celle de « ta place » doivent répondre la même chose, sans quoi un joueur
// lit « il te faut 5 parties » sur une ligne et figure au tableau sur l'autre.
//
// ⚠️ Zéro veut dire « aucun plancher », et c'est ce que la page attend pour
// faire DISPARAITRE la mention au lieu d'annoncer une règle inexistante.
function plancherDuClassement(type) {
    if (type === 'victoires') return Math.max(CLASSEMENT_MIN_TAUX, CLASSEMENT_MIN_PARTIES);
    return CLASSEMENT_MIN_PARTIES;
}

// 🚫 LES LIGNES À ZÉRO NE S'AFFICHENT PAS (7 déc. 2026). « 0 d'affilée »,
// « 0 % » ou « +0 XP ce mois-ci » n'est pas une place, c'est une absence :
// trente lignes de zéros en bas de l'onglet Streak ne disaient rien. La
// colonne à tester, onglet par onglet — absente, l'onglet ne peut pas
// produire de zéro (l'XP et les parties ne valent rien sous le plancher).
const CLASSEMENT_SANS_ZERO = { victoires: 'taux', serie: 'meilleure_serie', progression: 'xp_30j' };

// La colonne sur laquelle se compte le plancher. Sans mode : le total. Avec
// un mode : le total aussi, sauf pour le taux et la série, qui se mesurent
// sur les parties DU mode — voir la route du classement.
//
// 👥 `parties` ne compte que les parties à TROIS HUMAINS ou plus (7 déc.
// 2026) : le filtre vit dans les vues, docs/classement-vues.sql, et le
// plancher de cinq porte donc sur ces parties-là, onglet par onglet.
function colonnePlancher(type, mode) {
    if (!mode) return 'parties';
    return type === 'victoires' || type === 'serie' ? 'parties' : 'parties_total';
}

// ⚠️ Les modes classables ne sont pas tous les modes. `choice` n'est pas
// sorti, et `codanime` n'a pas de classement individuel défendable — la
// performance y est collective, un palmarès personnel y mentirait.
// ⚠️ `rivalry` N EST PAS DANS LA LISTE, et ses parties ne sont pas perdues
// pour autant : elles comptent dans « Tous », comme toutes les autres. Ce
// qui disparait, c est le FILTRE — parce que la Rivalite n est pas un mode,
// c est le reglage Format du quiz. Deux chips cote a cote pour les memes
// questions et le meme bareme faisaient croire a deux jeux differents.
const CLASSEMENT_MODES = ['classic', 'bombanime', 'rush', 'ascension', 'collect', 'dive', 'clash'];

// 🏅 Le record de chaque mode : ce qu'on y mesure, dans quel sens, et le
// réglage qui fait le seau de comparaison.
//
// ⚠️ LE SENS EST ICI ET NULLE PART AILLEURS. La colonne `score` ne le porte
// pas : on cherche le plus GRAND en BombAnime et en Rush, le plus PETIT en
// Ascension et en Collect, où le record est un temps. Écrit une fois, lu par
// la requête et par la page.
// ⚠️ UN SEUL SEAU PAR MODE, CELUI DES REGLAGES PAR DEFAUT — sauf BombAnime.
//
// La première version offrait un filtre par valeur jouée : « Rush en 60, en
// 90, en 120 », « Ascension à 10, 15, 20 étages ». C'était honnête mais ça
// éparpillait le palmarès en autant de tableaux presque vides, dont aucun
// n'était LE record du mode. Un record doit être unique pour avoir du prix.
//
// On fige donc le seau sur les réglages par défaut, et `defaut` le dit.
// ⚠️ C'est une règle de LECTURE : les parties jouées avec d'autres réglages
// sont enregistrées comme les autres, avec leur score. Le jour où l'on
// voudrait un palmarès « Rush en 120 », il suffira de changer cette ligne —
// rien n'aura été perdu.
//
// BombAnime est l'exception, et elle est justifiée : ses séries ne sont pas
// des réglages de difficulté, ce sont des SUJETS différents. Trouver 40
// personnages de Naruto et 40 toutes séries confondues ne sont pas la même
// performance, et aucun des deux n'est « le » record du mode.
const CLASSEMENT_RECORDS = {
    classic:   { libelle: 'Plus longue série de bonnes réponses', sens: 'max', unite: '',
                 seau: 'serie', defaut: 'overall', precision: 'toutes séries' },
    rivalry:   { libelle: 'Plus longue série de bonnes réponses', sens: 'max', unite: '',
                 seau: 'serie', defaut: 'overall', precision: 'toutes séries' },
    bombanime: { libelle: 'Personnages trouvés', sens: 'max', unite: '',
                 seau: 'serie', defaut: null, seauNom: 'Série' },
    // ⚠️ `defaut: null` ET NON 60 — c'est une correction, pas un réglage.
    // Tant qu'un mode a un `defaut`, la route ignore `req.query.seau` (« le
    // défaut l'emporte sur la demande ») : le classement de Rush ne pouvait
    // montrer QUE les manches de 60 s. Or la durée se règle à 60, 90 ou 120.
    // Les records des manches de 90 et de 120 étaient bien écrits en base, et
    // plus rien ne pouvait les afficher — la page restait vide sans le dire.
    // Avec `null`, les trois durées deviennent trois filtres, comme les séries
    // de BombAnime, et `/api/classement/seaux` ne liste que celles qui ont été
    // jouées : pas de bouton qui ne rendrait rien.
    //
    // ⚠️ `seauToutes` : LES TROIS DURÉES SONT TOUJOURS OFFERTES, même vides,
    // et c'est l'exception à la règle « jamais un filtre qui ne rendrait
    // rien ». Cette règle vaut pour les séries de BombAnime, dont il existe
    // une vingtaine : n'afficher que les jouées évite un mur de boutons
    // morts. Une durée, non — il y en a trois, fixées par le jeu, et elles
    // forment un axe. N'en montrer que deux ferait croire que Rush ne se
    // joue qu'en 90 et 120. Un seau vide affiche « Rien à montrer pour
    // l'instant », qui est vrai et se comprend. (Vérifié au rendu.)
    rush:      { libelle: 'Portraits trouvés d’affilée', sens: 'max', unite: '',
                 seau: 'duree', defaut: null, seauNom: 'Durée', seauUnite: 's',
                 seauPrefere: '120',   // la page s'ouvre sur 120 s (Adem, 13 déc. 2026)
                 seauToutes: RUSH_CONFIG.DUREES.map(String),
                 // 🎵 UN SECOND FILTRE, « Contenu » (12 déc. 2026) : une série
                 // d'openings n'est pas le même exploit qu'une série de portraits,
                 // les deux palmarès sont séparés. `nulVaut` : les manches d'avant
                 // le réglage ne portent pas `contenu` — elles étaient toutes des
                 // portraits sans le savoir, et `.eq` les aurait sorties pour
                 // toujours. Voir `filtreSecond`.
                 second: { cle: 'contenu', nom: 'Contenu', defaut: 'portraits', nulVaut: 'portraits',
                           valeurs: [{ valeur: 'portraits', label: 'Portraits' }, { valeur: 'pixel', label: 'Pixel' },
                                     { valeur: 'openings', label: 'Openings' }],
                           // 🟪 PIXEL N'EST PAS UNE VALEUR DE `contenu` (13 déc. 2026) : c'est
                           // un portrait joué avec `rendu: 'pixel'`. D'où `conditions`, qui
                           // remplace la règle simple pour les valeurs qu'elle nomme.
                           // ⚠️ Portraits exclut le pixel (sinon un record pixel
                           // compterait deux fois), en acceptant l'absence : les
                           // manches d'avant le réglage étaient des portraits normaux.
                           // ⚠️ Et Portraits comme Pixel ne comptent qu'en filtre « Tout » (Adem).
                           conditions: {
                               // ⚠️ Filtre « Tout » seulement (Adem, 13 déc. 2026) : un 80 en
                               // Romance aurait écrasé un 50 en Tout. Toutes les manches de Rush
                               // portent `filtre` depuis le premier jour, rien n'en sort par NULL.
                               portraits: { eq: { filtre: 'overall' }, ouNul: { contenu: 'portraits', rendu: 'normal' } },
                               pixel: { eq: { rendu: 'pixel', filtre: 'overall' } },
                           },
                           // Le filtre imposé, AFFICHÉ par la page à gauche du contenu
                           // (une seule puce, cochée) : que les joueurs sachent que leur
                           // manche en Romance ne compte pas.
                           fixe: { nom: 'Filtre', valeurs: { portraits: 'Tout', pixel: 'Tout' } },
                           libelles: { openings: 'Extraits trouvés d’affilée' } } },
    ascension: { libelle: 'Meilleur temps jusqu’au sommet', sens: 'min', unite: 's',
                 seau: 'etages', defaut: 15, precision: 'tour de 15 étages' },
    collect:   { libelle: 'Meilleur temps pour gagner', sens: 'min', unite: 's',
                 seau: 'main', defaut: 4, precision: 'main de 4 cartes' },
    // 🌊 Trois decisions d Adem, le 5 decembre 2026 :
    //   · LE SEAU EST LE NOMBRE DE QUESTIONS, au choix comme les series de
    //     BombAnime. Il se regle de 10 a 30 et change tout : quinze
    //     questions ne descendent pas aussi bas que trente. Les filtres ne
    //     montrent que les nombres reellement joues ; 15 passe devant (voir
    //     `seauPrefere`), c est le defaut du salon.
    //   · MELEE SEULEMENT (`filtres`). En tour par tour, les metres d une
    //     meme reponse se PARTAGENT entre ceux qui l ont donnee : on y
    //     descend moins, et melanger les deux rendrait le record de la
    //     melee imbattable pour l autre. Le tour par tour est ecrit en base
    //     quand meme — l afficher un jour, c est changer cette ligne.
    //   · PAS DE SANS-FOND : elle ne s enregistre pas du tout (`terminer`
    //     dans server-dive.js).
    dive:      { libelle: 'Mètres descendus', sens: 'max', unite: 'm',
                 seau: 'questions', defaut: null, seauNom: 'Questions',
                 seauPrefere: '15',
                 // Seulement ce que le salon propose : les parties jouees a 23
                 // questions, du temps du curseur libre, restent en base sans palmares.
                 seauToutes: ['10', '15', '20', '25', '30'], seauSeulement: true,
                 filtres: { tourParTour: 'false', sansFond: 'false' },
                 precision: 'en mêlée' },
    // ⚔️ Decision d Adem, le 6 decembre 2026 : LES REGLES PAR DEFAUT SEULEMENT.
    //
    // ⚠️ Clash est le seul mode SANS SEAU, et il ne peut pas en avoir un : ses
    // deux reglages sont justement les deux qui doivent valoir leur defaut.
    // Il ne reste donc rien sur quoi comparer — `filtres` fait tout le travail,
    // comme pour la melee de Dive. `seau: null` ET `defaut: null` : la route
    // n a aucun filtre a offrir, et la page ne doit pas en dessiner.
    //
    // ⚠️ Et c est une regle de LECTURE, comme partout ici : une partie jouee
    // avec « gagnant reste » ou sans montee s enregistre normalement, avec son
    // score. Le jour ou l on voudrait son palmares, c est cette ligne qui
    // change — rien n aura ete perdu.
    //
    // ℹ️ Les deux valeurs sont comparees EN TEXTE (`reglages->>`), d ou
    // `'true'` et non `true` : le jsonb rend une chaine.
    clash:     { libelle: 'Plus longue série de duels', sens: 'max', unite: '',
                 seau: null, defaut: null,
                 // ⚠️ `filtre: 'tout'` est la troisieme condition, ajoutee le
                 // 6 dec. 2026 avec le reglage du meme nom : une partie en
                 // « Protagonistes » se joue sur un casting plus petit et
                 // plus connu, donc une serie y est plus facile a tenir. La
                 // melanger au palmares general l aurait fausse.
                 // 🎯 ⚠️ `theme: 'fans'` est la QUATRIEME, et c est la plus
                 // importante : une serie de duels d episodes et une serie de
                 // duels de favoris ne sont pas le meme exploit. Melangees,
                 // la colonne aurait additionne deux jeux differents sous un
                 // seul libelle. Le jour ou l axe des episodes vaudra son
                 // palmares, ce n est PAS cette ligne qu on elargit — c est un
                 // SEAU qu on ouvre, et la raison invoquee plus haut pour ne
                 // pas en avoir tombe justement avec ce reglage : il y a
                 // desormais quelque chose a comparer.
                 //
                 // ⚠️⚠️ CE QUE CETTE CONDITION COUTE, ET IL FAUT LE SAVOIR :
                 // `reglages->>theme` est NULL sur les parties jouees AVANT
                 // aujourd hui, et `.eq` exclut NULL. Elles sortent donc du
                 // palmares, definitivement — on ne peut pas reecrire ce qui
                 // n a pas ete ecrit. Le prix est nul ici parce que Clash a
                 // UN JOUR et n est pas encore ouvert en ligne (`soon`) ;
                 // ⚠️ MAIS LA MEME LIGNE AJOUTEE DANS SIX MOIS VIDERAIT LE
                 // TABLEAU. Toute condition ajoutee a `filtres` se paie comme
                 // ca — c est deja ce qui s est passe le 6 dec. avec `filtre`.
                 filtres: { sousMode: 'nouveaux', montee: 'true', filtre: 'tout',
                            theme: 'fans' },
                 // ⚔️ MARATHON A L INFINI SEULEMENT (10 dec. 2026). ⚠️ `ouNul` et
                 // PAS `filtres` : ces deux champs n existent que depuis ce
                 // jour, et `.eq` exclurait toutes les parties d avant —
                 // exactement le prix decrit juste au-dessus. Un NULL y veut
                 // dire « joue avant le reglage », donc en Marathon infini.
                 ouNul: { mode: 'marathon', nbDuels: '0' },
                 precision: 'règles par défaut' },
};
// ⚠️ Les filtres fixes d un mode (`filtres`), appliques aux records ET a la
// liste de ses seaux : un bouton « 20 questions » qui n aurait que des
// parties en tour par tour rendrait un tableau vide.
// ⚠️ `ouNul` accepte la valeur OU l absence : c est la seule facon d ajouter
// une condition au palmares sans en sortir les parties d avant.
// 🎵 Le second filtre d'un record (le Contenu du Rush) : la valeur demandée
// si elle existe, sinon le défaut. Celle qui vaut aussi pour les parties
// d'avant le réglage (`nulVaut`) accepte l'absence.
function valeurSeconde(def, demande) {
    const sd = def && def.second;
    if (!sd) return null;
    return sd.valeurs.some((v) => v.valeur === demande) ? demande : sd.defaut;
}
function filtreSecond(q, def, demande) {
    const sd = def && def.second;
    if (!sd) return q;
    const v = valeurSeconde(def, demande);
    const cond = sd.conditions && sd.conditions[v];
    if (cond) {
        for (const [k, x] of Object.entries(cond.eq || {})) q = q.filter('reglages->>' + k, 'eq', x);
        for (const [k, x] of Object.entries(cond.ouNul || {})) q = q.or(`reglages->>${k}.is.null,reglages->>${k}.eq.${x}`);
        return q;
    }
    return v === sd.nulVaut
        ? q.or(`reglages->>${sd.cle}.is.null,reglages->>${sd.cle}.eq.${v}`)
        : q.filter('reglages->>' + sd.cle, 'eq', v);
}
function avecFiltresDuRecord(q, def) {
    for (const [k, v] of Object.entries(def.filtres || {})) q = q.filter('reglages->>' + k, 'eq', v);
    for (const [k, v] of Object.entries(def.ouNul || {})) {
        q = q.or(`reglages->>${k}.is.null,reglages->>${k}.eq.${v}`);
    }
    return q;
}

// Ce qu'on renvoie d'un compte. ⚠️ Pas l'identifiant : il n'a rien à faire
// dans une page publique, et le pseudo suffit à afficher une ligne.
// 🔑 QUI EST QUI AU CLASSEMENT : le COMPTE, jamais le pseudo — deux joueurs peuvent
// porter le même (« Kaitos » et « kaitos », 27 déc. 2026 : la page disait « TOI » aux
// deux). La page compare cette empreinte à celle de son propre identifiant ;
// l'identifiant lui-même ne sort pas, c'est lui qui désigne un joueur au moteur.
function cleDeCompte(id) {
    return id ? require('crypto').createHash('sha256').update(String(id)).digest('hex').slice(0, 16) : null;
}
function ligneDeClassement(r, valeur) {
    return {
        cle: cleDeCompte(r.compte_id),
        pseudo: r.pseudo,
        avatar: r.avatar || null,
        xp: r.xp || 0,
        titrePrefixe: r.titre_prefixe || titres.TITRE_DEPART.prefixe,
        titreSuffixe: r.titre_suffixe || titres.TITRE_DEPART.suffixe,
        parties: r.parties || 0,
        victoires: r.victoires || 0,
        taux: r.taux === null || r.taux === undefined ? null : Number(r.taux),
        serie: r.meilleure_serie || 0,
        valeur,
        vip: amis.estVip(r.compte_id) || undefined,
    };
}

// 🧪 DES JOUEURS POUR VOIR LA PAGE PLEINE — hors production uniquement.
//
// ⚠️ UN CLASSEMENT NE SE REGLE PAS A UNE LIGNE. Le podium, le dégradé des
// couleurs de rang sur le bord gauche, l'alignement des chiffres, le
// comportement d'un pseudo long : rien de tout ça ne se voit avec un seul
// joueur, et rien ne se devine en lisant le CSS. Il faut un tableau rempli.
//
// ⚠️ ET SURTOUT PAS DE FAUSSES LIGNES EN BASE. La tentation était d'écrire
// des parties fictives dans `parties_jouees` : elles seraient entrées dans
// un classement PUBLIC, mêlées aux vraies, et il aurait fallu se souvenir de
// les retirer — avec le risque d'en oublier une et de ne jamais savoir
// laquelle était vraie. Ici rien n'est écrit : les lignes sont fabriquées à
// la volée et meurent avec la réponse.
//
// ⚠️ `NODE_ENV === 'production'` REFUSE, et le test est dans ce sens : une
// variable absente doit FERMER la porte, jamais l'ouvrir. En ligne, `?demo`
// ne fait rien du tout.
const DEMO_NOMS = ['nahass', 'slayer', 'Kitsune822', 'Shinobi357', 'Senpai970', 'Hokage915',
    'Ronin802', 'Akuma_', 'TanjiroFan', 'Yuki', 'MomoNoSuke', 'Ryu', 'Hinata_sama',
    'Zoro', 'Levi', 'Gojo', 'Makima', 'Asuka', 'Nami', 'Kenshin', 'Bakugo', 'Mikasa',
    'Itachi', 'Sanji', 'Killua', 'Todoroki', 'Rem', 'Eren', 'Shanks', 'Ichigo'];
const DEMO_AVATARS = ['sasuke.webp', 'ninja.png', 'assassin.png', 'melody.png', 'knight.png',
    'girl.png', 'sorcier.png', 'totoro.png', 'novice.png', 'knight2.png'];

function classementDeDemo(type) {
    return DEMO_NOMS.map((pseudo, i) => {
        // Une décroissance douce plutôt que linéaire : elle traverse les huit
        // paliers, et c'est ce qui fait apparaître le dégradé de couleurs.
        const xp = Math.round(72000 * Math.pow(0.84, i)) + 120;
        const parties = Math.max(10, 160 - i * 5);
        const victoires = Math.max(0, Math.round(parties * (0.62 - i * 0.018)));
        const l = {
            pseudo, avatar: DEMO_AVATARS[i % DEMO_AVATARS.length], xp,
            titrePrefixe: i % 3 === 0 ? 'vagabond' : null,
            titreSuffixe: i % 3 === 0 ? 'delaube' : null,
            parties, victoires,
            taux: Math.round((victoires / parties) * 100),
            serie: Math.max(1, 15 - Math.floor(i / 2)),
            valeur: 0,
        };
        const v = {
            rang: xp, victoires: l.taux, serie: l.serie, parties,
            progression: Math.round(xp / 9), records: l.serie + 9,
        };
        l.valeur = v[type] === undefined ? xp : v[type];
        return l;
    });
}

// 🗃️ Trente secondes de cache par adresse (11 déc. 2026). L'accueil précharge
// désormais le classement en temps mort (cadre, voir `ouvrirInterne` dans
// app.js) : sans ce cache, chaque visiteur de l'accueil aurait coûté une
// requête de plus à la base, qu'il ouvre le classement ou non.
const classementCache = new Map();
app.get('/api/classement', (req, res, next) => {
    const cle = req.originalUrl;
    const c = classementCache.get(cle);
    if (c && Date.now() - c.t < 30000) return res.json(c.data);
    const json = res.json.bind(res);
    res.json = (data) => {
        if (res.statusCode === 200) {
            if (classementCache.size > 200) classementCache.clear();
            classementCache.set(cle, { t: Date.now(), data });
        }
        return json(data);
    };
    next();
});
app.get('/api/classement', async (req, res) => {
    if (req.query.demo && process.env.NODE_ENV !== 'production') {
        const t = String(req.query.type || 'rang');
        // ⚠️ LE VRAI LIBELLE DU MODE, pas un texte figé. La démo rendait
        // « Plus longue série » pour les six modes : on réglait donc l'écran
        // sur un cas qui n'existe pas, et l'on n'aurait jamais vu qu'un temps
        // d'Ascension et un nombre de personnages ne se présentent pas
        // pareil. Un banc qui ment sur la forme des données ne sert à rien.
        const m = CLASSEMENT_MODES.includes(String(req.query.mode))
            ? String(req.query.mode) : 'bombanime';
        return res.json({
            lignes: classementDeDemo(t),
            record: CLASSEMENT_RECORDS[m] || CLASSEMENT_RECORDS.bombanime,
            demo: true,
        });
    }
    if (!comptes.ACTIF) return res.json({ actif: false, lignes: [] });

    const type = String(req.query.type || 'rang');
    const mode = CLASSEMENT_MODES.includes(String(req.query.mode)) ? String(req.query.mode) : null;
    // `mois` = les trente derniers jours glissants. ⚠️ Et non le mois
    // calendaire : un classement qui se vide le 1er à minuit n'intéresse
    // plus personne le 2.
    const periode = req.query.periode === 'mois' ? 'mois' : 'all';

    try {
        // ── Les records : lus sur les parties, pas sur une vue ──
        // ⚠️ Ici on veut UNE ligne, celle de la meilleure performance, pas
        // un cumul. Et c'est le seul tableau où `avec_bots` intervient : la
        // règle est « pas de record dans une partie avec bot », et elle
        // s'applique à la lecture — la ligne, elle, a été écrite quand même.
        if (type === 'records') {
            const m = mode || 'bombanime';
            const def = CLASSEMENT_RECORDS[m];
            if (!def) return res.json({ lignes: [], seaux: [] });

            let q = supabase.from('parties_jouees')
                .select('compte_id, score, reglages, cree_le, comptes!inner(pseudo, avatar, titre_prefixe, titre_suffixe, xp, parties)')
                .eq('mode', m)
                .eq('avec_bots', false)
                .not('score', 'is', null)
                // ⚠️ Le plancher des records se lit sur le COMPTE (son
                // compteur de parties, tous modes confondus) : la table ne
                // porte qu'une partie par ligne. Et zéro n'est pas un record.
                .gte('comptes.parties', plancherDuClassement('records'))
                .gt('score', 0);
            if (periode === 'mois') {
                q = q.gte('cree_le', new Date(Date.now() - 30 * 86400000).toISOString());
            }
            // Le seau de comparaison : sans lui, un temps d'Ascension à
            // trois étages battrait tous les autres.
            //
            // ⚠️ LE DEFAUT L EMPORTE SUR LA DEMANDE. Quand le mode a des
            // réglages de référence (`defaut`), c'est eux et rien d'autre :
            // le client ne peut pas demander « Rush en 120 », parce qu'il n'y
            // a qu'un record de Rush. Seul BombAnime laisse choisir, ses
            // séries étant des sujets et non des difficultés.
            const seau = def.defaut !== null && def.defaut !== undefined
                ? def.defaut : req.query.seau;
            if (def.seau && seau !== undefined && seau !== '' && seau !== 'tous') {
                q = q.filter('reglages->>' + def.seau, 'eq', String(seau));
            }
            q = avecFiltresDuRecord(q, def);
            q = filtreSecond(q, def, req.query[def.second && def.second.cle]);
            // ⚠️ `cree_le` en SECOND critère, toujours croissant : à score
            // égal, le premier à l'avoir atteint passe devant.
            q = q.order('score', { ascending: def.sens === 'min' })
                 .order('cree_le', { ascending: true })
                 .limit(200);

            const { data, error } = await q;
            if (error) throw error;

            // ⚠️ UN SEUL RECORD PAR JOUEUR. Sans ce tamis, celui qui joue
            // beaucoup occuperait les dix premières lignes avec ses dix
            // meilleures parties — un palmarès de joueurs, pas de parties.
            const vus = new Set();
            const lignes = [];
            for (const r of data || []) {
                const c = r.comptes || {};
                if (!c.pseudo || vus.has(r.compte_id)) continue;
                vus.add(r.compte_id);
                lignes.push(Object.assign(
                    ligneDeClassement({ compte_id: r.compte_id, pseudo: c.pseudo, avatar: c.avatar, xp: c.xp,
                                        titre_prefixe: c.titre_prefixe, titre_suffixe: c.titre_suffixe },
                                       Number(r.score)),
                    { le: r.cree_le, reglages: r.reglages || {} }));
                if (lignes.length >= CLASSEMENT_LIGNES) break;
            }
            // ℹ️ Les records n'avaient AUCUN plancher jusqu'au 7 déc. 2026 :
            // ils ont désormais celui des autres onglets, et la page le dit.
            // Le libellé suit le second filtre (« Extraits trouvés d'affilée »).
            const v2 = valeurSeconde(def, req.query[def.second && def.second.cle]);
            const record = v2 && def.second.libelles && def.second.libelles[v2]
                ? Object.assign({}, def, { libelle: def.second.libelles[v2] }) : def;
            return res.json({ lignes, record, minParties: plancherDuClassement('records') });
        }

        // ── Les tableaux cumulés, lus sur les vues ──
        const vue = mode ? 'v_classement_mode' : 'v_classement';
        let q = supabase.from(vue).select('*');
        if (mode) q = q.eq('mode', mode);

        // ⚠️ LE PLANCHER PORTE SUR LE TOTAL… SAUF POUR LE TAUX ET LA SÉRIE
        // D'UN MODE (7 déc. 2026). Sur le total, MYSTIIIK trônait 2e du taux
        // d'Ascension avec « 1 victoire sur 1 » : cinq parties ailleurs lui
        // ouvraient un tableau où il n'en avait joué qu'une. Or le plancher
        // existe précisément contre ça (Adem : « 1 game 1 victoire, 3 games 3
        // victoires »). Ces deux mesures se calculent sur les parties DU
        // mode : c'est là qu'il faut les cinq. Les cumuls gardent le total.
        const colonneTotal = colonnePlancher(type, mode);
        // Le classement général par rang échappe au plancher : il mesure
        // l'xp d'une vie de compte, pas une moyenne — rien n'y est faussé
        // par le petit nombre. Le taux de victoire, lui, en demande plus que
        // les autres onglets : voir `plancherDuClassement`.
        // ⚠️ `plancher` ET NON `plancher > 1` : à un, le filtre a encore un
        // rôle — il écarte les comptes à ZÉRO partie, qui n'ont rien à faire
        // dans un tableau de parties jouées. Seul zéro lève le filtre.
        const plancher = plancherDuClassement(type);
        if (plancher) q = q.gte(colonneTotal, plancher);
        if (CLASSEMENT_SANS_ZERO[type]) q = q.gt(CLASSEMENT_SANS_ZERO[type], 0);

        const tris = {
            rang:        [['xp', false]],
            victoires:   [['taux', false], ['victoires', false]],
            parties:     [['parties', false]],
            serie:       [['meilleure_serie', false]],
            progression: [['xp_30j', false]],
        };
        for (const [col, asc] of (tris[type] || tris.rang)) {
            q = q.order(col, { ascending: asc, nullsFirst: false });
        }
        q = q.order('premiere_partie', { ascending: true, nullsFirst: false }).limit(CLASSEMENT_LIGNES);

        const { data, error } = await q;
        if (error) throw error;

        // ⚠️ LA VUE PAR MODE NE PORTE PAS L XP DU COMPTE (`v_classement_mode`,
        // docs/classement-vues.sql) : `ligneDeClassement` lisait donc 0, et
        // la page affichait « Novice I » a TOUT LE MONDE des qu on choisissait
        // un mode — Kaitos, Elite, compris. Relevé le 5 dec. 2026. On la
        // complete ici en UNE requete, plutot que de changer la vue : une
        // migration de plus a passer en production, c est une occasion de
        // plus de l oublier.
        if (mode && data && data.length) {
            const ids = data.map((r) => r.compte_id).filter(Boolean);
            if (ids.length) {
                const { data: xps } = await supabase.from('comptes').select('id, xp').in('id', ids);
                const parId = new Map((xps || []).map((c) => [c.id, c.xp]));
                for (const r of data) if (r.xp === undefined && parId.has(r.compte_id)) r.xp = parId.get(r.compte_id);
            }
        }

        const valeurs = {
            rang:        (r) => r.xp || 0,
            victoires:   (r) => (r.taux === null ? 0 : Number(r.taux)),
            parties:     (r) => r.parties || 0,
            serie:       (r) => r.meilleure_serie || 0,
            progression: (r) => r.xp_30j || 0,
        };
        const valeur = valeurs[type] || valeurs.rang;
        // ⚠️ LE SEUIL QUI S APPLIQUE A CET ONGLET-LA, pas la constante. Le
        // classement par rang y echappe (voir plus haut), les records aussi :
        // un nombre fige dans la page se serait mis a mentir sur deux onglets
        // sur six, et a mentir partout au premier changement de la variable
        // d environnement.
        res.json({
            lignes: (data || []).map((r) => ligneDeClassement(r, valeur(r))),
            minParties: plancher,
        });
    } catch (e) {
        // ⚠️ Les vues manquantes se disent, et une seule fois : sans ça on
        // cherche longtemps pourquoi la page est vide.
        if (e && (e.code === '42P01' || e.code === 'PGRST205' || /v_classement/.test(e.message || ''))) {
            console.error('🚨 Vues du classement absentes — passe docs/classement-vues.sql.');
            return res.json({ lignes: [], vuesAbsentes: true });
        }
        console.error('❌ Classement :', e.message);
        res.status(500).json({ error: 'Classement indisponible' });
    }
});

// 🔎 LA PLACE D UN JOUEUR, où qu'il soit dans le classement.
//
// ⚠️ CALCULEE EN BASE, PAS EN COMPTANT LES LIGNES RENDUES. La page n'en
// reçoit que cinquante : chercher le 312e dedans ne le trouverait jamais, et
// l'absence se lirait comme « ce joueur n'existe pas ». On compte donc
// combien le devancent, ce qui est une seule requête quel que soit son rang.
//
// Elle sert à deux choses d'un coup — la recherche d'un joueur, et la barre
// du bas qui montre au visiteur sa propre place. Deux routes auraient
// partagé exactement ce calcul.
app.get('/api/classement/joueur', async (req, res) => {
    const pseudo = String(req.query.pseudo || '').trim();
    // `id` : « ta place », demandée par l'identifiant du compte. `pseudo` : la recherche.
    const id = /^[0-9a-f-]{36}$/i.test(String(req.query.id || '')) ? String(req.query.id) : null;
    if (!pseudo && !id) return res.json({ trouve: false });

    const type = String(req.query.type || 'rang');
    const mode = CLASSEMENT_MODES.includes(String(req.query.mode)) ? String(req.query.mode) : null;

    if (req.query.demo && process.env.NODE_ENV !== 'production') {
        const faux = classementDeDemo(type);
        const i = faux.findIndex((l) => l.pseudo.toLowerCase() === pseudo.toLowerCase());
        if (i < 0) return res.json({ trouve: false });
        return res.json({ trouve: true, position: i + 1, total: faux.length, ligne: faux[i] });
    }
    if (!comptes.ACTIF) return res.json({ trouve: false });

    // ⚠️ Les records sont exclus : ils classent des PARTIES, pas des joueurs.
    // « Ta place » n'y veut rien dire — on y figure autant de fois qu'on a
    // joué, et le tableau n'en garde que la meilleure.
    if (type === 'records') return res.json({ trouve: false, horsSujet: true });

    const colonnes = { rang: 'xp', victoires: 'taux', parties: 'parties',
                       serie: 'meilleure_serie', progression: 'xp_30j' };
    const col = colonnes[type] || 'xp';
    const vue = mode ? 'v_classement_mode' : 'v_classement';
    const colonneTotal = colonnePlancher(type, mode);

    try {
        // ⚠️ `ilike` et non `eq` : on cherche « Nahass » comme « nahass ».
        let q = supabase.from(vue).select('*').limit(1);
        q = id ? q.eq('compte_id', id) : q.ilike('pseudo', pseudo);
        if (mode) q = q.eq('mode', mode);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || !data[0]) return res.json({ trouve: false });
        const moi = data[0];
        // ⚠️ Même trou que le tableau : la vue par mode n'a pas l'xp, et
        // « ta place » affichait « Novice I » à tout le monde.
        if (mode && moi.xp === undefined && moi.compte_id) {
            const { data: c } = await supabase.from('comptes').select('xp').eq('id', moi.compte_id).limit(1);
            if (c && c[0]) moi.xp = c[0].xp;
        }

        // ⚠️ Le joueur sous le plancher n'a pas de place : il n'est dans
        // aucun tableau. On le dit, plutôt que de lui donner un rang qu'il
        // ne verrait nulle part.
        //
        // ⚠️ LE PLANCHER DE L ONGLET DEMANDÉ, le même qu'au tableau. Les deux
        // routes lisent `plancherDuClassement` : si l'une répondait « il te
        // faut 5 parties » quand l'autre accepte le joueur, la barre du bas
        // contredirait la ligne que le joueur voit juste au-dessus.
        const plancher = plancherDuClassement(type);
        if (plancher && (moi[colonneTotal] || 0) < plancher) {
            return res.json({
                trouve: true, souslePlancher: true,
                parties: moi[colonneTotal] || 0, manque: plancher - (moi[colonneTotal] || 0),
            });
        }

        let c = supabase.from(vue).select('*', { count: 'exact', head: true }).gt(col, moi[col] || 0);
        let t = supabase.from(vue).select('*', { count: 'exact', head: true });
        if (mode) { c = c.eq('mode', mode); t = t.eq('mode', mode); }
        // ⚠️ LE MÊME PLANCHER SUR LES DEUX COMPTAGES. `devant` et `total` sont
        // la place et le dénominateur : filtrer l'un sans l'autre donnerait un
        // « 3e sur 47 » où les 47 incluent des joueurs absents du tableau.
        if (plancher) {
            c = c.gte(colonneTotal, plancher);
            t = t.gte(colonneTotal, plancher);
        }
        // 🚫 Et la même règle du zéro que le tableau : à zéro on n'y figure
        // pas, donc on n'a pas de place — on le dit au lieu d'un « 31e ».
        const sansZero = CLASSEMENT_SANS_ZERO[type];
        if (sansZero) {
            if (!(Number(moi[sansZero]) > 0)) return res.json({ trouve: true, aZero: true });
            t = t.gt(sansZero, 0);
        }
        const [devant, total] = await Promise.all([c, t]);

        const valeurs = {
            rang: (r) => r.xp || 0, victoires: (r) => (r.taux === null ? 0 : Number(r.taux)),
            parties: (r) => r.parties || 0, serie: (r) => r.meilleure_serie || 0,
            progression: (r) => r.xp_30j || 0,
        };
        res.json({
            trouve: true,
            position: (devant.count || 0) + 1,
            total: total.count || 0,
            ligne: ligneDeClassement(moi, (valeurs[type] || valeurs.rang)(moi)),
        });
    } catch (e) {
        res.json({ trouve: false });
    }
});

// ════════════════════════════════════════════════════════════════
// 🃏 LA CARTE D UN JOUEUR — au survol d un pseudo en salon
// ════════════════════════════════════════════════════════════════
//
// ⚠️ LE `playerId` D UN INSCRIT EST SON `compte_id`. Ce n est pas une
// commodite, c est la regle du projet : `socket.data.compteId === playerId`
// est ce que verifie `socketInscrite`, et le salon diffuse deja ce playerId
// a tout le monde. Il n y a donc RIEN de nouveau a exposer — et surtout pas
// d UUID de compte ajoute au gabarit du salon.
//
// ⚠️ CE QUI SORT EST DEJA PUBLIC : pseudo, avatar, xp, parties, victoires,
// taux, titre, place au classement. Tout cela se lit sur /classement. LES
// RUBIS SONT EXCLUS — le solde d un autre joueur ne le regarde pas, et c est
// la seule ligne du profil qui ne soit pas publique.
//
// ⚠️ ET LE NIVEAU N EST PAS ENVOYE : il se deduit de l xp par `niveaux.js`,
// que la page charge deja. Un niveau calcule ici et un autre calcule la
// auraient fini par se contredire — c est tout l interet du fichier partage.
const cartesJoueur = new Map();        // `playerId|mode` -> { t, carte }
const CARTE_TTL = 45 * 1000;
const CARTE_MAX = 400;

// ⚠️ UN CACHE, PARCE QUE C EST UN SURVOL. Le curseur traverse une liste de
// huit pseudos en deux secondes : sans lui, c est quarante requetes a
// Supabase pour un geste qui n en demande aucune. 45 s suffisent — les
// chiffres d un joueur ne bougent qu a la fin d une partie.
function cartePurger() {
    if (cartesJoueur.size <= CARTE_MAX) return;
    const vieux = Date.now() - CARTE_TTL;
    for (const [k, v] of cartesJoueur) if (v.t < vieux) cartesJoueur.delete(k);
    // Toujours trop ? On vide : un cache de survol qui gonfle est un cache
    // qui fuit, et le reconstruire coute une requete par joueur, pas plus.
    if (cartesJoueur.size > CARTE_MAX) cartesJoueur.clear();
}

app.get('/api/carte/:playerId', async (req, res) => {
    if (!comptes.ACTIF) return res.json({ trouve: false });
    const id = String(req.params.playerId || '');
    // ⚠️ UN UUID OU RIEN. Sans ce filtre, n importe quelle chaine part dans
    // une requete — et un identifiant mal forme fait repondre PostgREST par
    // une erreur 400 qu on compterait comme une panne.
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.json({ trouve: false });
    const mode = CLASSEMENT_MODES.includes(String(req.query.mode))
        ? String(req.query.mode) : null;

    const clef = id + '|' + (mode || '');
    const vu = cartesJoueur.get(clef);
    if (vu && Date.now() - vu.t < CARTE_TTL) return res.json(vu.carte);

    try {
        // 1. Tout ce qui concerne le joueur, en une ligne de vue.
        const { data, error } = await supabase.from('v_classement')
            .select('pseudo, avatar, xp, titre_prefixe, titre_suffixe, inscrit_le, parties, victoires, taux')
            .eq('compte_id', id).limit(1);
        if (error) throw error;
        const moi = data && data[0];
        if (!moi) {
            // ⚠️ On MET EN CACHE l absence, elle aussi : un salon plein
            // d invites, sans ca, rejouerait la requete a chaque survol pour
            // s entendre repondre la meme chose.
            const vide = { trouve: false };
            cartesJoueur.set(clef, { t: Date.now(), carte: vide });
            return res.json(vide);
        }

        // 2. Sa place au general : on compte ceux qui ont plus d xp. ⚠️ Pas
        //    de plancher de parties, comme le classement « rang » du site —
        //    c est le seul tableau ou tout le monde figure.
        const pGeneral = supabase.from('v_classement')
            .select('compte_id', { count: 'exact', head: true })
            .gt('xp', moi.xp || 0);

        // 3. Sa ligne dans le mode du salon, et 4. sa place dedans.
        const pMode = mode
            ? supabase.from('v_classement_mode')
                .select('xp_gagne').eq('compte_id', id).eq('mode', mode).limit(1)
            : Promise.resolve({ data: null });

        // 5. Sa DERNIERE partie de ce mode. ⚠️ `place` peut valoir null : la
        //    colonne est posterieure a la table, et les parties d avant ne
        //    la portent pas. Le client affiche alors un tiret.
        const pDerniere = mode
            ? supabase.from('parties_jouees')
                .select('place, joueurs').eq('compte_id', id).eq('mode', mode)
                .order('cree_le', { ascending: false }).limit(1)
            : Promise.resolve({ data: null });

        const [general, ligneMode, derniere] = await Promise.all([pGeneral, pMode, pDerniere]);

        let placeMode = null;
        const mm = ligneMode.data && ligneMode.data[0];
        if (mode && mm) {
            const { count } = await supabase.from('v_classement_mode')
                .select('compte_id', { count: 'exact', head: true })
                .eq('mode', mode).gt('xp_gagne', mm.xp_gagne || 0);
            placeMode = (count || 0) + 1;
        }

        const d = derniere.data && derniere.data[0];
        const carte = {
            trouve: true,
            pseudo: moi.pseudo,
            avatar: moi.avatar,
            xp: moi.xp || 0,
            titrePrefixe: moi.titre_prefixe || titres.TITRE_DEPART.prefixe,
            titreSuffixe: moi.titre_suffixe || titres.TITRE_DEPART.suffixe,
            depuis: moi.inscrit_le || null,
            parties: Number(moi.parties) || 0,
            victoires: Number(moi.victoires) || 0,
            taux: moi.taux === null || moi.taux === undefined ? null : Number(moi.taux),
            placeGenerale: (general.count || 0) + 1,
            placeMode,
            // ⚠️ `null` s il n a jamais joue ce mode, ET `{place: null}` s il
            // l a joue avant la colonne : les deux cas sont differents a
            // l ecran — « Première » contre « — ».
            dernier: d ? { place: d.place === null ? null : Number(d.place),
                           joueurs: Number(d.joueurs) || 0 } : null,
        };
        cartePurger();
        cartesJoueur.set(clef, { t: Date.now(), carte });
        res.json(carte);
    } catch (e) {
        // ⚠️ On NE MET PAS EN CACHE une panne : une table momentanement
        // injoignable condamnerait le joueur pour 45 s.
        res.json({ trouve: false });
    }
});

// ════════════════════════════════════════════════════════════════
// 👥 COMBIEN DE JOUEURS A CHAQUE PALIER — pour /rangs
// ════════════════════════════════════════════════════════════════
//
// ⚠️ DES `count` PAR TRANCHE D XP, ET SURTOUT PAS UNE LECTURE DES COMPTES.
// Rapatrier les xp pour les trier en Node marcherait aujourd hui — il y a
// une poignee de comptes. Mais PostgREST NE REND JAMAIS PLUS DE MILLE
// LIGNES par requete : il ne leve aucune erreur, il en rend mille, et l on
// croit avoir tout. Ce projet s est deja fait prendre le 13 septembre 2026
// quand la banque de questions a franchi ce seuil. Un effectif faux ne se
// verrait jamais : il serait simplement trop bas, en silence.
//
// ⚠️ LES BORNES VIENNENT DE `niveaux.js`, jamais d une liste ecrite ici. Un
// palier est un intervalle d xp cumulee : il commence au cumul de sa
// division I et s arrete a celui du palier suivant. Recopier ces nombres,
// c est les voir diverger au premier palier ajoute.
const RANGS_EFFECTIFS_TTL = 5 * 60 * 1000;
let rangsEffectifs = { t: 0, data: null };

// Les bornes, calculees UNE FOIS au demarrage depuis `RANGS`.
const BORNES_PALIERS = (() => {
    const bornes = [];
    const vus = new Set();
    for (const r of niveaux.RANGS) {
        if (vus.has(r.palier)) continue;
        vus.add(r.palier);
        bornes.push({ nom: r.palier, debut: r.cumul });
    }
    return bornes.map((b, i) => ({
        nom: b.nom,
        debut: b.debut,
        // ⚠️ `null` pour le dernier, et non un grand nombre : le sommet n a
        // pas de fin, et un plafond invente serait un jour atteint.
        fin: i + 1 < bornes.length ? bornes[i + 1].debut : null,
    }));
})();

app.get('/api/rangs/effectifs', async (req, res) => {
    if (!comptes.ACTIF) return res.json({ actif: false, paliers: [] });
    if (rangsEffectifs.data && Date.now() - rangsEffectifs.t < RANGS_EFFECTIFS_TTL) {
        return res.json(rangsEffectifs.data);
    }
    try {
        const comptages = await Promise.all(BORNES_PALIERS.map((b) => {
            let q = supabase.from('comptes')
                .select('id', { count: 'exact', head: true })
                .gte('xp', b.debut);
            if (b.fin !== null) q = q.lt('xp', b.fin);
            return q;
        }));
        // 🏅 LES TROIS PREMIERS DE CHAQUE PALIER, pour la fiche de /rangs.
        // ⚠️ Pseudo et avatar SEULEMENT, jamais l xp : la page tait les
        // seuils, et l xp des trois premiers d un palier les ferait deviner.
        // Ce sont des donnees deja publiques au classement, rien de plus.
        // ⚠️ Une panne ici ne casse pas les comptages : la fiche perd ses
        // visages, elle garde ses nombres.
        const tetes = await Promise.all(BORNES_PALIERS.map((b) => {
            let q = supabase.from('comptes')
                .select('pseudo, avatar')
                .gte('xp', b.debut)
                .order('xp', { ascending: false })
                .limit(3);
            if (b.fin !== null) q = q.lt('xp', b.fin);
            return q.then((r) => (r.error ? [] : r.data || []), () => []);
        }));
        const data = {
            actif: true,
            paliers: BORNES_PALIERS.map((b, i) => ({
                nom: b.nom,
                joueurs: comptages[i].count || 0,
                premiers: tetes[i].map((t) => ({ pseudo: t.pseudo || '', avatar: t.avatar || null })),
            })),
        };
        rangsEffectifs = { t: Date.now(), data };
        res.json(data);
    } catch (e) {
        // ⚠️ On NE MET PAS EN CACHE une panne : la page se passe de ces
        // nombres — elle n affiche simplement rien au survol — et retenter
        // dans cinq minutes vaut mieux que de rester muet jusqu au
        // redemarrage.
        res.json({ actif: false, paliers: [] });
    }
});

// Les seaux de comparaison réellement joués pour un mode : la page n'offre
// que des filtres qui rendent quelque chose.
//
// ⚠️ Fabriqués DEPUIS LES PARTIES et non écrits en dur. Une liste figée
// afficherait « 30 s » pour Rush des mois après sa disparition du barème, et
// manquerait le réglage ajouté la veille.
// 🕘 LES PARTIES RÉCENTES — la colonne de droite du classement (6 déc. 2026).
//
// ⚠️ TROIS JOUEURS AU MOINS, demandé tel quel : en dessous, « vainqueur »
// ne veut rien dire, et ce sont justement les parties qu'on aurait envie
// de forcer pour se voir affiché. ⚠️ Écrit en dur et PAS repris de
// `MIN_JOUEURS_COMPTEUR`, qui descend à 1 hors production (`SEUIL_DEV`) :
// la liste aurait montré des parties solo en local et pas en ligne.
const RECENTES_MIN_JOUEURS = 3;
// ⚠️ PUBLIQUE, donc on ne sort que cinq colonnes : jamais `reglages`.
// ⚠️ EN CACHE trente secondes : la page se recharge à chaque visite, et
// rien ne justifie une requête Supabase par visiteur pour une liste qui
// bouge toutes les cinq minutes.
// ℹ️ Les statistiques se calculent sur les cinquante dernières, pas sur
// toute la table : c'est ce qui se passe EN CE MOMENT qu'on montre.
let recentesCache = null, recentesA = 0;
app.get('/api/classement/recentes', async (req, res) => {
    if (recentesCache && Date.now() - recentesA < 30000) return res.json(recentesCache);
    try {
        const { data, error } = await supabase.from('game_history')
            .select('mode, players_count, winner_name, duration, created_at')
            .gte('players_count', RECENTES_MIN_JOUEURS)
            .order('created_at', { ascending: false })
            .limit(50);
        if (error) throw error;
        const lignes = (data || []).map((g) => ({
            // ⚠️ Rivalité repliée sur Classique, comme partout à l'écran.
            mode: g.mode === 'rivalry' ? 'classic' : g.mode,
            modeLabel: MODE_LABELS[g.mode === 'rivalry' ? 'classic' : g.mode] || g.mode,
            joueurs: g.players_count || 0,
            vainqueur: g.winner_name || null,
            duree: g.duration || 0,
            fin: g.created_at,
        }));
        const jour = Date.now() - 24 * 3600 * 1000;
        // ⚠️ Compté À PART, et pas sur les cinquante : un soir chargé en
        // aurait plafonné le chiffre à cinquante sans le dire.
        const { count: compte24h } = await supabase.from('game_history')
            .select('id', { count: 'exact', head: true })
            .gte('players_count', RECENTES_MIN_JOUEURS)
            .gte('created_at', new Date(jour).toISOString());
        const parMode = {}, parVainqueur = {};
        let joueurs = 0;
        for (const l of lignes) {
            joueurs += l.joueurs;
            parMode[l.modeLabel] = (parMode[l.modeLabel] || 0) + 1;
            // ⚠️ Un CAMP n'est pas un joueur : « Équipe A » gagnait le
            // titre de meilleur vainqueur sur six Codanime d'affilée.
            // L'accent peut arriver DÉCOMPOSÉ (E + accent combinant) : on
            // compare donc sans accents, sinon « Équipe » ne se reconnaît pas.
            l.equipe = !!l.vainqueur && /^(equipe|camp)\b/i
                .test(l.vainqueur.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
            if (l.vainqueur && !l.equipe) parVainqueur[l.vainqueur] = (parVainqueur[l.vainqueur] || 0) + 1;
        }
        const premier = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0] || null;
        const m = premier(parMode), v = premier(parVainqueur);
        recentesCache = {
            parties: lignes.slice(0, 10),
            minJoueurs: RECENTES_MIN_JOUEURS,
            stats: {
                dernieres24h: compte24h || 0,
                moyenneJoueurs: lignes.length ? Math.round(joueurs / lignes.length * 10) / 10 : 0,
                modeFavori: m ? { nom: m[0], parties: m[1] } : null,
                // ⚠️ Seulement s'il a gagné plus d'une fois : un « meilleur
                // vainqueur » à une victoire, c'est juste le dernier gagnant.
                vainqueurFavori: v && v[1] > 1 ? { nom: v[0], victoires: v[1] } : null,
                sur: lignes.length,
            },
        };
        recentesA = Date.now();
        res.json(recentesCache);
    } catch (e) {
        res.json({ parties: [], stats: null });
    }
});

app.get('/api/classement/seaux', async (req, res) => {
    // 🧪 ⚠️ LE SEAU DE DEMO SUIT LE MODE, comme le vrai. La première version
    // rendait « 60 · 90 · 120 » quel que soit le mode : on voyait donc une
    // DURÉE proposée sur BombAnime, qui n'en a pas, et sur Classique, qui
    // n'a aucun seau du tout. Un banc de démo qui ment sur la forme des
    // données fait régler l'écran sur un cas qui n'existe pas.
    if (req.query.demo && process.env.NODE_ENV !== 'production') {
        const m = String(req.query.mode || '');
        const def = CLASSEMENT_RECORDS[m];
        // ⚠️ Rien pour les modes à réglages figés : la démo doit montrer la
        // page telle qu'elle sera, pas une version avec des filtres en plus.
        if (!def || !def.seau || def.defaut !== null) return res.json({ seaux: [] });
        // ⚠️ Les durées de Rush ne sont pas des séries : une démo qui rendrait
        // « manganime » sur Rush ferait régler l'écran sur un cas faux.
        const faux = def.seau === 'duree'
            ? ['60', '90', '120']
            : ['overall', 'prota', 'manganime', 'naruto', 'onepiece', 'bleach', 'dragonball', 'pokemon'];
        return res.json({
            nom: def.seauNom,
            unite: def.seauUnite || '',
            seaux: faux.map((v, i) => ({ valeur: v, parties: 60 - i * 7 })),
        });
    }
    const mode = CLASSEMENT_MODES.includes(String(req.query.mode)) ? String(req.query.mode) : null;
    const def = mode && CLASSEMENT_RECORDS[mode];
    // Un mode dont le seau est figé n'offre aucun filtre : il n'a qu'un record.
    if (!def || !def.seau || def.defaut !== null) return res.json({ seaux: [] });
    try {
        const { data, error } = await filtreSecond(avecFiltresDuRecord(supabase.from('parties_jouees')
            .select('reglages').eq('mode', mode).eq('avec_bots', false)
            .not('score', 'is', null), def), def, req.query[def.second && def.second.cle]).limit(1000);
        if (error) throw error;
        const vus = new Map();
        for (const r of data || []) {
            const v = r.reglages && r.reglages[def.seau];
            if (v === undefined || v === null || v === '') continue;
            if (def.seauSeulement && !def.seauToutes.includes(String(v))) continue;
            vus.set(String(v), (vus.get(String(v)) || 0) + 1);
        }
        // ⚠️ Les seaux d'un AXE FERMÉ sont tous là, même à zéro — voir
        // `seauToutes` dans CLASSEMENT_RECORDS. `parties: 0` n'est pas qu'un
        // chiffre d'affichage : c'est lui qui dit au client de ne PAS choisir
        // ce seau par défaut.
        for (const v of def.seauToutes || []) if (!vus.has(String(v))) vus.set(String(v), 0);
        res.json({
            nom: def.seauNom,
            unite: def.seauUnite || '',
            // ⚠️ Les durées se rangent par VALEUR, pas par nombre de parties :
            // « 60 · 90 · 120 » est un axe, et le voir dans le désordre parce
            // qu'on a plus joué en 120 ferait chercher la logique. Les séries
            // de BombAnime, elles, n'ont pas d'ordre naturel : la plus jouée
            // devant reste le bon tri.
            // Le seau à ouvrir d'office s'il a des parties (15 questions pour
            // Dive : le défaut du salon, donc le plus comparable).
            prefere: def.seauPrefere || null,
            // 🎵 Le second filtre (Contenu du Rush) : toujours offert en entier,
            // c'est un axe de deux valeurs fixé par le jeu.
            second: def.second ? { cle: def.second.cle, nom: def.second.nom, valeurs: def.second.valeurs,
                                   fixe: def.second.fixe || null,
                                   valeur: valeurSeconde(def, req.query[def.second.cle]) } : null,
            // ⚠️ Le nombre de questions de Dive est un AXE, comme les durées :
            // « 10 · 15 · 20 » se range par valeur.
            seaux: [...vus.entries()]
                .sort(def.seau === 'duree' || def.seau === 'questions'
                    ? (a, b) => Number(a[0]) - Number(b[0])
                    : (a, b) => b[1] - a[1])
                .map(([v, n]) => ({ valeur: v, parties: n })),
        });
    } catch (e) {
        res.json({ seaux: [] });
    }
});

// 📊 LES DEUX SEUILS PAR MODE, pour la page des rangs.
//
// ⚠️ SERVIS PLUTOT QU ECRITS DANS LA PAGE. `XP_MODES` vit dans
// `server-comptes.js` et ne peut pas etre charge par le navigateur : une
// table recopiee a la main dans `rangs.html` aurait diverge au premier
// reglage change, et la page se serait mise a annoncer des seuils que le
// jeu n applique plus. C est le meme parti que `niveaux.js`, par un autre
// chemin — le fichier d un cote, une route de l autre.
//
// ⚠️ Rien de sensible : ces deux nombres, un joueur les decouvre de toute
// facon en jouant. Ce sont les MONTANTS d xp qu on ne publie pas, et ils ne
// sortent pas d ici.
// ⚠️ DEUX MODES SONT ECARTES DE CETTE LISTE, et pas du jeu :
//   • `rivalry` est le format EN EQUIPES du Classique, pas un mode a part.
//     Il porte les memes seuils, et le voir sur sa propre ligne donnait deux
//     entrees identiques qu on cherchait a distinguer.
//   • `choice` n est pas ouvert. Annoncer les seuils d un mode auquel on ne
//     peut pas jouer n apprend rien et promet une date.
// Les deux restent intacts dans `XP_MODES` : c est l AFFICHAGE qui les tait.
//   • `rumble`, tant qu il n est pas ouvert en ligne.
const BAREME_CACHES = new Set(['rivalry', 'choice', 'rumble']);

app.get('/api/bareme', (req, res) => {
    const out = {};
    for (const [mode, b] of Object.entries(comptes.XP_MODES || {})) {
        if (BAREME_CACHES.has(mode)) continue;
        out[mode] = {
            nom: MODE_LABELS[mode] || mode,
            joueurs: b.seuil,
        };
    }
    res.json({ modes: out });
});

// ════════════════════════════════════════════════════════════════
// 📮 LES RETOURS DES JOUEURS
// ════════════════════════════════════════════════════════════════
// Table `retours` (docs/retours.sql), fermee par RLS : le navigateur n y
// touche jamais, tout passe par ici.
//
// ⚠️ UN FREIN PAR IP, en memoire. Un formulaire public sans frein se remplit
// tout seul le jour ou quelqu un s en amuse, et c est la base de production
// qui encaisse. Trois envois par dix minutes suffisent largement a qui
// signale un vrai bug, et coupent court a tout le reste.
// ⚠️ EN MEMOIRE DU DYNO, donc oublie a chaque recyclage — comme les salons.
// C est un frein, pas une serrure : il arrete le remplissage distrait, pas
// quelqu un de determine. Pour celui-la il faudrait un stockage partage,
// qu on n a pas, et le jeu n en vaut pas la chandelle.
const freinRetours = new Map();
const RETOURS_FENETRE_MS = 10 * 60 * 1000;
const RETOURS_PAR_FENETRE = 3;

function retourTropFrequent(ip) {
    const maintenant = Date.now();
    const vus = (freinRetours.get(ip) || []).filter((t) => maintenant - t < RETOURS_FENETRE_MS);
    if (vus.length >= RETOURS_PAR_FENETRE) { freinRetours.set(ip, vus); return true; }
    vus.push(maintenant);
    freinRetours.set(ip, vus);
    // Un menage de temps en temps : sans lui la carte garde une entree par
    // visiteur jusqu au prochain redemarrage.
    if (freinRetours.size > 500) {
        for (const [k, v] of freinRetours) {
            if (!v.some((t) => maintenant - t < RETOURS_FENETRE_MS)) freinRetours.delete(k);
        }
    }
    return false;
}

const RETOUR_TYPES = new Set(['bug', 'suggestion', 'autre']);

// ⚠️ DEUX CODES, PAS UN. Une table absente se signale `42P01` quand l erreur
// vient de PostgreSQL, mais `PGRST205` quand c est PostgREST qui repond — et
// c est LUI qu on a en face via supabase-js. Mesure : la table manquante rend
// « PGRST205 / Could not find the table 'public.retours' in the schema cache »,
// avec un 404. Ne tester que `42P01` renvoyait donc « envoi impossible » au
// joueur la ou il fallait dire « le SQL n a pas ete passe ».
function tableAbsente(e) {
    return !!e && (e.code === '42P01' || e.code === 'PGRST205');
}

app.post('/api/retour', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });

    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip || 'inconnue';
    if (retourTropFrequent(ip)) {
        return res.status(429).json({ error: 'Doucement — réessaie dans quelques minutes.' });
    }

    const corps = req.body || {};
    const type = RETOUR_TYPES.has(corps.type) ? corps.type : 'bug';
    // ⚠️ On COUPE plutot que de refuser au-dela de 2000 : un joueur qui a
    // ecrit trois paragraphes ne doit pas les perdre sur un refus. La
    // contrainte SQL est la meme borne, elle n a donc jamais a mordre.
    const message = String(corps.message || '').trim().slice(0, 2000);
    if (message.length < 5) {
        return res.status(400).json({ error: 'Dis-nous un peu plus — cinq caractères au moins.' });
    }

    // Le pseudo passe au MEME tamis que celui du jeu : ce texte s affichera
    // dans le panneau, et rien ne dit qu il n ira jamais ailleurs.
    const pseudo = pseudoPropre(corps.pseudo) || null;
    const contact = String(corps.contact || '').trim().slice(0, 120) || null;

    // ⚠️ `auteur_id` n est accepte que s il s agit d un compte VERIFIE sur
    // cette socket… qu on n a pas ici, c est une route HTTP. On ne garde donc
    // l identifiant QUE s il a deja prouve un compte a un moment sur ce
    // processus : au pire il est faux et ne sert qu a nous, jamais a lui
    // donner un droit. Aucune decision ne depend de ce champ.
    const auteur = typeof corps.playerId === 'string' && estUnCompte(corps.playerId)
        ? corps.playerId : null;

    try {
        const { error } = await supabase.from('retours').insert({
            type, message, pseudo, contact, auteur_id: auteur,
            contexte: {
                // Ce que le navigateur dit de lui-meme. ⚠️ Pas d adresse IP :
                // elle n aide pas a reproduire un bug, et c est une donnee
                // personnelle de plus a proteger.
                agent: String(corps.agent || req.get('user-agent') || '').slice(0, 300),
                ecran: String(corps.ecran || '').slice(0, 40),
                page: String(corps.page || '').slice(0, 200),
            },
        });
        if (error) throw error;
        console.log(`📮 Retour reçu (${type})${pseudo ? ' de ' + pseudo : ''}`);
        res.json({ success: true });
    } catch (e) {
        if (tableAbsente(e)) {
            console.error('🚨 Table « retours » absente — passe docs/retours.sql.');
            return res.status(503).json({ error: 'Le formulaire n’est pas encore branché.' });
        }
        console.error('❌ Retour impossible :', e.message);
        res.status(500).json({ error: 'Envoi impossible pour le moment.' });
    }
});

// 🔗 Un code de salon dans l adresse : shonenmaster.com/YRWD.
//
// Rejoindre demandait cinq gestes a un viewer : quitter le stream, ouvrir un
// navigateur, taper le domaine, taper quatre caracteres, entrer un pseudo. Le
// lien en supprime deux — l hote colle une adresse dans son chat au lieu
// d epeler un code, et sur telephone c est la difference entre essayer et
// renoncer.
//
// ⚠️ Le motif est TRES etroit, et il doit le rester : quatre caracteres pris
// dans l alphabet des codes (ni I, ni L, ni O, ni 0, ni 1 — ils se confondent
// a l oral). Un /:code plus large avalerait /question, /prototypes, /saisie et
// tous les fichiers servis a la racine. Les minuscules sont acceptees, le
// client les remet en majuscules : personne ne tape un lien en capitales.
//
// 🔗 L'APERÇU DU LIEN (7 déc. 2026). Collé dans Discord, WhatsApp ou X, le
// lien d'un salon OUVERT montre la vignette de SON mode et le code dans le
// titre — « Salon K7QF · BombAnime ». Les robots ne lancent pas le script :
// tout doit être dans le HTML servi, d'où la réécriture des balises ici.
// ⚠️ UNE IMAGE PAR MODE, FABRIQUÉE D'AVANCE (`npm run apercus`,
// src/img/og-salon-*.jpg) : le serveur n'a aucune bibliothèque d'image, et
// en ajouter une pour écrire quatre lettres ne valait pas une dépendance
// native de plus au déploiement. Le code vit dans le titre, que Discord
// écrit en gras juste au-dessus de l'image.
// ⚠️ `?v=` + la date du fichier : Discord garde une image en cache bien
// plus longtemps que nous, une vignette régénérée doit changer d'adresse.
// ⚠️ Salon inconnu ou fermé : la page telle quelle, avec l'aperçu du site.
// Le client dira « code invalide », mais le lien partagé ne promet rien.
// ⚠️ Rien d'autre ne sort : ni joueurs, ni hôte, ni réglages. Le code est
// déjà dans l'adresse ; le mode, c'est ce que l'hôte veut faire savoir.
const APERCU_NOMS = { classic: 'Classique', rivalry: 'Classique', bombanime: 'BombAnime', rush: 'Rush',
    ascension: 'Ascension', collect: 'Collect', codanime: 'Codanime', dive: 'Dive', clash: 'Clash', rumble: 'Rumble' };
let pageAccueil = { mtime: 0, html: '' };
function htmlAccueil() {
    const chemin = __dirname + '/src/html/home.html';
    const m = fs.statSync(chemin).mtimeMs;
    if (m !== pageAccueil.mtime) pageAccueil = { mtime: m, html: fs.readFileSync(chemin, 'utf8') };
    return pageAccueil.html;
}
function versionApercu(id) {
    try { return Math.round(fs.statSync(__dirname + '/src/img/og-salon-' + id + '.jpg').mtimeMs).toString(36); }
    catch (e) { return null; }
}
app.get('/:code([A-HJ-NP-Za-hj-np-z2-9]{4})', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = roomParCode(code);
    const nom = room && APERCU_NOMS[room.lobbyMode];
    const id = room && (room.lobbyMode === 'rivalry' ? 'classic' : room.lobbyMode);
    const v = nom && versionApercu(id);
    if (!v) return res.sendFile(__dirname + '/src/html/home.html');
    const origine = process.env.NODE_ENV === 'production' ? 'https://shonenmaster.com' : req.protocol + '://' + req.get('host');
    const titre = 'Salon ' + code + ' · ' + nom + ' — rejoins la partie';
    const desc = 'Une partie de ' + nom + ' t\'attend sur ShonenMaster. Clique, choisis un pseudo, tu es dedans : sans compte, sans téléchargement.';
    const image = origine + '/og-salon-' + id + '.jpg?v=' + v;
    let html = htmlAccueil();
    const poser = (motif, valeur) => { html = html.replace(motif, (_, avant) => avant + valeur + '"'); };
    poser(/(<meta property="og:title" content=")[^"]*"/, titre);
    poser(/(<meta property="og:description"\s+content=")[^"]*"/, desc);
    poser(/(<meta property="og:url" content=")[^"]*"/, origine + '/' + code);
    poser(/(<meta property="og:image" content=")[^"]*"/, image);
    poser(/(<meta name="twitter:title" content=")[^"]*"/, titre);
    poser(/(<meta name="twitter:image" content=")[^"]*"/, image);
    res.type('html').set('Cache-Control', 'no-store').send(html);
});

// ============================================
// Routes de contrôle (appelées par l'hôte depuis /)
// ============================================

// ════════════════════════════════════════════
// 🔐 RÉSERVÉ À L'HÔTE
// Ces routes pilotaient le panel /admin, qui n'existe plus. Sans contrôle,
// n'importe quel visiteur pouvait fermer ou saboter la partie en cours —
// il n'y en a qu'une sur tout le serveur.
// ════════════════════════════════════════════
app.use('/admin', (req, res, next) => {
    // Le jeton désigne l'hôte ET son salon : plus besoin de le chercher ensuite
    req.room = roomParJeton(req.get('X-Host-Token'));

    // Ouvrir un salon, c'est précisément ce qu'on fait avant d'avoir un jeton.
    // Mais un jeton présenté et non reconnu reste une erreur : sans ce test,
    // l'hôte dont le salon a disparu en ouvrait un neuf en cliquant « fermer ».
    if (req.path === '/toggle-game' && !req.get('X-Host-Token')) return next();

    // ⚠️ Le PANNEAU du site n'est pas une route d'hôte : il ne pilote aucun
    // salon, il regarde le site entier. Un navigateur qui l'ouvre n'a pas de
    // jeton et n'en aura jamais. Ces chemins-là sont donc exemptés ici et
    // gardés par QUESTION_ADMIN_CODE, comme /question et /saisie.
    if (req.path === '/' || req.path.startsWith('/site/')) return next();

    if (!req.room) {
        return res.status(403).json({ error: "Réservé à l'hôte du salon" });
    }
    // ⏳ Toute ACTION de l'hôte (un POST : réglage, Rejouer, Retour, question
    // suivante…) prouve qu'il est là. Pas un GET : une lecture peut partir
    // toute seule, et elle garderait en vie un salon que personne ne regarde.
    if (req.method !== 'GET') {
        req.room.derniereActivite = Date.now();
        req.room.podiumDepuis = null;
        req.room._enJeu = !!req.room.inProgress;
    }
    next();
});

app.get('/admin/game-state', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    // 💣 Vérifier si le lobby BombAnime est plein
    const isBombanimeMode = gameState.lobbyMode === 'bombanime';
    const maxPlayers = plafondDuSalon(gameState);
    const isLobbyFull = gameState.players.size >= maxPlayers;

    res.json({
        isActive: gameState.isActive,
        roomCode: gameState.roomCode,
        phase: gameState.inProgress ? 'playing' : (gameState.isActive ? 'lobby' : 'idle'),
        players: Array.from(gameState.players.values()).map(p => ({
            username: p.username,
            playerId: p.playerId,
        })),
        playerCount: gameState.players.size,
        lobbyMode: gameState.lobbyMode,
        maxPlayers: maxPlayers,
        isLobbyFull: isLobbyFull
    });
});

// Ouvrir ou fermer un salon.
// Sans jeton : on en crée un et son créateur en devient l'hôte.
// Avec jeton : on ferme le sien, et lui seul.
app.post('/admin/toggle-game', async (req, res) => {
    if (req.room) {
        const gameState = req.room;
        console.log(`❌ Salon ${gameState.roomCode} fermé par son hôte`);
        // ⚔️ CLASH N'A PAS DE BOUTON « TERMINER » — retiré le 5 déc. 2026 sur
        // la demande d'Adem, « le bouton quitter fera le taff ». Pour que ce
        // soit vrai, c'est ICI que la partie se clôt : sinon l'Arène, qui n'a
        // aucune fin naturelle, ne serait JAMAIS écrite dans l'historique et
        // ne donnerait jamais d'XP. Fermer le salon est devenu la fin.
        // ⚠️ Avant `game-deactivated` et avant `fermerRoom`, et ça reste vrai
        // depuis que `terminer` ne diffuse plus rien : il RÉCOLTE les records
        // du salon pour la page classement, et il lui faut `players` encore
        // peuplé. Appelé après, le palmarès du mode serait resté vide.
        // ⚠️ `annoncer: false` : le salon se referme, un podium qui s'ouvrirait
        // une fraction de seconde avant l'accueil ne serait qu'un éclair.
        if (gameState.lobbyMode === 'clash' && gameState.clash && gameState.clash.active) {
            clash.terminer(gameState, { annoncer: false });
        }
        diffuser(gameState, 'game-deactivated');
        for (const s of io.sockets.adapter.rooms.get(gameState.roomCode) || []) {
            const sock = io.sockets.sockets.get(s);
            if (sock) { sock.leave(gameState.roomCode); sock.data.roomCode = null; }
        }
        fermerRoom(gameState);
        return res.json({ isActive: false });
    }

    // ⚠️ LISTE BLANCHE DES MODES, et surtout pas « si le mode vaut X ».
    //
    // Elle a été écrite pour la mesure temporaire du mot de passe — levée
    // depuis, le Classique s'ouvre librement et se garde par un plancher de
    // dix joueurs — mais elle RESTE, parce qu'elle protège autre chose :
    // `/admin/start-game` aiguille sur les modes qu'il connaît et retombe
    // SINON sur le quiz. Un mode inconnu — « Classic » avec une majuscule, ou
    // « pizza » — ouvrait donc un salon qui démarrait en Classique, en
    // contournant tout contrôle posé sur le nom du mode. Refuser ici est le
    // seul endroit qui ferme cette porte pour de bon.
    //
    // Le contrôle vient AVANT creerRoom : un refus ne doit pas laisser
    // derrière lui un salon fantôme que personne ne viendrait fermer.
    const MODES_CONNUS = ['classic', 'rivalry', 'rush', 'bombanime', 'collect', 'ascension', 'choice', 'codanime', 'dive', 'clash', 'rumble'];
    const modeDemande = (req.body && req.body.lobbyMode) || 'classic';

    if (!MODES_CONNUS.includes(modeDemande)) {
        return res.status(400).json({ error: 'Mode de jeu inconnu.' });
    }

    // ⚔️🔒 LE CODE DE CLASH — ACCÈS ANTICIPÉ (8 déc. 2026, demandé par Adem :
    // « mets Clash en production dispo mais pour ouvrir un salon faudra
    // rentrer le code »). Le mode est VISIBLE et sa carte se clique ; seule
    // l'ouverture d'un salon demande le code.
    //
    // ⚠️⚠️ LE CODE VIT DANS L'ENVIRONNEMENT, JAMAIS DANS LE DÉPÔT — celui-ci
    // est PUBLIC sur GitHub. Écrit en dur ici ou dans `app.js`, il se lirait
    // depuis la page du projet et n'ouvrirait plus rien à personne. C'est la
    // seule raison pour laquelle il faut une variable : ce n'est pas un
    // secret de sécurité, c'est un code qu'on partage en chat de stream.
    //
    // ⚠️ ET LE CONTRÔLE EST ICI, PAS DANS LA PAGE. Le drapeau `soon`
    // d'app.js est un garde-fou de PRODUIT : il grise une carte, il ne ferme
    // aucune route. C'est la leçon de la boutique — « cacher la page en
    // laissant l'API ouverte, ce n'est pas désactiver la boutique, c'est la
    // rendre invisible à ceux qui la cherchent ».
    //
    // ⚠️ SANS LA VARIABLE, ON REFUSE. Oubliée au déploiement, un repli
    // silencieux ouvrirait le mode à tout le monde, c'est-à-dire l'inverse
    // exact de ce qui est demandé. Même sens que `PANEL_ADMIN_CODE`.
    //
    // ⚠️ Et l'échec est RALENTI de 600 ms, comme le portail du panneau :
    // sans ça on essaie des milliers de codes à la seconde sur une route qui
    // n'a aucune autre barrière.
    //
    // ℹ️ Hors production le code n'est pas demandé : `test:clash-salon`
    // ouvre ses salons sans lui, et une suite n'a pas à dépendre d'un secret
    // pour faire son métier. Même montage que `soon: !EN_LOCAL`.
    // 🎴 COLLECT EST RETIRÉ DES MODES (9 déc. 2026). Sa carte a disparu de
    // l'accueil, mais `MODES_CONNUS` l'accepte toujours : sans cette garde la
    // route resterait ouverte à qui sait l'appeler — la leçon de la boutique.
    // Hors production il s'ouvre encore, pour que `test:collect-salon` tourne.
    if (modeDemande === 'collect' && process.env.NODE_ENV === 'production') {
        return res.status(403).json({ error: 'Ce mode n\'est plus disponible.' });
    }
    // 🗼 ASCENSION EST MASQUÉE EN LIGNE (10 déc. 2026), le temps de sa refonte.
    // Même garde, même raison : la carte cachée ne ferme rien à elle seule.
    if (modeDemande === 'ascension' && process.env.NODE_ENV === 'production') {
        return res.status(403).json({ error: 'Ce mode n\'est pas encore disponible.' });
    }

    // 闘 RUMBLE N'EST PAS ENCORE SORTI. Sa carte est grisée en ligne (`soon`
    // dans app.js) et la route fermée avec elle. À lever ensemble.
    if (modeDemande === 'rumble' && process.env.NODE_ENV === 'production') {
        return res.status(403).json({ error: 'Ce mode n\'est pas encore disponible.' });
    }

    // ⚔️ CLASH EST OUVERT À TOUS depuis la 1.4 (10 déc. 2026) : la garde
    // `CLASH_CODE` est partie avec l'accès anticipé. La forme d'un mode
    // entrouvert reste côté client (`code` dans `modes[]`, `.sm-mcode`) ;
    // la garde serveur se réécrit en six lignes, voir le commit 9834a84.

    const gameState = creerRoom();
    if (!gameState) {
        return res.status(503).json({
            error: 'Trop de salons ouverts en ce moment — réessaie dans un instant.',
        });
    }

    // 🆕 Récupérer le mode et les noms d'équipe depuis la requête
    const { lobbyMode, teamNames, bombanimeSerie, bombanimeTimer, bombanimeLives } = req.body || {};
    // On repart de la valeur validée plus haut : relire le corps de la requête
    // rouvrirait la porte que la liste blanche vient de fermer.
    gameState.lobbyMode = modeDemande;
    if (teamNames) gameState.teamNames = teamNames;

    // 🌊 Dive a besoin du socle AniList — 68 Mo une fois déplié, une seconde
    // de travail. On ne le charge donc PAS au démarrage du serveur mais ici,
    // à l'ouverture du premier salon qui s'en sert ; `charger()` est
    // idempotent et retourne la même promesse si deux salons partent
    // ensemble. On n'attend pas : l'hôte arrive dans le salon, règle sa
    // partie, et le socle est prêt bien avant qu'il clique sur Lancer.
    if (modeDemande === 'dive') anilist.charger();

    // 💣 Configuration BombAnime
    if (lobbyMode === 'bombanime') {
        // ⚠️ Le repli est le défaut d'etatNeuf(), jamais un nom écrit ici : il valait
        // « 'Naruto' » en dur, une seconde vérité qui écrasait la première.
        gameState.bombanime.serie = bombanimeSerie || gameState.bombanime.serie;
        gameState.bombanime.timer = bombanimeTimer || BOMBANIME_CONFIG.DEFAULT_TIMER;
        gameState.bombanime.lives = bombanimeLives || BOMBANIME_CONFIG.DEFAULT_LIVES;
    }

    console.log(`🎮 Mode: ${gameState.lobbyMode}${gameState.lobbyMode === 'bombanime' ? ` (${gameState.bombanime.serie})` : ''}`);

    // Le jeton ne part qu'ici, dans la réponse à celui qui vient d'ouvrir
    gameState.hostPlayerId = (req.body && typeof req.body.playerId === 'string')
        ? req.body.playerId : null;
    // 🌐 La porte choisie sur le pavé « Créer salon ». `=== true` : tout
    // autre chose (absent, "true", 1) laisse le salon privé.
    gameState.public = !!(req.body && req.body.public === true);

    res.json({
        isActive: true,
        roomCode: gameState.roomCode,
        hostToken: gameState.hostToken,
        // ⚠️ LE SALON DIT SES RÉGLAGES, le client ne les devine pas.
        // Sans ça, l hôte qui revenait à l accueil puis rouvrait un salon
        // gardait À L ÉCRAN les réglages de la session précédente, alors que
        // le serveur venait d en fabriquer un neuf avec ses défauts : le
        // tiroir annonçait « Bleach » et la manche se jouait en Naruto.
        // Voir `reglagesDuSalon`.
        reglages: reglagesDuSalon(gameState),
    });
});

// ============================================
// 🎴 COLLECT — réglages du salon
// ============================================
// L'hôte ne règle que la taille de main : l'objectif suit tout seul, parce
// qu'il ne se choisit pas séparément. À trois cartes en main, un set de trois
// exigerait toute la main d'un seul anime, sans réserve possible.
app.post('/admin/collect/set-main', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const n = parseInt(req.body && req.body.main, 10);
    if (!collect.BAREMES[n]) return res.status(400).json({ error: 'Taille de main hors barème' });
    gameState.collect.main = n;
    diffuser(gameState, 'collect-config', { main: n, regles: collect.BAREMES[n] });
    res.json({ success: true, main: n, regles: collect.BAREMES[n] });
});

// Huit animes au minimum, et le barème ne propose rien en dessous : à quatre,
// une main servie complète un set du premier coup une partie sur quatorze.
app.post('/admin/collect/set-animes', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const n = parseInt(req.body && req.body.animes, 10);
    if (!collect.CONFIG.ANIMES_POSSIBLES.includes(n)) {
        return res.status(400).json({ error: 'Nombre d\'animes hors barème' });
    }
    gameState.collect.nbAnimes = n;
    diffuser(gameState, 'collect-config', { animes: n });
    res.json({ success: true, animes: n });
});

// ============================================
// 🏔️ ASCENSION — réglages du salon
// ============================================
app.post('/admin/ascension/set-etages', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const n = parseInt(req.body && req.body.etages, 10);
    if (!ASCENSION_ETAGES.includes(n)) return res.status(400).json({ error: 'Nombre d\'étages invalide' });
    gameState.ascension.floors = n;
    diffuser(gameState, 'ascension-config', { floors: n });
    res.json({ success: true, floors: n });
});

app.post('/admin/ascension/set-timer', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const t = parseInt(req.body && req.body.timer, 10);
    if (!ASCENSION_TIMERS.includes(t)) return res.status(400).json({ error: 'Durée invalide' });
    gameState.ascension.timer = t;
    diffuser(gameState, 'ascension-config', { timer: t });
    res.json({ success: true, timer: t });
});

// ============================================
// 🌊 DIVE — réglages du salon
// ============================================
// Les cinq routes suivent le moule de Rush : refus si la partie tourne,
// validation contre DIVE_CONFIG, écriture, diffusion, réponse. Le client
// applique d'abord et annule si la route refuse (`applySetting`), donc une
// valeur refusée doit l'être AVANT d'avoir touché `gameState`.
app.post('/admin/dive/set-decor', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const d = req.body && req.body.decor;
    if (!DIVE_CONFIG.DECORS.includes(d)) return res.status(400).json({ error: 'Décor invalide' });
    gameState.dive.decor = d;
    diffuser(gameState, 'dive-config', { decor: d });
    res.json({ success: true, decor: d });
});

app.post('/admin/dive/set-questions', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const n = Math.round(parseInt(req.body && req.body.nb, 10) / DIVE_CONFIG.QUESTIONS_PAS) * DIVE_CONFIG.QUESTIONS_PAS;
    if (!(n >= DIVE_CONFIG.QUESTIONS_MIN && n <= DIVE_CONFIG.QUESTIONS_MAX)) {
        return res.status(400).json({
            error: `Entre ${DIVE_CONFIG.QUESTIONS_MIN} et ${DIVE_CONFIG.QUESTIONS_MAX} questions`,
        });
    }
    gameState.dive.questions = n;
    diffuser(gameState, 'dive-config', { questions: n });
    res.json({ success: true, questions: n });
});

// ⚠️ ROUTE INERTE DEPUIS LE 5 DÉCEMBRE 2026. Elle enregistre encore la
// valeur, mais le tirage l'ignore : server-dive.js passe `TOUT` ('difficile')
// à `Q.tirer`, quelle que soit `etat.difficulte`. Retrait temporaire voulu par
// Adem ; la ligne du panneau est commentée dans home.html. Pour rétablir :
// rendre `etat.difficulte` aux deux appels de `Q.tirer`, puis décommenter.
app.post('/admin/dive/set-difficulte', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    // L'ancien mot entre et ressort traduit : un onglet pas encore rechargé
    // envoie « expert », et il doit obtenir ce qu'il demande plutôt qu'un 400.
    const d = (req.body && req.body.difficulte) === 'expert'
        ? 'difficile' : (req.body && req.body.difficulte);
    if (!DIVE_CONFIG.DIFFICULTES.includes(d)) return res.status(400).json({ error: 'Difficulté invalide' });
    gameState.dive.difficulte = d;
    diffuser(gameState, 'dive-config', { difficulte: d });
    res.json({ success: true, difficulte: d });
});

app.post('/admin/dive/set-souffle', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const s = parseInt(req.body && req.body.souffle, 10);
    if (!DIVE_CONFIG.SOUFFLES.includes(s)) return res.status(400).json({ error: 'Souffle invalide' });
    gameState.dive.souffle = s;
    diffuser(gameState, 'dive-config', { souffle: s });
    res.json({ success: true, souffle: s });
});

// ⚠️ La SEULE route du lot qui reçoit une liste, et la seule qui peut la vider.
// Sans famille il n'y a plus de question à tirer : on refuse, et le bouton du
// client reste allumé puisqu'il annule sur erreur.
app.post('/admin/dive/set-familles', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const recues = (req.body && req.body.familles) || [];
    if (!Array.isArray(recues)) return res.status(400).json({ error: 'Familles invalides' });
    // On filtre contre la liste de référence plutôt que de faire confiance :
    // l'ordre vient de DIVE_CONFIG, les doublons disparaissent.
    const familles = DIVE_CONFIG.FAMILLES.filter((f) => recues.includes(f));
    if (!familles.length) return res.status(400).json({ error: 'Il faut au moins une famille' });
    gameState.dive.familles = familles;
    diffuser(gameState, 'dive-config', { familles });
    res.json({ success: true, familles });
});

// ⚠️ LE RYTHME DU SALON — tour par tour, ou mêlée.
//
// Tour par tour (par défaut) : une question pour tous en même temps, et les
// mètres d'une réponse se PARTAGENT entre ceux qui l'ont donnée. Mêlée :
// même suite de questions, mais chacun descend à son rythme et personne
// n'attend personne — le partage disparaît, faute de simultanéité.
//
// Comme les autres réglages du lot, il se refuse en pleine partie : le
// moteur distribue des minuteurs par joueur ou un seul pour le salon selon
// ce drapeau, et le changer en vol laisserait les deux moitiés en place.
app.post('/admin/dive/set-tour', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const tourParTour = !!(req.body && req.body.tourParTour);
    gameState.dive.tourParTour = tourParTour;
    diffuser(gameState, 'dive-config', { tourParTour });
    res.json({ success: true, tourParTour });
});

// 🏁 LE COMPTE À REBOURS FINAL (voir `FINALE_MS` dans DIVE_CONFIG). Refusé
// en pleine partie, comme les autres : il s'arme au moment où la moitié a
// fini, et l'éteindre après coup laisserait un minuteur sans réglage.
// 🔁 LES RÉPONSES DÉJÀ DITES (7 déc. 2026, Adem) : oui par défaut. Refusé en
// pleine partie comme les autres — changer la règle au milieu rendrait
// légale, ou interdite, une réponse que tout le monde a vue jouer autrement.
app.post('/admin/dive/set-redites', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const redites = !!(req.body && req.body.redites);
    gameState.dive.redites = redites;
    diffuser(gameState, 'dive-config', { redites });
    res.json({ success: true, redites });
});

app.post('/admin/dive/set-finale', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const finale = !!(req.body && req.body.finale);
    gameState.dive.finale = finale;
    diffuser(gameState, 'dive-config', { finale });
    res.json({ success: true, finale });
});

// ⚠️ LA PLONGÉE SANS FOND. Pas de nombre de questions : on descend tant
// qu'on tient, deux vies, et à zéro on remonte à la surface pour repartir.
// Le souffle perd une seconde par question jusqu'à cinq. Elle ne rapporte
// pas d'xp et n'entre pas dans l'historique — voir `terminer` dans
// server-dive.js, qui dit pourquoi.
app.post('/admin/dive/set-sansfond', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const sansFond = !!(req.body && req.body.sansFond);
    gameState.dive.sansFond = sansFond;
    diffuser(gameState, 'dive-config', { sansFond });
    res.json({ success: true, sansFond });
});

// ⚠️ LA SEULE SORTIE D'UNE PARTIE QUI N'EN A PAS. Les six autres modes
// finissent tout seuls — un nombre de manches, un chrono, un dernier
// survivant. La sans-fond, par construction, ne finit jamais : il faut
// donc que quelqu'un puisse dire stop, et ce quelqu'un est l'hôte. Le
// podium se calcule alors sur les records, pas sur les profondeurs du
// moment — celui qui vient de couler est à zéro.
app.post('/admin/dive/terminer', (req, res) => {
    const gameState = req.room;
    if (!gameState.inProgress || !gameState.dive.active) {
        return res.status(400).json({ error: 'Aucune plongée en cours' });
    }
    dive.terminer(gameState);
    res.json({ success: true });
});

// ⚔️ CLASH — les réglages du salon.
// ⚠️ QUATRE, ET PAS UN DE PLUS. Le reste du mode (l'écart exigé entre deux
// personnages, sa décroissance) est un équilibrage, pas un choix de partie :
// l'exposer donnerait un tiroir que personne ne saurait régler.
function diffuserReglagesClash(gameState) {
    const theme = clashMoteur.themeDe(gameState.clash);
    diffuser(gameState, 'clash-config', {
        sousMode: gameState.clash.sousMode,
        montee: gameState.clash.montee !== false,
        theme,
        themes: clashMoteur.themesDisponibles(),
        filtre: gameState.clash.filtre || 'tout',
        // ⚠️ Les listes partent À CHAQUE FOIS, et c'est volontaire : elles
        // pèsent quelques dizaines d'octets, et un client qui les aurait
        // reçues une seule fois à l'ouverture afficherait des comptes
        // périmés après un ajout au casting.
        // ⚠️ ET CELLE DES FILTRES DÉPEND DU THÈME : voir `filtresDuTheme`.
        filtres: clashMoteur.filtresDisponibles(theme),
        ...reglagesModeClash(gameState),
    });
}

// ⚔️ MARATHON ET SURVIE — les six réglages du mode (Adem, 10 déc. 2026).
// ⚠️ UN SEUL CONSTRUCTEUR pour les trois sorties (ouverture du salon,
// `/game/state`, `clash-config`) : un réglage ajouté à l'une et oublié dans
// une autre resterait figé sur l'écran de l'hôte entre deux salons.
function reglagesModeClash(gameState) {
    const c = gameState.clash;
    return {
        mode: c.mode === 'survie' ? 'survie' : 'marathon',
        nbDuels: c.nbDuels || 0,
        communs: c.communs !== false,
        chrono: c.chrono !== false,
        vies: c.vies || 2,
        mouvement: c.mouvement !== false,
    };
}

// 👥 AU DEUXIÈME JOUEUR, LE SALON PASSE TOUT SEUL EN SURVIE (Adem, 10 déc.
// 2026 — il passait le Marathon à 30 duels). Seul, on joue le Marathon à
// l'infini ; à plusieurs, c'est la Survie qui fait une partie : un vainqueur,
// et personne qui attend.
// ⚠️ SAUF SI L'HÔTE A DÉJÀ TOUCHÉ AU MODE OU AUX DUELS (`modeTouche`), et
// JAMAIS DANS L'AUTRE SENS — redevenu seul, on reste en Survie. Un réglage qui
// change sous les doigts de l'hôte se lit comme un bug.
function clashAjusterDuels(gameState) {
    const c = gameState.clash;
    if (gameState.lobbyMode !== 'clash' || gameState.inProgress) return false;
    if (c.modeTouche || c.nbDuels || c.mode === 'survie') return false;
    const ids = new Set();
    for (const p of gameState.players.values()) {
        if (p.playerId && !p.estBot && !p.pendingRemoval) ids.add(p.playerId);
    }
    if (ids.size < 2) return false;
    c.mode = 'survie';
    return true;
}

// ⚔️ Une route pour les six. ⚠️ La valeur est vérifiée contre `REGLAGES`,
// jamais prise telle quelle : une valeur inventée donnerait un tiroir qui
// affiche ce que la partie ignore.
app.post('/admin/clash/reglage', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const cle = req.body && req.body.cle;
    const v = req.body && req.body.valeur;
    const permis = clashMoteur.REGLAGES[cle];
    if (!permis || !permis.includes(v)) return res.status(400).json({ error: 'Réglage inconnu' });
    // ⚠️ L'Arène n'est plus un réglage (toujours commune) : la clef ne
    // s'ouvre que hors production, pour les suites — voir `etatNeuf`.
    if (cle === 'communs' && process.env.NODE_ENV === 'production') {
        return res.status(400).json({ error: 'Réglage inconnu' });
    }
    gameState.clash[cle] = v;
    if (cle === 'nbDuels' || cle === 'mode') gameState.clash.modeTouche = true;
    diffuserReglagesClash(gameState);
    // Le bot n existe qu en Survie : en sortir le retire, y entrer le propose.
    if (cle === 'mode') {
        if (!masterPermis(gameState)) retirerMaster(gameState);
        broadcastLobbyUpdate(gameState);
    }
    res.json({ success: true, ...reglagesModeClash(gameState) });
});

// 闘 RUMBLE — les réglages du salon. Un seul constructeur pour l'ouverture,
// `/game/state`, `rumble-config` et l'historique.
function reglagesRumble(gameState) {
    const r = gameState.rumble;
    return { mode: r.mode, nbDefis: r.nbDefis, fin: r.fin, format: r.format };
}
// Le salon joue-t-il en camps ? Le Format du quiz (`rivalry`), ou celui de Rumble en Points.
function salonEnCamps(gameState) {
    return gameState.lobbyMode === 'rivalry'
        || (gameState.lobbyMode === 'rumble' && rumbleMoteur.enEquipes(gameState.rumble));
}
app.post('/admin/rumble/reglage', (req, res) => {
    const gameState = req.room;
    if (gameState.lobbyMode !== 'rumble') return res.status(400).json({ error: 'Sans objet hors de Rumble' });
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const cle = req.body && req.body.cle;
    const v = req.body && req.body.valeur;
    const permis = Object.hasOwn(rumbleMoteur.REGLAGES, String(cle)) && rumbleMoteur.REGLAGES[cle];
    if (!permis || !permis.includes(v)) return res.status(400).json({ error: 'Réglage inconnu' });
    const avant = salonEnCamps(gameState);
    gameState.rumble[cle] = v;
    diffuser(gameState, 'rumble-config', reglagesRumble(gameState));
    const camps = salonEnCamps(gameState);
    if (camps !== avant) {
        // Entrer en équipes répartit aussitôt en alternance ; en sortir efface les camps.
        let i = 0;
        gameState.players.forEach((p, socketId) => {
            p.team = camps ? (i++ % 2) + 1 : null;
            const sock = io.sockets.sockets.get(socketId);
            if (sock) sock.emit('team-changed', { newTeam: p.team });
        });
        broadcastLobbyUpdate(gameState);
    }
    res.json({ success: true, ...reglagesRumble(gameState) });
});

app.post('/admin/clash/set-montee', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const v = !!(req.body && req.body.montee);
    gameState.clash.montee = v;
    diffuserReglagesClash(gameState);
    res.json({ success: true, montee: v });
});

// 🔍 Le filtre : quel sous-ensemble du casting on joue.
//
// ⚠️ LA VALEUR EST VERIFIEE CONTRE `FILTRES`, jamais prise telle quelle. Une
// chaine inventee aurait donne un vivier vide, donc un salon qui demarre et
// ne pose aucun duel — une panne muette, la pire sorte.
app.post('/admin/clash/set-filtre', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const v = String((req.body && req.body.filtre) || '');
    // ⚠️ VERIFIE CONTRE LES FILTRES DU THEME EN COURS, pas contre tous. Poser
    // « Protagonistes » sur les series aurait rendu un reglage affiche par le
    // tiroir et ignore par le tirage : `vivierDe` retombe sur « tout ».
    const theme = clashMoteur.themeDe(gameState.clash);
    if (!clashMoteur.filtresDuTheme(theme)[v]) return res.status(400).json({ error: 'Filtre inconnu' });
    gameState.clash.filtre = v;
    diffuserReglagesClash(gameState);
    res.json({ success: true, filtre: v });
});

// 🎯 LE THEME : l axe qu on compare. Favoris MAL, ou nombre d episodes.
//
// ⚠️ IL REMET LE FILTRE A « TOUT », et ce n est pas une politesse. Les
// filtres sont par theme : un salon pose sur « Protagonistes » puis bascule
// sur les series garderait un filtre qui n existe pas de ce cote. Le tirage
// s en sort (`vivierDe` retombe sur « tout »), mais le tiroir afficherait un
// reglage actif que rien n applique — un mensonge a l ecran, pas une panne.
app.post('/admin/clash/set-theme', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const v = String((req.body && req.body.theme) || '');
    if (!clashMoteur.THEMES[v]) return res.status(400).json({ error: 'Thème inconnu' });
    gameState.clash.theme = v;
    gameState.clash.filtre = 'tout';
    diffuserReglagesClash(gameState);
    res.json({ success: true, theme: v });
});

app.post('/admin/clash/set-sous-mode', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const v = req.body && req.body.sousMode;
    if (v !== 'reste' && v !== 'nouveaux') return res.status(400).json({ error: 'Sous-mode inconnu' });
    gameState.clash.sousMode = v;
    diffuserReglagesClash(gameState);
    res.json({ success: true, sousMode: v });
});

// ⚔️ CLASH — l'hôte arrête l'Arène. Il n'y a pas de fin naturelle : on
// enchaîne les duels tant qu'on veut, et une série ratée en relance une.
// C'est donc la SEULE porte de sortie, et celle qui écrit le classement.
app.post('/admin/clash/terminer', (req, res) => {
    const gameState = req.room;
    if (!gameState.inProgress || !gameState.clash.active) {
        return res.status(400).json({ error: 'Aucune partie de Clash en cours' });
    }
    clash.terminer(gameState);
    res.json({ success: true });
});

// ============================================
// ⚡ RUSH — réglages du salon
// ============================================
app.post('/admin/rush/set-duree', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const d = parseInt(req.body && req.body.duree, 10);
    if (!RUSH_CONFIG.DUREES.includes(d)) return res.status(400).json({ error: 'Durée invalide' });
    gameState.rush.duree = d;
    diffuser(gameState, 'rush-config', { duree: d });
    res.json({ success: true, duree: d });
});

app.post('/admin/rush/set-limite', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const t = parseInt(req.body && req.body.limite, 10);
    // Zéro veut dire « pas de limite par portrait » : le chrono global suffit
    const ok = t === 0 || (t >= RUSH_CONFIG.PERSO_MIN && t <= RUSH_CONFIG.PERSO_MAX);
    if (!ok) return res.status(400).json({ error: 'Limite invalide' });
    gameState.rush.tempsParPerso = t;
    diffuser(gameState, 'rush-config', { limite: t });
    res.json({ success: true, limite: t });
});

app.post('/admin/rush/set-filtre', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const f = req.body && req.body.filtre;
    if (!RUSH_FILTRES[f]) return res.status(400).json({ error: 'Filtre inconnu' });
    gameState.rush.filtre = f;
    gameState.rush.dejaVus = [];   // on change de lot : la mémoire du salon n'a plus d'objet
    diffuser(gameState, 'rush-config', { filtre: f });
    res.json({ success: true, filtre: f });
});

// ✖️ Le multiplicateur, oui ou non. Éteint, chaque bonne réponse vaut un
// point et le compteur redevient exactement la série d'avant.
app.post('/admin/rush/set-multiplicateur', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const on = !!(req.body && req.body.actif);
    gameState.rush.multiplicateur = on;
    diffuser(gameState, 'rush-config', { multiplicateur: on });
    res.json({ success: true, multiplicateur: on });
});

// 💡 Les jokers : deux par manche, pour passer un portrait sans casser sa
// série. Éteint, ils ne s'affichent pas du tout — et le serveur refuse
// l'événement, le réglage n'est donc pas qu'un habillage.
app.post('/admin/rush/set-jokers', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const on = !!(req.body && req.body.actif);
    gameState.rush.jokers = on;
    diffuser(gameState, 'rush-config', { jokers: on });
    res.json({ success: true, jokers: on });
});

// 🎵 Le contenu : portraits ou openings. ⚠️ On change de lot : la mémoire
// du salon (`dejaVus`) se vide, comme au changement de filtre.
app.post('/admin/rush/set-contenu', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const c = req.body && req.body.contenu;
    if (c !== 'portraits' && c !== 'openings') return res.status(400).json({ error: 'Contenu inconnu' });
    if (c === 'openings' && !rushOpening.estPret()) return res.status(400).json({ error: 'Openings indisponibles' });
    if (c === 'openings' && gameState.rush.rendu === 'pixel') return res.status(400).json({ error: 'Pas de sons en mode Pixel' });
    gameState.rush.contenu = c;
    gameState.rush.dejaVus = [];
    diffuser(gameState, 'rush-config', { contenu: c });
    res.json({ success: true, contenu: c });
});
// 🟪 Le mode : Normal ou Pixel. ⚠️ Pixel FORCE les portraits — le tiroir
// grise « Sons », et la route le redit pour qui l appellerait à la main.
app.post('/admin/rush/set-rendu', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const r = req.body && req.body.rendu;
    if (r !== 'normal' && r !== 'pixel') return res.status(400).json({ error: 'Mode inconnu' });
    gameState.rush.rendu = r;
    const maj = { rendu: r };
    if (r === 'pixel' && gameState.rush.contenu !== 'portraits') {
        gameState.rush.contenu = 'portraits';
        gameState.rush.dejaVus = [];
        maj.contenu = 'portraits';
    }
    diffuser(gameState, 'rush-config', maj);
    res.json({ success: true, ...maj });
});
app.post('/admin/rush/set-optype', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const t = req.body && req.body.opType;
    if (!rushOpening.typeValide(t) || !rushOpening.compte(t)) return res.status(400).json({ error: 'Type inconnu' });
    gameState.rush.opType = t;
    gameState.rush.dejaVus = [];
    diffuser(gameState, 'rush-config', { opType: t });
    res.json({ success: true, opType: t });
});
// ⏱️ « Timer son » : le temps d'un extrait, de 5 à 20 s (15 par défaut).
app.post('/admin/rush/set-temps-son', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const t = parseInt(req.body && req.body.temps, 10);
    if (!(t >= rushOpening.LIMITE_MIN && t <= rushOpening.LIMITE)) return res.status(400).json({ error: 'Temps invalide' });
    gameState.rush.tempsSon = t;
    diffuser(gameState, 'rush-config', { tempsSon: t });
    res.json({ success: true, tempsSon: t });
});

app.post('/admin/rush/set-sequence', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const partagee = !!(req.body && req.body.partagee);
    gameState.rush.sequencePartagee = partagee;
    diffuser(gameState, 'rush-config', { sequencePartagee: partagee });
    res.json({ success: true, sequencePartagee: partagee });
});

// 💣 Durée du tour, entre 5 et 10 secondes
app.post('/admin/bombanime/set-timer', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const t = parseInt(req.body && req.body.timer, 10);
    if (!(t >= BOMBANIME_CONFIG.MIN_TIMER && t <= BOMBANIME_CONFIG.MAX_TIMER)) {
        return res.status(400).json({ error: 'Durée invalide' });
    }

    gameState.bombanime.timer = t;
    console.log(`💣 Timer BombAnime : ${t}s`);
    diffuser(gameState, 'bombanime-config-updated', { timer: t, lives: gameState.bombanime.lives });
    res.json({ success: true, timer: t });
});

// 💣 La mèche : par tour (le défaut) ou continue, et son B.
//
// Une seule route pour les deux : ils ne veulent rien dire l un sans l autre,
// et l hôte les règle dans le même geste.
// L'ORDRE de passage de la bombe.
//
// En « horaire » (le défaut, l'ordre de toujours) elle tourne dans le cercle :
// chacun sait quand son tour vient, et prépare. En « aléatoire » elle désigne
// au hasard parmi ceux qui n'ont pas encore joué le tour en cours — tant qu'on
// n'est pas passé, ça peut être pour soi à chaque instant.
//
// ⚠️ Il ne se voit qu'à partir de TROIS joueurs : à deux, « passer une fois sur
// chacun » impose l'alternance, qui EST le sens horaire. Le réglage reste
// proposé quand même — le cacher selon le nombre de joueurs le ferait
// apparaître et disparaître pendant qu'on remplit le salon.
app.post('/admin/bombanime/set-ordre', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const o = req.body && req.body.ordre;
    if (o !== 'horaire' && o !== 'aleatoire') {
        return res.status(400).json({ error: 'Ordre invalide' });
    }

    gameState.bombanime.ordre = o;
    console.log(`🎯 Ordre BombAnime : ${o}`);
    diffuser(gameState, 'bombanime-config-updated', {
        timer: gameState.bombanime.timer,
        lives: gameState.bombanime.lives,
        meche: gameState.bombanime.meche,
        mecheB: gameState.bombanime.mecheB,
        ordre: gameState.bombanime.ordre,
        correcteur: gameState.bombanime.correcteur,
    });
    res.json({ success: true, ordre: o });
});

app.post('/admin/bombanime/set-meche', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    // ⚠️ On VALIDE TOUT avant d écrire quoi que ce soit. La première version
    // posait « meche » puis refusait un B hors bornes : l appel repartait en
    // 400 et le salon avait quand même changé de mode. Un refus ne doit rien
    // laisser derrière lui — c est la même règle que pour l ouverture d un
    // salon sous mot de passe.
    const m = req.body && req.body.meche;
    if (m !== undefined && m !== 'tour' && m !== 'continue') {
        return res.status(400).json({ error: 'Mèche invalide' });
    }

    let bRetenu = null;
    if (req.body && req.body.b !== undefined) {
        const b = parseFloat(req.body.b);
        if (!(b >= BOMBANIME_CONFIG.MECHE_B_MIN && b <= BOMBANIME_CONFIG.MECHE_B_MAX)) {
            return res.status(400).json({ error: 'Durée invalide' });
        }
        // Au demi-cran : le curseur n a pas à produire 3,27.
        bRetenu = Math.round(b * 2) / 2;
    }

    if (m !== undefined) gameState.bombanime.meche = m;
    if (bRetenu !== null) gameState.bombanime.mecheB = bRetenu;

    console.log(`🧨 Mèche : ${gameState.bombanime.meche} (B=${gameState.bombanime.mecheB})`);
    diffuser(gameState, 'bombanime-config-updated', {
        timer: gameState.bombanime.timer,
        lives: gameState.bombanime.lives,
        meche: gameState.bombanime.meche,
        mecheB: gameState.bombanime.mecheB,
        ordre: gameState.bombanime.ordre,
        correcteur: gameState.bombanime.correcteur,
    });
    res.json({ success: true, meche: gameState.bombanime.meche, mecheB: gameState.bombanime.mecheB });
});

// 💣 La mèche se consume-t-elle À L ÉCRAN ?
//
// ⚠️ Ce réglage ne touche PAS la durée de la mèche, seulement ce qu on en voit.
// Éteint, elle reste pleine du début à la fin : la bombe part sans prévenir.
//
// C est le dernier cran d une échelle que le mode suit depuis le début — aucun
// CHIFFRE à l écran, parce qu un compteur permet de résoudre la manche de tête ;
// une mèche qui raccourcit, qui dit « bientôt » sans dire « dans 4,2 s » ; et
// maintenant plus rien du tout, pour qui veut la surprise entière.
app.post('/admin/bombanime/set-meche-visuelle', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const on = req.body && req.body.visuelle === true;
    gameState.bombanime.mecheVisuelle = on;

    console.log(`🧨 Mèche visible à l'écran : ${on ? 'oui' : 'non'}`);
    diffuser(gameState, 'bombanime-config-updated', {
        timer: gameState.bombanime.timer,
        lives: gameState.bombanime.lives,
        meche: gameState.bombanime.meche,
        mecheB: gameState.bombanime.mecheB,
        mecheVisuelle: gameState.bombanime.mecheVisuelle,
        ordre: gameState.bombanime.ordre,
        correcteur: gameState.bombanime.correcteur,
    });
    res.json({ success: true, mecheVisuelle: gameState.bombanime.mecheVisuelle });
});

// ⌨️ LE CORRECTEUR — une lettre de tolérance, ou rien.
//
// Allumé (le défaut, le comportement de toujours), « zorro » vaut ZORO :
// une lettre fausse, une en moins ou une en plus, à condition qu'un SEUL
// personnage soit à cette distance. Éteint, il faut écrire juste.
//
// ⚠️ C'est un réglage de DIFFICULTÉ, pas de confort, et c'est pour ça qu'il
// se règle. Le correcteur enlève la frappe de l'équation pour ne garder que
// la mémoire — ce qu'on veut en général, et surtout au doigt. Mais sur les
// noms courts il ne s'applique déjà pas (plancher de cinq lettres sur la
// saisie) : les séries dont les personnages s'appellent GOKU, DEKU ou EREN
// se jouent donc à la lettre près de toute façon, et l'éteindre met tout le
// monde sur ce même pied.
//
// ⚠️ Et il s'éteint CÔTÉ SERVEUR, dans `validateBombanimeCharacter`. Un
// garde côté client ne tiendrait rien : c'est le serveur qui décide ce qui
// entre dans `usedNames`, et deux écrans s'en déduiraient des manches
// différentes.
app.post('/admin/bombanime/set-correcteur', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const on = req.body && req.body.correcteur === true;
    gameState.bombanime.correcteur = on;

    console.log(`⌨️ Correcteur BombAnime : ${on ? 'oui' : 'non'}`);
    diffuser(gameState, 'bombanime-config-updated', {
        timer: gameState.bombanime.timer,
        lives: gameState.bombanime.lives,
        meche: gameState.bombanime.meche,
        mecheB: gameState.bombanime.mecheB,
        mecheVisuelle: gameState.bombanime.mecheVisuelle,
        ordre: gameState.bombanime.ordre,
        correcteur: gameState.bombanime.correcteur,
    });
    res.json({ success: true, correcteur: gameState.bombanime.correcteur });
});

// 🔤 SHIRITORI — le perso doit commencer par la derniere lettre du precedent.
// Tout se decide ici, cote serveur (`validateBombanimeCharacter`), comme le
// correcteur : c est le serveur qui remplit `usedNames`.
app.post('/admin/bombanime/set-shiritori', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    gameState.bombanime.shiritori = req.body && req.body.shiritori === true;
    console.log(`🔤 Shiritori BombAnime : ${gameState.bombanime.shiritori ? 'oui' : 'non'}`);
    diffuser(gameState, 'bombanime-config-updated', { shiritori: gameState.bombanime.shiritori });
    res.json({ success: true, shiritori: gameState.bombanime.shiritori });
});

// ════════════════════════════════════════════
// ✅❌ LES RÉGLAGES DE CHOICE
// ════════════════════════════════════════════
// Toutes sous le garde-fou d'hôte (monté sur /admin) et toutes refusées
// en pleine partie : changer les vies à la troisième manche ferait vivre
// ou mourir quelqu'un sans qu'il l'ait vu venir.
function diffuserReglagesChoice(gameState) {
    diffuser(gameState, 'choice-config', {
        vies: gameState.choice.vies,
        duree: gameState.choice.duree,
        voirLesAutres: gameState.choice.voirLesAutres,
        serieFiltre: gameState.choice.serieFiltre,
    });
}

app.post('/admin/choice/set-vies', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const v = parseInt(req.body && req.body.vies, 10);
    if (v !== 1 && v !== 2) return res.status(400).json({ error: 'Nombre de vies invalide' });
    gameState.choice.vies = v;
    diffuserReglagesChoice(gameState);
    res.json({ success: true, vies: v });
});

app.post('/admin/choice/set-duree', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const d = parseInt(req.body && req.body.duree, 10);
    if (!choixVF.DUREES.includes(d)) return res.status(400).json({ error: 'Durée invalide' });
    gameState.choice.duree = d;
    diffuserReglagesChoice(gameState);
    res.json({ success: true, duree: d });
});

app.post('/admin/choice/set-voir', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    // ⚠️ `=== true` : une valeur molle ferait d'un `"false"` un oui, et le
    // réglage promet justement le contraire.
    gameState.choice.voirLesAutres = req.body && req.body.voir === true;
    diffuserReglagesChoice(gameState);
    res.json({ success: true, voirLesAutres: gameState.choice.voirLesAutres });
});

// Le filtre de série. ⚠️ On valide contre ce que la BANQUE contient
// vraiment, et pas contre une liste écrite à côté : les séries sortent de
// la saisie à la main, elles changent à chaque lot, et une liste figée
// aurait refusé la série ajoutée la veille.
app.post('/admin/choice/set-serie', async (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const s = (req.body && typeof req.body.serie === 'string') ? req.body.serie : 'overall';
    if (s !== 'overall') {
        const banque = await assurerBanqueVF(supabase);
        if (!(banque || []).some(q => q.serie === s)) {
            return res.status(400).json({ error: 'Série inconnue de la banque' });
        }
    }
    gameState.choice.serieFiltre = s;
    diffuserReglagesChoice(gameState);
    res.json({ success: true, serieFiltre: s });
});

// Ce que le tiroir du salon propose : les séries présentes en banque et
// leur compte. Il faut au moins trois énoncés pour tenir une partie, donc
// une série qui n'en a qu'un n'est pas proposée — on ne met pas dans le
// tiroir un choix qui fera refuser le démarrage.
app.get('/choice/series', async (req, res) => {
    try {
        const banque = await assurerBanqueVF(supabase);
        const parSerie = new Map();
        (banque || []).forEach(q => parSerie.set(q.serie, (parSerie.get(q.serie) || 0) + 1));
        const series = [...parSerie.entries()]
            .filter(([, n]) => n >= 3)
            .map(([nom, n]) => ({ nom, n }))
            .sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom));
        res.json({ success: true, total: (banque || []).length, series });
    } catch (e) {
        res.json({ success: true, total: 0, series: [] });
    }
});

// ══════════════════════════════════════════════════════════════
// 🕵️ CODANIME — les réglages du salon
// ══════════════════════════════════════════════════════════════
function diffuserReglagesCodanime(gameState) {
    diffuser(gameState, 'codanime-config', {
        // ⚠️ `series` au pluriel ; `serie` ne lui survit pas. Diffuser les
        // deux aurait voulu dire tenir leur accord à chaque écriture, pour
        // un client qu'on met à jour dans le même commit.
        series: Array.isArray(gameState.codanime.series) ? gameState.codanime.series : [],
        chrono: gameState.codanime.chrono,
        dureeTour: gameState.codanime.dureeTour,
        dureeIndice: gameState.codanime.dureeIndice,
        piege: gameState.codanime.piege,
        equipes: codanime.vueDesEquipes(gameState),
    });
}

// Le vivier de Codanime, relu à chaque appel comme ailleurs : on ajoute des
// portraits dans le fichier sans redémarrer.
function vivierCodanime() {
    delete require.cache[require.resolve('./codanimedata.json')];
    return require('./codanimedata.json').personnages || [];
}

// Ce que le tiroir a le droit de proposer. ⚠️ CALCULÉ DEPUIS LES DONNÉES, à
// chaque appel : une série entre dans la liste le jour où elle atteint
// vingt-cinq portraits, sans qu'on touche au code. Une liste écrite à la main
// aurait proposé des séries incapables de remplir un plateau.
app.get('/api/codanime-series', (req, res) => {
    res.json(codanimeMoteur.seriesJouables(vivierCodanime()));
});

// ⚠️ LA ROUTE PREND UNE LISTE, ET ELLE ACCEPTE ENCORE UNE CHAÎNE. Le
// réglage était une série unique ; il en prend plusieurs, qu'on réunit
// pour n'en faire qu'un seul vivier mélangé. L'ancienne forme reste
// reçue parce que la route s'appelle à la main, et qu'un `curl` écrit
// l'an dernier n'a pas à devenir faux.
// ⚠️ LA LISTE VIDE EST LÉGITIME : elle veut dire « tout le vivier ». La
// refuser obligerait l'écran à empêcher de décocher la dernière case,
// c'est-à-dire un bouton qui ne répond pas pour protéger un état qui a
// déjà un sens.
app.post('/admin/codanime/set-series', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const brut = req.body && (req.body.series !== undefined ? req.body.series : req.body.serie);
    const liste = (Array.isArray(brut) ? brut : [brut])
        .map(s => String(s || ''))
        .filter(Boolean);

    // On valide contre le VIVIER, pas contre une liste figée : une série qui
    // n'a plus ses vingt-cinq portraits ne doit plus pouvoir être choisie.
    if (!codanimeMoteur.seriesValides(vivierCodanime(), liste)) {
        return res.status(400).json({ error: 'Série inconnue ou trop courte' });
    }

    // « Overall » annule les autres : la réunion de « tout » et de n'importe
    // quoi reste « tout ». On le range en liste vide, qui est sa forme.
    gameState.codanime.series = liste.includes(codanimeMoteur.SERIE_DEFAUT) ? [] : liste;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, series: gameState.codanime.series });
});

// Le temps de réflexion de l'espion. Il était fixe ; il se règle
// maintenant de 20 à 180 s par pas de 20 — voir `dureeIndiceValide`.
app.post('/admin/codanime/set-duree-indice', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const d = parseInt(req.body && req.body.duree, 10);
    if (!codanimeMoteur.dureeIndiceValide(d)) {
        return res.status(400).json({ error: 'Durée hors bornes' });
    }
    gameState.codanime.dureeIndice = d;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, dureeIndice: d });
});

app.post('/admin/codanime/set-chrono', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    // ⚠️ `=== true` et pas une valeur molle : un « "false" » venu d'un
    // formulaire est une chaîne non vide, donc vrai.
    gameState.codanime.chrono = req.body && req.body.chrono === true;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, chrono: gameState.codanime.chrono });
});

app.post('/admin/codanime/set-duree', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    const d = parseInt(req.body && req.body.duree, 10);
    // ⚠️ On vérifie aussi le PAS, pas seulement les bornes : le curseur ne
    // peut produire que des multiples de 15, mais la route s'appelle à la
    // main aussi — et une durée de 83 s n'aurait aucune raison d'exister.
    if (!codanimeMoteur.dureeValide(d)) {
        return res.status(400).json({ error: 'Durée hors bornes' });
    }
    gameState.codanime.dureeTour = d;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, dureeTour: d });
});

// ⚠️ LE PIEGE. Il est la PAR DEFAUT : c'est lui qui fait qu'un indice a 4
// est un pari et non un calcul — sans lui, un espion annonce toujours le
// maximum, puisque se tromper ne coute qu'un tour. L'eteindre ne retire pas
// une carte, il la change en PASSANT : la grille reste a vingt-cinq et les
// deux camps gardent leurs 9 et 8, sinon desactiver le piege raccourcirait
// aussi la partie.
app.post('/admin/codanime/set-piege', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    gameState.codanime.piege = req.body && req.body.piege === true;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, piege: gameState.codanime.piege });
});

// ⚠️ LES NOMS SE RÈGLENT AVANT LA PARTIE, COMME L'ASSASSIN, et le refus
// en cours de partie n'est pas de la prudence administrative : la grille
// est construite au démarrage et les noms partent avec chaque diffusion
// d'état. Les couper au milieu d'un tour retirerait sous les yeux des
// joueurs une information qu'ils ont déjà lue — et les allumer donnerait
// d'un coup vingt-cinq identités à une équipe qui jouait sans.
app.post('/admin/codanime/set-noms', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    gameState.codanime.noms = req.body && req.body.noms === true;
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, noms: gameState.codanime.noms });
});

// La composition : l'hôte range un joueur dans une équipe, et désigne son
// espion. ⚠️ Un seul espion par équipe — poser le nouveau démet l'ancien,
// plutôt que de refuser : l'hôte corrige en un clic au lieu de deux.
app.post('/admin/codanime/placer', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const { playerId, equipe, role } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'Joueur manquant' });
    if (!['A', 'B'].includes(equipe)) return res.status(400).json({ error: 'Équipe inconnue' });
    if (!['espion', 'agent'].includes(role)) return res.status(400).json({ error: 'Rôle inconnu' });

    const etat = gameState.codanime;
    // ⚠️ RANGER QUELQU'UN DANS UN CAMP LUI RETIRE SON BADGE DE SPECTATEUR.
    // C'est la seule lecture possible du geste — on ne met pas un regardeur
    // dans une équipe en le laissant regardeur — et sans cette ligne il
    // serait resté dans les deux listes, où `estSpectateur` l'aurait emporté
    // sur son camp tout neuf.
    etat.spectateurs = (etat.spectateurs || []).filter(id => id !== playerId);
    // On le retire d'abord de partout : sans ça, déplacer quelqu'un le
    // laisserait dans ses deux équipes à la fois.
    for (const e of ['A', 'B']) {
        if (etat.equipes[e].espion === playerId) etat.equipes[e].espion = null;
        etat.equipes[e].agents = etat.equipes[e].agents.filter(id => id !== playerId);
    }

    if (role === 'espion') {
        const ancien = etat.equipes[equipe].espion;
        etat.equipes[equipe].espion = playerId;
        if (ancien && ancien !== playerId
            && etat.equipes[equipe].agents.length < codanimeMoteur.AGENTS_MAX) {
            etat.equipes[equipe].agents.push(ancien);
        }
    } else {
        if (etat.equipes[equipe].agents.length >= codanimeMoteur.AGENTS_MAX) {
            return res.status(400).json({ error: 'Trois agents au plus par équipe' });
        }
        etat.equipes[equipe].agents.push(playerId);
    }

    diffuserReglagesCodanime(gameState);
    res.json({ success: true, equipes: codanime.vueDesEquipes(gameState) });
});

// 👁️ LE BADGE SPECTATEUR — « toi, tu regardes »
//
// L'hôte met un joueur du salon de côté : il reçoit la grille de l'espion,
// il ne joue pas, et il n'apparaît dans aucun rang.
//
// ⚠️ UNE ROUTE À PART, ET NON UN TROISIÈME `role` DANS `/placer`. Celle-ci
// exige une `equipe` parmi A et B — un spectateur n'en a aucune, et la
// rendre facultative aurait ouvert un chemin où l'on place un agent SANS
// camp par simple oubli du champ. Deux gestes différents, deux portes.
//
// ⚠️ C'est un BASCULE, pas un « poser » : le même bouton badge et débadge,
// comme la pastille des camps. `veut` permet tout de même de forcer un sens,
// pour un client qui saurait déjà où il en est.
app.post('/admin/codanime/spectateur', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const { playerId, veut } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'Joueur manquant' });

    codanime.basculerSpectateur(gameState, playerId, veut);
    diffuserReglagesCodanime(gameState);
    res.json({
        success: true,
        equipes: codanime.vueDesEquipes(gameState),
        spectateur: codanimeMoteur.estSpectateur(gameState.codanime, playerId),
    });
});

// Répartir au hasard — le bouton qu'on utilise en vrai, quand personne ne
// veut choisir.
app.post('/admin/codanime/melanger', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });
    codanime.composerAuto(gameState);
    diffuserReglagesCodanime(gameState);
    res.json({ success: true, equipes: codanime.vueDesEquipes(gameState) });
});

// 💣 Une ou deux vies
app.post('/admin/bombanime/set-lives', (req, res) => {
    const gameState = req.room;
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie en cours' });

    const v = parseInt(req.body && req.body.lives, 10);
    if (v !== 1 && v !== 2) return res.status(400).json({ error: 'Nombre de vies invalide' });

    gameState.bombanime.lives = v;
    console.log(`💣 Vies BombAnime : ${v}`);
    diffuser(gameState, 'bombanime-config-updated', { timer: gameState.bombanime.timer, lives: v });
    res.json({ success: true, lives: v });
});

// 💣 Mettre à jour la série BombAnime
app.post('/admin/bombanime/update-serie', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    
    const { serie } = req.body;
    
    if (!serie) {
        return res.status(400).json({ error: 'Série manquante' });
    }
    
    // Vérifier que la série existe
    if (!BOMBANIME_CHARACTERS[serie]) {
        return res.status(400).json({ error: 'Série inconnue' });
    }
    
    gameState.bombanime.serie = serie;
    console.log(`💣 Série BombAnime mise à jour: ${serie} (${BOMBANIME_CHARACTERS[serie].length} personnages)`);

    
    // Notifier les joueurs du changement de série
    diffuser(gameState, 'bombanime-serie-updated', { 
        serie: serie,
        characterCount: BOMBANIME_CHARACTERS[serie].length 
    });
    
    res.json({ success: true, serie: serie });
});

// ============================================
// 📝 BOMBANIME SUGGESTIONS ROUTES
// ============================================

// Créer une nouvelle suggestion
app.post('/admin/bombanime/suggestion', async (req, res) => {
    
    try {
        const { type, anime, characterName, variantOf, details } = req.body;
        
        if (!type || !anime || !characterName) {
            return res.status(400).json({ error: 'Champs requis manquants' });
        }
        
        const suggestion = await db.createSuggestion({
            type,
            anime,
            characterName: characterName.toUpperCase().trim(),
            variantOf: variantOf ? variantOf.toUpperCase().trim() : null,
            details,
            submittedBy: 'Host'
        });
        
        res.json({ success: true, suggestion });
    } catch (error) {
        console.error('Erreur création suggestion:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// 🎌 Suggestion joueur (1x par partie, pas de variante)
app.post('/bombanime/player-suggestion', async (req, res) => {
    try {
        const { anime, characterName, submittedBy } = req.body;
        
        if (!anime || !characterName || !submittedBy) {
            return res.status(400).json({ error: 'Champs requis manquants' });
        }
        
        // ⚠️ Route ouverte à tous (le bouton du podium l'est aussi) : on borne
        // ce qui entre en base, comme /api/update-suggestion (80 / 60).
        const nom = String(characterName).toUpperCase().trim().slice(0, 80);
        if (!nom) return res.status(400).json({ error: 'Champs requis manquants' });

        const suggestion = await db.createSuggestion({
            type: 'add',
            anime: String(anime).slice(0, 60),
            characterName: nom,
            variantOf: null,
            details: null,
            submittedBy: `[Player] ${String(submittedBy).slice(0, 40)}`
        });
        
        res.json({ success: true, suggestion });
    } catch (error) {
        console.error('Erreur suggestion joueur:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Route séparée pour changer les vies
app.post('/admin/set-lives', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // ⚠️ LISTE BLANCHE, comme tous les autres réglages du salon. Celui-ci
    // prenait un `parseInt` brut, sans rien vérifier — le seul du fichier.
    // Deux conséquences qu aucun écran ne signalait :
    //   - `lives: 0` lançait une partie où tout le monde est déjà mort ;
    //   - `lives: "x"` posait NaN, et toute comparaison devenant fausse,
    //     plus personne ne pouvait perdre une vie.
    // Le tiroir ne propose que 1, 2 ou 3 : la route dit désormais la même
    // chose. Une route ouverte ne garde pas la main de l hôte, elle garde
    // l état du salon contre une requête faite à la main.
    const n = parseInt(req.body && req.body.lives, 10);
    if (![1, 2, 3].includes(n)) {
        return res.status(400).json({ error: 'Nombre de vies invalide' });
    }
    gameState.lives = n;

    console.log(`⚙️ Vies mises à jour: ${gameState.lives}❤️`);

    // Mettre à jour les vies de tous les joueurs déjà connectés dans le lobby
    if (!gameState.inProgress && gameState.players.size > 0) {
        gameState.players.forEach(player => {
            player.lives = gameState.lives;
        });

        // Notifier l'admin pour rafraîchir la grille joueurs
        broadcastLobbyUpdate(gameState);

        console.log(`✅ Vies mises à jour pour ${gameState.players.size} joueur(s) dans le lobby`);
    }

    res.json({ success: true, lives: gameState.lives });
});

// Route séparée pour changer le temps par question
app.post('/admin/set-time', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const { time } = req.body;
    gameState.questionTime = parseInt(time);

    console.log(`⚙️ Temps par question mis à jour: ${gameState.questionTime}s`);

    // Notifier tous les clients du nouveau temps
    diffuser(gameState, 'game-config-updated', {
        lives: gameState.lives,
        questionTime: gameState.questionTime
    });

    res.json({ success: true, questionTime: gameState.questionTime });
});

// Route séparée pour changer le nombre de réponses
app.post('/admin/set-answers', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const { answers } = req.body;
    gameState.answersCount = parseInt(answers);

    console.log(`⚙️ Nombre de réponses mis à jour: ${gameState.answersCount}`);

    // Notifier tous les clients du nouveau paramètre
    diffuser(gameState, 'game-config-updated', {
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount
    });

    res.json({ success: true, answersCount: gameState.answersCount });
});

// Démarrer une partie
app.post('/admin/start-game', async (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    if (gameState.inProgress) {
        return res.status(400).json({ error: 'Partie déjà en cours' });
    }
    // 📣 Tous les modes répondent par ici, chacun par son propre `return` : on écoute la
    // réponse plutôt que d ajouter un appel par mode. 200 = la partie est vraiment lancée.
    res.on('finish', () => { if (res.statusCode === 200) prevenirAdem(gameState); });
    // 👁 Ceux qui attendaient une place regardent la partie, et entreront à « Rejouer ».
    if (gameState.spectateurs) for (const s of gameState.spectateurs.values()) s.attente = false;
    if (gameState.reserves) gameState.reserves.clear();
    // 💬 Le fil du salon CONTINUE dans la partie (on ne coupe pas une discussion au lancement) ;
    // seules les allées et venues se redisent d une partie à l autre.
    gameState.chatAnnonces = new Set();

    const totalPlayers = gameState.players.size;
    if (totalPlayers === 0) {
        return res.status(400).json({
            success: false,
            error: 'Impossible de démarrer : aucun joueur dans le lobby'
        });
    }

    // 🚪 Un départ appartient à SA partie, et pas aux suivantes.
    //
    // ⚠️ BombAnime garde dans le cercle celui qui s en va (le retirer
    // redistribuerait les places au milieu d un tour) : son `parti` le
    // suivrait donc d une manche à l autre, et il resterait privé d xp pour
    // toutes les parties du salon, en silence. On repart propre à chaque
    // départ — c est le seul endroit par lequel passent les sept modes.
    gameState.players.forEach((p) => { delete p.parti; });


    // 🏔️ MODE ASCENSION — chacun gravit sa tour à son rythme, jouable seul
    if (gameState.lobbyMode === 'ascension') {
        gameState.initialPlayerCount = totalPlayers;
        // L'accueil compte les parties jouées et en montre les dernières.
        // « MODE_LABELS » connaissait déjà Ascension ;
        // il ne manquait que le fil qui les relie à sa fin de partie.
        const r = ascension.startAscensionGame(gameState, io, {
            onGameEnd: (podium, winner) => {
                const debut = gameState.ascension.startedAt || Date.now();
                recordFinishedGame({
                    mode: 'ascension',
                    playersCount: gameState.initialPlayerCount || podium.length,
                    winnerName: winner ? winner.username : null,
                    duration: Math.round((Date.now() - debut) / 1000),
                    gagnants: winner && winner.playerId ? [winner.playerId] : [],
                    gameState,
                });
            },
        });
        if (!r || r.success === false) {
            return res.status(400).json({ success: false, error: (r && r.error) || 'Démarrage impossible' });
        }
        return res.json({
            success: true,
            mode: 'ascension',
            floors: gameState.ascension.floors,
            timer: gameState.ascension.timer,
        });
    }

    // 🎴 MODE COLLECT — un jeu de cartes en tour par tour, deux à six joueurs
    if (gameState.lobbyMode === 'collect') {
        gameState.initialPlayerCount = totalPlayers;
        const r = collect.demarrerPartie(gameState, io, {
            onGameEnd: (vainqueurId, nom, secondes) => {
                recordFinishedGame({
                    mode: 'collect',
                    playersCount: gameState.initialPlayerCount || 0,
                    winnerName: nom,
                    duration: secondes,
                    // `etat.vainqueur` EST un playerId — le moteur indexe ses
                    // joueurs par la, pas par socket.
                    gagnants: vainqueurId ? [vainqueurId] : [],
                    gameState,
                });
            },
        });
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'collect', main: gameState.collect.main });
    }

    // ✅❌ MODE CHOICE — les vrai/faux à deux bords. Le moteur refuse
    // lui-même si la banque est vide ou si le filtre ne laisse pas de quoi
    // tenir trois manches : mieux vaut un refus à l'ouverture qu'un salon
    // qui s'arrête au milieu de la troisième.
    if (gameState.lobbyMode === 'choice') {
        const r = await choice.demarrer(gameState);
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'choice', vies: gameState.choice.vies });
    }

    // 🕵️ MODE CODANIME — deux équipes, deux espions. Le moteur compose
    // lui-même si l'hôte n'a rien réparti : un mode qui refuse de démarrer
    // parce que personne n'a cliqué sur les bons boutons est un mode qu'on
    // ne lance jamais. Il refuse en revanche s'il n'y a pas de quoi faire
    // deux équipes — il faut au moins un espion et un agent de chaque côté,
    // donc QUATRE joueurs.
    if (gameState.lobbyMode === 'codanime') {
        const r = codanime.demarrer(gameState);
        if (!r.ok) {
            const dit = r.raison === 'composition'
                ? 'Il faut au moins 4 joueurs : un espion et un agent par équipe.'
                : 'Impossible de démarrer Codanime.';
            return res.status(400).json({ success: false, error: dit });
        }
        return res.json({ success: true, mode: 'codanime', premier: r.premier });
    }

    // ⚡ MODE RUSH — chacun court de son côté, donc jouable même seul
    if (gameState.lobbyMode === 'rush') {
        const r = demarrerRush(gameState);
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'rush', duree: gameState.rush.duree });
    }

    // 🌊 MODE DIVE — chacun sa profondeur, tout le monde répond en même
    // temps, donc jouable seul lui aussi.
    // ⚠️ `await` : le socle AniList a été lancé à l'ouverture du salon, mais
    // rien ne garantit qu'il soit prêt — un hôte très rapide peut cliquer
    // sur Lancer avant la fin du chargement. `charger()` rend la promesse
    // déjà en cours, donc on attend au pire la fin de CE chargement-là, pas
    // un second.
    if (gameState.lobbyMode === 'dive') {
        await anilist.charger();
        const r = dive.demarrer(gameState, [...gameState.players.values()]);
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'dive', questions: gameState.dive.questions });
    }

    // ⚔️ MODE CLASH — chacun sa suite de duels, donc jouable seul.
    // ⚠️ PAS D'`await` ici, contrairement à Dive : le vivier de Clash est un
    // fichier de 87 ko lu d'un coup au premier démarrage, pas un socle de
    // 22 Mo chargé en tâche de fond. Rien à attendre.
    if (gameState.lobbyMode === 'clash') {
        if (gameState.clash.mode === 'survie' && new Set([...gameState.players.values()].map((p) => p.playerId)).size < 2) {
            return res.status(400).json({ success: false, error: 'La Survie se joue à deux : invite quelqu’un ou ajoute le bot.' });
        }
        const r = clash.demarrer(gameState, [...gameState.players.values()]);
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'clash', sousMode: gameState.clash.sousMode });
    }

    // 闘 MODE RUMBLE — tout le monde sur le même défi, au même moment.
    if (gameState.lobbyMode === 'rumble') {
        const r = rumble.demarrer(gameState, [...gameState.players.values()]);
        if (!r.success) return res.status(400).json({ success: false, error: r.error });
        return res.json({ success: true, mode: 'rumble' });
    }

    // 🆕 Minimum 2 joueurs pour lancer une partie
    if (totalPlayers < 2) {
        return res.status(400).json({
            success: false,
            error: 'Impossible de démarrer : minimum 2 joueurs requis'
        });
    }

    // 💣 MODE BOMBANIME - Démarrage spécial
    if (gameState.lobbyMode === 'bombanime') {
        // Récupérer les paramètres envoyés
        const { bombanimeLives, bombanimeTimer, bombanimeSerie } = req.body || {};
        
        // Mettre à jour la série si fournie
        if (bombanimeSerie && BOMBANIME_CHARACTERS[bombanimeSerie]) {
            gameState.bombanime.serie = bombanimeSerie;
            console.log(`💣 Série BombAnime: ${gameState.bombanime.serie}`);
        }
        
        // Mettre à jour les paramètres si fournis
        if (bombanimeLives) {
            gameState.bombanime.lives = parseInt(bombanimeLives);
            console.log(`💣 Vies BombAnime mises à jour: ${gameState.bombanime.lives}`);
        }
        if (bombanimeTimer) {
            gameState.bombanime.timer = parseInt(bombanimeTimer);
            console.log(`💣 Timer BombAnime mis à jour: ${gameState.bombanime.timer}s`);
        }
        
        // Vérifier les limites de joueurs
        if (totalPlayers > BOMBANIME_CONFIG.MAX_PLAYERS) {
            return res.status(400).json({
                success: false,
                error: `Maximum ${BOMBANIME_CONFIG.MAX_PLAYERS} joueurs en mode BombAnime`
            });
        }
        
        try {
            const result = await startBombanimeGame(gameState);
            if (result.success) {
                return res.json({ success: true, mode: 'bombanime' });
            } else {
                return res.status(400).json({ success: false, error: result.error });
            }
        } catch (error) {
            console.error('❌ Erreur démarrage BombAnime:', error);
            return res.status(500).json({ success: false, error: error.message });
        }
    }


    // 🆕 Il faut au moins DEUX camps peuplés pour lancer en format Équipe.
    //
    // ⚠️ Le garde a changé de nature. Il vérifiait que les camps 1 ET 2
    // étaient remplis ; avec des camps qui n existent que s ils ont du monde,
    // la seule chose à refuser est qu il n y en ait qu un — on ne joue pas un
    // affrontement tout seul. Un camp « vide » ne peut plus exister.
    if (gameState.lobbyMode === 'rivalry') {
        updateTeamCounts(gameState);
        const enJeu = campsEnJeu(gameState);
        console.log(`🔍 Vérification équipes : ${enJeu.length} camp(s) — `
            + enJeu.map(c => gameState.teamNames[c] + '=' + gameState.teamCounts[c]).join(', '));

        if (enJeu.length < 2) {
            return res.status(400).json({
                success: false,
                error: "Impossible de démarrer : il faut au moins deux équipes avec des joueurs",
                errorType: 'empty_team'
            });
        }
    }

    try {
        // 📝 Historique des questions : il court sur tout le salon, pas sur une
        // seule manche. Tant que l'hôte enchaîne, une question déjà servie ne
        // revient pas. Il repart à zéro quand le salon ferme.

        gameState.inProgress = true;
        gameState.currentGameId = null;
        // ⚠️ L ordre d élimination repart VIDE, sinon la seconde manche
        // hériterait du classement de la première et déclarerait des camps
        // morts avant d avoir commencé.
        gameState.campsElimines = [];
        gameState.campsAvantQuestion = {};
        gameState.initialPlayerCount = totalPlayers; // 🆕 Stocker le nombre initial
        gameState.currentQuestionIndex = 0;
        gameState.gameStartTime = Date.now();
        gameState.showResults = false;
        gameState.lastQuestionResults = null;
        gameState.recentSeries = [];
        gameState.decorQuiz = tirerDecorQuiz(gameState.decorQuiz);
        
        // 🔥 FIX: Reset des flags tiebreaker (pouvaient rester à true si l'admin a fermé le lobby pendant un tiebreaker)
        gameState.isTiebreaker = false;
        gameState.tiebreakerPlayers = [];
        gameState.isRivalryTiebreaker = false;
        
        // ⏩ Une partie neuve repart SANS l'Auto, même s'il tournait à la précédente
        // (Adem, 14 déc. 2026) : l'hôte le rallume s'il le veut.
        gameState.autoMode = false;

        // 🔥 FIX: Annuler les timeouts stale de la partie précédente
        if (gameState.autoModeTimeout) {
            clearTimeout(gameState.autoModeTimeout);
            gameState.autoModeTimeout = null;
        }
        if (gameState.rivalryTiebreakerTimeout) {
            clearTimeout(gameState.rivalryTiebreakerTimeout);
            gameState.rivalryTiebreakerTimeout = null;
        }
        if (gameState.rivalryRevealTimeout) {
            clearTimeout(gameState.rivalryRevealTimeout);
            gameState.rivalryRevealTimeout = null;
        }
        if (gameState.rivalryEndGameTimeout) {
            clearTimeout(gameState.rivalryEndGameTimeout);
            gameState.rivalryEndGameTimeout = null;
        }

        const playerCount = gameState.players.size;

        gameState.playerBonuses.clear();
        console.log('🔄 Bonus reset pour nouvelle partie');

        // 🆕 Générer les défis pour cette partie (seulement si bonus activés)
        if (gameState.bonusEnabled) {
            gameState.activeChallenges = generateChallenges(gameState);
            gameState.playerChallenges.clear();
            console.log('🎯 Défis initialisés pour la partie');
        } else {
            gameState.activeChallenges = [];
            gameState.playerChallenges.clear();
            console.log('🎮 Bonus désactivés — pas de défis ni de jauge combo');
        }

        // Initialiser les joueurs selon le mode
        gameState.players.forEach((player, socketId) => {
            // 🏆 La suite de bonnes reponses repart de zero a chaque manche
            // (docs/classement.md).
            //
            // ⚠️ HORS DE LA BRANCHE `lives` / `points`, et c est tout le
            // piege : `correctAnswers` n est remis a zero QU EN mode Vies —
            // en Points il est simplement supprime. Une serie posee dans la
            // branche aurait survecu d une manche a l autre dans l autre
            // mode, et le record aurait grossi sans qu on rejoue : trois
            // manches de dix auraient affiche trente d affilee.
            player.serie = 0;
            player.serieMax = 0;
            if (gameState.mode === 'lives') {
                player.lives = gameState.lives;
                player.correctAnswers = 0;
            } else {
                player.points = 0;
            }

            // 🆕 Initialiser les bonus du joueur avec inventaire (seulement si bonus activés)
            if (gameState.bonusEnabled) {
                gameState.playerBonuses.set(socketId, {
                    comboLevel: 0,
                    comboProgress: 0,
                    bonusInventory: { '5050': 0, 'reveal': 0, 'shield': 0, 'doublex2': 0 }
                });

                // 🆕 Initialiser les défis du joueur
                initPlayerChallenges(gameState, socketId);
            }
        });

        console.log(`🎮 Partie démarrée (Mode: ${gameState.mode.toUpperCase()}) - ${totalPlayers} joueurs - Filtre: ${gameState.serieFilter}`);

        // Les sockets de ce salon, et elles seules : io.sockets.sockets couvre
        // tout le serveur, et annonçait donc ce démarrage aux autres parties.
        for (const socketId of io.sockets.adapter.rooms.get(gameState.roomCode) || []) {
            const socket = io.sockets.sockets.get(socketId);
            if (!socket) continue;
            const player = gameState.players.get(socketId);

            if (player) {
                socket.emit('game-started', {
                    totalPlayers,
                    isParticipating: true,
                    gameMode: gameState.mode,
                    questionsCount: gameState.mode === 'points' ? gameState.questionsCount : null,
                    challenges: getPlayerChallengesState(gameState, socketId), // 🆕 Envoyer les défis
                    // 🆕 Mode Rivalité
                    lobbyMode: gameState.lobbyMode,
                    teamNames: gameState.teamNames,
                    playerTeam: player.team || null,
                    bonusEnabled: gameState.bonusEnabled // 🎮 Bonus activés
                });
            } else {
                socket.emit('game-started', {
                    totalPlayers,
                    isParticipating: false,
                    gameMode: gameState.mode,
                    // 🆕 Mode Rivalité
                    lobbyMode: gameState.lobbyMode,
                    teamNames: gameState.teamNames,
                    bonusEnabled: gameState.bonusEnabled // 🎮 Bonus activés
                });
            }
        }

        // 📜 L HISTORIQUE DES QUESTIONS DE L HOTE, s il est inscrit.
        //
        // ⚠️ CELUI DE L HOTE, et de lui seul. Les questions s affichent pour
        // tout le salon : il n y a qu une liste a exclure, et c est celle de
        // qui ouvre la partie. Croiser les historiques de quinze joueurs
        // viderait la banque en une soiree, et les departager demanderait de
        // choisir a qui on epargne un doublon.
        //
        // ⚠️ ON SEME `usedQuestionIds` AVANT LE PREMIER TIRAGE, et le reste
        // marche tout seul : `getRandomQuestions` exclut cette liste, y
        // ajoute ce qu il tire, et la PURGE en place quand une difficulte est
        // epuisee. Le mecanisme existait deja pour la session — on lui donne
        // simplement une liste qui vient de plus loin.
        //
        // ⚠️ `await` AVANT le `setTimeout` : lance a cote, la lecture serait
        // revenue APRES le premier tirage, et la premiere question de chaque
        // partie aurait echappe a l historique.
        if (estUnCompte(gameState.hostPlayerId)) {
            const vues = await comptes.lireQuestionsVues(gameState.hostPlayerId);
            if (vues.length) {
                gameState.usedQuestionIds = vues.slice();
                gameState._vuesDuCompte = gameState.hostPlayerId;
                console.log(`📜 ${vues.length} question(s) deja vues par l hote, exclues`);
            } else {
                gameState._vuesDuCompte = gameState.hostPlayerId;
            }
        }

        // La première question part immédiatement : l'écran « c'est parti » n'existe plus.
        // On garde un souffle de 250 ms, le temps que les clients traitent game-started.
        setTimeout(async () => {
            try {
                gameState.currentQuestionIndex = 1;

                const difficulty = getDifficultyForQuestion(gameState, 1);
                const questions = await db.getRandomQuestions(
                    difficulty,
                    1,
                    gameState.usedQuestionIds,
                    gameState.serieFilter,
                    shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],
                    gameState.noSpoil  // 🚫 Filtre anti-spoil
                );

                if (questions.length === 0) {
                    console.error('❌ Aucune question disponible');
                    return;
                }

                const question = questions[0];
                addToRecentSeries(gameState, question.serie);
                gameState.usedQuestionIds.push(question.id);

                console.log(`📌 Question 1 - Difficulté: ${difficulty}`);

                const allAnswers = [
                    { text: question.answer1, index: 1 },
                    { text: question.answer2, index: 2 },
                    { text: question.answer3, index: 3 },
                    { text: question.answer4, index: 4 },
                    { text: question.answer5, index: 5 },
                    { text: question.answer6, index: 6 }
                ].filter(answer => answer.text !== null && answer.text !== '');

                const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
                const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);
                const wrongAnswersNeeded = gameState.answersCount - 1;
                const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);
                const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
                const finalAnswers = melangerReponses(selectedAnswers);
                const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

                const questionData = {
                    questionNumber: 1,
                    totalQuestions: gameState.mode === 'points' ? gameState.questionsCount : null,
                    questionId: question.id,
                    question: question.question,
                    answers: finalAnswers.map(a => a.text),
                    serie: question.serie, jaquette: jaquetteDe(question.serie),
                    difficulty: question.difficulty,
                    timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
                };

                gameState.currentQuestion = {
                    ...questionData,
                    proofUrl: question.proof_url || null,
                    correctAnswer: newCorrectIndex,
                    difficulty: question.difficulty
                };

                gameState.questionStartTime = Date.now();
                gameState.showResults = false;
                gameState.lastQuestionResults = null;
                gameState.answers.clear();
                gameState.liveAnswers.clear();


                // Envoyer la question aux joueurs
                diffuser(gameState, 'new-question', questionData);

                // Timer pour révéler les réponses
                armerRevelation(gameState, () => { if (gameState.inProgress) revealAnswers(gameState, newCorrectIndex); });

            } catch (error) {
                console.error('❌ Erreur envoi première question:', error);
            }
        }, 650);

        res.json({ success: true, mode: gameState.mode });

    } catch (error) {
        console.error('❌ Erreur démarrage partie:', error);
        res.status(500).json({ error: error.message });
    }
});


// Route pour changer le mode de jeu
app.post('/admin/set-mode', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // Bloquer si une partie est en cours
    if (gameState.inProgress) {
        return res.status(400).json({
            error: 'Impossible de changer le mode pendant une partie',
            blocked: true
        });
    }

    const { mode } = req.body;

    if (!['lives', 'points'].includes(mode)) {
        return res.status(400).json({ error: 'Mode invalide' });
    }

    gameState.mode = mode;
    console.log(`⚙️ Mode de jeu changé: ${mode}`);

    // Mettre à jour tous les joueurs déjà dans le lobby
    if (gameState.players.size > 0) {
        gameState.players.forEach(player => {
            if (mode === 'lives') {
                player.lives = gameState.lives;
                player.correctAnswers = 0;
                delete player.points;
            } else {
                player.points = 0;
                delete player.lives;
                delete player.correctAnswers;
            }
        });

        console.log(`✅ ${gameState.players.size} joueur(s) mis à jour pour le mode ${mode}`);
    }

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount
    });

    broadcastLobbyUpdate(gameState);

    res.json({ success: true, mode: gameState.mode });
});

// Route pour changer le nombre de questions (Mode Points)
app.post('/admin/set-questions', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const { questions } = req.body;
    const validCounts = [15, 20, 25, 30, 35, 40, 45, 50];

    if (!validCounts.includes(parseInt(questions))) {
        return res.status(400).json({ error: 'Nombre de questions invalide' });
    }

    gameState.questionsCount = parseInt(questions);
    console.log(`⚙️ Nombre de questions mis à jour: ${gameState.questionsCount}`);

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount
    });

    res.json({ success: true, questionsCount: gameState.questionsCount });
});

// 🆕 v2 — Passer le salon en équipes, ou revenir en solo.
// Classique et Rivalité sont le même quiz : seul le décompte diffère. On bascule
// donc en cours de salon plutôt que d'imposer le choix à la création.
app.post('/admin/set-teams', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    if (!gameState.isActive) {
        return res.status(400).json({ error: 'Aucun salon ouvert' });
    }
    if (gameState.inProgress) {
        return res.status(400).json({ error: 'Partie déjà en cours' });
    }
    // ⚠️ Liste blanche, là encore. Ce réglage ÉCRIT « lobbyMode » : il ne
    // refusait que BombAnime, si bien qu'un salon Rush, Collect ou Ascension —
    // qui s'ouvre librement — basculait en Classique d'un seul appel, mot de
    // passe compris. Une liste noire ne couvre que les modes qui existaient le
    // jour où on l'a écrite.
    if (gameState.lobbyMode !== 'classic' && gameState.lobbyMode !== 'rivalry') {
        return res.status(400).json({ error: 'Sans objet hors du mode Classique' });
    }

    const enEquipes = req.body && req.body.enabled === true;
    gameState.lobbyMode = enEquipes ? 'rivalry' : 'classic';

    // En sortant, un camp resté collé fausserait les comptes. En entrant, on
    // répartit tout de suite en alternance plutôt que de laisser tout le monde sans camp.
    let i = 0;
    gameState.players.forEach((p, socketId) => {
        p.team = enEquipes ? (i++ % 2) + 1 : null;
        const sock = io.sockets.sockets.get(socketId);
        if (sock) sock.emit('team-changed', { newTeam: p.team });
    });
    gameState.teamScores = { 1: 0, 2: 0 };
    updateTeamCounts(gameState);

    console.log(`👥 Salon en ${enEquipes ? 'équipes' : 'solo'}`);

    diffuser(gameState, 'teams-toggled', {
        lobbyMode: gameState.lobbyMode,
        teamNames: gameState.teamNames,
    });
    broadcastLobbyUpdate(gameState);

    res.json({ success: true, lobbyMode: gameState.lobbyMode });
});

// 🆕 v2 — L'hôte attribue les camps. Un joueur ne choisit plus le sien.
app.post('/admin/set-player-team', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    if (!gameState.isActive) return res.status(400).json({ error: 'Aucun salon ouvert' });
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie déjà en cours' });

    const { playerId, team } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'Joueur manquant' });

    // ⚠️ Un à CINQ. Le null reste accepté — il ne sert plus au jeu (tout le
    // monde a toujours un camp) mais la route le prenait déjà, et le refuser
    // casserait un client resté sur l ancienne version.
    const camp = TOUS_LES_CAMPS.includes(team) ? team : null;
    let trouve = null;
    for (const [socketId, p] of gameState.players.entries()) {
        if (p.playerId === playerId) { p.team = camp; trouve = { socketId, p }; break; }
    }
    if (!trouve) return res.status(404).json({ error: 'Joueur introuvable' });

    updateTeamCounts(gameState);
    // Le joueur concerné en est informé, les autres voient la liste bouger
    const sock = io.sockets.sockets.get(trouve.socketId);
    if (sock) sock.emit('team-changed', { newTeam: camp });
    broadcastLobbyUpdate(gameState);

    res.json({ success: true, playerId, team: camp });
});

// 🆕 v2 — Répartition au hasard, équilibrée en nombre
app.post('/admin/shuffle-teams', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    if (!gameState.isActive) return res.status(400).json({ error: 'Aucun salon ouvert' });
    if (gameState.inProgress) return res.status(400).json({ error: 'Partie déjà en cours' });
    if (!salonEnCamps(gameState)) return res.status(400).json({ error: "Le salon n'est pas en équipes" });

    const entrees = Array.from(gameState.players.entries());

    // ⚠️ EN COMBIEN ? Le client le dit, le salon ne le retient pas : c est un
    // geste, pas un réglage. Deux par défaut, comme avant.
    //
    // Borné par le nombre de joueurs : on ne fabrique jamais un camp vide,
    // et c est ce qui fait que « un camp vide » n existe pas dans le modèle.
    const demande = parseInt((req.body || {}).camps, 10);
    const n = Math.max(1, Math.min(
        CAMPS_MAX,
        Number.isFinite(demande) ? demande : 2,
        entrees.length || 1
    ));

    // Mélange de Fisher-Yates : un tri au hasard biaiserait la répartition
    for (let i = entrees.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [entrees[i], entrees[k]] = [entrees[k], entrees[i]];
    }
    // Une distribution en alternance garantit l'écart minimal entre les camps
    entrees.forEach(([socketId, p], i) => {
        p.team = (i % n) + 1;
        const sock = io.sockets.sockets.get(socketId);
        if (sock) sock.emit('team-changed', { newTeam: p.team });
    });

    updateTeamCounts(gameState);
    broadcastLobbyUpdate(gameState);

    console.log(`🔀 Camps mélangés en ${n} : ${campsEnJeu(gameState).map(c => gameState.teamNames[c] + "=" + gameState.teamCounts[c]).join(", ")}`);
    res.json({
        success: true,
        teamCounts: gameState.teamCounts,
        teams: entrees.map(([, p]) => ({ playerId: p.playerId, team: p.team })),
    });
});

// 🆕 Route pour activer/désactiver le bonus rapidité (mode points uniquement)
app.post('/admin/set-speed-bonus', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const { enabled } = req.body;
    gameState.speedBonus = enabled === true;
    console.log(`⚡ Bonus rapidité: ${gameState.speedBonus ? 'Activé' : 'Désactivé'}`);

    res.json({ success: true, speedBonus: gameState.speedBonus });
});

// 🔐 Route pour admettre ou non les invités (joueurs sans compte).
//
// ⚠️ ELLE N'EXCLUT PERSONNE. Les invités déjà dans le salon y restent ; c'est
// `join-lobby` qui tient la porte, pas cette route. Les éjecter ferait qu'un
// hôte vide son salon d'un clic, sans rien pour annuler.
//
// ⚠️ SEUL UN HÔTE INSCRIT PEUT LA FERMER, et le refus se dit à l'écran. On
// n'exige pas des autres ce qu'on n'a pas fait soi-même — et `join-lobby`
// porte la même condition, donc une porte fermée par un hôte sans compte ne
// bloquerait personne : le réglage mentirait, allumé mais inerte. Mieux vaut
// refuser franchement, c'est aussi la seule fois où le jeu explique à quoi
// sert un compte.
// 🌐 PUBLIC / PRIVÉ — l'hôte peut changer d'avis depuis son salon.
// 💬 Réglage « Chat » (tous les modes). Coupé, le serveur refuse tout message et
// n'annonce plus les allées et venues : le cacher côté client ne suffirait pas.
app.post('/admin/set-chat', (req, res) => {
    const gameState = req.room;
    gameState.chatActif = req.body && req.body.actif === true;
    diffuser(gameState, 'chat-actif', { actif: gameState.chatActif });
    res.json({ success: true, actif: gameState.chatActif });
});

app.post('/admin/set-public', (req, res) => {
    const gameState = req.room;
    gameState.public = req.body && req.body.public === true;
    console.log(`🌐 Salon ${gameState.roomCode} : ${gameState.public ? 'public' : 'privé'}`);
    diffuser(gameState, 'lobby-settings', { public: gameState.public });
    res.json({ success: true, public: gameState.public });
});

app.post('/admin/set-invites', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const vouluOuvert = req.body.autorises === true;
    if (!vouluOuvert && !estUnCompte(gameState.hostPlayerId)) {
        return res.status(403).json({
            success: false,
            error: 'Connecte-toi pour exiger un compte des autres joueurs.',
        });
    }
    gameState.invitesAutorises = vouluOuvert;
    // ⚠️ On renvoie et on diffuse l'état RÉEL de la porte, jamais le drapeau :
    // c'est la seule réponse que l'interrupteur puisse afficher sans mentir.
    const ouverte = porteOuverteAuxInvites(gameState);
    console.log(`🔐 Invités dans ${gameState.roomCode} : ${ouverte ? 'admis' : 'refusés'}`);

    // Les joueurs voient le réglage changer : il décide qui peut les
    // rejoindre, ce n'est pas une affaire privée de l'hôte.
    diffuser(gameState, 'lobby-settings', { invitesAutorises: ouverte });
    res.json({ success: true, invitesAutorises: ouverte });
});

// 🎮 Route pour activer/désactiver les bonus (jauge combo, bonus, défis)
app.post('/admin/set-bonus-enabled', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    const { enabled } = req.body;
    gameState.bonusEnabled = enabled === true;
    console.log(`🎮 Bonus (jauge/défis): ${gameState.bonusEnabled ? 'Activé' : 'Désactivé'}`);

    res.json({ success: true, bonusEnabled: gameState.bonusEnabled });
});


// Route pour changer le mode de difficulté
app.post('/admin/set-difficulty-mode', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // Bloquer si une partie est en cours
    if (gameState.inProgress) {
        return res.status(400).json({
            error: 'Impossible de changer la difficulté pendant une partie',
            blocked: true
        });
    }

    const { mode } = req.body;

    if (!['croissante', 'aleatoire'].includes(mode)) {
        return res.status(400).json({ error: 'Mode de difficulté invalide' });
    }

    gameState.difficultyMode = mode;
    gameState.lastDifficulty = null; // Reset
    console.log(`⚙️ Mode de difficulté changé: ${mode}`);

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode // 🆕
    });

    res.json({ success: true, difficultyMode: gameState.difficultyMode });
});


// 🚫 Route pour activer/désactiver le filtre anti-spoil
app.post('/admin/set-no-spoil', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    if (gameState.inProgress) {
        return res.status(400).json({
            error: 'Impossible de changer le filtre pendant une partie',
            blocked: true
        });
    }

    const { enabled } = req.body;
    gameState.noSpoil = enabled === true;
    console.log(`🚫 Filtre anti-spoil: ${gameState.noSpoil ? 'Activé (masqué)' : 'Désactivé (autorisé)'}`);

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode,
        serieFilter: gameState.serieFilter,
        noSpoil: gameState.noSpoil
    });

    res.json({ success: true, noSpoil: gameState.noSpoil });
});


// 📜 COMBIEN DE QUESTIONS DANS L HISTORIQUE DU COMPTE DE L HOTE
//
// ⚠️ DEMANDE A L OUVERTURE DE LA FENETRE, et pas envoye avec le profil a la
// connexion. Le nombre change a chaque fin de partie : pose une fois au
// branchement, il aurait vieilli en silence, et une confirmation qui annonce
// « 380 questions » quand il y en a 460 est pire que pas de nombre du tout.
// Un aller-retour au moment ou on ouvre la fenetre ne coute rien — personne
// ne confirme deux fois par seconde.
app.get('/admin/historique', async (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte
    const id = gameState.hostPlayerId;
    if (!id || !estUnCompte(id)) {
        return res.status(403).json({ error: 'Il faut un compte connecté' });
    }
    const vues = await comptes.lireQuestionsVues(id);
    res.json({ success: true, vues: vues.length });
});


// 📜 VIDER L HISTORIQUE DES QUESTIONS DU COMPTE DE L HOTE
//
// ⚠️ CE N EST PAS UN REGLAGE DE SALON, et c est la seule route de ce fichier
// dont l effet survit au salon : elle efface une colonne en base, pour de bon.
// Elle vit quand meme sous le garde-fou d hote parce que c est de la qu on
// l appelle — le tiroir des reglages — et que le jeton d hote prouve deja de
// quel salon il s agit.
//
// ⚠️ ON EFFACE AUSSI LA LISTE DU SALON EN COURS. Sans ca, le geste n aurait
// aucun effet visible : `rendreLHistoriqueAuCompte` reecrit a la fin de la
// partie la liste que le salon porte en memoire, et elle aurait remis en base
// tout ce qu on venait d en retirer. Le vidage doit traverser les deux.
app.post('/admin/historique/vider', async (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // ⚠️ Pendant une partie, non : les questions deja posees sont dans
    // `usedQuestionIds`, et les vider ferait retomber sur elles au tour
    // suivant. On vide entre deux parties, c est le seul moment ou ca a un
    // sens.
    if (gameState.inProgress) {
        return res.status(400).json({
            error: 'Impossible de vider l historique pendant une partie',
            blocked: true,
        });
    }

    const id = gameState.hostPlayerId;
    if (!id || !estUnCompte(id)) {
        return res.status(403).json({ error: 'Il faut un compte connecté' });
    }

    const ok = await comptes.enregistrerQuestionsVues(id, []);
    if (!ok) return res.status(503).json({ error: 'La base n a pas répondu' });

    gameState.usedQuestionIds = [];
    gameState._vuesDuCompte = null;
    console.log(`📜 Historique des questions vidé pour l hôte du salon ${gameState.roomCode}`);

    res.json({ success: true });
});


// Route pour obtenir les statistiques des séries (nombre de questions)
app.get('/admin/serie-stats', async (req, res) => {

    try {
        const allQuestions = await db.getAllQuestions();

        // Compter les séries uniques
        const uniqueSeries = new Set(allQuestions.map(q => q.serie).filter(s => s));
        const totalSeries = uniqueSeries.size;

        const stats = {};

        // 🔥 AUTOMATIQUE: Générer les stats pour chaque filtre dans SERIES_FILTERS
        for (const [filterId, filterConfig] of Object.entries(SERIES_FILTERS)) {
            if (filterId === 'overall') {
                stats.overall = {
                    count: allQuestions.length,
                    series: totalSeries,
                    subtitle: `${totalSeries} séries`
                };
            } else if (filterId === 'mainstream') {
                const mainstreamSeriesWithQuestions = new Set(
                    allQuestions
                        .filter(q => filterConfig.series.includes(q.serie))
                        .map(q => q.serie)
                );
                stats.mainstream = {
                    count: mainstreamSeriesWithQuestions.size,
                    series: mainstreamSeriesWithQuestions.size,
                    subtitle: `${mainstreamSeriesWithQuestions.size} séries`
                };
            } else {
                // Pour tous les autres filtres (naruto, dragonball, onepiece, bleach, etc.)
                stats[filterId] = {
                    count: allQuestions.filter(q => filterConfig.series.includes(q.serie)).length,
                    subtitle: null
                };
            }
        }

        res.json(stats);
    } catch (error) {
        console.error('❌ Erreur stats séries:', error);
        res.status(500).json({ error: error.message });
    }
});

// Route pour changer le filtre série
app.post('/admin/set-serie-filter', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // Bloquer si une partie est en cours
    if (gameState.inProgress) {
        return res.status(400).json({
            error: 'Impossible de changer le filtre pendant une partie',
            blocked: true
        });
    }

    const { filter } = req.body;

    // 🔥 AUTOMATIQUE: Validation basée sur SERIES_FILTERS
    if (!SERIES_FILTERS[filter]) {
        return res.status(400).json({ error: 'Filtre invalide' });
    }

    gameState.serieFilter = filter;
    console.log(`⚙️ Filtre série changé: ${filter}`);

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode,
        autoMode: gameState.autoMode,
        serieFilter: gameState.serieFilter
    });

    res.json({ success: true, serieFilter: gameState.serieFilter });
});


// Route pour toggle le mode auto
app.post('/admin/toggle-auto-mode', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    gameState.autoMode = !gameState.autoMode;
    console.log(`⚙️ Mode Auto ${gameState.autoMode ? 'activé' : 'désactivé'}`);

    // 🔥 AJOUTER - Annuler le timeout si on désactive le mode auto
    if (!gameState.autoMode && gameState.autoModeTimeout) {
        clearTimeout(gameState.autoModeTimeout);
        gameState.autoModeTimeout = null;
        console.log('⏹️ Timeout auto-mode annulé');
    }

    diffuser(gameState, 'game-config-updated', {
        mode: gameState.mode,
        lives: gameState.lives,
        questionTime: gameState.questionTime,
        answersCount: gameState.answersCount,
        questionsCount: gameState.questionsCount,
        difficultyMode: gameState.difficultyMode,
        autoMode: gameState.autoMode
    });

    res.json({ success: true, autoMode: gameState.autoMode, autoDelai: AUTO_DELAI_MS });
});

// Route pour forcer le déclenchement du mode auto (si activé pendant résultats)
app.post('/admin/trigger-auto-next', (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    // Vérifier que le mode auto est activé et qu'une partie est en cours
    if (!gameState.autoMode || !gameState.inProgress) {
        return res.json({ success: false, reason: 'Mode auto désactivé ou pas de partie' });
    }

    // Vérifier qu'on est bien en train d'afficher les résultats
    if (!gameState.showResults) {
        return res.json({ success: false, reason: 'Pas en phase de résultats' });
    }

    console.log('🔄 Trigger manuel du mode auto');

    // Annuler le timeout précédent si existant
    if (gameState.autoModeTimeout) {
        clearTimeout(gameState.autoModeTimeout);
        gameState.autoModeTimeout = null;
    }

    // Lancer le compte à rebours de 3s
    gameState.autoModeTimeout = setTimeout(async () => {
        try {
            if (!gameState.inProgress || !gameState.autoMode) return;
            
            // 🆕 Ne pas interférer avec les tiebreakers
            if (gameState.isTiebreaker || gameState.isRivalryTiebreaker) {
                console.log('⚠️ Mode auto ignoré : tiebreaker en cours');
                return;
            }

            console.log('🤖 Mode Auto (trigger manuel) : Passage à la question suivante');

            // 🔥 FIX TIEBREAKER
            if (gameState.isTiebreaker) {
                await sendTiebreakerQuestion(gameState);
                return;
            }

            gameState.currentQuestionIndex++;

            if (gameState.mode === 'points' && gameState.currentQuestionIndex > gameState.questionsCount) {
                endGameByPoints(gameState);
                return;
            }

            const difficulty = getDifficultyForQuestion(gameState, gameState.currentQuestionIndex);
            const questions = await db.getRandomQuestions(
                difficulty,
                1,
                gameState.usedQuestionIds,
                gameState.serieFilter,
                shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],  // 🆕
                gameState.noSpoil  // 🚫 Filtre anti-spoil
            );


            if (questions.length === 0) {
                console.error('❌ Mode Auto : Aucune question disponible');
                return;
            }

            const question = questions[0];
            addToRecentSeries(gameState, question.serie);
            gameState.usedQuestionIds.push(question.id);

            const allAnswers = [
                { text: question.answer1, index: 1 },
                { text: question.answer2, index: 2 },
                { text: question.answer3, index: 3 },
                { text: question.answer4, index: 4 },
                { text: question.answer5, index: 5 },
                { text: question.answer6, index: 6 }
            ].filter(answer => answer.text !== null && answer.text !== '');

            const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
            const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);
            const wrongAnswersNeeded = gameState.answersCount - 1;
            const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);
            const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
            const finalAnswers = melangerReponses(selectedAnswers);
            const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

            const questionData = {
                questionNumber: gameState.currentQuestionIndex,
                totalQuestions: gameState.mode === 'points' ? gameState.questionsCount : null,
                questionId: question.id,
                question: question.question,
                answers: finalAnswers.map(a => a.text),
                serie: question.serie, jaquette: jaquetteDe(question.serie),
                difficulty: question.difficulty,
                timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
            };

            gameState.currentQuestion = {
                ...questionData,
                proofUrl: question.proof_url || null,
                correctAnswer: newCorrectIndex,
                difficulty: question.difficulty
            };

            gameState.questionStartTime = Date.now();
            gameState.showResults = false;
            gameState.lastQuestionResults = null;
            gameState.answers.clear();

            // Émettre l'event de préparation pour l'animation

            // Attendre 400ms pour l'animation de fermeture
            await new Promise(resolve => setTimeout(resolve, 400));

            diffuser(gameState, 'new-question', questionData);

            armerRevelation(gameState, () => { if (gameState.inProgress) revealAnswers(gameState, newCorrectIndex); });

        } catch (error) {
            console.error('❌ Erreur trigger auto:', error);
        }
    }, AUTO_DELAI_MS);

    res.json({ success: true });
});

// 🔁 Relancer une manche dans le même salon, avec les mêmes joueurs.
// Le salon n'est jamais refermé : seuls les écrans reviennent au lobby.
app.post('/admin/replay', (req, res) => {
    const gameState = req.room;

    if (gameState.inProgress) {
        return res.status(400).json({ error: 'Une partie est déjà en cours' });
    }

    gameState.winnerScreenData = null;
    gameState.isActive = true;   // une manche précédente a pu le refermer
    resetGameState(gameState);
    resetBombanimeState(gameState);
    resetRushState(gameState);

    // Ascension : la montée s'efface, les réglages restent. L'hôte a choisi
    // ses étages et sa durée avant la première manche ; il n'y a pas de raison
    // qu'il les rechoisisse entre deux. Sans cette remise à neuf, la manche
    // suivante repartait sur les progressions de la précédente.
    if (gameState.ascension) {
        const reglages = {
            floors: gameState.ascension.floors,
            timer: gameState.ascension.timer,
            syncEpreuves: gameState.ascension.syncEpreuves,
        };
        ascension.resetAscensionState(gameState);
        Object.assign(gameState.ascension, reglages);
    }

    // Collect : même chose, et pour la même raison. Sans cette remise à neuf,
    // la manche suivante repartait sur la table de la précédente — mains,
    // marché et sets compris.
    // ⚠️ « reinitialiser » repart d'un « etatNeuf », qui remet la taille de
    // main et le nombre de séries à leurs valeurs par défaut. L'hôte les a
    // choisies avant la première manche ; il n'a pas à les rechoisir entre
    // deux, donc on les repose par-dessus.
    if (gameState.collect) {
        const reglagesCollect = {
            main: gameState.collect.main,
            nbAnimes: gameState.collect.nbAnimes,
        };
        collect.reinitialiser(gameState);
        Object.assign(gameState.collect, reglagesCollect);
    }

    // 🕵️ Codanime : on éteint les minuteries de révélation et l'on vide la
    // grille, mais on GARDE la composition des équipes. Refaire les camps à
    // chaque manche obligerait l'hôte à tout recomposer entre deux parties,
    // et c'est précisément le moment où les joueurs veulent enchaîner.
    if (gameState.codanime) codanime.arreter(gameState);

    console.log(`🔁 Salon ${gameState.roomCode} : retour au lobby pour une nouvelle manche`);
    diffuser(gameState, 'retour-au-salon');
    broadcastLobbyUpdate(gameState);

    res.json({ success: true, playerCount: gameState.players.size });
});

// 🧪 La reponse de l etage courant, pour les suites automatisees. Les
// identifiants d Ascension sont opaques et ses images anonymes : sans cette
// porte, aucun test ne peut plus jouer un etage — et c est bien le but.
// Refusee en production ; le jeton d hote est deja exige par le garde /admin.
app.post('/admin/ascension/solution', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    const s = ascension.solutionEtage(req.room, req.body && req.body.playerId);
    if (!s) return res.status(404).json({ error: 'Aucun etage en cours pour ce joueur' });
    res.json(s);
});

// 🧪 Le nom du portrait qu un joueur a sous les yeux, pour les suites
// automatisees. Comme pour la tour : depuis que l image passe sous jeton, aucun
// test ne peut plus deviner ce qu il faut taper — et c est bien le but.
// Refusee en production ; le jeton d hote est deja exige par le garde /admin.
app.post('/admin/rush/solution', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).end();
    const gameState = req.room;
    const etat = gameState.rush && gameState.rush.joueurs.get(req.body && req.body.playerId);
    if (!etat) return res.status(404).json({ error: 'Aucune manche en cours pour ce joueur' });
    const sequence = gameState.rush.sequencePartagee
        ? gameState.rush.sequence
        : (gameState.rush.sequencesJoueur.get(req.body.playerId) || []);
    const idCourant = sequence[etat.curseur];
    if (rushOpening.estChanson(idCourant)) {
        const i = rushOpening.info(idCourant);
        return res.json({ nom: i.serie, w: rushOpening.chanson(idCourant).w, position: etat.curseur });
    }
    const perso = rushPersoParId(idCourant);
    if (!perso) return res.status(404).json({ error: 'Aucun portrait a cette position' });
    res.json({ nom: perso.nom, position: etat.curseur });
});

// Passer à la question suivante
app.post('/admin/next-question', async (req, res) => {
    const gameState = req.room;   // posée par le garde-fou d'hôte

    if (!gameState.inProgress) {
        return res.status(400).json({ error: 'Aucune partie en cours' });
    }

    // 🆕 Bloquer si la partie est déjà en cours de finalisation (dernière question atteinte)
    if (gameState.endingGame) {
        return res.status(400).json({ error: 'Partie en cours de finalisation', ending: true });
    }

    // Bloquer si une question est déjà en cours.
    // ⚠️ « En cours » veut dire NON RÉVÉLÉE, pas « chrono pas écoulé » : depuis la
    // révélation anticipée (tout le monde a répondu), une question peut être finie
    // bien avant la fin de son chrono, et l'hôte se faisait refuser « suivante ».
    if (gameState.questionStartTime && gameState.currentQuestion && !gameState.showResults) {
        const elapsed = Math.floor((Date.now() - gameState.questionStartTime) / 1000);
        if (elapsed < gameState.questionTime) {
            const timeRemaining = gameState.questionTime - elapsed;
            return res.status(400).json({
                error: 'Une question est déjà en cours',
                timeRemaining: timeRemaining,
                blocked: true
            });
        }
    }

    try {
        // 🔥 FIX TIEBREAKER: Si tiebreaker, lancer une question EXTREME
        if (gameState.isTiebreaker) {
            console.log('⚔️ Admin lance une question de départage');
            await sendTiebreakerQuestion(gameState);
            return res.json({ success: true, tiebreaker: true });
        }
        
        // 🆕 RIVALRY TIEBREAKER: Si tiebreaker rivalry, lancer une question de départage
        if (gameState.isRivalryTiebreaker) {
            console.log('⚔️ Admin lance une question de départage Rivalry');
            await sendRivalryTiebreakerQuestion(gameState);
            return res.json({ success: true, rivalryTiebreaker: true });
        }

        // Logique normale
        gameState.currentQuestionIndex++;

        // Vérifier si on a atteint le nombre max de questions en mode Points
        if (gameState.mode === 'points' && gameState.currentQuestionIndex > gameState.questionsCount) {
            // Fin de partie - déterminer le gagnant par points
            endGameByPoints(gameState);
            return res.json({ success: true, gameEnded: true });
        }

        const difficulty = getDifficultyForQuestion(gameState, gameState.currentQuestionIndex);

        // 🔥 DEBUG: Afficher le filtre utilisé
        console.log(`🔍 Filtre série actif: ${gameState.serieFilter}`);

        const questions = await db.getRandomQuestions(
            difficulty,
            1,
            gameState.usedQuestionIds,
            gameState.serieFilter,
            shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],  // 🆕
            gameState.noSpoil  // 🚫 Filtre anti-spoil
        );


        if (questions.length === 0) {
            return res.status(404).json({ error: 'Aucune question disponible' });
        }

        const question = questions[0];
        addToRecentSeries(gameState, question.serie);

        // 🔥 DEBUG: Afficher la série de la question retournée
        console.log(`📌 Question série: ${question.serie}, difficulté: ${difficulty}`);

        gameState.usedQuestionIds.push(question.id);

        console.log(`📌 Question ${gameState.currentQuestionIndex}/${gameState.mode === 'points' ? gameState.questionsCount : '∞'} - Difficulté: ${difficulty}`);
        // Récupérer toutes les réponses disponibles
        const allAnswers = [
            { text: question.answer1, index: 1 },
            { text: question.answer2, index: 2 },
            { text: question.answer3, index: 3 },
            { text: question.answer4, index: 4 },
            { text: question.answer5, index: 5 },
            { text: question.answer6, index: 6 }
        ].filter(answer => answer.text !== null && answer.text !== '');

        const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
        const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);

        const wrongAnswersNeeded = gameState.answersCount - 1;
        const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);

        const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
        const finalAnswers = melangerReponses(selectedAnswers);

        const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

        const questionData = {
            questionNumber: gameState.currentQuestionIndex,
            totalQuestions: gameState.mode === 'points' ? gameState.questionsCount : null,
            questionId: question.id,
            question: question.question,
            answers: finalAnswers.map(a => a.text),
            serie: question.serie, jaquette: jaquetteDe(question.serie),
            difficulty: question.difficulty, // ✅ Important pour le calcul des points
            timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
        };

        gameState.currentQuestion = {
            ...questionData,
            proofUrl: question.proof_url || null,
            correctAnswer: newCorrectIndex,
            difficulty: question.difficulty // ✅ Stocker aussi dans l'état
        };

        gameState.questionStartTime = Date.now();
        gameState.showResults = false;
        gameState.lastQuestionResults = null;
        gameState.answers.clear();
        gameState.liveAnswers.clear();
        updateLiveAnswerStats(gameState);



        diffuser(gameState, 'new-question', questionData);

        armerRevelation(gameState, () => { if (gameState.inProgress) revealAnswers(gameState, newCorrectIndex); });

        res.json({ success: true, question: questionData });
    } catch (error) {
        console.error('❌ Erreur question suivante:', error);
        res.status(500).json({ error: error.message });
    }
});


// Fonction pour calculer la répartition des questions par difficulté
function getQuestionDistribution(totalQuestions) {
    return {
        veryeasy: Math.round(totalQuestions * 0.10),
        easy: Math.round(totalQuestions * 0.20),
        medium: Math.round(totalQuestions * 0.30),
        hard: Math.round(totalQuestions * 0.20),
        veryhard: Math.round(totalQuestions * 0.10),
        extreme: Math.round(totalQuestions * 0.10)
    };
}

// Fonction pour révéler les réponses
// ⚠️ La preuve reste au serveur jusqu'a la revelation. L'URL nomme souvent
// la reponse — « …/wiki/Gaara » passe sous « De quel village est originaire
// Gaara ? », mais pas sous « Qui est le pere de Boruto ? ». Elle partait avec
// « new-question », donc lisible dans l'onglet reseau avant d'avoir repondu.
// Elle repart avec « question-results », quand la reponse est deja dite.
// ⏱️ LA RÉVÉLATION D'UNE QUESTION DU QUIZ — à la fin du chrono, ou PLUS TÔT si
// tous ceux qui peuvent répondre l'ont fait (9 déc. 2026). Le minuteur vit dans
// le salon pour pouvoir être annulé : laissé filer après une révélation anticipée,
// il serait tombé PENDANT la question suivante et l'aurait révélée avec la bonne
// réponse de la précédente.
function armerRevelation(gameState, reveler) {
    clearTimeout(gameState.minuteurRevelation);
    gameState.revelerQuestion = reveler;
    gameState.minuteurRevelation = setTimeout(() => {
        gameState.minuteurRevelation = null;
        gameState.revelerQuestion = null;
        reveler();
    }, gameState.questionTime * 1000);
}

// Ceux dont on attend une réponse : exactement ceux que submit-answer accepte
// (branchés, pas partis, et en vies pas encore éliminés). ⚠️ En cas de doute on
// INCLUT : quelqu'un compté à tort fait seulement attendre la fin du chrono, alors
// que quelqu'un oublié se ferait couper la parole. Un joueur rebranché en pleine
// question a une socket neuve, sa réponse est rangée sous l'ancienne : il ne
// compte pas comme ayant répondu, et l'on retombe sur le chrono — c'est voulu.
function tousOntRepondu(gameState) {
    const attendus = [...gameState.players.entries()].filter(([, p]) =>
        !p.disconnectedAt && !p.parti && !p.estBot
        && !(gameState.mode === 'lives' && p.lives === 0));
    return attendus.length > 0 && attendus.every(([sid]) => gameState.answers.has(sid));
}

function revelerSiToutLeMondeARepondu(gameState) {
    if (gameState.showResults || gameState.isRivalryTiebreaker) return;
    if (!gameState.minuteurRevelation || !gameState.revelerQuestion) return;
    if (!tousOntRepondu(gameState)) return;
    const reveler = gameState.revelerQuestion;
    clearTimeout(gameState.minuteurRevelation);
    // Un temps de 600 ms : le dernier à répondre voit son clic avant que tout bascule
    gameState.minuteurRevelation = setTimeout(() => {
        gameState.minuteurRevelation = null;
        gameState.revelerQuestion = null;
        reveler();
    }, 600);
    gameState.revelerQuestion = null;
}

function revealAnswers(gameState, correctAnswer) {
    // 🆕 Si tiebreaker rivalry en cours, ne pas interférer
    if (gameState.isRivalryTiebreaker) {
        console.log('⚠️ revealAnswers ignoré : tiebreaker rivalry en cours');
        return;
    }
    
    const stats = {
        correct: 0,
        wrong: 0,
        afk: 0,
        livesDistribution: { 3: 0, 2: 0, 1: 0, 0: 0 }
    };

    let eliminatedThisRound = 0;
    const playersDetails = [];

    // 🔥 FIX: Si tiebreaker, utiliser la fonction dédiée
    if (gameState.isTiebreaker) {
        revealTiebreakerAnswers(gameState, correctAnswer);
        return;
    }

    // Mode Points: calculer les scores
    if (gameState.mode === 'points') {
        gameState.players.forEach((player, socketId) => {
            const playerAnswer = gameState.answers.get(socketId);
            let isCorrect = false;
            let status = 'afk';

            if (!playerAnswer) {
                stats.afk++;
                status = 'afk';
            } else if (playerAnswer.answer === correctAnswer) {
                stats.correct++;

                // 🆕 Appliquer le multiplicateur x2 si bonus actif
                let pointsEarned = getPointsForDifficulty(gameState.currentQuestion.difficulty);
                // ✖️ ×2, ou ×4 quand les DEUX ×2 ont été joués sur la même
                // question. Le compte est celui du SERVEUR (`use-bonus`) : le
                // client ne fait que dire « doublex2 », jamais combien.
                const pileX2 = pileX2De(gameState, player);
                if (pileX2 >= 2) {
                    pointsEarned *= 4;
                    console.log(`💜 ${player.username} : Points x4 appliqué ! ${pointsEarned} points`);
                // ⚠️ Plus de repli sur `bonusActive` : c'est le CLIENT qui le dit, et
                // un client qui garderait « doublex2 » d'une question à l'autre
                // doublerait sans avoir payé. Seul le compte de `use-bonus` fait foi.
                } else if (pileX2 === 1) {
                    pointsEarned *= 2;
                    console.log(`💰 ${player.username} : Points x2 appliqué ! ${pointsEarned} points`);
                }

                player.points = (player.points || 0) + pointsEarned;

                isCorrect = true;
                status = 'correct';

                // 🆕 Incrémenter le combo
                updatePlayerCombo(gameState, socketId);
            } else {
                stats.wrong++;
                status = 'wrong';
            }

            playersDetails.push({
                socketId: socketId,
                playerId: player.playerId,
                correctAnswers: player.correctAnswers || 0,
                username: player.username,
                lives: player.lives,
                points: player.points || 0,
                status: status,
                responseTime: playerAnswer?.time || null,
                isCorrect: isCorrect,
                selectedAnswer: playerAnswer?.answer ? gameState.currentQuestion.answers[playerAnswer.answer - 1] : null,
                pointsEarned: isCorrect ? getPointsForDifficulty(gameState.currentQuestion.difficulty) : 0, // 🔥 NOUVEAU
                team: player.team || null, // 🆕 Équipe du joueur
                // 🖼️ Le classement l affiche a cote du pseudo. Nom NU : le jeton
                // de version est colle par le client au moment de peindre.
                avatarUrl: player.avatarUrl || null
            });
        });
    } else {
        // Mode Vie - Logique originale

        // ⚠️ LA PHOTO DES CAMPS, prise AVANT la moindre perte de vie. Quand
        // plusieurs camps tombent sur la même question, c est elle qui les
        // départage — après coup ils sont tous à zéro et plus rien ne les
        // distingue. Prise ici, et nulle part ailleurs.
        photographierCamps(gameState);

        const alivePlayers = getAlivePlayers(gameState);
        const allHaveOneLife = alivePlayers.every(p => p.lives === 1);
        let allWillLose = false;

        if (allHaveOneLife && alivePlayers.length > 1) {
            // Vérifier si quelqu'un a répondu correctement
            const someoneCorrect = Array.from(alivePlayers).some(player => {
                const playerAnswer = gameState.answers.get(player.socketId);
                return playerAnswer && playerAnswer.answer === correctAnswer;
            });

            // 🔥 NOUVEAU : Vérifier si quelqu'un a un Shield actif
            const someoneHasShield = Array.from(alivePlayers).some(player => {
                return player.activeShield === true;
            });

            // Si personne n'a répondu juste ET personne n'a de Shield → Tous vont perdre
            allWillLose = !someoneCorrect && !someoneHasShield;
        }

        gameState.players.forEach((player, socketId) => {
            let status = 'afk';
            let isCorrect = false;
            const playerAnswer = gameState.answers.get(socketId);

            // 🔥 FIX SHIELD + AFK: Vérifier le Shield dans les données du joueur
            const hasShield = player.activeShield === true;

            console.log(`🔍 ${player.username} (${socketId}):`);
            console.log(`   - playerAnswer:`, playerAnswer);
            console.log(`   - bonusActive (answer):`, playerAnswer?.bonusActive);
            console.log(`   - activeShield (player):`, player.activeShield);
            console.log(`   - hasShield:`, hasShield);

            if (player.lives === 0) {
                stats.livesDistribution[0]++;
                status = 'eliminated';
            } else if (!playerAnswer) {
                stats.afk++;
                if (!allWillLose) {
                    // 🛡️ Shield protège contre l'AFK
                    if (hasShield) {
                        console.log(`🛡️ ${player.username} protégé par le Bouclier (AFK)`);
                        status = 'afk-shielded';
                        player.activeShield = false; // ✅ Consommer le Shield
                    } else {
                        player.lives--;
                        if (player.lives === 0) {
                            eliminatedThisRound++;
                        }
                        status = 'afk';
                    }
                } else {
                    status = 'afk';
                }
            } else if (playerAnswer.answer === correctAnswer) {
                stats.correct++;
                player.correctAnswers++;
                // 🏆 LA SERIE DE BONNES REPONSES D AFFILEE (docs/classement.md).
                //
                // ⚠️ `correctAnswers` compte le TOTAL, pas la suite : dix
                // bonnes réponses dispersées dans trente questions y valent
                // autant que dix d affilée. Le record du mode Classique est
                // la suite, et c est le seul chiffre du mode qui se compare
                // SANS seau de réglages — il ne dépend ni du nombre de
                // questions, ni du bonus de vitesse, ni du nombre de joueurs.
                player.serie = (player.serie || 0) + 1;
                if (player.serie > (player.serieMax || 0)) player.serieMax = player.serie;
                status = 'correct';
                isCorrect = true;

                // 🔥 Ne pas consommer le Shield si bonne réponse
                if (hasShield) {
                    player.activeShield = false; // ✅ Retirer le Shield (pas utilisé)
                    console.log(`🛡️ Shield retiré (bonne réponse, non utilisé)`);
                }

                updatePlayerCombo(gameState, socketId);

            } else {
                stats.wrong++;
                // 🏆 La suite s arrête ici. ⚠️ Dans le `else` ET NON sur le
                // seul « wrong » : une réponse protégée par un bouclier reste
                // une mauvaise réponse, et un « d affilée » qui survit à une
                // erreur ne veut plus rien dire. Le bouclier sauve une vie,
                // pas une série.
                player.serie = 0;
                if (!allWillLose) {
                    // 🛡️ Shield protège contre la mauvaise réponse
                    if (hasShield) {
                        console.log(`🛡️ ${player.username} protégé par Shield (mauvaise réponse)`);
                        status = 'wrong-shielded';
                        player.activeShield = false; // ✅ Consommer le Shield
                    } else {
                        player.lives--;
                        if (player.lives === 0) {
                            eliminatedThisRound++;
                        }
                        status = 'wrong';
                    }
                } else {
                    status = 'wrong';
                }
            }

            if (player.lives > 0 || status !== 'eliminated') {
                stats.livesDistribution[player.lives]++;
            }

            playersDetails.push({
                socketId: socketId,
                playerId: player.playerId,
                correctAnswers: player.correctAnswers || 0,
                username: player.username,
                lives: player.lives,
                points: player.points || 0,
                status: status,
                responseTime: playerAnswer?.time || null,
                isCorrect: isCorrect,
                selectedAnswer: playerAnswer?.answer ? gameState.currentQuestion.answers[playerAnswer.answer - 1] : null,
                shieldUsed: hasShield, // 🔥 Indiquer si le Shield a été utilisé
                team: player.team || null, // 🆕 Équipe du joueur
                avatarUrl: player.avatarUrl || null
            });
        });


    }

    const alivePlayersAfter = gameState.mode === 'points'
        ? Array.from(gameState.players.values())
        : getAlivePlayers(gameState);

    const playersData = Array.from(gameState.players.values()).map(player => ({
        playerId: player.playerId,
        username: player.username,
        lives: player.lives,
        correctAnswers: player.correctAnswers,
        points: player.points || 0,
        isLastGlobalWinner: player.playerId === gameState.lastGlobalWinner,
        team: player.team || null, // 🆕 Équipe du joueur
        avatarUrl: player.avatarUrl || null
    }));

    let fastestPlayer = null;
    playersDetails.forEach(p => {
        if (p.isCorrect && p.responseTime !== null) {
            if (!fastestPlayer || p.responseTime < fastestPlayer.time) {
                fastestPlayer = {
                    username: p.username,
                    socketId: p.socketId, // 🆕 Ajouter socketId pour identifier le premier
                    time: p.responseTime
                };
            }
        }
    });

    // 🆕 BONUS RAPIDITÉ : +500 points au joueur le plus rapide (mode points uniquement)
    if (gameState.mode === 'points' && gameState.speedBonus && fastestPlayer) {
        const SPEED_BONUS_POINTS = 500;
        
        // Mettre à jour les points du joueur dans gameState
        const player = gameState.players.get(fastestPlayer.socketId);
        if (player) {
            player.points = (player.points || 0) + SPEED_BONUS_POINTS;
            console.log(`⚡ Bonus rapidité: ${fastestPlayer.username} +${SPEED_BONUS_POINTS} pts (total: ${player.points})`);
            
            // Mettre à jour playersDetails pour les résultats
            const playerDetail = playersDetails.find(p => p.socketId === fastestPlayer.socketId);
            if (playerDetail) {
                playerDetail.points = player.points;
                playerDetail.speedBonus = SPEED_BONUS_POINTS;
                // 🔥 IMPORTANT: Ajouter le bonus à pointsEarned pour le calcul côté client
                playerDetail.pointsEarned = (playerDetail.pointsEarned || 0) + SPEED_BONUS_POINTS;
            }
            
            // Notifier le joueur du bonus (juste pour la notification)
            const socket = io.sockets.sockets.get(fastestPlayer.socketId);
            if (socket) {
                socket.emit('speed-bonus', { 
                    points: SPEED_BONUS_POINTS
                });
            }
        }
        
        // Ajouter l'info au fastestPlayer pour l'affichage
        fastestPlayer.speedBonus = SPEED_BONUS_POINTS;
    }

    // 🆕 DÉFIS : Vérifier les défis pour chaque joueur
    const currentDifficulty = gameState.currentQuestion?.difficulty || 'medium';
    const currentSeries = gameState.currentQuestion?.serie || '';
    
    playersDetails.forEach(p => {
        const playerAnswer = gameState.answers.get(p.socketId);
        if (!playerAnswer) return;
        
        const answerData = {
            correct: p.isCorrect,
            responseTime: p.responseTime || 999999,
            difficulty: currentDifficulty,
            series: currentSeries,
            isFirst: fastestPlayer && fastestPlayer.socketId === p.socketId
        };
        
        const completedChallenges = checkChallenges(gameState, p.socketId, answerData);
        
        // Si des défis sont complétés, ajouter les bonus à l'inventaire
        if (completedChallenges.length > 0) {
            const bonusData = gameState.playerBonuses.get(p.socketId);
            if (bonusData) {
                completedChallenges.forEach(({ reward }) => {
                    bonusData.bonusInventory[reward]++;
                    console.log(`🎁 Bonus ${reward} ajouté à ${p.username} (total: ${bonusData.bonusInventory[reward]})`);
                });
                
                // Envoyer mise à jour des bonus au joueur
                const socket = io.sockets.sockets.get(p.socketId);
                if (socket) {
                    socket.emit('combo-updated', {
                        comboLevel: bonusData.comboLevel,
                        comboProgress: bonusData.comboProgress,
                        bonusInventory: bonusData.bonusInventory
                    });
                }
            }
        }
        
        // Envoyer mise à jour des défis au joueur
        const socket = io.sockets.sockets.get(p.socketId);
        if (socket) {
            socket.emit('challenges-updated', {
                challenges: getPlayerChallengesState(gameState, p.socketId),
                completedChallenges: completedChallenges
            });
        }
    });

    // 🆕 Mettre à jour les scores d'équipe en mode Rivalité
    if (gameState.lobbyMode === 'rivalry') {
        updateTeamScores(gameState);
    }

    const resultsData = {
        correctAnswer,
        // La preuve, enfin : la reponse vient d'etre dite, l'URL ne trahit plus rien.
        proofUrl: (gameState.currentQuestion && gameState.currentQuestion.proofUrl) || null,
        stats,
        eliminatedCount: eliminatedThisRound,
        remainingPlayers: alivePlayersAfter.length,
        players: playersDetails,
        playersData: playersData,
        gameMode: gameState.mode,
        fastestPlayer: fastestPlayer,
        // 🆕 Données équipe pour mode Rivalité
        lobbyMode: gameState.lobbyMode,
        teamScores: gameState.lobbyMode === 'rivalry' ? gameState.teamScores : null,
        teamNames: gameState.lobbyMode === 'rivalry' ? gameState.teamNames : null,
        // 🆕 Flag dernière question (mode points) → client désactive le bouton "Suivant"
        isLastQuestion: gameState.mode === 'points' && gameState.currentQuestionIndex >= gameState.questionsCount,
        // De quoi dessiner le décompte du mode auto chez l'hôte
        autoDelai: AUTO_DELAI_MS,
    };

    gameState.showResults = true;
    // Les pourcentages n'ont circulé jusqu'ici que vides : c'est maintenant
    // qu'ils s'affichent, donc maintenant qu'on les envoie.
    updateLiveAnswerStats(gameState);
    gameState.lastQuestionResults = resultsData;

    diffuser(gameState, 'question-results', resultsData);

    // Vérifier fin de partie selon le mode
    if (gameState.mode === 'lives') {
        // Recalculer les joueurs en vie APRÈS les mises à jour
        const currentAlivePlayers = getAlivePlayers(gameState);
        console.log(`🔍 Joueurs en vie après cette question: ${currentAlivePlayers.length}`);

        // 🆕 MODE RIVALITÉ : Vérifier si une équipe est éliminée
        if (gameState.lobbyMode === 'rivalry') {
            const rivalryWinner = checkRivalryWinner(gameState);
            if (rivalryWinner && rivalryWinner !== 'draw') {
                console.log(`🏆 Fin de partie Rivalité - Équipe gagnante: Team ${rivalryWinner} (${gameState.teamNames[rivalryWinner]})`);
                endGameRivalry(gameState, rivalryWinner);
                return;
            } else if (rivalryWinner === 'draw') {
                console.log(`⚖️ Égalité en mode Rivalité - Les deux équipes éliminées`);
                endGameRivalry(gameState, 'draw');
                return;
            }
        } else {
            // Mode classique
            if (currentAlivePlayers.length <= 1) {
                // 0 ou 1 joueur restant = fin de partie
                const winner = currentAlivePlayers.length === 1 ? currentAlivePlayers[0] : null;
                console.log(`🏁 Fin de partie mode vie - Gagnant: ${winner ? winner.username : 'Aucun'}`);
                endGame(gameState, winner);
                return; // 🔥 IMPORTANT: Arrêter ici pour ne pas continuer avec le mode auto
            }
        }
    } else if (gameState.mode === 'points' && gameState.currentQuestionIndex >= gameState.questionsCount) {
        // 🆕 MODE RIVALITÉ : Fin par points
        if (gameState.lobbyMode === 'rivalry') {
            gameState.endingGame = true;  // 🆕 Bloque /admin/next-question pendant le délai
            gameState.rivalryEndGameTimeout = setTimeout(() => {
                endGameRivalryPoints(gameState);
            }, 100); // 🔥 FIX: Afficher le winner directement (comme en classique)
            return; // 🆕 IMPORTANT: Arrêter pour ne pas continuer avec le mode auto
        } else {
            // Terminer automatiquement après la dernière question
            gameState.endingGame = true;  // 🆕 Bloque /admin/next-question pendant le délai
            setTimeout(() => {
                endGameByPoints(gameState);
            }, 100);
        }
    }


    // 🆕 MODE AUTO : Passer automatiquement à la question suivante après 3s
    if (gameState.autoMode && gameState.inProgress) {
        // 🆕 Ne pas interférer avec les tiebreakers (ils ont leur propre logique)
        if (gameState.isTiebreaker || gameState.isRivalryTiebreaker) {
            console.log('⏱️ Mode Auto : Tiebreaker en cours, pas d\'interférence');
            return;
        }
        
        console.log(`⏱️ Mode Auto : Question suivante dans ${AUTO_DELAI_MS / 1000}s...`);

        // Annuler le timeout précédent si existant
        if (gameState.autoModeTimeout) {
            clearTimeout(gameState.autoModeTimeout);
        }

        gameState.autoModeTimeout = setTimeout(async () => {
            if (!gameState.inProgress) return; // Sécurité : vérifier que la partie est toujours en cours
            
            // 🆕 Double vérification tiebreaker
            if (gameState.isTiebreaker || gameState.isRivalryTiebreaker) return;

            console.log('🤖 Mode Auto : Passage automatique à la question suivante');

            // 🔥 FIX TIEBREAKER: Si tiebreaker, lancer une question EXTREME
            if (gameState.isTiebreaker) {
                await sendTiebreakerQuestion(gameState);
                return;
            }

            // Logique normale (copie de /admin/next-question)
            gameState.currentQuestionIndex++;

            // Vérifier si on a atteint le nombre max de questions en mode Points
            if (gameState.mode === 'points' && gameState.currentQuestionIndex > gameState.questionsCount) {
                endGameByPoints(gameState);
                return;
            }

            try {
                const difficulty = getDifficultyForQuestion(gameState, gameState.currentQuestionIndex);

                // 🔥 FIX: AJOUTER gameState.serieFilter (c'était probablement déjà là, mais vérifie bien)
                console.log(`🔍 [Mode Auto Timer] Filtre série: ${gameState.serieFilter}`); // 🔥 NOUVEAU LOG

                const questions = await db.getRandomQuestions(
                    difficulty,
                    1,
                    gameState.usedQuestionIds,
                    gameState.serieFilter,
                    shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],  // 🆕
                    gameState.noSpoil  // 🚫 Filtre anti-spoil
                );

                if (questions.length === 0) {
                    console.error('❌ Aucune question disponible (mode auto)');
                    return;
                }

                const question = questions[0];
                addToRecentSeries(gameState, question.serie);
                gameState.usedQuestionIds.push(question.id);

                console.log(`📌 Question ${gameState.currentQuestionIndex}/${gameState.mode === 'points' ? gameState.questionsCount : '∞'} - Difficulté: ${difficulty}`);

                // Préparer les réponses
                const allAnswers = [
                    { text: question.answer1, index: 1 },
                    { text: question.answer2, index: 2 },
                    { text: question.answer3, index: 3 },
                    { text: question.answer4, index: 4 },
                    { text: question.answer5, index: 5 },
                    { text: question.answer6, index: 6 }
                ].filter(answer => answer.text !== null && answer.text !== '');

                const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
                const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);
                const wrongAnswersNeeded = gameState.answersCount - 1;
                const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);
                const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
                const finalAnswers = melangerReponses(selectedAnswers);
                const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

                const questionData = {
                    questionNumber: gameState.currentQuestionIndex,
                    totalQuestions: gameState.mode === 'points' ? gameState.questionsCount : null,
                    questionId: question.id,
                    question: question.question,
                    answers: finalAnswers.map(a => a.text),
                    serie: question.serie, jaquette: jaquetteDe(question.serie),
                    difficulty: question.difficulty,
                    timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
                };

                gameState.currentQuestion = {
                    ...questionData,
                    proofUrl: question.proof_url || null,
                    correctAnswer: newCorrectIndex,
                    difficulty: question.difficulty
                };

                gameState.questionStartTime = Date.now();
                gameState.showResults = false;
                gameState.lastQuestionResults = null;
                gameState.answers.clear();


                // 🔥 Animation de fermeture avant la nouvelle question
                await new Promise(resolve => setTimeout(resolve, 400));

                diffuser(gameState, 'new-question', questionData);

                armerRevelation(gameState, () => { if (gameState.inProgress) revealAnswers(gameState, newCorrectIndex); });

            } catch (error) {
                console.error('❌ Erreur mode auto:', error);
            }
        }, AUTO_DELAI_MS);
    }
}


function getPointsForDifficulty(difficulty) {
    const pointsMap = {
        'veryeasy': 500,
        'easy': 1000,
        'medium': 1500,
        'hard': 2000,
        'veryhard': 2500,
        'extreme': 3000
    };

    return pointsMap[difficulty] || 1000; // Défaut 1000 si difficulté inconnue
}

// 🔥 FIX TIEBREAKER: Fonction dédiée pour révéler les résultats du tiebreaker
// ⚠️ LE DÉPARTAGE N'A PAS DE BONUS DE RAPIDITÉ, et c'est voulu.
//
// Cette fonction donne un forfait de 3 000 points à toute bonne réponse et
// ne regarde ni `speedBonus` ni le plus rapide. Conséquence : deux joueurs
// qui répondent juste restent À ÉGALITÉ, et `checkTiebreakerWinner` relance
// une question. Le duel dure donc tant que les deux savent.
//
// Avec les 500 points du bonus, le plus rapide des deux passerait devant
// alors qu'ils ont tous les deux trouvé : le départage se conclurait sur un
// temps de réaction dès la première question, et non sur ce que les joueurs
// savent. Le mode Points récompense la vitesse pendant la partie ; le
// départage, lui, tranche sur la connaissance.
//
// Ne pas « harmoniser » avec `revealAnswers`.
function revealTiebreakerAnswers(gameState, correctAnswer) {
    console.log('⚔️ Révélation résultats tiebreaker');

    const stats = {
        correct: 0,
        wrong: 0,
        afk: 0
    };

    const playersDetails = [];

    // 🔥 FIX: Analyser TOUS les joueurs ET incrémenter TOUS les points
    gameState.players.forEach((player, socketId) => {
        const playerAnswer = gameState.answers.get(socketId);
        let isCorrect = false;
        let status = 'spectator';

        // Vérifier si le joueur est en tiebreaker (pour l'affichage visuel uniquement)
        const isInTiebreaker = gameState.tiebreakerPlayers.includes(player.playerId);

        // 🔥 FIX: Traiter la réponse de TOUS les joueurs, pas seulement ceux en tiebreaker
        if (!playerAnswer) {
            stats.afk++;
            status = 'afk';
        } else if (playerAnswer.answer === correctAnswer) {
            stats.correct++;

            // 🔥 Tiebreaker = toujours EXTREME = 3000 points
            const pointsEarned = 3000;
            player.points = (player.points || 0) + pointsEarned;

            isCorrect = true;
            status = 'correct';
        } else {
            stats.wrong++;
            status = 'wrong';
        }

        playersDetails.push({
            socketId: socketId,
            username: player.username,
            points: player.points || 0,
            status: status,
            responseTime: playerAnswer?.time || null,
            isCorrect: isCorrect,
            isInTiebreaker: isInTiebreaker,
            pointsEarned: isCorrect ? 3000 : 0 // 🔥 NOUVEAU (toujours 3000 en tiebreaker)
        });
    });

    const playersData = Array.from(gameState.players.values()).map(player => ({
        playerId: player.playerId,
        username: player.username,
        points: player.points || 0,
        isLastGlobalWinner: player.playerId === gameState.lastGlobalWinner,
        avatarUrl: player.avatarUrl || null
    }));

    const resultsData = {
        correctAnswer: correctAnswer,
        proofUrl: (gameState.currentQuestion && gameState.currentQuestion.proofUrl) || null,
        stats: stats,
        players: playersDetails,
        playersData: playersData,
        gameMode: 'points',
        isTiebreaker: true,
        remainingPlayers: gameState.tiebreakerPlayers.length
    };

    gameState.showResults = true;
    // Les pourcentages n'ont circulé jusqu'ici que vides : c'est maintenant
    // qu'ils s'affichent, donc maintenant qu'on les envoie.
    updateLiveAnswerStats(gameState);
    gameState.lastQuestionResults = resultsData;

    diffuser(gameState, 'question-results', resultsData);

    console.log(`⚔️ Résultats tiebreaker: ${stats.correct} bonne(s) réponse(s), ${stats.wrong} mauvaise(s), ${stats.afk} AFK`);

    // 🔥 FIX: Vérifier IMMÉDIATEMENT le gagnant
    setTimeout(async () => {
        await checkTiebreakerWinner(gameState);
    }, 100);
}


// Fonction pour terminer une partie en mode Points
async function endGameByPoints(gameState) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);

    try {
        // Trier les joueurs par points (décroissant)
        const sortedPlayers = Array.from(gameState.players.values())
            .sort((a, b) => (b.points || 0) - (a.points || 0));

        // Détecter les égalités
        const maxPoints = sortedPlayers[0]?.points || 0;
        const winners = sortedPlayers.filter(p => p.points === maxPoints);

        // CAS 1: UN SEUL GAGNANT
        if (winners.length === 1) {
            const winner = winners[0];
            gameState.lastGlobalWinner = winner.playerId;

            if (winner && winner.points > 0) {


                const winnerData = {
                    // ⚠️ `playerId` est ce par quoi l xp retrouve le vainqueur
                    // (voir `gagnantsDuQuiz`). Le pseudo ne suffit pas : rien
                    // n interdit deux joueurs du meme nom dans un salon.
                    playerId: winner.playerId,
                    username: winner.username,
                    points: winner.points || 0
                };

                console.log(`🏆 Gagnant: ${winner.username} avec ${winner.points} points`);

                // Créer le podium Top 3
                const podium = sortedPlayers.slice(0, 3).map((player, index) => ({
                    rank: index + 1,
                    username: player.username,
                    points: player.points || 0,
                    avatarUrl: player.avatarUrl || null
                }));

                const { playersData, topPlayers } = await generateGameEndedData(gameState);
                
                // 🔥 Sauvegarder les données de la dernière question AVANT le reset
                const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

                gameState.winnerScreenData = {
                    winner: winnerData,
                    podium: podium,
                    duration,
                    totalQuestions: gameState.currentQuestionIndex,
                    gameMode: 'points',
                    playersData,
                    topPlayers,
                    lastQuestionPlayers
                };

                emitGameEnded(gameState, {
                    winner: winnerData,
                    podium: podium,
                    duration,
                    totalQuestions: gameState.currentQuestionIndex,
                    gameMode: 'points',
                    playersData,
                    topPlayers,
                    lastQuestionPlayers
                });

                // Reset complet
                resetGameState(gameState);
            }
        }
        // CAS 2: ÉGALITÉ → QUESTION DE DÉPARTAGE
        else {
            console.log(`⚖️ ÉGALITÉ: ${winners.length} joueurs avec ${maxPoints} points → Question de départage !`);

            // Stocker les playerId
            gameState.isTiebreaker = true;
            gameState.tiebreakerPlayers = winners.map(w => w.playerId);
            // La partie n'est plus en train de se terminer : elle se prolonge.
            // Sans ça l'hôte se heurtait à « Partie en cours de finalisation ».
            gameState.endingGame = false;


            diffuser(gameState, 'tiebreaker-announced', {
                tiebreakerPlayers: winners.map(w => ({
                    playerId: w.playerId,
                    username: w.username,
                    points: w.points
                })),
                message: '⚖️ Égalité ! Question de départage...'
            });

            console.log('⚠️ En attente que l\'admin lance la question de départage...');
        }

    } catch (error) {
        console.error('❌ Erreur fin de partie (Mode Points):', error);
    }
}


// FONCTION: Envoyer une question de départage (EXTREME)
async function sendTiebreakerQuestion(gameState) {
    try {
        gameState.currentQuestionIndex++;

        // Toujours prendre une question EXTREME pour le tiebreaker
        const difficulty = 'extreme';

        const questions = await db.getRandomQuestions(
            difficulty,
            1,
            gameState.usedQuestionIds,
            gameState.serieFilter,
            shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],  // 🆕
            gameState.noSpoil  // 🚫 Filtre anti-spoil
        );


        if (questions.length === 0) {
            console.error('❌ Aucune question extreme disponible pour tiebreaker');
            // Fallback: terminer avec égalité
            await endGameWithTie(gameState);
            return;
        }

        const question = questions[0];
        addToRecentSeries(gameState, question.serie);
        gameState.usedQuestionIds.push(question.id);

        console.log(`⚔️ Question de départage ${gameState.currentQuestionIndex} - Difficulté: EXTREME`);

        // Préparer les réponses
        const allAnswers = [
            { text: question.answer1, index: 1 },
            { text: question.answer2, index: 2 },
            { text: question.answer3, index: 3 },
            { text: question.answer4, index: 4 },
            { text: question.answer5, index: 5 },
            { text: question.answer6, index: 6 }
        ].filter(answer => answer.text !== null && answer.text !== '');

        const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
        const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);
        const wrongAnswersNeeded = gameState.answersCount - 1;
        const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);
        const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
        const finalAnswers = melangerReponses(selectedAnswers);
        const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

        const questionData = {
            questionNumber: gameState.currentQuestionIndex,
            totalQuestions: null,
            questionId: question.id,
            question: question.question,
            answers: finalAnswers.map(a => a.text),
            serie: question.serie, jaquette: jaquetteDe(question.serie),
            difficulty: 'extreme',
            timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
            isTiebreaker: true,
        };

        gameState.currentQuestion = {
            ...questionData,
            proofUrl: question.proof_url || null,
            correctAnswer: newCorrectIndex
        };

        gameState.questionStartTime = Date.now();
        gameState.showResults = false;
        gameState.lastQuestionResults = null;
        gameState.answers.clear();


        // Envoyer la question à TOUS les joueurs
        diffuser(gameState, 'new-question', questionData);

        // 🔥 FIX: Attendre la fin du timer PUIS révéler
        armerRevelation(gameState, () => { if (gameState.inProgress && gameState.isTiebreaker) revealTiebreakerAnswers(gameState, newCorrectIndex); });

    } catch (error) {
        console.error('❌ Erreur question tiebreaker:', error);
    }
}

// 🔥 FIX TIEBREAKER: Fonction pour vérifier si on a un gagnant
async function checkTiebreakerWinner(gameState) {
    console.log('🔍 Vérification gagnant tiebreaker...');

    // 🆕 FIX: Récupérer TOUS les joueurs et les trier par points
    const allPlayersSorted = Array.from(gameState.players.values())
        .sort((a, b) => (b.points || 0) - (a.points || 0));

    if (allPlayersSorted.length === 0) {
        console.error('❌ Aucun joueur trouvé');
        return;
    }

    // 🆕 FIX: Le max points peut avoir changé (un joueur a pu rattraper)
    const maxPoints = allPlayersSorted[0]?.points || 0;
    const stillTied = allPlayersSorted.filter(p => p.points === maxPoints);

    console.log(`📊 Max points: ${maxPoints}, Joueurs à ${maxPoints} pts: ${stillTied.length}`);

    // 🆕 FIX: Mettre à jour la liste des joueurs en tiebreaker (peut avoir changé)
    gameState.tiebreakerPlayers = stillTied.map(p => p.playerId);

    if (stillTied.length === 1) {
        // 🎉 UN GAGNANT !
        const winner = stillTied[0];
        console.log(`🏆 Tiebreaker terminé: ${winner.username} gagne avec ${winner.points} points !`);

        gameState.isTiebreaker = false;
        gameState.tiebreakerPlayers = [];

        // Terminer la partie avec ce gagnant
        const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);

        try {
            const winnerData = {
                // ⚠️ Voir `gagnantsDuQuiz` : l xp se credite par playerId.
                playerId: winner.playerId,
                username: winner.username,
                points: winner.points || 0
            };

            // Créer le podium Top 3
            const allPlayersSorted = Array.from(gameState.players.values())
                .sort((a, b) => (b.points || 0) - (a.points || 0));
            const podium = allPlayersSorted.slice(0, 3).map((player, index) => ({
                rank: index + 1,
                username: player.username,
                points: player.points || 0,
                avatarUrl: player.avatarUrl || null
            }));

            const { playersData, topPlayers } = await generateGameEndedData(gameState);
            
            // 🔥 Sauvegarder les données de la dernière question AVANT le reset
            const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

            gameState.winnerScreenData = {
                winner: winnerData,
                podium: podium,
                duration,
                totalQuestions: gameState.currentQuestionIndex,
                gameMode: 'points',
                playersData,
                topPlayers,
                lastQuestionPlayers
            };


            emitGameEnded(gameState, {
                winner: winnerData,
                podium: podium,
                duration,
                totalQuestions: gameState.currentQuestionIndex,
                gameMode: 'points',
                playersData,
                topPlayers,
                lastQuestionPlayers
            });

            // Reset complet
            resetGameState(gameState);

            console.log('✅ Partie terminée après tiebreaker');
        } catch (error) {
            console.error('❌ Erreur fin de partie après tiebreaker:', error);
        }
    } else {
        // ⚔️ ENCORE ÉGALITÉ
        console.log(`⚖️ Toujours ${stillTied.length} joueurs à égalité avec ${maxPoints} points`);

        gameState.tiebreakerPlayers = stillTied.map(p => p.playerId);


        console.log('⚠️ En attente que l\'admin lance la prochaine question de départage...');
    }
}

// 🆕 RIVALRY TIEBREAKER: Envoyer une question de départage entre équipes
async function sendRivalryTiebreakerQuestion(gameState) {
    try {
        gameState.currentQuestionIndex++;

        // Difficulté selon le mode choisi
        let difficulty;
        if (gameState.difficultyMode === 'croissante') {
            difficulty = 'extreme';
        } else {
            // Mode aléatoire : choisir une difficulté au hasard
            const difficulties = ['easy', 'medium', 'hard', 'extreme'];
            difficulty = difficulties[Math.floor(Math.random() * difficulties.length)];
        }

        const questions = await db.getRandomQuestions(
            difficulty,
            1,
            gameState.usedQuestionIds,
            gameState.serieFilter,
            shouldApplySerieCooldown(gameState) ? gameState.recentSeries : [],
            gameState.noSpoil  // 🚫 Filtre anti-spoil
        );

        if (questions.length === 0) {
            console.error('❌ Aucune question disponible pour tiebreaker rivalry');
            // Fallback: terminer avec égalité
            await endRivalryWithTie(gameState);
            return;
        }

        const question = questions[0];
        addToRecentSeries(gameState, question.serie);
        gameState.usedQuestionIds.push(question.id);

        console.log(`⚔️ Question de départage Rivalry #${gameState.currentQuestionIndex} - Difficulté: ${difficulty.toUpperCase()}`);

        // Préparer les réponses
        const allAnswers = [
            { text: question.answer1, index: 1 },
            { text: question.answer2, index: 2 },
            { text: question.answer3, index: 3 },
            { text: question.answer4, index: 4 },
            { text: question.answer5, index: 5 },
            { text: question.answer6, index: 6 }
        ].filter(answer => answer.text !== null && answer.text !== '');

        const correctAnswerObj = allAnswers.find(a => a.index === question.coanswer);
        const wrongAnswers = allAnswers.filter(a => a.index !== question.coanswer);
        const wrongAnswersNeeded = gameState.answersCount - 1;
        const shuffledWrong = melangerReponses(wrongAnswers).slice(0, wrongAnswersNeeded);
        const selectedAnswers = [correctAnswerObj, ...shuffledWrong];
        const finalAnswers = melangerReponses(selectedAnswers);
        const newCorrectIndex = finalAnswers.findIndex(a => a.index === question.coanswer) + 1;

        const questionData = {
            questionNumber: gameState.currentQuestionIndex,
            totalQuestions: null,
            questionId: question.id,
            question: question.question,
            answers: finalAnswers.map(a => a.text),
            serie: question.serie, jaquette: jaquetteDe(question.serie),
            // La difficulté brute, pas un libellé : le barème des points s'appuie
            // dessus, et le panel affiche ce badge tel quel.
            difficulty: difficulty,
            timeLimit: gameState.questionTime, decor: gameState.decorQuiz,
            // Le panel n'a qu'un seul repère de départage : sans lui, la mention
            // n'apparaissait jamais en mode camps.
            isTiebreaker: true,
            isRivalryTiebreaker: true,
        };

        gameState.currentQuestion = {
            ...questionData,
            proofUrl: question.proof_url || null,
            correctAnswer: newCorrectIndex
        };

        gameState.questionStartTime = Date.now();
        gameState.showResults = false;
        gameState.lastQuestionResults = null;
        gameState.answers.clear();


        // Envoyer la question à TOUS les joueurs
        diffuser(gameState, 'new-question', questionData);

        // 🆕 Annuler l'ancien timeout de révélation si existant
        if (gameState.rivalryRevealTimeout) {
            clearTimeout(gameState.rivalryRevealTimeout);
        }

        // Attendre la fin du timer PUIS révéler et vérifier
        gameState.rivalryRevealTimeout = setTimeout(() => {
            if (gameState.inProgress && gameState.isRivalryTiebreaker) {
                revealRivalryTiebreakerAnswers(gameState, newCorrectIndex);
            }
        }, gameState.questionTime * 1000);

    } catch (error) {
        console.error('❌ Erreur question tiebreaker rivalry:', error);
    }
}

// 🆕 RIVALRY TIEBREAKER: Révéler les réponses et calculer les scores
async function revealRivalryTiebreakerAnswers(gameState, correctAnswer) {
    console.log('⚔️ Révélation résultats tiebreaker Rivalry');
    
    // 🆕 Marquer qu'on est en phase de résultats
    gameState.showResults = true;
    // Le departage aussi : les pourcentages ne circulent qu une fois la question close
    updateLiveAnswerStats(gameState);

    const results = {
        correctAnswer,
        players: [],
        stats: { correct: 0, wrong: 0, afk: 0 }
    };

    // Calculer les points pour chaque joueur (utiliser socketId comme clé)
    gameState.players.forEach((player, socketId) => {
        const playerAnswer = gameState.answers.get(socketId);
        
        let isCorrect = false;
        let pointsEarned = 0;

        if (playerAnswer) {
            isCorrect = playerAnswer.answer === correctAnswer;
            if (isCorrect) {
                pointsEarned = 3000; // Points fixes pour tiebreaker
                player.points = (player.points || 0) + pointsEarned;
                results.stats.correct++;
                console.log(`✅ ${player.username} (Team ${player.team}) +3000 pts = ${player.points}`);
            } else {
                results.stats.wrong++;
                console.log(`❌ ${player.username} (Team ${player.team}) mauvaise réponse`);
            }
        } else {
            results.stats.afk++;
            console.log(`⏸️ ${player.username} (Team ${player.team}) AFK`);
        }

        results.players.push({
            socketId: socketId,
            playerId: player.playerId,
            username: player.username,
            answer: playerAnswer?.answer || null,
            isCorrect,
            pointsEarned,
            totalPoints: player.points || 0,
            team: player.team
        });
    });

    // Recalculer les scores d'équipe
    updateTeamScores(gameState);

    // Envoyer les résultats
    diffuser(gameState, 'question-results', {
        correctAnswer,
        proofUrl: (gameState.currentQuestion && gameState.currentQuestion.proofUrl) || null,
        players: results.players,
        stats: results.stats,
        teamScores: gameState.teamScores,
        isRivalryTiebreaker: true
    });

    console.log(`⚔️ Scores après départage : ${campsEnJeu(gameState).map(c => gameState.teamNames[c] + "=" + gameState.teamScores[c]).join(", ")}`);

    // Vérifier si on a un gagnant
    await checkRivalryTiebreakerWinner(gameState);
}

// 🆕 RIVALRY TIEBREAKER: Vérifier si une équipe a pris l'avantage
async function checkRivalryTiebreakerWinner(gameState) {
    // ⚠️ LE DÉPARTAGE SE JOUE À N, et TOUT LE MONDE y participe — pas
    // seulement les camps à égalité. Deux raisons : personne ne reste à
    // regarder, et un camp qui n était pas dans la course peut doubler tout
    // le monde sur la dernière question. C est le meilleur moment possible.
    //
    // Il s arrête dès qu UN SEUL camp est en tête. S ils sont encore
    // plusieurs, on relance.
    const enJeu = campsEnJeu(gameState);
    const scores = enJeu.map(c => gameState.teamScores[c] || 0);
    const meilleur = scores.length ? Math.max(...scores) : 0;
    const enTete = enJeu.filter(c => (gameState.teamScores[c] || 0) === meilleur);

    console.log(`🔍 Départage : ${enJeu.map(c => 'Team ' + c + '=' + (gameState.teamScores[c] || 0)).join(', ')}`);
    console.log(`🔍 État: inProgress=${gameState.inProgress}, isRivalryTiebreaker=${gameState.isRivalryTiebreaker}`);

    if (enTete.length === 1) {
        // 🎉 UNE ÉQUIPE GAGNE !
        const winningTeam = enTete[0];
        console.log(`🏆 Tiebreaker Rivalry terminé: ${gameState.teamNames[winningTeam]} gagne avec ${gameState.teamScores[winningTeam]} points !`);

        // 🆕 Annuler TOUS les timeouts
        if (gameState.rivalryTiebreakerTimeout) {
            clearTimeout(gameState.rivalryTiebreakerTimeout);
            gameState.rivalryTiebreakerTimeout = null;
            console.log('⏹️ rivalryTiebreakerTimeout annulé');
        }
        if (gameState.rivalryRevealTimeout) {
            clearTimeout(gameState.rivalryRevealTimeout);
            gameState.rivalryRevealTimeout = null;
            console.log('⏹️ rivalryRevealTimeout annulé');
        }
        if (gameState.autoModeTimeout) {
            clearTimeout(gameState.autoModeTimeout);
            gameState.autoModeTimeout = null;
            console.log('⏹️ autoModeTimeout annulé');
        }
        
        gameState.isRivalryTiebreaker = false;
        console.log('✅ isRivalryTiebreaker = false');

        // Terminer la partie normalement
        const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);

        const teamData = {
            team: winningTeam,
            teamName: gameState.teamNames[winningTeam],
            points: gameState.teamScores[winningTeam],
            isDraw: false
        };


        // 🔥 Préparer les données AVANT les appels DB
        const playersData = Array.from(gameState.players.values()).map(p => ({
            playerId: p.playerId,
            username: p.username,
            lives: p.lives,
            points: p.points || 0,
            correctAnswers: p.correctAnswers,
            team: p.team,
            isLastGlobalWinner: false,
            avatarUrl: p.avatarUrl || null
        }));

        // Le classement complet : c est lui qui porte le départage par
        // meilleur joueur, qu un simple tri sur les points ne ferait pas.
        const podium = classementCamps(gameState).map((c, i) => ({
            rank: i + 1,
            teamName: gameState.teamNames[c],
            points: gameState.teamScores[c] || 0,
            team: c
        }));

        // 🔥 Sauvegarder avant reset (copie)
        const savedTeamScores = { ...gameState.teamScores };
        const savedTeamNames = { ...gameState.teamNames };
        const savedInitialPlayerCount = gameState.initialPlayerCount;

        // 🔥 FIX: Récupérer topPlayers AVANT l'émission
        let topPlayers = [];
        try {
            topPlayers = [];
        } catch (dbError) {
            console.error('⚠️ Erreur récup topPlayers:', dbError.message);
        }
        
        // 🔥 Sauvegarder les données de la dernière question AVANT le reset
        const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

        // 🔥 ÉMETTRE game-ended IMMÉDIATEMENT
        const gameEndedPayload = {
            winner: teamData,
            teamScores: savedTeamScores,
            teamNames: savedTeamNames,
            podium,
            duration,
            totalQuestions: gameState.currentQuestionIndex,
            gameMode: 'rivalry-points',
            playersData,
            topPlayers,
            lastQuestionPlayers
        };

        gameState.winnerScreenData = {
            ...gameEndedPayload,
        };

        emitGameEnded(gameState, gameEndedPayload);
        console.log('📡 game-ended émis pour rivalry-points-tiebreaker');

        resetGameState(gameState);

    } else {
        // ⚖️ ENCORE ÉGALITÉ
        console.log(`⚖️ Toujours égalité: ${team1Score} - ${team2Score}`);


        // 🆕 Si mode auto activé, lancer automatiquement après 3s
        if (gameState.autoMode) {
            console.log('🤖 Mode Auto : Prochaine question de départage dans 3s...');
            if (gameState.rivalryTiebreakerTimeout) {
                clearTimeout(gameState.rivalryTiebreakerTimeout);
            }
            gameState.rivalryTiebreakerTimeout = setTimeout(async () => {
                if (gameState.inProgress && gameState.isRivalryTiebreaker) {
                    await sendRivalryTiebreakerQuestion(gameState);
                }
            }, 3000);
        } else {
            console.log('⚠️ En attente que l\'admin lance la prochaine question de départage...');
        }
    }
}

// 🆕 RIVALRY: Terminer avec égalité (fallback si plus de questions)
async function endRivalryWithTie(gameState) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);
    
    const teamData = {
        team: null,
        teamName: 'Égalité',
        points: gameState.teamScores[campsEnJeu(gameState)[0]] || 0,
        isDraw: true
    };

    console.log(`🏆 Mode Rivalité terminé en ÉGALITÉ : ${campsEnJeu(gameState).map(c => gameState.teamNames[c] + "=" + gameState.teamScores[c]).join(", ")}`);

    const playersData = Array.from(gameState.players.values()).map(p => ({
        playerId: p.playerId,
        username: p.username,
        lives: p.lives,
        points: p.points || 0,
        correctAnswers: p.correctAnswers,
        team: p.team,
        isLastGlobalWinner: false,
        avatarUrl: p.avatarUrl || null
    }));

    // ⚠️ Une ÉGALITÉ : tous les camps en jeu partagent le rang 1. Le cas ne
    // devrait plus arriver en mode Points — le départage le résout — mais il
    // reste atteignable en mode Vies si tout tombe ensemble.
    const podium = campsEnJeu(gameState).map(c => ({
        rank: 1,
        teamName: gameState.teamNames[c],
        points: gameState.teamScores[c] || 0,
        team: c
    }));

    // 🔥 Sauvegarder avant reset (copie)
    const savedTeamScores = { ...gameState.teamScores };
    const savedTeamNames = { ...gameState.teamNames };

    // 🔥 FIX: Récupérer topPlayers AVANT l'émission
    let topPlayers = [];
    try {
        topPlayers = [];
    } catch (dbError) {
        console.error('⚠️ Erreur récup topPlayers:', dbError.message);
    }

    // 🔥 Sauvegarder les données de la dernière question AVANT le reset
    const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

    const gameEndedPayload = {
        winner: teamData,
        teamScores: savedTeamScores,
        teamNames: savedTeamNames,
        podium,
        duration,
        totalQuestions: gameState.currentQuestionIndex,
        gameMode: 'rivalry-points',
        playersData,
        topPlayers,
        lastQuestionPlayers
    };

    gameState.winnerScreenData = {
        ...gameEndedPayload,
    };

    emitGameEnded(gameState, gameEndedPayload);
    console.log('📡 game-ended émis pour rivalry-points (égalité)');

    resetGameState(gameState);
}


// FONCTION: Terminer avec égalité (fallback si plus de questions)
async function endGameWithTie(gameState) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);

    const sortedPlayers = Array.from(gameState.players.values())
        .sort((a, b) => (b.points || 0) - (a.points || 0));

    const maxPoints = sortedPlayers[0]?.points || 0;
    const winners = sortedPlayers.filter(p => p.points === maxPoints);


    const winnerData = {
        tie: true,
        // ⚠️ Les ex aequo gagnent TOUS l xp de victoire, d ou le playerId sur
        // chacun. On n arrive ici qu une fois le departage epuise.
        winners: winners.map(w => ({
            playerId: w.playerId,
            username: w.username,
            points: w.points || 0
        })),
        points: maxPoints,
        username: winners.map(w => w.username).join(' & ')
    };

    const podium = sortedPlayers.slice(0, 3).map((player, index) => ({
        rank: index + 1,
        username: player.username,
        points: player.points || 0,
        avatarUrl: player.avatarUrl || null
    }));

    const { playersData, topPlayers } = await generateGameEndedData(gameState);
    
    // 🔥 Sauvegarder les données de la dernière question AVANT le reset
    const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

    gameState.winnerScreenData = {
        winner: winnerData,
        podium: podium,
        duration,
        totalQuestions: gameState.currentQuestionIndex,
        gameMode: 'points',
        playersData,
        topPlayers,
        lastQuestionPlayers
    };


    emitGameEnded(gameState, {
        winner: winnerData,
        podium: podium,
        duration,
        totalQuestions: gameState.currentQuestionIndex,
        gameMode: 'points',
        playersData,
        topPlayers,
        lastQuestionPlayers
    });

    resetGameState(gameState);
}

// 🔥 Helper: Extraire les données de la dernière question pour l'écran winner (hover)
function getLastQuestionPlayersData(gameState) {
    if (!gameState.lastQuestionResults || !gameState.lastQuestionResults.players) return null;
    return gameState.lastQuestionResults.players.map(p => ({
        username: p.username,
        status: p.status,
        isCorrect: p.isCorrect,
        selectedAnswer: p.selectedAnswer || null,
        responseTime: p.responseTime || null
    }));
}

// Terminer la partie
async function endGame(gameState, winner) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);

    try {
        let winnerData = null;

        if (winner) {
            gameState.lastGlobalWinner = winner.playerId;

            winnerData = {
                // ⚠️ Voir `gagnantsDuQuiz` : l xp se credite par playerId.
                playerId: winner.playerId,
                username: winner.username,
                correctAnswers: winner.correctAnswers,
                livesRemaining: winner.lives
            };
        } else {
            // 🆕 Cas aucun gagnant - terminer la partie en DB quand même
            console.log('💀 Fin de partie sans gagnant');
        }

        const playersData = Array.from(gameState.players.values()).map(p => ({
            playerId: p.playerId,
            username: p.username,
            lives: p.lives,
            correctAnswers: p.correctAnswers,
            isLastGlobalWinner: p.playerId === gameState.lastGlobalWinner,
            avatarUrl: p.avatarUrl || null
        }));

        const topPlayers = [];


        // 🔥 Sauvegarder les données de la dernière question AVANT le reset
        const lastQuestionPlayers = getLastQuestionPlayersData(gameState);

        // 🔥 Stocker pour restauration
        gameState.winnerScreenData = {
            winner: winnerData,
            duration,
            totalQuestions: gameState.currentQuestionIndex,
            gameMode: 'lives',
            playersData: playersData,
            topPlayers,
            lastQuestionPlayers
        };


        // 🆕 N'envoyer game-ended que s'il y a un gagnant
        if (winner) {
            emitGameEnded(gameState, {
                winner: winnerData,
                duration,
                totalQuestions: gameState.currentQuestionIndex,
                gameMode: 'lives',
                playersData: playersData,
                topPlayers,
                lastQuestionPlayers
            });
        }

        // Reset
        resetGameState(gameState);

        // 🆕 Si aucun gagnant, fermer le lobby automatiquement
        if (!winner) {
            console.log('🔒 Fermeture automatique du lobby (aucun gagnant)');
            gameState.isActive = false;
            diffuser(gameState, 'game-deactivated');
        }

    } catch (error) {
        console.error('❌ Erreur fin de partie:', error);
        // 🆕 Reset même en cas d'erreur pour débloquer
        resetGameState(gameState);
    }
}

// 🆕 Fin de partie mode Rivalité (vie)
async function endGameRivalry(gameState, winningTeam) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);
    
    try {
        updateTeamScores(gameState);
        
        const teamData = {
            team: winningTeam === 'draw' ? null : winningTeam,
            teamName: winningTeam === 'draw' ? 'Égalité' : gameState.teamNames[winningTeam],
            livesRemaining: winningTeam === 'draw' ? 0 : gameState.teamScores[winningTeam],
            isDraw: winningTeam === 'draw'
        };
        
        // Log
        console.log(`🏆 Mode Rivalité terminé - ${teamData.teamName} gagne avec ${teamData.livesRemaining} vies`);
        
        // 🔥 Préparer les données AVANT les appels DB
        const playersData = Array.from(gameState.players.values()).map(p => ({
            playerId: p.playerId,
            username: p.username,
            lives: p.lives,
            points: p.points || 0,
            correctAnswers: p.correctAnswers,
            team: p.team,
            isLastGlobalWinner: false,
            avatarUrl: p.avatarUrl || null
        }));
        
        // ⚠️ LE CLASSEMENT DES CAMPS, qui manquait ici.
        //
        // Le mode Vies par camps n envoyait aucun podium : le client le
        // refabriquait en triant les scores. Or en mode Vies le score d un
        // camp éliminé vaut ZÉRO — tous les éliminés étaient donc à égalité,
        // et l ORDRE D ÉLIMINATION, qui EST le classement, se perdait.
        const podium = classementCamps(gameState).map((c, i) => ({
            rank: i + 1,
            teamName: gameState.teamNames[c],
            points: gameState.teamScores[c] || 0,
            team: c
        }));

        // 🔥 Sauvegarder avant reset (copie)
        const savedTeamScores = { ...gameState.teamScores };
        const savedTeamNames = { ...gameState.teamNames };
        const savedInitialPlayerCount = gameState.initialPlayerCount;

        // 🔥 FIX: Récupérer topPlayers AVANT l'émission (comme en mode classique)
        let topPlayers = [];
        try {
            topPlayers = [];
        } catch (dbError) {
            console.error('⚠️ Erreur récup topPlayers:', dbError.message);
        }
        
        // 🔥 Sauvegarder les données de la dernière question AVANT le reset
        const lastQuestionPlayers = getLastQuestionPlayersData(gameState);
        

        const gameEndedPayload = {
            winner: teamData,
            teamScores: savedTeamScores,
            teamNames: savedTeamNames,
            duration,
            totalQuestions: gameState.currentQuestionIndex,
            gameMode: 'rivalry-lives',
            // Le classement des camps, dans l ordre d élimination inversé.
            podium,
            playersData: playersData,
            topPlayers,
            lastQuestionPlayers
        };
        
        gameState.winnerScreenData = {
            ...gameEndedPayload,
        };
        
        emitGameEnded(gameState, gameEndedPayload);
        console.log('📡 game-ended émis pour rivalry-lives');
        
        
        resetGameState(gameState);
        
    } catch (error) {
        console.error('❌ Erreur fin de partie Rivalité:', error);
        resetGameState(gameState);
    }
}

// 🆕 Fin de partie mode Rivalité (points)
async function endGameRivalryPoints(gameState) {
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);
    
    try {
        updateTeamScores(gameState);
        
        // ⚠️ L égalité se cherche EN TÊTE, et entre N camps. Comparer deux
        // scores ne disait plus rien à trois : l égalité peut porter sur deux
        // camps sur trois, et c est quand même un départage.
        const enJeuFin = campsEnJeu(gameState);
        const meilleurFin = enJeuFin.length
            ? Math.max(...enJeuFin.map(c => gameState.teamScores[c] || 0)) : 0;
        const enTeteFin = enJeuFin.filter(c => (gameState.teamScores[c] || 0) === meilleurFin);
        // ⚠️ Gardés pour l annonce « tiebreaker-announced », que d anciens
        // clients lisent encore en `team1Score` / `team2Score`. Le nouveau
        // champ `scores` porte les N camps ; ces deux-là ne servent plus à
        // décider quoi que ce soit.
        const team1Points = gameState.teamScores[1];
        const team2Points = gameState.teamScores[2];

        // 🆕 TIEBREAKER: Si égalité en tête, lancer une question de départage
        if (enTeteFin.length > 1) {
            console.log(`⚖️ ÉGALITÉ EN TÊTE : ${enTeteFin.map(c => gameState.teamNames[c]).join(', ')} à ${meilleurFin} → départage !`);

            gameState.isRivalryTiebreaker = true;
            // La partie se prolonge au lieu de se terminer : sans ça l'hôte
            // se heurtait à « Partie en cours de finalisation » et le départage
            // ne partait jamais. Même correctif qu'en solo.
            gameState.endingGame = false;
            
            
            diffuser(gameState, 'tiebreaker-announced', {
                mode: 'rivalry',
                team1Score: team1Points,
                team2Score: team2Points,
                // Les N camps à égalité, et tous les scores.
                scores: gameState.teamScores,
                campsEnTete: enTeteFin,
                teamNames: gameState.teamNames,
                message: '⚖️ Égalité ! Question de départage...'
            });
            
            // 🆕 Si mode auto activé, lancer automatiquement après 3s
            if (gameState.autoMode) {
                console.log('🤖 Mode Auto : Question de départage dans 3s...');
                if (gameState.rivalryTiebreakerTimeout) {
                    clearTimeout(gameState.rivalryTiebreakerTimeout);
                }
                gameState.rivalryTiebreakerTimeout = setTimeout(async () => {
                    if (gameState.inProgress && gameState.isRivalryTiebreaker) {
                        await sendRivalryTiebreakerQuestion(gameState);
                    }
                }, 3000);
            } else {
                console.log('⚠️ En attente que l\'admin lance la question de départage (clic sur Question suivante)...');
            }
            
            return; // Ne pas terminer la partie
        }
        
        // Un seul camp en tête à ce stade : c est la condition qui a fait
        // tomber le départage juste au-dessus.
        const winningTeam = enTeteFin[0] || 1;

        const teamData = {
            team: winningTeam,
            teamName: gameState.teamNames[winningTeam],
            points: gameState.teamScores[winningTeam],
            isDraw: false
        };
        
        // Log
        console.log(`🏆 Mode Rivalité (points) terminé - ${teamData.teamName} gagne avec ${teamData.points} points`);
        
        // 🔥 Préparer les données AVANT les appels DB (pas de dépendance DB)
        const playersData = Array.from(gameState.players.values()).map(p => ({
            playerId: p.playerId,
            username: p.username,
            lives: p.lives,
            points: p.points || 0,
            correctAnswers: p.correctAnswers,
            team: p.team,
            isLastGlobalWinner: false,
            avatarUrl: p.avatarUrl || null
        }));
        
        // Créer le podium par équipe
        //
        // ⚠️ Il tenait deux lignes écrites à la main puis triées par points.
        // À N camps, c est le classement complet qui le fabrique — et c est
        // lui qui porte le départage par meilleur joueur, qu un simple tri
        // sur les points ne pouvait pas faire.
        const podium = classementCamps(gameState).map((c, i) => ({
            rank: i + 1,
            teamName: gameState.teamNames[c],
            points: gameState.teamScores[c] || 0,
            team: c
        }));
        
        // 🔥 Sauvegarder teamScores/teamNames avant reset (copie)
        const savedTeamScores = { ...gameState.teamScores };
        const savedTeamNames = { ...gameState.teamNames };
        const savedInitialPlayerCount = gameState.initialPlayerCount;
        
        // 🔥 FIX: Récupérer topPlayers AVANT l'émission (comme en mode classique)
        let topPlayers = [];
        try {
            topPlayers = [];
        } catch (dbError) {
            console.error('⚠️ Erreur récup topPlayers:', dbError.message);
        }
        
        // 🔥 Sauvegarder les données de la dernière question AVANT le reset
        const lastQuestionPlayers = getLastQuestionPlayersData(gameState);
        

        const gameEndedPayload = {
            winner: teamData,
            teamScores: savedTeamScores,
            teamNames: savedTeamNames,
            podium,
            duration,
            totalQuestions: gameState.currentQuestionIndex,
            gameMode: 'rivalry-points',
            playersData: playersData,
            topPlayers,
            lastQuestionPlayers
        };
        
        gameState.winnerScreenData = {
            ...gameEndedPayload,
        };
        
        emitGameEnded(gameState, gameEndedPayload);
        console.log('📡 game-ended émis pour rivalry-points');
        
        
        resetGameState(gameState);
        
    } catch (error) {
        console.error('❌ Erreur fin de partie Rivalité (points):', error);
        resetGameState(gameState);
    }
}




// ⚠️ Il n y a plus de route `/question` : le back-office a demenage dans
// `/admin`, et `question.html` a ete supprime. L adresse rend un 404, ce qui
// est exact — la page n existe plus. Ne pas y remettre de redirection : elle
// laisserait croire que `/question` est encore une adresse du site.
//
// Les routes `/api/*` du back-office, elles, n ont pas bouge : elles servent
// toujours, et QUESTION_ADMIN_CODE les ouvre toujours — c est ce qui permet
// aux pages `/saisie/:lot` de continuer a fonctionner.

// ============================================
// 📝 POSTE DE SAISIE — les lots de questions préparés hors ligne
// ============================================
// Les pages « questions-<lot>.html » vivent à la racine, HORS des dossiers
// servis en statique. Cette route les sert, et c'est ce qui contourne
// l'absence de CORS : ouverte en « file:// », la page ne pourrait pas appeler
// /api/add-question. Servie ici, elle est de même origine que l'API et le
// navigateur la laisse faire.
//
// ⚠️ OUVRIR la page ne demande AUCUN code. Le secret que le code gardait
// n'en était pas un : ces fichiers sont suivis par git et le dépôt est
// PUBLIC, donc les réponses sont déjà lisibles sur GitHub. Un code qui ne
// cache rien ne coûtait qu'un copier-coller à chaque lot.
//
// Ce qui reste gardé, c'est l'ÉCRITURE : /api/add-question exige toujours
// QUESTION_ADMIN_CODE, et la page le réclame dans un champ que le navigateur
// retient. Le serveur, lui, ne le met jamais dans la page — l'ouvrir ne le
// donne donc à personne.
// ════════════════════════════════════════════
// 📊 LE PANNEAU DU SITE — /admin
// ════════════════════════════════════════════
// Réservé à Adem. Garde : PANEL_ADMIN_CODE, qui lui est PROPRE.
//
// ⚠️ Ce n est PAS QUESTION_ADMIN_CODE, et il ne faut pas y retomber en
// secours : le panneau ouvre l historique du site entier et sa suppression,
// le back-office des questions n ouvre que les questions. Un code partagé
// ferait que donner l un donnerait l autre.
// Sans la variable, on REFUSE plutôt qu on autorise — une variable oubliée
// au déploiement ouvrirait sinon le panneau à tout le monde en silence.
//
// ⚠️ Le code voyage dans l adresse (?code=…), comme pour /saisie. C est
// acceptable ici parce que la page n est jamais partagée ; ne pas étendre ce
// motif à quoi que ce soit qu un joueur pourrait ouvrir.
function gardePanneau(req, res) {
    const attendu = process.env.PANEL_ADMIN_CODE;
    const code = (req.query && req.query.code) || req.get('X-Admin-Code');
    if (!attendu || typeof code !== 'string' || !code || code !== attendu) {
        res.status(401).json({ error: 'Code invalide.' });
        return false;
    }
    return true;
}

app.get('/admin', (req, res) => {
    res.sendFile(__dirname + '/src/html/admin.html');
});


// Le portail du panneau. Le code ne voyage plus dans l adresse — il resterait
// dans l historique du navigateur et s afficherait en clair dans la barre
// pendant un partage d écran. La page le demande, le retient, et le présente
// ensuite en en-tête `X-Admin-Code`.
app.post('/admin/site/verifier', (req, res) => {
    const attendu = process.env.PANEL_ADMIN_CODE;
    const code = req.body && req.body.code;
    if (attendu && typeof code === 'string' && code && code === attendu) {
        res.json({ success: true });
    } else {
        // ⚠️ Un délai sur l échec : sans lui, on peut essayer des milliers de
        // codes à la seconde. Une erreur de frappe ne se voit pas passer.
        setTimeout(() => res.status(401).json({ success: false }), 600);
    }
});

// Ce qui se joue EN CE MOMENT : c est la réponse à « est-ce que des gens
// jouent de leur côté ? », et aucune base ne peut la donner — les salons
// vivent dans la mémoire du processus.
app.get('/admin/site/direct', (req, res) => {
    if (!gardePanneau(req, res)) return;
    const salons = [];
    for (const [code, g] of rooms) {
        // L hôte, résolu maintenant : son pseudo a pu changer depuis
        // l ouverture, et il a pu quitter le salon qu il a créé.
        // ⚠️ `players` est indexée par SOCKET.ID, pas par playerId — un
        // `get(hostPlayerId)` rend toujours undefined. On cherche dans les
        // valeurs, où le playerId est un champ.
        const h = g.hostPlayerId
            ? [...g.players.values()].find(p => p.playerId === g.hostPlayerId)
            : null;
        salons.push({
            code,
            mode: g.lobbyMode,
            modeLabel: MODE_LABELS[g.lobbyMode] || g.lobbyMode,
            shiritori: g.lobbyMode === 'bombanime' && !!(g.bombanime && g.bombanime.shiritori),
            joueurs: g.players.size,
            ouvert: !!g.isActive,
            enPartie: !!g.inProgress,
            depuis: g.gameStartTime ? Date.now() - g.gameStartTime : null,
            hote: h ? h.username : null,
            // La liste complète, pour le bouton du panneau. ⚠️ Elle ne
            // s affiche QUE sur demande : à quinze joueurs, la montrer d office
            // donnait une bulle que personne ne lisait et qui débordait.
            // Bornée à trente — le plafond d un salon est de quinze, la marge
            // suffit et rien ne peut gonfler la réponse.
            noms: [...g.players.values()].slice(0, 30).map(p => ({
                nom: p.username,
                bot: !!p.estBot,
                hote: !!(g.hostPlayerId && p.playerId === g.hostPlayerId),
                // ⚠️ L URL est fabriquee ICI, jeton de version compris. Le
                // panneau pourrait la recomposer, mais il finirait par diverger
                // de `srcAvatar()` cote jeu — et le dossier est servi en
                // « immutable » pour un an : sans jeton, un avatar remplace
                // resterait affiche a l ancienne.
                avatar: srcAvatarServeur(p.avatarUrl),
            })),
        });
    }
    salons.sort((a, b) => b.joueurs - a.joueurs);
    res.json({
        salons,
        joueursEnLigne: salons.reduce((a, s) => a + s.joueurs, 0),
        // ⚠️ Pas la même chose : `joueursEnLigne` compte ceux qui sont DANS
        // un salon, `surLeSite` toutes les sockets ouvertes — accueil et
        // saisie de pseudo compris. C est ce second chiffre qui dit combien
        // de monde il y a sur le site en même temps.
        surLeSite: io ? io.engine.clientsCount : 0,
        partiesEnCours: salons.filter(s => s.enPartie).length,
        maintenant: Date.now(),
    });
});

// L historique complet, sans aucun seuil. Le tri et les totaux se font ici :
// renvoyer 2 000 lignes au navigateur pour qu il les additionne serait
// inutilement lourd sur un téléphone.
// 🌍 Les langues des visiteurs, sur quatorze jours (voir LANGUES).
app.get('/admin/site/langues', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const depuis = new Date(Date.now() - 13 * 864e5).toISOString().slice(0, 10);
    const parJour = new Map();
    const ajouter = (jour, langue, n) => {
        if (jour < depuis) return;
        if (!parJour.has(jour)) parJour.set(jour, {});
        const o = parJour.get(jour); o[langue] = (o[langue] || 0) + n;
    };
    let enBase = false;
    if (LANGUES.tableOk && !SANS_HISTORIQUE) {
        await viderLangues().catch(() => {});
        try {
            const { data, error } = await supabase.from('langues_visiteurs').select('jour,langue,n').gte('jour', depuis);
            if (error) throw error;
            for (const l of data || []) ajouter(l.jour, l.langue, l.n);
            enBase = LANGUES.tableOk;
        } catch (e) { enBase = false; }
    }
    // Sans base (table absente ou hors production), la mémoire du processus.
    if (!enBase) for (const [jour, m] of LANGUES.jours) for (const [langue, n] of m) ajouter(jour, langue, n);
    const total = {};
    for (const o of parJour.values()) for (const [l, n] of Object.entries(o)) total[l] = (total[l] || 0) + n;
    res.json({ enBase, total, jours: [...parJour].sort((a, b) => a[0] < b[0] ? 1 : -1).map(([jour, langues]) => ({ jour, langues })) });
});

// 📜 L historique, pages lues ENSEMBLE : une page de mille à la fois, l ouverture
// du panneau attendait quatre allers-retours à la suite. Avec `apres`, seules les
// parties plus neuves que cet identifiant : c est ce que demande le rafraîchissement.
async function lireHistorique(champs, apres) {
    const base = () => supabase.from('game_history').select(champs).order('created_at', { ascending: false });
    if (apres) return toutesLesLignes(() => base().gt('id', apres));
    const { count, error } = await supabase.from('game_history').select('id', { count: 'exact', head: true });
    if (error) throw error;
    const pages = Math.max(1, Math.ceil((count || 0) / 1000));
    const rep = await Promise.all(Array.from({ length: pages }, (_, i) =>
        base().order('id', { ascending: false }).range(i * 1000, i * 1000 + 999)));
    return rep.flatMap((r) => { if (r.error) throw r.error; return r.data || []; });
}

// 📣 Prévenir tous ceux qui sont sur le site, avant une mise en ligne qui coupe les
// parties. ⚠️ Le SEUL `io.emit` voulu du projet : ce message-là s adresse à tout le monde.
app.post('/admin/site/annonce', (req, res) => {
    if (!gardePanneau(req, res)) return;
    const texte = String((req.body && req.body.texte) || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!texte) return res.status(400).json({ error: 'Message vide.' });
    io.emit('annonce-site', { texte });
    console.log('📣 Annonce envoyée à tout le site : ' + texte);
    res.json({ success: true, touches: io.engine.clientsCount });
});

app.get('/admin/site/stats', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const apres = parseInt(req.query.apres, 10) || 0;
    try {
        // ⚠️ lireHistorique() et non select() : PostgREST s arrête à mille
        // lignes SANS RIEN DIRE, et l historique les dépasse.
        // ⚠️ Et l ordre se demande À LA BASE : un select() sans order() rend
        // les PREMIÈRES lignes, pas les dernières.
        // ⚠️ `reglages` n existe qu à partir du jour où le SQL a été joué :
        // les parties d avant le rendront `null`, c est normal. Si la colonne
        // manque encore, la requête échoue en entier — on retombe alors sur
        // les champs d origine.
        const champs = 'id,mode,players_count,winner_name,duration,created_at';
        let parties;
        try {
            parties = await lireHistorique(champs + ',reglages', apres);
        } catch (e) {
            parties = await lireHistorique(champs, apres);
        }
        // 🧪 `ecritLHistorique` vaut toujours vrai en production. Hors ligne
        // il dit si le serveur enregistre ses parties : sans lui, un panneau
        // local qui ne montre jamais la partie qu on vient de jouer n a
        // aucune explication a l ecran, et `test:panneau` echouerait sans
        // pouvoir dire pourquoi.
        res.json({ parties, seuilCompteur: MIN_JOUEURS_COMPTEUR, seuilListe: MIN_JOUEURS_LISTE,
                   ecritLHistorique: !SANS_HISTORIQUE });
    } catch (e) {
        res.status(500).json({ error: 'Historique illisible : ' + e.message });
    }
});

// Supprimer UNE partie. Le panneau montre tout, parties de test comprises :
// il faut donc pouvoir faire le tri à la main, sans vider l historique entier.
app.post('/admin/site/supprimer', async (req, res) => {
    if (!gardePanneau(req, res)) return;

    // On accepte une partie seule ou un lot. Faire le tri, c est cocher dix
    // lignes d essai et les jeter ensemble : dix requetes la ou une suffit,
    // et dix rechargements du compteur, n aurait pas de sens.
    const brut = (req.body && req.body.ids) || (req.body && req.body.id);
    const ids = [...new Set((Array.isArray(brut) ? brut : [brut])
        .map(x => parseInt(x, 10))
        .filter(Number.isInteger))];

    if (!ids.length) return res.status(400).json({ error: 'Identifiant manquant.' });
    // ⚠️ Un plafond : « supprime tout » a deja son bouton, et une requete
    // `in` de plusieurs milliers d identifiants ne passerait pas.
    if (ids.length > 500) return res.status(400).json({ error: 'Trop de parties d un coup (500 au plus).' });

    try {
        const { error } = await supabase.from('game_history').delete().in('id', ids);
        if (error) throw error;
        // ⚠️ Le compteur public et la liste de l accueil vivent en mémoire :
        // sans ce rechargement, la partie supprimée continuerait d y figurer
        // jusqu au prochain redémarrage du dyno.
        await loadRecentGamesFromDb();
        console.log(`🗑️ ${ids.length} partie(s) supprimée(s) depuis le panneau`);
        res.json({ success: true, supprimees: ids.length, gamesPlayed: gamesPlayedTotal });
    } catch (e) {
        res.status(500).json({ error: 'Suppression impossible : ' + e.message });
    }
});

// ════════════════════════════════════════════════════════════════
// 👤 LES COMPTES, DEPUIS LE PANNEAU
// ════════════════════════════════════════════════════════════════
// ⚠️ Toutes derriere `gardePanneau` (PANEL_ADMIN_CODE), et les deux gestes
// IRREVERSIBLES — remise a zero et suppression — exigent EN PLUS le second
// mot de passe, le meme que celui qui efface une question. Etre entre dans le
// panneau ne suffit pas a effacer le profil de quelqu un.

// ════════════════════════════════════════════════════════════════
// 📮 LES RETOURS, COTE PANNEAU
// ════════════════════════════════════════════════════════════════
// Derriere `gardePanneau` comme le reste : un retour peut contenir le pseudo
// et le courriel de qui l a ecrit.
app.get('/admin/site/retours', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        // Les non traites D ABORD, puis les plus recents : c est l ordre dans
        // lequel on travaille cette liste, pas l ordre chronologique.
        const { data, error } = await supabase
            .from('retours')
            .select('id, type, message, pseudo, contact, auteur_id, contexte, traite, cree_le')
            .order('traite', { ascending: true })
            .order('cree_le', { ascending: false })
            .limit(300);
        if (error) throw error;
        const lignes = data || [];
        res.json({
            retours: lignes,
            aTraiter: lignes.filter((r) => !r.traite).length,
        });
    } catch (e) {
        if (tableAbsente(e)) {
            return res.status(503).json({ error: 'Table « retours » absente — passe docs/retours.sql.' });
        }
        res.status(500).json({ error: e.message });
    }
});

// Marquer traite / non traite, ou supprimer. ⚠️ Les deux gestes dans UNE
// route : le panneau n a que deux boutons par ligne, et deux routes de trois
// lignes auraient demande deux garde-fous a tenir d accord.
app.post('/admin/site/retour', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    const id = parseInt(req.body && req.body.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Identifiant manquant.' });
    try {
        if (req.body.supprimer === true) {
            const { error } = await supabase.from('retours').delete().eq('id', id);
            if (error) throw error;
            return res.json({ success: true, supprime: true });
        }
        const traite = req.body.traite === true;
        const { error } = await supabase.from('retours').update({ traite }).eq('id', id);
        if (error) throw error;
        res.json({ success: true, traite });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ════════════════════════════════════════════════════════════════
// 🧾 LES ACHATS DE LA BOUTIQUE (onglet « Achats » du panneau, 17 déc. 2026)
// ════════════════════════════════════════════════════════════════
// Deux sources : le JOURNAL (table `achats`, une ligne datee par achat depuis
// le 17 déc.) et ce que chaque compte POSSEDE — c est la seule trace des
// achats d avant le journal. Les noms et les prix se resolvent ICI, depuis
// les catalogues partages : la page n a pas a les recopier.
app.get('/admin/site/achats', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    try {
        const COS = require('./src/script/cosmetiques.js');
        const decrire = (rayon, id) => {
            if (rayon === 'titres') {
                const x = titres.TITRES_PAR_ID[id];
                return { rayon, id, nom: x ? x.nom + (x.type === 'suffixe' ? ' (suffixe)' : '') : id, prix: x && x.prix || 0, rarete: x && x.rarete || null, achete: !!(x && x.source === 'boutique') };
            }
            const o = COS.objetCosmetique(rayon, id);
            return { rayon, id, nom: o ? o.nom : id, prix: o && o.prix || 0, rarete: o && o.rarete || null, achete: !!(o && !o.gratuit && !o.exclusif) };
        };
        const [journal, comptesL] = await Promise.all([comptes.listerAchats(), comptes.inventaires()]);
        const possessions = [];
        // 🖼️ L avatar de chaque compte, pour les lignes du panneau (le journal n a que l id).
        const avatarDe = new Map(comptesL.map((c) => [c.id, srcAvatarServeur(c.avatar)]));
        for (const c of comptesL) {
            const objets = [];
            for (const id of (Array.isArray(c.titres) ? c.titres : [])) objets.push(decrire('titres', id));
            const cos = COS.normaliserCosmetiques(c.cosmetiques);
            for (const r of Object.keys(cos.possede)) for (const id of cos.possede[r]) objets.push(decrire(r, id));
            // ⚠️ Seuls les objets VENDUS : les titres gagnes ou de depart ne sont pas des achats.
            const achetes = objets.filter((o) => o.achete);
            if (achetes.length) possessions.push({ id: c.id, pseudo: c.pseudo || null, avatar: avatarDe.get(c.id) || null, rubis: c.rubis || 0, objets: achetes, total: achetes.reduce((s, o) => s + o.prix, 0) });
        }
        possessions.sort((a, b) => b.total - a.total);
        res.json({
            journal: journal === null ? null : journal.map((l) => ({ ...decrire(l.rayon, l.objet), prix: l.prix, pseudo: l.pseudo, avatar: avatarDe.get(l.compte_id) || null, compte: l.compte_id, le: l.cree_le })),
            possessions,
        });
    } catch (e) {
        res.status(500).json({ error: e.message || 'Lecture impossible.' });
    }
});

// ✉️ Le courrier vu du panneau : ce qui est parti, qui l a lu, et l envoi.
app.get('/admin/site/courrier', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    try {
        const [messages, liste] = await Promise.all([courrier.lister(), comptes.listerComptes()]);
        const gens = (liste || []).map((c) => ({ id: c.id, pseudo: c.pseudo_impose || c.pseudo || '(sans pseudo)', parties: c.parties || 0 }));
        const nom = new Map(gens.map((g) => [g.id, g.pseudo]));
        res.json({ table: messages !== null, messages: (messages || []).map((m) => ({ ...m, a: m.compte_id ? nom.get(m.compte_id) || 'compte supprimé' : null })), comptes: gens, catalogue: courrier.catalogue() });
    } catch (e) { res.status(500).json({ error: e.message || 'Lecture impossible.' }); }
});
app.post('/admin/site/courrier/envoyer', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const b = req.body || {};
    if (b.compteId && !(await comptes.lireCompte(b.compteId))) return res.status(404).json({ error: 'Compte introuvable.' });
    const r = await courrier.envoyer(b);
    if (!r.ok) return res.status(400).json({ error: r.raison });
    // Les connectés le voient arriver sans recharger. ⚠️ Vers des sockets nommées, jamais `io.emit`.
    for (const [socketId, s] of io.sockets.sockets) {
        const id = s.data && s.data.compteId;
        if (id && (!b.compteId || b.compteId === id)) io.to(socketId).emit('courrier-neuf');
    }
    res.json({ success: true, id: r.id });
});
// Les noms derrière « N lus » et « N récupérés ».
app.get('/admin/site/courrier/lecteurs', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    try {
        const [l, gens] = await Promise.all([courrier.lecteurs(req.query.id), comptes.inventaires()]);
        if (!l) return res.status(404).json({ error: 'Message introuvable.' });
        const de = new Map(gens.map((c) => [c.id, c])), vus = new Set(l.etats.map((e) => e.compte_id));
        const qui = (id) => { const c = de.get(id); return { pseudo: (c && c.pseudo) || '(sans pseudo)', avatar: c ? srcAvatarServeur(c.avatar) : null }; };
        res.json({
            pris: l.etats.filter((e) => e.pris_le).sort((a, b) => (a.pris_le < b.pris_le ? 1 : -1)).map((e) => ({ ...qui(e.compte_id), le: e.pris_le })),
            lus: l.etats.filter((e) => !e.pris_le).sort((a, b) => (a.lu_le < b.lu_le ? 1 : -1)).map((e) => ({ ...qui(e.compte_id), le: e.lu_le })),
            // Seulement pour un message à liste figée : on sait alors qui ne l a pas ouvert.
            jamais: l.pour ? l.pour.filter((id) => de.has(id) && !vus.has(id)).map(qui) : null,
        });
    } catch (e) { res.status(500).json({ error: e.message || 'Lecture impossible.' }); }
});
// 🖱️ Les clics et les visites, une ligne par personne, sur `jours` jours. Les comptes d Adem sont retirés.
app.get('/admin/site/clics', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        const jours = Math.min(90, Math.max(1, parseInt(req.query.jours, 10) || 7)), depuis = new Date(Date.now() - jours * 864e5).toISOString();
        const data = await toutesLesLignes(() => supabase.from('clics_accueil').select('icone, compte_id, joueur, pseudo, cree_le')
            .gte('cree_le', depuis).order('cree_le', { ascending: false }).order('id', { ascending: false }));
        const de = new Map((await comptes.inventaires()).map((c) => [c.id, c])), parQui = new Map();
        for (const v of data) {
            // Une page ouverte par son adresse n envoie pas de jeton : le playerId d un inscrit EST son compte.
            const id = v.compte_id || (de.has(v.joueur) ? v.joueur : null);
            const c = de.get(id), pseudo = (c && c.pseudo) || v.pseudo || null;
            if ((id && COMPTES_ADEM.has(cleDeCompte(id))) || (pseudo && HOTES_SANS_HISTORIQUE.has(pseudo.trim().toLowerCase()))) continue;
            const clef = id || 'j:' + v.joueur;
            if (!parQui.has(clef)) parQui.set(clef, { pseudo, connecte: !!id, avatar: c ? srcAvatarServeur(c.avatar) : null, n: {}, derniere: v.cree_le });
            const n = parQui.get(clef).n;
            n[v.icone] = (n[v.icone] || 0) + 1;
        }
        res.json({ table: true, gens: [...parQui.values()] });
    } catch (e) {
        if (['42P01', 'PGRST205'].includes(e.code) || /clics_accueil/.test(e.message || '')) return res.json({ table: false });
        res.status(500).json({ error: e.message || 'Lecture impossible.' });
    }
});
app.post('/admin/site/courrier/retirer', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    res.json({ success: await courrier.retirer(req.body && req.body.id) });
});

// 👁 Les visites de la boutique, groupées par visiteur (vue « Visites » de l onglet Achats).
// Les comptes d Adem (HOTES_SANS_HISTORIQUE) sont retirés : la question est « qui d autre ».
// `table: false` si docs/visites-boutique.sql n a pas été passé.
app.get('/admin/site/visites-boutique', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        const { data, error } = await supabase.from('visites_boutique')
            .select('compte_id, joueur, pseudo, connecte, rubis, cree_le')
            .order('cree_le', { ascending: false }).limit(1000);
        if (error) {
            if (error.code === '42P01' || /visites_boutique/.test(error.message || '')) return res.json({ table: false });
            throw error;
        }
        const [achatsL, comptesL] = await Promise.all([comptes.listerAchats(), comptes.inventaires()]);
        const avatarDe = new Map(comptesL.map((c) => [c.id, srcAvatarServeur(c.avatar)]));
        const achatsDe = new Map();
        for (const a of (achatsL || [])) if (a.compte_id) achatsDe.set(a.compte_id, (achatsDe.get(a.compte_id) || 0) + 1);
        const parQui = new Map();
        for (const v of data || []) {
            if (v.pseudo && HOTES_SANS_HISTORIQUE.has(String(v.pseudo).trim().toLowerCase())) continue;
            const clef = v.compte_id ? 'c:' + v.compte_id : 'j:' + (v.joueur || v.pseudo || '?');
            let g = parQui.get(clef);
            if (!g) {
                g = { pseudo: v.pseudo || null, connecte: !!v.connecte, rubis: v.rubis, avatar: v.compte_id ? (avatarDe.get(v.compte_id) || null) : null,
                    achats: v.compte_id ? (achatsDe.get(v.compte_id) || 0) : 0, visites: 0, derniere: v.cree_le, premiere: v.cree_le };
                parQui.set(clef, g);
            }
            g.visites++;
            g.premiere = v.cree_le;
        }
        const visiteurs = [...parQui.values()];
        res.json({ table: true, total: visiteurs.reduce((s, g) => s + g.visites, 0), visiteurs });
    } catch (e) {
        res.status(500).json({ error: e.message || 'Lecture impossible.' });
    }
});

// ════════════════════════════════════════════════════════════════
// 🚩 LES SIGNALEMENTS DE QUESTIONS (le drapeau de l hote, au Classique)
// ════════════════════════════════════════════════════════════════
// Table `reported_questions`, remplie par `/admin/report-question` depuis
// septembre — et que RIEN ne lisait : les signalements s entassaient en base
// sans qu aucun ecran les montre. La question est jointe telle qu elle est
// AUJOURD HUI dans la banque : le texte enregistre au signalement est celui
// d alors, et l on veut voir si elle a deja ete corrigee.
app.get('/admin/site/signalements', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        const { data, error } = await supabase
            .from('reported_questions')
            .select('id, question_id, question_text, difficulty, reason, reported_at, resolved')
            .order('resolved', { ascending: true })
            .order('reported_at', { ascending: false })
            .limit(300);
        if (error) throw error;
        const lignes = data || [];
        const ids = [...new Set(lignes.map((s) => s.question_id).filter((x) => Number.isFinite(x)))];
        const parId = {};
        if (ids.length) {
            const { data: qs, error: eq } = await supabase.from('questions').select('*').in('id', ids);
            if (eq) throw eq;
            for (const q of qs || []) parId[q.id] = q;
        }
        res.json({
            signalements: lignes.map((s) => Object.assign({}, s, { question: parId[s.question_id] || null })),
            aTraiter: lignes.filter((s) => !s.resolved).length,
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Traite / non traite, ou supprimer : meme forme que `/admin/site/retour`.
app.post('/admin/site/signalement', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    const id = parseInt(req.body && req.body.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Identifiant manquant.' });
    try {
        if (req.body.supprimer === true) {
            const { error } = await supabase.from('reported_questions').delete().eq('id', id);
            if (error) throw error;
            return res.json({ success: true, supprime: true });
        }
        const resolved = req.body.traite === true;
        const { error } = await supabase.from('reported_questions').update({ resolved }).eq('id', id);
        if (error) throw error;
        res.json({ success: true, traite: resolved });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ════════════════════════════════════════════════════════════════
// 🔎 BOMBANIME — LES NOMS REFUSÉS (13 déc. 2026)
// ════════════════════════════════════════════════════════════════
// « Signaler un oubli » n'a jamais rien reçu : en pleine manche on n'y pense
// pas, et sur le podium on a oublié le nom. Le serveur relève donc lui-même
// chaque nom refusé comme INCONNU, par série, avec QUI l'a tapé.
// ⚠️ C'est le nombre de JOUEURS DIFFÉRENTS qui trie, pas le nombre de refus :
// une faute de frappe ou du charabia vient d'un seul joueur, un vrai oubli
// revient chez plusieurs. Le panneau montre tout nom refusé DEUX FOIS, même par
// le même joueur (Adem, 13 déc. 2026 : qui retape un nom en est sûr).
// ⚠️ Rien n'est écrit à chaque refus : on cumule en mémoire et l'on vide toutes
// les minutes, en une requête par série. Les refus tombent toutes les quelques
// secondes en pleine manche, et la boucle est partagée par tous les salons.
// ⚠️ Hors production rien n'est écrit (`SANS_HISTORIQUE`) : les manches
// d'essai rempliraient la table de fautes volontaires.
// Table `bombanime_refus` (docs/bombanime-refus.sql). Absente : on se tait.
const REFUS_JOUEURS_MAX = 30;   // au-delà, la liste ne dit plus rien de plus
const refusEnAttente = new Map();
let tableRefusOk = true;

function noterRefusBombanime(serie, texte, playerId) {
    if (!tableRefusOk || SANS_HISTORIQUE) return;
    const nom = String(texte || '').toUpperCase().replace(/\s+/g, ' ').trim();
    // Une lettre au moins, et pas un roman : ce n'est pas un nom.
    if (nom.length < 2 || nom.length > 40 || !/[A-Z]/.test(nom)) return;
    const clef = serie + '§' + nom;
    let e = refusEnAttente.get(clef);
    if (!e) { e = { serie, nom, fois: 0, joueurs: new Set() }; refusEnAttente.set(clef, e); }
    e.fois++;
    if (playerId) e.joueurs.add(String(playerId));
    if (refusEnAttente.size > 2000) viderRefusBombanime();   // filet
}

async function viderRefusBombanime() {
    if (!supabase || !refusEnAttente.size) return;
    const lot = [...refusEnAttente.values()];
    refusEnAttente.clear();
    const parSerie = {};
    for (const e of lot) (parSerie[e.serie] ||= []).push(e);
    for (const [serie, liste] of Object.entries(parSerie)) {
        try {
            const { data, error } = await supabase.from('bombanime_refus')
                .select('nom, fois, joueurs, statut')
                .eq('serie', serie).in('nom', liste.map((e) => e.nom));
            if (error) throw error;
            const avant = {};
            for (const r of data || []) avant[r.nom] = r;
            const maintenant = new Date().toISOString();
            const lignes = liste.map((e) => {
                const a = avant[e.nom];
                const joueurs = [...new Set([...(a ? a.joueurs || [] : []), ...e.joueurs])].slice(0, REFUS_JOUEURS_MAX);
                return {
                    serie, nom: e.nom,
                    fois: (a ? a.fois : 0) + e.fois,
                    joueurs, nb_joueurs: joueurs.length,
                    // ⚠️ Toutes les lignes portent les mêmes colonnes : un upsert
                    // groupé remplit les absentes avec NULL (voir `crediter`).
                    statut: a ? a.statut : 'nouveau',
                    dernier: maintenant,
                };
            });
            const { error: ew } = await supabase.from('bombanime_refus').upsert(lignes, { onConflict: 'serie,nom' });
            if (ew) throw ew;
        } catch (err) {
            if (err && (err.code === '42P01' || err.code === 'PGRST205')) {
                tableRefusOk = false;
                console.log('🔎 Table bombanime_refus absente : le relevé des noms refusés est coupé (docs/bombanime-refus.sql).');
                return;
            }
            console.error('🔎 Relevé des refus BombAnime :', err.message || err);
        }
    }
}
setInterval(viderRefusBombanime, 60 * 1000).unref();
// Recyclage du dyno : on vide ce qui attend, puis on sort. ⚠️ Poser un écouteur
// SIGTERM retire la sortie par défaut de Node — il faut la refaire soi-même,
// sinon le processus ne s'arrête plus (et nodemon ne redémarre plus).
process.once('SIGTERM', () => {
    setTimeout(() => process.exit(0), 3000).unref();
    viderRefusBombanime().finally(() => process.exit(0));
});

// La liste du panneau : à partir de deux joueurs, les écartés à part.
app.get('/admin/site/refus', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        await viderRefusBombanime();   // ce qui attend en mémoire, tout de suite
        const { data, error } = await supabase.from('bombanime_refus')
            .select('serie, nom, fois, nb_joueurs, statut, dernier')
            .gte('fois', 2)   // deux refus suffisent, même d'un seul joueur (Adem, 13 déc. 2026)
            .order('nb_joueurs', { ascending: false })
            .order('fois', { ascending: false })
            .limit(500);
        if (error) {
            if (error.code === '42P01' || error.code === 'PGRST205') return res.json({ absente: true, refus: [] });
            throw error;
        }
        // ⚠️ Un nom ajouté à la banque DEPUIS son refus n'est plus un oubli : on
        // ne le montre plus (la ligne reste en base, elle ne gêne personne).
        const vierge = { bombanime: { usedNames: new Set() } };
        res.json({
            refus: (data || []).filter((r) =>
                !validateBombanimeCharacter(vierge, r.nom, r.serie).valid),
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Retenir, écarter, remettre en attente, ou supprimer une ligne.
// ⚠️ Écarter ne supprime pas : supprimée, la ligne reviendrait au prochain
// refus ; écartée, elle reste muette pour toujours.
app.post('/admin/site/refus', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    const { serie, nom, statut, supprimer } = req.body || {};
    if (!serie || !nom) return res.status(400).json({ error: 'Série et nom requis.' });
    try {
        const q = supabase.from('bombanime_refus');
        const { error } = supprimer === true
            ? await q.delete().eq('serie', serie).eq('nom', nom)
            : ['nouveau', 'retenu', 'ecarte'].includes(statut)
                ? await q.update({ statut }).eq('serie', serie).eq('nom', nom)
                : { error: { message: 'Statut inconnu.' } };
        if (error) throw error;
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ════════════════════════════════════════════════════════════════
// 💣 BOMBANIME — AJOUTER UN PERSONNAGE DEPUIS LE PANNEAU (server-bomb-ajouts.js)
// ════════════════════════════════════════════════════════════════
const bombAjouts = require('./server-bomb-ajouts.js');
{
    const volumes = { ...BOMBANIME_VOLUMES };
    bombAjouts.brancher({
        supabase, listes: BOMBANIME_CHARACTERS, bloquer: getAllNamesToBlock, souple: formeSouple,
        groupes: (serie) => { const k = BOMB_THEME_MAPPING[serie] || serie; return BOMB_VARIANTS[k] || (BOMB_VARIANTS[k] = []); },
        // Un titre AniList est déjà accepté au Manganime, sans être dans la liste.
        anilist: (nom, serie) => {
            const w = estManganime(serie) && bombAnilist.estPret() ? bombAnilist.chercher(nom) : null;
            return w === null ? null : bombAnilist.titreDe(w);
        },
        valider: (nom, serie) => validateBombanimeCharacter({ bombanime: { usedNames: new Set() } }, nom, serie).normalizedName || null,
        change: (poses) => {
            BOMB_TOUTES_FORMES = null;
            Object.assign(BOMBANIME_VOLUMES, volumes);
            for (const p of poses) BOMBANIME_VOLUMES[p.serie]++;   // un groupe, un personnage
        },
    });
}
app.get('/admin/site/persos', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    try {
        const persos = await bombAjouts.charger().catch((e) => { if (bombAjouts.tablePrete()) throw e; return []; });
        res.json({ table: bombAjouts.tablePrete(), persos, series: Object.keys(BOMBANIME_CHARACTERS).map((id) => ({ id, n: BOMBANIME_VOLUMES[id] })) });
    } catch (e) { res.status(500).json({ error: e.message || 'Lecture impossible.' }); }
});
app.post('/admin/site/persos/:geste(tester|enregistrer|supprimer)', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const b = req.body || {};
    try {
        if (req.params.geste === 'tester') return res.json({ noms: bombAjouts.tester(b.serie, b.noms, b.id) || [] });
        const r = req.params.geste === 'supprimer' ? await bombAjouts.supprimer(b.id) : await bombAjouts.enregistrer(b);
        if (r.confirmer) return res.json({ confirmer: r.confirmer });
        return r.ok ? res.json({ success: true }) : res.status(400).json({ error: r.dit });
    } catch (e) { res.status(500).json({ error: e.message || 'Échec.' }); }
});

// 友 Les amis vus du panneau : combien chacun en a, qui demande à qui, et les parrainages.
app.get('/admin/site/amis', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!supabase) return res.status(503).json({ error: 'Base indisponible.' });
    try {
        const tout = (t, champs, ...ordre) => toutesLesLignes(() => ordre.reduce((q, o) => q.order(o), supabase.from(t).select(champs)));
        const [liens, parrainages, clics, gens] = await Promise.all([
            tout('amis', 'a, b, de, cree_le, accepte_le', 'a', 'b'), tout('parrainages', 'filleul, parrain, cree_le, valide_le', 'filleul'),
            toutesLesLignes(() => supabase.from('clics_accueil').select('compte_id').eq('icone', 'amis').order('id')).catch(() => []),
            comptes.inventaires()]);
        const de = new Map(gens.map((c) => [c.id, { pseudo: c.pseudo || '(sans pseudo)', avatar: srcAvatarServeur(c.avatar) }]));
        const fiches = new Map(), fiche = (id) => {
            if (!fiches.has(id)) fiches.set(id, { ...de.get(id), vip: amis.estVip(id), amis: [], envoyees: 0, recues: 0, venus: 0, attente: 0, clics: 0 });
            return fiches.get(id);
        };
        const parLien = new Set(parrainages.map((p) => p.filleul + p.parrain)), journal = [];
        for (const l of liens) {
            const vers = l.de === l.a ? l.b : l.a;
            if (!de.has(l.de) || !de.has(vers)) continue;
            const invite = parLien.has(l.de + vers), le = l.accepte_le;
            journal.push({ de: de.get(l.de), a: de.get(vers), le: l.cree_le, accepte: le, invite });
            if (le) { fiche(l.de).amis.push({ ...de.get(vers), le }); fiche(vers).amis.push({ ...de.get(l.de), le }); } else { fiche(vers).recues++; }
            if (!invite) fiche(l.de).envoyees++;
        }
        for (const p of parrainages) if (de.has(p.parrain)) fiche(p.parrain)[p.valide_le ? 'venus' : 'attente']++;
        for (const c of clics) if (de.has(c.compte_id)) fiche(c.compte_id).clics++;
        journal.sort((x, y) => (x.le < y.le ? 1 : -1));
        res.json({ table: true, journal: journal.slice(0, 300),
            gens: [...fiches.values()].sort((x, y) => y.amis.length - x.amis.length || y.envoyees - x.envoyees || y.clics - x.clics) });
    } catch (e) {
        if (['42P01', 'PGRST205'].includes(e.code)) return res.json({ table: false });
        res.status(500).json({ error: e.message || 'Lecture impossible.' });
    }
});

// 🪪 La fiche d un joueur : ce que la liste des comptes ne dit pas. Chaque lecture est
// indépendante : une table absente vide sa ligne, pas la fiche.
app.get('/admin/site/compte/fiche', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const id = String(req.query.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'Compte inconnu.' });
    const lu = (q) => toutesLesLignes(q).catch(() => []);
    const [parties, achats, liens, parrainages, quetes] = await Promise.all([
        lu(() => supabase.from('parties_jouees').select('mode, gagnant, place, joueurs, duree, score, abandon, cree_le').eq('compte_id', id).order('cree_le', { ascending: false })),
        lu(() => supabase.from('achats').select('rayon, objet, prix, cree_le').eq('compte_id', id).order('cree_le', { ascending: false })),
        lu(() => supabase.from('amis').select('a, b, accepte_le').or('a.eq.' + id + ',b.eq.' + id).order('a')),
        lu(() => supabase.from('parrainages').select('filleul, parrain, valide_le').or('filleul.eq.' + id + ',parrain.eq.' + id).order('filleul')),
        lu(() => supabase.from('quetes_prises').select('cle').eq('compte_id', id).order('cle')),
    ]);
    const COS = require('./src/script/cosmetiques.js');
    const nomObjet = (rayon, o) => { const x = rayon === 'titres' ? titres.TITRES_PAR_ID[o] : COS.objetCosmetique(rayon, o); return x ? x.nom : o; };
    res.json({
        parties,
        achats: achats.map((l) => ({ nom: nomObjet(l.rayon, l.objet), rayon: l.rayon, prix: l.prix, le: l.cree_le })),
        amis: liens.filter((l) => l.accepte_le).map((l) => (l.a === id ? l.b : l.a)),
        demandes: liens.filter((l) => !l.accepte_le).length,
        parrain: (parrainages.find((p) => p.filleul === id) || {}).parrain || null,
        amenes: parrainages.filter((p) => p.parrain === id).map((p) => ({ id: p.filleul, valide: !!p.valide_le })),
        quetes: quetes.filter((q) => !/:palier/.test(q.cle)).length,
        vip: amis.estVip(id),
    });
});

app.get('/admin/site/comptes', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const [lignes, fonds] = await Promise.all([comptes.listerComptes(), comptes.fondsChoisis()]);
    if (!lignes) return res.status(503).json({ error: 'Table « comptes » illisible (SQL passé ?).' });
    // 🖼️ Le nom et la vignette viennent du catalogue, jamais de la page.
    const decrireFond = (id) => {
        if (!id) return null;
        const o = id === 'auto' ? null : require('./src/script/cosmetiques.js').objetCosmetique('fonds', id);
        return o ? { id, nom: o.nom, mini: '/' + o.mini } : { id: 'auto', nom: 'Aléatoire', mini: null };
    };
    res.json({
        fondsPrets: !!fonds,
        // Le panneau le DIT plutôt que de laisser cliquer sur un bouton
        // qui échouera : sans les deux colonnes, titre et pseudo imposé
        // n'existent pas en base.
        colonnesPretes: comptes.colonnesPanneauPretes(),
        comptes: lignes.map((c) => {
            const niveau = niveaux.niveauPourXp(c.xp);
            return Object.assign({}, c, {
                // ⚠️ L URL se fabrique ICI, jeton de version compris. La
                // recomposer dans la page la ferait diverger de celle du jeu,
                // et le dossier est servi en « immutable » pour un an : un
                // avatar remplace resterait l ancien dans le panneau seul.
                avatarUrl: srcAvatarServeur(c.avatar),
                niveau,
                // ⚠️ Le titre DEDUIT part a part de `titre`, qui est le titre
                // special. La page doit pouvoir dire « Maître, sauf qu on lui
                // a donne Bêta-testeur » — avec un seul champ, on ne saurait
                // plus ce qu on ecrase.
                titreNiveau: niveaux.titrePourNiveau(niveau).nom,
                fondPc: decrireFond(((fonds && fonds.get(c.id)) || {}).pc),
                fondMob: decrireFond(((fonds && fonds.get(c.id)) || {}).mob),
                // ⚠️ La couleur du rang vient du MEME tableau que son nom
                // (`TITRES_JOUEUR`, src/script/niveaux.js). La recopier dans
                // la page du panneau aurait fait deux palettes a tenir
                // d accord — et c est exactement la raison d etre du fichier
                // partage.
                rangCouleur: niveaux.titrePourNiveau(niveau).couleur,
                xpDansNiveau: c.xp - niveaux.xpCumulee(niveau),
                xpDuNiveau: niveaux.xpCumulee(niveau + 1) - niveaux.xpCumulee(niveau),
            });
        }),
    });
});

// 🏷️ Le pseudo IMPOSE. Vide = on relache le joueur, qui reprend le sien.
// ℹ️ DEUX ROUTES ONT ÉTÉ RETIRÉES ICI, et il ne faut pas les remettre sans
// le décider :
//
//   /admin/site/compte/pseudo  — imposait un pseudo à un joueur. Le panneau
//     ne change plus le pseudo de personne : c'est le sien. La colonne
//     `pseudo_impose` reste en base (la supprimer est irréversible) mais plus
//     rien ne l'écrit ni ne la lit.
//
//   /admin/site/compte/titre   — posait un titre en TEXTE LIBRE, avant le
//     catalogue. Un titre se prend désormais dans `src/script/titres.js` et
//     nulle part ailleurs ; la colonne `titre` ne sert plus.

// 🎖️ LES TITRES D UN COMPTE — donner, retirer, et choisir ce qu il porte.
//
// Une seule route pour les trois : elles lisent la même collection, écrivent
// la même ligne et rendent le même profil. Trois routes auraient voulu dire
// trois fois le même préambule, et trois occasions de les désaccorder.
//
// ⚠️ Pas de second mot de passe : donner un titre est un geste courant et
// réversible — on le reprend d'un clic. C'est la même frontière que pour les
// rubis : ce qui s'annule librement passe par le code du panneau, ce qui
// efface une progression (l XP, le compte) demande davantage.
app.post('/admin/site/compte/titres', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const id = req.body && req.body.id;
    if (!id) return res.status(400).json({ error: 'Identifiant manquant.' });

    const actuel = await comptes.lireCompte(id);
    if (!actuel) return res.status(404).json({ error: 'Compte introuvable (colonnes « titres » absentes ?).' });

    // ⚠️ `titres` peut arriver `null` d une ligne creee avant la colonne :
    // un `.includes` dessus leverait, et la route rendrait 500 pour un
    // compte parfaitement sain.
    const possedes = new Set(Array.isArray(actuel.titres) ? actuel.titres : []);
    const valeurs = {};

    // ── Donner ───────────────────────────────────────────────────
    if (req.body.donner) {
        const t = titres.TITRES_PAR_ID[req.body.donner];
        // ⚠️ LE CATALOGUE EST LA SEULE SOURCE. Accepter un identifiant libre
        // remettrait le champ texte qu on vient justement de retirer, et un
        // titre absent du catalogue ne s afficherait nulle part — il serait
        // en base sans que personne ne puisse le voir.
        if (!t) return res.status(400).json({ error: 'Ce titre n’existe pas.' });
        possedes.add(t.id);
        valeurs.titres = [...possedes];
        // S il ne porte RIEN a cet emplacement, on l habille tout de suite :
        // un titre donne qui ne se voit pas donne l impression que le clic
        // n a rien fait.
        const slot = t.type === 'prefixe' ? 'titre_prefixe' : 'titre_suffixe';
        if (!actuel[slot]) valeurs[slot] = t.id;
    }

    // ── Retirer ──────────────────────────────────────────────────
    if (req.body.retirer) {
        possedes.delete(req.body.retirer);
        valeurs.titres = [...possedes];
        // ⚠️ Et on le DESHABILLE s il le portait : sans ca, il garderait a
        // l ecran un titre qu il ne possede plus.
        // Il retombe sur le titre de depart : plus d emplacement vide (17 déc. 2026).
        if (actuel.titre_prefixe === req.body.retirer) valeurs.titre_prefixe = titres.TITRE_DEPART.prefixe;
        if (actuel.titre_suffixe === req.body.retirer) valeurs.titre_suffixe = titres.TITRE_DEPART.suffixe;
    }

    // ⚠️ LE PANNEAU NE CHOISIT PAS CE QU IL PORTE, et il ne le pourra pas
    // par cette route : elle n accepte que `donner` et `retirer`. C est au
    // JOUEUR de composer son titre parmi ce qu il possede — le panneau le lui
    // offre, il ne l habille pas.
    //
    // Les deux emplacements bougent quand meme, mais seulement comme
    // CONSEQUENCE : on habille un emplacement vide a la remise d un titre, et
    // on deshabille celui qu on reprend. Dans les deux cas, ne pas le faire
    // laisserait l ecran du joueur en desaccord avec ce qu il possede.

    if (!Object.keys(valeurs).length) return res.status(400).json({ error: 'Rien à changer.' });

    const r = await comptes.majCompte(id, valeurs);
    if (!r) return res.status(500).json({ error: 'Écriture impossible (colonnes « titres » absentes ?).' });

    poussierProfil(id, r);
    res.json({ success: true, compte: r });
});

// Le catalogue, pour que le panneau dresse ses listes sans le recopier.
app.get('/admin/site/titres', (req, res) => {
    if (!gardePanneau(req, res)) return;
    res.json({ titres: titres.TITRES_CATALOGUE });
});

// 🎁 LES OBJETS D UN COMPTE (31 déc. 2026) : tout le catalogue, exclusifs compris — ils ne
// sont pas en boutique, et sans ça on ne pouvait ni les essayer ni les offrir un par un.
app.get('/admin/site/compte/objets', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const lu = await comptes.lireCosmetiques(req.query.id);
    if (!lu) return res.status(404).json({ error: 'Compte introuvable.' });
    res.json({ objets: objetsPourPanneau(lu.cos) });
});
app.post('/admin/site/compte/objets', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const { id, rayon, objet, donner } = req.body || {};
    const cos = await comptes.donnerCosmetique(id, rayon, objet, donner === true);
    if (!cos) return res.status(400).json({ error: 'Impossible pour cet objet.' });
    poserCosmetiques(id, cos);
    res.json({ success: true, objets: objetsPourPanneau(cos) });
});
function objetsPourPanneau(cos) {
    return Object.entries(require('./src/script/cosmetiques').RAYONS_COSMETIQUES).flatMap(([rayon, l]) => l.filter((o) => !o.gratuit)
        .map((o) => ({ rayon, id: o.id, nom: o.nom, exclusif: !!o.exclusif, aLui: cos.possede[rayon].includes(o.id) })));
}

// 💎 LE MONTANT DE RUBIS, sans second mot de passe.
//
// ⚠️ Volontairement plus ouvert que `/chiffres`, et ce n'est pas un oubli :
// la monnaie se DONNE, c'est un geste courant — récompenser un gagnant de
// tournoi, dédommager une partie coupée — alors que remettre l'XP à zéro
// efface une progression qu'on ne retrouve pas. Le code du panneau suffit
// donc ici ; une modale avant chaque don aurait rendu le geste inutilisable.
app.post('/admin/site/compte/rubis', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    const id = req.body && req.body.id;
    if (!id) return res.status(400).json({ error: 'Identifiant manquant.' });

    // ⚠️ Borne HAUTE autant que basse : une faute de frappe à dix chiffres
    // passerait l'entier de Postgres et ferait échouer l'écriture avec une
    // erreur que personne ne saurait lire.
    const n = parseInt(req.body.rubis, 10);
    if (!Number.isInteger(n) || n < 0 || n > 9999999) {
        return res.status(400).json({ error: 'Montant invalide.' });
    }

    const r = await comptes.majCompte(id, { rubis: n });
    if (!r) return res.status(500).json({ error: 'Écriture impossible (colonne « rubis » absente ?).' });

    poussierProfil(id, r);
    console.log(`💎 Rubis de ${id} : ${n}`);
    res.json({ success: true, compte: r });
});

// ⚠️ LES COMPTEURS. Irréversible — on ne retrouve pas l xp d avant — donc
// second mot de passe.
app.post('/admin/site/compte/chiffres', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!codeSuppression(req, res)) return;
    const id = req.body && req.body.id;
    if (!id) return res.status(400).json({ error: 'Identifiant manquant.' });

    const valeurs = {};
    for (const champ of ['xp', 'parties', 'victoires', 'rubis']) {
        if (req.body[champ] === undefined) continue;
        const n = parseInt(req.body[champ], 10);
        // ⚠️ Borne HAUTE autant que basse : une faute de frappe a dix
        // chiffres passerait l entier de Postgres et ferait echouer
        // l ecriture avec une erreur que personne ne saurait lire.
        if (!Number.isInteger(n) || n < 0 || n > 9999999) {
            return res.status(400).json({ error: `Valeur invalide pour « ${champ} ».` });
        }
        valeurs[champ] = n;
    }
    if (!Object.keys(valeurs).length) return res.status(400).json({ error: 'Rien à changer.' });

    const r = await comptes.majCompte(id, valeurs);
    if (!r) return res.status(500).json({ error: 'Écriture impossible.' });

    poussierProfil(id, r);
    console.log(`🔢 Compteurs de ${id} : ${JSON.stringify(valeurs)}`);
    res.json({ success: true, compte: r });
});

// ⚠️ LA SUPPRESSION. Second mot de passe, comme pour une question.
app.post('/admin/site/compte/supprimer', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    if (!codeSuppression(req, res)) return;
    const id = req.body && req.body.id;
    if (!id) return res.status(400).json({ error: 'Identifiant manquant.' });

    const r = await comptes.supprimerCompte(id);
    if (!r.ok) return res.status(500).json({ error: r.erreur || 'Suppression impossible.' });

    // ⚠️ Il cesse d etre un compte TOUT DE SUITE, sans quoi il continuerait de
    // cumuler de l xp sur une ligne qui n existe plus — `crediter` ne trouve
    // rien a mettre a jour et echoue en silence, ce qui ne se verrait nulle part.
    comptesVerifies.delete(id);
    console.log(`🗑️ Compte ${id} supprimé depuis le panneau`);
    res.json({ success: true });
});

// Renvoie son profil a un joueur en ligne, sur toutes ses sockets.
//
// ⚠️ On parcourt TOUS les salons : rien ne dit ou il est, et il peut figurer
// dans deux a la fois — c est le cas courant de qui enchaine deux parties.
// Muet s il n est nulle part : c est le cas normal, pas une erreur.
function poussierProfil(idCompte, profil) {
    if (!profil) return;
    const charge = {
        parties: profil.parties || 0,
        victoires: profil.victoires || 0,
        xp: profil.xp || 0,
        rubis: profil.rubis || 0,
        titre: profil.titre || null,
        titrePrefixe: profil.titre_prefixe || titres.TITRE_DEPART.prefixe,
        titreSuffixe: profil.titre_suffixe || titres.TITRE_DEPART.suffixe,
    };
    for (const r of rooms.values()) {
        for (const [socketId, p] of r.players) {
            if (p.playerId === idCompte) io.to(socketId).emit('compte-profil', charge);
        }
    }
}

// ════════════════════════════════════════════════════════════════
// 🎨 CE QUE CHAQUE JOUEUR PORTE — cadre, bombe, bateau
// ════════════════════════════════════════════════════════════════
// ⚠️ Un cache EN MEMOIRE, rempli a la connexion du compte et a chaque achat :
// les autres joueurs doivent voir ton cadre, ta bombe et ton bateau, et aller
// relire la base a chaque arrivee dans un salon couterait une requete par
// joueur au moment precis ou le salon se remplit.
//
// ⚠️ Ca voyage par UN evenement a part (`cosmetiques-salon`), jamais dans les
// listes de joueurs : il y en a une par mode, et y ajouter un champ en aurait
// oublie une. Le client garde une table `playerId → equipe` et la lit au rendu.
// Un invite n y figure pas : il porte les defauts.
const cosmetiquesJoueurs = new Map();

function equipePublic(e, id) {
    // Le FOND ne regarde que soi (c est l accueil) : il ne part pas aux autres.
    return e ? { cadre: e.cadre || null, bombe: e.bombe || 'classique', bateau: e.bateau || 'merry', bulle: e.bulle || 'papier', vip: amis.estVip(id) } : null;
}

// Pousse l equipement d un joueur a tous les salons ou il figure.
function diffuserCosmetiques(playerId) {
    const e = equipePublic(cosmetiquesJoueurs.get(playerId), playerId);
    if (!e) return;
    for (const r of rooms.values()) {
        if ([...r.players.values()].some((p) => p.playerId === playerId)) {
            diffuser(r, 'cosmetiques-salon', { [playerId]: e });
        }
    }
}

// L equipement de tout un salon, pour celui qui vient d y entrer.
function cosmetiquesDuSalon(gameState) {
    const t = {};
    for (const p of gameState.players.values()) {
        const e = equipePublic(cosmetiquesJoueurs.get(p.playerId), p.playerId);
        if (e) t[p.playerId] = e;
    }
    return t;
}

async function chargerCosmetiques(socket, playerId) {
    try {
        const lu = await comptes.lireCosmetiques(playerId);
        if (!lu) return;
        cosmetiquesJoueurs.set(playerId, lu.cos.equipe);
        socket.emit('compte-cosmetiques', { ...lu.cos, vip: amis.estVip(playerId) });
        diffuserCosmetiques(playerId);
    } catch (e) { /* les cosmetiques sont un agrement : jamais bloquants */ }
}

// Apres un achat ou un changement depuis la boutique : le cache, les sockets
// du joueur (son accueil), puis les salons ou il figure.
function poserCosmetiques(playerId, cos) {
    cosmetiquesJoueurs.set(playerId, cos.equipe);
    for (const [socketId, s] of io.sockets.sockets) {
        if (s.data && s.data.compteId === playerId) io.to(socketId).emit('compte-cosmetiques', { ...cos, vip: amis.estVip(playerId) });
    }
    diffuserCosmetiques(playerId);
}

app.post('/admin/site/vider', async (req, res) => {
    if (!gardePanneau(req, res)) return;
    try {
        // .neq('id', 0) : Supabase refuse un delete sans condition, par sécurité.
        const { error } = await supabase.from('game_history').delete().neq('id', 0);
        if (error) throw error;
        gamesPlayedTotal = 0;
        recentGames.length = 0;
        console.log('🗑️ Historique des parties vidé depuis le panneau');
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Suppression impossible : ' + e.message });
    }
});

// ⚠️ Aucune garde ici : voir l'en-tête du POSTE DE SAISIE. La page s'ouvre
// nue, l'envoi reste gardé par codeBackOffice().
app.get('/saisie/:lot', (req, res) => {
    // Le nom du lot entre dans un chemin : on le borne à un alphabet sans
    // point ni barre oblique, sinon « ../.env » serait un lot valable.
    const lot = String(req.params.lot || '');
    if (!/^[a-z0-9-]+$/.test(lot)) return res.status(400).send('Nom de lot invalide.');
    // ⚠️ LA CURATION DE DIVE N'EXISTE PAS EN PRODUCTION, et c'est pour
    // éviter un piège, pas pour cacher quoi que ce soit. Elle écrit
    // `dive-sur-mesure.json` SUR LE DISQUE ; or celui d'Heroku est jetable.
    // Une heure de tri des questions y serait enregistrée avec un ✓ vert,
    // puis effacée au premier redémarrage, sans que rien ne prévienne. On
    // cure en local, on commite le fichier, on déploie.
    if (lot === 'dive' && process.env.NODE_ENV === 'production') {
        return res.status(404).send(
            'La curation de Dive ne tourne qu’en local : le disque est jeté à chaque '
            + 'redémarrage ici. Cure chez toi, puis commite dive-sur-mesure.json.');
    }
    const fichier = __dirname + '/questions-' + lot + '.html';
    if (!require('fs').existsSync(fichier)) return res.status(404).send('Lot introuvable : ' + lot);
    res.sendFile(fichier);
});

// API ajout question - avec code spécifique

// ============================================
// 🎌 SUGGESTIONS BOMBANIME — relecture depuis /question
// Elles vivaient sous /admin, donc derrière le jeton d'hôte : un jeton de
// salon de jeu, que le back-office n'a jamais. Personne ne pouvait donc les
// relire autrement qu'en ouvrant Supabase.
// ============================================
// ⚠️ Deux absences sont égales : `undefined === undefined`. Une comparaison
// nue laissait donc passer toute requête sans code dès que la variable
// n'était pas configurée — ce qui était le cas de MASTER_ADMIN_CODE, jamais
// définie nulle part. D'où les deux gardes avant la comparaison : le code
// attendu doit exister, et celui présenté doit être une chaîne non vide.
// Deux clefs ouvrent ces routes, et c est voulu :
//  • `adminCode` = QUESTION_ADMIN_CODE, la porte historique du back-office ;
//  • l en-tête `X-Admin-Code` = PANEL_ADMIN_CODE, celle du panneau, qui
//    héberge désormais les questions.
//
// ⚠️ Le panneau est la porte LARGE : il ouvre déjà l historique du site et sa
// suppression. Qu il ouvre aussi les questions ne lui donne rien de plus. La
// réciproque serait fausse, et c est pour ça que le code des questions
// n ouvre toujours PAS le panneau — voir gardePanneau().
const codeBackOffice = (req, res) => {
    const attenduQ = process.env.QUESTION_ADMIN_CODE;
    const attenduP = process.env.PANEL_ADMIN_CODE;
    const code = (req.body && req.body.adminCode) || (req.query && req.query.adminCode);
    const duPanneau = req.get('X-Admin-Code');

    // ⚠️ Deux absences sont égales : chaque comparaison exige que le code
    // attendu existe ET que celui présenté soit une chaîne non vide.
    const parQuestions = !!(attenduQ && typeof code === 'string' && code && code === attenduQ);
    const parPanneau = !!(attenduP && typeof duPanneau === 'string' && duPanneau && duPanneau === attenduP);

    if (!parQuestions && !parPanneau) {
        res.status(401).json({ error: 'Code invalide' });
        return false;
    }
    return true;
};

// ⚠️ La suppression est la seule action IRRÉVERSIBLE du back-office : une
// question effacée ne se retrouve pas, et la banque est écrite à la main
// depuis des mois. Elle exige donc un SECOND mot de passe, distinct de
// celui qui ouvre la page — être entré ne suffit pas à effacer.
//
// Comme pour ADMIN_PASSWORD, l'absence de la variable REFUSE au lieu
// d'autoriser : une variable oubliée au déploiement ouvrirait sinon la
// suppression à quiconque a le code du back-office, et en silence.
const codeSuppression = (req, res) => {
    const attendu = process.env.QUESTION_DELETE_CODE;
    const code = req.body && req.body.deleteCode;
    if (!attendu || typeof code !== 'string' || !code || code !== attendu) {
        res.status(401).json({ error: 'Mot de passe de suppression invalide.' });
        return false;
    }
    return true;
};

app.get('/api/suggestions', async (req, res) => {
    if (!codeBackOffice(req, res)) return;
    try {
        const { status } = req.query;
        const suggestions = await db.getSuggestions(status && status !== 'all' ? status : null);
        const counts = await db.getSuggestionsCount();
        res.json({ suggestions, counts });
    } catch (e) {
        console.error('Erreur lecture des suggestions:', e);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

app.post('/api/suggestion-status', async (req, res) => {
    if (!codeBackOffice(req, res)) return;
    const { id, status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Statut invalide' });
    }
    try {
        const suggestion = await db.updateSuggestionStatus(parseInt(id, 10), status, null);
        res.json({ success: true, suggestion });
    } catch (e) {
        console.error('Erreur mise à jour suggestion:', e);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Corriger le nom (et la serie) d une suggestion avant de statuer dessus.
app.post('/api/update-suggestion', async (req, res) => {
    if (!codeBackOffice(req, res)) return;

    const id = parseInt(req.body && req.body.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identifiant manquant.' });

    // ⚠️ On BORNE ce qui entre. Le nom part en base puis dans le panneau,
    // et il finira recopie a la main dans bombdata.json : un champ de
    // quinze kilo-octets n y a rien a faire.
    const propre = (v, max) => {
        if (typeof v !== 'string') return undefined;
        const s = v.replace(/\s+/g, ' ').trim();
        return s ? s.slice(0, max) : undefined;
    };
    const characterName = propre(req.body.characterName, 80);
    const anime = propre(req.body.anime, 60);

    if (!characterName && !anime) {
        return res.status(400).json({ error: 'Rien à corriger.' });
    }

    try {
        const suggestion = await db.updateSuggestionTexte(id, { characterName, anime });
        res.json({ success: true, suggestion });
    } catch (e) {
        console.error('Erreur correction suggestion:', e);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

app.post('/api/delete-suggestion', async (req, res) => {
    if (!codeBackOffice(req, res)) return;
    try {
        await db.deleteSuggestion(parseInt(req.body.id, 10));
        res.json({ success: true });
    } catch (e) {
        console.error('Erreur suppression suggestion:', e);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ════════════════════════════════════════════════════════════════════
// 🌊 LE CATALOGUE DE DIVE — lecture, curation, cotation.
// ════════════════════════════════════════════════════════════════════
// Servent la page `/saisie/dive`. Trois routes, et une seule écrit.
//
// ⚠️ LA LECTURE EST OUVERTE, L'ÉCRITURE EST GARDÉE, exactement comme les
// lots de saisie : la page s'ouvre nue, `codeBackOffice()` garde l'envoi.
// Le catalogue de Dive n'est pas un secret — il sort déjà question par
// question dans n'importe quelle partie.
//
// ⚠️ ET LA LECTURE PEUT COÛTER UNE SECONDE : si personne n'a encore ouvert
// de salon Dive, le socle AniList n'est pas chargé. On l'attend plutôt que
// de répondre « pas prêt » — la page est faite pour être ouverte seule.
const diveQuestions = require('./dive-questions.js');

// Ce que la page a besoin de savoir d'une question, et rien de plus : la
// LISTE des réponses, elle, se compte mais ne se transporte pas (certaines
// en ont onze mille).
function diveFiche(q, retirees) {
    return {
        id: q.id,
        famille: q.famille,
        type: q.src.type,
        texte: q.texte,
        connus: q.connus,
        exigeDouble: !!q.exigeDouble,
        normal: diveQuestions.jouable(q, 'normal'),
        difficile: diveQuestions.jouable(q, 'difficile'),
        // ⚠️ L'ÉTAT EFFECTIF ET LA RAISON, séparément. `normal`/`difficile`
        // disent où la question SORT ; `force` dit si c'est le compte des
        // réponses qui l'a décidé (absent) ou Adem (présent). La page a
        // besoin des deux : sans `force` elle ne saurait pas quoi afficher
        // comme sélectionné, ni proposer de revenir au compte.
        force: q.force || diveQuestions.FORCEES.get(q.id) || null,
        retiree: retirees.has(q.id),
        // Les écrites à la main voyagent entières : ce sont les seules qui
        // s'éditent, et leur liste tient en une ligne.
        main: q.src.type === 'main' ? (diveQuestions.MANUELLES[q.src.i] || null) : null,
        i: q.src.type === 'main' ? q.src.i : undefined,
    };
}

app.get('/api/dive/catalogue', async (req, res) => {
    try {
        if (!anilist.estPret()) await anilist.charger();
        if (!anilist.estPret()) {
            return res.status(503).json({ error: 'Socle AniList indisponible' });
        }
        const retirees = diveQuestions.RETIREES;
        const tout = diveQuestions.catalogue();
        res.json({
            questions: tout.map((q) => diveFiche(q, retirees)),
            retirees: [...retirees],
            manuelles: diveQuestions.MANUELLES,
            // ⚠️ L'ÉCHELLE VOYAGE, elle n'est pas recopiée dans la page :
            // ajouter un palier ici doit suffire à le voir apparaître dans
            // les menus de la page, avec ses mètres.
            paliers: DIVE_CONFIG.PALIERS,
            bonusListe: DIVE_CONFIG.BONUS_LISTE,
        });
    } catch (e) {
        console.error('Erreur catalogue Dive :', e);
        res.status(500).json({ error: 'Erreur serveur : ' + e.message });
    }
});

// ⚠️ LE COTEUR, ET C'EST LUI QUI REND LA PAGE UTILISABLE. Écrire une
// question à la main, c'est poser un palier de 1 à 6 sur chaque réponse ;
// à la main, sur quarante noms, c'est long et c'est faux. Cette route rend
// pour chaque nom le palier que le MOTEUR lui donnerait — plafond de
// notoriété compris — et le nom canonique du catalogue. L'auteur garde le
// dernier mot : il corrige ce qui lui déplaît, il ne part pas de rien.
app.post('/api/dive/coter', (req, res) => {
    if (!codeBackOffice(req, res)) return;
    if (!anilist.estPret()) return res.status(503).json({ error: 'Socle AniList pas encore chargé' });
    const noms = Array.isArray(req.body && req.body.noms) ? req.body.noms.slice(0, 200) : [];
    const base = anilist.base;
    const maxFav = (base.c[0] && base.c[0][4]) || 1;
    res.json({
        cotes: noms.map((brut) => {
            const texte = String(brut || '').trim();
            if (!texte) return { texte, trouve: false };
            const p = anilist.trouverPerso(texte);
            if (p) {
                const brutP = anilist.palierParFavoris(p.favoris, maxFav);
                return { texte, trouve: true, quoi: 'perso', nom: p.nom, favoris: p.favoris,
                         palier: Math.min(brutP, anilist.plafondSerie(p.series)) };
            }
            const o = anilist.trouverOeuvre(texte);
            if (o) {
                // ⚠️ UNE SUGGESTION, PAS LA VÉRITÉ DU MOTEUR. En partie, le
                // palier d'une œuvre est son rang DANS LA LISTE de la
                // question ; ici il n'y a pas de liste, on prend donc le
                // rang global. C'est l'auteur qui tranche, la page le dit.
                const total = anilist.oeuvres.length || 1;
                return { texte, trouve: true, quoi: 'oeuvre', nom: o.titre, favoris: o.popularite,
                         palier: Math.min(anilist.palierParRang(o.i, total), anilist.plafondOeuvre(o.i)) };
            }
            return { texte, trouve: false };
        }),
    });
});

app.post('/api/dive/questions', (req, res) => {
    // ⚠️ MÊME REFUS QUE LA PAGE, et il faut les deux : la page est bloquée
    // en production, mais la route, elle, resterait appelable à la main avec
    // le code. Elle écrirait sur un disque jeté au redémarrage suivant.
    if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({
            error: 'La curation ne s’enregistre qu’en local — le disque est jetable ici. '
                + 'Cure chez toi, puis commite dive-sur-mesure.json.',
        });
    }
    if (!codeBackOffice(req, res)) return;
    const corps = req.body || {};
    const retirees = Array.isArray(corps.retirees) ? corps.retirees : null;
    const manuelles = Array.isArray(corps.manuelles) ? corps.manuelles : null;
    if (!retirees || !manuelles) {
        return res.status(400).json({ error: 'Il faut `retirees` et `manuelles`.' });
    }
    // ⚠️ LES DIFFICULTÉS FORCÉES SONT FACULTATIVES, et il faut qu'elles le
    // restent : une page d'avant le 4 décembre 2026 n'en envoie pas, et son
    // enregistrement ne doit pas être refusé. Absentes, on ne touche pas à
    // celles qui existent — c'est `{}` qui veut dire « plus aucune ».
    const brutDiff = corps.difficultes;
    let difficultes = null;
    if (brutDiff !== undefined) {
        if (!brutDiff || typeof brutDiff !== 'object' || Array.isArray(brutDiff)) {
            return res.status(400).json({ error: '`difficultes` doit être un objet.' });
        }
        difficultes = {};
        for (const id of Object.keys(brutDiff)) {
            const v = brutDiff[id] === 'expert' ? 'difficile' : brutDiff[id];
            if (v !== 'normal' && v !== 'difficile') {
                return res.status(400).json({
                    error: `Difficulté invalide pour « ${id} » : « ${brutDiff[id]} ».`,
                });
            }
            difficultes[id] = v;
        }
    }
    // ⚠️ ON REFUSE UN ENREGISTREMENT VIDE. Une page qui part en erreur en
    // plein chargement enverrait une liste vide, et le fichier perdrait
    // tout ce qui est écrit à la main — sans filet, puisqu'il est le seul
    // endroit où ça vit. Vider volontairement se fait en retirant les
    // questions une par une, pas en envoyant rien.
    if (!manuelles.length) {
        return res.status(400).json({ error: 'Aucune question écrite à la main : refusé.' });
    }
    for (const m of manuelles) {
        if (!m || typeof m.texte !== 'string' || !m.texte.trim()) {
            return res.status(400).json({ error: 'Une question sans énoncé.' });
        }
        if (!['persos', 'oeuvres', 'industrie'].includes(m.famille)) {
            return res.status(400).json({ error: `Famille inconnue : ${m.famille}` });
        }
        if (m.difficulte !== undefined && m.difficulte !== null
            && m.difficulte !== 'normal' && m.difficulte !== 'difficile') {
            return res.status(400).json({ error: `Difficulté invalide pour « ${m.texte} ».` });
        }
        const reps = String(m.reponses || '').split(';').map((x) => x.trim()).filter(Boolean);
        if (!reps.length) {
            return res.status(400).json({ error: `Aucune réponse pour « ${m.texte} ».` });
        }
        for (const r of reps) {
            const c = r.lastIndexOf(':');
            // ⚠️ LA BORNE SUIT L'ÉCHELLE, elle n'est pas écrite à la main :
            // ajouter un palier dans DIVE_CONFIG.PALIERS doit suffire.
            const haut = DIVE_CONFIG.PALIERS.length - 1;
            const p = c < 0 ? NaN : +r.slice(c + 1);
            if (!(p >= 1 && p <= haut)) {
                return res.status(400).json({ error: `Palier invalide dans « ${r} » (1 à ${haut}).` });
            }
        }
    }
    try {
        // Ce qui n'est pas envoyé est conservé : voir plus haut.
        const gardees = {};
        diveQuestions.FORCEES.forEach((v, k) => { gardees[k] = v; });
        const fichier = {
            v: 1,
            at: new Date().toISOString().slice(0, 10),
            retirees: [...new Set(retirees.map(String))].sort(),
            // ⚠️ TRIÉES PAR CLÉ. Le fichier est versionné et se relit dans
            // des diffs : un ordre d'objet qui suit les aléas du JSON rendrait
            // chaque enregistrement illisible en revue.
            difficultes: Object.fromEntries(
                Object.entries(difficultes === null ? gardees : difficultes).sort(
                    (a, b) => a[0].localeCompare(b[0]))),
            // ⚠️ LA DIFFICULTÉ N'EST ÉCRITE QUE SI ELLE EST TRANCHÉE : une
            // question laissée au compte des réponses n'a pas de champ, et le
            // fichier reste identique pour toutes celles qu'on n'a pas touchées.
            // ⚠️ LES SUGGESTIONS IMPOSÉES SURVIVENT À LA PAGE : elle ne les
            // connaît pas et ne les renvoie pas. Sans ce report, le premier
            // enregistrement depuis `/saisie/dive` les effaçait en silence.
            // On les reprend de la question de même texte déjà en mémoire.
            manuelles: manuelles.map((m) => {
                const texte = String(m.texte).trim();
                const avant = diveQuestions.MANUELLES.find((x) => String(x.texte).trim() === texte);
                const sugg = Array.isArray(m.suggestions) ? m.suggestions
                    : (avant && Array.isArray(avant.suggestions) ? avant.suggestions : null);
                return Object.assign({
                    famille: m.famille,
                    texte,
                    reponses: String(m.reponses).trim(),
                }, m.difficulte ? { difficulte: m.difficulte } : {},
                   sugg && sugg.length ? { suggestions: sugg.map(String) } : {});
            }),
        };
        fs.writeFileSync(diveQuestions.FICHIER_SUR_MESURE,
                         JSON.stringify(fichier, null, 2) + '\n');
        // ⚠️ RELIRE TOUT DE SUITE : le catalogue est mémorisé, sans ça le
        // serveur continuerait de tirer celui d'avant jusqu'au redémarrage.
        const apres = anilist.estPret() ? diveQuestions.recharger()
            : { manuelles: fichier.manuelles.length, retirees: fichier.retirees.length,
                forcees: Object.keys(fichier.difficultes).length };
        console.log(`🌊 Catalogue Dive enregistré : ${apres.manuelles} à la main, `
            + `${apres.retirees} retirée(s), ${apres.forcees} difficulté(s) forcée(s).`);
        res.json({ success: true, ...apres });
    } catch (e) {
        console.error('Erreur écriture dive-sur-mesure.json :', e);
        res.status(500).json({ error: 'Écriture impossible : ' + e.message });
    }
});

app.post('/api/add-question', async (req, res) => {
    // Le corpus change : la banque en mémoire doit être relue
    invaliderBanque();
    const { question, answers, correctAnswer, serie, difficulty, proof_url, is_spoil } = req.body;

    if (!codeBackOffice(req, res)) return;

    try {
        const { data, error } = await supabase
            .from('questions')
            .insert([{
                question,
                answer1: answers[0],
                answer2: answers[1],
                answer3: answers[2],
                answer4: answers[3],
                answer5: answers[4],
                answer6: answers[5],
                coanswer: correctAnswer,
                serie,
                difficulty,
                proof_url: proof_url || null,
                is_spoil: is_spoil === true
            }]);

        if (error) throw error;

        res.json({ success: true, message: 'Question ajoutée !' });
    } catch (error) {
        console.error('Erreur ajout question:', error);
        res.status(500).json({ error: 'Erreur lors de l\'ajout' });
    }
});


// 🆕 Modifier une question
app.post('/api/update-question', async (req, res) => {
    // Le corpus change : la banque en mémoire doit être relue
    invaliderBanque();
    const { id, question, answers, correctAnswer, serie, difficulty, proof_url, is_spoil } = req.body;

    // Vérifier le code
    if (!codeBackOffice(req, res)) return;

    try {
        const { data, error } = await supabase
            .from('questions')
            .update({
                question,
                answer1: answers[0],
                answer2: answers[1],
                answer3: answers[2],
                answer4: answers[3],
                answer5: answers[4],
                answer6: answers[5],
                coanswer: correctAnswer,
                serie,
                difficulty,
                proof_url: proof_url || null,
                is_spoil: is_spoil === true
            })
            .eq('id', id);

        if (error) throw error;

        res.json({ success: true, message: 'Question modifiée !' });
    } catch (error) {
        console.error('Erreur modification question:', error);
        res.status(500).json({ error: 'Erreur lors de la modification' });
    }
});


// 🆕 Supprimer une question
app.post('/api/delete-question', async (req, res) => {
    const { id } = req.body;

    // Les DEUX portes, et avant toute chose : invaliderBanque() se trouvait
    // en tête de route, si bien qu'un appel non authentifié suffisait à vider
    // le cache des questions et à forcer une relecture complète de Supabase.
    if (!codeBackOffice(req, res)) return;
    if (!codeSuppression(req, res)) return;

    // Le corpus change : la banque en mémoire doit être relue
    invaliderBanque();

    try {
        const { data, error } = await supabase
            .from('questions')
            .delete()
            .eq('id', id);

        if (error) throw error;

        res.json({ success: true, message: 'Question supprimée !' });
    } catch (error) {
        console.error('Erreur suppression question:', error);
        res.status(500).json({ error: 'Erreur lors de la suppression' });
    }
});

// Récupérer toutes les questions (avec filtre optionnel)
app.get('/api/questions', async (req, res) => {

    if (!codeBackOffice(req, res)) return;

    try {
        // ⚠️ Paginé : sans cela la liste s'arrêtait à mille et le compteur
        // affichait « 1000 / 1000 » alors qu'il y en avait davantage. Voir
        // « toutesLesLignes » dans dbs.js.
        const data = await toutesLesLignes(() => supabase
            .from('questions')
            .select('*')
            .order('id', { ascending: false }));

        res.json({ success: true, questions: data });
    } catch (error) {
        console.error('Erreur récupération questions:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Récupérer la liste des séries uniques
app.get('/api/series', async (req, res) => {
    if (!codeBackOffice(req, res)) return;

    try {
        // ⚠️ PAGINÉ. Sans cela, cette route ne lisait que les mille premières
        // lignes — le plafond « max-rows » de PostgREST, qui ne lève aucune
        // erreur : on reçoit mille lignes et l'on croit avoir tout. La liste
        // des séries en était tirée, si bien qu'une série n'existant QUE dans
        // les questions au-delà de la millième n'apparaissait pas dans le
        // tiroir du back-office, alors que ses questions se trouvaient très
        // bien à la recherche. C'est arrivé à Kingdom.
        const data = await toutesLesLignes(() => supabase
            .from('questions')
            .select('serie'));

        // Extraire les séries uniques et trier
        const uniqueSeries = [...new Set(data.map(q => q.serie).filter(s => s))].sort();

        res.json({ success: true, series: uniqueSeries });
    } catch (error) {
        console.error('Erreur récupération séries:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});


// ════════════════════════════════════════════════════════════
// ✅❌ LA BANQUE DU MODE CHOICE — les vrai / faux
// ════════════════════════════════════════════════════════════
// Mêmes portes que le quiz (`codeBackOffice`), et la suppression exige
// le MÊME second mot de passe : une banque écrite à la main ne se
// retrouve pas davantage parce qu'elle tient en une ligne par entrée.
//
// ⚠️ Table séparée, et pas une colonne de plus sur `questions`. Le quiz
// tire SES questions par difficulté et par série depuis une banque qu'il
// garde en mémoire ; un vrai/faux glissé dedans serait sorti un jour par
// le Classique, qui l'afficherait avec six réponses dont cinq vides.
//
// ⚠️ La table peut ne pas exister : le fichier docs/choice-questions.sql
// s'exécute à la main. On ne tombe pas pour autant — `banqueAbsente()`
// reconnaît l'erreur de Postgres et l'onglet affiche une banque vide avec
// ce qu'il faut faire, plutôt qu'une erreur 500 sans explication.
// ⚠️ DEUX codes, et le premier est celui qu'on reçoit vraiment. Postgres
// dit `42P01` (« relation does not exist »), mais on ne parle pas à
// Postgres : on parle à PostgREST, qui répond `PGRST205` « Could not find
// the table 'public.choice_questions' in the schema cache ». Mesuré — la
// première version ne guettait que le code de Postgres et le message
// « does not exist », donc elle ratait le seul cas qu'elle devait
// attraper, et l'onglet rendait une erreur 500 muette.
const banqueAbsente = (error) => !!error && (
    error.code === 'PGRST205' || error.code === '42P01'
    || /choice_questions/.test(error.message || '')
       && /(not find|does not exist)/i.test(error.message || ''));

app.get('/api/choice-questions', async (req, res) => {
    if (!codeBackOffice(req, res)) return;

    try {
        // Paginé comme le quiz : voir `toutesLesLignes` dans dbs.js. Mille
        // vrai/faux, c'est un an de saisie — mais le quiz a franchi ce
        // plafond en silence, et six questions avaient disparu du jeu.
        const data = await toutesLesLignes(() => supabase
            .from('choice_questions')
            .select('*')
            .order('id', { ascending: false }));

        res.json({ success: true, questions: data });
    } catch (error) {
        if (banqueAbsente(error)) {
            return res.json({ success: true, questions: [], tableAbsente: true });
        }
        console.error('Erreur récupération vrai/faux:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ⚠️ Un énoncé se nettoie avant d'entrer : les espaces en trop se voient
// à l'écran, et surtout l'index unique les compte comme une différence —
// « Luffy… » et « Luffy… » auraient coexisté.
const enonceChoice = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

// Les SIX paliers du quiz, à l'identique. Un palier de moins ici et les
// deux banques ne se compareraient plus — ni à l'œil, ni dans le code.
const DIFFICULTES_CHOICE = ['veryeasy', 'easy', 'medium', 'hard', 'veryhard', 'extreme'];

const corpsChoice = (req) => {
    const question = enonceChoice(req.body.question);
    const serie = enonceChoice(req.body.serie);
    const difficulty = DIFFICULTES_CHOICE.includes(req.body.difficulty)
        ? req.body.difficulty : 'medium';
    return {
        question,
        // ⚠️ `=== true` et pas une valeur molle : un `"false"` venu d'un
        // formulaire est une chaîne non vide, donc vrai — et l'énoncé
        // serait entré avec la réponse inverse, sans rien pour le dire.
        reponse: req.body.reponse === true,
        serie,
        difficulty,
        is_spoil: req.body.is_spoil === true,
        proof_url: enonceChoice(req.body.proof_url) || null,
    };
};

app.post('/api/add-choice-question', async (req, res) => {
    if (!codeBackOffice(req, res)) return;

    const q = corpsChoice(req);
    if (!q.question || !q.serie) {
        return res.status(400).json({ error: 'Il faut un énoncé et une série.' });
    }

    // ⚠️ APRÈS la porte, jamais avant. Le quiz a payé cette erreur :
    // `invaliderBanque()` siégeait en tête de route, si bien qu'un appel
    // non authentifié suffisait à vider le cache et à forcer une relecture
    // complète de Supabase — un déni de service à une requête.
    invaliderBanqueVF();

    try {
        const { error } = await supabase.from('choice_questions').insert([q]);
        if (error) throw error;
        res.json({ success: true, message: 'Vrai/Faux ajouté !' });
    } catch (error) {
        if (banqueAbsente(error)) {
            return res.status(503).json({ error: 'La table n’existe pas encore — lance docs/choice-questions.sql dans Supabase.' });
        }
        // 23505 = l'index unique. Le dire franchement vaut mieux qu'une
        // erreur serveur : c'est une saisie en double, pas une panne.
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Cet énoncé existe déjà dans cette série.' });
        }
        console.error('Erreur ajout vrai/faux:', error);
        res.status(500).json({ error: 'Erreur lors de l’ajout' });
    }
});

app.post('/api/update-choice-question', async (req, res) => {
    if (!codeBackOffice(req, res)) return;

    const { id } = req.body;
    const q = corpsChoice(req);
    if (!id || !q.question || !q.serie) {
        return res.status(400).json({ error: 'Il faut un identifiant, un énoncé et une série.' });
    }

    invaliderBanqueVF();   // après la porte, comme à l'ajout

    try {
        const { error } = await supabase.from('choice_questions').update(q).eq('id', id);
        if (error) throw error;
        res.json({ success: true, message: 'Vrai/Faux modifié !' });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Cet énoncé existe déjà dans cette série.' });
        }
        console.error('Erreur modification vrai/faux:', error);
        res.status(500).json({ error: 'Erreur lors de la modification' });
    }
});

app.post('/api/delete-choice-question', async (req, res) => {
    // Les DEUX portes, et avant toute chose — comme pour le quiz.
    if (!codeBackOffice(req, res)) return;
    if (!codeSuppression(req, res)) return;

    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Identifiant manquant.' });

    invaliderBanqueVF();   // après LES DEUX portes

    try {
        const { error } = await supabase.from('choice_questions').delete().eq('id', id);
        if (error) throw error;
        res.json({ success: true, message: 'Vrai/Faux supprimé !' });
    } catch (error) {
        console.error('Erreur suppression vrai/faux:', error);
        res.status(500).json({ error: 'Erreur lors de la suppression' });
    }
});


// Le portail du back-office. Même règle que codeBackOffice, mais le champ
// s'appelle « code » ici : on ne compare qu'entre chaînes non vides.
app.post('/api/verify-question-code', (req, res) => {
    const attendu = process.env.QUESTION_ADMIN_CODE;
    const code = req.body && req.body.code;

    if (attendu && typeof code === 'string' && code && code === attendu) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false });
    }
});

// 🚨 Signalement d'une question par l'hôte (qualité de la base de questions)
app.post('/admin/report-question', async (req, res) => {
    try {
        const { questionId, questionText, difficulty, reason } = req.body;

        if (!questionText || !reason) {
            return res.status(400).json({ error: 'Données manquantes' });
        }

        const { data, error } = await supabase
            .from('reported_questions')
            .insert({
                question_id: questionId,
                question_text: questionText,
                difficulty: difficulty,
                reason: reason,
                reported_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) throw error;

        console.log('🚨 Question signalée:', questionText);
        res.json({ success: true, report: data });
    } catch (error) {
        console.error('❌ Erreur signalement question:', error);
        res.status(500).json({ error: error.message });
    }
});


// ============================================
// Socket.IO
// ============================================
const server = app.listen(PORT, () => {
    console.log(`
    ╔═══════════════════════════════════════╗
    ║    🎮 SHONENMASTER SERVER (v2) 🎮     ║
    ╠═══════════════════════════════════════╣
    ║  Port: ${PORT}                        ║
    ║  Status: ✅ Online                    ║
    ║  Mode: ${process.env.NODE_ENV || 'development'}
    ╚═══════════════════════════════════════╝
    `);

    // ⏳ Un interrupteur de mise au point qu on ne voit pas est un
    // interrupteur qu on oublie allume. Celui-ci paie l xp pleine a toute
    // partie, bonus de victoire en solo compris : il doit crier.
    // ⚠️ ET LES DEUX ETATS SE DISENT, depuis qu il est ouvert par defaut hors
    // production. Ne parler que du cas ouvert laissait le cas ferme muet —
    // c est-a-dire exactement la situation ou l on cherche pourquoi une
    // partie ne s est pas comptee.
    if (comptes.SANS_LIMITES) {
        console.log('⏳ Hors production — CINQ restrictions levees :');
        console.log('   duree minimale · seuil du bonus de victoire · joueur parti ·');
        console.log('   joueur deconnecte · seuils de l accueil (' + MIN_JOUEURS_COMPTEUR + '/' + MIN_JOUEURS_LISTE + ').');
        console.log('   Liste et raisons : docs/restrictions-levees.md');
        console.log('   `XP_SANS_LIMITES=0` les remet toutes.');
    } else if (process.env.NODE_ENV !== 'production') {
        console.log('⏱️ XP_SANS_LIMITES=0 — planchers de duree et de joueurs EN PLACE.');
        console.log('   Une partie trop courte ne comptera ni xp, ni victoire, ni « +1 partie ».');
    }

    // 🧪 L historique. Les DEUX etats se disent, pour la meme raison que
    // ci-dessus : « ma partie n apparait pas dans /admin » doit avoir sa
    // reponse ici, et pas au bout d une demi-heure de recherche.
    if (SANS_HISTORIQUE) {
        console.log('🧪 Hors production — les parties NE SONT PAS enregistrees en base.');
        console.log('   La base est celle de la PRODUCTION : les parties d essai la polluaient.');
        console.log('   `HISTORIQUE_LOCAL=1` les y remet (test:panneau en a besoin).');
    } else if (process.env.NODE_ENV !== 'production') {
        console.log('🧪 HISTORIQUE_LOCAL=1 — les parties d essai ENTRENT dans la base de production.');
    }

    // 💎 LA BOUTIQUE, AU DEMARRAGE. `titres.js` ne lève pas quand un titre en
    // vente n'a reçu aucune rareté — il est chargé par le navigateur, où un
    // `throw` donnerait une page blanche aux joueurs. Il laisse donc le titre
    // à `prix: null`, et la boutique le masque, ce qui est l'état sain.
    //
    // ⚠️ Mais « masqué » est exactement le symptôme qu'on ne remarque pas :
    // un titre absent d'une grille de soixante-cinq ne se voit pas. C'est
    // donc ici, une fois, que ça se dit tout haut.
    if (titres.TITRES_SANS_RARETE.length) {
        console.log('💎 Boutique — ' + titres.TITRES_SANS_RARETE.length
            + ' titre(s) en vente SANS rareté, donc invisibles : '
            + titres.TITRES_SANS_RARETE.join(', '));
        console.log('   Les ranger dans `RARETE_DES_TITRES` (src/script/titres.js).');
    }
    if (titres.RARETES_INCONNUES.length) {
        console.log('💎 Boutique — identifiant(s) inconnu(s) dans `RARETE_DES_TITRES` : '
            + titres.RARETES_INCONNUES.join(', '));
    }

    loadRecentGamesFromDb();
    db.getAllQuestions().catch(() => { /* elle se chargera à la première partie */ });

});



// ============================================
// 💣 BOMBANIME - Fonctions de jeu
// ============================================

// ⌨️ LA FORME SOUPLE D'UN NOM — majuscules, sans accents, sans espaces ni
// apostrophes ni tirets ni points.
//
// ⚠️ ELLE NE SERT QU'À RECONNAÎTRE ce qu'un joueur a tapé. Jamais à stocker,
// jamais à bloquer : le nom retenu est toujours celui de la liste.
//
// ⚠️ ET ELLE NE RETIRE PAS TOUTE LA PONCTUATION, ce qui serait plus simple à
// écrire et faux. Mesuré sur les 8 920 noms des 21 séries : retirer AUSSI
// « + », « % », « & » et « ! » fusionne « BLOOD + » avec « BLOOD » — deux
// œuvres distinctes, toutes deux dans la liste du Manganime à côté de
// « BLOOD C », et qu'aucun groupe de variantes ne rapproche. Même piège pour
// « ICHIGO 100 » / « ICHIGO 100% », « BLAME » / « BLAME! » et « YOTSUBA » /
// « YOTSUBA& ». Ces signes-là PORTENT le titre, ils ne le décorent pas.
//
// Avec le jeu de signes retenu : 102 collisions, et les 102 sont la même
// entité écrite deux fois — « SON GOKU » / « SONGOKU », « MONKEY D. LUFFY » /
// « MONKEY D LUFFY », « KUROKO'S BASKET » / « KUROKOS BASKET ». Toutes sont
// déjà réunies par un groupe de variantes, donc répondre l'une bloque l'autre.
function formeSouple(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toUpperCase().replace(/[\s'’\-.]/g, '');
}

// ⌨️⌨️ UNE LETTRE DE TOLÉRANCE — « zorro » vaut « zoro »
// ════════════════════════════════════════════════════════════════════
//
// Une lettre fausse, une en moins ou une en plus, À CONDITION qu'un SEUL
// personnage soit à cette distance. Mesuré sur les 8 975 entrées des 21
// filtres : 85 % des fautes de frappe sont rattrapées.
//
// ⚠️ ET UNE FAUTE NE PEUT JAMAIS CRÉDITER LE MAUVAIS PERSONNAGE QUAND LE
// BON EST DANS LA LISTE. C'est la propriété qui tient tout le reste : si
// vous visiez ZORO, ZORO est forcément parmi les candidats de votre
// faute — donc soit il est seul et c'est le bon, soit ils sont deux et
// l'on refuse. Il n'y a pas de troisième cas.
//
// ⚠️ LE PLANCHER DE CINQ LETTRES PORTE SUR CE QUI EST TAPÉ, PAS SUR LE
// NOM VISÉ, et c'est la seule lecture qui tienne. Les trois ont été
// mesurées, avec deux pierres de touche :
//   • « zorro » pour ZORO  — 5 tapé, 4 visé : le cas fondateur ;
//   • « yoji » pour TOJI   — 4 et 4 : le cas à refuser, parce que YUJI
//     est à une lettre et que c'est lui qu'on créditerait.
// Un plancher sur le nom VISÉ, ou sur les DEUX, refuse « zorro ». Seul
// le plancher sur la SAISIE garde l'un et écarte l'autre.
//
// ⚠️ POURQUOI UN PLANCHER TOUT COURT : les noms courts ont trop de
// voisins. Rattrapage mesuré par longueur, sans plancher — 76,6 % à
// trois lettres, 84,6 % à quatre, puis 91,7 / 96,6 / 98,4 / 99,4 %. Et
// surtout, les dégâts suivent la même courbe. Le prix est connu et
// assumé : 1 103 noms sur 8 855 font quatre lettres ou moins (12,5 %),
// et ce sont les plus tapés — GOKU, ZORO, NAMI, DEKU, EREN, GON, ASTA,
// GUTS. Sur ceux-là il faut écrire juste.
//
// ⚠️ TOUT SE JOUE ICI, JAMAIS CÔTÉ CLIENT : le client enverrait ce qu'il
// veut, et `usedNames` se désynchroniserait d'un joueur à l'autre.
//
// ℹ️ L'ordre des trois étages ne bouge pas : exact, puis forme souple,
// puis tolérance. Une correspondance exacte doit toujours gagner.
//
// 🎛️ ET LE TROISIÈME ÉTAGE SE RÈGLE — `bombanime.correcteur`, oui par
// défaut, route `/admin/bombanime/set-correcteur`. Éteint, cette fonction
// n'est simplement pas appelée ; les deux premiers étages ne bougent pas,
// parce que la forme souple n'est pas une tolérance mais le MÊME nom écrit
// sans ses points. Tout ce qui est mesuré ci-dessus décrit donc l'état
// ALLUMÉ, celui de toujours.
const BOMB_PLANCHER_TOLERANCE = 5;

// Deux formes souples à EXACTEMENT une lettre d'écart (jamais zéro :
// l'identité est déjà traitée par les deux étages du dessus).
function bombUneLettreDEcart(a, b) {
    if (a === b) return false;
    const court = a.length <= b.length ? a : b;
    const long = a.length <= b.length ? b : a;
    if (long.length - court.length > 1) return false;

    if (long.length === court.length) {
        let faux = 0;
        for (let i = 0; i < long.length; i++) {
            if (long[i] !== court[i] && ++faux > 1) return false;
        }
        return faux === 1;
    }
    // Une lettre en plus dans `long` : le reste doit se superposer.
    let i = 0, j = 0, saut = 0;
    while (i < long.length && j < court.length) {
        if (long[i] === court[j]) { i++; j++; continue; }
        if (++saut > 1) return false;
        i++;
    }
    return true;
}

// ⚠️ « LE MÊME PERSONNAGE » SE DEMANDE À `getAllNamesToBlock`, et non à une
// règle écrite ici. C'est elle qui décide, au moment où un nom est validé,
// ce que ce nom condamne — les alias déclarés et la règle du mot entier.
// Si la tolérance employait sa propre notion, « LUFFY » et « MONKEY D
// LUFFY » se bloqueraient l'un l'autre comme deux candidats rivaux alors
// que le jeu les tient pour un seul type, et « zorro » deviendrait ambigu
// pour rien.
// ⚠️ Les DEUX SENS sont testés : `SEULEMENT_EXACT` rend la relation
// asymétrique (« SHENRON » ne condamne pas les dix dragons, mais « OMEGA
// SHENRON » contient bien « SHENRON »).
function bombMemePersonnage(a, b, characters, serie) {
    if (a === b) return true;
    if (getAllNamesToBlock(a, characters, serie).some(x => x.toUpperCase() === b)) return true;
    return getAllNamesToBlock(b, characters, serie).some(x => x.toUpperCase() === a);
}

// Toutes les formes souples de TOUTE la banque, pour le garde-fou
// ci-dessous. Construite à la première demande : `BOMBANIME_CHARACTERS`
// est lue en synchrone au chargement du module, donc elle est complète.
let BOMB_TOUTES_FORMES = null;
function bombToutesLesFormes() {
    if (BOMB_TOUTES_FORMES) return BOMB_TOUTES_FORMES;
    const m = new Map();
    for (const liste of Object.values(BOMBANIME_CHARACTERS)) {
        for (const n of liste) {
            const f = formeSouple(n);
            if (!m.has(f)) m.set(f, n.toUpperCase());
        }
    }
    BOMB_TOUTES_FORMES = m;
    return m;
}

// Rend le nom de la liste, ou `null`.
function bombCorrigerUneLettre(saisiSouple, characters, serie) {
    if (saisiSouple.length < BOMB_PLANCHER_TOLERANCE) return null;

    // ⚠️ ON BALAIE TOUTE LA LISTE, NOMS DÉJÀ PRIS COMPRIS. L'ambiguïté est
    // une propriété de la SÉRIE, pas de ce qu'il en reste : à ne compter
    // que les noms libres, « zorro » cesserait d'être ambigu au fil de la
    // manche et se mettrait à désigner ce qui traîne. Si le gagnant est
    // déjà cité, le garde de `usedNames`, plus bas, répond « déjà cité » —
    // ce qui est la vérité.
    const proches = [];
    for (const c of characters) {
        const f = formeSouple(c);
        if (Math.abs(f.length - saisiSouple.length) > 1) continue;
        if (bombUneLettreDEcart(f, saisiSouple)) proches.push(c.toUpperCase());
    }
    if (!proches.length) return null;

    const persos = [];
    for (const n of proches) {
        if (!persos.some(p => bombMemePersonnage(p, n, characters, serie))) persos.push(n);
    }
    if (persos.length !== 1) return null;

    // ⚠️ ON NE CORRIGE JAMAIS UN MOT QUI EST DÉJÀ JUSTE. Si la saisie est
    // le nom exact d'un personnage qu'on connaît AILLEURS dans la banque,
    // le joueur ne s'est pas trompé de frappe : il s'est trompé de série,
    // ou il pense à quelqu'un que ce filtre n'a pas. Le créditer d'un
    // voisin, c'est lui consommer un personnage qu'il n'a pas choisi.
    // Mesuré : ce seul garde fait tomber ce cas de 1,20 % à 0,02 %, pour
    // 0,13 point de rattrapage. Il règle « RAICHU » crédité RAICHI dans le
    // filtre Dragon Ball, et « HAKU » crédité KAKU dans One Piece.
    const ailleurs = bombToutesLesFormes().get(saisiSouple);
    if (ailleurs && !bombMemePersonnage(ailleurs, persos[0], characters, serie)) return null;

    return persos[0];
}

function estManganime(serie) {
    return (BOMB_THEME_MAPPING[serie] || serie) === 'Manganime';
}

// 🔒 CE QUE CONDAMNE UN NOM VALIDÉ — ses alias, et dans le Manganime, son ŒUVRE.
//
// ⚠️ CITER UNE ŒUVRE BLOQUE TOUS SES NOMS, ceux de ta liste compris : taper
// « Hataraku Maou-sama » puis « The Devil is a Part-Timer », c'est la même
// œuvre deux fois. D'où, dans `usedNames`, un JETON par œuvre (`§AL…`) en
// plus des noms de la liste — les titres AniList sont trop nombreux pour être
// écrits un à un, c'est le jeton que `validateBombanimeCharacter` regarde.
//
// ⚠️ Et la fermeture se fait dans LES DEUX SENS : une entrée de ta liste
// bloque son groupe, chaque membre du groupe bloque son œuvre, et l'œuvre
// bloque les autres entrées qui la désignent (« ASSASSINATION CLASSROOM »
// emporte « ANSATSU KYOSHITSU » même si aucun groupe ne les liait).
// Hors Manganime : `getAllNamesToBlock`, exactement comme avant.
function bombNomsABloquer(nom, characters, serie, oeuvre) {
    const noms = new Set(getAllNamesToBlock(nom, characters, serie).map(x => x.toUpperCase()));
    if (!estManganime(serie) || !bombAnilist.estPret()) return [...noms];
    noms.add(String(nom).toUpperCase());
    const oeuvres = new Set();
    if (oeuvre !== undefined && oeuvre !== null) oeuvres.add(oeuvre);
    const aVoir = [...noms];
    while (aVoir.length) {
        const n = aVoir.pop();
        const w = bombAnilist.oeuvreDuManuel(n);
        if (w !== null) oeuvres.add(w);
        for (const w2 of [...oeuvres]) {
            for (const e of bombAnilist.manuelsDe(w2)) {
                if (noms.has(e)) continue;
                for (const x of getAllNamesToBlock(e, characters, serie)) {
                    const u = x.toUpperCase();
                    if (!noms.has(u)) { noms.add(u); aVoir.push(u); }
                }
                if (!noms.has(e)) { noms.add(e); aVoir.push(e); }
            }
        }
    }
    for (const w of oeuvres) noms.add(bombAnilist.jeton(w));
    return [...noms];
}

// Valider un nom de personnage
// 🔤 SHIRITORI — premiere et derniere LETTRE d un nom : accents retires,
// chiffres, espaces et ponctuation ignores (« C17 » finit par C).
function lettresSeules(n) {
    return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
}
function premiereLettre(n) { return lettresSeules(n)[0] || null; }
function derniereLettre(n) { const s = lettresSeules(n); return s[s.length - 1] || null; }
// ⚠️ PAS DE LETTRE IMPOSSIBLE : une lettre n est imposee que s il reste au
// moins UN perso de la serie qui commence par elle et n est pas encore bloque.
// Une lettre rare (X, Z…) reste donc imposee — c est de la strategie —, et
// seule une lettre SANS AUCUNE reponse redevient libre.
function lettreJouable(gameState, l) {
    const noms = BOMBANIME_CHARACTERS[gameState.bombanime.serie] || [];
    const pris = gameState.bombanime.usedNames;
    return noms.some(c => premiereLettre(c) === l && !pris.has(c.toUpperCase()));
}
// La lettre que le PROCHAIN joueur devra suivre. A appeler APRES avoir bloque
// le nom cite : ses variantes ne doivent pas compter comme jouables.
function prochaineLettreShiritori(gameState, nom) {
    if (!gameState.bombanime.shiritori) return null;
    const l = derniereLettre(nom);
    return l && lettreJouable(gameState, l) ? l : null;
}
function lettreImposeeDe(gameState) {
    return gameState.bombanime.shiritori ? gameState.bombanime.lettreImposee : null;
}

function validateBombanimeCharacter(gameState, name, serie) {
    if (!name || !serie) return { valid: false, reason: 'invalid_input' };
    // 🔤 Shiritori : verifie sur le nom RETENU (celui qu on affiche), pas sur
    // la frappe — la correction d une lettre ne change pas la premiere.
    const lettre = lettreImposeeDe(gameState);
    
    const characters = BOMBANIME_CHARACTERS[serie];
    if (!characters) return { valid: false, reason: 'serie_not_found' };
    
    const saisi = name.trim().toUpperCase();

    // ⌨️ LA PONCTUATION ET LES ESPACES NE COMPTENT PAS : « spyxfamily » vaut
    // « Spy x Family », « monkeydluffy » vaut « Monkey D. Luffy », et
    // « lancargot » vaut « Lançargot ».
    //
    // ⚠️ L'EXACT D'ABORD, LE SOUPLE ENSUITE, et l'ordre n'est pas un détail :
    // une correspondance exacte doit toujours gagner, sinon un nom se ferait
    // rattacher à un voisin dont la forme souple est la même.
    //
    // ⚠️ ET LA TOLÉRANCE EN TROISIÈME, jamais avant. Elle ne se déclenche
    // que si les deux premiers étages n'ont rien trouvé — une saisie juste
    // n'est donc jamais « corrigée », et le bot, qui propose des noms de la
    // liste, sort toujours au premier `find`.
    //
    // ⚠️ ET SEUL LE TROISIÈME ÉTAGE EST RÉGLABLE. Correcteur éteint, la
    // ponctuation et les espaces ne comptent toujours pas : « monkeydluffy »
    // reste bon. Ce n'est pas une tolérance mais une NORMALISATION — le nom
    // tapé est le même nom, et exiger les points de « Monkey D. Luffy »
    // reviendrait à faire deviner une graphie, pas un personnage.
    const souple = formeSouple(saisi);
    const correcteurOn = gameState.bombanime.correcteur !== false;
    const manuel = characters.find(c => c.toUpperCase() === saisi)
        || characters.find(c => formeSouple(c) === souple);

    // 🎬 LE SECOND ÉTAGE DU MANGANIME — les titres AniList (bomb-anilist.js).
    // ⚠️ APRÈS la liste manuelle, et AVANT la tolérance : une saisie qui est
    // le titre exact d'une œuvre n'est pas une faute de frappe, et la
    // « corriger » vers un voisin de la liste lui volerait son œuvre — c'est
    // le garde « ailleurs » de `bombCorrigerUneLettre`, appliqué à AniList.
    // ⚠️ RIEN DE FLOU À CET ÉTAGE : la clé ne fait que réécrire le même titre
    // (casse, ponctuation, ou→o). La faute d'une lettre vient en DERNIER.
    const parOeuvre = (w, texte) => {
        // Ce qu'on affiche est ce qu'il a TAPÉ, et c'est aussi ce qui
        // nourrit son alphabet : afficher le titre anglais d'AniList lui
        // donnerait les lettres de « The Devil is a Part-Timer! » pour avoir
        // tapé « Maou ». ⚠️ Mais le blocage, lui, se fait par l'ŒUVRE —
        // `bombNomsABloquer`, avec son jeton et tes entrées.
        const affiche = texte.replace(/\s+/g, ' ').slice(0, 60);
        if (lettre && premiereLettre(affiche) !== lettre) return { valid: false, reason: 'wrong_letter' };
        const pris = gameState.bombanime.usedNames;
        if (pris.has(bombAnilist.jeton(w)) || pris.has(affiche)
            || bombAnilist.manuelsDe(w).some(e => pris.has(e))) {
            return { valid: false, reason: 'already_used' };
        }
        return { valid: true, normalizedName: affiche, oeuvre: w };
    };
    if (!manuel && estManganime(serie)) {
        const w = bombAnilist.chercher(saisi);
        if (w !== null) return parOeuvre(w, saisi);
    }

    const canonique = manuel
        || (correcteurOn ? bombCorrigerUneLettre(souple, characters, serie) : null);

    // La même tolérance d'une lettre sur les titres AniList, après tout le
    // reste. Rien si la liste a elle-même des voisins (elle vient de refuser,
    // donc c'est ambigu) ou si le mot est juste ailleurs dans la banque.
    if (!canonique && correcteurOn && estManganime(serie)
        && !bombToutesLesFormes().has(souple)
        && !characters.some(c => bombUneLettreDEcart(formeSouple(c), souple))) {
        const c = bombAnilist.corriger(saisi);
        if (c) return parOeuvre(c.oeuvre, c.titre);
    }

    if (!canonique) return { valid: false, reason: 'character_not_found' };

    // ⚠️ ON RETIENT LE NOM DE LA LISTE, JAMAIS CE QUE LE JOUEUR A TAPÉ. Ce nom
    // repart dans `getAllNamesToBlock`, qui travaille par MOT COMPLET sur la
    // liste : « SPYXFAMILY » n'y figurant pas, il ne bloquerait plus rien.
    // Il sert aussi de clé à `usedNames` et c'est lui qu'on affiche — « Spy x
    // Family » plutôt que la graphie tassée de celui qui a répondu vite.
    const normalizedName = canonique.toUpperCase();

    if (lettre && premiereLettre(normalizedName) !== lettre) return { valid: false, reason: 'wrong_letter' };

    // Vérifier si le nom a déjà été utilisé
    if (gameState.bombanime.usedNames.has(normalizedName)) {
        return { valid: false, reason: 'already_used' };
    }

    return { valid: true, normalizedName };
}

// Extraire toutes les lettres uniques d'un nom (A-Z seulement)
function getAllLetters(name) {
    if (!name) return [];
    const normalized = name.trim().toUpperCase();
    const letters = new Set();
    for (const char of normalized) {
        if (/^[A-Z]$/.test(char)) {
            letters.add(char);
        }
    }
    return Array.from(letters);
}

// Vérifier si un joueur a complété l'alphabet
// ⚠️ L ALPHABET NE FAIT PLUS VINGT-SIX LETTRES, MAIS VINGT ET UNE.
//
// Il fallait les vingt-six, et il ne se complétait donc presque jamais : la
// récompense existait sans que personne ne la voie. Vingt et une lettres sont
// tirées au sort à chaque manche — et ce sont CES lettres-là qu il faut, pas
// un compte.
//
// ⚠️ D où un test par APPARTENANCE et non par taille. Un joueur collecte
// toutes les lettres qu il emploie, y compris les cinq écartées ; compter
// `alphabet.size >= 21` aurait donc pu se déclencher sans qu une seule des
// lettres demandées soit trouvée.
//
// ℹ️ Vingt et une tombe juste : la grille fait trois colonnes, donc sept
// lignes pleines, et la rangée orpheline du bas (Y-Z) disparaît.
function lettresDeLaManche(gameState) {
    const l = gameState.bombanime.lettresAlphabet;
    return (l && l.length) ? l : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
}

// ⚠️ LES LETTRES DEMANDÉES DÉPENDENT DE LA SÉRIE, et il le faut absolument.
//
// Une liste fixe — même amputée de Q, X et W — rendait l alphabet IMPOSSIBLE
// dans trois filtres, mesure faite sur bombdata.json :
//   • Demon Slayer ne contient ni L, ni P, ni V dans aucun de ses 155 noms.
//     Le tirage ne jetant que deux lettres, son alphabet ne pouvait JAMAIS
//     se compléter. Cent pour cent des manches.
//   • Naruto (468 noms) et Gintama (207) n ont aucun V : 91 % des manches.
// La récompense existait donc sans qu aucun joueur de ces filtres ne puisse
// jamais la toucher, et rien à l écran ne le disait.
//
// On part donc des noms de LA SÉRIE JOUÉE : les lettres présentes dans au
// moins LETTRES_MIN_NOMS d entre eux, les plus fréquentes d abord, au plus
// LETTRES_ALPHABET.
//
// ⚠️ Le seuil de trois noms n est pas de la coquetterie. Une lettre présente
// dans UN seul nom est théoriquement atteignable et concrètement non : il
// faudrait tomber sur ce nom précis. Death Note a un F unique, Demon Slayer
// aussi — les laisser aurait juste déplacé l impossibilité au lieu de la
// lever.
//
// ⚠️ LE NOMBRE, LUI, EST LE MÊME PARTOUT — vingt. Ce sont les LETTRES qui
// changent d une série à l autre, pas leur compte : un joueur de Demon Slayer
// et un joueur de Pokémon ont la même grille à remplir, avec des lettres que
// chacun peut trouver chez lui. Laisser le nombre varier aurait rendu la
// récompense plus facile dans les séries riches, ce qui est l inverse du but.
//
// Conséquence assumée : le tirage n est plus aléatoire, c est le classement
// par fréquence. Deux manches de la même série demandent les mêmes lettres.
const LETTRES_PAR_SERIE = {};
{
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    for (const [serie, noms] of Object.entries(BOMBANIME_CHARACTERS)) {
        if (!Array.isArray(noms)) continue;
        const compte = {};
        L.forEach(x => { compte[x] = 0; });
        for (const nom of noms) {
            // Un nom ne compte qu UNE fois par lettre : « NARUTO UZUMAKI »
            // ne rend pas le U trois fois plus facile à trouver.
            new Set(String(nom).toUpperCase().replace(/[^A-Z]/g, ''))
                .forEach(x => { if (compte[x] !== undefined) compte[x]++; });
        }
        LETTRES_PAR_SERIE[serie] = L
            .filter(x => compte[x] >= BOMBANIME_CONFIG.LETTRES_MIN_NOMS)
            .sort((a, b) => compte[b] - compte[a])
            .slice(0, BOMBANIME_CONFIG.LETTRES_ALPHABET)
            // Remises dans l ordre : la grille se lit de A à Z, pas par
            // fréquence — sinon on cherche ses lettres au lieu de les voir.
            .sort();
    }
    // ⚠️ On DIT tout haut si une série n atteint pas le compte. Le jour où
    // une série est ajoutée avec trop peu de noms, son alphabet redeviendrait
    // incomplétable — exactement le défaut qu on vient de corriger, et que
    // rien à l écran ne signale. Il faudrait alors baisser LETTRES_ALPHABET.
    const pauvres = Object.entries(LETTRES_PAR_SERIE)
        .filter(([, l]) => l.length < BOMBANIME_CONFIG.LETTRES_ALPHABET);
    if (pauvres.length) {
        console.warn('⚠️ BombAnime : ' + pauvres.length + ' série(s) ne fournissent pas '
            + BOMBANIME_CONFIG.LETTRES_ALPHABET + ' lettres — '
            + pauvres.map(([s, l]) => s + ' (' + l.length + ')').join(', ')
            + '. Leur alphabet ne pourra PAS se compléter : baisser LETTRES_ALPHABET.');
    }
}

function tirerLettresAlphabet(serie) {
    const l = LETTRES_PAR_SERIE[serie];
    // Série inconnue : on retombe sur les vingt-six. Jamais bloquant pour le
    // jeu — seule la récompense devient hors d atteinte, comme avant.
    return (l && l.length) ? l.slice() : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
}

function checkAlphabetComplete(gameState, playerId) {
    const alphabet = gameState.bombanime.playerAlphabets.get(playerId);
    if (!alphabet) return false;
    return lettresDeLaManche(gameState).every(l => alphabet.has(l));
}

// ============================================
// 🎯 BOMBANIME - Système de Défis
// ============================================

// Lettres communes (exclut Q, X, W, Z pour le défi 3 persos)
const COMMON_LETTERS = 'ABCDEFGHIJKLMNOPRSTUY'.split('');
const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// ⚠️ LES LETTRES DE DÉFI DÉPENDENT DE LA SÉRIE, exactement comme l alphabet.
//
// Elles étaient tirées dans deux listes FIXES — COMMON_LETTERS et ALL_LETTERS —
// sans jamais regarder ce que la série jouée contient. Et c est plus sévère
// que pour l alphabet : un défi porte sur la PREMIÈRE lettre d un nom, pas sur
// une lettre contenue dedans. Beaucoup moins de noms répondent.
//
// Mesure sur bombdata.json, part des manches où AU MOINS UN des deux défis est
// impossible : Death Note 69 %, ChainsawMan 64 %, Demon Slayer 58 %, et 19 %
// en moyenne sur les vingt et une séries. Un joueur voyait donc régulièrement
// une consigne qu aucun nom de la série ne pouvait satisfaire, sans rien pour
// le lui dire.
//
// ⚠️ La règle : la lettre doit offrir au moins CIBLE noms — trois pour le défi
// des trois persos, un pour l autre. C est le strict nécessaire pour que la
// consigne soit tenable.
//
// ℹ️ La marge est à zéro, donc un défi peut tomber sur une lettre qui n a
// QUE ses trois noms : possible, mais il faut les trouver tous les trois. La
// monter à 2 adoucirait sans coûter grand-chose — la série la plus pauvre
// offrirait encore huit lettres au lieu de neuf. Le bouton est ici si le défi
// se révèle trop sec en jeu.
const DEFI_MARGE = 0;

function debutsDeSerie(serie) {
    const noms = BOMBANIME_CHARACTERS[serie] || [];
    const compte = {};
    ALL_LETTERS.forEach(x => { compte[x] = 0; });
    for (const nom of noms) {
        const p = String(nom).toUpperCase().replace(/[^A-Z]/g, '').charAt(0);
        if (compte[p] !== undefined) compte[p]++;
    }
    return compte;
}

// Les lettres par lesquelles la série fait commencer assez de noms.
// `repli` sert si la série est inconnue ou trop pauvre : on ne renvoie jamais
// de liste vide, sans quoi le tirage rendrait `undefined` et la consigne
// afficherait « 3 persos en undefined ».
function lettresPourDefi(serie, cible, repli) {
    const c = debutsDeSerie(serie);
    const ok = ALL_LETTERS.filter(x => c[x] >= cible + DEFI_MARGE);
    if (ok.length) return ok;
    const large = ALL_LETTERS.filter(x => c[x] >= cible);
    return large.length ? large : repli;
}

// Générer les 2 défis BombAnime pour une partie
function generateBombanimeChallenges(serie) {
    const challenges = [];

    // Défi 1: 3 personnages commençant par lettre X
    const pool3 = lettresPourDefi(serie, 3, COMMON_LETTERS);
    const letter3 = pool3[Math.floor(Math.random() * pool3.length)];
    challenges.push({
        id: 'three_letters',
        type: 'three_letters',
        letter: letter3,
        target: 3,
        reward: 'extraLife',
        name: `3 persos en "${letter3}"`,
        description: `Donnez 3 personnages commençant par "${letter3}"`
    });
    
    // Défi 2: 1 personnage commençant par lettre Y
    //
    // ⚠️ La lettre du défi 1 est RETIRÉE du tirage, elle n est pas re-tirée en
    // boucle. L ancienne version bouclait tant qu elle retombait dessus : sur
    // les listes fixes de vingt-six lettres ça finissait toujours, sur un
    // vivier réduit à quelques lettres ça pouvait tourner longtemps — et sur
    // un vivier d une seule lettre, indéfiniment.
    const pool1brut = lettresPourDefi(serie, 1, ALL_LETTERS);
    const pool1 = pool1brut.filter(x => x !== letter3);
    // Une série qui n offrirait qu une lettre : on garde la même plutôt que
    // de ne pas poser de second défi.
    const source1 = pool1.length ? pool1 : pool1brut;
    const letter1 = source1[Math.floor(Math.random() * source1.length)];

    challenges.push({
        id: 'one_letter',
        type: 'one_letter',
        letter: letter1,
        target: 1,
        reward: 'freeCharacter',
        name: `1 perso en "${letter1}"`,
        description: `Donnez 1 personnage commençant par "${letter1}"`
    });

    // Défi 3 : dix bonnes réponses d affilée.
    //
    // ⚠️ D AFFILÉE, donc remis à zéro dès qu on rate — c est ce qui le
    // distingue d un simple compteur. La remise à zéro se fait là où un tour
    // se perd, pas ici.
    challenges.push({
        id: 'streak',
        type: 'streak',
        letter: null,
        target: BOMBANIME_CONFIG.DEFI_SERIE,
        reward: 'freeCharacter',
        name: `${BOMBANIME_CONFIG.DEFI_SERIE} bonnes réponses d'affilée`,
        description: `Donnez ${BOMBANIME_CONFIG.DEFI_SERIE} personnages de suite sans vous tromper`
    });

    // Défi 4 : un nom long.
    //
    // ⚠️ On compte les LETTRES, pas les caractères : « SON GOKU » fait sept
    // lettres et huit signes. Compter les espaces rendrait les noms composés
    // artificiellement plus longs, alors qu ils sont plus faciles à trouver.
    //
    // Mesuré : au seuil de sept, la série la plus pauvre (Fma) offre encore
    // trente-deux noms. Aucune série n est en difficulté.
    challenges.push({
        id: 'long_name',
        type: 'long_name',
        letter: null,
        target: 1,
        min: BOMBANIME_CONFIG.DEFI_LONGUEUR,
        reward: 'freeCharacter',
        name: `1 perso de plus de ${BOMBANIME_CONFIG.DEFI_LONGUEUR} lettres`,
        description: `Donnez un personnage dont le nom fait plus de ${BOMBANIME_CONFIG.DEFI_LONGUEUR} lettres`
    });

    // Défi 5 : le perso caché.
    //
    // ⚠️ Il ne se valide PAS dans `checkBombanimeChallenges` — son type n y
    // est pas traité, donc il y est ignoré. C est `verifierPersoCache` qui le
    // marque, et lui seul.
    //
    // ⚠️ Et il lui fallait une carte, sinon la vie gagnée était INDÉPENSABLE :
    // elle entrait bien dans l inventaire, mais les boutons appartiennent aux
    // défis — sans défi, aucun bouton, donc un bonus qu on ne pouvait pas
    // utiliser. C est la différence avec l alphabet, qui ajoute une vie
    // directement et la gâche quand on est au maximum.
    challenges.push({
        id: 'secret',
        type: 'secret',
        letter: null,
        target: 1,
        reward: 'extraLife',
        name: 'Secret guess',
        description: 'Trouvez le personnage caché de la manche'
    });

    console.log(`🎯 Défis BombAnime générés pour ${serie}: "${letter3}" (x3), "${letter1}" (x1), `
        + `série de ${BOMBANIME_CONFIG.DEFI_SERIE}, nom de +${BOMBANIME_CONFIG.DEFI_LONGUEUR} lettres`);
    return challenges;
}

// ⚠️ LE PERSO CACHÉ — un seul pour toute la manche, le même pour tout le monde.
//
// Il se choisit parmi les noms d UN SEUL MOT : « BARBE BLANCHE » ou
// « SON GOKU » se devineraient à l espace, et surtout le masque à étoiles
// trahirait la coupure. « GOKU » convient, « SON GOKU » non.
//
// La longueur est bornée : en dessous de quatre lettres le masque se devine
// trop vite, au-delà de douze on ne le trouve jamais. Mesuré sur
// bombdata.json — la série la plus pauvre (Death Note) offre quand même
// quarante-huit candidats, la plus riche plus de mille.
function choisirPersoCache(serie) {
    const noms = BOMBANIME_CHARACTERS[serie] || [];
    const candidats = noms.filter(n => {
        const s = String(n).trim();
        return /^[A-Za-z]+$/.test(s)
            && s.length >= BOMBANIME_CONFIG.CACHE_MIN
            && s.length <= BOMBANIME_CONFIG.CACHE_MAX;
    });
    if (!candidats.length) return null;
    return String(candidats[Math.floor(Math.random() * candidats.length)]).toUpperCase();
}

// Ce que le client a le droit de savoir du perso caché : sa longueur, et les
// lettres déjà révélées.
//
// ⚠️ LE NOM ENTIER NE SORT JAMAIS D ICI. Le mettre dans l état et le masquer
// à l affichage l aurait laissé lisible dans l onglet réseau — c est
// exactement la fuite qu on a corrigée sur le lien de preuve du quiz.
function persoCachePublic(gameState) {
    const b = gameState.bombanime;
    if (!b.persoCache) return null;
    const pos = b.persoCacheRevelees || [];
    const trouve = !!b.persoCacheTrouvePar;
    return {
        longueur: b.persoCache.length,
        // ⚠️ UN MASQUE, PAS UN PRÉFIXE. Les lettres tombent dans un ordre
        // ALÉATOIRE : envoyer « les n premières » ne pouvait plus les
        // décrire. Le tableau porte la lettre à sa place, ou `null`.
        //
        // ⚠️ Et il ne contient QUE les lettres révélées : composer le nom
        // entier ici en laissant le client masquer le reste l aurait rendu
        // lisible dans l onglet réseau — la fuite qu on évite depuis le début.
        masque: b.persoCache.split('').map((l, i) => (trouve || pos.includes(i)) ? l : null),
        revelees: pos.length,
        trouvePar: b.persoCacheTrouvePar || null,
        // Une fois trouvé, plus de secret à garder.
        nom: trouve ? b.persoCache : null,
    };
}

// Initialiser la progression des défis pour un joueur BombAnime
function initBombanimePlayerChallenges(gameState, playerId) {
    const progress = {
        challenges: {},
        lettersGiven: new Map() // Map<letter, count> pour tracker les lettres données
    };
    
    // Initialiser chaque défi actif
    gameState.bombanime.challenges.forEach(challenge => {
        progress.challenges[challenge.id] = {
            progress: 0,
            target: challenge.target,
            completed: false,
            // ⚠️ CHAQUE DÉFI PORTE SON BONUS. Il n y avait qu un compteur
            // partagé par type : trois défis gagnés affichaient « 3 » sur les
            // trois boutons, et cliquer trois fois le MÊME consommait les
            // trois. On ne pouvait pas voir lequel restait.
            used: false,
            letter: challenge.letter
        };
    });
    
    gameState.bombanime.playerChallenges.set(playerId, progress);
    
    // Initialiser les bonus du joueur
    if (!gameState.bombanime.playerBonuses.has(playerId)) {
        gameState.bombanime.playerBonuses.set(playerId, {
            freeCharacter: 0,
            extraLife: 0
        });
    }
}

// Vérifier et mettre à jour les défis BombAnime après une réponse valide
function checkBombanimeChallenges(gameState, playerId, characterName) {
    const playerProgress = gameState.bombanime.playerChallenges.get(playerId);
    if (!playerProgress) return [];
    
    const completedChallenges = [];
    const firstLetter = characterName.charAt(0).toUpperCase();
    // Les LETTRES du nom, espaces et ponctuation retirés. « SON GOKU » en
    // fait sept, pas huit — voir le défi du nom long.
    const nbLettres = characterName.toUpperCase().replace(/[^A-Z]/g, '').length;

    // Mettre à jour le compteur de lettres
    const currentCount = playerProgress.lettersGiven.get(firstLetter) || 0;
    playerProgress.lettersGiven.set(firstLetter, currentCount + 1);

    // La série en cours avance ici, et se remet à zéro ailleurs — voir
    // « casserSerieBombanime ».
    playerProgress.serie = (playerProgress.serie || 0) + 1;

    // Vérifier chaque défi actif
    gameState.bombanime.challenges.forEach(challenge => {
        const cp = playerProgress.challenges[challenge.id];
        if (!cp || cp.completed) return;

        // ⚠️ Chaque type a sa façon de progresser. Avant, la fonction ne
        // savait faire QUE la première lettre : ajouter un défi d une autre
        // nature demandait de la rouvrir. Elle aiguille désormais.
        switch (challenge.type) {
            case 'three_letters':
            case 'one_letter':
                if (firstLetter !== challenge.letter) return;
                cp.progress = playerProgress.lettersGiven.get(challenge.letter) || 0;
                break;

            case 'streak':
                // ⚠️ On LIT la série, on ne l incrémente pas ici : elle a déjà
                // avancé plus haut, et deux défis de série la feraient monter
                // deux fois.
                cp.progress = playerProgress.serie;
                break;

            case 'long_name':
                if (nbLettres <= (challenge.min || 0)) return;
                cp.progress = 1;
                break;

            default:
                return;
        }

        // Vérifier si défi complété
        if (cp.progress >= cp.target && !cp.completed) {
            cp.completed = true;
            completedChallenges.push({
                challengeId: challenge.id,
                reward: challenge.reward
            });

            // Ajouter le bonus à l'inventaire du joueur
            const bonuses = gameState.bombanime.playerBonuses.get(playerId);
            if (bonuses) {
                bonuses[challenge.reward]++;
                console.log(`🏆 Défi BombAnime "${challenge.name}" complété par ${playerId} ! Bonus: ${challenge.reward} (total: ${bonuses[challenge.reward]})`);
            }
        }
    });

    return completedChallenges;
}

// ⚠️ DÉPENSER LE BONUS D UN DÉFI PRÉCIS.
//
// Le client dit LEQUEL il vient de cliquer. Sans cet identifiant on ne savait
// que « un bonus de type X a été dépensé », et l on ne pouvait donc griser
// aucun bouton en particulier : les trois affichaient le même compteur et
// cliquer trois fois le même les vidait tous les trois.
//
// Rend le défi marqué, ou `null` si rien ne correspond — un identifiant
// inconnu, un défi pas encore gagné, ou déjà dépensé.
function depenserDefi(gameState, playerId, challengeId, reward) {
    const p = gameState.bombanime.playerChallenges.get(playerId);
    if (!p) return null;
    const candidats = gameState.bombanime.challenges.filter(c => {
        const cp = p.challenges[c.id];
        return c.reward === reward && cp && cp.completed && !cp.used;
    });
    if (!candidats.length) return null;
    // L identifiant donné d abord ; à défaut le premier disponible du même
    // type, pour qu un client resté sur l ancienne version fonctionne quand
    // même.
    const choisi = candidats.find(c => c.id === challengeId) || candidats[0];
    p.challenges[choisi.id].used = true;
    return choisi.id;
}

// ⚠️ LA SÉRIE SE CASSE, et il faut l appeler à CHAQUE façon de rater — sinon
// « d affilée » ne veut plus rien dire et le défi devient un simple compteur
// de bonnes réponses, atteignable par tout le monde en une manche.
function casserSerieBombanime(gameState, playerId) {
    const p = gameState.bombanime.playerChallenges.get(playerId);
    if (!p) return;
    p.serie = 0;

    // ⚠️ ET LA PROGRESSION DU DÉFI AVEC, sans quoi la jauge ne bouge pas.
    //
    // Le compteur interne (`p.serie`) et ce qu on AFFICHE (`cp.progress`) sont
    // deux choses : `cp.progress` n est recalculé que dans
    // `checkBombanimeChallenges`, donc à la prochaine bonne réponse. Remettre
    // le seul compteur laissait la jauge pleine après la perte de vie, puis
    // la faisait retomber d un coup à 1 — ce qui donnait l impression qu elle
    // ne se remettait pas à zéro du tout.
    //
    // Un défi DÉJÀ GAGNÉ n est pas touché : on ne reprend pas un bonus acquis.
    for (const c of gameState.bombanime.challenges) {
        if (c.type !== 'streak') continue;
        const cp = p.challenges[c.id];
        if (cp && !cp.completed) cp.progress = 0;
    }
}

// ⚠️ LE PERSO CACHÉ, une fois trouvé. Le nom exact suffit — le moteur de
// variantes ne s en mêle pas : on veut LE nom, pas un alias, sinon l indice
// à étoiles ne correspondrait plus à ce qu il faut taper.
function verifierPersoCache(gameState, playerId, characterName, nomsBloques) {
    const b = gameState.bombanime;
    if (!b.persoCache || b.persoCacheTrouvePar) return false;

    const nu = n => String(n).toUpperCase().replace(/[^A-Z]/g, '');
    const dit = nu(characterName) === b.persoCache;

    // ⚠️ ET LE CAS QUI L AVAIT RENDU INTROUVABLE : une VARIANTE du nom caché.
    //
    // Citer « JEICE » bloque « JEECE » — donc si le caché était JEECE,
    // personne ne pouvait plus le dire, et il n était jamais trouvé. Vu en
    // production : un bot avait pris la variante, et le secret est resté
    // ouvert jusqu à la fin de la manche sans que rien ne soit possible.
    //
    // On regarde donc ce que la réponse BLOQUE : si le nom caché en fait
    // partie, c est qu il vient d être consommé, et celui qui l a consommé
    // l a trouvé. Le mérite est le même — il a bien cité ce personnage.
    const consomme = Array.isArray(nomsBloques)
        && nomsBloques.some(n => nu(n) === b.persoCache);

    if (!dit && !consomme) return false;

    b.persoCacheTrouvePar = playerId;
    const bonuses = b.playerBonuses.get(playerId);
    if (bonuses) bonuses.extraLife++;

    // ⚠️ Marquer la CARTE du défi, pour CE joueur seulement : c est elle qui
    // porte le bouton, donc le seul moyen de dépenser la vie gagnée. Les
    // autres joueurs gardent une carte éteinte — ils voient qu il existait,
    // pas qu ils l ont eu.
    const p = b.playerChallenges.get(playerId);
    const carte = b.challenges.find(c => c.type === 'secret');
    if (p && carte && p.challenges[carte.id]) {
        p.challenges[carte.id].completed = true;
        p.challenges[carte.id].progress = 1;
    }
    console.log(`🔎 Perso caché « ${b.persoCache} » trouvé par ${playerId} ! Bonus: extraLife`);
    return true;
}

// Une réponse de plus à la table : c est ce qui fait avancer l indice.
// ⚠️ Compté sur TOUTE la table et pas par joueur : l indice est commun, il
// doit avancer au même rythme pour chacun.
function avancerIndicePersoCache(gameState) {
    const b = gameState.bombanime;
    if (!b.persoCache || b.persoCacheTrouvePar) return false;
    b.persoCacheReponses = (b.persoCacheReponses || 0) + 1;
    const du = Math.floor(b.persoCacheReponses / BOMBANIME_CONFIG.CACHE_INDICE_TOUS_LES);
    // On ne révèle jamais TOUTES les lettres : un nom entièrement dévoilé ne
    // serait plus un défi, juste une recopie.
    const max = Math.max(0, b.persoCache.length - 1);
    const vise = Math.min(du, max);

    const pos = b.persoCacheRevelees || (b.persoCacheRevelees = []);
    if (vise <= pos.length) return false;

    // ⚠️ AU HASARD, et non de gauche à droite. Le préfixe donnait le nom
    // presque d un coup : les premières lettres d un nom propre suffisent
    // souvent à le reconnaître. Des lettres dispersées font chercher.
    const libres = [];
    for (let i = 0; i < b.persoCache.length; i++) if (!pos.includes(i)) libres.push(i);
    while (pos.length < vise && libres.length) {
        pos.push(libres.splice(Math.floor(Math.random() * libres.length), 1)[0]);
    }
    return true;
}

// Obtenir l'état des défis BombAnime pour un joueur (pour envoi au client)
function getBombanimePlayerChallengesState(gameState, playerId) {
    const playerProgress = gameState.bombanime.playerChallenges.get(playerId);
    if (!playerProgress) return [];
    
    return gameState.bombanime.challenges.map(challenge => {
        const cp = playerProgress.challenges[challenge.id];
        return {
            id: challenge.id,
            name: challenge.name,
            description: challenge.description,
            reward: challenge.reward,
            letter: challenge.letter,
            // Le type et le seuil voyagent aussi ici : c est cet état-là que
            // le joueur reçoit à chaque réponse et à la reprise.
            type: challenge.type,
            min: challenge.min || null,
            progress: cp ? cp.progress : 0,
            target: challenge.target,
            completed: cp ? cp.completed : false,
            // C est ce drapeau-là qui grise le bouton, et lui seul : le
            // compteur partagé ne disait pas QUEL défi avait été dépensé.
            used: cp ? !!cp.used : false
        };
    });
}

// Obtenir les bonus BombAnime d'un joueur
function getBombanimePlayerBonuses(gameState, playerId) {
    return gameState.bombanime.playerBonuses.get(playerId) || { freeCharacter: 0, extraLife: 0 };
}

// Obtenir un personnage aléatoire non utilisé pour le bonus perso gratuit
function getRandomUnusedCharacter(gameState, serie) {
    const characters = BOMBANIME_CHARACTERS[serie];
    if (!characters) return null;
    
    // Filtrer les personnages non utilisés
    // 🔤 Shiritori : le perso offert respecte la lettre imposee.
    const lettre = lettreImposeeDe(gameState);
    const unusedCharacters = characters.filter(char => 
        !gameState.bombanime.usedNames.has(char.toUpperCase())
        && (!lettre || premiereLettre(char) === lettre)
    );
    
    if (unusedCharacters.length === 0) return null;
    
    // Retourner un personnage aléatoire
    return unusedCharacters[Math.floor(Math.random() * unusedCharacters.length)];
}

// Obtenir les joueurs BombAnime encore en vie
function getAliveBombanimePlayers(gameState) {
    return Array.from(gameState.players.values()).filter(p => p.lives > 0);
}

// Le prochain porteur, quand l'ordre est ALÉATOIRE.
//
// La bombe passe par tout le monde avant de repasser sur quelqu'un : on tire
// parmi ceux qui n'ont PAS encore joué ce tour-ci. Sans cette règle, un joueur
// pourrait la prendre trois fois pendant qu'un autre ne l'a jamais eue.
//
// ⚠️ Et au changement de tour, on écarte celui qui vient de jouer : c'est le
// SEUL moyen d'en recevoir deux d'affilée — dernier d'un tour, premier du
// suivant. À deux joueurs vivants la règle s'annule d'elle-même et l'on
// retombe sur l'alternance, qui est le seul ordre possible.
function prochainAuHasard(gameState, vivants) {
    const b = gameState.bombanime;
    const ids = vivants.map(p => p.playerId);
    // Un joueur éliminé en cours de tour ne doit plus compter comme « déjà passé ».
    b.tourJoues = (b.tourJoues || []).filter(id => ids.includes(id));

    let restants = ids.filter(id => !b.tourJoues.includes(id));
    if (!restants.length) {
        b.tourJoues = [];
        restants = ids.filter(id => id !== b.currentPlayerId);
        if (!restants.length) restants = ids;
    }
    return restants[Math.floor(Math.random() * restants.length)];
}

// Passer au joueur suivant dans le cercle
function getNextBombanimePlayer(gameState) {
    const alivePlayers = getAliveBombanimePlayers(gameState);
    if (alivePlayers.length <= 1) return null;

    if (gameState.bombanime.ordre === 'aleatoire') {
        return prochainAuHasard(gameState, alivePlayers);
    }

    const currentPlayerId = gameState.bombanime.currentPlayerId;
    const playersOrder = gameState.bombanime.playersOrder;
    const direction = gameState.bombanime.bombDirection;
    
    // Trouver l'index du joueur actuel dans l'ordre ORIGINAL
    const currentIndexInOriginal = playersOrder.indexOf(currentPlayerId);
    
    // Parcourir dans la direction jusqu'à trouver un joueur vivant
    let nextIndex = currentIndexInOriginal;
    for (let i = 0; i < playersOrder.length; i++) {
        nextIndex = (nextIndex + direction + playersOrder.length) % playersOrder.length;
        const candidatePlayerId = playersOrder[nextIndex];
        
        // Vérifier si ce joueur est vivant
        const candidate = Array.from(gameState.players.values()).find(p => p.playerId === candidatePlayerId);
        if (candidate && candidate.lives > 0) {
            return candidatePlayerId;
        }
    }
    
    return null;
}

// ============================================
// 🤖 BOMBANIME — le partenaire
// ============================================
// Un seul bot, et il joue vraiment. Contrairement aux bots de mise au
// point (dev-add-bots), celui-ci est ouvert en production : c'est un
// partenaire d'entraînement pour l'hôte seul ou à deux, pas une sonde.
//
// ⚠️ Il ne perd JAMAIS, et c'est voulu : il répond en une fraction de
// seconde, donc la bombe ne lui explose pas dessus. Il sert à faire tourner
// le cercle, pas à être battu. Un humain qui joue contre lui seul finira
// donc par perdre — c'est la règle du mode, pas un défaut du bot.
//
// ⚠️ Le délai n'est pas qu'une question de rythme, il se VOIT. À 300 ms
// l'hexagone passait de « actif » à « réussite » si vite que l'animation de
// bonne réponse paraissait sèche, alors qu'elle est la même que celle d'un
// joueur : elle démarrait avant que l'état actif ait eu le temps d'exister à
// l'écran. Le raccourcir le referait.
const BOT_DELAI_MS = 400;

// Un nom encore libre dans la série en cours.
function nomLibrePourLeBot(gameState) {
    const noms = BOMBANIME_CHARACTERS[gameState.bombanime.serie] || [];
    if (!noms.length) return null;
    // Départ au hasard puis balayage circulaire : repartir du début à
    // chaque tour ferait citer les mêmes noms, dans l'ordre du fichier,
    // partie après partie.
    const depart = Math.floor(Math.random() * noms.length);
    for (let i = 0; i < noms.length; i++) {
        const n = noms[(depart + i) % noms.length];
        if (validateBombanimeCharacter(gameState, n, gameState.bombanime.serie).valid) return n;
    }
    return null;
}

// Le coup du bot, joué après BOT_DELAI_MS.
function coupDuBot(gameState, bot, turnId) {
    // Le tour a pu tourner entre-temps : un humain plus rapide, une
    // explosion, une fin de partie. On ne joue que si rien n'a bougé.
    if (!gameState.bombanime.active) return;
    if (gameState.bombanime.turnId !== turnId) return;
    if (gameState.bombanime.currentPlayerId !== bot.playerId) return;
    if (!gameState.players.has(bot.socketId)) return;

    const nom = nomLibrePourLeBot(gameState);
    // Banque épuisée : on ne joue pas, la bombe lui explose dessus. C'est
    // juste — il n'a pas plus de noms qu'un humain.
    if (!nom) return;
    submitBombanimeName(gameState, bot.socketId, nom);
}

// ── La mèche continue ──
// Tirée au départ de chaque MANCHE (pas de chaque tour), et jamais annoncée :
// un nombre à l écran suffirait à savoir qui va l avoir.
function armerMeche(gameState) {
    const b = gameState.bombanime;
    if (b.mecheTimeout) { clearTimeout(b.mecheTimeout); b.mecheTimeout = null; }
    if (b.meche !== 'continue') { b.mecheFin = null; b.mecheTotal = 0; return 0; }

    const n = Math.max(1, getAliveBombanimePlayers(gameState).length);
    const C = BOMBANIME_CONFIG;
    const alea = C.MECHE_ALEA_MIN + Math.random() * (C.MECHE_ALEA_MAX - C.MECHE_ALEA_MIN);
    const secondes = Math.min(C.MECHE_PLAFOND, Math.max(C.MECHE_PLANCHER, n * b.mecheB * alea));

    b.mecheTotal = secondes;
    b.mecheFin = Date.now() + secondes * 1000;
    console.log(`🧨 Mèche continue : ${secondes.toFixed(1)}s pour ${n} joueur(s) (B=${b.mecheB})`);

    // ⚠️ L explosion vise CELUI QUI TIENT LA BOMBE À CET INSTANT, pas un
    // joueur décidé d avance : on lit currentPlayerId au moment du feu.
    b.mecheTimeout = setTimeout(() => {
        b.mecheTimeout = null;
        if (!b.active) return;
        const porteur = b.currentPlayerId;
        if (porteur) bombExplode(gameState, porteur);
    }, secondes * 1000);

    return secondes;
}

// Ce qu il reste à la mèche, en secondes. En mode « tour » c est le minuteur
// du tour ; en continue, la mèche de la manche.
function mecheRestante(gameState) {
    const b = gameState.bombanime;
    if (b.meche === 'continue') {
        if (!b.mecheFin) return b.mecheTotal || 0;
        return Math.max(0, (b.mecheFin - Date.now()) / 1000);
    }
    if (!b.turnStartTime) return b.timer;
    return Math.max(0, b.timer - (Date.now() - b.turnStartTime) / 1000);
}

// Démarrer le tour d'un joueur BombAnime
function startBombanimeTurn(gameState, playerId) {
    if (!gameState.bombanime.active) return;

    // ⚠️ On note le passage ICI et nulle part ailleurs : c'est le seul endroit
    // où quelqu'un devient vraiment le porteur. Le marquer dans le tirage
    // laisserait de côté le tout premier joueur de la manche, désigné
    // directement — et il aurait pu être repris aussitôt après.
    if (gameState.bombanime.ordre === 'aleatoire') {
        if (!Array.isArray(gameState.bombanime.tourJoues)) gameState.bombanime.tourJoues = [];
        if (!gameState.bombanime.tourJoues.includes(playerId)) {
            gameState.bombanime.tourJoues.push(playerId);
        }
    }

    // Annuler le timeout précédent
    if (gameState.bombanime.turnTimeout) {
        clearTimeout(gameState.bombanime.turnTimeout);
    }
    
    // Trouver le joueur AVANT de modifier l'état
    let player = Array.from(gameState.players.values()).find(p => p.playerId === playerId);
    
    // 🔥 FIX: Si le joueur n'est pas trouvé, chercher le prochain joueur vivant
    if (!player) {
        console.log(`⚠️ Joueur ${playerId} introuvable - recherche du prochain joueur...`);
        
        // Temporairement setter le currentPlayerId pour que getNextBombanimePlayer fonctionne
        gameState.bombanime.currentPlayerId = playerId;
        
        const alivePlayers = getAliveBombanimePlayers(gameState);
        if (alivePlayers.length <= 1) {
            // Fin de partie ou aucun joueur
            if (alivePlayers.length === 1) {
                endBombanimeGame(gameState, alivePlayers[0]);
            } else {
                endBombanimeGame(gameState, null);
            }
            return;
        }
        
        // Essayer de trouver le prochain joueur vivant
        const nextPlayerId = getNextBombanimePlayer(gameState);
        if (nextPlayerId) {
            console.log(`🔄 Joueur de remplacement trouvé: ${nextPlayerId}`);
            player = Array.from(gameState.players.values()).find(p => p.playerId === nextPlayerId);
            playerId = nextPlayerId;
        }
        
        // Si toujours pas de joueur trouvé, fallback sur le premier joueur vivant
        if (!player) {
            player = alivePlayers[0];
            playerId = player.playerId;
            console.log(`🔄 Fallback sur premier joueur vivant: ${player.username}`);
        }
    }
    
    // Incrémenter l'identifiant de tour (protection contre race conditions)
    gameState.bombanime.turnId++;
    const currentTurnId = gameState.bombanime.turnId;
    
    gameState.bombanime.currentPlayerId = playerId;
    gameState.bombanime.turnStartTime = Date.now();
    gameState.bombanime.isPaused = false;
    
    const enContinue = gameState.bombanime.meche === 'continue';
    const restant = mecheRestante(gameState);

    console.log(`💣 Tour de ${player.username} (${restant.toFixed(1)}s ${enContinue ? 'de mèche' : 'de tour'}) [turnId=${currentTurnId}]`);
    
    // Envoyer l'état à tous les clients
    diffuser(gameState, 'bombanime-turn-start', {
        currentPlayerId: playerId,
        currentPlayerUsername: player.username,
        timer: gameState.bombanime.timer,
        playersOrder: gameState.bombanime.playersOrder,
        direction: gameState.bombanime.bombDirection,
        // La mèche : le client en a besoin pour dessiner ce qui reste, et
        // « restant » n est PAS « timer » en continue — il ne repart pas.
        meche: gameState.bombanime.meche,
        mecheVisuelle: gameState.bombanime.mecheVisuelle,
        mecheTotal: gameState.bombanime.mecheTotal,
        timeRemaining: restant,
        shiritori: !!gameState.bombanime.shiritori,
        lettreImposee: lettreImposeeDe(gameState),
        lettreDe: gameState.bombanime.lettreDe,
    });
    
    // ⚠️ En continue, PAS de minuteur de tour. C est la mèche de la manche qui
    // décide, et elle a été armée au départ ; la réarmer ici reviendrait
    // exactement au mode d avant. Qui traîne explose, sans autre garde-fou.
    if (!enContinue) {
        // Timeout pour l'explosion - vérifie turnId pour éviter race condition
        gameState.bombanime.turnTimeout = setTimeout(() => {
            // Si le turnId a changé, le joueur a répondu à temps
            if (gameState.bombanime.turnId !== currentTurnId) {
                console.log(`⏱️ Explosion annulée [turnId changé: ${currentTurnId} -> ${gameState.bombanime.turnId}]`);
                return;
            }
            bombExplode(gameState, playerId);
        }, gameState.bombanime.timer * 1000);
    }

    // 🤖 Si c'est un bot, il répond tout seul. Posé APRÈS l'armement de
    // l'explosion : si le coup échouait, la bombe continuerait de tourner.
    if (player.estBot) {
        setTimeout(() => coupDuBot(gameState, player, currentTurnId), BOT_DELAI_MS);
    }
}

// La bombe explose sur un joueur
function bombExplode(gameState, playerId) {
    if (!gameState.bombanime.active) return;
    
    // IMPORTANT: Vérifier que c'est toujours le tour de ce joueur
    // Si ce n'est plus son tour, c'est qu'il a répondu à temps (race condition évitée)
    if (gameState.bombanime.currentPlayerId !== playerId) {
        console.log(`⏱️ Explosion ignorée pour ${playerId} - ce n'est plus son tour (a répondu à temps)`);
        return;
    }
    
    const player = Array.from(gameState.players.values()).find(p => p.playerId === playerId);
    if (!player) return;
    
    // Calculer le temps écoulé depuis le début du tour
    const elapsedMs = Date.now() - gameState.bombanime.turnStartTime;
    console.log(`💥 EXPLOSION sur ${player.username}! (après ${elapsedMs}ms, turnId=${gameState.bombanime.turnId})`);
    
    // Retirer une vie
    player.lives--;

    // 🔤 Shiritori : la chaine repart LIBRE. Celui qui herite de la bombe ne
    // paie pas une lettre qu on lui a laissee.
    gameState.bombanime.lettreImposee = null;

    // ⚠️ Et casser sa série : la bombe lui a explosé dessus, « d affilée »
    // s arrête là. C est l autre moitié du garde-fou, avec le nom refusé.
    casserSerieBombanime(gameState, player.playerId);

    const isEliminated = player.lives <= 0;
    
    if (isEliminated) {
        gameState.bombanime.eliminatedPlayers.push({
            playerId: player.playerId,
            username: player.username,
            rank: getAliveBombanimePlayers(gameState).length + 1
        });
        console.log(`☠️ ${player.username} ÉLIMINÉ!`);
    }
    
    // Envoyer l'événement d'explosion
    diffuser(gameState, 'bombanime-explosion', {
        playerId: playerId,
        playerUsername: player.username,
        livesRemaining: player.lives,
        isEliminated: isEliminated,
        playersData: getBombanimePlayersData(gameState),
        // ⚠️ L état des défis de CELUI QUI EXPLOSE. Sa série vient d être
        // cassée côté serveur, mais le client ne recevait cet état qu à la
        // prochaine bonne réponse : la jauge restait pleine à l écran alors
        // que le compte était déjà reparti de zéro.
        challengesDuJoueur: getBombanimePlayerChallengesState(gameState, playerId),
        // Debug
        debugElapsedMs: elapsedMs,
        debugTurnId: gameState.bombanime.turnId
    });
    
    // Vérifier si la partie est terminée
    const alivePlayers = getAliveBombanimePlayers(gameState);
    if (alivePlayers.length <= 1) {
        endBombanimeGame(gameState, alivePlayers[0] || null);
        return;
    }
    
    // Pause puis passer au joueur suivant
    gameState.bombanime.isPaused = true;
    setTimeout(() => {
        // Une manche vient de se finir : en continue, on retire une mèche.
        // Le nombre de joueurs a baissé si quelqu un est éliminé, donc elle
        // raccourcit d elle-même à mesure que le cercle se vide.
        armerMeche(gameState);
        const nextPlayerId = getNextBombanimePlayer(gameState);
        if (nextPlayerId) {
            startBombanimeTurn(gameState, nextPlayerId);
        } else {
            // 🔥 FIX: Safety net - si getNextBombanimePlayer retourne null mais il reste des joueurs
            const remainingPlayers = getAliveBombanimePlayers(gameState);
            if (remainingPlayers.length > 1) {
                // Prendre un joueur vivant différent du joueur qui vient d'exploser
                const fallback = remainingPlayers.find(p => p.playerId !== playerId) || remainingPlayers[0];
                console.log(`⚠️ getNextBombanimePlayer null mais ${remainingPlayers.length} joueurs vivants - fallback sur ${fallback.username}`);
                startBombanimeTurn(gameState, fallback.playerId);
            } else if (remainingPlayers.length === 1) {
                endBombanimeGame(gameState, remainingPlayers[0]);
            } else {
                endBombanimeGame(gameState, null);
            }
        }
    }, 100); // Passage de tour pendant le shake
}

// Soumettre un nom BombAnime
function submitBombanimeName(gameState, socketId, name) {
    if (!gameState.bombanime.active) return { success: false, reason: 'game_not_active' };
    
    const player = gameState.players.get(socketId);
    if (!player) return { success: false, reason: 'player_not_found' };
    
    // ⚠️ Un refus se DIT, toujours. Ces deux-là repartaient muets : pour le
    // joueur, la touche Entrée ne faisait rien du tout, et aucune trace nulle
    // part. On répond à la seule socket concernée — le tremblement du slot
    // public n a pas à s allumer parce que quelqu un a tapé trop tard.
    const direNon = (raison) => {
        const sock = io.sockets.sockets.get(socketId);
        if (sock) sock.emit('bombanime-name-rejected', {
            playerId: player.playerId,
            name: name,
            reason: raison,
            prive: true
        });
    };

    // Vérifier que c'est le tour de ce joueur
    if (player.playerId !== gameState.bombanime.currentPlayerId) {
        direNon('not_your_turn');
        return { success: false, reason: 'not_your_turn' };
    }
    
    // IMPORTANT: Vérifier que le temps n'est pas écoulé côté serveur.
    // Ceci empêche les réponses qui arrivent après l'expiration du timer.
    //
    // ⚠️ L ÉCHÉANCE N EST PAS LA MÊME SELON LE RÉGLAGE, et s y tromper rend le
    // mode continue injouable de la pire façon : par intermittence.
    //
    // En « par tour », le délai part du début du tour — c est le minuteur.
    // En « continue », il N Y A PAS de minuteur de tour : on peut garder la
    // bombe aussi longtemps qu il reste de la mèche, et c est même la
    // stratégie — on attend le dernier moment pour la refiler. Comparer au
    // « timer » refusait alors toute réponse passé huit secondes, alors que la
    // mèche en avait encore vingt : le joueur voyait son envoi ignoré sans
    // rien à l écran pour le lui dire.
    if (gameState.bombanime.meche === 'continue') {
        if (mecheRestante(gameState) <= 0) {
            console.log(`⏱️ Réponse REJETÉE pour ${player.username} - la mèche est finie`);
            direNon('time_expired');
            return { success: false, reason: 'time_expired' };
        }
    } else {
        const elapsedMs = Date.now() - gameState.bombanime.turnStartTime;
        const timerMs = gameState.bombanime.timer * 1000;
        if (elapsedMs >= timerMs) {
            console.log(`⏱️ Réponse REJETÉE pour ${player.username} - temps écoulé (${elapsedMs}ms >= ${timerMs}ms)`);
            direNon('time_expired');
            return { success: false, reason: 'time_expired' };
        }
    }
    
    // Valider le nom
    const validation = validateBombanimeCharacter(gameState, name, gameState.bombanime.serie);
    
    if (!validation.valid) {
        console.log(`❌ Nom invalide: "${name}" - ${validation.reason}`);
        // 🔎 Le relevé des oublis : seul un nom INCONNU est noté (un nom déjà
        // cité n'est pas un oubli), et jamais celui du bot.
        if (validation.reason === 'character_not_found' && !player.estBot) {
            noterRefusBombanime(gameState.bombanime.serie, name, player.playerId);
        }

        // ⚠️ LA SÉRIE NE SE CASSE PAS ICI, et c est voulu. Un nom refusé est
        // une frappe pour rien, pas une faute : on tâtonne, on se trompe
        // d orthographe, on retente. Ce qui coûte, c est la vie perdue — et
        // c est là seulement que « d affilée » s arrête. Voir l explosion.
        //
        // La casser sur un refus rendait le compteur incompréhensible : il
        // redescendait sans qu il se passe rien à l écran.

        diffuser(gameState, 'bombanime-name-rejected', {
            playerId: player.playerId,
            name: name,
            reason: validation.reason
        });

        return { success: false, reason: validation.reason };
    }
    
    // Nom valide!
    const normalizedName = validation.normalizedName;
    
    // 🎯 Bloquer le nom ET toutes ses variantes
    const characters = BOMBANIME_CHARACTERS[gameState.bombanime.serie] || [];
    const allVariants = bombNomsABloquer(normalizedName, characters, gameState.bombanime.serie, validation.oeuvre);

    for (const variant of allVariants) {
        gameState.bombanime.usedNames.add(variant.toUpperCase());
    }

    // Un personnage de plus — UN, quel que soit le nombre d alias qu il vient
    // de condamner. On est passé par le garde de `usedNames` plus haut : ce nom
    // n était pas encore pris, donc ce personnage est neuf.
    gameState.bombanime.persosTrouves++;

    // 🏆 LE MEME, MAIS AU COMPTE DU JOUEUR (docs/classement.md).
    //
    // ⚠️ `persosTrouves` EST UN COMPTEUR DE SALON, et il l est resté : il
    // sert l affichage de la manche, « 42 personnages trouvés », qui est
    // collectif. Il ne peut donc pas servir de record — à huit joueurs, les
    // huit en auraient le même. Celui-ci est personnel, et c est lui que le
    // classement lira.
    // ⚠️ Posé ICI et pas ailleurs : c est le seul point du fichier où un
    // personnage est reconnu neuf, et où l on sait de qui il vient.
    if (!gameState.bombanime.persosParJoueur) gameState.bombanime.persosParJoueur = new Map();
    const dejaLui = gameState.bombanime.persosParJoueur.get(player.playerId) || 0;
    gameState.bombanime.persosParJoueur.set(player.playerId, dejaLui + 1);

    console.log(`🔒 Noms bloqués: ${allVariants.join(', ')}`);
    
    gameState.bombanime.lastValidName = normalizedName;
    // 🔤 La lettre du suivant — APRES le blocage des variantes, juste au-dessus.
    gameState.bombanime.lettreImposee = prochaineLettreShiritori(gameState, normalizedName);
    gameState.bombanime.lettreDe = player.playerId;
    
    // Ajouter TOUTES les lettres du nom à l'alphabet du joueur
    const allLetters = getAllLetters(normalizedName);
    if (allLetters.length > 0) {
        if (!gameState.bombanime.playerAlphabets.has(player.playerId)) {
            gameState.bombanime.playerAlphabets.set(player.playerId, new Set());
        }
        const playerAlphabet = gameState.bombanime.playerAlphabets.get(player.playerId);
        
        const newLetters = allLetters.filter(letter => !playerAlphabet.has(letter));
        allLetters.forEach(letter => playerAlphabet.add(letter));
        
        if (newLetters.length > 0) {
            console.log(`✅ ${player.username}: "${normalizedName}" - Nouvelles lettres: ${newLetters.join(', ')} (Total: ${playerAlphabet.size}/${lettresDeLaManche(gameState).length} demandées)`);
        } else {
            console.log(`✅ ${player.username}: "${normalizedName}" - Aucune nouvelle lettre (Total: ${playerAlphabet.size}/${lettresDeLaManche(gameState).length} demandées)`);
        }
        
        // Vérifier si l'alphabet est complet
        if (checkAlphabetComplete(gameState, player.playerId)) {
            // Reset l'alphabet du joueur (toujours, même si au max de vies)
            gameState.bombanime.playerAlphabets.set(player.playerId, new Set());
            
            // 🔥 FIX: Plafonner les vies au max configuré (évite vies invisibles)
            const maxLives = gameState.bombanime.lives || BOMBANIME_CONFIG.DEFAULT_LIVES;
            if (player.lives < maxLives) {
                player.lives += BOMBANIME_CONFIG.ALPHABET_BONUS_LIVES;
                console.log(`🎉 ${player.username} a complété l'alphabet! +1 vie (${player.lives}/${maxLives})`);
            } else {
                console.log(`🎉 ${player.username} a complété l'alphabet mais déjà au max (${player.lives}/${maxLives})`);
            }
            
            diffuser(gameState, 'bombanime-alphabet-complete', {
                playerId: player.playerId,
                playerUsername: player.username,
                newLives: player.lives
            });
        }
    }
    
    // Annuler le timeout d'explosion et incrémenter turnId
    // L'incrémentation invalide le callback même s'il est déjà dans la queue d'événements
    if (gameState.bombanime.turnTimeout) {
        clearTimeout(gameState.bombanime.turnTimeout);
        gameState.bombanime.turnTimeout = null;
    }
    gameState.bombanime.turnId++; // Invalide l'ancien timeout immédiatement
    
    // Calculer le prochain joueur
    const nextPlayerId = getNextBombanimePlayer(gameState);
    
    // Changer le joueur actuel
    if (nextPlayerId) {
        gameState.bombanime.currentPlayerId = nextPlayerId;
    }
    
    // Sauvegarder la dernière réponse du joueur
    gameState.bombanime.playerLastAnswers.set(player.playerId, normalizedName);
    
    // 🎯 Vérifier les défis BombAnime
    const completedChallenges = checkBombanimeChallenges(gameState, player.playerId, normalizedName);

    // 🔎 Le perso caché : est-ce lui ? et l indice avance-t-il ?
    // ⚠️ Dans cet ordre. L avancée de l indice se compte sur la réponse
    // courante, donc après l avoir prise en compte pour la trouvaille —
    // sinon celui qui trouve pile au trentième coup dévoilerait une lettre
    // d un nom déjà tombé.
    // ⚠️ On passe `allVariants` : citer une variante du nom caché le bloque,
    // donc le consomme. Sans cet argument il devenait introuvable.
    const cacheTrouve = verifierPersoCache(gameState, player.playerId, normalizedName, allVariants);
    const indiceAvance = cacheTrouve ? false : avancerIndicePersoCache(gameState);
    if (cacheTrouve || indiceAvance) {
        diffuser(gameState, 'bombanime-cache', {
            cache: persoCachePublic(gameState),
            trouveParUsername: cacheTrouve ? player.username : null,
        });
    }

    const playerChallengesState = getBombanimePlayerChallengesState(gameState, player.playerId);
    const playerBonuses = getBombanimePlayerBonuses(gameState, player.playerId);
    
    // Calculer le temps restant au moment de la validation (pour debug)
    const debugElapsedMs = Date.now() - gameState.bombanime.turnStartTime;
    const timeRemainingMs = (gameState.bombanime.timer * 1000) - debugElapsedMs;
    
    console.log(`⏱️ Réponse validée avec ${timeRemainingMs}ms restants (turnId=${gameState.bombanime.turnId})`);
    
    // 🖼️ L'image du personnage cité — réactivée avec la peau Papier, qui la
    // fait surgir sur la bombe. Seule une adresse http passe : le fichier
    // contient des valeurs de remplissage (« azeaze… ») qu'on n'enverra pas.
    // imgur.com/X.png est une PAGE, i.imgur.com/X.png l'image : on corrige ici.
    let characterImage = getCharacterImage(normalizedName, gameState.bombanime.serie);
    characterImage = (typeof characterImage === 'string' && /^https?:\/\//.test(characterImage))
        ? characterImage.replace('//imgur.com/', '//i.imgur.com/') : null;
    // 🎬 En Manganime, la JAQUETTE de l'œuvre (AniList). Les entrées de la liste
    // manuelle la trouvent par leur œuvre rattachée, les titres AniList par
    // l'œuvre que la validation a trouvée. Rien sans fiche : pas d'image.
    if (!characterImage && estManganime(gameState.bombanime.serie) && bombAnilist.estPret()) {
        const w = validation.oeuvre ?? bombAnilist.oeuvreDuManuel(normalizedName);
        characterImage = bombAnilist.jaquetteDe(w);
    }
    
    // Envoyer la confirmation avec le prochain joueur
    diffuser(gameState, 'bombanime-name-accepted', {
        playerId: player.playerId,
        playerUsername: player.username,
        name: normalizedName,
        characterImage: characterImage,
        newLetters: getAllLetters(normalizedName),
        alphabet: Array.from(gameState.bombanime.playerAlphabets.get(player.playerId) || []),
        playersData: getBombanimePlayersData(gameState),
        nextPlayerId: nextPlayerId,  // Pour rotation immédiate de la bombe
        lettreImposee: lettreImposeeDe(gameState),
        // 🎯 Défis et bonus
        challenges: playerChallengesState,
        bonuses: playerBonuses,
        completedChallenges: completedChallenges,
        // Debug info
        debugTimeRemainingMs: timeRemainingMs,
        debugTurnId: gameState.bombanime.turnId
    });
    
    // Démarrer le tour du prochain joueur (avec son nouveau timer)
    setTimeout(() => {
        if (nextPlayerId) {
            startBombanimeTurn(gameState, nextPlayerId);
        }
        // ⚠️ 150 ms et non 30. A 30 le tour basculait AVANT que l animation de
        // bonne reponse ait commence a se voir : 400 ms de secousse et de
        // particules, recouvertes aussitot par le changement de joueur actif.
        // Sur telephone, ou le rendu est plus lent, les sons s empilaient en
        // plus les uns sur les autres. 150 ms suffisent a lire le coup sans
        // casser le rythme — c est le reglage a toucher si la partie parait
        // molle ou au contraire precipitee.
    }, 150);
    
    return { success: true };
}

// Obtenir les données des joueurs BombAnime pour l'affichage
function getBombanimePlayersData(gameState) {
    const playersData = [];
    
    gameState.bombanime.playersOrder.forEach((playerId, index) => {
        const player = Array.from(gameState.players.values()).find(p => p.playerId === playerId);
        if (player) {
            playersData.push({
                playerId: player.playerId,
                username: player.username,
                lives: player.lives,
                isAlive: player.lives > 0,
                isCurrent: player.playerId === gameState.bombanime.currentPlayerId,
                alphabet: Array.from(gameState.bombanime.playerAlphabets.get(playerId) || []),
                lastAnswer: gameState.bombanime.playerLastAnswers.get(playerId) || '',
                position: index,
                avatarUrl: player.avatarUrl || 'novice.png',
                // 💠 Joueur inscrit. ⚠️ LE GABARIT L ATTENDAIT DEPUIS LE
                // DEBUT — `:class="{ compte: player.compte }"` sur le pseudo
                // de l hexagone — et ce champ ne partait pas d ici : la
                // classe ne s est donc jamais posee, sans la moindre erreur
                // pour le dire. Un `undefined` dans un objet de liaison est
                // silencieux des deux cotes.
                // ⚠️ C est le SERVEUR qui l affirme, comme dans le salon : il
                // vient de `socketInscrite`, donc d un jeton Supabase
                // verifie, jamais d une declaration du client.
                compte: !!player.compte,
            });
        }
    });
    
    return playersData;
}

// Démarrer une partie BombAnime
async function startBombanimeGame(gameState) {
    const players = Array.from(gameState.players.values());

    // ⚠️ Le tour repart vierge à chaque manche. Sans ça, une seconde manche
    // hériterait des passages de la première : la moitié du cercle serait déjà
    // « déjà joué » et la bombe se concentrerait sur les autres.
    gameState.bombanime.tourJoues = [];

    if (players.length < BOMBANIME_CONFIG.MIN_PLAYERS) {
        return { success: false, error: `Minimum ${BOMBANIME_CONFIG.MIN_PLAYERS} joueurs requis` };
    }
    
    if (players.length > BOMBANIME_CONFIG.MAX_PLAYERS) {
        return { success: false, error: `Maximum ${BOMBANIME_CONFIG.MAX_PLAYERS} joueurs` };
    }
    
    console.log(`💣 Démarrage BombAnime - ${players.length} joueurs - Série: ${gameState.bombanime.serie}`);
    
    // Reset état BombAnime
    gameState.bombanime.active = true;
    gameState.bombanime.usedNames = new Set();
    gameState.bombanime.persosTrouves = 0;
    // 🏆 Le compte PAR JOUEUR repart lui aussi (docs/classement.md) : sans
    // ca, la deuxieme manche d un salon aurait herite des personnages de la
    // premiere, et le record aurait grossi sans qu on rejoue.
    gameState.bombanime.persosParJoueur = new Map();
    gameState.bombanime.playerAlphabets = new Map();
    // Les lettres demandées, tirées à CHAQUE manche : deux parties d affilée
    // dans le même salon n en donnent pas les mêmes.
    gameState.bombanime.lettresAlphabet = tirerLettresAlphabet(gameState.bombanime.serie);
    // Le perso caché, un par manche. ⚠️ Remis à zéro même quand les bonus
    // sont coupés : un reliquat de la manche précédente resurgirait au
    // rallumage du réglage.
    gameState.bombanime.persoCache = gameState.bonusEnabled
        ? choisirPersoCache(gameState.bombanime.serie) : null;
    gameState.bombanime.persoCacheRevelees = [];
    gameState.bombanime.persoCacheReponses = 0;
    gameState.bombanime.persoCacheTrouvePar = null;
    gameState.bombanime.playerLastAnswers = new Map();
    gameState.bombanime.eliminatedPlayers = [];
    gameState.bombanime.bombDirection = 1;
    gameState.bombanime.lastValidName = null;
    gameState.bombanime.lettreImposee = null;
    
    gameState.bombanime.turnId = 0; // Reset l'identifiant de tour
    
    // Mélanger les joueurs pour l'ordre du cercle
    const shuffledPlayers = [...players].sort(() => Math.random() - 0.5);
    gameState.bombanime.playersOrder = shuffledPlayers.map(p => p.playerId);
    

    // 🤖 Le partenaire change de visage a chaque manche. C'est fait ICI et non a
    // sa creation pour que deux parties d'affilee dans le meme salon ne le
    // remontrent pas identique — le salon n'est pas refait entre les manches.
    players.forEach(p => { if (p.estBot) p.avatarUrl = avatarDeBot(); });
    players.forEach(p => { if (p.estMaster) habillerBot(p.playerId); });

    // Initialiser les alphabets ET les vies des joueurs
    players.forEach(player => {
        gameState.bombanime.playerAlphabets.set(player.playerId, new Set());
        player.lives = gameState.bombanime.lives || BOMBANIME_CONFIG.DEFAULT_LIVES; // Utiliser les vies BombAnime
    });
    
    // 🎯 Générer les défis BombAnime
    // ⚠️ Réglage « Bonus » éteint : aucun défi n est généré. Le tableau vide
    // suffit — tout ce qui suit boucle dessus, côté serveur comme côté
    // client, donc rien ne s affiche et rien ne se gagne. Le perso caché est
    // écarté au même endroit, plus haut.
    gameState.bombanime.challenges = gameState.bonusEnabled
        ? generateBombanimeChallenges(gameState.bombanime.serie)
        : [];
    gameState.bombanime.playerChallenges = new Map();
    gameState.bombanime.playerBonuses = new Map();
    
    // Initialiser les défis et bonus pour chaque joueur
    players.forEach(player => {
        initBombanimePlayerChallenges(gameState, player.playerId);
    });
    
    // Marquer la partie comme en cours
    gameState.inProgress = true;
    gameState.gameStartTime = Date.now();
    gameState.initialPlayerCount = players.length;
    
    // 🔥 FIX: Annuler TOUS les pendingRemoval pour éviter la suppression de joueurs pendant la partie
    players.forEach(player => {
        if (player.pendingRemoval) {
            clearTimeout(player.pendingRemoval);
            delete player.pendingRemoval;
            console.log(`⚠️ pendingRemoval annulé pour ${player.username} (BombAnime démarré)`);
        }
    });
    
    // Envoyer l'événement de démarrage
    // La première mèche est tirée AVANT l annonce : le client doit la recevoir
    // avec le reste, sans quoi il dessinerait une mèche pleine sur une manche
    // déjà entamée.
    armerMeche(gameState);

    diffuser(gameState, 'bombanime-game-started', {
        serie: gameState.bombanime.serie,
        timer: gameState.bombanime.timer,
        meche: gameState.bombanime.meche,
        mecheVisuelle: gameState.bombanime.mecheVisuelle,
        mecheTotal: gameState.bombanime.mecheTotal,
        playersOrder: gameState.bombanime.playersOrder,
        playersData: getBombanimePlayersData(gameState),
        // Les lettres demandées cette manche. Le client dessinait un alphabet
        // écrit en dur dans le gabarit : il ne pouvait pas savoir.
        lettresAlphabet: lettresDeLaManche(gameState),
        // 🔎 Le perso caché, en version publique — longueur et lettres
        // révélées, jamais le nom.
        cache: persoCachePublic(gameState),
        bonusEnabled: gameState.bonusEnabled,
        totalCharacters: BOMBANIME_CHARACTERS[gameState.bombanime.serie]?.length || 0,
        // 🎯 Défis BombAnime
        challenges: gameState.bombanime.challenges.map(c => ({
            id: c.id,
            name: c.name,
            description: c.description,
            reward: c.reward,
            letter: c.letter,
            // ⚠️ Le TYPE et le seuil. Sans eux, le gabarit ne peut pas écrire
            // la phrase d un défi qui n a pas de lettre — il affichait
            // « 10 persos en » suivi du vide.
            type: c.type,
            min: c.min || null,
            target: c.target,
            // Au départ rien n est gagné, donc rien n est dépensé. Explicite
            // plutôt qu absent : le gabarit lit ce champ, et `undefined` y
            // marchait par chance.
            completed: false,
            used: false
        }))
    });
    
    // Choisir un joueur aléatoire pour commencer
    const randomStartIndex = Math.floor(Math.random() * gameState.bombanime.playersOrder.length);
    gameState.bombanime.currentPlayerIndex = randomStartIndex;
    
    // Commencer avec le joueur aléatoire après un délai
    setTimeout(() => {
        // 🔥 FIX: Vérifier que la partie est toujours active avant de démarrer le premier tour
        if (!gameState.bombanime.active) {
            console.log('⚠️ BombAnime annulé pendant l\'intro - premier tour ignoré');
            return;
        }
        
        const alivePlayers = getAliveBombanimePlayers(gameState);
        if (alivePlayers.length < BOMBANIME_CONFIG.MIN_PLAYERS) {
            console.log('⚠️ Plus assez de joueurs vivants pour démarrer le premier tour');
            endBombanimeGame(gameState, alivePlayers[0] || null);
            return;
        }
        
        let firstPlayer = gameState.bombanime.playersOrder[randomStartIndex];
        
        // 🔥 FIX: Vérifier que le joueur choisi existe encore, sinon prendre le premier vivant
        const firstPlayerExists = Array.from(gameState.players.values()).find(p => p.playerId === firstPlayer && p.lives > 0);
        if (!firstPlayerExists) {
            console.log(`⚠️ Premier joueur ${firstPlayer} introuvable/mort - fallback sur premier joueur vivant`);
            firstPlayer = alivePlayers[0].playerId;
        }
        
        startBombanimeTurn(gameState, firstPlayer);
    }, 3000); // 3s avant le premier tour
    
    return { success: true };
}

// Terminer une partie BombAnime
async function endBombanimeGame(gameState, winner) {
    if (!gameState.bombanime.active) return;
    
    // Annuler le timeout
    if (gameState.bombanime.turnTimeout) {
        clearTimeout(gameState.bombanime.turnTimeout);
    }
    // Et la mèche, qui ne dépend d aucun tour : sans ça elle exploserait
    // encore une fois, sur un salon déjà au classement.
    if (gameState.bombanime.mecheTimeout) {
        clearTimeout(gameState.bombanime.mecheTimeout);
        gameState.bombanime.mecheTimeout = null;
    }
    gameState.bombanime.mecheFin = null;
    
    gameState.bombanime.active = false;
    
    const duration = Math.floor((Date.now() - gameState.gameStartTime) / 1000);
    
    console.log(`🏆 Fin BombAnime - Gagnant: ${winner ? winner.username : 'Aucun'}`);
    
    // Construire le classement
    const ranking = [];
    
    // Le gagnant en premier
    if (winner) {
        ranking.push({
            rank: 1,
            playerId: winner.playerId,
            username: winner.username,
            lives: winner.lives
        });
    }
    
    // Puis les éliminés (dans l'ordre inverse d'élimination)
    const eliminated = [...gameState.bombanime.eliminatedPlayers].reverse();
    eliminated.forEach((p, index) => {
        ranking.push({
            rank: index + 2,
            playerId: p.playerId,
            username: p.username,
            lives: 0
        });
    });
    
    // Stocker pour l'écran de fin
    gameState.winnerScreenData = {
        winner: winner ? {
            playerId: winner.playerId,
            username: winner.username,
            lives: winner.lives,
            avatarUrl: winner.avatarUrl || null
        } : null,
        ranking: ranking,
        duration: duration,
        gameMode: 'bombanime',
        serie: gameState.bombanime.serie,
        namesUsed: gameState.bombanime.persosTrouves
    };

    // Émettre le vainqueur immédiatement : l affichage ne doit rien attendre
    emitBombanimeGameEnded(gameState, {
        winner: winner ? {
            playerId: winner.playerId,
            username: winner.username,
            lives: winner.lives,
            avatarUrl: winner.avatarUrl || null
        } : null,
        ranking: ranking,
        duration: duration,
        serie: gameState.bombanime.serie,
        namesUsed: gameState.bombanime.persosTrouves,
    });

    // Le salon reste ouvert, comme au quiz : c'est lui qui porte le classement
    // final, le bouton Rejouer et le retour de ceux qui rafraîchissent. Le
    // fermer ici effaçait le jeton d'hôte dès le premier rechargement.

    const sortedPlayers = ranking.map(r => ({
        playerId: r.playerId,
        username: r.username
    }));


    // Reset
    resetBombanimeState(gameState);
    resetGameState(gameState);
}


// ============================================
// ⚡ RUSH — reconnaitre le plus de personnages d affilee
// ============================================
// Chacun avance a son rythme dans une sequence commune : la liste est la meme
// pour tous, seul le curseur differe. Un portrait rate n est donc pas retire de
// la liste, il est seulement depasse par celui qui l a rate.

// « MONKEY D. LUFFY » et « monkey d luffy » sont le meme nom.
function rushNormaliser(texte) {
    return String(texte || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // accents
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')                           // ponctuation, espaces
        // ⚠️ LES VOYELLES LONGUES SE REPLIENT, des DEUX côtés : Toujou, Toujo,
        // Tojou et Tojo valent tous « tojo » ; Ryuusei et Ryusei aussi. Les
        // romanisations s écrivent des trois façons et personne ne sait
        // laquelle le fichier a retenue (Adem, 7 déc. 2026). Avant, chaque
        // graphie demandait son alias à la main, et l oubli était la règle.
        // Ça n accepte que PLUS, jamais moins, et sans risque : chaque portrait
        // n est comparé qu à SES formes, jamais à celles d un autre.
        .replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u');
}

// Toutes les ecritures acceptees pour un personnage.
//
// ⚠️ L `id` N EN FAIT PAS PARTIE, et c est le piege de rushdata.json : il
// ressemble souvent au nom usuel — `nel` pour « Nelliel », `near` pour « N »,
// `rindou` pour « Rindo » — au point qu on le croit couvert. Il ne l est pas :
// c est une clef interne, rien d autre. Trois personnages etaient dans ce cas
// et refusaient le nom que tout le monde tape.
//
// ⚠️ Et on ne peut PAS « regler » ca en ajoutant l id aux formes : plusieurs
// ids ne sont pas des noms mais des clefs de desambiguisation — `makioze`,
// `rinitoshi`, `sakuramatou`, `lucy2`. Les accepter ferait passer des reponses
// que personne ne devrait pouvoir taper. Un alias ajoute a la main, cas par
// cas, est la seule bonne reponse.
function rushFormes(perso) {
    return [perso.nom, ...(perso.alias || [])].map(rushNormaliser).filter(Boolean);
}

// Tirage sans remise a l echelle du salon : on ne resert un portrait que
// lorsque tout le lot a defile.
function rushPiocher(gameState, combien) {
    // 🎵 Openings : le vivier est celui du module, des identifiants « op:… ».
    // Même tirage sans remise, même mémoire du salon.
    if (gameState.rush.contenu === 'openings' && rushOpening.estPret()) {
        const lotOp = rushOpening.lot(gameState.rush.opType);
        // ⚠️ Deux extraits du même anime ne se suivent pas : il en faut au moins
        // DEUX autres entre eux (Adem, 11 déc. 2026). Sinon la révélation de l'un
        // donnait la réponse du suivant.
        // ⚠️ L'ÉCART DÉPEND DU TYPE : 15 en OP, 8 en ED (61 séries seulement),
        // 15 en tout. Possible grâce au tirage PAR SÉRIE (voir rushTirerOpenings).
        const ecart = { OP: 15, ED: 8, tout: 15 }[gameState.rush.opType] || 8;
        if (lotOp.length) return rushTirerOpenings(gameState, lotOp, combien, id => (rushOpening.chanson(id) || {}).w, ecart);
    }
    const cle = RUSH_FILTRES[gameState.rush.filtre] ? gameState.rush.filtre : 'overall';
    const filtre = RUSH_FILTRES[cle];

    // 🎭 DEUX SORTES DE FILTRES, ET ILS NE SE CHOISISSENT PAS PAREIL.
    //
    // Les anciens (Big 3, Mainstream) designent des ANIMES : on prend tout ce
    // qui en vient. Les genres (Romance, et Sport ensuite) designent des
    // PERSONNAGES, un par un — un animé n est pas romantique en entier, et
    // trois noms y suffisent souvent.
    //
    // ⚠️ `parPersonnage: true` dit lequel des deux. Sans ce drapeau il
    // faudrait deviner a la forme — « animes vide » veut deja dire « tous »
    // pour `overall`, et un genre vide se serait donc comporte comme lui :
    // le filtre Romance aurait rendu les 481 portraits.
    //
    // ⚠️ ET « TOUT » N EST PLUS TOUT. Les personnages ajoutes POUR un genre
    // portent `exclusif: true` : ils ne sortent que sous leur filtre, jamais
    // dans une partie ordinaire. Sans ca, enrichir la Romance de vingt noms
    // diluerait d autant le tirage de tout le monde.
    const lot = filtre.parPersonnage
        ? RUSH_PERSOS.filter(p => (p.filtres || []).includes(cle))
        : filtre.animes.length
            ? RUSH_PERSOS.filter(p => filtre.animes.includes(p.anime) && !p.exclusif)
            : RUSH_PERSOS.filter(p => !p.exclusif);

    return rushTirer(gameState, lot.map(p => p.id), combien);
}

// Le tirage sans remise, commun aux portraits et aux openings : des identifiants.
// `famille` et `ecart` (facultatifs) : deux éléments de la même famille sont
// séparés d'au moins `ecart` autres. La mémoire des dernières familles vit dans
// le salon (`recentes`), parce que la séquence s'allonge par paquets : sans
// elle, la charnière entre deux paquets échapperait à la règle. Si aucun
// candidat ne la respecte (vivier trop petit), on prend quand même — un
// tirage ne doit jamais bloquer.
// 🎵 LE TIRAGE DES OPENINGS SE FAIT PAR SÉRIE (Adem, 12 déc. 2026, « le juste
// milieu »). On tire d'abord une série, pondérée par la RACINE CARRÉE de son
// nombre de chansons, puis une de ses chansons. Tirées chanson par chanson,
// Naruto sortait 1 OP sur 13 et 1 ED sur 6 ; ici 1 sur ~46 et ~1 sur 25, et une
// série à une chanson 1 sur ~200 au lieu de 1 sur 351.
// ⚠️ LA MÉMOIRE « DÉJÀ VU » EST PAR SÉRIE, PAS GLOBALE. Sans remise sur tout le
// vivier, chaque passage complet rejouerait les 27 OP de Naruto, donc la
// pondération s'annulerait sur la durée. Ici une série recharge ses seules
// chansons quand elle en a fait le tour.
// ⚠️ L'écart (séries récentes interdites) n'est plus plafonné par la plus grosse
// série : il ne cède que s'il interdit TOUTES les séries du vivier.
function rushTirerOpenings(gameState, ids, combien, famille, ecart) {
    const tire = [];
    const recentes = gameState.rush.recentes || (gameState.rush.recentes = []);
    const vus = new Set(gameState.rush.dejaVus);
    const parSerie = new Map();
    for (const id of ids) {
        const w = famille(id);
        if (!parSerie.has(w)) parSerie.set(w, []);
        parSerie.get(w).push(id);
    }
    for (let i = 0; i < combien; i++) {
        const interdites = new Set(recentes.slice(-ecart));
        let series = [...parSerie.keys()].filter(w => !interdites.has(w));
        if (!series.length) series = [...parSerie.keys()];
        let r = Math.random() * series.reduce((s, w) => s + Math.sqrt(parSerie.get(w).length), 0);
        let w = series[series.length - 1];
        for (const x of series) { r -= Math.sqrt(parSerie.get(x).length); if (r <= 0) { w = x; break; } }
        let libres = parSerie.get(w).filter(id => !vus.has(id));
        if (!libres.length) {                         // la série a fait le tour : elle seule recharge
            for (const id of parSerie.get(w)) vus.delete(id);
            libres = parSerie.get(w).slice();
        }
        const id = libres[Math.floor(Math.random() * libres.length)];
        vus.add(id);
        recentes.push(w);
        if (recentes.length > 40) recentes.shift();
        tire.push(id);
    }
    gameState.rush.dejaVus = [...vus];
    return tire;
}

function rushTirer(gameState, ids, combien, famille, ecart) {
    const tire = [];
    const recentes = gameState.rush.recentes || (gameState.rush.recentes = []);
    let restants = ids.filter(id => !gameState.rush.dejaVus.includes(id));
    for (let i = 0; i < combien; i++) {
        if (!restants.length) {                      // lot epuise : on recharge
            gameState.rush.dejaVus = [];
            restants = ids.slice();
        }
        let choix = restants;
        if (famille && ecart) {
            const interdites = recentes.slice(-ecart);
            const libres = restants.filter(x => !interdites.includes(famille(x)));
            if (libres.length) choix = libres;
        }
        const id = choix[Math.floor(Math.random() * choix.length)];
        restants.splice(restants.indexOf(id), 1);
        gameState.rush.dejaVus.push(id);
        if (famille) { recentes.push(famille(id)); if (recentes.length > 10) recentes.shift(); }
        tire.push(id);
    }
    return tire;
}

// 🎵 La limite d'un élément, en secondes. Openings : vingt secondes
// d'extrait plus la révélation de l'extrait d'avant, que le client joue avant
// de lancer le suivant.
function rushLimite(gameState) {
    return gameState.rush.contenu === 'openings' ? (gameState.rush.tempsSon || rushOpening.LIMITE_DEFAUT) + rushOpening.PAUSE_REVELATION : gameState.rush.tempsParPerso;
}
// Celle qu'on AFFICHE (le rail). ⚠️ En openings, LA MÊME que celle du serveur
// (Adem, 11 déc. 2026) : affichée sans la révélation, la barre finissait 0,9 s
// avant que le serveur ne tranche, et la fin du chrono semblait ne rien faire.
// Le rail part à l'arrivée de l'extrait, pendant la révélation du précédent :
// il couvre donc exactement ce que le serveur attend.
function rushLimiteAffichee(gameState) {
    return rushLimite(gameState);
}
function rushOpeningComptes() {
    return Object.fromEntries(rushOpening.TYPES.map(t => [t, rushOpening.compte(t)]));
}
// L'élément que ce joueur a sous les yeux (portrait ou chanson), en identifiant.
function rushIdCourant(gameState, playerId) {
    const etat = gameState.rush.joueurs.get(playerId);
    if (!etat) return null;
    const sequence = (gameState.rush.sequencePartagee
        ? gameState.rush.sequence
        : gameState.rush.sequencesJoueur.get(playerId)) || [];
    return sequence[etat.curseur] || null;
}

function rushPersoParId(id) {
    return RUSH_PERSOS.find(p => p.id === id) || null;
}

// Ce que le joueur doit voir : le portrait, jamais le nom.
// La séquence se rallonge d'elle-même quand on approche du bout.
//
// Elle était tirée une fois pour toutes, cent vingt portraits, et le joueur qui
// arrivait au bout se retrouvait devant une carte vide jusqu'à la fin de la
// manche. Il suffisait de marteler « passer » : à cinq clics par seconde on y
// est en moins d'une demi-minute. Un très bon joueur sur une manche de quatre-
// vingt-dix secondes pouvait y arriver aussi.
//
// « rushPiocher » sait déjà se recharger quand le lot est épuisé (il vide
// « dejaVus » et repart) : il n'y a donc rien à craindre pour un filtre étroit
// comme les Big 3, on retombera sur des visages déjà vus plutôt que sur rien.
function rushRallonger(gameState, playerId) {
    const perso = !gameState.rush.sequencePartagee;
    const sequence = perso
        ? gameState.rush.sequencesJoueur.get(playerId)
        : gameState.rush.sequence;
    if (!sequence) return null;
    const etat = gameState.rush.joueurs.get(playerId);
    // On rallonge AVANT d'être à sec : sinon la carte suivante manque le temps
    // d'un aller-retour, et l'on voit un trou.
    if (etat && sequence.length - etat.curseur <= 8) {
        sequence.push(...rushPiocher(gameState, RUSH_CONFIG.LONGUEUR_SEQUENCE));
    }
    return sequence;
}

function rushPortrait(gameState, playerId) {
    const etat = gameState.rush.joueurs.get(playerId);
    if (!etat) return null;
    const sequence = rushRallonger(gameState, playerId) || [];
    const id = sequence[etat.curseur];
    if (!id) return null;
    if (rushOpening.estChanson(id)) {
        const c = rushOpening.pourJoueur(id);
        // `apres` : le son et la jaquette de l'extrait SUIVANT, que le client
        // télécharge pendant qu'on écoute celui-ci. Sans ça, chaque passage
        // attendait le relais Deezer. Rien n'y dit la réponse : ce sont deux
        // jetons, et la jaquette sera de toute façon envoyée au tour suivant.
        const suivant = sequence[etat.curseur + 1];
        const apres = suivant && rushOpening.estChanson(suivant) ? rushOpening.pourJoueur(suivant) : null;
        return c ? { ...c, position: etat.curseur, apres } : null;
    }
    const perso = rushPersoParId(id);
    // Ni le nom du fichier, ni l anime. Le premier disait la reponse en toutes
    // lettres — « naruto.png » sous le portrait a nommer —, le second la reduisait
    // a une poignee de candidats. Et le client n affichait jamais l anime : il
    // partait pour rien.
    return perso ? { img: jetons.urlImage('rushpic', perso.img), position: etat.curseur } : null;
}

// Le multiplicateur qui s'appliquera à la PROCHAINE bonne réponse : un cran
// par tranche de dix réponses d'affilée. Réglage éteint, il vaut toujours 1 et
// le score suit la série pas à pas — le mode est alors celui d'avant, au point
// près.
function rushMultiplicateur(gameState, etat) {
    if (!gameState.rush.multiplicateur || !etat) return 1;
    return 1 + Math.floor(etat.serie / RUSH_CONFIG.MULT_PALIER);
}

function rushClassement(gameState) {
    return [...gameState.rush.joueurs.entries()]
        .map(([playerId, e]) => {
            const joueur = [...gameState.players.values()].find(p => p.playerId === playerId);
            return {
                playerId,
                // Le present d abord — il peut avoir change de pseudo —, sinon
                // celui retenu au depart. Un partant garde donc sa place et son nom.
                username: (joueur && joueur.username) || e.username || 'Joueur',
                // 🖼️ Nom NU : le client y colle le jeton de version en peignant.
                // Un partant garde le sien, comme il garde son pseudo.
                avatarUrl: (joueur && joueur.avatarUrl) || e.avatarUrl || null,
                record: e.record,
                serie: e.score,
                trouves: e.trouves,
            };
        })
        .sort((a, b) => b.record - a.record || b.trouves - a.trouves);
}

// Envoie a un seul joueur : chacun a son propre portrait a l ecran.
function rushVersJoueur(gameState, playerId, evt, payload) {
    for (const socketId of io.sockets.adapter.rooms.get(gameState.roomCode) || []) {
        const joueur = gameState.players.get(socketId);
        if (joueur && joueur.playerId === playerId) {
            const sock = io.sockets.sockets.get(socketId);
            if (sock) sock.emit(evt, payload);
        }
    }
    // 👁 Ce qui part vers un joueur part aussi vers ceux qui le SUIVENT. C'est
    // le point de passage du Rush, de Dive et de Clash pour l'individuel :
    // brancher ici couvre les trois sans toucher à leurs moteurs.
    if (gameState.spectateurs && gameState.spectateurs.size) {
        for (const [sid, s] of gameState.spectateurs) {
            if (s.attente || suiviDe(gameState, s) !== playerId) continue;
            const sock = io.sockets.sockets.get(sid);
            if (sock) sock.emit(evt, payload);
        }
    }
}

// La limite par portrait : depasse, la serie casse et on avance.
// L echeance est retenue en clair, et pas seulement dans le setTimeout : un
// joueur qui recharge doit retrouver le temps qu il lui restait.
function rushArmerLimite(gameState, playerId) {
    const ancien = gameState.rush.timeoutsPerso.get(playerId);
    if (ancien) clearTimeout(ancien);
    const etat = gameState.rush.joueurs.get(playerId);
    const limite = rushLimite(gameState);
    if (!limite) {
        if (etat) etat.limiteA = null;
        return;
    }

    if (etat) etat.limiteA = Date.now() + limite * 1000;
    const t = setTimeout(() => {
        if (!gameState.rush.active) return;
        rushAvancer(gameState, playerId, 'rate');
    }, limite * 1000);
    gameState.rush.timeoutsPerso.set(playerId, t);
}

// Avance d un portrait. « issue » decide du sort de la serie en cours :
//   'trouve' — nomme, la serie monte
//   'rate'   — passe ou laisse expirer, la serie casse
//   'joker'  — passe SANS casser : rien ne bouge que le curseur
//
// ⚠️ Un joker n incremente NI `serie` NI `trouves`. `serie` nourrit le
// multiplicateur : l avancer donnerait un cran gagne sans rien reconnaitre.
// Et `trouves` departage le classement a record egal — on y grimperait en
// esquivant, ce qui est l exact inverse de ce que le mode recompense.
// Le bareme d un portrait, SEPARE de l envoi du suivant.
//
// ⚠️ Le Master marque exactement comme un joueur, mais il n a pas d ecran ou
// poser un portrait : il lui faut le bareme sans l envoi. Les deux chemins
// partagent donc ce calcul. Deux copies auraient fini par diverger — et le
// classement en direct aurait compare deux baremes differents en se taisant.
function rushMarquer(gameState, etat, issue) {
    if (issue === 'trouve') {
        // Le multiplicateur se lit AVANT d'incrémenter : la dixième réponse
        // vaut encore un point, et c'est la onzième qui en vaut deux. Sinon le
        // palier s'appliquerait à la réponse qui l'ouvre.
        etat.score += rushMultiplicateur(gameState, etat);
        etat.serie++;
        etat.trouves++;
        if (etat.score > etat.record) etat.record = etat.score;
        // 🏆 LE SOMMET DE LA SERIE, retenu (docs/classement.md).
        //
        // ⚠️ `etat.serie` RETOMBE A ZERO a la premiere erreur — c est son
        // travail, elle nourrit le multiplicateur. A la fin de la manche elle
        // ne vaut donc que la derniere enfilade, pas la meilleure, et le
        // record « plus longue serie » n existait nulle part. Une ligne ici,
        // et il existe. Sans elle, chaque manche jouee lui etait perdue.
        if (etat.serie > (etat.serieMax || 0)) etat.serieMax = etat.serie;
    } else if (issue === 'rate') {
        etat.serie = 0;
        etat.score = 0;
        etat.rates++;
    }
    etat.curseur++;
}

// 🖼️ LA GALERIE DE FIN — ce qui vient de defiler devant CE joueur.
//
// ⚠️ ELLE SE NOTE AVANT `rushMarquer`, qui incremente le curseur : apres,
// `sequence[etat.curseur]` designe deja le portrait SUIVANT, et l on
// enregistrerait le visage d apres avec l issue de celui d avant.
//
// ⚠️ ET ELLE EST APPELEE DEPUIS `rushAvancer`, PAS DEPUIS `rushMarquer`. Le
// Master partage le second — il marque des points sans avoir de socket ni de
// sequence a lui. Lui tenir une galerie serait tenir la liste de portraits que
// personne n a vus.
//
// Le plafond n est pas de la prudence gratuite : un joueur qui martele
// « passer » avance de cinq portraits par seconde, soit trois cents sur une
// manche d une minute. Deux cents suffisent largement a une relecture, et
// au-dela c est une liste que personne ne lira.
const RUSH_VUS_MAX = 200;

function rushNoter(gameState, playerId, etat, issue) {
    const sequence = (gameState.rush.sequencePartagee
        ? gameState.rush.sequence
        : gameState.rush.sequencesJoueur.get(playerId)) || [];
    const id = sequence[etat.curseur];
    if (!id) return;
    if (!etat.vus) etat.vus = [];
    if (etat.vus.length >= RUSH_VUS_MAX) return;
    etat.vus.push({ id, issue });
}

// Ce qu on envoie a la fin : le nom en clair, enfin, et l adresse jetonnee.
// ⚠️ Le nom etait tu PENDANT la manche (`rushPortrait` n envoie ni le nom du
// fichier ni l anime) ; ici la manche est finie et c est tout l interet de
// l ecran. Mais l image garde son jeton : `/pic/<jeton>` est la seule adresse
// que le serveur sert pour `rushpic`.
// 🔍 Renvoie à UNE socket ce que son joueur peut relire sur le podium : la
// galerie du Rush, les étages d'Ascension ou les réponses de Dive. Appelée au
// retour d'un joueur pendant l'écran de fin (`register-authenticated`).
// ⚠️ À lui SEUL, jamais par `diffuser` : ces trois relectures sont
// personnelles, chacun a vu ses visages, grimpé sa tour, donné ses réponses.
// ⚠️ Les mêmes formes que les envois de fin de manche, champ pour champ : le
// client n'a qu'un récepteur par message, il ne doit pas voir la différence.
function renvoyerRelecture(gameState, socket, pid) {
    const mode = gameState.winnerScreenData && gameState.winnerScreenData.gameMode;
    try {
        const r = mode === 'rush' && gameState.rush;
        const er = r && r.joueurs && r.joueurs.get(pid);
        if (er && !er.master && (er.vus || []).length) socket.emit('rush-galerie', { galerie: rushGalerie(er) });

        const a = mode === 'ascension' && gameState.ascension;
        const pp = a && a.playerProgress && a.playerProgress[pid];
        if (pp && (a.floors || []).length) {
            socket.emit('ascension-relecture', {
                etages: ascension.relireLaTour(a, pp), resultats: pp.resultats || {}, arrete: pp.floor,
            });
        }

        const d = mode === 'dive' && gameState.dive;
        const ed = d && d.joueurs && d.joueurs.get(pid);
        if (ed && !ed.master && ed.resultats) {
            socket.emit('dive-relecture', { donnees: ed.donnees, resultats: ed.resultats, record: ed.record });
        }
    } catch (e) {
        // Une relecture qui ne revient pas coûte un bouton, pas la reconnexion.
        console.warn('⚠️ renvoyerRelecture :', e.message);
    }
}

function rushGalerie(etat) {
    return (etat.vus || []).map((v) => {
        if (rushOpening.estChanson(v.id)) {
            const i = rushOpening.info(v.id), c = rushOpening.pourJoueur(v.id);
            return i && c ? { nom: i.serie, anime: i.type + i.num + ' · ' + i.titre + ' — ' + i.artiste, img: c.img, issue: v.issue } : null;
        }
        const p = rushPersoParId(v.id);
        if (!p) return null;
        return {
            nom: p.nom,
            anime: p.anime || '',
            img: jetons.urlImage('rushpic', p.img),
            issue: v.issue,
        };
    }).filter(Boolean);
}

function rushAvancer(gameState, playerId, issue) {
    const etat = gameState.rush.joueurs.get(playerId);
    if (!etat) return;

    // 🎵 L'extrait qui s'achève, relevé AVANT `rushMarquer` (qui avance le
    // curseur) : sa révélation part avec le message. Jamais avant — le nom
    // de la série est la réponse.
    const idFini = rushIdCourant(gameState, playerId);
    const precedent = rushOpening.estChanson(idFini) ? { ...rushOpening.info(idFini), issue } : null;

    rushNoter(gameState, playerId, etat, issue);
    rushMarquer(gameState, etat, issue);

    const portrait = rushPortrait(gameState, playerId);
    rushVersJoueur(gameState, playerId, 'rush-portrait', {
        portrait,
        // « serie » reste le grand nombre affiché — c'est le score dès que le
        // multiplicateur est en jeu. Le client n'a donc pas deux compteurs à
        // tenir : réglage éteint, les deux valeurs sont égales de toute façon.
        serie: etat.score,
        mult: rushMultiplicateur(gameState, etat),
        record: etat.record,
        // ⚠️ `reussi` garde ses DEUX valeurs d'avant, et vaut `null` pour un
        // joker — comme au tout premier portrait. Le client teste `=== true`
        // et `=== false` : un joker ne tombe donc dans aucune des deux
        // branches, et c'est `joker` qui lui donne la sienne. Y faire passer
        // une troisième valeur aurait joué le son de l'échec sur un client
        // qui n'avait pas encore rechargé.
        reussi: issue === 'trouve' ? true : (issue === 'rate' ? false : null),
        joker: issue === 'joker',
        // ⚠️ `jokersRestants` (un compte) et `jokers` (le réglage, booléen) ne
        // doivent JAMAIS porter le même nom sur le fil : `rush-config` arrive
        // par un `Object.assign` côté client, et le réglage écraserait le
        // compte en silence — deux ampoules qui redeviennent allumées sans
        // que rien ne le dise.
        jokersRestants: etat.jokers,
        limite: rushLimiteAffichee(gameState),
        precedent,
    });

    // Le classement bouge a chaque bonne reponse : c est lui qui fait la course
    diffuser(gameState, 'rush-classement', { classement: rushClassement(gameState) });

    if (portrait) rushArmerLimite(gameState, playerId);
}

// ═══════════════════════════════════════════════════════════════════
// 🤖 LE MASTER DU RUSH — il n a pas de portrait a l ecran, il a un rythme
// ═══════════════════════════════════════════════════════════════════
// Une reponse toutes les 4 a 5 secondes, et des series qui montent de trois
// en trois : 3 ou 4 portraits puis il casse, 6 ou 7 puis il casse, 9 ou 10,
// et ainsi de suite. La cassure lui coute un tour comme au joueur — rater
// prend du temps, et un Master qui casserait gratuitement irait plus vite
// que celui qui reussit.
//
// Ce que ca donne : sur une manche de 60 s il finit vers 7, sur 120 s vers
// 10. Les deux chiffres ont ete calcules, pas ressentis.
//
// ⚠️ Il ne passe PAS par `rushAvancer` : celui-ci tire un portrait et
// l envoie a une socket que le Master n a pas. Il partage `rushMarquer`,
// qui porte le bareme — multiplicateur, record et serieMax compris.
//
// ⚠️ Son minuteur vit dans `rush.timeoutsPerso`, la ou vivent ceux des
// joueurs : c est ce qui le fait nettoyer par `terminerRush` sans une ligne
// de plus. Un champ a part aurait survecu a la fin de manche, et le Master
// aurait continue de marquer dans un salon rendu au repos.
const RUSH_MASTER = {
    MIN_MS: 4000,
    MAX_MS: 5000,
    // Chaque serie vise trois portraits de plus que la precedente.
    PAS: 3,
};

// 3-4, puis 6-7, puis 9-10… Le « ou » est un vrai tirage : deux manches de
// suite contre le meme Master ne doivent pas donner le meme score.
function rushMasterCible(cycle) {
    return RUSH_MASTER.PAS * cycle + Math.round(Math.random());
}

function rushMasterProgrammer(gameState, playerId) {
    if (!gameState.rush.active) return;
    const etat = gameState.rush.joueurs.get(playerId);
    if (!etat || !etat.master) return;

    const ancien = gameState.rush.timeoutsPerso.get(playerId);
    if (ancien) clearTimeout(ancien);

    const delai = RUSH_MASTER.MIN_MS
        + Math.random() * (RUSH_MASTER.MAX_MS - RUSH_MASTER.MIN_MS);

    const t = setTimeout(() => {
        // ⚠️ Relu ICI et pas seulement a l entree : la manche a pu se terminer
        // pendant l attente, et `terminerRush` a deja vide les minuteurs.
        if (!gameState.rush.active) return;
        const e = gameState.rush.joueurs.get(playerId);
        if (!e || !e.master) return;

        if (e.serie >= e.master.cible) {
            // La serie visee est atteinte : il la casse, et la suivante monte.
            rushMarquer(gameState, e, 'rate');
            e.master.cycle++;
            e.master.cible = rushMasterCible(e.master.cycle);
        } else {
            rushMarquer(gameState, e, 'trouve');
        }

        diffuser(gameState, 'rush-classement', { classement: rushClassement(gameState) });
        rushMasterProgrammer(gameState, playerId);
    }, delai);

    gameState.rush.timeoutsPerso.set(playerId, t);
}

function demarrerRush(gameState) {
    const joueurs = [...gameState.players.values()];
    if (joueurs.length < RUSH_CONFIG.MIN_PLAYERS) {
        return { success: false, error: 'Il faut au moins un joueur' };
    }

    gameState.rush.active = true;
    gameState.rush.joueurs = new Map();
    gameState.rush.sequencesJoueur = new Map();
    gameState.rush.sequence = rushPiocher(gameState, RUSH_CONFIG.LONGUEUR_SEQUENCE);

    for (const joueur of joueurs) {
        gameState.rush.joueurs.set(joueur.playerId, {
            // Le pseudo est copie ici : un joueur qui part reste au classement
            // avec son nom, alors que la liste des presents l a deja oublie.
            username: joueur.username,
            // « serie » compte les bonnes réponses d'affilée et ne sert qu'au
            // multiplicateur ; « score » est ce qu'on affiche et ce qui classe.
            curseur: 0, serie: 0, score: 0, record: 0, trouves: 0, rates: 0, limiteA: null,
            // 🖼️ Les portraits DE CE JOUEUR, dans l'ordre, pour la galerie de
            // fin. Chacun avance dans sa propre sequence : il n'y a pas de
            // liste commune a relire, elle doit etre tenue par joueur.
            // ⚠️ On n y range que l id et l issue, jamais une adresse d image :
            // les jetons de `jetons-images.js` se fabriquent a l ENVOI, et une
            // adresse retenue ici vieillirait avec le processus.
            vus: [],
            // ⚠️ Les jokers se rechargent A CHAQUE MANCHE, et c'est ici qu'ils
            // naissent : `demarrerRush` refait les états de zéro, donc une
            // seconde manche repart avec les deux. Réglage éteint, on en pose
            // zéro — le serveur refuse alors même un événement forgé.
            jokers: gameState.rush.jokers ? RUSH_CONFIG.JOKERS : 0,
            // 🤖 Le Master porte son plan de course ICI, dans son etat de
            // manche : il renait a chaque `demarrerRush`, comme les jokers.
            // Le garder sur le joueur du salon l aurait fait repartir d une
            // serie de douze a la deuxieme manche.
            // ⚠️ `estMaster` et non `estBot` : les bots de `dev-add-bots`
            // sont passifs, et dix d entre eux courant chacun sa serie
            // auraient transforme une mesure en course a onze.
            master: joueur.estMaster ? { cycle: 1, cible: rushMasterCible(1) } : null,
        });
        // ⚠️ Pas de sequence de portraits pour le Master : il n en regarde
        // aucun. Lui en piocher cent vingt serait du travail pour personne.
        if (!gameState.rush.sequencePartagee && !joueur.estMaster) {
            gameState.rush.sequencesJoueur.set(joueur.playerId,
                rushPiocher(gameState, RUSH_CONFIG.LONGUEUR_SEQUENCE));
        }
    }

    gameState.inProgress = true;
    gameState.initialPlayerCount = joueurs.length;
    gameState.rush.finA = Date.now() + gameState.rush.duree * 1000;

    diffuser(gameState, 'rush-game-started', {
        duree: gameState.rush.duree,
        finA: gameState.rush.finA,
        // ⚠️ Le temps QUI RESTE, en millisecondes, et pas seulement l'échéance.
        // `finA` est une date de l'horloge du SERVEUR : le client la comparait à
        // la sienne, si bien qu'une machine en retard de trois secondes voyait
        // « 3 s » au moment où la manche s'arrêtait. Avec le reste, le client
        // fabrique son échéance sur SA propre horloge, et l'écart disparaît.
        reste: Math.max(0, gameState.rush.finA - Date.now()),
        limite: rushLimiteAffichee(gameState),
        filtre: gameState.rush.filtre,
        contenu: gameState.rush.contenu,
        rendu: gameState.rush.rendu,
        multiplicateur: gameState.rush.multiplicateur,
        // Le RÉGLAGE, pas le compte : au départ tout le monde en a autant, et
        // c'est `rush-portrait` juste en dessous qui donne à chacun le sien.
        jokers: gameState.rush.jokers,
        // ⚠️ Le TOTAL vient d'ici et pas d'une constante du client : c'est lui
        // qui dessine les douilles, y compris celles déjà brûlées. Recopier le
        // 2 dans `app.js` ferait deux endroits à tenir, et le jour où il passe
        // à trois l'écran en annoncerait deux.
        jokersTotal: RUSH_CONFIG.JOKERS,
        classement: rushClassement(gameState),
    });

    // Chacun recoit son premier portrait, et sa limite demarre
    for (const joueur of joueurs) {
        // 🤖 Le Master n a ni portrait ni limite perso : il part sur son
        // propre rythme. Lui armer la limite l aurait fait casser sa serie
        // toutes les huit secondes, sur un minuteur qu il ne regarde pas.
        if (joueur.estMaster) {
            rushMasterProgrammer(gameState, joueur.playerId);
            continue;
        }
        const portrait = rushPortrait(gameState, joueur.playerId);
        const etat = gameState.rush.joueurs.get(joueur.playerId);
        rushVersJoueur(gameState, joueur.playerId, 'rush-portrait', {
            portrait, serie: 0, record: 0, mult: 1, reussi: null,
            joker: false, jokersRestants: etat ? etat.jokers : 0,
            limite: rushLimiteAffichee(gameState),
        });
        rushArmerLimite(gameState, joueur.playerId);
    }

    if (gameState.rush.timeoutFin) clearTimeout(gameState.rush.timeoutFin);
    gameState.rush.timeoutFin = setTimeout(() => terminerRush(gameState),
        gameState.rush.duree * 1000);

    console.log(`⚡ Rush lance dans ${gameState.roomCode} : ${joueurs.length} joueur(s), ${gameState.rush.duree}s, filtre ${gameState.rush.filtre}`);
    return { success: true };
}

function terminerRush(gameState) {
    if (!gameState.rush.active) return;
    gameState.rush.active = false;

    if (gameState.rush.timeoutFin) clearTimeout(gameState.rush.timeoutFin);
    gameState.rush.timeoutFin = null;
    for (const t of gameState.rush.timeoutsPerso.values()) clearTimeout(t);
    gameState.rush.timeoutsPerso = new Map();

    const classement = rushClassement(gameState);
    const gagnant = classement[0] || null;

    gameState.winnerScreenData = {
        gameMode: 'rush',
        winner: gagnant ? { username: gagnant.username, record: gagnant.record } : null,
        classement,
        duree: gameState.rush.duree,
        filtre: gameState.rush.filtre,
    };

    diffuser(gameState, 'rush-game-ended', gameState.winnerScreenData);

    // 🖼️ ⚠️ LA GALERIE PART JOUEUR PAR JOUEUR, et elle ne peut pas faire
    // autrement : chacun avance dans SA sequence, donc personne n a vu les
    // memes visages. Un `diffuser` aurait envoye la liste d un seul a tout le
    // monde — ou, pire, celle du dernier calcule.
    // ⚠️ Et elle part APRES `rush-game-ended` : le client monte l ecran de fin
    // sur ce message-la, et une galerie arrivee avant n aurait eu aucun
    // endroit ou se ranger.
    for (const [pid, etat] of gameState.rush.joueurs) {
        // ⚠️ `etat.master` ET NON `etat.estMaster` : le drapeau du joueur
        // s appelle `estMaster`, mais l etat de manche range son plan de
        // course sous `master`. Un `etat.estMaster` serait toujours
        // indefini — la garde ne garderait rien.
        if (etat.master) continue;               // il n a pas d ecran
        rushVersJoueur(gameState, pid, 'rush-galerie', { galerie: rushGalerie(etat) });
    }

    recordFinishedGame({
        mode: 'rush',
        playersCount: gameState.initialPlayerCount || classement.length,
        winnerName: gagnant ? gagnant.username : null,
        duration: gameState.rush.duree,
        // ⚠️ `rushClassement` trie et rend des playerId : le premier est le
        // vainqueur meme s il a quitte la manche, et c est voulu — son record
        // tient.
        gagnants: gagnant && gagnant.playerId ? [gagnant.playerId] : [],
        ordre: classement.map((l) => l.playerId),
        gameState,
    });

    gameState.inProgress = false;
    console.log(`⚡ Rush termine dans ${gameState.roomCode} : ${gagnant ? gagnant.username + ' avec ' + gagnant.record : 'personne'}`);
}

function resetRushState(gameState) {
    if (gameState.rush.timeoutFin) clearTimeout(gameState.rush.timeoutFin);
    for (const t of gameState.rush.timeoutsPerso.values()) clearTimeout(t);
    gameState.rush.active = false;
    gameState.rush.sequence = [];
    gameState.rush.sequencesJoueur = new Map();
    gameState.rush.joueurs = new Map();
    gameState.rush.timeoutsPerso = new Map();
    gameState.rush.timeoutFin = null;
    gameState.rush.finA = null;
}

// Reset l'état BombAnime
function resetBombanimeState(gameState) {
    if (gameState.bombanime.turnTimeout) {
        clearTimeout(gameState.bombanime.turnTimeout);
    }
    if (gameState.bombanime.mecheTimeout) {
        clearTimeout(gameState.bombanime.mecheTimeout);
        gameState.bombanime.mecheTimeout = null;
    }
    // ⚠️ On garde « meche » et « mecheB » : ce sont des RÉGLAGES du salon,
    // pas de l état de la partie. Les effacer ici remettrait l hôte en
    // « par tour » à chaque relance, sans qu il comprenne pourquoi.
    gameState.bombanime.mecheFin = null;
    gameState.bombanime.mecheTotal = 0;
    
    gameState.bombanime.active = false;
    gameState.bombanime.playersOrder = [];
    gameState.bombanime.currentPlayerIndex = 0;
    gameState.bombanime.currentPlayerId = null;
    gameState.bombanime.usedNames = new Set();
    gameState.bombanime.persosTrouves = 0;
    // 🏆 Le compte PAR JOUEUR repart lui aussi (docs/classement.md) : sans
    // ca, la deuxieme manche d un salon aurait herite des personnages de la
    // premiere, et le record aurait grossi sans qu on rejoue.
    gameState.bombanime.persosParJoueur = new Map();
    gameState.bombanime.playerAlphabets = new Map();
    gameState.bombanime.playerLastAnswers = new Map();
    gameState.bombanime.turnTimeout = null;
    gameState.bombanime.turnId = 0;
    gameState.bombanime.turnStartTime = null;
    gameState.bombanime.lastValidName = null;
    gameState.bombanime.lettreImposee = null;
    gameState.bombanime.bombDirection = 1;
    gameState.bombanime.isPaused = false;
    gameState.bombanime.eliminatedPlayers = [];
}


const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 🔄 LE SITE A REDÉMARRÉ : tout le monde recharge, en partie ou non (Adem, 31 déc. 2026). La partie est
// morte avec l ancien processus, et sans ça un onglet se rebranchait en gardant l ancienne version.
// La page retient la première valeur reçue ; une autre, et elle se recharge (app.js, « version »).
const DEMARRAGE = Date.now().toString(36);
const RAPPELS_IP = new Map();   // les pages d avant ce mécanisme : dix rechargements au plus par adresse
brancherAmis();
io.on('connection', (socket) => {
    amis.ecouter(socket);
    socket.emit('version', DEMARRAGE);
    if (!socket.handshake.query.maj) {
        const de = socket.handshake.headers['x-forwarded-for']?.split(',')[0] || socket.handshake.address, n = RAPPELS_IP.get(de) || 0;
        if (n < 10) { RAPPELS_IP.set(de, n + 1); socket.emit('force-refresh'); }
    }
    // 🛡️ Protection anti-spam connexions
    const ip = socket.handshake.headers['x-forwarded-for']?.split(',')[0] || socket.handshake.address;
    const currentConnections = connectionsByIP.get(ip) || 0;

    if (currentConnections >= MAX_CONNECTIONS_PER_IP) {
        console.log(`⚠️ Connexion refusée - Trop de connexions depuis ${ip} (${currentConnections})`);
        // Le client était coupé sans un mot : il restait à attendre dans le vide
        socket.emit('error', { message: 'Trop de connexions depuis ce réseau' });
        setTimeout(() => socket.disconnect(true), 100);
        return;
    }

    connectionsByIP.set(ip, currentConnections + 1);
    noterLangue(ip, socket.handshake.headers['accept-language']);

    // 📡 Suivre (ou cesser de suivre) la liste des salons ouverts. En
    // entrant, on reçoit tout de suite l'état actuel : le minuteur, lui,
    // n'envoie qu'aux changements.
    socket.on('suivre-salons', (oui) => {
        if (oui) {
            socket.join(SUIVI_SALONS);
            socket.emit('salons-ouverts', { salons: listeSalonsOuverts() });
        } else socket.leave(SUIVI_SALONS);
    });
    console.log(`🔌 Nouveau socket connecté: ${socket.id} (IP: ${ip}, connexions: ${currentConnections + 1})`);
    // ── 🛡️ Le débit d'une socket ──
    //
    // Le plafond par IP ne compte que les connexions ouvertes : une seule
    // suffisait ensuite à envoyer des milliers d'événements par seconde. Sur un
    // seul dyno, dont la boucle est partagée par tous les salons, un client
    // bricolé pouvait faire ramer les parties des autres sans jamais approcher
    // le plafond de connexions.
    //
    // Un seau à jetons par socket, posé en amont de tous les gestionnaires : il
    // se remplit de EVENEMENTS_PAR_SECONDE jetons par seconde et en contient
    // RAFALE au plus. Un événement coûte un jeton ; sans jeton, il est jeté en
    // silence — répondre coûterait justement ce qu'on cherche à éviter, et une
    // connexion qui hoquette peut légitimement envoyer une salve.
    //
    // Le silence a une limite : au-delà de REFUS_AVANT_COUPURE refus, ce n'est
    // plus un accident de réseau et la socket est fermée. « disconnect » est un
    // événement réservé de socket.io : il ne passe pas par ce filtre, une socket
    // muselée peut donc toujours partir proprement.
    let jetons = RAFALE;
    let dernierRemplissage = Date.now();
    let refuses = 0;

    socket.use((paquet, suite) => {
        const maintenant = Date.now();
        jetons = Math.min(RAFALE, jetons + ((maintenant - dernierRemplissage) / 1000) * EVENEMENTS_PAR_SECONDE);
        dernierRemplissage = maintenant;

        if (jetons < 1) {
            refuses++;
            // Une ligne à l'entrée dans le rouge, une à la coupure : de quoi
            // repérer un abus dans le journal sans le noyer sous lui-même.
            if (refuses === 1 || refuses === REFUS_AVANT_COUPURE) {
                console.warn(`⚠️ Débit dépassé — ${socket.id} (IP ${ip}), ${refuses} événement(s) jeté(s), dernier « ${paquet[0]} »`);
            }
            if (refuses >= REFUS_AVANT_COUPURE) socket.disconnect(true);
            return;   // sans « suite() », le gestionnaire n'est jamais appelé
        }

        jetons -= 1;
        suite();
    });

    // 🔥 NOUVEAU: Événement pour enregistrer l'authentification
    // ⚠️ L'HEURE DU SERVEUR, sur demande.
    //
    // Plusieurs modes envoient une ÉCHÉANCE ABSOLUE — `finA` du Rush,
    // `timerEndTime` et `bloqueJusqua` d'Ascension. Le client les comparait à
    // son propre `Date.now()`, ce qui revient à supposer les deux machines à
    // l'heure. Elles ne le sont pas : une horloge en retard de trois secondes
    // affichait « 3 s » au moment où le serveur coupait la manche, et la jauge
    // d'Ascension s'arrêtait avant le bout.
    //
    // Le client mesure l'écart une fois à la connexion et l'applique ensuite
    // partout. Corriger le décalage À LA SOURCE évite d'avoir à envoyer un
    // temps restant dans chacune des six émissions concernées — et tout
    // minuteur ajouté plus tard en profite sans rien faire.
    socket.on('horloge', (rien, repondre) => {
        if (typeof repondre === 'function') repondre(Date.now());
    });

    // 🚪 Le navigateur vient de revoquer sa session : la preuve posee sur
    // cette socket tombe, et le losange avec elle. Sans ce message, l onglet
    // restait un inscrit aux yeux du serveur jusqu a sa fermeture — il
    // entrait dans un salon ferme aux invites en affichant « Profil local ».
    socket.on('compte-deconnecte', () => oublierCompteDeLaSocket(socket));

    // 🖼️ Le fond d accueil de ce compte, pour l onglet Comptes du panneau. Rien n en revient.
    socket.on('mon-fond', (d) => {
        if (!socket.data.compteId || !d || typeof d.fond !== 'string') return;
        comptes.noterFond(socket.data.compteId, d.appareil, d.fond).catch(() => {});
    });

    socket.on('register-authenticated', (data) => {
        // Le pseudo passe au tamis dès l'entrée : tout ce qui suit le reprend.
        if (data) data.username = pseudoPropre(data.username) || 'Joueur';
        authenticatedUsers.set(socket.id, {
            playerId: data.playerId,
            username: data.username,
            avatar: data.avatar || null
        });

        // 👤 LE COMPTE — vérifié à part, et JAMAIS cru sur parole.
        //
        // ⚠️ Le reste de ce gestionnaire est SYNCHRONE et doit le rester : il
        // rebranche la socket du joueur sur son entrée de salon, et tout ce
        // qui suit en dépend. La vérification du jeton, elle, demande un
        // aller-retour à Supabase. On la lance donc à côté et on applique le
        // résultat quand il arrive — le joueur est simplement un invité
        // pendant les deux cents millisecondes que ça prend.
        //
        // ⚠️ ET LE playerId DOIT CORRESPONDRE AU PORTEUR DU JETON. Sans ce
        // contrôle, un client bricolé annoncerait l'identifiant d'un inscrit
        // avec SON propre jeton et porterait le losange de quelqu'un d'autre.
        // Le jeton dit qui l'on est ; le champ `playerId` n'est qu'une
        // déclaration.
        if (data && data.jeton && comptes.ACTIF) {
            // ⏳ LA VERIFICATION EN COURS EST RETENUE SUR LA SOCKET, et c est
            // `join-lobby` qui l attend. Elle demande un aller-retour a
            // Supabase — deux cents millisecondes — et par le LIEN
            // D INVITATION le joueur arrive dans le salon avant qu elle ne
            // soit revenue : la porte le prenait alors pour un invite et le
            // refusait, alors qu il etait bel et bien connecte. En saisissant
            // le code a la main il passait, parce que taper quatre lettres
            // prend plus de temps que la verification.
            socket.data.compteEnCours = comptes.identifier(data.jeton, {
                avatar: data.avatar || null,
                // 🏷️ LE PSEUDO DU JEU, et c'est la PREMIÈRE des deux couches
                // de synchronisation. Il n'était pas envoyé du tout : la
                // colonne restait figée sur le nom Discord du premier login,
                // et le panneau montrait un pseudo que plus personne ne
                // portait. Celui du fournisseur ne sert plus que d'amorce,
                // quand le compte est tout neuf (server-comptes.js).
                pseudo: data.username,
                // Posé par `setPseudo` seulement : une connexion ne renomme pas le compte.
                pseudoChoisi: data.pseudoChoisi === true,
                // ⚠️ Le tamis s'applique aux DEUX — celui du jeu comme celui
                // du fournisseur. Un pseudo Discord peut être déplacé lui
                // aussi, et il s'affichera sur l'écran d'un streamer.
                nettoyer: pseudoPropre,
            }).then((r) => {
                if (!r || r.playerId !== data.playerId) return;
                // 👤 LA PREUVE SE POSE SUR LA SOCKET, et c est elle que la
                // porte lira. `marquerCompte` ne fait plus que deux choses :
                // retenir que cet identifiant a un compte, et allumer le
                // losange sur l entree DE CETTE SOCKET.
                socket.data.compteId = data.playerId;
                // 🏷️ Le nom du COMPTE fait foi, pas celui que ce navigateur a gardé. Changé ici,
                // il part aussi aux autres navigateurs ouverts sur le même compte.
                socket.data.comptePseudo = pseudoPropre((r.profil && r.profil.pseudo) || '') || null;
                if (data.pseudoChoisi === true && socket.data.comptePseudo) {
                    for (const [, s] of io.sockets.sockets) {
                        if (s === socket || !s.data || s.data.compteId !== data.playerId) continue;
                        s.data.comptePseudo = socket.data.comptePseudo;
                        s.emit('compte-pseudo', { pseudo: socket.data.comptePseudo });
                    }
                }
                marquerCompte(data.playerId, socket.id);
                // ⚠️ Le profil part vers CETTE socket seulement, jamais au
                // salon : les statistiques d'un joueur ne regardent que lui.
                // Et on n'envoie PAS le niveau — il se déduit de l'XP, des
                // deux côtés, depuis le même `src/script/niveaux.js`.
                //
                // déduisent de rien. Ce sont les deux seules choses qu'un
                // compte porte en base et que le client ne peut pas trouver
                // tout seul.
                if (r.profil) {
                    socket.emit('compte-profil', {
                        pseudo: socket.data.comptePseudo || undefined,
                        parties: r.profil.parties || 0,
                        victoires: r.profil.victoires || 0,
                        xp: r.profil.xp || 0,
                        rubis: r.profil.rubis || 0,
                        titre: r.profil.titre || null,
                        titrePrefixe: r.profil.titre_prefixe || titres.TITRE_DEPART.prefixe,
                        titreSuffixe: r.profil.titre_suffixe || titres.TITRE_DEPART.suffixe,
                    });
                }
                // 🎨 Ce qu il porte : pour lui (son accueil) et pour son salon.
                chargerCosmetiques(socket, data.playerId);
            }).catch(() => { /* réseau coupé : il reste un invité */ })
                .finally(() => { if (socket.data) socket.data.compteEnCours = null; });
        }

        // 🔥 FIX: Auto-remap socket.id if player already in gameState.players with old socket
        // La socket est neuve : on ignore encore sa room. On la retrouve par le
        // joueur lui-même, présent dans un salon ou dans aucun.
        //
        // ⚠️ IL PEUT ÊTRE DANS PLUSIEURS SALONS À LA FOIS, et c'est le cas
        // courant, pas un cas tordu : un joueur qui quitte une partie y reste
        // inscrit — un joueur EN PARTIE est conservé quoi qu'il arrive, et un
        // salon vide ne se referme qu'au bout de dix minutes. Il ouvre un
        // autre salon dans la foulée, verrouille son téléphone, et sa socket
        // revient.
        //
        // Un `.find()` rendait alors le PREMIER salon de la Map, c'est-à-dire
        // le plus ancien : on le rebranchait sur la partie qu'il venait de
        // quitter, pendant que celle qu'il joue le comptait déconnecté. Mesuré
        // en rejouant deux fois `test:codanime-salon` sur le même serveur —
        // la seconde ne retrouvait jamais son plateau.
        //
        // On classe donc les candidats : d'abord celui où il est ENCORE
        // branché (aucun `disconnectedAt`), sinon la coupure la plus FRAÎCHE,
        // et à égalité le salon le plus récent.
        const entree = (r) => [...r.players.values()].find(p => p.playerId === data.playerId);
        // 🪑 ⚠️ LE JETON DE SIEGE FILTRE LES CANDIDATS, et c est le seul
        // endroit de ce gestionnaire ou il intervient. Un salon ou le joueur
        // figure mais dont il ne porte pas le jeton n est tout simplement pas
        // un candidat : la suite — le classement par fraicheur, le transfert
        // de l entree — ne le voit jamais.
        // ⚠️ Filtrer ICI plutot que juste avant le transfert n est pas un
        // detail : plus bas, la socket a deja rejoint la room et pose son
        // `socket.data.roomCode`. Un refus a ce moment-la aurait laisse une
        // socket branchee sur un salon qu elle n a pas le droit d ecouter.
        const candidats = data.playerId
            ? [...rooms.values()].filter(r => !!entree(r) && siegeProuve(data, r, entree(r)))
            : [];

        // ⚠️ LE CLIENT SAIT, LUI, quel salon il joue : il le porte dans son
        // `localStorage` et l'envoie désormais ici. On le croit — mais SEULEMENT
        // s'il y figure déjà : le code ne donne aucun droit nouveau, il ne fait
        // que choisir parmi les salons où le joueur est DÉJÀ inscrit. Sans ce
        // garde-fou, une socket bricolée se rattacherait à n'importe quel salon
        // en citant son code, qui s'affiche à l'écran pendant un direct.
        const annonce = data.roomCode
            ? candidats.find(r => r.roomCode === String(data.roomCode).toUpperCase())
            : null;
        // ⚠️ TROIS ÉTATS, et le deuxième est celui qui a fait échouer la
        // première version. Quitter un SALON ne pose pas de `disconnectedAt`
        // — ça n'arrive qu'en partie ; en salon on arme un `pendingRemoval`
        // et le joueur s'efface une minute plus tard. L'entrée qu'il laisse
        // derrière lui ressemble donc, champ pour champ, à celle de quelqu'un
        // de branché. Sans ce premier test, l'ancien salon repassait devant.
        const fraicheur = (r) => {
            const p = entree(r);
            if (!p) return -1;
            if (p.pendingRemoval) return 0;          // parti, en sursis
            if (!p.disconnectedAt) return Infinity;  // encore branché
            return p.disconnectedAt;                 // coupé : le plus frais gagne
        };
        candidats.sort((a, b) => (fraicheur(b) - fraicheur(a)) || ((b.creeA || 0) - (a.creeA || 0)));
        // L'ordre : ce que la socket dit déjà, ce que le client annonce, puis
        // la déduction. Le dernier terme reste pour les vieux onglets, qui
        // n'envoient pas encore de code.
        const gameState = roomDeSocket(socket) || annonce || candidats[0] || null;

        // ⚠️ Pas de « && gameState.isActive » ici. Un salon peut légitimement
        // avoir « isActive » à faux tout en gardant ses joueurs : c'est le cas
        // à la fin d'une Classique SANS VAINQUEUR, où le serveur referme le
        // salon sans le vider. Une reconnexion tombant dans cette fenêtre était
        // ignorée, et le joueur restait orphelin — sa socket neuve n'était
        // rattachée à rien. Le salon a de toute façon été retrouvé par le
        // playerId juste au-dessus : s'il existe, le joueur en fait partie.
        if (data.playerId && gameState) {
            socket.data.roomCode = gameState.roomCode;
            socket.join(gameState.roomCode);
            for (const [oldSocketId, player] of gameState.players.entries()) {
                if (player.playerId === data.playerId && oldSocketId !== socket.id) {
                    // Transfer player entry to new socket.id
                    const previousAnswer = gameState.answers.get(oldSocketId);
                    const oldBonusData = gameState.playerBonuses.get(oldSocketId);
                    const oldChallengesData = gameState.playerChallenges ? gameState.playerChallenges.get(oldSocketId) : null;
                    
                    gameState.players.delete(oldSocketId);
                    gameState.answers.delete(oldSocketId);
                    
                    player.socketId = socket.id;
                    gameState.players.set(socket.id, player);
                    
                    if (previousAnswer) gameState.answers.set(socket.id, previousAnswer);
                    if (oldBonusData) {
                        gameState.playerBonuses.set(socket.id, oldBonusData);
                        gameState.playerBonuses.delete(oldSocketId);
                    }
                    if (oldChallengesData) {
                        gameState.playerChallenges.set(socket.id, oldChallengesData);
                        gameState.playerChallenges.delete(oldSocketId);
                    }
                    
                    // Cancel pending removal
                    if (player.pendingRemoval) {
                        clearTimeout(player.pendingRemoval);
                        delete player.pendingRemoval;
                    }
                    delete player.disconnectedAt;
                    delete player.disconnectedSocketId;
                    
                    
                    console.log(`🔄 Auto-remap: ${data.username} ${oldSocketId} → ${socket.id}`);
                    broadcastLobbyUpdate(gameState);

                    // 🕵️ CODANIME : on lui RENVOIE sa vue sur-le-champ.
                    //
                    // ⚠️ C'est le serveur qui pousse, et non le client qui
                    // demande, parce que la demande arrivait trop tôt.
                    // `codanime-get-state` fait `players.get(socket.id)` : tant
                    // que la ligne juste au-dessus n'a pas rebranché le joueur
                    // sur sa socket neuve, elle rend `undefined` et le serveur
                    // SORT EN SILENCE. Celui qui rafraîchissait en pleine
                    // partie restait donc sans plateau et sans chrono jusqu'au
                    // tour suivant — le premier `diffuserEtat` qui passait.
                    //
                    // ⚠️ Et le client ne pouvait pas non plus la demander plus
                    // tard de lui-même : sa demande est gardée par
                    // `lobbyMode === 'codanime'`, or `lobbyMode` vient de
                    // `/game/state`, qui est une requête à part. À la course
                    // entre les deux, un arrivant n'émettait jamais rien.
                    //
                    // Ici il n'y a plus de course : le joueur VIENT d'être
                    // rattaché, à la ligne précédente.
                    // 🎨 Ce que porte chacun ici (18 déc. 2026) : la table ne partait qu'au
                    // `join-lobby`, qu'un rafraîchissement EN PARTIE ne rejoue pas — on revenait
                    // sans les cadres des autres, et ils ne réapparaissaient qu'à leur propre retour.
                    socket.emit('cosmetiques-salon', cosmetiquesDuSalon(gameState));
                    if (gameState.codanime && gameState.codanime.active) {
                        socket.emit('codanime-etat',
                            codanime.etatPourLeClient(gameState, data.playerId));
                    }
                    // ⚔️ CLASH — même défaut, trouvé au rendu le 7 déc. 2026,
                    // et il est ANTÉRIEUR au repli des deux réglages en un.
                    // Les listes du tiroir (les axes et leurs filtres) ne
                    // partent que par `clash-config`, lui-même émis par les
                    // seules routes `set-*`, et par `reglagesDuSalon`, que
                    // seule la RÉPONSE à `toggle-game` porte. Un hôte qui
                    // rafraîchit sa page en salon n'a donc reçu ni l'une ni
                    // l'autre : la ligne « Thème » affichait sa valeur et
                    // n'offrait AUCUN bouton. On ne pouvait même pas s'en
                    // sortir en cliquant, puisqu'il n'y avait rien à cliquer
                    // — il fallait toucher un autre réglage pour que les
                    // listes reviennent par la bande.
                    // ⚠️ `diffuserReglagesClash` et non un `emit` à cette
                    // socket : c'est la même fonction que les quatre routes,
                    // donc une seule forme de message à tenir à jour. Les
                    // autres du salon la reçoivent deux fois, ce qui ne coûte
                    // qu'un rendu identique.
                    if (gameState.lobbyMode === 'clash' && !gameState.inProgress) {
                        diffuserReglagesClash(gameState);
                    }
                    // 闘 Le défi en cours, poussé d'ici pour la même raison que Codanime.
                    if (gameState.lobbyMode === 'rumble' && gameState.rumble.active) {
                        socket.emit('rumble-reprise', rumble.etatPour(gameState, data.playerId));
                    }
                    // 🔍 LES RELECTURES DE FIN — même défaut, trouvé le
                    // 7 déc. 2026 avec le nouveau podium. La galerie du Rush,
                    // les étages d'Ascension et les réponses de Dive partent
                    // UNE FOIS, joueur par joueur, à la fin de la manche. Le
                    // classement survit au rafraîchissement (`winnerScreenData`)
                    // mais pas elles : le podium revenait sans son bouton
                    // « Voir les personnages », qui n'apparaît que s'il y a de
                    // quoi relire. Les données restent dans l'état du salon
                    // jusqu'au départ de la manche suivante : on les renvoie.
                    if (gameState.winnerScreenData) renvoyerRelecture(gameState, socket, data.playerId);
                    break;
                }
            }
        }
        
        console.log(`✅ Utilisateur authentifié enregistré: ${data.username} (${socket.id})`);
    });


    // Rejoindre le lobby
    socket.on('join-lobby', async (data) => {
        // Le code fait foi : c'est la seule chose qu'un arrivant connaisse.
        // L'hôte, lui, a déjà sa room et repasse par ici pour y entrer aussi.
        // Le code fait foi. L'hôte peut aussi se présenter avec son jeton :
        // il tient déjà le salon, il n'a pas à ressaisir son propre code.
        const gameState = roomParCode(data.code) || roomParJeton(data.hostToken);
        if (!gameState || !gameState.isActive) {
            return socket.emit('error', { message: 'Code de salon invalide', badCode: true });
        }

        // 👁 Une partie en cours n'est plus une porte close dans les modes où l'on
        // peut REGARDER (`MODES_SPECTATEUR`) : l'arrivant y entre en spectateur,
        // plus bas, après la vérification du code et de l'exclusion.
        if (gameState.inProgress && !MODES_SPECTATEUR.has(gameState.lobbyMode)) {
            return socket.emit('error', { message: 'Partie déjà en cours' });
        }
        // ⏳ Un salon qui se remplit est vivant, même si l'hôte attend sans
        // toucher à rien : c'est le streamer qui patiente pendant que son chat
        // arrive. Le podium, lui, n'est pas prolongé par un arrivant.
        gameState.derniereActivite = Date.now();

        // Le même tamis qu'à l'écran, mais celui-ci, personne ne le contourne.
        // Il vient après la porte close : à un retardataire, savoir que la
        // partie a commencé est plus utile qu'un avis sur son pseudo.
        const pseudo = pseudoPropre(data.username);
        if (!pseudo) {
            return socket.emit('error', { message: "Ce pseudo n'est pas accepté. Choisis-en un autre.", badPseudo: true });
        }
        data.username = pseudo;

        // 🔑 Vérification du code de salon (l'hôte le transmet, il n'a rien à saisir)
        if (data.code !== undefined && data.code !== null && !data.isHost) {
            const given = String(data.code).trim().toUpperCase();
            if (given !== gameState.roomCode) {
                return socket.emit('error', { message: 'Code de salon invalide', badCode: true });
            }
        }
        
        // 🚫 EXCLU IL Y A MOINS DE 15 S : refusé, quel que soit le chemin (lien
        // /XXXX rechargé, code retapé). Décidé ICI, côté serveur, sur le
        // playerId — rafraîchir la page n'y change rien. Au-delà, il peut
        // revenir : un délai court couvre l'erreur de clic sans rien à gérer
        // (Adem, 20 déc. 2026). Seul un nouveau playerId (navigation privée)
        // passe, et il faut alors se refaire un pseudo.
        const finExclusion = gameState.exclus && gameState.exclus.get(data.playerId);
        if (finExclusion) {
            const reste = finExclusion - Date.now();
            if (reste > 0) {
                return socket.emit('error', { exclu: true, message: `Tu as été exclu de ce salon. Réessaie dans ${Math.ceil(reste / 1000)} s.` });
            }
            gameState.exclus.delete(data.playerId);
        }

        // 👁 SPECTATEUR (20 déc. 2026). Partie en cours : on regarde, on ne joue
        // pas. Il vit dans `gameState.spectateurs`, JAMAIS dans `players` —
        // compteurs, révélation anticipée, cercle de BombAnime, XP : rien ne le
        // voit. Sa socket rejoint la room, donc il entend toutes les diffusions,
        // et chaque geste de jeu le refuse déjà (`players.get(socket.id)` vide).
        // À la fin, son client renvoie `join-lobby` et il devient joueur.
        if (gameState.inProgress) {
            for (const p of gameState.players.values()) {
                if (p.playerId !== data.playerId) continue;
                return socket.emit('error', socketVivante(p.socketId, socket)
                    ? { dejaIci: true, message: 'Tu joues déjà cette partie sur un autre appareil' }
                    : { message: 'Partie déjà en cours' });
            }
            ajouterSpectateur(gameState, socket, data, false);
            return;
        }

        // 🔒 Vérifier si ce joueur est déjà en cours de traitement (anti-spam)
        if (gameState.pendingJoins.has(data.playerId)) {
            console.log(`⏳ ${data.username} déjà en cours de traitement`);
            return socket.emit('error', { message: 'Connexion en cours...' });
        }
        
        // 🔥 Vérifier si le joueur est déjà dans le lobby (reconnexion)
        let isReconnection = false;
        let existingSocketId = null;
        let campPrecedent = null;
        for (const [socketId, player] of gameState.players.entries()) {
            if (player.playerId === data.playerId) {
                isReconnection = true;
                existingSocketId = socketId;
                campPrecedent = player.team || null;
                break;
            }
        }
        
        // 🔐 LA PORTE DES INVITÉS. Elle est ici et nulle part ailleurs : le
        // code du salon est tout ce qu'il faut pour appeler `join-lobby`, donc
        // un contrôle posé dans la page ne tiendrait pas une minute devant un
        // client bricolé. C'est la leçon des portes de service du Classique.
        //
        // ⚠️ ELLE NE S'APPLIQUE PAS À UNE RECONNEXION, et c'est tout l'objet
        // du maintien promis : un invité déjà entré reste, même si l'hôte
        // referme derrière lui. Le cas n'est pas théorique — un téléphone qui
        // verrouille son écran coupe la socket, et son propriétaire repasse
        // par ici sans avoir jamais quitté le salon. Le refuser alors serait
        // le pire des deux mondes : il verrait son salon disparaître sans que
        // rien ne se soit passé de son côté.
        //
        // ⚠️ ET L'HÔTE PASSE TOUJOURS, inscrit ou non : il ouvre son propre
        // salon, on ne va pas l'en exclure. Mais l'exemption tient sur SON
        // JETON et surtout pas sur `data.isHost` — ce champ est écrit par le
        // client, donc un invité qui l'envoie à `true` passerait la porte
        // sans rien prouver. Le jeton, lui, n'est remis qu'au créateur du
        // salon. (Le même champ sert plus haut à sauter la vérification du
        // code : là c'est sans conséquence, la room a déjà été trouvée PAR ce
        // code.)
        //
        // ⚠️ ET ELLE NE VAUT QUE SI L'HÔTE EST LUI-MÊME INSCRIT. On ne peut
        // pas exiger des autres ce qu'on n'a pas fait soi-même, et la règle
        // n'est pas qu'un principe : sans elle, un hôte sans compte
        // referme la porte, se la prend en revenant, et son salon meurt avec
        // lui. C'est `porteOuverteAuxInvites` qui porte cette condition, et
        // l'écran de l'hôte lit la MÊME fonction : la route
        // `/admin/set-invites` refuse de fermer, l'interrupteur reste ouvert,
        // l'arrivant entre. Les trois disent la même chose parce qu'ils la
        // demandent au même endroit.
        // ⏳ ON ATTEND LA VERIFICATION EN COURS, s il y en a une. Elle part
        // de `register-authenticated` et demande un aller-retour a Supabase.
        // Par le LIEN D INVITATION, le joueur arrive ici avant qu elle ne
        // soit revenue : la porte le prenait pour un invite et le refusait,
        // alors qu il etait connecte. En tapant le code a la main il passait,
        // parce que quatre lettres prennent plus longtemps que la
        // verification — le defaut ne se voyait donc que par le lien.
        // ⚠️ Ce `await` est SANS DANGER ICI : la place est deja reservee
        // (`pendingJoins`), et le pire cas est le delai du reseau.
        if (socket.data && socket.data.compteEnCours) {
            try { await socket.data.compteEnCours; } catch (e) { /* il reste invite */ }
        }

        // 🏷️ Le nom du compte, pas celui de ce navigateur.
        if (socketInscrite(socket, data.playerId) && socket.data.comptePseudo) data.username = socket.data.comptePseudo;

        // ⚠️ `socketInscrite` ET NON `estUnCompte` : la porte demande une
        // PREUVE, pas une declaration. `estUnCompte` ne regarde qu un
        // identifiant, et les identifiants circulent — `lobby-update` les
        // envoie a tout le salon. Quiconque en recopiait un passait.
        const estLHote = !!data.hostToken && data.hostToken === gameState.hostToken;
        // 👥 LE MÊME COMPTE DANS DEUX NAVIGATEURS. Il n'a qu'une place : le dernier arrivé la
        // prend et l'autre est ramené à l'accueil (plus bas). Deux refus : la place de l'HÔTE,
        // dont le salon n'aurait plus personne pour le lancer, et celle d'un compte que cette
        // socket n'a pas prouvé être le sien (les identifiants circulent dans `lobby-update`).
        if (isReconnection && !estLHote && socketVivante(existingSocketId, socket)
            && (data.playerId === gameState.hostPlayerId
                || (estUnCompte(data.playerId) && !socketInscrite(socket, data.playerId)))) {
            return socket.emit('error', { dejaIci: true, message: 'Tu es déjà dans ce salon sur un autre appareil' });
        }
        if (!isReconnection && !estLHote
            && !porteOuverteAuxInvites(gameState)
            && !socketInscrite(socket, data.playerId)) {
            console.log(`🔐 ${data.username} refusé dans ${gameState.roomCode} : pas de compte`);
            return socket.emit('error', {
                message: 'Compte connecté requis',
                compteRequis: true,
            });
        }

        // 💣🎴 Le plafond du mode, places réservées comprises. Il ne valait que
        // pour BombAnime : Collect n'était vérifié qu'au DÉMARRAGE, si bien qu'un
        // joueur de trop entrait et que l'hôte ne pouvait plus lancer sans savoir
        // pourquoi. Voir « plafondDuSalon ».
        if (!isReconnection) {
            const maxPlayers = plafondDuSalon(gameState);
            // 🎟️ Les places promises à un spectateur comptent comme prises.
            const currentCount = gameState.players.size + gameState.pendingJoins.size + reservesDesAutres(gameState, data.playerId);
            // 🕵️ Codanime : il ENTRE, badge spectateur posé (plus bas) — le
            // plafond du mode monte d'un par badge, et l'hôte le voit dans son
            // salon, prêt à lui rendre une place (Adem, 20 déc. 2026).
            // Borné à SPECTATEURS_MAX : chaque badge relevant le plafond, le salon
            // ne serait sinon jamais plein.
            if (currentCount >= maxPlayers && gameState.lobbyMode === 'codanime'
                && (gameState.codanime.spectateurs || []).length < SPECTATEURS_MAX) {
                data._badgeSpectateur = true;
            } else if (currentCount >= maxPlayers) {
                // 👁 Mode regardable : pas de refus, il attend en tribune.
                if (MODES_SPECTATEUR.has(gameState.lobbyMode)) {
                    ajouterSpectateur(gameState, socket, data, true);
                    return;
                }
                console.log(`🚫 Salon plein: ${gameState.players.size} joueurs + ${gameState.pendingJoins.size} en attente >= ${maxPlayers}`);
                return socket.emit('error', { message: `Le salon est plein (maximum ${maxPlayers} joueurs)` });
            }
            if (gameState.reserves) gameState.reserves.delete(data.playerId);
        }
        
        // En v2 c'est l'hôte qui répartit : on entre sans camp, il l'attribue ensuite.
        
        // 🔒 Réserver la place AVANT les opérations async
        gameState.pendingJoins.add(data.playerId);
        console.log(`🔒 Place réservée pour ${data.username} (pending: ${gameState.pendingJoins.size})`);
        
        try {
            if (isReconnection) {
                const existingPlayer = gameState.players.get(existingSocketId);
                
                // 🎴 Si l'entrée existante est l'admin-joueur et le nouveau join n'est PAS l'admin,
                // bloquer la reconnexion pour ne pas écraser l'admin
                if (existingPlayer && existingPlayer.isAdmin && !data.isAdmin) {
                    console.log(`🚫 ${data.username} tente de remplacer l'admin-joueur - bloqué`);
                    gameState.pendingJoins.delete(data.playerId);
                    return socket.emit('error', { message: 'Ce compte est déjà utilisé par le streamer' });
                }
                
                // Remplacer l'ancienne connexion
                console.log(`🔄 ${data.username} remplace sa connexion précédente`);
                
                // 🆕 Annuler le timeout de suppression si existant
                if (existingPlayer && existingPlayer.pendingRemoval) {
                    clearTimeout(existingPlayer.pendingRemoval);
                    console.log(`⏱️ Timeout de suppression annulé pour ${data.username}`);
                }
                
                gameState.players.delete(existingSocketId);
                gameState.answers.delete(existingSocketId);

                // ⚠️ Sortir l'ancienne socket du salon, SANS la couper : coupée par le serveur, elle ne
                // se reconnecte jamais, et l'autre navigateur restait devant un salon mort.
                // ⚠️ 'register-authenticated' a pu déjà rebrancher l'entrée sur la socket
                // courante : sans ce garde-fou on coupait la connexion qu'on vient
                // d'accepter, et le joueur restait sourd aux diffusions pendant
                // toute la reconnexion automatique.
                if (existingSocketId !== socket.id) {
                    const oldSocket = io.sockets.sockets.get(existingSocketId);
                    if (oldSocket) {
                        oldSocket.leave(gameState.roomCode);
                        if (oldSocket.data.roomCode === gameState.roomCode) oldSocket.data.roomCode = null;
                        oldSocket.emit('place-prise', { code: gameState.roomCode });
                    }
                }
            }


        // 🔥 FIX: Re-vérifier après les awaits que la partie n'a pas démarré entre-temps
        // (race condition: admin clique Démarrer pendant que le DB call était en cours)
        if (gameState.inProgress) {
            console.log(`⚠️ ${data.username} - join annulé: partie démarrée pendant le traitement`);
            gameState.pendingJoins.delete(data.playerId);
            return socket.emit('error', { message: 'La partie vient de démarrer' });
        }

        quitterLesAutresSalons(socket, data.playerId, gameState);
        // Sans ça, la socket n'entendrait aucune diffusion : elles visent la room
        socket.join(gameState.roomCode);
        socket.data.roomCode = gameState.roomCode;
        // 👁 Le spectateur qui entre comme joueur (partie finie) quitte la tribune.
        if (gameState.spectateurs && gameState.spectateurs.size) {
            const avant = gameState.spectateurs.size;
            for (const [sid, s] of gameState.spectateurs) {
                if (s.playerId === data.playerId || sid === socket.id) gameState.spectateurs.delete(sid);
            }
            if (gameState.spectateurs.size !== avant) diffuserSpectateurs(gameState);
        }
        // 🎨 Ce que porte chacun ici, pour lui ; et ce qu il porte, pour eux
        // (apres l inscription, qui suit de quelques lignes).
        setImmediate(() => {
            socket.emit('cosmetiques-salon', cosmetiquesDuSalon(gameState));
            diffuserCosmetiques(data.playerId);
        });

        gameState.players.set(socket.id, {
            socketId: socket.id,
            playerId: data.playerId,
            username: data.username,
            lives: gameState.lives,
            correctAnswers: 0,
            avatarUrl: avatarPropre(data.avatar),
            // Après un refresh on reprend son camp : le retirer au hasard
            // ferait sauter les joueurs d'un côté à l'autre à chaque rechargement.
            team: salonEnCamps(gameState) ? (campPrecedent || campLeMoinsFourni(gameState)) : null,
            // ⚠️ Le losange vient de ce que CETTE SOCKET a prouvé, jamais
            // d'un champ envoyé par le client. `data` arrive du navigateur :
            // y lire un `compte: true` reviendrait à laisser chacun se
            // décerner le signe, et il ne vaudrait plus rien.
            // ⚠️ Et `socketInscrite`, pas `estUnCompte` : le second ne
            // regarde qu'un identifiant, que n'importe quel joueur du salon
            // a sous les yeux. Le losange se portait donc en le recopiant.
            compte: socketInscrite(socket, data.playerId),
            // 🪑 Le secret qui rend cette place a son occupant, et a lui
            // seul — voir `siegeProuve`. Il ne sort d ici que par le
            // `socket.emit` juste en dessous.
            jetonSiege: nouveauJetonSiege(),
            isAdmin: data.isAdmin || false
        });

        // 🪑 ⚠️ `socket.emit` ET SURTOUT PAS `diffuser` : ce jeton ne vaut que
        // tant qu il n est connu que de son porteur. Envoye au salon, il
        // rouvrirait mot pour mot le trou qu il bouche.
        socket.emit('siege', {
            roomCode: gameState.roomCode,
            jeton: gameState.players.get(socket.id).jetonSiege,
        });

        console.log(`✅ ${data.username} a rejoint le lobby${data.team ? ` (Team ${data.team})` : ''}`);

        // 🕵️ Codanime place le nouveau venu tout de suite : A d'abord, puis
        // B. L'hôte, qui entre le premier, est donc l'espion bleu, et le
        // cinquième à entrer devient l'espion rouge.
        // ⚠️ Sans ça, un salon où l'hôte n'a touché à rien ne peut pas
        // démarrer, et rien à l'écran ne dit pourquoi.
        if (gameState.lobbyMode === 'codanime') {
            // 👁 Venu de la tribune : sa place dans `etat.spectateurs` ne valait
            // que pour regarder la partie finie — il entre comme joueur.
            const cd = gameState.codanime;
            if (cd.tribune && cd.tribune.has(String(data.playerId)) && !cd.active) {
                cd.tribune.delete(String(data.playerId));
                cd.spectateurs = (cd.spectateurs || []).filter(id => id !== String(data.playerId));
            }
            if (data._badgeSpectateur) codanime.basculerSpectateur(gameState, data.playerId, true);
            else codanime.placerAuto(gameState, data.playerId);
            diffuserReglagesCodanime(gameState);
        }

        // ⚔️ CLASH — LES LISTES DU TIROIR PARTENT AUSSI À LA JOINTURE.
        //
        // ⚠️ LE RATTRAPAGE DE `register-authenticated` NE SUFFISAIT PAS, et
        // c'est un trou qu'on ne voyait qu'en ENTRANT PAR LE LIEN DE SALON.
        // Il vit à l'intérieur de la boucle de remap, donc il ne part que
        // pour quelqu'un qui avait DÉJÀ une entrée sous une autre socket —
        // le cas du rafraîchissement, et lui seul. L'hôte qui ouvre son
        // salon puis y entre par `/XXXX` n'a aucune entrée à remapper : il
        // n'avait donc reçu ni `reglagesDuSalon` (qui voyage dans la réponse
        // HTTP à `toggle-game`, qu'il n'a pas lue) ni `clash-config`. Sa
        // ligne « Thème » s'affichait AVEC SA VALEUR ET SANS UN SEUL BOUTON.
        // Relevé au rendu le 7 déc. 2026, pas à la lecture.
        //
        // ⚠️ Ici, en revanche, on couvre TOUTES les arrivées d'un coup —
        // hôte ou joueur, par le lien ou par le code. C'est le point de
        // passage unique qui manquait.
        // ⚔️ Et c'est aussi là que le Marathon passe à 30 duels au deuxième
        // joueur (`clashAjusterDuels`) : la diffusion qui suit porte déjà la
        // nouvelle valeur.
        if (gameState.lobbyMode === 'clash' && !gameState.inProgress) {
            clashAjusterDuels(gameState);
            diffuserReglagesClash(gameState);
        }
        // 闘 Les joueurs aussi : le Format décide du tri de la liste chez eux.
        if (gameState.lobbyMode === 'rumble' && !gameState.inProgress) {
            socket.emit('rumble-config', reglagesRumble(gameState));
        }

        // 🆕 Utiliser la fonction helper
        broadcastLobbyUpdate(gameState);
        
        } finally {
            // 🔓 Libérer la réservation
            gameState.pendingJoins.delete(data.playerId);
            console.log(`🔓 Place libérée pour ${data.username} (pending: ${gameState.pendingJoins.size})`);
        }
    });
    
    // 💬 Le chat en partie (voir `chatPousser`)
    socket.on('chat-envoyer', (data) => {
        const g = roomDeSocket(socket);
        if (!g) return;
        if (g.chatActif === false && g.inProgress) return;   // dans le salon, on parle toujours
        const auteur = chatAuteur(g, socket);
        if (!auteur) return;
        const texte = String((data && data.texte) || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_LONGUEUR);
        if (!texte) return;
        const maintenant = Date.now();
        if (socket.data.chatDernier && maintenant - socket.data.chatDernier < CHAT_INTERVALLE_MS) return socket.emit('chat-refus', { raison: 'vite' });
        const nu = interdits.reduire(texte);
        if (nu && CHAT_INTERDITS.some(t => nu.includes(t))) return socket.emit('chat-refus', { raison: 'interdit' });
        socket.data.chatDernier = maintenant;
        if (g.lobbyMode === 'codanime' && chatVoitLesSpect(g, socket.id)) {
            auteur.spect = true;
            if (g.inProgress) auteur.entreSpect = true;
        }
        chatPousser(g, { ...auteur, texte });
    });
    socket.on('chat-historique', () => {
        const g = roomDeSocket(socket);
        if (!g) return;
        const tout = chatVoitLesSpect(g, socket.id);
        socket.emit('chat-historique', (g.chat || []).filter(m => tout || !m.entreSpect));
    });

    socket.on('leave-lobby', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (gameState.spectateurs && gameState.spectateurs.has(socket.id)) {
            retirerSpectateur(gameState, socket.id);
            socket.leave(gameState.roomCode);
            socket.data.roomCode = null;
            return;
        }
        const player = gameState.players.get(socket.id);
        if (player) {
            // 🚪 IL EST PARTI — marqué AVANT tout le reste.
            //
            // ⚠️ Un joueur qui s en va ne touche AUCUNE xp, même si la partie
            // se termine proprement derrière lui : « partie terminée » veut
            // dire « j étais là pour l écran du vainqueur ». Sans ça, le farm
            // le plus rapide du jeu tenait en deux onglets — démarrer une
            // Ascension et quitter des deux côtés rendait 100 xp en dix
            // secondes, la tour se terminant quand tout le monde a « fini »
            // et abandonner comptant comme finir.
            //
            // ⚠️ ET IL FAUT QUE CE SOIT LA PREMIÈRE LIGNE. Les gestionnaires
            // de mode juste en dessous peuvent terminer la partie SUR-LE-CHAMP
            // (`quitterAscension` et `quitterCollect` appellent la fin de
            // partie dans la foulée) : le crédit d xp se joue donc À
            // L INTÉRIEUR de ces appels, et le drapeau doit déjà y être.
            // Le poser après aurait payé le dernier partant.
            player.parti = true;
            if (gameState.inProgress) chatAnnoncer(gameState, 'q:' + player.playerId, player.username + ' a quitté la partie');

            // En pleine partie de BombAnime, le retirer redistribuerait les
            // places du cercle au milieu d'un tour et la mèche pointerait à
            // côté. Il y reste, éteint : le moteur sait déjà sauter un joueur
            // sans vies, ici comme pour la fin de partie.
            if (gameState.inProgress && gameState.lobbyMode === 'bombanime' && player.lives > 0) {
                player.lives = 0;
                player.parti = true;
                gameState.bombanime.eliminatedPlayers.push({
                    playerId: player.playerId,
                    username: player.username,
                    rank: getAliveBombanimePlayers(gameState).length + 1,
                });
                console.log(`👋 ${player.username} a quitté la partie — il reste dans le cercle`);

                diffuser(gameState, 'bombanime-player-lives-updated', {
                    playerId: player.playerId,
                    playerUsername: player.username,
                    lives: 0,
                    playersData: getBombanimePlayersData(gameState),
                });

                const restants = getAliveBombanimePlayers(gameState);
                if (restants.length <= 1) {
                    endBombanimeGame(gameState, restants[0] || null);
                    return;
                }

                // S'il avait la bombe, elle passe au suivant sans attendre
                // l'explosion : plus personne ne peut répondre pour lui.
                if (gameState.bombanime.currentPlayerId === player.playerId) {
                    const suivant = getNextBombanimePlayer(gameState);
                    if (suivant) startBombanimeTurn(gameState, suivant);
                }
                return;
            }

            // La tour, elle, continuait de le faire monter : parti au deuxieme
            // etage, il atteignait le sommet tout seul et gagnait sans etre la.
            // Il se fige donc a l etage ou il s arrete, et y reste au classement.
            if (gameState.lobbyMode === 'ascension' && gameState.inProgress) {
                ascension.quitterAscension(gameState, io, socket, player.playerId);
            }

            // Collect : sans ca, la table attendait indefiniment le tour d un
            // joueur parti. Ses cartes retournent au paquet et le tour reprend.
            if (gameState.lobbyMode === 'collect' && gameState.inProgress) {
                collect.quitterCollect(gameState, io, player.playerId);
            }

            // Choice : un joueur parti est traite comme un indecis definitif.
            // Il reste dans la table du mode — le classement final doit
            // pouvoir le nommer — mais il ne bloque plus la manche.
            if (gameState.lobbyMode === 'choice' && gameState.inProgress) {
                choice.quitter(gameState, player.playerId);
            }
            // ⚠️ Ses marques RESTENT sur le plateau — c'est assumé. Mais le
            // seuil, lui, se recalcule sur les agents PRÉSENTS : il faut donc
            // rediffuser, sinon les survivants voteraient encore contre un
            // seuil périmé.
            if (gameState.lobbyMode === 'codanime' && gameState.inProgress) {
                codanime.quitter(gameState, player.playerId);
            }
            // Dive : meme contrat que Choice — il garde sa place au
            // classement, il ne bloque plus rien. En melee c est ce qui
            // evite que les presents attendent le souffle et le filet d un
            // onglet ferme, question apres question, jusqu au podium.
            if (gameState.lobbyMode === 'dive' && gameState.inProgress) {
                dive.quitter(gameState, player.playerId);
            }
            // ⚔️ Même raison pour Clash : un partant garde sinon sa ligne au
            // classement et son duel en cours, que plus personne ne jouera.
            if (gameState.lobbyMode === 'clash' && gameState.inProgress) {
                clash.quitter(gameState, player.playerId);
            }
            if (gameState.lobbyMode === 'rumble' && gameState.inProgress) {
                rumble.quitter(gameState, player.playerId);
            }
            // Hors partie, il LIBÈRE sa place : sinon le suivant tombe dans
            // un camp plein et reste spectateur sans savoir pourquoi.
            if (gameState.lobbyMode === 'codanime' && !gameState.inProgress) {
                codanime.retirerDuSalon(gameState, player.playerId);
                diffuserReglagesCodanime(gameState);
            }

            gameState.players.delete(socket.id);
            gameState.answers.delete(socket.id);

            // ⚠️ Le retirer de « players » ne suffit pas : la socket reste
            // abonnée au salon de diffusion, et « diffuser » tape sur
            // « io.to(roomCode) ». Le partant continuait donc de tout recevoir.
            // Sur l'accueil ça ne se voyait pas — jusqu'à Collect, dont le
            // plateau s'affiche sur le seul « col.etat » : le premier
            // « collect-state » venu le renvoyait dans une partie qu'il avait
            // quittée, dès qu'un joueur restant faisait une action. Un
            // rafraîchissement l'en sortait, faute de socket à réabonner.
            // Aucun « socket.leave » n'existait nulle part dans ce fichier.
            //
            // ⚠️ APRÈS les retours anticipés plus haut : à BombAnime le partant
            // RESTE à la table, éteint, et doit continuer de voir le cercle.
            socket.leave(gameState.roomCode);
            // ⚠️ LE NOM VIENT DE L ENTREE DU SALON, pas de `data`. Cet
            // evenement s emet sans charge utile en une ligne, et le serveur
            // tombait ALORS TOUT ENTIER sur un `data.username` indefini —
            // tous les salons, toutes les parties en cours, d un message a
            // trois mots. Trouve en ecrivant le filet de la porte.
            // `player` est garanti ici : on est dans son `if`.
            console.log(`👋 ${player.username} a quitté le lobby`);

            broadcastLobbyUpdate(gameState);

            // Un départ n'interrompt pas la partie : celui qui reste continue seul.
            // Il voit le nombre de joueurs encore en lice dans le détail de la question.
        }
    });

    // 🆕 Kick un joueur manuellement (depuis l'admin)
    // 🧪 Outil de mise au point : peupler un salon sans ouvrir quinze onglets.
    // Réservé au développement — en production, n'importe quel hôte pourrait
    // sinon gonfler son salon de joueurs fantômes.
    // 🤖 Ajouter ou retirer LE partenaire de BombAnime. Un seul, jamais
    // plus : le réglage est une bascule, pas un compteur.
    // ✨ ══════════════════════════════════════════════════════
    // LES ECLATS DU SALON D ATTENTE
    // ══════════════════════════════════════════════════════════
    // Pendant qu on attend l hote, chaque joueur est une aura posee a l ecran.
    // Cliquer sur celle d un autre y fait eclater une gerbe, que TOUT le salon
    // voit.
    //
    // ⚠️ C EST LE SEUL EVENEMENT NEUF DE LA FONCTIONNALITE. Les auras
    // elles-memes — qui est la, sous quel pseudo, qui vient d arriver, qui
    // vient de partir — sortent entierement de `lobby-update`, qui diffuse
    // deja la liste des joueurs a chaque changement. Rien a ajouter pour
    // elles, et donc rien a maintenir d accord.
    //
    // ⚠️ RIEN N EST EN JEU, et c est ce qui garde ce code court : pas de
    // score, pas d autorite, pas de reconciliation. Le serveur relaie, il
    // n arbitre pas. Si deux navigateurs ne sont pas d accord a trois pixels
    // pres sur l endroit d une aura, personne ne le saura jamais.
    let dernierEclat = 0;
    socket.on('lobby-eclat', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        // Une fois la partie lancee, l ecran d attente n existe plus chez
        // personne : un eclat qui arriverait la n aurait aucune cible.
        //
        // ⚠️ `inProgress` ET SURTOUT PAS `isActive`. Les deux noms se
        // ressemblent et disent le contraire ici : `isActive` signifie « un
        // salon est OUVERT » — c est l etat du salon d attente, pas celui de la
        // partie. La ligne qui tranche est le calcul de `phase` :
        //   inProgress ? 'playing' : (isActive ? 'lobby' : 'idle')
        // Teste sur `isActive`, ce garde refusait tous les eclats exactement
        // quand ils ont lieu. Le relais ne marchait pas du tout.
        if (gameState.inProgress) return;

        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;

        // ⚠️ ON JETTE LE SURPLUS NOUS-MEMES, EN SILENCE. Le seau a jetons pose
        // en haut de cette connexion ferme la socket au bout de
        // REFUS_AVANT_COUPURE refus : laisser un marteleur se faire compter
        // par lui, c est ejecter du salon quelqu un qui jouait trop fort.
        // Ici on ignore sans rien compter, et sans rien repondre.
        //
        // ℹ️ 300 ms contre les 400 ms du client : la marge absorbe la gigue du
        // reseau. Sans elle, un clic legitime arriverait parfois trop tot et
        // serait avale, ce qui se lit comme un bouton qui rate.
        const maintenant = Date.now();
        if (maintenant - dernierEclat < 300) return;
        dernierEclat = maintenant;

        // ⚠️ LA CIBLE EST VERIFIEE, PAS SEULEMENT RELAYEE. Sans ce controle, un
        // client bricole ferait eclater un identifiant absent du salon : les
        // autres chercheraient une aura qui n existe pas.
        const cible = String((data && data.cible) || '');
        if (!cible) return;
        let presente = false;
        for (const p of gameState.players.values()) {
            if (p.playerId === cible) { presente = true; break; }
        }
        if (!presente) return;

        diffuser(gameState, 'lobby-eclat', { cible, par: joueur.playerId });
    });

    // 🤖 LE MASTER — un adversaire, un seul, et il JOUE pour de bon.
    //
    // ⚠️ Un seul chemin pour les trois modes. Le Master de BombAnime, celui
    // du Rush et celui de l Ascension ne different que par ce qu ils font EN
    // PARTIE : ici, c est le meme joueur qu on pose dans le salon. Trois
    // evenements auraient demande trois gardes d hote a tenir d accord.
    const basculerMaster = (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || gameState.inProgress) return;
        if (!masterPermis(gameState)) return;
        if (!gameState.hostToken || !data || data.hostToken !== gameState.hostToken) return;

        // ⚠️ `estMaster` ET NON `estBot`. Les deux se ressemblent et ne font
        // pas la meme chose : `dev-add-bots` pose des bots PASSIFS, qui
        // remplissent le salon sans jouer. Chercher `estBot` ici aurait fait
        // retirer l un d eux a la place du Master, et surtout aurait fait
        // courir dix bots de mise au point au Rush comme autant d adversaires.
        const existant = Array.from(gameState.players.entries()).find(([, p]) => p.estMaster);

        if (data.actif) {
            if (existant) return;
            if (gameState.players.size >= plafondDuSalon(gameState)) return;
            // « Master » est réservé dans pseudos-interdits.js : aucun joueur
            // ne peut le porter. Le repli numéroté reste par précaution — deux
            // « Master » dans le cercle seraient impossibles à distinguer.
            const pris = new Set(Array.from(gameState.players.values())
                .map(p => String(p.username || '').toLowerCase()));
            let nom = 'Master';
            for (let i = 2; pris.has(nom.toLowerCase()) && i < 100; i++) nom = 'Master ' + i;

            const id = 'bot_' + Date.now();
            gameState.players.set(id, {
                socketId: id,
                playerId: id,
                username: nom,
                // ⚠️ `lives` ne concerne que BombAnime, et `gameState.bombanime`
                // n existe que la : le lire dans un salon de Rush aurait jete.
                lives: gameState.lobbyMode === 'bombanime'
                    ? gameState.bombanime.lives
                    : gameState.lives,
                points: 0,
                correctAnswers: 0,
                avatarUrl: avatarDeBot(),
                team: null,
                // `estBot` reste vrai : c est lui que lisent le plancher de
                // victoire, `humainsDuSalon` et la colonne `avec_bots`. Le
                // Master EST un bot — il est juste le seul a jouer.
                estBot: true,
                // 🤖 Ce qui le distingue des bots de mise au point : c est
                // ce drapeau, et lui seul, que suivent les moteurs du Rush
                // et de l Ascension pour decider qui joue.
                estMaster: true,
            });
            habillerBot(id);
            console.log(`🤖 ${nom} rejoint le salon — ${gameState.players.size} joueur(s)`);
        } else {
            if (!retirerMaster(gameState)) return;
            console.log(`🤖 Master retiré — ${gameState.players.size} joueur(s)`);
        }

        broadcastLobbyUpdate(gameState);
    };

    socket.on('salon-toggle-master', basculerMaster);
    // ⚠️ L ancien nom reste branche. Un onglet ouvert avant le deploiement
    // emet encore celui-la, et le bouton serait reste sans effet SANS RIEN
    // DIRE — l hote aurait cru le salon plein. Il part le jour ou plus
    // personne ne l emet.
    socket.on('bombanime-toggle-bot', basculerMaster);

    socket.on('dev-add-bots', (data) => {
        // ⚠️ Jamais en production. L ouverture temporaire faite pour éprouver
        // les défis et le perso caché est REFERMÉE — elle l a été des deux
        // côtés, ici et sur la condition du réglage « Test » dans home.html.
        if (process.env.NODE_ENV === 'production') return;
        const gameState = roomDeSocket(socket);
        if (!gameState || gameState.inProgress) return;
        if (!gameState.hostToken || !data || data.hostToken !== gameState.hostToken) return;

        // ⚠️ `plafondDuSalon`, et PAS une seconde liste de modes écrite ici.
        // Celle qui s'y trouvait ne connaissait ni Codanime ni rien de ce
        // qu'on ajouterait plus tard : on pouvait poser vingt bots dans un
        // mode qui en accepte huit, et les douze de trop restaient « sans
        // équipe » — un état que le jeu ne doit jamais produire. C'est la
        // maladie du plafond écrit deux fois.
        const plafond = Math.min(plafondDuSalon(gameState), 60);
        const place = Math.max(0, plafond - gameState.players.size);
        const combien = Math.min(parseInt(data.count, 10) || 0, place);

        const prenoms = ['Kitsune', 'Shinobi', 'Senpai', 'Hokage', 'Ronin', 'Yokai', 'Nakama',
                         'Katana', 'Ramen', 'Kaiju', 'Otaku', 'Sensei', 'Onigiri', 'Tanuki', 'Oni'];

        for (let i = 0; i < combien; i++) {
            const id = 'bot_' + Date.now() + '_' + i;
            gameState.players.set(id, {
                socketId: id,
                playerId: id,
                username: prenoms[i % prenoms.length] + Math.floor(10 + Math.random() * 990),
                lives: gameState.lobbyMode === 'bombanime' ? gameState.bombanime.lives : gameState.lives,
                points: 0,
                correctAnswers: 0,
                avatarUrl: 'novice.png',
                team: salonEnCamps(gameState) ? campLeMoinsFourni(gameState) : null,
                estBot: true,
            });
        }

        if (gameState.lobbyMode === 'rivalry') updateTeamCounts(gameState);
        // 🕵️ Les bots de mise au point entrent SANS passer par `join-lobby` :
        // sans ce rappel, ils arrivaient tous sans équipe et le salon restait
        // injouable quel que soit leur nombre. On les place donc comme de
        // vrais arrivants — et au-delà de huit, les suivants restent sans
        // équipe, ce qui est exactement ce qu'il faut voir.
        if (gameState.lobbyMode === 'codanime') {
            for (const p of gameState.players.values()) codanime.placerAuto(gameState, p.playerId);
            diffuserReglagesCodanime(gameState);
        }
        console.log(`🧪 ${combien} bot(s) ajouté(s) — ${gameState.players.size} joueur(s)`);
        broadcastLobbyUpdate(gameState);
    });

    socket.on('dev-clear-bots', (data) => {
        if (process.env.NODE_ENV === 'production') return;
        const gameState = roomDeSocket(socket);
        if (!gameState || gameState.inProgress) return;
        if (!gameState.hostToken || !data || data.hostToken !== gameState.hostToken) return;

        let n = 0;
        for (const [id, p] of gameState.players.entries()) {
            if (p.estBot) { gameState.players.delete(id); n++; }
        }
        if (gameState.lobbyMode === 'rivalry') updateTeamCounts(gameState);
        // La composition se répare à la lecture, mais il faut encore la
        // DIFFUSER : sans ça le tiroir garde son « 4 · 4 » périmé jusqu'au
        // prochain événement qui passe par là.
        if (gameState.lobbyMode === 'codanime') diffuserReglagesCodanime(gameState);
        console.log(`🧪 ${n} bot(s) retiré(s)`);
        broadcastLobbyUpdate(gameState);
    });

    socket.on('kick-player', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        // Seul événement socket réservé à l'hôte : il porte donc le jeton,
        // le garde-fou HTTP ne protégeant que les routes /admin.
        if (!gameState.hostToken || !data || data.hostToken !== gameState.hostToken) {
            return socket.emit('error', { message: "Réservé à l'hôte du salon" });
        }

        const { username, playerId } = data || {};
        // L'appel peut ne porter que l'identifiant : exiger le pseudo bloquait tout kick
        if (!username && !playerId) return;

        console.log(`🚫 Kick demandé pour: ${username || playerId}`);

        // Trouver le joueur par username ou playerId
        let targetSocketId = null;
        let targetPlayer = null;

        for (const [socketId, player] of gameState.players.entries()) {
            const parPseudo = username && player.username === username;
            const parId = playerId && player.playerId === playerId;
            if (parPseudo || parId) {
                targetSocketId = socketId;
                targetPlayer = player;
                break;
            }
        }

        if (targetSocketId && targetPlayer) {
            // Exclu en pleine montée, il continuait de gravir la tour tout seul
            // et pouvait la gagner : il se fige à son étage, comme celui qui part.
            if (gameState.lobbyMode === 'ascension' && gameState.inProgress) {
                ascension.quitterAscension(gameState, io,
                    io.sockets.sockets.get(targetSocketId) || null, targetPlayer.playerId);
            }
            if (gameState.lobbyMode === 'collect' && gameState.inProgress) {
                collect.quitterCollect(gameState, io, targetPlayer.playerId);
            }
            if (gameState.lobbyMode === 'choice' && gameState.inProgress) {
                choice.quitter(gameState, targetPlayer.playerId);
            }
            if (gameState.lobbyMode === 'codanime' && gameState.inProgress) {
                codanime.quitter(gameState, targetPlayer.playerId);
            }
            // Dive : il reste au classement, il cesse d'etre attendu. En
            // melee, chaque plongeur a sa propre chaine de minuteurs — celle
            // d un exclu tournerait jusqu au bout et retiendrait le podium.
            if (gameState.lobbyMode === 'dive' && gameState.inProgress) {
                dive.quitter(gameState, targetPlayer.playerId);
            }
            if (gameState.lobbyMode === 'clash' && gameState.inProgress) {
                clash.quitter(gameState, targetPlayer.playerId);
            }
            if (gameState.lobbyMode === 'rumble' && gameState.inProgress) {
                rumble.quitter(gameState, targetPlayer.playerId);
            }

            // 🚫 Quinze secondes avant de pouvoir revenir (voir `join-lobby`).
            if (!gameState.exclus) gameState.exclus = new Map();
            gameState.exclus.set(targetPlayer.playerId, Date.now() + EXCLUSION_MS);

            // Supprimer le joueur
            gameState.players.delete(targetSocketId);
            gameState.answers.delete(targetSocketId);

            console.log(`🚫 ${username} a été kick par le streamer`);

            // Notifier le joueur qu'il a été kick
            const targetSocket = io.sockets.sockets.get(targetSocketId);
            if (targetSocket) {
                // 🚫 Le salon et la DURÉE (pas une échéance : l'horloge du client
                // n'est pas la nôtre), pour que sa carte reste grisée le temps
                // de l'exclusion. `id` : la carte d'un salon privé n'a pas de code.
                if (!gameState.idAnnonce) gameState.idAnnonce = randomUUID().slice(0, 12);
                targetSocket.emit('kicked', {
                    reason: 'Tu as été exclu par le streamer',
                    exclusion: { code: gameState.roomCode, id: gameState.idAnnonce, ms: EXCLUSION_MS },
                });
                // 🆕 Ne pas déconnecter le socket pour que le joueur reçoive les événements (game-started, etc.)
            }


            // Mettre à jour le lobby/game pour tout le monde
            broadcastLobbyUpdate(gameState);

            // 🆕 Vérifier si la partie doit se terminer après le kick
            if (gameState.inProgress && gameState.mode === 'lives') {
                const currentAlivePlayers = getAlivePlayers(gameState);
                console.log(`🔍 Joueurs en vie après kick: ${currentAlivePlayers.length}`);
                
                if (currentAlivePlayers.length <= 1) {
                    const winner = currentAlivePlayers.length === 1 ? currentAlivePlayers[0] : null;
                    console.log(`🏁 Fin de partie après kick - Gagnant: ${winner ? winner.username : 'Aucun'}`);
                    endGame(gameState, winner);
                }
            }
        } else {
            console.log(`⚠️ Joueur ${username} non trouvé pour kick`);
        }
    });

    // Reconnexion d'un joueur (nouveau événement)
    socket.on('reconnect-player', (data) => {
        const gameState = roomDeSocket(socket) || roomParCode(data && data.code);
        if (!gameState || !gameState.isActive) {
            return socket.emit('error', { message: 'Aucune partie active' });
        }

        // 🪑 ⚠️ LE SIEGE SE PROUVE AVANT QUE LA SOCKET N ENTRE DANS LA ROOM.
        // C est le SECOND chemin par lequel on reprend une place — l autre
        // est le remappage de `register-authenticated` —, et il ne demandait
        // lui non plus qu un `playerId`, que tout le salon connait.
        // ⚠️ Le `socket.join` est DESSOUS, et il doit y rester : branchee
        // d abord, une socket refusee ensuite continuerait d entendre les
        // diffusions d une partie qui ne la regarde pas.
        const sonEntree = [...gameState.players.values()]
            .find(p => p.playerId === (data && data.playerId));
        if (sonEntree && !siegeProuve(data, gameState, sonEntree)) {
            console.log(`🪑 Reprise de siège refusée dans ${gameState.roomCode} : jeton absent ou faux`);
            return socket.emit('error', { message: 'Reconnexion impossible' });
        }

        // La socket est neuve : elle doit rentrer dans la room pour entendre la suite
        socket.join(gameState.roomCode);
        socket.data.roomCode = gameState.roomCode;

        let existingPlayer = null;
        let oldSocketId = null;
        for (const [socketId, player] of gameState.players.entries()) {
            if (player.playerId === data.playerId) {
                existingPlayer = player;
                oldSocketId = socketId;
                break;
            }
        }

        if (existingPlayer) {
            const previousAnswer = gameState.answers.get(oldSocketId);

            // 🔥 Transférer les bonus
            if (oldSocketId !== socket.id) {
                const oldBonusData = gameState.playerBonuses.get(oldSocketId);
                if (oldBonusData) {
                    gameState.playerBonuses.set(socket.id, oldBonusData);
                    gameState.playerBonuses.delete(oldSocketId);
                    console.log(`🎁 Bonus transférés: ${oldSocketId} → ${socket.id}`);
                }
                
                // 🆕 Transférer les défis aussi
                const oldChallengesData = gameState.playerChallenges.get(oldSocketId);
                if (oldChallengesData) {
                    gameState.playerChallenges.set(socket.id, oldChallengesData);
                    gameState.playerChallenges.delete(oldSocketId);
                    console.log(`🎯 Défis transférés: ${oldSocketId} → ${socket.id}`);
                }
            }

            gameState.players.delete(oldSocketId);
            gameState.answers.delete(oldSocketId);

            existingPlayer.socketId = socket.id;
            gameState.players.set(socket.id, existingPlayer);


            if (previousAnswer) {
                gameState.answers.set(socket.id, previousAnswer);
            }

            delete existingPlayer.disconnectedAt;
            delete existingPlayer.disconnectedSocketId;

            // 🔄 Annuler le log "disconnect" en attente si présent

            console.log(`🔄 ${data.username} reconnecté - Mode: ${gameState.mode}, Points: ${existingPlayer.points || 0}, Vies: ${existingPlayer.lives}`);

            // 🆕 Initialiser les défis SEULEMENT si pas transférés (nouveau joueur mid-game)
            if (!gameState.playerChallenges.has(socket.id) && gameState.activeChallenges.length > 0) {
                initPlayerChallenges(gameState, socket.id);
                console.log(`🎯 Nouveaux défis initialisés pour joueur reconnecté`);
            }

            const restorationData = {
                currentQuestionIndex: gameState.currentQuestionIndex,
                hasAnswered: !!previousAnswer,
                selectedAnswer: previousAnswer ? previousAnswer.answer : null,
                // ⚠️ Une fois la question RÉVÉLÉE, le bonus a fait son œuvre : le
                // client le retire à la révélation, un F5 ne doit pas le rallumer
                // (le ×4 restait affiché sur la révélation, puis au-delà).
                bonusActive: previousAnswer && !gameState.showResults ? previousAnswer.bonusActive : null, // 🔥 AJOUTER ICI
                // ✖️🛡️ Les effets qui DURENT sur la question, même sans avoir
                // encore répondu : un rafraîchissement ne doit pas faire perdre
                // un ×2 / ×4 déjà payé, ni un bouclier posé. Le serveur les
                // connaît (`PILES_X2`, `activeShield`), le client les redessine.
                x2Pile: gameState.showResults ? 0 : pileX2De(gameState, existingPlayer),
                bouclier: !gameState.showResults && existingPlayer.activeShield === true,
                gameMode: gameState.mode,
                comboData: gameState.playerBonuses.get(socket.id) ? {
                    comboLevel: gameState.playerBonuses.get(socket.id).comboLevel,
                    comboProgress: gameState.playerBonuses.get(socket.id).comboProgress,
                    bonusInventory: gameState.playerBonuses.get(socket.id).bonusInventory
                } : null,
                challenges: getPlayerChallengesState(gameState, socket.id), // 🆕 Envoyer les défis
                bonusEnabled: gameState.bonusEnabled // 🎮 Bonus activés
            };

            if (gameState.mode === 'lives') {
                restorationData.lives = existingPlayer.lives;
                restorationData.correctAnswers = existingPlayer.correctAnswers;
            } else {
                restorationData.points = existingPlayer.points || 0;
            }

            socket.emit('player-restored', restorationData);


            // Mise à jour lobby
            broadcastLobbyUpdate(gameState);
        } else {
            socket.emit('error', {
                message: 'Partie déjà en cours',
                canSpectate: true
            });
        }
    });


    // Répondre à une question
    socket.on('submit-answer', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.inProgress) return;

        const player = gameState.players.get(socket.id);
        if (!player) return;

        // Vérifier que le timer n'est pas expiré
        if (gameState.questionStartTime) {
            const elapsed = Math.floor((Date.now() - gameState.questionStartTime) / 1000);
            if (elapsed >= gameState.questionTime) {
                console.log(`⏱️ ${player.username} a essayé de répondre après expiration du timer`);
                return;
            }
        }

        // 🔥 FIX: En mode Points, TOUS les joueurs continuent à jouer pendant le tiebreaker
        // Seul le mode Vie bloque les joueurs éliminés (lives === 0)

        // Mode Vie - bloquer si éliminé
        if (gameState.mode === 'lives' && player.lives === 0) return;

        // L'écran verrouille les boutons après la réponse, mais l'écran n'engage
        // que les clients honnêtes : sans ce garde, on pouvait répondre autant
        // de fois qu'on voulait jusqu'à l'expiration du minuteur.
        if (gameState.answers.has(socket.id)) return;

        // Et la réponse doit être l'un des choix proposés : n'importe quelle
        // valeur entrait sinon dans les compteurs, puis repartait à tout le monde.
        const choix = Number(data && data.answer);
        if (!Number.isInteger(choix) || choix < 1 || choix > gameState.answersCount) return;

        const responseTime = Date.now() - gameState.questionStartTime;

        gameState.answers.set(socket.id, {
            answer: choix,
            time: responseTime,
            bonusActive: data.bonusActive // 🔥 AJOUTER CETTE LIGNE
        });

        if (player) {
        }

        socket.emit('answer-recorded');

        gameState.liveAnswers.set(socket.id, choix);
        throttledUpdateLiveAnswerStats(gameState);


        // 📣 Les notifs « X a répondu » du quiz : visage et camp, jamais le choix.
        diffuser(gameState, 'player-answered', {
            username: player.username,
            playerId: player.playerId,
            avatarUrl: player.avatarUrl || null,
            team: player.team || null,
            answeredCount: gameState.answers.size,
            totalPlayers: gameState.players.size
        });

        // ⏱️ Tout le monde a répondu : inutile d'attendre la fin du chrono
        revelerSiToutLeMondeARepondu(gameState);
    });


    // 🆕 Utilisation d'un bonus
    socket.on('use-bonus', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.inProgress) return;

        const player = gameState.players.get(socket.id);
        if (!player) return;

        const { bonusType } = data;

        // ✖️ Deux ×2 au plus sur une même question (le second en fait un ×4) :
        // un troisième est refusé AVANT d'être décompté.
        const pileX2 = pileX2De(gameState, player);
        if (bonusType === 'doublex2' && pileX2 >= 2) {
            socket.emit('bonus-used', { bonusType, success: false, error: 'Déjà ×4' });
            return;
        }

        // Vérifier et utiliser le bonus
        const success = usePlayerBonus(gameState, socket.id, bonusType);
        if (success && bonusType === 'doublex2' && gameState.currentQuestion) {
            if (!PILES_X2.has(gameState.currentQuestion)) PILES_X2.set(gameState.currentQuestion, new Map());
            PILES_X2.get(gameState.currentQuestion).set(player.playerId, pileX2 + 1);
        }

        if (success) {
            console.log(`✅ Bonus "${bonusType}" utilisé par ${player.username}`);

            // 📣 Tout le salon le voit passer dans les notifs (« X utilise le
            // Bouclier »). Le TYPE seulement : jamais la bonne réponse, qui ne
            // part qu'à lui par `bonus-validated` juste en dessous.
            diffuser(gameState, 'player-bonus', {
                username: player.username,
                playerId: player.playerId,
                avatarUrl: player.avatarUrl || null,
                team: player.team || null,
                bonusType
            });

            // 🔥 NOUVEAU: Stocker le Shield dans les données du joueur
            if (bonusType === 'shield') {
                player.activeShield = true;
                console.log(`🛡️ Shield marqué actif pour ${player.username}`);
            }

            // 🔥 NOUVEAU: Pour 50/50 et Reveal, envoyer la bonne réponse
            if (bonusType === '5050' || bonusType === 'reveal') {
                const correctAnswer = gameState.currentQuestion?.correctAnswer;

                if (correctAnswer) {
                    socket.emit('bonus-validated', {
                        bonusType: bonusType,
                        correctAnswer: correctAnswer
                    });

                    console.log(`📡 Bonne réponse (${correctAnswer}) envoyée à ${player.username} pour bonus ${bonusType}`);
                }
            }
        } else {
            socket.emit('bonus-used', {
                bonusType: bonusType,
                success: false,
                error: 'Bonus non disponible'
            });
        }
    });

    // ============================================
    // 💣 BOMBANIME - Socket Handlers
    // ============================================
    
    // ✅❌ CHOICE — le joueur va d'un bord. UNE SEULE FOIS : le moteur
    // refuse un second envoi, et le client grise déjà les deux côtés. Le
    // serveur reste l'autorité — un client bricolé qui renverrait trois
    // camps n'en placerait qu'un, le premier.
    socket.on('choice-choisir', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.choice.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        choice.choisir(gameState, joueur.playerId, data && data.camp);
    });

    // La reprise après une coupure : l'écran se refait sans attendre la
    // manche suivante. ⚠️ Il passe par `etatPourLeClient`, qui ne porte
    // PAS la réponse — se reconnecter ne doit pas être une façon de la lire.
    socket.on('choice-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.choice.active) return;
        socket.emit('choice-etat', choice.etatPourLeClient(gameState));
    });

    // ══════════════════════════════════════════════════════════
    // 🕵️ CODANIME
    // ══════════════════════════════════════════════════════════
    //
    // ⚠️ Toutes ces portes vérifient le RÔLE côté serveur. Un agent qui
    // forgerait un « codanime-indice » ne doit pas pouvoir annoncer à la
    // place de son espion, et un espion ne doit pas pouvoir marquer une
    // carte — il désignerait du doigt ce que l'indice doit dire.
    const joueurDe = (s) => {
        const gs = roomDeSocket(s);
        if (!gs || !gs.codanime.active) return null;
        const j = gs.players.get(s.id);
        return j ? { gs, playerId: j.playerId } : null;
    };

    // ⚠️ L'espion envoie son MOT et son nombre. Le mot etait dit a la voix
    // au depart, ce qui fermait le mode a tout salon sans vocal — la moitie
    // d'un public Twitch ou TikTok. Il est NETTOYE et BORNE cote moteur
    // (`nettoyerMot`), jamais ici : un champ libre rediffuse a huit personnes
    // est un salon de discussion deguise s'il n'est pas tenu.
    socket.on('codanime-indice', (data) => {
        const q = joueurDe(socket);
        if (!q) return;
        const r = codanime.annoncerIndice(q.gs, q.playerId,
            data && data.nombre, data && data.mot);
        if (!r.ok) socket.emit('codanime-refus', r);
    });

    socket.on('codanime-vote', (data) => {
        const q = joueurDe(socket);
        if (!q) return;
        const idx = parseInt(data && data.i, 10);
        if (!Number.isInteger(idx)) return;
        const r = codanime.voter(q.gs, q.playerId, idx);
        if (!r.ok) socket.emit('codanime-refus', r);
    });

    // ⚠️ VALIDER EST UN AUTRE ÉVÉNEMENT QUE MARQUER, et c'est tout le sens
    // de la règle : marquer ne risque rien, valider retourne la carte. Les
    // mélanger dans `codanime-vote` avec un drapeau aurait laissé un client
    // bricolé déclencher une révélation en se faisant passer pour un clic
    // ordinaire — le serveur revérifie de son côté qu'on a bien sa propre
    // marque sur la carte, mais deux gestes distincts méritent deux portes
    // distinctes.
    socket.on('codanime-valider', (data) => {
        const q = joueurDe(socket);
        if (!q) return;
        const idx = parseInt(data && data.i, 10);
        if (!Number.isInteger(idx)) return;
        const r = codanime.valider(q.gs, q.playerId, idx);
        if (!r.ok) socket.emit('codanime-refus', r);
    });

    // « On s'arrête » : le premier clic rend la main pour le camp. Sans ce
    // bouton l'équipe ne peut jamais renoncer, et c'est la moitié de la
    // stratégie — avec un indice à 0 ou à ∞, les coups sont illimités.
    // ⚠️ IL DIT MAINTENANT SON REFUS, comme ses deux voisins. Il avalait le
    // retour de `passer` : un spectateur ou un joueur du camp d'en face
    // cliquait, rien ne se passait, et rien ne disait pourquoi. Les trois
    // gestes du mode répondent par la même porte.
    socket.on('codanime-passer', () => {
        const q = joueurDe(socket);
        if (!q) return;
        const r = codanime.passer(q.gs, q.playerId);
        if (r && !r.ok) socket.emit('codanime-refus', r);
    });

    // La reprise après une coupure. ⚠️ Elle repasse par `etatPourLeClient`,
    // qui décide de ce que ce joueur-là a le droit de voir : se reconnecter
    // ne doit pas être une façon de recevoir la grille de l'espion.
    socket.on('codanime-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.codanime.active) return;
        // 👁 La tribune lit SA vue (celle de l'espion), pas celle d'un joueur suivi.
        const j = gameState.players.get(socket.id) || (gameState.spectateurs && gameState.spectateurs.get(socket.id));
        if (!j) return;
        socket.emit('codanime-etat', codanime.etatPourLeClient(gameState, j.playerId));
    });

    // 🌊 DIVE — ici, à L'INVERSE DE RUSH, la validation est explicite et
    // le serveur répond toujours. Il le faut : une réponse peut être juste
    // ET refusée, parce que quelqu'un l'a déjà brûlée dans cette partie.
    // Sans retour, le joueur croirait avoir mal tapé.
    //
    // ⚠️ ET LE VERDICT NE DIT JAMAIS COMBIEN DE MÈTRES. Ils dépendent du
    // nombre de joueurs qui ont donné la même réponse, donc ils n'existent
    // pas encore au moment de la saisie — c'est tout le principe du mode.
    // Ils arrivent avec `dive-reveil`, pour tout le monde en même temps.
    socket.on('dive-saisie', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.dive.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        const texte = String((data && data.texte) || '').slice(0, 80);
        if (!texte.trim()) return;
        const verdict = dive.saisir(gameState, joueur.playerId, texte);
        socket.emit('dive-verdict', { ...verdict, texte });
    });

    // Le joueur a fini de lire le révélé. En solo, la question suivante
    // part aussitôt ; à plusieurs, on attend que tout le monde ait cliqué.
    socket.on('dive-suivant', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.dive.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        dive.pret(gameState, joueur.playerId);
    });

    socket.on('dive-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        const joueur = joueurVu(gameState, socket);
        if (!joueur) return;
        if (joueur.spectateur) annoncerSuivi(gameState, socket, joueur.playerId);
        socket.emit('dive-reprise', dive.etatPour(gameState, joueur.playerId));
    });

    // ⚔️ CLASH — le joueur désigne un camp, le serveur répond avec LES DEUX
    // chiffres. ⚠️ C'est le seul moment où ils sortent : tant que personne
    // n'a cliqué, la carte cachée voyage sans sa valeur, sinon le mode se
    // gagnerait dans l'onglet réseau. Voir `carteVisible` dans server-clash.js.
    socket.on('clash-choix', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.clash.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        const cote = (data && data.cote) === 'droite' ? 'droite' : 'gauche';
        // ⚠️ LE VERDICT PART DU MOTEUR, plus d'ici : en duels communs il ne
        // tombe qu'à la révélation, pour tout le salon à la fois, et le
        // chrono peut le rendre sans qu'aucun clic n'arrive jamais.
        clash.choisir(gameState, joueur.playerId, cote);
    });

    // Le joueur a fini de regarder la carte se briser et en redemande.
    socket.on('clash-suivant', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.clash.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        clash.suivant(gameState, joueur.playerId);
    });

    socket.on('clash-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        const joueur = joueurVu(gameState, socket);
        if (!joueur) return;
        if (joueur.spectateur) annoncerSuivi(gameState, socket, joueur.playerId);
        socket.emit('clash-reprise', clash.etatPour(gameState, joueur.playerId));
    });

    // 闘 RUMBLE — un geste (carte, paire, camp…), revérifié par le moteur.
    socket.on('rumble-geste', (d) => {
        const gameState = roomDeSocket(socket);
        const joueur = gameState && gameState.rumble.active && gameState.players.get(socket.id);
        if (joueur && d) rumble.geste(gameState, joueur.playerId, d.n, d.g);
    });
    socket.on('rumble-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || gameState.lobbyMode !== 'rumble') return;
        // 👁 Le spectateur ne suit personne : le défi est le même pour tous.
        const joueur = gameState.players.get(socket.id);
        if (!joueur && !(gameState.spectateurs && gameState.spectateurs.has(socket.id))) return;
        socket.emit('rumble-reprise', rumble.etatPour(gameState, joueur ? joueur.playerId : null));
    });

    // ⚡ RUSH — la saisie se valide sans touche Entrée : le client envoie ce
    // qui est tapé, le serveur ne répond que si ça correspond. Il n'y a donc
    // jamais de « mauvaise réponse », seulement des portraits passés.
    socket.on('rush-saisie', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.rush.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;

        const portrait = rushPortrait(gameState, joueur.playerId);
        if (!portrait) return;

        const idCourant = rushIdCourant(gameState, joueur.playerId);
        // 🎵 Un extrait : le nom tapé EN ENTIER (titre, romaji, abréviation
        // AniList) valide tout seul, comme un portrait.
        if (rushOpening.estChanson(idCourant)) {
            if (rushOpening.valideTexte(idCourant, data && data.texte)) rushAvancer(gameState, joueur.playerId, 'trouve');
            return;
        }
        const perso = rushPersoParId(idCourant);
        if (!perso) return;

        const tape = rushNormaliser(data && data.texte);
        if (tape && rushFormes(perso).includes(tape)) {
            rushAvancer(gameState, joueur.playerId, 'trouve');
        }
    });

    // Reprendre une manche en cours apres un rafraichissement. Le serveur
    // garde le curseur de chacun : il n y a rien a reconstituer, seulement a
    // renvoyer. Sans ca, recharger la page laissait un ecran vide jusqu a la
    // fin du chrono.
    // 🏔️ Ascension : le moteur inscrit ses propres gestionnaires. Il reçoit de
    // quoi retrouver le salon, et non le salon lui-même — une socket peut en
    // changer, ses gestionnaires vivent aussi longtemps qu'elle.
    ascension.registerAscensionSocketHandlers(io, socket, () => roomDeSocket(socket));
    collect.registerCollectSocketHandlers(io, socket, () => roomDeSocket(socket));

    socket.on('rush-get-state', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        const joueur = joueurVu(gameState, socket);
        if (!joueur) return;
        if (joueur.spectateur) annoncerSuivi(gameState, socket, joueur.playerId);
        envoyerRepriseRush(socket, gameState, joueur.playerId);
    });
    function envoyerRepriseRush(socket, gameState, playerId) {
        const joueur = { playerId };

        if (!gameState.rush.active || !gameState.rush.joueurs.has(joueur.playerId)) {
            return socket.emit('rush-reprise', { enCours: false });
        }

        const etat = gameState.rush.joueurs.get(joueur.playerId);
        socket.emit('rush-reprise', {
            enCours: true,
            duree: gameState.rush.duree,
            limite: rushLimiteAffichee(gameState),
            contenu: gameState.rush.contenu,
            rendu: gameState.rush.rendu,
            finA: gameState.rush.finA,
            // Le reste compte plus que l'échéance — voir rush-game-started.
            // À la reprise il vaut d'autant plus : la manche a déjà couru.
            reste: Math.max(0, (gameState.rush.finA || 0) - Date.now()),
            portrait: rushPortrait(gameState, joueur.playerId),
            serie: etat.score,
            mult: rushMultiplicateur(gameState, etat),
            multiplicateur: gameState.rush.multiplicateur,
            record: etat.record,
            // ⚠️ Les jokers DÉJÀ BRÛLÉS restent brûlés après un
            // rafraîchissement : sans cette ligne, le client repartait de son
            // défaut et en affichait deux. Recharger la page aurait été la
            // façon la plus simple d'en avoir autant qu'on veut.
            jokers: gameState.rush.jokers,
            jokersRestants: etat.jokers,
            jokersTotal: RUSH_CONFIG.JOKERS,
            classement: rushClassement(gameState),
            limiteA: etat.limiteA || null,
        });
        // Le compte a rebours du portrait n est pas relance : le joueur reprend
        // avec le temps qui lui restait. Le relancer donnait une limite neuve a
        // chaque rechargement — un rafraichissement bien place suffisait a se
        // rallonger un portrait difficile.
    }

    // 👁 Le spectateur change de joueur suivi (classement du Rush). On lui
    // renvoie aussitôt l'état du nouveau, sans quoi il garderait le portrait
    // de l'ancien jusqu'à la prochaine trouvaille.
    socket.on('suivre-joueur', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.spectateurs) return;
        const s = gameState.spectateurs.get(socket.id);
        if (!s) return;
        const pid = String((data && data.playerId) || '');
        let ok = false;
        for (const p of gameState.players.values()) if (p.playerId === pid && !p.estBot) ok = true;
        if (!ok) return;
        s.suit = pid;
        annoncerSuivi(gameState, socket, pid);
        if (gameState.lobbyMode === 'rush') envoyerRepriseRush(socket, gameState, pid);
        else if (gameState.lobbyMode === 'clash') socket.emit('clash-reprise', clash.etatPour(gameState, pid));
        else if (gameState.lobbyMode === 'dive') socket.emit('dive-reprise', dive.etatPour(gameState, pid));
    });

    // Passer volontairement : la série casse, mais on n'attend pas la limite
    socket.on('rush-passer', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.rush.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        const etat = gameState.rush.joueurs.get(joueur.playerId);
        if (!etat) return;
        const now = Date.now();
        if (etat.passeA && now - etat.passeA < RUSH_CONFIG.PASSER_DELAI_MS) return;
        etat.passeA = now;
        rushAvancer(gameState, joueur.playerId, 'rate');
    });

    // 💡 Brûler un joker : on passe SANS casser la série. Deux par manche.
    //
    // ⚠️ Le compte est tenu par le SERVEUR et nulle part ailleurs. Le client
    // n'affiche que ce qu'on lui dit : une page bricolée qui enverrait cet
    // événement cent fois ne doit pas pouvoir traverser la manche entière
    // sans jamais casser sa série.
    socket.on('rush-joker', () => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.rush.active) return;
        if (!gameState.rush.jokers) return;          // réglage éteint
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        const etat = gameState.rush.joueurs.get(joueur.playerId);
        if (!etat || etat.jokers <= 0) return;
        // ⚠️ Et il n'y a pas de portrait à passer entre la dernière réponse et
        // la fin de manche : sans ce garde, le dernier joker partait dans le
        // vide une fois la séquence épuisée.
        if (!rushPortrait(gameState, joueur.playerId)) return;

        etat.jokers--;
        rushAvancer(gameState, joueur.playerId, 'joker');
    });

    // 🎵 Les suggestions de la saisie, une par œuvre. Calculées ICI et pas
    // dans la page : la liste des 1 500 œuvres et de leurs clés pèse 800 Ko.
    // ⚠️ Elles ne disent rien de la réponse : ce sont des œuvres populaires,
    // pas le vivier de la manche.
    socket.on('rush-suggerer', (texte, repondre) => {
        if (typeof repondre !== 'function') return;
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.rush.active || gameState.rush.contenu !== 'openings') return repondre([]);
        repondre(rushOpening.suggerer(String(texte || '').slice(0, 60)));
    });
    // 🎵 Une suggestion cliquée est une RÉPONSE : fausse, elle coûte l'extrait.
    // Sinon on balaierait les cinq propositions jusqu'à tomber juste.
    socket.on('rush-choix', (data) => {
        const gameState = roomDeSocket(socket);
        if (!gameState || !gameState.rush.active) return;
        const joueur = gameState.players.get(socket.id);
        if (!joueur) return;
        const id = rushIdCourant(gameState, joueur.playerId);
        if (!rushOpening.estChanson(id)) return;
        // ⚠️ UNE SUGGESTION FAUSSE NE CASSE RIEN (Adem, 11 déc. 2026) : comme un
        // nom faux tapé au Rush des portraits, elle est simplement refusée. Seuls
        // la limite par extrait et le bouton « passer » cassent la série.
        if (rushOpening.valideOeuvre(id, data && data.w)) rushAvancer(gameState, joueur.playerId, 'trouve');
        else socket.emit('rush-choix-faux');
    });

    // Soumettre un nom de personnage
    socket.on('bombanime-submit-name', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.bombanime.active) return;
        
        const result = submitBombanimeName(gameState, socket.id, data.name);
        
        if (!result.success) {
            // L'erreur est déjà envoyée dans submitBombanimeName
        }
    });
    
    // 🎯 Utiliser le bonus "Perso Gratuit" - donne un personnage aléatoire non utilisé
    socket.on('bombanime-use-free-character', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.bombanime.active) return;
        
        const player = gameState.players.get(socket.id);
        if (!player) return;
        
        // Vérifier que c'est le tour de ce joueur
        if (player.playerId !== gameState.bombanime.currentPlayerId) {
            socket.emit('bombanime-bonus-error', { error: 'not_your_turn' });
            return;
        }
        
        // Vérifier que le joueur a ce bonus
        const bonuses = gameState.bombanime.playerBonuses.get(player.playerId);
        if (!bonuses || bonuses.freeCharacter <= 0) {
            socket.emit('bombanime-bonus-error', { error: 'no_bonus_available' });
            return;
        }
        
        // Obtenir un personnage aléatoire non utilisé
        const freeChar = getRandomUnusedCharacter(gameState, gameState.bombanime.serie);
        if (!freeChar) {
            socket.emit('bombanime-bonus-error', { error: 'no_character_available' });
            return;
        }
        
        // ⚠️ Marquer le défi PRÉCIS que le joueur vient de cliquer. Sans
        // cette ligne, le compteur baissait mais aucun bouton ne se grisait.
        depenserDefi(gameState, player.playerId, data && data.challengeId, 'freeCharacter');

        // Décrémenter le bonus
        bonuses.freeCharacter--;
        
        console.log(`🎁 ${player.username} utilise Perso Gratuit: "${freeChar}" (reste: ${bonuses.freeCharacter})`);
        
        // Envoyer le personnage au joueur (il n'a plus qu'à appuyer sur Entrée)
        socket.emit('bombanime-free-character', {
            character: freeChar,
            bonusesRemaining: bonuses,
            // ⚠️ L état des défis repart avec : c est lui qui porte le
            // « used » du défi dépensé, donc le seul moyen pour le client de
            // savoir QUEL bouton griser.
            challenges: getBombanimePlayerChallengesState(gameState, player.playerId)
        });
    });
    
    // 🎯 Utiliser le bonus "Vie Extra" - ajoute une vie (max 2)
    socket.on('bombanime-use-extra-life', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.bombanime.active) return;
        
        const player = gameState.players.get(socket.id);
        if (!player) return;

        // ⚠️ UN JOUEUR ÉLIMINÉ NE REVIENT PAS. Le bonus de vie ne regardait
        // que son inventaire : à zéro vie, on pouvait le dépenser et rejouer
        // alors que la manche vous avait déjà sorti. Le cœur ne sert qu à
        // éviter l élimination, jamais à la défaire.
        if (player.lives <= 0) {
            socket.emit('bombanime-bonus-error', { error: 'eliminated' });
            return;
        }

        // Vérifier que le joueur a ce bonus
        const bonuses = gameState.bombanime.playerBonuses.get(player.playerId);
        if (!bonuses || bonuses.extraLife <= 0) {
            socket.emit('bombanime-bonus-error', { error: 'no_bonus_available' });
            return;
        }
        
        depenserDefi(gameState, player.playerId, data && data.challengeId, 'extraLife');

        // Décrémenter le bonus
        bonuses.extraLife--;
        
        // Ajouter une vie (max 2, sinon gâché)
        const maxLives = gameState.bombanime.lives || BOMBANIME_CONFIG.DEFAULT_LIVES;
        const oldLives = player.lives;
        
        if (player.lives < maxLives) {
            player.lives++;
            console.log(`❤️ ${player.username} utilise Vie Extra: ${oldLives} -> ${player.lives} (reste: ${bonuses.extraLife})`);
        } else {
            console.log(`❤️ ${player.username} utilise Vie Extra mais déjà au max (${player.lives}/${maxLives}) - GÂCHÉ`);
        }
        
        // Notifier tout le monde de la mise à jour des vies
        diffuser(gameState, 'bombanime-player-lives-updated', {
            playerId: player.playerId,
            playerUsername: player.username,
            lives: player.lives,
            playersData: getBombanimePlayersData(gameState)
        });
        
        // Envoyer confirmation au joueur
        socket.emit('bombanime-extra-life-used', {
            newLives: player.lives,
            wasWasted: oldLives >= maxLives,
            bonusesRemaining: bonuses,
            // Même raison que pour le perso gratuit : c est cet état qui dit
            // quel bouton se grise.
            challenges: getBombanimePlayerChallengesState(gameState, player.playerId)
        });
    });
    
    // Broadcaster ce que le joueur tape en temps réel
    socket.on('bombanime-typing', (data) => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.bombanime.active) return;
        
        const player = gameState.players.get(socket.id);
        if (!player) return;
        
        // Vérifier que c'est bien le tour de ce joueur
        if (player.playerId !== gameState.bombanime.currentPlayerId) return;
        
        // Aux autres du SALON. ⚠️ C'était `socket.broadcast.emit` : la frappe
        // partait à toutes les sockets du site, tous salons confondus.
        socket.to(gameState.roomCode).emit('bombanime-typing', {
            playerId: player.playerId,
            text: data.text || ''
        });
    });
    
    // Demander l'état actuel du jeu BombAnime (pour reconnexion)
    socket.on('bombanime-get-state', () => {
        // La socket dit sa room : sans elle, cet événement ne concerne personne
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        if (!gameState.bombanime.active) {
            socket.emit('bombanime-state', { active: false });
            return;
        }
        
        let player = gameState.players.get(socket.id);
        
        // 🔥 FIX: Si le joueur n'est pas trouvé par socketId, chercher par playerId
        // (cas d'un refresh pendant la partie : le socketId a changé)
        if (!player) {
            const authUser = authenticatedUsers.get(socket.id);
            if (authUser) {
                let oldSocketId = null;
                for (const [sid, p] of gameState.players.entries()) {
                    if (p.playerId === authUser.playerId) {
                        player = p;
                        oldSocketId = sid;
                        break;
                    }
                }
                
                if (player && oldSocketId && oldSocketId !== socket.id) {
                    console.log(`🔄 BombAnime resync: ${player.username} transféré ${oldSocketId} → ${socket.id}`);
                    
                    // Transférer les bonus et défis
                    const oldBonusData = gameState.playerBonuses.get(oldSocketId);
                    if (oldBonusData) {
                        gameState.playerBonuses.set(socket.id, oldBonusData);
                        gameState.playerBonuses.delete(oldSocketId);
                    }
                    const oldChallengesData = gameState.playerChallenges?.get(oldSocketId);
                    if (oldChallengesData) {
                        gameState.playerChallenges.set(socket.id, oldChallengesData);
                        gameState.playerChallenges.delete(oldSocketId);
                    }
                    
                    // Transférer l'entrée joueur
                    gameState.players.delete(oldSocketId);
                    gameState.answers.delete(oldSocketId);
                    player.socketId = socket.id;
                    gameState.players.set(socket.id, player);
                    
                    // Nettoyer les flags de déconnexion
                    delete player.disconnectedAt;
                    delete player.disconnectedSocketId;
                    delete player.pendingRemoval;
                }
            }
        }
        
        const myAlphabet = player ? 
            Array.from(gameState.bombanime.playerAlphabets.get(player.playerId) || []) : 
            [];
        
        // 🎯 Récupérer les défis et bonus du joueur
        const myChallenges = player ? getBombanimePlayerChallengesState(gameState, player.playerId) : [];
        const myBonuses = player ? getBombanimePlayerBonuses(gameState, player.playerId) : { freeCharacter: 0, extraLife: 0 };
        
        socket.emit('bombanime-state', {
            active: true,
            serie: gameState.bombanime.serie,
            timer: gameState.bombanime.timer,
            currentPlayerId: gameState.bombanime.currentPlayerId,
            playersOrder: gameState.bombanime.playersOrder,
            playersData: getBombanimePlayersData(gameState),
            myAlphabet: myAlphabet,
            // ⚠️ À la reprise aussi : sans elles, un joueur qui rafraîchit
            // retrouverait la grille de vingt-six, donc des lettres qu on ne
            // lui demande pas.
            lettresAlphabet: lettresDeLaManche(gameState),
            // ⚠️ Et le perso caché, indice compris. Sans lui, rafraîchir
            // remettait le masque à zéro : les lettres déjà gagnées par la
            // table disparaissaient de l écran de celui qui recharge.
            cache: persoCachePublic(gameState),
            bonusEnabled: gameState.bonusEnabled,
            usedNamesCount: gameState.bombanime.persosTrouves,
            direction: gameState.bombanime.bombDirection,
            ordre: gameState.bombanime.ordre,
            meche: gameState.bombanime.meche,
            mecheVisuelle: gameState.bombanime.mecheVisuelle,
            shiritori: !!gameState.bombanime.shiritori,
            lettreImposee: gameState.bombanime.shiritori ? gameState.bombanime.lettreImposee : null,
            lettreDe: gameState.bombanime.lettreDe,
            mecheTotal: gameState.bombanime.mecheTotal,
            // ⚠️ Passe par mecheRestante() : en continue le temps ne se déduit
            // pas du début du tour, la mèche ne repart pas avec lui.
            timeRemaining: gameState.bombanime.active
                ? mecheRestante(gameState)
                : gameState.bombanime.timer,
            // 🎯 Défis et bonus
            challenges: myChallenges,
            bonuses: myBonuses
        });
    });
    
    // 🆕 TEMPORAIRE: Ajouter un joueur fictif pour les tests
    // 🧪 Outil de mise au point : peupler le salon pour juger l'affichage
    // Déconnexion
    socket.on('disconnect', () => {
        // Le décompte par IP d'abord : il vaut pour toute socket, même pour
        // qui n'a jamais rejoint de salon. Le placer après la résolution de
        // room laissait fuir une unité par visiteur de passage.
        const ip = socket.handshake.headers['x-forwarded-for']?.split(',')[0] || socket.handshake.address;
        const currentConnections = connectionsByIP.get(ip) || 1;
        if (currentConnections <= 1) {
            connectionsByIP.delete(ip);
        } else {
            connectionsByIP.set(ip, currentConnections - 1);
        }

        // Le reste ne concerne que les sockets attachées à un salon
        const gameState = roomDeSocket(socket);
        if (!gameState) return;
        retirerSpectateur(gameState, socket.id);

        const player = gameState.players.get(socket.id);

        // 🔥 Retirer du tracker d'authentification
        if (authenticatedUsers.has(socket.id)) {
            const user = authenticatedUsers.get(socket.id);
            console.log(`🔌 ${user.username} déconnecté (authentifié)`);
            authenticatedUsers.delete(socket.id);
        }

        if (player) {
            console.log(`🔌 ${player.username} déconnecté (socket: ${socket.id})`);

            // Si une partie est en cours, NE PAS supprimer le joueur
            if (gameState.inProgress) {
                console.log(`⏳ ${player.username} marqué comme déconnecté (reste dans la partie)`);
                player.disconnectedAt = Date.now();
                player.disconnectedSocketId = socket.id;
                // 💬 Toujours absent après 20 s : il a quitté. Un rafraîchissement revient avant
                // et efface `disconnectedAt` — rien ne s écrit alors dans le fil.
                const marque = player.disconnectedAt;
                setTimeout(() => {
                    if (player.disconnectedAt === marque && !player.estBot) chatAnnoncer(gameState, 'q:' + player.playerId, player.username + ' a quitté la partie');
                }, CHAT_DEPART_MS);
                // 🆕 On ne supprime plus automatiquement - l'admin peut kick manuellement si besoin
                // ⚔️ Clash : on ne l'attend plus pour révéler un duel commun,
                // ni pour clore un Marathon où tout le monde a fini.
                if (gameState.lobbyMode === 'clash') clash.deconnecte(gameState);
                if (gameState.lobbyMode === 'rumble') rumble.deconnecte(gameState);
            } else {
                // 🆕 En lobby, attendre 5 secondes avant de supprimer (permet le refresh)
                // 🎴 Ne PAS supprimer l'admin-joueur sur disconnect (son socket admin reste actif)
                if (player.isAdmin) {
                    console.log(`🎴 ${player.username} (admin) déconnecté du lobby - conservé (admin-joueur)`);
                } else {
                    player.pendingRemoval = setTimeout(() => {
                        // 🔥 FIX: Si une partie a démarré entre-temps, NE PAS supprimer le joueur
                        if (gameState.inProgress) {
                            console.log(`⚠️ ${player.username} - pendingRemoval annulé (partie en cours)`);
                            delete player.pendingRemoval;
                            // Marquer comme déconnecté à la place
                            player.disconnectedAt = Date.now();
                            player.disconnectedSocketId = socket.id;
                            return;
                        }
                        
                        // Vérifier que le joueur n'a pas re-rejoint entre temps
                        const stillExists = gameState.players.get(socket.id);
                        if (stillExists && stillExists.pendingRemoval) {
                            console.log(`🗑️ ${player.username} supprimé du lobby (timeout ${DELAI_RETRAIT_JOUEUR_MS / 1000}s)`);
                            gameState.players.delete(socket.id);
                            gameState.answers.delete(socket.id);
                            broadcastLobbyUpdate(gameState);
                        }
                    }, DELAI_RETRAIT_JOUEUR_MS);
                }
            }
        }
    });
});



// ============================================
// 🆕 SYSTÈME DE BONUS
// ============================================

// Seuils de combo
const COMBO_THRESHOLDS = [3, 8, 14]; // Lvl1, Lvl2, Lvl3

// Mise à jour du combo d'un joueur (bonne réponse)
function updatePlayerCombo(gameState, socketId) {
    const bonusData = gameState.playerBonuses.get(socketId);
    if (!bonusData) return;

    // 🔥 NOUVEAU : Si déjà au niveau MAX, ne plus incrémenter
    if (bonusData.comboLevel >= 3) {
        console.log(`🎯 Joueur ${socketId} déjà au niveau MAX - Pas d'incrémentation`);
        return;
    }

    // Incrémenter le progrès
    bonusData.comboProgress++;

    console.log(`📊 Combo update: socketId=${socketId}, progress=${bonusData.comboProgress}, level=${bonusData.comboLevel}`);

    // Vérifier si on atteint un nouveau niveau
    const currentLevel = bonusData.comboLevel;
    if (currentLevel < 3) {
        const threshold = COMBO_THRESHOLDS[currentLevel];

        if (bonusData.comboProgress >= threshold) {
            bonusData.comboLevel++;

            // Débloquer le bonus correspondant - 🔥 REFONTE: Incrémenter l'inventaire
            let bonusType = '';
            if (bonusData.comboLevel === 1) {
                bonusType = '5050';
            } else if (bonusData.comboLevel === 2) {
                bonusType = 'reveal';
            } else if (bonusData.comboLevel === 3) {
                bonusType = gameState.mode === 'lives' ? 'shield' : 'doublex2';
            }

            if (bonusType) {
                bonusData.bonusInventory[bonusType]++;
                console.log(`🎉 Level up ! Joueur ${socketId}: Lvl${bonusData.comboLevel}, Bonus: ${bonusType} (x${bonusData.bonusInventory[bonusType]})`);
            }
        }
    }

    // 🔥 TOUJOURS envoyer combo-updated après CHAQUE bonne réponse
    const socket = io.sockets.sockets.get(socketId);
    if (socket) {
        socket.emit('combo-updated', {
            comboLevel: bonusData.comboLevel,
            comboProgress: bonusData.comboProgress,
            bonusInventory: bonusData.bonusInventory
        });
        console.log(`📡 combo-updated envoyé: level=${bonusData.comboLevel}, progress=${bonusData.comboProgress}, inventory=${JSON.stringify(bonusData.bonusInventory)}`);
    }
}

// Utilisation d'un bonus - 🔥 REFONTE: Décrémenter l'inventaire
// ✖️ Combien de ×2 chaque joueur a joués sur la question en cours. Rangé à
// PART, sous l'objet question lui-même (WeakMap) : rien à remettre à zéro
// d'une question à l'autre, un départage qui rejoue le même numéro repart
// bien de zéro, et rien de tout ça ne voyage jamais avec un joueur ou une
// question sérialisés.
const PILES_X2 = new WeakMap();
function pileX2De(gameState, player) {
    const m = gameState.currentQuestion && PILES_X2.get(gameState.currentQuestion);
    return (m && m.get(player.playerId)) || 0;
}

function usePlayerBonus(gameState, socketId, bonusType) {
    const bonusData = gameState.playerBonuses.get(socketId);
    if (!bonusData) return false;

    // Vérifier que le bonus est disponible dans l'inventaire
    if (!bonusData.bonusInventory[bonusType] || bonusData.bonusInventory[bonusType] <= 0) {
        return false;
    }

    // Décrémenter l'inventaire
    bonusData.bonusInventory[bonusType]--;

    console.log(`✅ Bonus "${bonusType}" utilisé par joueur ${socketId} (reste: ${bonusData.bonusInventory[bonusType]})`);

    return true;
}

// Reset des bonus et défis en fin de partie
function resetAllBonuses(gameState) {
    gameState.playerBonuses.clear();
    gameState.activeChallenges = [];
    gameState.playerChallenges.clear();
    console.log('🔄 Reset de tous les bonus et défis');
}


// FONCTION: Générer les données communes pour game-ended
async function generateGameEndedData(gameState) {
    const playersData = Array.from(gameState.players.values()).map(p => ({
        playerId: p.playerId,
        username: p.username,
        lives: p.lives,
        points: p.points || 0,
        correctAnswers: p.correctAnswers,
        isLastGlobalWinner: p.playerId === gameState.lastGlobalWinner,
        team: p.team || null // 🆕 Inclure l'équipe pour mode Rivalité
    }));

    const topPlayers = [];

    return { playersData, topPlayers };
}


// FONCTION: Reset complet de l'état du jeu
function resetGameState(gameState) {
    gameState.inProgress = false;
    gameState.endingGame = false; // 🆕 Reset du flag de finalisation
    gameState.currentGameId = null;
    gameState.currentQuestionIndex = 0;
    gameState.currentQuestion = null;
    gameState.showResults = false;
    gameState.lastQuestionResults = null;
    gameState.questionStartTime = null;
    gameState.gameStartTime = null;
    gameState.initialPlayerCount = 0; // 🆕 Reset du compteur initial
    // Les joueurs restent dans le salon : c'est ce qui permet d'enchaîner une
    // manche sans re-partager le code. start-game remet leurs vies, points,
    // bonus et défis à neuf.
    gameState.answers.clear();
    gameState.pendingJoins.clear(); // 🔓 Reset les réservations
    gameState.isTiebreaker = false;
    gameState.tiebreakerPlayers = [];
    gameState.isRivalryTiebreaker = false; // 🆕 Reset tiebreaker Rivalry
    
    // 🆕 Annuler le timeout du tiebreaker rivalry
    if (gameState.rivalryTiebreakerTimeout) {
        clearTimeout(gameState.rivalryTiebreakerTimeout);
        gameState.rivalryTiebreakerTimeout = null;
    }
    if (gameState.rivalryRevealTimeout) {
        clearTimeout(gameState.rivalryRevealTimeout);
        gameState.rivalryRevealTimeout = null;
    }
    if (gameState.rivalryEndGameTimeout) {
        clearTimeout(gameState.rivalryEndGameTimeout);
        gameState.rivalryEndGameTimeout = null;
    }

    gameState.players.forEach(player => {
        player.activeShield = false;
    });

    resetAllBonuses(gameState);


    // 🔥 COMMENTER CES LIGNES
    // gameState.isActive = false;
    // diffuser(gameState, 'game-deactivated');
    // console.log('🔒 Lobby fermé automatiquement après la fin de partie');

    // 🆕 Annuler le timeout auto mode si actif
    if (gameState.autoModeTimeout) {
        clearTimeout(gameState.autoModeTimeout);
        gameState.autoModeTimeout = null;
    }

    // 🆕 OPTIONNEL : Log pour savoir que le jeu reste ouvert
    console.log('✅ Partie terminée - Lobby reste ouvert pour la prochaine partie');
}




// L'écran ne montre les pourcentages qu'une fois la question close — mais ils
// partaient dès la première réponse, à tous les joueurs. Il suffisait d'écouter
// la socket pour voir la foule se ranger, puis de choisir la majorité. On ne
// diffuse donc la répartition qu'au moment où elle s'affiche ; pendant la
// question, seul le nombre de répondants circule, qui ne dit rien de leur choix.
function updateLiveAnswerStats(gameState) {
    const answerCounts = {};

    if (gameState.showResults) {
        gameState.liveAnswers.forEach((answerIndex) => {
            if (!answerCounts[answerIndex]) {
                answerCounts[answerIndex] = 0;
            }
            answerCounts[answerIndex]++;
        });
    }

    diffuser(gameState, 'live-answer-stats', {
        answerCounts: answerCounts,
        answeredCount: gameState.liveAnswers.size,
        totalPlayers: gameState.players.size
    });
}

// 🆕 Version throttlée - appeler celle-ci à la place
function throttledUpdateLiveAnswerStats(gameState) {
    const now = Date.now();

    // Si assez de temps s'est écoulé, envoyer immédiatement
    if (now - gameState.lastStatsUpdate >= STATS_THROTTLE_MS) {
        gameState.lastStatsUpdate = now;
        updateLiveAnswerStats(gameState);
        gameState.pendingStatsUpdate = false;
    }
    // Sinon, programmer un envoi différé (si pas déjà programmé)
    else if (!gameState.pendingStatsUpdate) {
        gameState.pendingStatsUpdate = true;
        const delay = STATS_THROTTLE_MS - (now - gameState.lastStatsUpdate);

        setTimeout(() => {
            gameState.lastStatsUpdate = Date.now();
            updateLiveAnswerStats(gameState);
            gameState.pendingStatsUpdate = false;
        }, delay);
    }
}







// ============================================
// Gestion des erreurs
// ============================================




process.on('unhandledRejection', (error) => {
    console.error('❌ Unhandled rejection:', error);
});


// Un port déjà occupé est le cas le plus banal en développement : un serveur
// oublié dans un autre terminal. Une trace de vingt lignes n'aide personne.
server.on('error', (err) => {
    if (err.code !== 'EADDRINUSE') throw err;
    console.error(`
❌ Le port ${PORT} est déjà pris — un autre serveur tourne sans doute déjà.`);
    console.error('   Pour voir lequel :  netstat -ano | findstr :' + PORT);
    console.error('   Pour le fermer   :  taskkill /F /PID <numéro>');
    console.error(`   Ou lancer ailleurs :  PORT=7001 npm start
`);
    process.exit(1);
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught exception:', error);
    process.exit(1);
});