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
function tirerSecond(etat, ref, exclus, serie, hasard) {
    const pool = vivierDe(etat);
    const montee = etat.montee !== false;
    const vise = ecartExige(serie, montee, hasard);
    const haut = bandeHaute(avancement(serie, montee));
    for (const seuil of [vise, vise * 0.7, 1.02, 1.0]) {
        const bons = pool.filter((p) => !exclus.has(p.id)
            && p.valeur !== ref.valeur
            && ecart(p.valeur, ref.valeur) >= seuil
            // ⚠️ UNE BORNE HAUTE, sinon la bande « au moins 1,06 » contient
            // aussi les écarts de 1 à 500, et on retombe sur le duel évident.
            && ecart(p.valeur, ref.valeur) <= seuil * haut);
        if (bons.length) return bons[rangPondere(bons.length, hasard)];
    }
    return pool.find((p) => !exclus.has(p.id) && p.valeur !== ref.valeur) || null;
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
        joueurs: {},
    };
}

function joueurNeuf() {
    return { serie: 0, record: 0, duels: 0, gauche: null, droite: null,
             gaucheVue: false, attend: false, fini: false, vus: [] };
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

function duelPublic(j) {
    return {
        gauche: carteVisible(j.gauche, j.gaucheVue),
        droite: carteVisible(j.droite, false),
        serie: j.serie,
        record: j.record,
        // ⚠️ `gardee` DIT AU CLIENT DE NE PAS REJOUER L'ARRIVÉE À GAUCHE.
        // En « le gagnant reste », la carte de gauche est celle du duel
        // précédent : elle n'a pas à réapparaître en zoom, elle n'a jamais
        // disparu. Seule la nouvelle entre. C'est la même condition que
        // l'affichage de son chiffre, et ce n'est pas un hasard : une carte
        // dont on connaît déjà le nombre est une carte qui était déjà là.
        gardee: j.gaucheVue,
    };
}

// ════════════════════════════════════════════════════════════════════
function creerModule(deps) {
    const { diffuser, versJoueur, recordFinishedGame } = deps;
    const hasard = deps.hasard || Math.random;

    function etatDe(gameState, playerId) {
        const etat = gameState.clash;
        if (!etat.joueurs[playerId]) etat.joueurs[playerId] = joueurNeuf();
        return etat.joueurs[playerId];
    }

    // Prépare le duel suivant pour UN joueur.
    function poser(gameState, playerId) {
        const etat = gameState.clash;
        const j = etatDe(gameState, playerId);
        // ⚠️ PERSONNE NE REVIENT DANS UNE MÊME SÉRIE. `vus` repart à vide à
        // chaque nouvelle série (`joueurNeuf`), donc l'exclure en entier
        // suffit — et la série est le seul horizon qui compte, c'est elle
        // qu'on essaie de tenir.
        //
        // La mémoire ne portait d'abord que sur les 40 derniers, de peur de
        // vider la bande. Mesuré ensuite sur une série parfaite de 120 duels
        // à 700 personnages : 206 têtes différentes et 34 retours, le premier
        // au 34e duel. Et la bande, au plus serré (série 20, ×1,06 à ×1,43),
        // laisse encore 74 candidats sur 700 — de quoi écarter deux cents
        // déjà-vus sans l'assécher.
        //
        // ⚠️ LE PLAFOND DES DEUX TIERS N'EST PAS DÉCORATIF. Sur une série
        // interminable, exclure tout le monde finirait par ne rien laisser :
        // le tirage retomberait sur son filet et rendrait des duels PLUS
        // LARGES, c'est-à-dire plus faciles, juste au moment où ils devraient
        // être impossibles. Au-delà, on ne garde que les plus récents.
        // ⚠️ Le plafond se compte sur le vivier FILTRÉ, pas sur les 1 364.
        // Avec « Protagonistes », les deux tiers de 1 364 n'auraient jamais
        // été atteints : on aurait exclu tout le monde et le tirage serait
        // tombé sur son filet à chaque duel.
        const vivier = vivierDe(etat).length;
        const plafond = Math.floor(vivier * 0.66);
        const exclus = new Set(j.vus.length > plafond ? j.vus.slice(-plafond) : j.vus);

        if (etat.sousMode === 'reste' && j.gauche && j.serie > 0) {
            // Le gagnant reste : c'est celui des deux qui VAUT le plus, pas
            // celui qu'on a cliqué — on ne garde pas un perdant à l'écran.
            const tenant = j.droite && j.droite.valeur > j.gauche.valeur ? j.droite : j.gauche;
            j.gauche = tenant;
            j.gaucheVue = true;
            exclus.add(tenant.id);
            j.droite = tirerSecond(etat, tenant, exclus, j.serie, hasard);
        } else {
            j.gauche = tirerPremier(etat, exclus, hasard);
            j.gaucheVue = false;
            exclus.add(j.gauche.id);
            j.droite = tirerSecond(etat, j.gauche, exclus, j.serie, hasard);
        }

        if (!j.droite) { j.fini = true; return null; }
        j.vus.push(j.gauche.id, j.droite.id);
        j.attend = false;
        return duelPublic(j);
    }

    function demarrer(gameState, joueurs) {
        const etat = gameState.clash;
        try { charger(); } catch (e) {
            return { success: false, error: 'Le vivier de Clash est introuvable.' };
        }
        // ⚠️ ON REFUSE PLUTÔT QUE DE JOUER BANCAL. Voir `MIN_VIVIER` : sous
        // ce plancher le tirage se relâche tout seul et rend un mode à la
        // fois répétitif et plus facile, sans rien à l'écran pour le dire.
        // Un refus nommé coûte un clic ; un mode qui ment coûte une soirée.
        const dispo = vivierDe(etat);
        if (dispo.length < MIN_VIVIER) {
            const f = filtresDuTheme(themeDe(etat))[etat.filtre];
            return { success: false, error: f && etat.filtre !== 'tout'
                ? `Le filtre « ${f.nom} » ne réunit que ${dispo.length} personnages, `
                  + `il en faut ${MIN_VIVIER}.`
                : 'Vivier trop maigre.' };
        }

        etat.active = true;
        etat.demarreA = Date.now();
        etat.joueurs = {};
        gameState.inProgress = true;

        // ⚠️ L'OUVERTURE PART AVANT LES DUELS, et l'ordre compte : c'est elle
        // qui fait basculer le client de l'écran du salon à celui du jeu. Un
        // duel reçu avant n'a nulle part où s'afficher.
        // ⚠️ ET ELLE S'APPELLE `clash-game-started`, comme chez tous les
        // autres modes. Nommée `clash-depart`, personne ne l'écoutait : la
        // partie démarrait côté serveur et l'hôte restait sur le salon.
        // ⚠️ `unite` PART AVEC LE DÉPART, elle ne se déduit pas côté client.
        // Le mot sous le nombre (« favoris », « épisodes ») appartient au
        // thème, donc au serveur : le recopier dans app.js en aurait fait
        // deux vérités, et un troisième axe sortirait sous le mot du second.
        diffuser(gameState, 'clash-game-started', {
            sousMode: etat.sousMode,
            theme: themeDe(etat),
            unite: THEMES[themeDe(etat)].unite,
            question: THEMES[themeDe(etat)].question,
        });

        for (const p of joueurs) {
            etat.joueurs[p.playerId] = joueurNeuf();
            const duel = poser(gameState, p.playerId);
            versJoueur(gameState, p.playerId, 'clash-duel', duel);
        }
        return { success: true };
    }

    // Le joueur a désigné un camp. C'est ici que les chiffres sortent.
    function choisir(gameState, playerId, cote) {
        const etat = gameState.clash;
        if (!etat.active) return { ok: false, raison: 'inactive' };
        const j = etatDe(gameState, playerId);
        if (j.fini || j.attend || !j.gauche || !j.droite) return { ok: false, raison: 'pasmaintenant' };
        if (cote !== 'gauche' && cote !== 'droite') return { ok: false, raison: 'cote' };

        const choisi = cote === 'gauche' ? j.gauche : j.droite;
        const autre = cote === 'gauche' ? j.droite : j.gauche;
        // ⚠️ L'ÉGALITÉ COMPTE POUR BONNE, comme dans le prototype (`>=`).
        // Le tirage l'interdit déjà, mais la règle reste écrite ici : si un
        // jour deux personnages partagent un chiffre, le joueur ne doit pas
        // perdre sur un détail qu'il ne pouvait pas voir.
        const juste = choisi.valeur >= autre.valeur;

        j.attend = true;
        j.duels++;

        if (juste) {
            j.serie++;
            if (j.serie > j.record) j.record = j.serie;
        } else {
            j.fini = true;
        }

        // Le camp qui vaut le MOINS est celui qui casse, qu'on ait vu juste
        // ou non : c'est la règle tranchée par Adem sur le prototype.
        const perdant = j.gauche.valeur < j.droite.valeur ? 'gauche' : 'droite';

        return {
            ok: true, juste, perdant,
            gauche: { id: j.gauche.id, valeur: j.gauche.valeur },
            droite: { id: j.droite.id, valeur: j.droite.valeur },
            serie: j.serie, record: j.record,
            fini: j.fini,
        };
    }

    // Le joueur a fini de regarder le duel résolu et en demande un autre.
    function suivant(gameState, playerId) {
        const etat = gameState.clash;
        if (!etat.active) return null;
        const j = etatDe(gameState, playerId);
        if (!j.attend) return null;
        if (j.fini) {
            // Fin de série : on repart de zéro, le record est gardé.
            const record = j.record;
            etat.joueurs[playerId] = joueurNeuf();
            etat.joueurs[playerId].record = record;
        }
        const duel = poser(gameState, playerId);
        if (duel) versJoueur(gameState, playerId, 'clash-duel', duel);
        return duel;
    }

    function classement(gameState) {
        const etat = gameState.clash;
        return [...gameState.players.values()]
            .map((p) => {
                const j = etat.joueurs[p.playerId];
                return { playerId: p.playerId, username: p.username,
                         record: j ? j.record : 0, duels: j ? j.duels : 0 };
            })
            .sort((a, b) => b.record - a.record || b.duels - a.duels);
    }

    // ⚠️ PAS DE PODIUM, et ce n est pas un oubli (Adem, 6 dec. 2026).
    //
    // `clash-fin` partait d ici avec le classement du salon — et PERSONNE ne
    // l ecoutait cote client. Le defaut ne se voyait pas, puisqu on ne peut
    // terminer qu en refermant le salon : `game-deactivated` suit d une ligne
    // et ramene tout le monde au lobby.
    //
    // Plutot que de lui ecrire un ecran, on retire l evenement. Clash est un
    // mode de RECORD : la comparaison se fait sur la page classement, entre
    // tous les joueurs du site, pas entre les trois d un salon. Un podium de
    // salon aurait designe un vainqueur la ou le mode n en a pas.
    //
    // ℹ️ `classement()` reste : `recordFinishedGame` a besoin d un nom de
    // vainqueur pour la ligne d historique du panneau.
    function terminer(gameState) {
        const etat = gameState.clash;
        if (!etat.active) return;
        etat.active = false;
        gameState.inProgress = false;
        const table = classement(gameState);
        const gagnant = table.length && table[0].record > 0 ? table[0] : null;
        if (recordFinishedGame) {
            recordFinishedGame({
                mode: 'clash',
                playersCount: gameState.initialPlayerCount || table.length,
                winnerName: gagnant ? gagnant.username : null,
                gagnants: gagnant ? [gagnant.playerId] : [],
                duration: etat.demarreA ? Math.round((Date.now() - etat.demarreA) / 1000) : 0,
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
        return {
            active: true,
            sousMode: etat.sousMode,
            // ⚠️ L'unité aussi : un joueur qui rafraîchit en pleine partie
            // n'a pas reçu `clash-game-started`, et sans elle son nombre
            // repartirait sous le mot du thème par défaut.
            theme: themeDe(etat),
            unite: THEMES[themeDe(etat)].unite,
            question: THEMES[themeDe(etat)].question,
            duel: duelPublic(j),
            // ⚠️ `attend` dit au client s'il doit rouvrir le duel RÉSOLU ou
            // un duel en attente de clic. Sans lui, un joueur qui recharge
            // pendant l'animation revenait sur deux cartes muettes dont le
            // clic était refusé par le serveur, sans que rien ne l'explique.
            attend: j.attend,
            fini: j.fini,
        };
    }

    // 🚪 QUITTER, C EST FINIR — et c est la seule fin du mode (Adem,
    // 6 dec. 2026). Il n y a pas de podium : on enchaine les duels tant
    // qu on veut, et le seul moment ou la partie s arrete est celui ou l on
    // s en va.
    //
    // ⚠️ ON NE SUPPRIME PLUS SON ENTREE, et c etait un bug silencieux : elle
    // porte son RECORD, que `recoltePourLeClassement` lit a la fermeture du
    // salon. Effacee ici, le classement du partant valait zero — c est-a-dire
    // que le mode aurait eu un palmares vide sans que rien ne le dise.
    //
    // ℹ️ L HOTE NE PASSE PAS PAR ICI. Son « Quitter » REFERME le salon
    // (`backToHome` dans app.js : « l hote referme son salon, il n a rien a
    // annoncer »), ce qui appelle `terminer` et ecrit tout. C est deja le
    // comportement de tous les modes, il n y avait rien a inventer.
    //
    // ⚠️ Un NON-HOTE qui part est retire de `gameState.players` par
    // `leave-lobby`, donc la recolte ne le verra plus et son record ne sera
    // pas ecrit. C est le sort de l abandon dans tous les modes sauf
    // BombAnime, et ca n est pas un oubli : le mode se joue en solo.
    function quitter(gameState, playerId) {
        const etat = gameState.clash;
        const j = etat && etat.joueurs && etat.joueurs[playerId];
        if (!j) return;
        j.fini = true;
        j.gauche = null;
        j.droite = null;
    }

    return { demarrer, choisir, suivant, classement, terminer, etatPour, quitter,
             // exposés pour les tests : le tirage est la partie qui mérite
             // d'être éprouvée sans serveur.
             _interne: { charger, tirerPremier, tirerSecond, ecartExige, ecart,
                         bandeHaute, avancement } };
}

// ⚠️ `FICHIER` N EST PLUS EXPORTÉ, et il n'existe plus : chaque thème a le
// sien (voir `THEMES`). Personne ne l'importait — `clash-ajouter.js` déclare
// le sien de son côté — mais laisser le nom dans cette liste aurait suffi à
// casser le chargement du module par une ReferenceError.
module.exports = { etatNeuf, creerModule, charger,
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
                   FILTRES, filtresDuTheme, MIN_VIVIER, filtresDisponibles };
