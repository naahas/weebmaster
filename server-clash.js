// ⚔️ CLASH — le moteur de l'Arène.
//
// Deux personnages face à face, le joueur désigne celui qui a le plus de
// favoris MyAnimeList. Juste : la série monte. Faux : elle s'arrête, et on
// garde le record.
//
// Le mode est SOLO au sens du site (comme Rush et Dive en mêlée) : chacun
// descend sa propre suite de duels dans le même salon, sans attendre
// personne. Tout l'état utile est donc rangé par joueur.
//
// ⚠️ LE MODULE NE CONNAÎT DU SERVEUR QUE CE QU'ON LUI PASSE. C'est ce qui
// permet d'éprouver le moteur sans lancer quoi que ce soit — même parti pris
// que Choice et Dive.
const fs = require('fs');
const path = require('path');

// ════════════════════════════════════════════════════════════════════
// LES THÈMES — ce qu'on compare
// ════════════════════════════════════════════════════════════════════
// 🎯 UN THÈME, C'EST UN FICHIER, UN NOMBRE ET UN DOSSIER D'IMAGES. Le reste
// du mode (le tirage, la bande d'écart, la montée, les sous-modes) ne connaît
// qu'une chose : `valeur`. Ajouter un axe ne demande donc qu'une entrée ici.
//
// ⚠️⚠️ `valeur` ET `poids` SONT DEUX CHOSES, et les confondre casse le
// tirage en silence. `valeur` est ce qu'on COMPARE dans le duel ; `poids` est
// ce qui ORDONNE le vivier, c'est-à-dire la notoriété — `PART_PREMIER` borne
// le premier tiré au haut de ce classement pour éviter deux inconnus face à
// face (voir son commentaire plus bas). Sur `fans` les deux sont le même
// champ, ce qui a longtemps rendu la distinction invisible. Sur `episodes`
// elles divergent : trier par nombre d'épisodes ferait partir TOUS les duels
// sur des séries-fleuves, alors que « connu » se mesure en membres MAL.
//
// ⚠️ `img` PORTE LE CHEMIN COMPLET, pas le seul nom de fichier. Le client
// préfixait `/rushpic/` en dur à deux endroits ; avec deux dossiers d'images
// il aurait fallu y recopier la règle, donc deux vérités à tenir d'accord.
const THEMES = {
    // 1 362 personnages sur 154 séries, chacun avec son portrait de `rushpic`
    // et ses favoris MAL. Voir l'en-tête de `clash-favoris.json` : il dit
    // d'où ils viennent, et surtout qui MANQUE et pourquoi.
    // ℹ️ Le compte disait « 556 » : c'était celui du premier relevé, et il
    // était faux depuis l'élargissement du casting. `npm run clash:page`
    // l'imprime en tête de la page des personnages, c'est là qu'on le relit.
    fans: {
        // ⚠️ « Popularité » À L'ÉCRAN, `fans` DANS LE CODE (Adem, 7 déc. 2026).
        // L'id ne bouge pas : il est écrit en base dans les `reglages` de
        // chaque partie jouée, et `CLASSEMENT_RECORDS.clash.filtres` compare
        // `reglages->>theme` à `'fans'` — le renommer sortirait du palmarès
        // toutes les parties d'avant, définitivement. Un nom d'affichage se
        // change, un identifiant de données non.
        nom: 'Popularité',
        unite: 'FAVORIS',
        // ⚠️ LA QUESTION APPARTIENT AU THÈME, ELLE AUSSI. Elle était écrite
        // en dur dans le gabarit (« Qui est le plus populaire ? ») et l'axe
        // des épisodes la posait telle quelle : une question FAUSSE en haut
        // de l'écran, au-dessus de deux cartes qui n'y répondent pas. Vu au
        // rendu, jamais par un test — aucun ne lit ce texte.
        question: 'Qui est le plus populaire ?',
        fichier: 'clash-favoris.json',
        entrees: (brut) => brut.personnages,
        garde: (p) => p && p.img && p.favoris > 0,
        carte: (p) => ({
            id: p.id, nom: p.nom, soustitre: p.anime,
            img: '/rushpic/' + p.img,
            valeur: p.favoris, poids: p.favoris,
            principal: p.principal === true,
            // ⚠️ `malId` ne sert PAS au jeu — `carteVisible` ne l'envoie
            // jamais. Il reste sur la carte parce que c'est la seule clef
            // par laquelle une suite peut dire « deux entrées désignent la
            // même fiche », et un doublon mettrait deux fois le même
            // personnage dans un vivier qui s'interdit justement les retours.
            malId: p.malId,
        }),
    },
    // 151 séries, et le nombre d'épisodes de TOUTE la franchise — c'est le
    // chiffre qu'un joueur a en tête (Naruto 720, pas 220). Voir
    // `clash-episodes.json` : les coupes faites à la main y sont nommées.
    episodes: {
        nom: 'Épisodes',
        unite: 'ÉPISODES',
        // ⚠️ « A LE PLUS D'ÉPISODES » ET PAS « EST LA PLUS LONGUE » (Adem,
        // 7 déc. 2026). La seconde formule avait été préférée pour laisser
        // entendre la franchise entière sans l'écrire — mais « longue » se
        // lit aussi bien en DURÉE qu'en nombre d'épisodes, et le nombre
        // affiché juste en dessous compte des épisodes. La question doit
        // nommer l'unité qu'on compare.
        question: "Quelle série a le plus d'épisodes ?",
        fichier: 'clash-episodes.json',
        entrees: (brut) => brut,              // ce fichier EST un tableau
        garde: (s) => s && s.img && s.episodes > 0,
        carte: (s) => ({
            // ⚠️ Pas d'`id` dans le fichier : on le fabrique à partir du nom,
            // exactement comme le nom de la jaquette. Il sert à `vus`, donc il
            // doit être stable d'un duel à l'autre — pas un indice de tableau.
            id: identifiant(s.nom),
            nom: s.nom,
            // ⚠️⚠️ PAS DE SOUS-TITRE SUR CET AXE, et surtout PAS L'ANNÉE
            // (Adem, 7 déc. 2026 : « enlève la date en dessous du nom de la
            // série pour pas induire en erreur »). Elle y a figuré une
            // journée, et elle MENTAIT : le nombre compare toute la
            // franchise — Dragon Ball Z va jusqu'en 1996 —, alors que
            // l'année affichée est celle du PREMIER épisode. Mise sous un
            // nombre qui couvre vingt ans, elle se lit comme sa date.
            // ℹ️ `debut` reste dans le fichier : c'est un fait sur la série,
            // et il sert à s'y retrouver. Il n'atteint simplement plus
            // l'écran.
            soustitre: '',
            img: '/animepic/' + identifiant(s.nom) + '.webp',
            valeur: s.episodes,
            poids: s.membres || 0,
            malId: s.malId,
        }),
    },
    // 📚 Le nombre de TOMES du manga (11 déc. 2026). Une entrée par MANGA, pas
    // par anime : Dragon Ball et Dragon Ball Z adaptent le même. Seuls les
    // animes tirés d'un manga y sont — un light novel ou un jeu n'a pas de
    // « tomes » que quelqu'un ait en tête. Relevé par `clash-tomes.js` puis
    // `clash-tomes-finir.js` : MAL pour les mangas finis, MangaUpdates pour
    // ceux EN COURS (MAL leur met 0).
    // ⚠️ Les images sont les COUVERTURES du manga (AniList), dans
    // `src/img/mangapic/` — pas les jaquettes d'anime (Adem).
    // ⚠️ Un manga en cours BOUGE : son compte est celui du jour du relevé.
    tomes: {
        nom: 'Tomes',
        unite: 'TOMES',
        question: 'Quel manga a le plus de tomes ?',
        fichier: 'clash-tomes.json',
        entrees: (brut) => brut,
        garde: (s) => s && s.tomes > 0,
        carte: (s) => ({
            id: 't-' + identifiant(s.nom),
            nom: s.nom,
            soustitre: '',
            img: '/mangapic/' + identifiant(s.nom) + '.webp',
            valeur: s.tomes,
            poids: s.membres || 0,
            malId: s.malId,
        }),
    },
};

// Le même calcul que le nom de fichier des jaquettes. Les deux doivent rester
// d'accord : un écart ici rendrait une carte sans image, et seulement sur
// les séries dont le nom porte une ponctuation.
// ⚠️ AUCUN TITRE DE `clash-episodes.json` N'EST ACCENTUÉ AUJOURD'HUI : la
// branche qui retire les diacritiques n'est donc éprouvée par rien. Le
// contrôle « chaque jaquette existe sur le disque » de `npm run test:clash`
// passerait même si elle était cassée. À revérifier à la main le jour où un
// titre accentué entre dans le fichier.
function identifiant(nom) {
    return String(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function themeDe(etat) {
    return (etat && THEMES[etat.theme]) ? etat.theme : 'fans';
}

// Ce que le client doit afficher dans son tiroir.
//
// ⚠️ CHAQUE THÈME PORTE SES PROPRES FILTRES, et c'est ce qui permet au tiroir
// de n'avoir qu'UNE ligne. Le réglage `filtre` du salon, lui, reste un champ
// à part — le palmarès filtre dessus et `reglagesDeLaPartie` l'écrit. C'est
// l'AFFICHAGE qui réunit les deux, pas le modèle : les fondre pour de bon
// obligerait à réécrire la règle de lecture du classement, pour une ligne
// d'écran en moins.
function themesDisponibles() {
    return Object.entries(THEMES).map(([id, t]) => ({
        id, nom: t.nom, unite: t.unite, filtres: filtresDisponibles(id),
    }));
}

// ════════════════════════════════════════════════════════════════════
// LE VIVIER
// ════════════════════════════════════════════════════════════════════

// 🔍 LES FILTRES — choisir un sous-ensemble par son SENS.
//
// ⚠️ UN FILTRE N'EST PAS UNE BORNE DE RANG. Le réglage « Personnages »
// (120 · 200 · 300 · Tous) qui a vécu une journée coupait par la notoriété ;
// celui-ci coupe par le sujet. La différence se voit en jouant : une borne
// rend le mode plus facile, un filtre le rend DIFFÉRENT.
//
// ⚠️ ET SEUL « tout » COMPTE AU CLASSEMENT (Adem, 6 déc. 2026). Les parties
// filtrées sont enregistrées comme les autres — c'est une règle de LECTURE,
// dans `CLASSEMENT_RECORDS.clash.filtres` — mais elles n'entrent pas au
// palmarès : un record doit être unique pour avoir du prix. Ajouter un filtre
// ici ne change donc rien au palmarès, et c'est voulu.
//
// Pour en ajouter un : une entrée ici, et rien d'autre côté serveur. Le
// client lit la liste par `clash-config`, il ne la recopie pas.
//
// ⚠️ LES FILTRES SONT PAR THÈME. « Protagonistes » n'a aucun sens sur des
// séries ; le proposer quand même aurait donné un réglage qui vide le vivier
// et fait refuser le démarrage, sans rien dire de pourquoi.
const FILTRES = {
    fans: {
        tout:          { nom: 'Tout', garde: null },
        // 🎭 `principal` vient du champ `role` de MAL, relevé une fois et rangé
        // dans `clash-favoris.json`. ⚠️ Son ABSENCE vaut « second rôle » : on
        // n'écrit que les `true`, mille `false` alourdiraient le fichier sans
        // rien apprendre.
        protagonistes: { nom: 'Protagonistes', garde: (p) => p.principal === true },
    },
    episodes: {
        // 🎯 « Anime » ET PAS « Tout », et c'est un nom D'AFFICHAGE : l'id
        // reste `tout`, donc le palmarès (`filtre: 'tout'`) et
        // `reglagesDeLaPartie` ne bougent pas d'un champ. La ligne
        // « Sous-thème » du tiroir est une liste à un seul élément sur cet
        // axe ; « Tout » y aurait répondu à une question que personne ne
        // pose, là où « Anime » dit ce qu'on compare.
        tout: { nom: 'Anime', garde: null },
    },
    tomes: {
        tout: { nom: 'Manga', garde: null },
    },
};

function filtresDuTheme(theme) {
    return FILTRES[theme] || FILTRES.fans;
}

// ⚠️ LE PLANCHER, ET IL N'EST PAS DÉCORATIF. Le tirage exclut ce qu'on a
// déjà vu (jusqu'à 66 % du vivier) et exige une bande d'écart : sous une
// quarantaine de têtes, les mêmes reviennent au quatrième duel et la bande
// ne trouve plus personne, donc elle se relâche — le filtre rendrait un mode
// à la fois répétitif ET plus facile, sans que rien ne le dise. Un filtre
// trop maigre est donc REFUSÉ au démarrage, pas rendu silencieusement bancal.
const MIN_VIVIER = 40;

// Un cache par thème et par filtre : la lecture du fichier, la mise en forme
// et le tri ne se refont pas à chaque duel.
// ⚠️ `charger()` SANS ARGUMENT garde exactement son ancien comportement —
// thème `fans`, filtre `tout`. Les suites et `clash-page.js` l'appellent
// comme ça, et aucune n'a à savoir que les thèmes existent.
const CACHES = new Map();

function charger(filtre, theme) {
    const t = THEMES[theme] ? theme : 'fans';
    const def = filtresDuTheme(t)[filtre];
    const clef = t + '|' + (def ? filtre : 'tout');
    if (CACHES.has(clef)) return CACHES.get(clef);

    const base = t + '|tout';
    if (!CACHES.has(base)) {
        const brut = JSON.parse(fs.readFileSync(path.join(__dirname, THEMES[t].fichier), 'utf8'));
        // Mis en forme UNE FOIS puis trié par poids décroissant : le rang
        // d'une entrée dans ce tableau EST sa notoriété, et le tirage s'en
        // sert. Tout ce qui suit ne parle plus que de `valeur` et de `poids`.
        CACHES.set(base, THEMES[t].entrees(brut)
            .filter(THEMES[t].garde)
            .map(THEMES[t].carte)
            .sort((a, b) => b.poids - a.poids));
    }
    if (clef === base) return CACHES.get(base);
    CACHES.set(clef, CACHES.get(base).filter(def.garde));
    return CACHES.get(clef);
}

// ⚠️ Le thème et le filtre se lisent sur l'ÉTAT DU SALON et nulle part
// ailleurs. Les lire dans le réglage du client aurait fait deux vérités, et
// c'est le serveur qui tire. Une valeur inconnue retombe sur le défaut plutôt
// que sur un vivier vide : un salon ouvert avec une vieille valeur doit
// rester jouable.
function vivierDe(etat) {
    const t = themeDe(etat);
    return charger(etat && filtresDuTheme(t)[etat.filtre] ? etat.filtre : 'tout', t);
}

// Ce que le client doit afficher dans son tiroir. ⚠️ Il reçoit AUSSI le
// compte : « Protagonistes · 412 » répond tout seul à « est-ce que ça vaut
// le coup », là où un libellé nu laisse deviner.
function filtresDisponibles(theme) {
    const t = THEMES[theme] ? theme : 'fans';
    return Object.entries(filtresDuTheme(t)).map(([id, d]) => ({
        id, nom: d.nom, combien: charger(id, t).length,
    }));
}

// ════════════════════════════════════════════════════════════════════
// LE TIRAGE — c'est ici que se joue l'intérêt du mode
// ════════════════════════════════════════════════════════════════════
// ⚠️ LE TIRAGE AU HASARD NE MARCHE PAS À 556. Le prototype en avait 47 et
// prenait au hasard ; à 556 ça donne deux échecs opposés, aussi ennuyeux
// l'un que l'autre :
//   — deux inconnus l'un contre l'autre : le joueur joue à pile ou face ;
//   — 182 116 contre 31 : la réponse se voit sans réfléchir.
// On corrige les deux séparément.

// 1. LA NOTORIÉTÉ. On ne tire pas uniformément : le poids décroît avec le
//    rang, pour que les visages connus reviennent souvent sans que les
//    autres disparaissent.
//
// ⚠️ IL N'Y A PLUS DE BORNE DE VIVIER. Un réglage « Personnages »
// (120 · 200 · 300 · Tous) a existé du 5 décembre 2026 au même jour : Adem
// l'a retiré — *« par défaut ce sera toujours tout »* — en prévoyant des
// FILTRES à la place (une série, les protagonistes…), qui sont une autre
// idée : choisir un sous-ensemble par son SENS, pas par son rang.
// Ce qui tenait les duels, ce n'était d'ailleurs pas la borne mais la bande
// d'écart : deux personnages ne s'affrontent que si leurs favoris sont assez
// proches, et c'est elle qui empêche un 200 de tomber contre un 150 000.

// 2. L'ÉCART. Deux personnages ne s'affrontent que si leurs favoris sont
//    assez loin l'un de l'autre pour qu'une réponse existe — et la distance
//    exigée SE RESSERRE à mesure que la série monte. C'est ce qui fait qu'un
//    record veut dire quelque chose : les premiers duels se lisent, les
//    vingtièmes se devinent.
//    L'écart est un RAPPORT, jamais une différence : 500 contre 100 est aussi
//    lisible que 100 000 contre 20 000, alors que l'écart brut est mille fois
//    plus grand.
const ECART_DEPART = 2.2;   // au premier duel, le double au moins
const ECART_FOND   = 1.06;  // au bout de la montée, 6 % suffisent à départager
const PALIER       = 18;    // nombre de duels pour aller de l'un à l'autre

// ⚠️ LA BANDE A DEUX BORDS, ET LE HAUT COMPTE AUTANT QUE LE BAS. Première
// version : seul le seuil bas se resserrait, le haut restait à ×3,2 du
// seuil. Résultat mesuré sur 780 duels — l'écart MOYEN tombait de ×4,09 à
// ×2,02, une simple division par deux qui ne se sentait pas en jouant.
// Maintenant le plafond se resserre avec le plancher : ×3,2 du seuil au
// début, ×1,35 à la fin. L'écart moyen descend alors de ×4 à ×1,2.
function bandeHaute(t) { return 1.35 + 1.85 * (1 - t); }

// `montee` à false : l'écart exigé est TIRÉ AU HASARD à chaque duel entre
// le plus facile et le plus serré. Pas de progression, pas d'ordre — un
// duel évident peut suivre un duel impossible. C'est l'autre proposition
// du réglage « Montée ».
function ecartExige(serie, montee = true, hasard = null) {
    if (montee === false) {
        const h = hasard ? hasard() : Math.random();
        return ECART_FOND + (ECART_DEPART - ECART_FOND) * h;
    }
    const t = Math.min(1, Math.max(0, serie / PALIER));
    // Décroissance douce : les premiers duels s'écartent vite, les derniers
    // se resserrent lentement — sinon la marche entre le 15e et le 16e duel
    // se sentirait plus que celle entre le 1er et le 2e.
    return ECART_FOND + (ECART_DEPART - ECART_FOND) * Math.pow(1 - t, 1.6);
}

// L'avancement dans la montée, de 0 à 1. Sert au plafond de la bande.
function avancement(serie, montee) {
    if (montee === false) return 0;
    return Math.min(1, Math.max(0, serie / PALIER));
}

const ecart = (a, b) => (a >= b ? a / Math.max(b, 1) : b / Math.max(a, 1));

// Tire un rang dans [0, n[ en favorisant le haut du classement.
// `Math.pow(hasard, 2.2)` tasse le tirage vers 0.
function rangPondere(n, hasard) {
    return Math.min(n - 1, Math.floor(Math.pow(hasard(), 2.2) * n));
}

// ⚠️ LE PREMIER TIRÉ EST BORNÉ AU HAUT DU CASTING, LE SECOND NON. C'est LUI
// qui décide du duel : la bande colle le challenger à ses favoris, donc une
// référence obscure appelle forcément un challenger obscur, et l'on obtient
// un pile ou face. Mesuré à 1 290 personnages sans cette borne : **21 % des
// duels opposaient deux personnages sous 500 favoris**, contre 0 % du temps
// où le vivier était plafonné à 300. Avec le premier tiré pris dans les
// 70 % du haut, on tombe à **2 %**, sans perdre la variété — 535 têtes
// différentes sur 480 duels contre 640 sans borne, pour le même écart moyen.
//
// ⚠️ CE N'EST PAS LE CAP QU'ADEM A RETIRÉ. Le bas du casting reste
// parfaitement atteignable : il sort comme CHALLENGER, face à quelqu'un de
// sa valeur. Ce qu'on refuse, c'est qu'il serve de point de départ.
//
// Renforcer l'exposant ne suffisait pas : même à 4,5 il restait 11 % de
// duels entre méconnus, et la variété tombait à 524 têtes. L'exposant
// pondère, la borne décide.
const PART_PREMIER = 0.7;

function tirerPremier(etat, exclus, hasard) {
    const tout = vivierDe(etat);
    // Le plancher de 60 protège un casting qui rétrécirait : à 50
    // personnages, 70 % n'en laisserait que 35 et les mêmes reviendraient.
    const pool = tout.slice(0, Math.max(60, Math.floor(tout.length * PART_PREMIER)));
    for (let essai = 0; essai < 60; essai++) {
        const p = pool[rangPondere(pool.length, hasard)];
        if (p && !exclus.has(p.id)) return p;
    }
    return pool.find((p) => !exclus.has(p.id)) || tout.find((p) => !exclus.has(p.id)) || tout[0];
}

// Le second : il doit être à la bonne distance du premier.
// ⚠️ SI AUCUN CANDIDAT NE TIENT DANS LA BANDE, ON ÉLARGIT PLUTÔT QUE DE
// RENDRE NULL. Aux deux bouts du classement la bande se vide — Lelouch à
// 182 116 n'a personne à 6 % près au-dessus de lui. Un duel un peu plus
// facile vaut mieux qu'une manche qui ne part pas.
// ⚠️ LES DÉJÀ-VUS REVIENNENT AVANT QUE L'ÉCART S'ÉLARGISSE (Adem, 10 déc.
// 2026 : « faut les remettre tant que ça fasse des duels différents »). Sur
// une longue série, la bande serrée autour du premier finit par ne contenir
// que des cartes déjà montrées : les exclure élargissait l'écart, c'est-à-dire
// rendait le duel FACILE pile au moment où la montée le veut dur. À chaque
// cran on essaie donc d'abord les neufs, puis les déjà-vus — sauf `evite`, la
// paire du duel d'avant, pour ne jamais rejouer le même duel deux fois de
// suite. Et le dernier repli ignore toute exclusion : tant que deux valeurs
// différentes existent dans le vivier, une partie ne s'arrête jamais faute
// de cartes.
function tirerSecond(etat, ref, exclus, serie, hasard, evite) {
    const pool = vivierDe(etat);
    const montee = avecMontee(etat);
    const vise = ecartExige(serie, montee, hasard);
    const haut = bandeHaute(avancement(serie, montee));
    const libre = (p) => p.id !== ref.id && !(evite && evite.has(p.id));
    for (const seuil of [vise, vise * 0.7, 1.02, 1.0]) {
        const dansLaBande = (p) => p.valeur !== ref.valeur
            && ecart(p.valeur, ref.valeur) >= seuil
            // ⚠️ UNE BORNE HAUTE, sinon la bande « au moins 1,06 » contient
            // aussi les écarts de 1 à 500, et on retombe sur le duel évident.
            && ecart(p.valeur, ref.valeur) <= seuil * haut;
        const neufs = pool.filter((p) => !exclus.has(p.id) && dansLaBande(p));
        if (neufs.length) return neufs[rangPondere(neufs.length, hasard)];
        const revus = pool.filter((p) => libre(p) && dansLaBande(p));
        if (revus.length) return revus[rangPondere(revus.length, hasard)];
    }
    return pool.find((p) => !exclus.has(p.id) && p.valeur !== ref.valeur)
        || pool.find((p) => libre(p) && p.valeur !== ref.valeur)
        || pool.find((p) => p.id !== ref.id && p.valeur !== ref.valeur)
        || null;
}

// ════════════════════════════════════════════════════════════════════
// L'ÉTAT
// ════════════════════════════════════════════════════════════════════
function etatNeuf() {
    return {
        active: false,
        demarreA: 0,
        // ⚠️ LES DEUX SOUS-MODES SONT DANS LE MODE, décidé par Adem.
        // `nouveaux` : deux inconnus à chaque duel.
        // `reste` : le gagnant garde sa place à gauche, son chiffre reste
        // affiché, et un nouveau challenger arrive à droite.
        //
        // ⚠️ LE DÉFAUT EST `nouveaux` DEPUIS LE 5 DÉCEMBRE 2026, et ce n'est
        // pas un goût : « le gagnant reste » se mange lui-même. Le tenant
        // qu'on garde est celui qui VAUT LE PLUS, donc il monte en popularité
        // à chaque manche jusqu'à se figer sur un Luffy que plus rien ne bat.
        // Ses mots : « on peut a priori savoir que Luffy perdra quasiment
        // jamais ». Le duel n'a plus de question. `reste` reste proposé dans
        // le tiroir — il a sa tension propre, on sait ce qu'on a à battre —
        // mais il n'est plus ce qu'on découvre en lançant une partie.
        sousMode: 'nouveaux',
        // 🎯 L'AXE COMPARÉ. `fans` est le défaut — les favoris MAL, le mode
        // d'origine ; `episodes` compare la longueur des franchises. Voir
        // `THEMES` en tête de fichier : ajouter un axe n'y demande qu'une
        // entrée. ⚠️ Les tailles de personnages et les vues d'openings ont
        // été ÉCARTÉES faute de source (voir la mémoire du projet), ce n'est
        // pas un chantier en attente.
        theme: 'fans',
        // ⚠️ LA MONTÉE. `true` : plus la série avance, plus les deux scores
        // se rapprochent — c'est ce qui donne un sens au record, les premiers
        // duels se lisent et les vingtièmes se devinent. `false` : l'écart
        // exigé est tiré au hasard à chaque duel, sans ordre ni progression.
        // Appelé « Montée » et pas « Difficulté » : le réglage ne dit pas si
        // c'est dur, il dit si ça DEVIENT dur.
        montee: true,
        // 🔍 Le sous-ensemble joué. Voir `FILTRES` en tête de fichier.
        // ⚠️ Le défaut est « tout », et c'est le SEUL qui compte au
        // classement : un salon qui ouvrirait sur un filtre priverait son
        // hôte du palmarès sans le lui dire.
        filtre: 'tout',
        // ═══ MARATHON ET SURVIE (Adem, 10 déc. 2026) ═══════════════════
        // ⚠️ DEUX MODES, PAS TROIS. Le « sans fin » d'avant n'est pas un mode
        // à part : c'est le Marathon avec `nbDuels` à 0. Le bouton
        // « Terminer » de l'hôte n'existe que là.
        mode: 'marathon',            // marathon | survie
        // 0 = infini. ⚠️ Seul dans le salon on joue le Marathon à l'infini ;
        // au DEUXIÈME joueur le salon passe tout seul en SURVIE — sauf si
        // l'hôte a déjà touché au mode ou aux duels (`modeTouche`), et jamais
        // dans l'autre sens. Un réglage qui change sous les doigts de l'hôte
        // se lit comme un bug.
        nbDuels: 0,
        modeTouche: false,
        // Tout le monde reçoit le même duel au même moment. ⚠️ PLUS UN RÉGLAGE
        // depuis le 10 déc. 2026 (Adem : « enlève le paramètre Arène, ce sera
        // tout le temps commun »). « Chacun à son rythme » a vécu une heure en
        // défaut : en Marathon à N duels, qui finissait d'abord attendait les
        // autres devant « on attend ». Le moteur garde ce chemin (`poser`,
        // `resoudre`) et la route l'ouvre HORS PRODUCTION seulement : les
        // sections 3 à 6 de `test:clash-salon` le jouent au rythme du test.
        communs: true,
        // ⏱️ 8 s par duel. ⚠️ Pas de réponse = réponse FAUSSE, jamais un camp
        // tiré au hasard : sinon un absent aurait une chance sur deux à
        // chaque duel, et survivrait dix duels sans être là.
        chrono: true,
        vies: 2,                     // Survie : 1, 2 ou 3 — 2 par défaut (Adem, 10 déc. 2026)
        // 🏃 Survie : la foule BOUGE-T-ELLE pendant le duel ? (Adem, 13 déc.
        // 2026 — remplace « Avatars », dont les jetons anonymes ne servaient
        // à rien : sans pseudo, on ne sait de toute façon pas qui est
        // derrière un avatar.) Oui : chacun court vers son camp en votant.
        // Non : tout le monde reste dans la horde, et le camp de chacun ne
        // part qu'AVEC LE VERDICT — tous s'élancent en même temps.
        mouvement: true,
        joueurs: {},
        commun: null,
    };
}

// Les valeurs permises, pour la route qui les pose. Une valeur inventée est
// refusée plutôt que rangée : le tirage et le tiroir n'en sauraient rien.
const REGLAGES = {
    mode: ['marathon', 'survie'],
    nbDuels: [0, 20, 30, 40, 50],
    communs: [true, false],
    chrono: [true, false],
    vies: [1, 2, 3],
    mouvement: [true, false],
};
const DUREE_CHRONO = 8000;
// ⏱️ EN SURVIE LE CHRONO EST TOUJOURS LÀ (Adem, 10 déc. 2026) : sans lui, un
// joueur qui ne répond pas bloquerait tout le salon, puisque le duel est
// commun. Le réglage ne vaut donc que pour le Marathon — le tiroir le cache
// en Survie, et `etat.chrono` garde sa valeur pour quand on y revient.
function avecChrono(etat) { return etat.mode === 'survie' || !!etat.chrono; }
// Même règle pour « Nouvelles cartes » et « Montée » (Adem, même jour) : en
// Survie elles valent toujours oui, le tiroir ne les montre pas.
function sousModeDe(etat) { return etat.mode === 'survie' ? 'nouveaux' : etat.sousMode; }
function avecMontee(etat) { return etat.mode === 'survie' || etat.montee !== false; }
// Le temps de regarder le verdict : les nombres montent (850 ms), la carte
// casse à 1 180, puis on enchaîne. C'est la valeur du client (`clashSuivant`) :
// les deux bougent ensemble (12 déc. 2026 : 2 750 → 2 500).
const TEMPS_VERDICT = 2500;
// Survie : passé ce duel, les camps ne se voient plus EN DIRECT, seulement à
// la révélation — sinon tout le monde finit par suivre le meilleur et la
// partie ne s'arrête jamais.
const VOTES_EN_DIRECT_JUSQUA = 50;
// Tout le monde a répondu : on révèle sans attendre le chrono, avec le même
// court délai que le quiz.
const DELAI_ANTICIPE = 600;

// Le Marathon à l'infini, et lui seul, ne paie rien (voir `SANS_CREDIT` dans
// server-comptes.js) : la seule façon de le finir est d'arrêter.
function sansFin(etat) {
    return !etat || (etat.mode !== 'survie' && !etat.nbDuels);
}
// Les duels sont-ils servis à tout le monde à la fois ?
// ⚠️ ÇA DÉPEND DU NOMBRE DE DUELS, plus d'un réglage (Adem, 10 déc. 2026) :
//   · Survie — toujours en commun ;
//   · Marathon à N duels — en commun : sinon qui finit d'abord attend les
//     autres devant « on attend », et c'est ce qui a fait retirer l'Arène ;
//   · Marathon ∞ — CHACUN À SON RYTHME : il n'y a pas de fin, donc personne
//     à attendre, et attendre le plus lent à chaque duel serait pure perte.
// `communs` à faux reste une porte de test (hors production, voir la route).
function enCommun(etat) {
    return !!etat && (etat.mode === 'survie' || (!!etat.nbDuels && etat.communs !== false));
}

function joueurNeuf() {
    return { serie: 0, record: 0, duels: 0, gauche: null, droite: null,
             gaucheVue: false, attend: false, fini: false, vus: [],
             // Ce qui survit aux séries rompues : le départage du Marathon
             // (bonnes réponses, puis temps), et la Survie.
             bonnes: 0, temps: 0, vies: 0, elimine: false, elimineAu: 0,
             termine: false, choix: null, choixA: 0, ouvertA: 0, parti: false };
}

// ⚠️ CE QUE LE CLIENT A LE DROIT DE SAVOIR, et rien de plus. Le chiffre de
// la carte cachée NE PART PAS tant que le joueur n'a pas choisi : sinon il
// suffirait d'ouvrir l'onglet réseau pour gagner à tous les coups. Même
// précaution que les jetons d'image de Codanime.
function carteVisible(p, montrer) {
    if (!p) return null;
    // ⚠️ `soustitre` et pas `anime` : sur le thème des séries, la ligne sous
    // le nom porte l'ANNÉE — « la série » d'une série n'aurait rien dit de
    // plus que son titre. Le champ est donc nommé par sa place à l'écran, pas
    // par ce qu'il contenait du temps où il n'y avait qu'un thème.
    // ⚠️ Et `img` est un chemin complet, servi par le thème (voir `THEMES`).
    const c = { id: p.id, nom: p.nom, soustitre: p.soustitre, img: p.img };
    if (montrer) c.valeur = p.valeur;
    return c;
}

// ════════════════════════════════════════════════════════════════════
function creerModule(deps) {
    const { diffuser, versJoueur, recordFinishedGame } = deps;
    const hasard = deps.hasard || Math.random;

    // ⏱️ LES MINUTEURS VIVENT HORS DE L'ÉTAT. `gameState.clash` est relu
    // champ par champ par plusieurs réponses du serveur ; un `Timeout` posé
    // dedans finirait un jour dans un `JSON.stringify` (structure circulaire).
    const minuteurs = new WeakMap();
    function mins(gs) {
        let m = minuteurs.get(gs);
        if (!m) { m = { duel: null, suite: null, fin: null, joueurs: new Map(), bots: [] }; minuteurs.set(gs, m); }
        return m;
    }
    function couper(gs) {
        const m = minuteurs.get(gs);
        if (!m) return;
        clearTimeout(m.duel); clearTimeout(m.suite); clearTimeout(m.fin);
        for (const t of m.joueurs.values()) clearTimeout(t);
        m.joueurs.clear();
        m.bots.forEach(clearTimeout);
        m.bots = [];
        m.duel = m.suite = m.fin = null;
    }

    function etatDe(gameState, playerId) {
        const etat = gameState.clash;
        if (!etat.joueurs[playerId]) etat.joueurs[playerId] = joueurNeuf();
        return etat.joueurs[playerId];
    }

    // ════════════════════════════════════════════════════════════════
    // LE TIRAGE D'UNE PAIRE — sur un PORTEUR, qui est soit un joueur (duels
    // propres à chacun), soit le duel commun du salon. Les deux ont la même
    // forme : `gauche`, `droite`, `gaucheVue`, `vus`.
    // ════════════════════════════════════════════════════════════════
    // `niveau` règle la montée. ⚠️ En duels communs c'est le NUMÉRO DU DUEL,
    // pas la série d'un joueur : il n'y a plus UNE série mais une par joueur,
    // et le 25e duel doit être plus dur que le 5e pour tout le monde.
    //
    // ⚠️ PERSONNE NE REVIENT DANS UNE MÊME SÉRIE. Mesuré sur une série
    // parfaite de 120 duels à 700 personnages : 206 têtes différentes et 34
    // retours, le premier au 34e duel. ⚠️ LE PLAFOND DES DEUX TIERS N'EST PAS
    // DÉCORATIF : exclure tout le monde ferait retomber le tirage sur son
    // filet, c'est-à-dire sur des duels PLUS FACILES, juste quand ils
    // devraient être impossibles. Il se compte sur le vivier FILTRÉ.
    function tirerPaire(etat, porteur, niveau, garder) {
        const vivier = vivierDe(etat).length;
        const plafond = Math.floor(vivier * 0.66);
        const exclus = new Set(porteur.vus.length > plafond ? porteur.vus.slice(-plafond) : porteur.vus);
        // La paire d'avant : un déjà-vu peut revenir, jamais le même duel.
        const evite = new Set([porteur.gauche, porteur.droite].filter(Boolean).map((c) => c.id));
        if (sousModeDe(etat) === 'reste' && porteur.gauche && garder) {
            // Le gagnant reste : c'est celui des deux qui VAUT le plus, pas
            // celui qu'on a cliqué — on ne garde pas un perdant à l'écran.
            const tenant = porteur.droite && porteur.droite.valeur > porteur.gauche.valeur
                ? porteur.droite : porteur.gauche;
            porteur.gauche = tenant;
            porteur.gaucheVue = true;
            exclus.add(tenant.id);
            porteur.droite = tirerSecond(etat, tenant, exclus, niveau, hasard, evite);
        } else {
            porteur.gauche = tirerPremier(etat, exclus, hasard);
            porteur.gaucheVue = false;
            exclus.add(porteur.gauche.id);
            porteur.droite = tirerSecond(etat, porteur.gauche, exclus, niveau, hasard, evite);
        }
        if (!porteur.droite) return false;
        porteur.vus.push(porteur.gauche.id, porteur.droite.id);
        return true;
    }

    function paireVisible(porteur) {
        return {
            gauche: carteVisible(porteur.gauche, porteur.gaucheVue),
            droite: carteVisible(porteur.droite, false),
            // ⚠️ `gardee` DIT AU CLIENT DE NE PAS REJOUER L'ARRIVÉE À GAUCHE.
            // En « le gagnant reste », la carte de gauche n'a jamais disparu.
            gardee: porteur.gaucheVue,
        };
    }

    // ⚠️ L'ÉGALITÉ COMPTE POUR BONNE (`>=`). Le tirage l'interdit déjà, mais
    // si deux cartes partageaient un jour un chiffre, le joueur ne doit pas
    // perdre sur un détail qu'il ne pouvait pas voir. Et pas de camp = faux :
    // c'est le chrono qui a tranché.
    function juger(porteur, cote) {
        if (cote !== 'gauche' && cote !== 'droite') return false;
        const choisi = cote === 'gauche' ? porteur.gauche : porteur.droite;
        const autre = cote === 'gauche' ? porteur.droite : porteur.gauche;
        return choisi.valeur >= autre.valeur;
    }
    // Le camp qui vaut le MOINS est celui qui casse, qu'on ait vu juste ou
    // non : c'est la règle tranchée par Adem sur le prototype.
    function perdantDe(porteur) {
        return porteur.gauche.valeur < porteur.droite.valeur ? 'gauche' : 'droite';
    }
    function chiffres(porteur) {
        return {
            gauche: { id: porteur.gauche.id, valeur: porteur.gauche.valeur },
            droite: { id: porteur.droite.id, valeur: porteur.droite.valeur },
        };
    }
    // Une bonne réponse : la série monte, et l'on garde de quoi départager.
    // ⚠️ `temps` ne compte QUE les bonnes réponses : un joueur qui clique
    // n'importe quoi très vite ne doit pas passer devant au départage.
    function crediter(j, ms) {
        j.serie++;
        j.bonnes++;
        j.temps += Math.max(0, ms || 0);
        if (j.serie > j.record) j.record = j.serie;
    }

    // 🔥 LES PALIERS DE SÉRIE (Adem, 10 déc. 2026) : « X a atteint une série
    // de 10 », à tout le salon, tous les CINQ. Marathon seulement — en
    // Survie la série n'est pas ce qui compte, c'est d'être encore en lice.
    // Seul l'identifiant voyage : le client a déjà le pseudo et l'avatar.
    const PALIER_SERIE = 5;
    function annoncerPalier(gameState, playerId, serie) {
        if (gameState.clash.mode !== 'marathon' || !serie || serie % PALIER_SERIE) return;
        diffuser(gameState, 'clash-palier', { playerId, serie });
    }

    // ════════════════════════════════════════════════════════════════
    // LES DUELS PROPRES À CHACUN (Marathon, « Duels communs : Non »)
    // ════════════════════════════════════════════════════════════════
    function poser(gameState, playerId) {
        const etat = gameState.clash;
        const j = etatDe(gameState, playerId);
        if (!tirerPaire(etat, j, j.serie, j.serie > 0)) { j.fini = true; return null; }
        j.attend = false;
        j.choix = null;
        j.ouvertA = Date.now();
        armerChronoJoueur(gameState, playerId);
        return duelIndividuel(etat, j);
    }

    function duelIndividuel(etat, j) {
        return {
            ...paireVisible(j), serie: j.serie, record: j.record, commun: false,
            n: j.duels + 1, total: etat.nbDuels || 0,
            reste: avecChrono(etat) && !j.attend ? Math.max(0, j.ouvertA + DUREE_CHRONO - Date.now()) : 0,
        };
    }

    function armerChronoJoueur(gameState, playerId) {
        const etat = gameState.clash;
        const m = mins(gameState);
        clearTimeout(m.joueurs.get(playerId));
        m.joueurs.delete(playerId);
        if (!avecChrono(etat)) return;
        // ⚠️ 300 ms de grâce : la latence. Un clic parti à 7,9 s ne doit pas
        // arriver après l'échéance et se faire compter faux.
        m.joueurs.set(playerId, setTimeout(() => {
            m.joueurs.delete(playerId);
            resoudre(gameState, playerId, null);
        }, DUREE_CHRONO + 300));
    }

    function resoudre(gameState, playerId, cote) {
        const etat = gameState.clash;
        if (!etat.active) return { ok: false, raison: 'inactive' };
        const j = etatDe(gameState, playerId);
        if (j.fini || j.attend || j.termine || j.parti || !j.gauche || !j.droite) {
            return { ok: false, raison: 'pasmaintenant' };
        }
        const m = mins(gameState);
        clearTimeout(m.joueurs.get(playerId));
        m.joueurs.delete(playerId);

        const juste = juger(j, cote);
        j.attend = true;
        j.duels++;
        if (juste) crediter(j, Date.now() - j.ouvertA);
        else j.fini = true;
        if (etat.nbDuels && j.duels >= etat.nbDuels) j.termine = true;

        const v = {
            ok: true, juste, cote: cote || null, perdant: perdantDe(j), ...chiffres(j),
            // ⚠️ À la défaite, `serie` est la série ATTEINTE, pas zéro :
            // c'est ce nombre que le client raye. Elle repart à zéro au
            // duel suivant (`suivant`).
            serie: j.serie, record: j.record, fini: j.fini,
            commun: false, n: j.duels, total: etat.nbDuels || 0, dernier: j.termine,
        };
        versJoueur(gameState, playerId, 'clash-verdict', v);
        if (juste) annoncerPalier(gameState, playerId, j.serie);
        if (j.termine) verifierFinIndividuelle(gameState);
        return v;
    }

    // Tout le monde a joué ses N duels : on referme. ⚠️ On ne compte pas un
    // joueur DÉCONNECTÉ comme quelqu'un qu'on attend — sinon un onglet fermé
    // en plein marathon laisserait les autres devant « on attend » pour
    // toujours.
    function verifierFinIndividuelle(gameState) {
        const etat = gameState.clash;
        if (!etat.active || !etat.nbDuels || enCommun(etat)) return;
        const restants = [...gameState.players.values()].filter((p) => {
            const j = etat.joueurs[p.playerId];
            return j && !j.parti && !j.termine && !p.parti && !p.disconnectedAt;
        });
        if (restants.length) return;
        const m = mins(gameState);
        if (m.fin) return;
        // Le temps de voir son dernier verdict.
        m.fin = setTimeout(() => { m.fin = null; terminer(gameState); }, TEMPS_VERDICT + 250);
    }

    // Le joueur a fini de regarder le duel résolu et en demande un autre.
    function suivant(gameState, playerId) {
        const etat = gameState.clash;
        if (!etat.active || enCommun(etat)) return null;
        const j = etatDe(gameState, playerId);
        if (!j.attend || j.termine || j.parti) return null;
        if (j.fini) {
            // Fin de série : on repart de zéro, et de rien — la mémoire des
            // vus est celle de la SÉRIE. Le record, le compte des duels et
            // le départage, eux, appartiennent à la partie.
            j.serie = 0;
            j.fini = false;
            j.vus = [];
            j.gauche = null;
            j.droite = null;
        }
        const duel = poser(gameState, playerId);
        if (duel) versJoueur(gameState, playerId, 'clash-duel', duel);
        return duel;
    }

    // ════════════════════════════════════════════════════════════════
    // LES DUELS COMMUNS (Marathon par défaut, Survie toujours)
    // ════════════════════════════════════════════════════════════════
    // Un seul duel pour tout le salon. On choisit UNE fois, sans revenir.
    // Le duel se révèle à l'échéance du chrono, ou 600 ms après que tous
    // ceux qui jouent ont choisi.
    function enLice(etat) {
        return Object.entries(etat.joueurs).filter(([, j]) => !j.elimine && !j.parti);
    }

    // Ceux qu'on ATTEND pour révéler en avance : en lice, et branchés.
    function quiOnAttend(gameState) {
        const etat = gameState.clash;
        const ids = new Set();
        for (const p of gameState.players.values()) {
            const j = etat.joueurs[p.playerId];
            if (!j || j.elimine || j.parti || p.parti || p.disconnectedAt) continue;
            ids.add(p.playerId);
        }
        return [...ids];
    }

    // Les camps déjà pris, tels qu'on a le droit de les montrer.
    function votesVisibles(etat, toutes) {
        const c = etat.commun;
        if (etat.mode !== 'survie' || !c) return [];
        if (!toutes && c.n > VOTES_EN_DIRECT_JUSQUA) return [];
        // 🏃 Mouvement éteint : AUCUN camp ne sort avant la révélation — pas
        // même à qui rafraîchit, sinon l'onglet réseau dirait où va chacun.
        if (!toutes && etat.mouvement === false && !c.revele) return [];
        return enLice(etat).filter(([, j]) => j.choix)
            .map(([pid, j]) => ({ playerId: pid, cote: j.choix }));
    }

    // 👥 LA FOULE (Survie) : qui est encore en lice, pour que chaque écran
    // dessine la horde au pied des cartes, chacun avec ses vies (la fissure
    // de son avatar en dépend). Rien passé le 50e duel : c'est là que les
    // votes en direct s'arrêtent, la horde s'en va avec eux.
    function foulePour(etat) {
        const c = etat.commun;
        if (etat.mode !== 'survie' || !c || c.n > VOTES_EN_DIRECT_JUSQUA) return null;
        return { gens: enLice(etat).map(([pid, j]) => ({ playerId: pid, vies: j.vies })) };
    }

    // 🗳️ « 3/8 ONT CHOISI » (Marathon, Adem 10 déc. 2026). Le NOMBRE
    // seulement, jamais le camp : en Marathon chacun joue pour sa série, et
    // voir où vont les autres serait copier. (La Survie montre tout, elle,
    // c'est la foule.)
    function compteVotes(etat) {
        if (etat.mode === 'survie' || !etat.commun) return null;
        const lice = enLice(etat);
        // 🗳️ `qui` : les votants, dans l'ordre où ils ont choisi, pour la
        // rangée d'avatars du bas (Adem, 10 déc. 2026). ⚠️ JAMAIS LE CAMP :
        // le Marathon ne montre pas où l'on vote, seulement qu'on a voté.
        const votants = lice.filter(([, j]) => j.choix).sort((a, b) => (a[1].choixA || 0) - (b[1].choixA || 0));
        return { n: votants.length, sur: lice.length, qui: votants.map(([pid]) => pid) };
    }

    function duelCommunPour(etat, j) {
        const c = etat.commun;
        return {
            foule: foulePour(etat),
            compte: compteVotes(etat),
            ...paireVisible(c), serie: j.serie, record: j.record, commun: true,
            n: c.n, total: etat.mode === 'survie' ? 0 : (etat.nbDuels || 0),
            vies: j.vies, elimine: j.elimine, enLice: enLice(etat).length,
            reste: avecChrono(etat) && !c.revele ? Math.max(0, c.ouvertA + DUREE_CHRONO - Date.now()) : 0,
            choix: j.choix,
        };
    }

    function ouvrirDuel(gameState) {
        const etat = gameState.clash;
        const c = etat.commun;
        if (!etat.active || !c) return;
        const garder = c.n > 0;
        c.n++;
        if (!tirerPaire(etat, c, c.n - 1, garder)) { terminer(gameState); return; }
        c.revele = false;
        c.ouvertA = Date.now();
        for (const j of Object.values(etat.joueurs)) { j.choix = null; j.choixA = 0; }
        const m = mins(gameState);
        clearTimeout(m.duel);
        m.duel = avecChrono(etat) ? setTimeout(() => reveler(gameState), DUREE_CHRONO + 300) : null;
        for (const [pid, j] of Object.entries(etat.joueurs)) {
            if (!j.parti) versJoueur(gameState, pid, 'clash-duel', duelCommunPour(etat, j));
        }
        fairVoterLesBots(gameState);
    }

    // 🤖 Le MASTER (Survie, 30 déc. 2026) joue comme quelqu'un qui connaît : plus
    // l'écart est grand, plus il voit juste — une chance sur deux à égalité, 93 % à dix
    // contre un. Il se trompe donc de plus en plus, comme nous, quand l'écart se resserre.
    function chanceDuMaster(c) {
        const [a, b] = [c.gauche.valeur, c.droite.valeur].map((v) => Math.max(1, v));
        return Math.min(0.93, 0.55 + 0.16 * Math.log2(Math.max(a, b) / Math.min(a, b)));
    }

    // 🤖 LES BOTS DE MISE AU POINT CHOISISSENT UN CAMP (Adem, 10 déc. 2026).
    // Passifs ailleurs, ils comptaient ici parmi ceux qu'on ATTEND : chaque
    // duel commun traînait jusqu'au bout du chrono, et sans chrono il ne se
    // révélait jamais. Un délai au hasard pour qu'on VOIE les votes arriver
    // un par un (c'est ce qu'on règle avec eux), et le bon camp six fois sur
    // dix — au hasard pur, une Survie à dix bots se viderait en trois duels.
    function fairVoterLesBots(gameState) {
        const etat = gameState.clash;
        const c = etat.commun;
        const m = mins(gameState);
        m.bots.forEach(clearTimeout);
        m.bots = [];
        const bon = c.gauche.valeur >= c.droite.valeur ? 'gauche' : 'droite';
        const autre = bon === 'gauche' ? 'droite' : 'gauche';
        const plafond = avecChrono(etat) ? DUREE_CHRONO - 1500 : 4000;
        for (const p of gameState.players.values()) {
            if (!p.estBot) continue;
            const j = etat.joueurs[p.playerId];
            if (!j || j.elimine || j.parti) continue;
            const cote = hasard() < (p.estMaster ? chanceDuMaster(c) : 0.6) ? bon : autre;
            // Le Master ne fait pas attendre : on est souvent seul contre lui.
            const delai = p.estMaster ? 900 + Math.floor(hasard() * 1800) : 700 + Math.floor(hasard() * Math.max(500, plafond - 700));
            m.bots.push(setTimeout(() => voter(gameState, p.playerId, cote), delai));
        }
    }

    function voter(gameState, playerId, cote) {
        const etat = gameState.clash;
        const c = etat.commun;
        const j = etat.joueurs[playerId];
        // ⚠️ UN SEUL CHOIX, SANS RETOUR (Adem, 10 déc. 2026). Le second clic
        // est refusé, il ne déplace rien.
        if (!c || c.revele || !c.gauche || !j || j.elimine || j.parti || j.choix) {
            return { ok: false, raison: 'pasmaintenant' };
        }
        j.choix = cote;
        j.choixA = Date.now();
        // 👥 En Survie, on voit les autres choisir — c'est tout le mode.
        // ⚠️ Mouvement éteint : RIEN ne part avant le verdict, qui porte
        // tous les camps d'un coup — sinon l'onglet réseau les dirait.
        if (etat.mode === 'survie' && c.n <= VOTES_EN_DIRECT_JUSQUA && etat.mouvement !== false) {
            diffuser(gameState, 'clash-vote', { playerId, cote });
        }
        const compte = compteVotes(etat);
        if (compte) diffuser(gameState, 'clash-compte', compte);
        verifierTousRepondu(gameState);
        return { ok: true, attente: true, cote };
    }

    function verifierTousRepondu(gameState) {
        const etat = gameState.clash;
        const c = etat.commun;
        if (!etat.active || !c || c.revele || !c.gauche) return;
        const attendus = quiOnAttend(gameState);
        if (!attendus.length || !attendus.every((id) => etat.joueurs[id].choix)) return;
        const m = mins(gameState);
        clearTimeout(m.duel);
        m.duel = setTimeout(() => reveler(gameState), DELAI_ANTICIPE);
    }

    function finCommune(etat) {
        if (etat.mode === 'survie') {
            const vivants = enLice(etat).length;
            // Seul, on joue jusqu'à tomber ; à plusieurs, jusqu'au dernier.
            return (etat.depart || 0) >= 2 ? vivants <= 1 : vivants === 0;
        }
        return !!etat.nbDuels && etat.commun.n >= etat.nbDuels;
    }

    function reveler(gameState) {
        const etat = gameState.clash;
        const c = etat.commun;
        if (!etat.active || !c || c.revele || !c.gauche) return;
        c.revele = true;
        const m = mins(gameState);
        clearTimeout(m.duel);
        m.duel = null;
        const survie = etat.mode === 'survie';

        // Ceux qui jouaient CE duel : ni éliminés avant, ni partis.
        const jouaient = enLice(etat);
        const res = new Map();
        for (const [pid, j] of jouaient) {
            const juste = juger(c, j.choix);
            const atteinte = j.serie;
            j.duels++;
            if (juste) crediter(j, j.choixA - c.ouvertA);
            res.set(pid, { juste, atteinte: juste ? j.serie : atteinte });
        }

        // ⚠️ TOUS LES SURVIVANTS SE TROMPENT : PERSONNE NE PERD, quel que
        // soit le nombre de vies (comme le Classique). Sans cette règle, à
        // trois vies tout le monde en perdrait une en même temps et il ne se
        // passerait rien ; à une vie, la partie finirait sans vainqueur.
        let grace = false;
        if (survie) {
            const fautifs = [...res.entries()].filter(([, r]) => !r.juste).map(([pid]) => pid);
            grace = fautifs.length > 0 && fautifs.length === jouaient.length && jouaient.length > 1;
            if (!grace) {
                for (const pid of fautifs) {
                    const j = etat.joueurs[pid];
                    j.vies = Math.max(0, j.vies - 1);
                    if (j.vies === 0) { j.elimine = true; j.elimineAu = c.n; }
                }
            }
        }

        const fin = finCommune(etat);
        const commun = {
            ok: true, commun: true, perdant: perdantDe(c), ...chiffres(c),
            n: c.n, total: survie ? 0 : (etat.nbDuels || 0), grace,
            votes: votesVisibles(etat, true), enLice: enLice(etat).length, dernier: fin,
        };
        // ⚠️ `votes` est calculé APRÈS les éliminations, sur `enLice` : un
        // éliminé de ce duel n'y figurerait pas. On le recompose donc depuis
        // `jouaient`, qui est la photo d'avant.
        if (survie) {
            commun.votes = jouaient.filter(([, j]) => j.choix)
                .map(([pid, j]) => ({ playerId: pid, cote: j.choix }));
            // 🏃 Mouvement éteint : c'est ce verdict qui fait courir la foule.
            commun.ruee = etat.mouvement === false;
            // 💥 LA CHUTE : ce que chacun a encaissé à ce duel — y compris
            // ceux qui n'ont PAS choisi (`cote: null`), qui perdent comme
            // les autres. La foule s'en sert pour fissurer ou briser les
            // avatars au moment où la carte casse.
            if (c.n <= VOTES_EN_DIRECT_JUSQUA) {
                commun.chute = jouaient.map(([pid, j]) => ({
                    playerId: pid,
                    cote: j.choix || null, vies: j.vies, elimine: !!j.elimine,
                    // A-t-il perdu une vie À CE DUEL ? Ni la grâce, ni une bonne
                    // réponse : sans ce drapeau, un écran anonyme ne saurait pas
                    // distinguer « 2 vies » de « 2 vies, dont une vient de partir ».
                    perdu: !grace && !res.get(pid).juste,
                }));
            }
        }
        for (const [pid, j] of Object.entries(etat.joueurs)) {
            if (j.parti) continue;
            const r = res.get(pid);
            versJoueur(gameState, pid, 'clash-verdict', {
                ...commun,
                joue: !!r, juste: r ? r.juste : null, cote: j.choix,
                serie: r ? r.atteinte : j.serie, record: j.record,
                fini: r ? !r.juste : false, vies: j.vies, elimine: j.elimine,
            });
        }
        // La série d'un fautif repart de zéro au duel suivant ; on l'a
        // envoyée telle qu'atteinte pour que le client la raye.
        for (const [pid, r] of res) if (!r.juste) etat.joueurs[pid].serie = 0;
        for (const [pid, r] of res) if (r.juste) annoncerPalier(gameState, pid, r.atteinte);

        m.suite = setTimeout(() => {
            m.suite = null;
            // ⚠️ ON REPOSE LA QUESTION ICI : quelqu'un a pu partir PENDANT
            // le verdict. En Survie à deux, le restant jouerait sinon seul
            // contre personne, et pour toujours.
            if (fin || finCommune(etat)) terminer(gameState);
            else ouvrirDuel(gameState);
        }, TEMPS_VERDICT + 250);
    }

    // ════════════════════════════════════════════════════════════════
    function demarrer(gameState, joueurs) {
        const etat = gameState.clash;
        try { charger(); } catch (e) {
            return { success: false, error: 'Le vivier de Clash est introuvable.' };
        }
        // ⚠️ ON REFUSE PLUTÔT QUE DE JOUER BANCAL. Voir `MIN_VIVIER`.
        const dispo = vivierDe(etat);
        if (dispo.length < MIN_VIVIER) {
            const f = filtresDuTheme(themeDe(etat))[etat.filtre];
            return { success: false, error: f && etat.filtre !== 'tout'
                ? `Le filtre « ${f.nom} » ne réunit que ${dispo.length} personnages, `
                  + `il en faut ${MIN_VIVIER}.`
                : 'Vivier trop maigre.' };
        }

        couper(gameState);
        etat.active = true;
        etat.demarreA = Date.now();
        etat.joueurs = {};
        etat.commun = null;
        gameState.inProgress = true;
        const survie = etat.mode === 'survie';

        // Un joueur peut figurer deux fois dans `players` (une socket morte,
        // une neuve) : on ne garde qu'une entrée par `playerId`.
        const uniques = [];
        const vus = new Set();
        for (const p of joueurs) {
            if (!p || !p.playerId || vus.has(p.playerId)) continue;
            vus.add(p.playerId);
            uniques.push(p);
        }
        etat.depart = uniques.length;

        // ⚠️ L'OUVERTURE PART AVANT LES DUELS : c'est elle qui fait basculer
        // le client de l'écran du salon à celui du jeu. Et `unite` /
        // `question` appartiennent au thème, donc au serveur.
        diffuser(gameState, 'clash-game-started', {
            sousMode: sousModeDe(etat),
            theme: themeDe(etat),
            unite: THEMES[themeDe(etat)].unite,
            question: THEMES[themeDe(etat)].question,
            ...reglagesDeJeu(etat),
        });

        for (const p of uniques) {
            etat.joueurs[p.playerId] = Object.assign(joueurNeuf(), {
                vies: survie ? etat.vies : 0, nom: p.username, avatar: p.avatarUrl || null,
            });
        }
        if (enCommun(etat)) {
            etat.commun = { n: 0, gauche: null, droite: null, gaucheVue: false, vus: [],
                            revele: false, ouvertA: 0 };
            ouvrirDuel(gameState);
        } else {
            for (const p of uniques) {
                const duel = poser(gameState, p.playerId);
                versJoueur(gameState, p.playerId, 'clash-duel', duel);
            }
        }
        return { success: true };
    }

    // Ce que le client doit savoir de la partie pour dessiner son écran.
    function reglagesDeJeu(etat) {
        const survie = etat.mode === 'survie';
        return {
            mode: survie ? 'survie' : 'marathon',
            nbDuels: survie ? 0 : (etat.nbDuels || 0),
            communs: enCommun(etat),
            chrono: avecChrono(etat),
            dureeChrono: DUREE_CHRONO,
            vies: survie ? etat.vies : 0,
            mouvement: etat.mouvement !== false,
        };
    }

    // Le joueur a désigné un camp.
    function choisir(gameState, playerId, cote) {
        const etat = gameState.clash;
        if (!etat.active) return { ok: false, raison: 'inactive' };
        if (cote !== 'gauche' && cote !== 'droite') return { ok: false, raison: 'cote' };
        if (enCommun(etat)) return voter(gameState, playerId, cote);
        return resoudre(gameState, playerId, cote);
    }

    // Le classement de fin.
    // ⚠️ MARATHON : la plus longue série, PUIS le nombre de bonnes réponses,
    // PUIS le temps cumulé de ces bonnes réponses. Sur vingt duels communs,
    // beaucoup finissent à égalité sur la série seule.
    // ⚠️ SURVIE : le dernier en vie, puis celui qui est tombé le plus tard.
    function classement(gameState) {
        const etat = gameState.clash;
        const nomDe = (pid) => {
            for (const p of gameState.players.values()) if (p.playerId === pid) return p.username;
            return null;
        };
        const lignes = Object.entries(etat.joueurs).map(([pid, j]) => ({
            playerId: pid, username: j.nom || nomDe(pid) || 'Joueur', avatarUrl: j.avatar || null,
            record: j.record, bonnes: j.bonnes, duels: j.duels, temps: j.temps,
            vies: j.vies, elimine: j.elimine, elimineAu: j.elimineAu, parti: j.parti,
        }));
        if (etat.mode === 'survie') {
            lignes.sort((a, b) => (a.elimine - b.elimine) || (b.elimineAu - a.elimineAu)
                || (b.vies - a.vies) || (b.bonnes - a.bonnes) || (a.temps - b.temps));
        } else {
            lignes.sort((a, b) => (b.record - a.record) || (b.bonnes - a.bonnes) || (a.temps - b.temps));
        }
        return lignes;
    }

    // 🏁 LA FIN. Le Marathon à N duels et la Survie finissent seuls ; le
    // Marathon à l'infini finit quand l'hôte clique « Terminer ».
    // ⚠️ `annoncer: false` quand l'hôte REFERME son salon : `game-deactivated`
    // suit d'une ligne et ramène tout le monde à l'accueil — un podium
    // ouvert une fraction de seconde avant ne serait qu'un éclair.
    function terminer(gameState, { annoncer = true } = {}) {
        const etat = gameState.clash;
        if (!etat.active) return;
        couper(gameState);
        etat.active = false;
        gameState.inProgress = false;
        const table = classement(gameState);
        let gagnant = null;
        if (etat.mode === 'survie') {
            const vivants = table.filter((l) => !l.elimine);
            if (vivants.length === 1 && table.length > 1) gagnant = vivants[0];
        } else if (table.length && table[0].record > 0) {
            gagnant = table[0];
        }
        if (annoncer) {
            diffuser(gameState, 'clash-fin', {
                ...reglagesDeJeu(etat),
                duels: etat.commun ? etat.commun.n : 0,
                gagnant: gagnant ? gagnant.playerId : null,
                classement: table.map(({ temps, ...l }) => l),
            });
        }
        if (recordFinishedGame) {
            recordFinishedGame({
                mode: 'clash',
                playersCount: gameState.initialPlayerCount || table.length,
                winnerName: gagnant ? gagnant.username : null,
                gagnants: gagnant ? [gagnant.playerId] : [],
                duration: etat.demarreA ? Math.round((Date.now() - etat.demarreA) / 1000) : 0,
                ordre: table.map((l) => l.playerId),
                gameState,
            });
        }
    }

    // Ce qu'un joueur qui se reconnecte doit retrouver.
    function etatPour(gameState, playerId) {
        const etat = gameState.clash;
        if (!etat || !etat.active) return { active: false };
        const j = etat.joueurs[playerId];
        if (!j) return { active: false };
        const base = {
            active: true,
            sousMode: sousModeDe(etat),
            // ⚠️ L'unité aussi : un joueur qui rafraîchit en pleine partie
            // n'a pas reçu `clash-game-started`.
            theme: themeDe(etat),
            unite: THEMES[themeDe(etat)].unite,
            question: THEMES[themeDe(etat)].question,
            ...reglagesDeJeu(etat),
        };
        if (enCommun(etat)) {
            const c = etat.commun;
            return {
                ...base,
                duel: c && c.gauche ? duelCommunPour(etat, j) : null,
                // Duel déjà révélé : le suivant arrive tout seul, il n'y a
                // rien à redemander.
                attend: false, revele: !!(c && c.revele), fini: false,
                votes: votesVisibles(etat, false),
            };
        }
        return {
            ...base,
            duel: duelIndividuel(etat, j),
            // ⚠️ `attend` dit au client s'il doit redemander la suite : sans
            // lui, un joueur qui recharge pendant l'animation revenait sur
            // deux cartes muettes dont le clic était refusé.
            attend: j.attend, fini: j.fini, termine: j.termine,
        };
    }

    // 🚪 QUITTER EN PLEINE PARTIE.
    // ⚠️ ON NE SUPPRIME PAS SON ENTRÉE : elle porte son RECORD, que
    // `recoltePourLeClassement` lit à la fermeture du salon, et sa ligne au
    // podium. En Survie, partir c'est tomber.
    function quitter(gameState, playerId) {
        const etat = gameState.clash;
        const j = etat && etat.joueurs && etat.joueurs[playerId];
        if (!j) return;
        j.parti = true;
        j.fini = true;
        const m = mins(gameState);
        clearTimeout(m.joueurs.get(playerId));
        m.joueurs.delete(playerId);
        if (etat.mode === 'survie' && !j.elimine) {
            j.elimine = true;
            j.elimineAu = etat.commun ? etat.commun.n : 0;
        }
        if (!etat.active) return;
        if (enCommun(etat)) {
            if (etat.mode === 'survie' && etat.commun && !etat.commun.revele && finCommune(etat)) {
                terminer(gameState);
                return;
            }
            verifierTousRepondu(gameState);
        } else {
            j.gauche = null;
            j.droite = null;
            verifierFinIndividuelle(gameState);
        }
    }

    // 🔌 Un joueur s'est déconnecté : on ne l'attend plus pour révéler.
    function deconnecte(gameState) {
        const etat = gameState.clash;
        if (!etat || !etat.active) return;
        if (enCommun(etat)) verifierTousRepondu(gameState);
        else verifierFinIndividuelle(gameState);
    }

    return { demarrer, choisir, suivant, classement, terminer, etatPour, quitter, deconnecte,
             // exposés pour les tests : le tirage est la partie qui mérite
             // d'être éprouvée sans serveur.
             _interne: { charger, tirerPremier, tirerSecond, ecartExige, ecart,
                         bandeHaute, avancement, reveler, couper, ouvrirDuel } };
}

// ⚠️ `FICHIER` N EST PLUS EXPORTÉ, et il n'existe plus : chaque thème a le
// sien (voir `THEMES`). Personne ne l'importait — `clash-ajouter.js` déclare
// le sien de son côté — mais laisser le nom dans cette liste aurait suffi à
// casser le chargement du module par une ReferenceError.
module.exports = { etatNeuf, avecChrono, creerModule, charger,
                   // 🎯 Les thèmes : `themesDisponibles` part au client par
                   // `clash-config`, `THEMES` sert au serveur à refuser une
                   // valeur inventée.
                   THEMES, themesDisponibles, themeDe,
                   // 🔍 Les filtres : `filtresDisponibles` part au client par
                   // `clash-config`, `FILTRES` sert au serveur à refuser une
                   // valeur inventée, `MIN_VIVIER` est le plancher.
                   // ⚠️ `FILTRES` est indexé PAR THÈME depuis l'axe des
                   // épisodes : `FILTRES.fans.protagonistes`, pas
                   // `FILTRES.protagonistes`.
                   FILTRES, filtresDuTheme, MIN_VIVIER, filtresDisponibles,
                   // ⚔️ Marathon et Survie : les valeurs permises, et les deux
                   // questions que le serveur pose ailleurs (le crédit d'XP,
                   // la diffusion des réglages).
                   REGLAGES, sansFin, enCommun, DUREE_CHRONO };
