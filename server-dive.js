// ════════════════════════════════════════════════════════════════════
// 🌊 DIVE — le moteur de la descente.
// ════════════════════════════════════════════════════════════════════
// « Plus la réponse est rare, plus on descend. »
//
// ⚠️ CE FICHIER PORTE LE SEUL MORCEAU DU MODE QU'ON NE PEUT PAS COPIER,
// et il tient en une phrase : **au sein d'une même question, ceux qui
// donnent la même réponse se partagent les mètres**. Tout le reste —
// paliers, souffle qui se réduit, remontée — existe déjà ailleurs. C'est le
// partage qui exige la simultanéité cachée, donc un serveur, donc le site.
//
// Deux conséquences qui expliquent toute l'architecture de ce fichier :
//
//   1. ON NE PEUT RIEN RÉSOUDRE AVANT QUE TOUT LE MONDE AIT RÉPONDU. Une
//      réponse validée ne rapporte rien tant qu'on ignore combien d'autres
//      l'ont donnée. D'où `reponses`, qui s'accumule, et `resoudre()` qui
//      tranche en une fois — et surtout, d'où l'ABSENCE de course à la
//      frappe : le premier à taper « Luffy » n'a aucun avantage sur le
//      dernier, ce qui était tout l'enjeu (voir le choix du 2 déc. 2026).
//
//   2. LE BRÛLAGE EST À L'ÉCHELLE DU SALON, pas de la question. Une réponse
//      donnée est morte pour le reste de la partie. Comme les sept questions
//      portent sur des sujets différents, l'effet reste occasionnel — Zoro
//      cité sur « un personnage de One Piece » puis indisponible sur « un
//      épéiste ». C'est du sel, assumé comme tel.

const Q = require('./dive-questions');
const A = require('./anilist-donnees');

function etatNeuf() {
    return {
        active: false,
        decor: 'ocean',
        questions: 15,     // de 10 a 30, au curseur ; voir DIVE_CONFIG
        difficulte: 'normal',
        souffle: 20,       // de 10 a 30 par pas de 5 ; 20 (15 le temps du 6 dec. 2026, revenu a 20 le 7)
        familles: ['persos', 'oeuvres', 'industrie'],
        // ⚠️ LE RYTHME DU SALON. `true` : tout le monde répond à la même
        // question en même temps, et les mètres d'une réponse SE PARTAGENT
        // entre ceux qui l'ont donnée — c'est le mode d'origine, et le
        // partage est la seule règle de Dive qu'on ne trouve nulle part
        // ailleurs. `false` (la mêlée) : chacun descend à son rythme dans la
        // même suite de questions, sans attendre personne, et le partage
        // disparaît faute de simultanéité.
        // ⚠️ LA MÊLÉE EST LE DÉFAUT depuis le 3 décembre 2026. Le tour par
        // tour porte la trouvaille du mode — le partage des mètres — mais il
        // fait attendre : à six joueurs, le plus lent impose son rythme à
        // tout le salon, question après question. Adem a tranché pour celui
        // qu'on peut lancer sans se concerter ; le partage reste à un clic.
        tourParTour: false,
        // ⚠️ LA PLONGÉE SANS FOND. Pas de nombre de questions : on descend
        // tant qu'on tient. Deux vies ; à la deuxième question sans réponse
        // on remonte TOUT EN HAUT et on repart de la surface, tout de suite.
        // Le souffle se resserre d'une seconde par question jusqu'à cinq —
        // à ce rythme personne ne tient, et c'est le sujet du mode : ce
        // qu'on garde est le RECORD, pas la survie.
        // ⚠️ ELLE NE RAPPORTE PAS D'XP, décidé avec Adem le 3 décembre 2026 :
        // une partie sans longueur n'a pas de barème comparable aux autres,
        // et on ne saurait pas quoi récompenser.
        sansFond: false,
        // 🏁 LE COMPTE À REBOURS FINAL, oui par défaut (6 déc. 2026, Adem) :
        // en mêlée, dès que la moitié a fini, les autres ont une minute.
        // Voir `armerFinale`.
        finale: true,
        // 🔁 LES RÉPONSES DÉJÀ DITES, acceptées par défaut (Adem, 7 déc.
        // 2026). `true` : on peut redire une réponse déjà donnée dans la
        // partie, par soi comme par un autre. `false` : tout ce qui a été dit
        // une fois — par n'importe qui — est refusé jusqu'à la fin. Voir
        // `dejaDites` et `saisir`.
        redites: true,
        dejaDites: new Set(), // tout ce qui a été donné dans la partie, tous joueurs
        finaleA: null,        // l'échéance, quand il est armé
        tFinale: null,
        numero: 0,
        question: null,
        liste: null,          // les réponses acceptées de la question en cours
        finA: null,
        timeoutFin: null,
        joueurs: new Map(),
        reponses: new Map(),  // clé normalisée -> [{ playerId, reste, palier, nom }]
        brulees: new Set(),
        posees: [],
        entree: false,        // vrai pendant l'ouverture, avant la 1re question
    };
}

// Le temps laissé au client pour son entrée en scène avant la première
// question. Égal à `ENTREE` dans `src/script/dive-monde.js`.
const DELAI_ENTREE = 1700;

// ── La réponse de test ──────────────────────────────────────────────
// ⚠️ UNE TRICHE, ET ELLE N'EXISTE PAS EN PRODUCTION. Taper « plouf »
// répond juste à n'importe quelle question et vaut 1500 m à chaque fois,
// autant de fois qu'on veut : elle ne brûle rien, ne se partage pas et ne
// touche pas au bonus de vitesse. C'est le seul moyen de voir le fond de
// la plongée sans fond — l'écran à 30 000 m, le record, les vies — sans
// enchaîner vingt vraies questions dures.
// ⚠️ ELLE NE MESURE RIEN. Les 1500 m sont arbitraires (le palier le plus
// rare en vaut 1700) : c'est un outil pour regarder, jamais pour juger le
// barème.
const TRICHE = 'plouf';
const TRICHE_METRES = 1500;
function laTriche(texte) {
    if (process.env.NODE_ENV === 'production') return false;
    return String(texte || '').trim().toLowerCase() === TRICHE;
}

// ── Ce que chaque joueur a déjà eu ───────────────────────────────────
// La mémoire du SALON (`etat.vues`) meurt avec lui : qui change de salon
// revoyait les mêmes questions. Celle-ci suit le joueur, invité compris, par
// son playerId. ⚠️ EN MÉMOIRE SEULEMENT, elle repart de zéro au redémarrage du
// dyno : assez pour une soirée, et pas une écriture en base par question.
const MEMOIRE_JOUEUR = 120;      // sur ~300 : il en reste toujours à découvrir
const MEMOIRE_JOUEURS_MAX = 3000;
const memoire = new Map();       // playerId → [ids], la plus récente à la fin
function retenir(playerId, id) {
    if (!playerId || !id) return;
    const l = (memoire.get(playerId) || []).filter((x) => x !== id);
    l.push(id);
    if (l.length > MEMOIRE_JOUEUR) l.shift();
    // Retiré puis remis : la Map reste dans l'ordre du dernier passage, et
    // c'est le plus ancien qu'on oublie.
    memoire.delete(playerId);
    memoire.set(playerId, l);
    if (memoire.size > MEMOIRE_JOUEURS_MAX) memoire.delete(memoire.keys().next().value);
}
function vuesPar(joueurs) {
    const n = new Map();
    for (const j of joueurs) {
        for (const id of memoire.get(j.playerId) || []) n.set(id, (n.get(id) || 0) + 1);
    }
    return n;
}

function creerModule(deps) {
    const { diffuser, versJoueur, recordFinishedGame, CONFIG } = deps;

    // ── Le prix d'un cran ───────────────────────────────────────────
    // ⚠️ LE SEUL ENDROIT OÙ UN CRAN DEVIENT DES MÈTRES. `exhaustif` : la
    // réponse vient d'une liste écrite à la main (voir `BONUS_LISTE` dans
    // server.js). Le drapeau est posé à la saisie, d'après la question.
    function prixPalier(palier, exhaustif) {
        const base = CONFIG.PALIERS[palier] || 0;
        const b = CONFIG.BONUS_LISTE;
        if (!exhaustif || !b || palier < b.seuil) return base;
        return Math.round((base * b.facteur + b.plus) / 5) * 5;
    }

    // ── Le souffle du palier courant ────────────────────────────────
    // ⚠️ IL SE RÉDUIT, ET C'EST L'ANTI-TRICHE DU MODE. Vingt secondes
    // laissent le temps d'ouvrir un autre onglet ; dix, non. La liste est
    // plus courte que le nombre de questions possibles : au-delà on reste
    // sur la dernière valeur, plutôt que de descendre vers l'injouable.
    // ⚠️ LA SANS-FOND A SA PROPRE COURBE, et c'est elle qui met fin à la
    // partie puisque rien d'autre ne le fait. La liste des paliers s'arrête
    // à −10 s : elle est taillée pour sept questions, et au-delà le souffle
    // se figerait à dix secondes — on jouerait indéfiniment sans jamais
    // être inquiété. Ici il perd une seconde PAR QUESTION jusqu'à cinq :
    // trente au départ, vingt à la dixième, cinq à la vingt-cinquième. Cinq
    // secondes sur une question dure, personne ne tient longtemps, et
    // c'est le but.
    // ⚠️ `numero` EST À PARTIR DE ZÉRO : la première question a donc le
    // souffle plein, et c'est la deuxième qui perd sa première seconde.
    function souffleDe(etat, numero) {
        if (etat.sansFond) return Math.max(5, etat.souffle - numero);
        const retraits = CONFIG.SOUFFLE_PALIERS;
        const retrait = retraits[Math.min(numero, retraits.length - 1)] || 0;
        return Math.max(8, etat.souffle - retrait);
    }

    function joueursVivants(gameState) {
        return [...gameState.dive.joueurs.entries()].filter(([, e]) => !e.master);
    }

    // ⚠️ DEUX LISTES, ET LA NUANCE DÉCIDE DE TOUT CE QU'ON ATTEND.
    // `joueursVivants` sert au CLASSEMENT : un joueur parti y reste, avec
    // son nom et sa dernière profondeur — c'est la règle du premier jour, et
    // un podium où quelqu'un a disparu ne raconte plus la partie.
    // `joueursActifs` sert à décider ce qu'on attend : lui ne compte que
    // ceux qui sont encore là. Confondre les deux, c'est attendre un onglet
    // fermé — jusqu'à trois minutes et demie en mêlée, où chaque absent
    // épuise son souffle et son filet, question après question.
    function joueursActifs(gameState) {
        return joueursVivants(gameState).filter(([, e]) => !e.parti);
    }

    // ⚠️ LA SANS-FOND EST TOUJOURS UNE MÊLÉE, et ce n'est pas un réglage
    // qu'on oublie d'appliquer : attendre les autres n'a aucun sens quand
    // personne n'a de dernière question. Deux joueurs n'en seraient jamais
    // au même rang — l'un coule et repart de la surface pendant que l'autre
    // descend —, donc « la question suivante pour tout le monde » ne veut
    // plus rien dire. Le drapeau du salon reste tel que l'hôte l'a laissé ;
    // c'est ici, et ici seulement, qu'on décide du rythme réel.
    function enTourParTour(etat) {
        return etat.tourParTour !== false && !etat.sansFond;
    }

    // ── Démarrage ───────────────────────────────────────────────────
    function demarrer(gameState, joueurs) {
        const etat = gameState.dive;
        if (!A.estPret()) {
            return { success: false, error: 'Les données ne sont pas encore prêtes, réessaie dans un instant.' };
        }
        if (joueurs.length < CONFIG.MIN_PLAYERS) {
            return { success: false, error: 'Il faut au moins un joueur' };
        }

        // ⚠️ LA SANS-FOND TIRE TOUT LE CATALOGUE D'UN COUP, et ce n'est pas
        // de la paresse : « sans fin » a besoin d'un stock, et le stock
        // existe — 124 questions jouables en normal, 243 en expert. Les
        // tirer toutes au départ évite un tirage paresseux question par
        // question, avec son état et ses doublons à surveiller. La borne est
        // donc le catalogue lui-même : si quelqu'un survit à 124 questions
        // dont les dernières durent cinq secondes, il aura mérité la fin de
        // partie. On en exige vingt au minimum pour que « sans fond » veuille
        // dire quelque chose.
        const voulues = etat.sansFond ? 9999 : etat.questions;
        const minimum = etat.sansFond ? 20 : etat.questions;

        // ── ⚠️ LE SALON SE SOUVIENT DE CE QU'IL A DÉJÀ POSÉ ─────────
        // `tirer` sait exclure depuis toujours, et PERSONNE NE S'EN SERVAIT :
        // chaque partie repartait du catalogue entier. Adem l'a vu avec de
        // vrais joueurs le 4 décembre 2026 — « les questions revenaient déjà
        // en 3/4 parties ». Ce n'était pas de la malchance : à quinze
        // questions tirées dans un vivier de cent, la deuxième partie en
        // répète trois en moyenne, et la quatrième en répète la moitié.
        //
        // ⚠️ ET LE VIVIER S'ÉPUISE, DONC IL FAUT UN RETOUR. Au bout de
        // quelques parties il ne reste plus de quoi en servir quinze
        // neuves : on repart alors du catalogue entier plutôt que de rendre
        // une partie courte. Oublier ce filet, c'est un salon qui refuse de
        // lancer la septième partie de la soirée.
        //
        // ⚠️ RIEN DE TOUT ÇA EN SANS-FOND, qui tire le catalogue ENTIER d'un
        // coup : y retirer les vues ne ferait que raccourcir les plongées
        // suivantes, c'est-à-dire saboter le record, qui est tout le mode.
        if (!Array.isArray(etat.vues)) etat.vues = [];
        // ⚠️ TOUT LE CATALOGUE, PLUS DE DIFFICULTÉ — décidé par Adem le
        // 5 décembre 2026, « temporairement ». Le niveau « difficile » est
        // le plus large : il contient toutes les questions de la normale,
        // plus celles qui n'ont que trois réponses connues. Le réglage est
        // retiré du panneau ; `etat.difficulte` reste dans l'état et la
        // route existe encore. Pour le remettre : `difficulte: etat.difficulte`
        // dans les deux appels ci-dessous, et décommenter la ligne du panneau.
        const TOUT = 'difficile';
        const dejaVues = vuesPar(joueurs.filter((j) => !j.estBot && !j.estMaster));
        let tirage = Q.tirer({
            nb: voulues,
            familles: etat.familles,
            difficulte: TOUT,
            exclure: etat.sansFond ? [] : etat.vues,
            dejaVues,
        });
        if (tirage.length < minimum && etat.vues.length) {
            etat.vues = [];
            tirage = Q.tirer({
                nb: voulues,
                familles: etat.familles,
                difficulte: TOUT,
                dejaVues,
            });
        }
        if (tirage.length < minimum) {
            return { success: false, error: 'Pas assez de questions pour ces réglages — ajoute une famille.' };
        }
        if (!etat.sansFond) etat.vues = etat.vues.concat(tirage.map((q) => q.id));

        etat.active = true;
        etat.numero = 0;
        etat.tirage = tirage;
        etat.brulees = new Set();
        etat.dejaDites = new Set();
        // Le cache des listes et l'annonce groupée repartent de zéro : une
        // partie rejouée ne doit rien hériter de la précédente.
        if (etat.tPlongeurs) { clearTimeout(etat.tPlongeurs); etat.tPlongeurs = null; }
        if (etat.tFinale) { clearTimeout(etat.tFinale); etat.tFinale = null; }
        etat.finaleA = null;
        etat.listes = new Map();
        etat.posees = tirage.map((q) => q.id);
        etat.joueurs = new Map();
        for (const j of joueurs) {
            etat.joueurs.set(j.playerId, {
                // Copié : un joueur qui part reste au classement avec son nom.
                username: j.username,
                master: !!j.estMaster,
                // ⚠️ RECOPIÉ DEPUIS LE SALON, et il ne sert QU'À LA MISE AU
                // POINT : les bots de `dev-add-bots` sont passifs partout
                // ailleurs. Ici, hors production, ils répondent — voir
                // `faireJouerLesBots`. Le drapeau doit descendre jusqu'ici
                // parce que le moteur ne connaît pas `gameState.players`.
                bot: !!j.estBot,
                profondeur: 0,
                record: 0,       // le plus profond atteint, pour la plongée sans fond
                donnees: [],     // ce QU'IL a cité, pour le lui redire sans aller-retour
                resultats: [],   // une ligne par question, pour la relecture de fin
                // ── En mêlée seulement : chacun porte sa propre manche ──
                // ⚠️ CES CHAMPS DOUBLENT CEUX DU SALON, ET C'EST TOUT LE
                // MODE. En tour par tour, `etat.numero`, `etat.question`,
                // `etat.liste` et `etat.finA` valent pour tout le monde ; en
                // mêlée ils ne veulent plus rien dire, puisque deux joueurs
                // ne sont pas sur la même question. Ils descendent donc ici,
                // un jeu par joueur. Le TIRAGE, lui, reste commun : même
                // suite de questions pour tous, sinon les profondeurs ne se
                // comparent plus.
                numero: 0,
                question: null,
                liste: null,
                finA: 0,
                minuteur: null,
                // Ses propres brûlées : il ne peut pas se répéter, mais
                // personne ne lui prend une réponse. Vrai dans les DEUX
                // rythmes depuis le 6 déc. 2026 (voir `saisir`).
                brulees: new Set(),
                // Le filet contre l'absence : combien de frappes à cette
                // question, et combien de questions traversées sans aucune.
                // Voir `resoudrePour`.
                tentatives: 0,
                muettes: 0,
                fini: false,
                raisonFin: null,
                // Il a fermé son onglet. Il reste au classement, il ne
                // retient plus rien. Voir `quitter`.
                parti: false,
                // Sans fond : deux vies. Une question sans réponse en coûte
                // une ; à zéro on remonte à la surface et on repart.
                vies: 2,
            });
        }
        // ⚠️ C'EST LE MOTEUR QUI POSE `inProgress`, PAS LA ROUTE, et l'oublier
        // ne casse rien de visible côté serveur : les questions partent, les
        // réponses sont validées, le classement se tient. Mais le conteneur de
        // l'écran de jeu, côté client, porte un
        // `v-if="gameInProgress && isAuthenticated && !gameEnded"` — sans ce
        // drapeau le joueur reste sur l'écran de salon pendant que la partie
        // se joue sans lui. Mesuré le 2 décembre 2026 : la première question
        // arrivait bien dans l'état Vue, et l'écran n'existait pas.
        gameState.inProgress = true;
        gameState.initialPlayerCount = joueurs.length;
        // ⚠️ L'HEURE DE DÉPART, parce que la durée DÉCLARÉE à la fin décide
        // de l'xp. Elle valait `questions × souffle` — 140 s théoriques,
        // toujours les mêmes, qu'on ait mis trois minutes ou trente
        // secondes. Depuis que c'est le joueur qui enchaîne, une partie
        // bâclée tient en moins d'une minute : elle aurait franchi tous les
        // planchers anti-farm avec une durée qu'elle n'a jamais eue.
        etat.demarreA = Date.now();

        // Le décor part AVANT la première question : le monde doit être monté
        // et peint quand l'énoncé s'affiche, pas l'inverse.
        diffuser(gameState, 'dive-game-started', {
            decor: etat.decor,
            questions: etat.questions,
            difficulte: etat.difficulte,
            souffle: etat.souffle,
            // Le rythme part avec le décor : l'écran de jeu en a besoin
            // avant la première question (il ne dit pas « on attend les
            // autres » quand il n'y a personne à attendre).
            tourParTour: enTourParTour(etat),
            sansFond: !!etat.sansFond,
            // ⚠️ LE CLASSEMENT DE DÉPART, ET IL N'EST PAS DÉCORATIF. Tout le
            // monde est à zéro, donc il ne CLASSE rien — mais c'est lui qui
            // donne au monde les bateaux des voisins. Sans lui, la première
            // question se joue dans un océan vide : les autres n'y
            // apparaissent qu'au premier dévoilement, et un salon de quatre
            // se regarde plonger seul pendant vingt secondes. Vu par Adem le
            // 3 décembre 2026, capture à l'appui.
            classement: classement(gameState),
        });

        // ⚠️ LA PREMIÈRE QUESTION EST RETENUE LE TEMPS DE L'ENTRÉE EN SCÈNE.
        // Le client joue une ouverture — le voile qui se lève, les bulles qui
        // se ferment autour des bateaux, la flotte qui passe sous la surface.
        // Posée tout de suite, la question aurait commencé à consumer le
        // souffle derrière ce voile : trente secondes annoncées, vingt-huit
        // jouables. Le délai doit rester égal à `ENTREE` dans
        // `dive-monde.js` ; c'est le seul couplage entre les deux fichiers,
        // et il est écrit des deux côtés.
        //
        // ⚠️ IL PASSE PAR `timeoutFin`, le minuteur que `terminer` sait
        // annuler. Un salon vidé pendant l'ouverture aurait sinon vu sa
        // première question partir dans le vide une seconde et demie après
        // la fin de la partie.
        etat.entree = true;
        etat.timeoutFin = setTimeout(() => {
            etat.entree = false;
            if (enTourParTour(etat)) poser(gameState);
            // En mêlée, chacun part sur SA première question. Elles sont
            // identiques — même tirage — mais chacune a son échéance, donc
            // son minuteur.
            else for (const [pid] of joueursVivants(gameState)) poserPour(gameState, pid);
        }, DELAI_ENTREE);
        return { success: true };
    }

    // ── Poser une question ──────────────────────────────────────────
    function poser(gameState) {
        const etat = gameState.dive;
        const question = etat.tirage[etat.numero];
        if (!question) return terminer(gameState);

        etat.question = question;
        etat.dernierReveil = null;
        // ⚠️ LA LISTE NE VIT JAMAIS DANS LA QUESTION. Elle peut peser onze
        // mille entrées ; attachée au catalogue, elle ferait vivre tout
        // AniList en mémoire (voir `dive-questions`). On la fabrique au
        // moment de poser — ou on la reprend au cache, qui en garde douze
        // au plus et que `terminer` vide. Voir `listeDe`.
        etat.liste = listeDe(etat, question);
        etat.reponses = new Map();
        for (const [id, e] of etat.joueurs) {
            e.tentatives = 0;
            if (!e.master && !e.bot && !e.parti) retenir(id, question.id);
        }
        const souffle = souffleDe(etat, etat.numero);
        etat.finA = Date.now() + souffle * 1000;

        if (etat.timeoutFin) clearTimeout(etat.timeoutFin);
        etat.timeoutFin = setTimeout(() => resoudre(gameState), souffle * 1000);

        diffuser(gameState, 'dive-question', {
            numero: etat.numero + 1,
            total: etat.sansFond ? 0 : etat.questions,
            texte: texteAffiche(question, etat.liste),
            famille: question.famille,
            souffle,
            // Le nombre de réponses acceptées : c'est l'indice de difficulté
            // le plus honnête qu'on puisse donner sans rien dévoiler.
            possibles: etat.liste.length,
        });

        // 🧪 Hors production : les bots du salon répondent aussi.
        faireJouerLesBots(gameState, etat.liste, souffle, [...etat.joueurs.keys()]);
    }

    // ── Saisie ──────────────────────────────────────────────────────
    // Rend un verdict SANS résoudre. Les mètres ne se calculent qu'une fois
    // la question close : voir l'en-tête.
    function saisir(gameState, playerId, texte) {
        const etat = gameState.dive;
        if (!etat.active) return { ok: false, raison: 'inactive' };
        const moi = etat.joueurs.get(playerId);
        if (!moi || moi.master) return { ok: false, raison: 'inactive' };

        // ⚠️ EN MÊLÉE, LA QUESTION EST LA SIENNE. Même tirage que les autres,
        // mais pas forcément le même rang : tout ce que la saisie regarde —
        // la question, sa liste, l'échéance, les brûlées — vit alors dans le
        // joueur et non dans le salon.
        const melee = !enTourParTour(etat);
        const question = melee ? moi.question : etat.question;
        const liste = melee ? moi.liste : etat.liste;
        // ⚠️ LES BRÛLÉES SONT À CHACUN, DANS LES DEUX RYTHMES. En tour par
        // tour elles étaient communes : une réponse donnée par quelqu'un
        // était interdite à tous pour le reste de la partie. Levé le 6 déc.
        // 2026 à la demande d'Adem — on peut redire ce qu'un autre a dit à
        // une question précédente ; seul soi-même ne se répète pas. Sur la
        // MÊME question, le partage s'en charge déjà.
        const brulees = moi.brulees;
        const finA = melee ? moi.finA : etat.finA;
        if (!question) return { ok: false, raison: 'inactive' };

        // ⚠️ ON COMPTE LA FRAPPE, PAS SA JUSTESSE. C'est ce qui distingue le
        // joueur qui se trompe de celui qui n'est plus là — voir le filet
        // contre l'absence dans `resoudrePour`. Il est incrémenté AVANT tous
        // les refus : une réponse brûlée ou inconnue reste une preuve de
        // présence.
        moi.tentatives = (moi.tentatives || 0) + 1;

        // Une seule réponse par question : une fois posée, elle est ferme.
        // C'est ce qui rend le partage lisible — sinon on changerait d'avis
        // en voyant les autres, et il n'y aurait plus de simultanéité.
        if (moi.aRepondu) return { ok: false, raison: 'deja' };

        // ⚠️ LA TRICHE PASSE AVANT LA VRAIE RECHERCHE, et c'est volontaire :
        // le mot de test ne doit rien devoir à la liste de la question. Sa
        // clé est unique par joueur et par question, ce qui lui évite d'un
        // coup le partage ET le brûlage, sans toucher à leur code.
        let trouve = laTriche(texte)
            ? { nom: 'Triche', palier: CONFIG.PALIERS.length - 1, poids: 0,
                metres: TRICHE_METRES,
                clefs: ['triche:' + playerId + ':' + (melee ? moi.numero : etat.numero)] }
            : A.correspondre(liste, texte, question_options(question));
        if (!trouve) return { ok: false, raison: 'inconnue' };

        const clef = trouve.clefs[0];
        const exhaustif = !!(question && question.src && question.src.type === 'main');
        // ⚠️ UNE SUGGESTION NE PAIE QUE LE MINIMUM. Signalé par Adem le
        // 5 décembre 2026 : sur « un anime de volley », la liste est courte
        // et la deuxième plus connue (Hell's Angels) valait 488 m — recopier
        // ce qu'on lit entre parenthèses ne doit pas faire plonger. On paie
        // donc le premier palier, quelle que soit la cote de la réponse.
        // Copie, jamais la liste elle-même : elle est en cache et partagée.
        // ⚠️ Pas quand on ne les a pas montrés (`moi.nues`, le dernier palier
        // en sans fond) : trouver seul la réponse la plus connue n'est pas
        // recopier, elle paie alors ce qu'elle vaut.
        if (!(melee && moi.nues) && liste && liste._exemplesClefs && liste._exemplesClefs.has(clef)) {
            trouve = Object.assign({}, trouve, { palier: 1 });
        }
        // ⚠️ Deux refus distincts, et il faut les distinguer à l'écran :
        // « brûlée » veut dire que la réponse était bonne mais déjà prise
        // dans cette partie, ce qui est une information de jeu ;
        // « inconnue » veut dire qu'elle n'existe pas.
        // 🔁 LE RÉGLAGE `redites`. Par défaut (`true`) rien n'est refusé :
        // ni ce qu'un autre a dit, ni ce qu'on a dit soi-même plus tôt —
        // `brulees` ne sert plus alors qu'à `apprendre`. Éteint, tout ce qui a
        // été donné dans la partie est refusé, à tous.
        // ⚠️ `dejaDites` se remplit À LA RÉSOLUTION en tour par tour, pas à la
        // saisie : sur la MÊME question, plusieurs joueurs doivent pouvoir
        // donner la même réponse — c'est le partage des mètres, la règle du
        // mode. En mêlée chacun a sa question, on le remplit tout de suite.
        if (etat.redites === false && (brulees.has(clef) || etat.dejaDites.has(clef))) {
            return { ok: false, raison: 'brulee', nom: trouve.nom };
        }

        const reste = Math.max(0, (finA - Date.now()) / 1000);
        moi.aRepondu = true;
        moi.donnees.push(trouve.nom);

        // ── Mêlée : on résout pour lui seul, tout de suite ──
        if (melee) {
            // Sa brûlée à lui : il ne se répétera pas, mais la réponse reste
            // libre pour les autres — ils ne sont pas sur la même question
            // au même moment, se la prendre n'aurait aucun sens.
            moi.brulees.add(clef);
            etat.dejaDites.add(clef);
            moi.reponse = { reste, palier: trouve.palier, nom: trouve.nom,
                            poids: trouve.poids || 0, metres: trouve.metres, exhaustif };
            if (moi.minuteur) clearTimeout(moi.minuteur);
            moi.minuteur = setTimeout(() => resoudrePour(gameState, playerId), 30);
            return { ok: true, nom: trouve.nom };
        }

        if (!etat.reponses.has(clef)) etat.reponses.set(clef, []);
        etat.reponses.get(clef).push({ playerId, reste, palier: trouve.palier,
                                       nom: trouve.nom, poids: trouve.poids || 0,
                                       metres: trouve.metres, exhaustif });

        // ⚠️ ON DIT QUE QUELQU'UN A RÉPONDU, JAMAIS QUOI. Ajouté le
        // 4 décembre 2026 : jusque-là, en tour par tour, rien ne bougeait
        // tant que la question n'était pas résolue — on tapait dans le vide
        // sans savoir si on était le premier ou le dernier. Un compteur
        // suffit, et il ne peut rien divulguer : deux chiffres, pas de nom
        // et surtout pas de réponse. Montrer la réponse aurait détruit le
        // mode, puisque la recopier partage les mètres de celui qui l'a
        // trouvée.
        //
        // ⚠️ LES IDENTIFIANTS, AJOUTÉS LE 4 DÉCEMBRE 2026, ET ILS NE
        // DIVULGUENT RIEN. Savoir QUI a posé ne permet pas de recopier :
        // c'est la réponse qui partage les mètres, pas le nom de celui qui
        // l'a trouvée. Ils servent au souffle d'air qui s'échappe de la
        // coque du voisin sur l'écran des autres (voir `repondu` dans
        // `dive-monde.js`), et à garder son liseré allumé jusqu'au
        // dévoilement — ce qui remplace le compteur retiré de sous le champ.
        //
        // ⚠️ UN SEUL IDENTIFIANT, PAS LA LISTE. La liste complète était le
        // premier jet, pour qu'un message perdu se répare au suivant. Mais à
        // trente joueurs c'est trente identifiants rediffusés à trente
        // sockets à CHAQUE réponse : une dizaine de mégaoctets par partie,
        // soit très exactement ce que le groupage des annonces de profondeur
        // venait de faire gagner (voir `annoncerPlongeurs`). L'état complet
        // existe déjà là où il sert vraiment — dans `etatPour`, que reçoit
        // tout onglet qui se reconnecte.
        const vivants = joueursActifs(gameState);
        diffuser(gameState, 'dive-poses', {
            poses: vivants.filter(([, e]) => e.aRepondu).length,
            sur: vivants.length,
            qui: playerId,
        });
        if (vivants.length && vivants.every(([, e]) => e.aRepondu)) {
            if (etat.timeoutFin) clearTimeout(etat.timeoutFin);
            // ⚠️ TRENTE MILLISECONDES, PAS QUATRE CENTS. Le délai d'avant
            // laissait au dernier arrivant le temps de voir sa réponse
            // partir — mais en solo il ne sert à rien, et Adem l'a senti
            // comme une latence : « le joueur commence direct à descendre ».
            // On ne garde que de quoi sortir de la pile d'appels.
            etat.timeoutFin = setTimeout(() => resoudre(gameState), 30);
        }

        return { ok: true, nom: trouve.nom };
    }

    // Les questions par initiale imposent la première lettre : on la passe
    // au moteur de correspondance plutôt que de chercher dans une liste où
    // la réponse ne peut pas être.
    // ⚠️ ELLE PREND LA QUESTION, PAS L'ÉTAT, depuis la mêlée : il n'y a plus
    // UNE question en cours dans le salon, il y en a une par joueur.
    function question_options(question) {
        const src = question && question.src;
        return src && src.type === 'initiale' ? { initiale: src.clef } : {};
    }

    // ════════════════════════════════════════════════════════════════
    // 🌀 LA MÊLÉE — une manche par joueur
    // ════════════════════════════════════════════════════════════════
    // ⚠️ CE BLOC DOUBLE `poser` / `resoudre` / `avancer` AU LIEU DE LES
    // GÉNÉRALISER, et c'est délibéré. Les deux rythmes ne partagent que le
    // tirage et le barème ; tout le reste diffère — qui reçoit l'événement
    // (le salon ou un seul joueur), quand on résout (à la fin du souffle
    // commun ou à la seconde où CE joueur répond), et surtout s'il y a un
    // partage. Les fondre dans une seule fonction avec des `if (mêlée)`
    // partout aurait rendu illisible le tour par tour, qui est le mode par
    // défaut et celui qui porte la règle du mode.
    //
    // Ce qu'ils partagent vraiment est déjà commun : `etat.tirage`,
    // `souffleDe`, `CONFIG.PALIERS`, `apprendre()` ci-dessous.

    // Les deux listes qui font apprendre le joueur, communes aux deux
    // rythmes. `evitees` : ce qu'on ne propose pas, parce que déjà cité.
    // ⚠️ UN NOM AFFICHÉ UNE SEULE FOIS. Depuis que l'affichage retire la
    // saison (5 déc. 2026), « BLUE LOCK », « BLUE LOCK Season 2 » et « Blue
    // Lock » (le manga) s'écrivent pareil : « les plus citées » montrait
    // « BLUE LOCK · BLUE LOCK · Blue Lock ». On garde le premier de chaque nom,
    // sans tenir compte de la casse.
    const unique = (noms) => {
        const vus = new Set();
        return noms.filter((n) => { const k = A.norm(n); if (vus.has(k)) return false; vus.add(k); return true; });
    };
    // ⚠️⚠️ « POUR DESCENDRE PLUS BAS » NE PROPOSE QUE DES RÉPONSES À 40 m AU
    // PLUS, et c'est une règle de TRICHE, pas de pédagogie. En mêlée, la
    // même question revient plus tard chez les autres : ce qu'on lit dans
    // son dévoilement, un autre peut le taper. Signalé par Adem le 6 déc.
    // 2026 — « Syrup » proposé à un compte, tapé par un second : 900 m.
    // Le seuil d'origine (`palier >= 5`) était écrit pour l'échelle à huit
    // crans, où il voulait dire 900 m ; c'était justement le défaut.
    // Les exemples de la question et « les plus citées » sont écartés : ils
    // sont déjà à l'écran, deux fois le même nom n'apprend rien.
    // Rien à 40 m (mesuré : 215 questions sur 390 — listes courtes et
    // plafonnées) : les moins chères
    // restantes, et jamais rien au-dessus de 80 m.
    const SUGGESTION_MAX = 40, SUGGESTION_REPLI = 80;
    function apprendre(liste, evitees) {
        const exemples = (liste && liste._exemplesClefs) || new Set();
        // Ni surnom ni alias ici non plus : « Jinrui Saikyou no Heishi »
        // (Levi, en J) n'apprend rien à personne. Voir `parSurnom`.
        const montrables = (liste || []).filter((r) => !r.parSurnom);
        const plusCitees = unique(montrables.slice(0, 12).map((r) => r.nom)).slice(0, 4);
        const dejaVus = new Set(plusCitees.map((n) => A.norm(n)));
        const dispo = montrables.filter((r) => !evitees.has(r.clefs[0])
            && !exemples.has(r.clefs[0]) && !dejaVus.has(A.norm(r.nom)));
        const prix = (r) => CONFIG.PALIERS[r.palier] || 0;
        let faciles = dispo.filter((r) => prix(r) <= SUGGESTION_MAX);
        if (!faciles.length) {
            faciles = dispo.filter((r) => prix(r) <= SUGGESTION_REPLI)
                .sort((a, b) => prix(a) - prix(b)).slice(0, 8);
        }
        return {
            plusCitees,
            pourDescendre: unique(faciles
                .slice(0, 60)
                .sort(() => Math.random() - 0.5)
                .map((r) => r.nom))
                .slice(0, 4),
        };
    }

    // ⚠️ EN SANS-FOND, UN RATÉ COÛTE UNE VIE, PAS DES MÈTRES. Les deux à la
    // fois puniraient deux fois le même échec ; et la remontée de douze pour
    // cent ne veut plus dire grand-chose quand on peut couler, parce que ce
    // qui fait peur ici c'est de tout perdre d'un coup, pas de reculer un
    // peu. À zéro vie on remonte à la surface et on repart avec deux vies —
    // le record, lui, est déjà gardé, et c'est lui qu'on joue.
    function echec(etat, e) {
        if (!etat.sansFond) {
            return {
                delta: -Math.min(e.profondeur, Math.max(CONFIG.REMONTEE_MIN,
                    Math.round(e.profondeur * CONFIG.REMONTEE_PART))),
                coule: false,
            };
        }
        e.vies -= 1;
        if (e.vies > 0) return { delta: 0, coule: false };
        e.vies = 2;
        return { delta: -e.profondeur, coule: true };
    }

    // ── La liste des réponses, UNE FOIS PAR QUESTION ────────────────
    // ⚠️ SANS CE CACHE, LA MÊLÉE NE PASSE PAS L'ÉCHELLE. Chaque joueur
    // recevant la question à son propre rythme, on refabriquait sa liste
    // pour LUI — or c'est la même pour tout le monde, et certaines pèsent
    // onze mille entrées. Mesuré à cinquante joueurs, le 3 décembre 2026 :
    // 1 404 ms de boucle d'événements bloquée sur une seule question, parce
    // que cinquante listes identiques se construisaient l'une après l'autre.
    // Avec le cache, une seule.
    //
    // ⚠️ IL EST BORNÉ, et il doit l'être : en sans fond le tirage n'a pas de
    // fin, donc un cache ouvert garderait le catalogue entier en mémoire au
    // bout d'une heure. Douze suffisent largement — dans une mêlée, les
    // joueurs ne s'écartent jamais de douze questions les uns des autres, et
    // la plus ancienne qui sort est par construction celle que plus personne
    // ne regarde.
    //
    // ⚠️ ET LE PARTAGE DE LA LISTE EST SANS DANGER : elle est en lecture
    // seule. Ce qu'un joueur consomme — ses réponses déjà données — vit dans
    // `moi.brulees`, pas dans la liste. L'index d'`A.correspondre`, lui,
    // se construit une fois au lieu de cinquante : c'est tout bénéfice.
    // Combien de questions traversées sans la moindre frappe avant qu'on
    // considère le plongeur parti. Voir `resoudrePour`.
    const MUETTES_MAX = 3;
    const MAX_LISTES = 12;
    // ── Les deux exemples entre parenthèses ─────────────────────────
    // ⚠️ DEMANDÉ PAR ADEM LE 5 DÉCEMBRE 2026, « comme dans le vrai jeu » :
    // devant « Cite un personnage de High School DxD », celui qui ne connaît
    // pas la série reste bloqué. On lui donne donc deux réponses qui passent
    // — et ce sont LES PLUS CONNUES, celles qui font descendre le moins.
    // Les recopier ne rapporte presque rien ; elles débloquent, elles ne
    // paient pas. Tri : palier le plus bas, puis le plus aimé.
    //
    // Ajoutées à l'énoncé ENVOYÉ, jamais à `question.texte` : l'historique
    // de la partie et la relecture gardent l'énoncé nu.
    const echapper = (s) => String(s).replace(/[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // 🕳️ LE DERNIER PALIER SE JOUE SANS SUGGESTIONS (Adem, 7 déc. 2026) — en
    // plongée sans fond seulement, et quel que soit le décor (Trou noir,
    // Challenger Deep…). Là, il n'y a plus de béquille : on sait, ou l'on
    // remonte. 9500 est la dernière entrée de `PROFONDEURS`
    // (src/script/dive-monde.js), commune aux quatre décors ; les deux
    // doivent bouger ensemble.
    const ABYSSE = 9500;
    function sansSuggestions(etat, e) {
        return !!(etat.sansFond && e && (e.profondeur || 0) >= ABYSSE);
    }
    function texteAffiche(question, liste, nues) {
        if (!question) return null;
        if (nues) return question.texte;
        // Suggestions imposées à la main : elles priment sur tout le reste,
        // y compris la règle des dix. Une suggestion qui ne correspond à
        // aucune réponse de la liste est ignorée — elle paierait sinon le
        // prix plein, alors qu'on vient de la souffler.
        if (question.suggestions && liste) {
            if (!liste._exemples) {
                const noms = [], clefs = new Set();
                question.suggestions.forEach((s) => {
                    const e = liste.find((r) => r.clefs.includes(A.norm(s)));
                    if (e) { noms.push(e.nom); clefs.add(e.clefs[0]); }
                });
                liste._exemples = noms; liste._exemplesClefs = clefs;
            }
            if (!liste._exemples.length) return question.texte;
            return `${question.texte} <span class="dive-ex">(${liste._exemples.map(echapper).join(', ')})</span>`;
        }
        // ⚠️ PAS DE SUGGESTIONS SOUS DIX RÉPONSES (Adem, 5 déc. 2026) : sur
        // « l'équipe Taka » (4 réponses), en donner deux, c'est livrer la
        // moitié de la liste. Les suggestions débloquent une question large ;
        // sur une liste courte elles la vident.
        if (!liste || liste.length < 10) {
            if (liste) liste._exemplesClefs = new Set();
            return question.texte;
        }
        if (!liste._exemples) {
            const tries = liste.slice().sort((a, b) =>
                (a.palier - b.palier) || ((b.poids || 0) - (a.poids || 0)));
            // ⚠️ DEUX EXEMPLES QUI NE COMMENCENT PAS PAREIL. Sans ce garde, la
            // question ufotable affichait « Demon Slayer: Kimetsu no Yaiba,
            // Demon Slayer […] Mugen Train » : deux fois la même réponse.
            const debut = (n) => A.norm(n).slice(0, 5);
            const noms = [];
            const clefs = new Set();
            for (const e of tries) {
                // Pas de surnom en suggestion (voir `parSurnom`).
                if (e.parSurnom) continue;
                if (noms.some((n) => debut(n) === debut(e.nom))) continue;
                noms.push(e.nom);
                clefs.add(e.clefs[0]);
                if (noms.length === 2) break;
            }
            liste._exemples = noms;
            liste._exemplesClefs = clefs;
        }
        return `${question.texte} <span class="dive-ex">(${liste._exemples.map(echapper).join(', ')})</span>`;
    }

    function listeDe(etat, question) {
        if (!etat.listes) etat.listes = new Map();
        const deja = etat.listes.get(question.id);
        if (deja) return deja;
        const liste = Q.listeReponses(question);
        etat.listes.set(question.id, liste);
        if (etat.listes.size > MAX_LISTES) {
            etat.listes.delete(etat.listes.keys().next().value);
        }
        return liste;
    }

    // ── 🧪 Les bots répondent — MISE AU POINT SEULEMENT ─────────────
    // ⚠️ ILS N'EXISTENT PAS EN PRODUCTION, exactement comme la réponse de
    // test : `dev-add-bots` est déjà fermé là-bas, et cette fonction l'est
    // une seconde fois. Deux verrous valent mieux qu'un sur du code qui
    // joue à la place de quelqu'un.
    //
    // Demandé par Adem le 4 décembre 2026, et pour une raison précise : il
    // voulait VOIR comment les réponses des autres arrivent à l'écran, et
    // on ne peut pas le voir tout seul. Les bots piochent dans la liste,
    // évitent ce qui est déjà pris, et répondent à des moments étalés —
    // sinon ils tombent tous ensemble et on ne voit rien du tout.
    //
    // ⚠️ LES RETARDS SONT BORNÉS PAR LE SOUFFLE : un bot qui répondrait
    // après la résolution lèverait une erreur dans `saisir`, et surtout le
    // minuteur survivrait à la question. `terminer` les annule tous.
    function faireJouerLesBots(gameState, liste, souffle, qui) {
        if (process.env.NODE_ENV === 'production') return;
        const etat = gameState.dive;
        if (!liste || !liste.length) return;
        for (const playerId of qui) {
            const e = etat.joueurs.get(playerId);
            if (!e || !e.bot || e.master || e.fini || e.parti) continue;
            // Entre QUATRE SECONDES et le souffle entier (6 déc. 2026, Adem) :
            // bornés aux deux tiers, les bots finissaient tous ensemble, et
            // le compte à rebours final ne se laissait pas éprouver. On
            // garde 400 ms avant l'échéance, sinon la réponse arriverait
            // après la résolution et serait refusée.
            const max = Math.max(4000, souffle * 1000 - 400);
            const quand = 4000 + Math.random() * (max - 4000);
            if (e.tBot) clearTimeout(e.tBot);
            e.tBot = setTimeout(() => {
                e.tBot = null;
                // Trois essais : la liste est grande, mais une réponse déjà
                // brûlée est refusée et le bot resterait muet pour rien.
                for (let i = 0; i < 3; i++) {
                    const choix = liste[Math.floor(Math.random() * liste.length)];
                    if (choix && saisir(gameState, playerId, choix.nom).ok) return;
                }
            }, quand);
        }
    }

    // ── L'annonce des profondeurs, groupée ──────────────────────────
    // ⚠️ UNE DIFFUSION PAR TRANCHE, PAS UNE PAR RÉPONSE. En mêlée, chaque
    // réponse de chaque joueur envoyait le classement ENTIER à tout le
    // salon : à cinquante, une seule question coûtait cinq mégaoctets, et la
    // partie complète quarante-sept. Groupées sur 200 ms, les cinquante
    // annonces d'une même seconde n'en font qu'une.
    //
    // ⚠️ 200 ms NE SE VOIT PAS, et c'est ce qui rend le groupage gratuit :
    // les bateaux des voisins ne sautent pas à la nouvelle profondeur, ils y
    // glissent sur une durée bien plus longue (voir `aller` dans
    // `dive-monde.js`). On retarde le départ du glissement, pas le
    // glissement.
    const GROUPAGE_PLONGEURS = 200;
    function annoncerPlongeurs(gameState) {
        const etat = gameState.dive;
        if (etat.tPlongeurs) return;
        etat.tPlongeurs = setTimeout(() => {
            etat.tPlongeurs = null;
            if (!etat.active) return;
            // ⚠️ `diffuser` ICI, PAS `annoncerPlongeurs` : s'appeler soi-même
            // ne diffuse jamais, ça reprogramme. La boucle de minuteurs qui
            // en résultait n'envoyait plus rien du tout, et le test du
            // groupage est ce qui l'a attrapée.
            diffuser(gameState, 'dive-plongeurs', { classement: classement(gameState) });
        }, GROUPAGE_PLONGEURS);
    }

    function poserPour(gameState, playerId) {
        const etat = gameState.dive;
        const e = etat.joueurs.get(playerId);
        if (!e || e.master || e.fini) return;
        const question = etat.tirage[e.numero];
        if (!question) { finirPour(gameState, playerId); return; }

        e.question = question;
        if (!e.bot) retenir(playerId, question.id);
        e.liste = listeDe(etat, question);
        e.aRepondu = false;
        e.reponse = null;
        e.dernierReveil = null;
        // Remis à zéro à chaque question : voir le filet contre l'absence,
        // plus bas dans `resoudrePour`.
        e.tentatives = 0;
        const souffle = souffleDe(etat, e.numero);
        e.finA = Date.now() + souffle * 1000;
        if (e.minuteur) clearTimeout(e.minuteur);
        e.minuteur = setTimeout(() => resoudrePour(gameState, playerId), souffle * 1000);

        // ⚠️ FIGÉ À L'ENVOI : c'est ce que le joueur a VU qui décide si une
        // suggestion paie le minimum, pas sa profondeur au moment de répondre.
        e.nues = sansSuggestions(etat, e);
        versJoueur(gameState, playerId, 'dive-question', {
            numero: e.numero + 1,
            total: etat.sansFond ? 0 : etat.questions,
            vies: etat.sansFond ? e.vies : 0,
            texte: texteAffiche(question, e.liste, e.nues),
            famille: question.famille,
            souffle,
            possibles: e.liste.length,
        });

        // 🧪 En mêlée chacun a sa question : le bot ne joue que la sienne.
        faireJouerLesBots(gameState, e.liste, souffle, [playerId]);
    }

    function resoudrePour(gameState, playerId) {
        const etat = gameState.dive;
        const e = etat.joueurs.get(playerId);
        if (!etat.active || !e || !e.question) return;
        if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }

        // ⚠️ LE FILET CONTRE L'ABSENCE, ET IL COMPTE LES SILENCES, PAS LES
        // ÉCHECS. Posé le 3 décembre 2026 : en mêlée, personne n'attend
        // personne, donc rien n'arrêtait jamais un plongeur parti se faire un
        // café — en sans fond sa partie tournait indéfiniment, et le salon ne
        // pouvait pas finir sans que l'hôte l'arrête à la main.
        //
        // ⚠️ SE TROMPER N'EST PAS S'ABSENTER, et c'est tout le sens de
        // `tentatives`. Quelqu'un qui tape trois mauvaises réponses d'affilée
        // joue, et joue même plutôt mal — le sortir serait le punir d'être
        // mauvais. Seul le silence complet compte : aucune frappe validée de
        // toute la question.
        if (!e.reponse && !e.tentatives) e.muettes = (e.muettes || 0) + 1;
        else e.muettes = 0;

        const souffle = souffleDe(etat, e.numero);
        const r = e.reponse;
        let delta;
        let coule = false;
        const lignes = [];
        if (r) {
            // ⚠️ PAS DE PARTAGE ICI, ET CE N'EST PAS UN OUBLI. Deux joueurs
            // qui citent Luffy à vingt secondes d'écart ne sont pas en
            // concurrence : il n'y a aucune simultanéité à punir. Le palier
            // suffit — il vient de la popularité MONDIALE de la réponse,
            // donc « Luffy » rapporte déjà peu à tout le monde.
            const base = prixPalier(r.palier, r.exhaustif);
            const vitesse = 1 + CONFIG.BONUS_VITESSE * (r.reste / souffle);
            // `metres` forcé : la réponse de test vaut sa valeur pleine, sans
            // bonus de vitesse — sinon on ne saurait pas de combien on descend.
            delta = r.metres != null ? r.metres : Math.round(base * vitesse);
            lignes.push({
                nom: r.nom, palier: r.palier, partage: 1, metres: delta,
                poids: r.poids || 0, qui: [e.username], ids: [playerId],
            });
        } else {
            const ko = echec(etat, e);
            delta = ko.delta;
            coule = ko.coule;
        }

        e.profondeur = Math.max(0, e.profondeur + delta);
        if (e.profondeur > e.record) e.record = e.profondeur;
        e.resultats.push({
            numero: e.numero + 1,
            question: e.question.texte,
            nom: r ? r.nom : null,
            palier: r ? r.palier : 0,
            partage: r ? 1 : 0,
            delta,
            profondeur: e.profondeur,
        });

        const { plusCitees, pourDescendre } = apprendre(e.liste, e.brulees);
        // Gardé pour la reprise : un F5 pendant le dévoilement doit rendre
        // le même écran, pas une carte vide.
        e.dernierReveil = {
            numero: e.numero + 1,
            // Sans fond : aucun total à annoncer, la bandelette dit
            // « Question 12 » et s'arrête là.
            total: etat.sansFond ? 0 : etat.questions,
            vies: etat.sansFond ? e.vies : 0,
            coules: coule ? [playerId] : [],
            lignes,
            classement: classement(gameState),
            plusCitees,
            pourDescendre,
            // ⚠️ `muets` NE VEUT RIEN DIRE EN MÊLÉE — il compte, en tour par
            // tour, ceux qui n'ont rien trouvé à CETTE question, or ici les
            // autres n'y sont pas encore. Zéro, et l'écran n'en parle pas.
            muets: 0,
            melee: true,
            paliers: CONFIG.PALIERS,
            finReveil: Date.now() + CONFIG.PLAFOND_REVEIL,
        };
        versJoueur(gameState, playerId, 'dive-reveil', e.dernierReveil);

        e.question = null;
        e.liste = null;
        e.reponse = null;
        e.aRepondu = false;

        // ⚠️ LE SALON APPREND LA NOUVELLE PROFONDEUR TOUT DE SUITE. C'est ce
        // qui fait descendre les bateaux des voisins chez les autres, au
        // moment où ça se passe — en mêlée, c'est la seule chose qui dit
        // qu'on n'est pas seul.
        annoncerPlongeurs(gameState);

        // ⚠️⚠️ TROIS SILENCES D'AFFILÉE NE SORTENT PLUS PERSONNE, SAUF EN
        // SANS FOND. Retiré le 6 déc. 2026 à la demande d'Adem pour la
        // partie bornée : un absent y finit de toute façon — le souffle
        // expire seul, le dévoilement passe seul au bout de `PLAFOND_REVEIL`
        // (10 s), et la finale coupe tout. En SANS FOND, en revanche, rien ne
        // finit jamais : à zéro vie on remonte avec deux vies et l'on
        // repart, donc un onglet fermé y plongerait pour toujours et le
        // salon ne se terminerait plus. Le filet reste là, et là seulement.
        // On le pose APRÈS le dévoilement : celui qui revient doit voir
        // pourquoi il est sorti.
        if (etat.sansFond && (e.muettes || 0) >= MUETTES_MAX) {
            if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }
            finirPour(gameState, playerId, 'absent');
            return;
        }

        // Le filet, comme en tour par tour : un joueur parti sans cliquer ne
        // bloque que lui-même, mais sa partie doit finir quand même.
        e.minuteur = setTimeout(() => avancerPour(gameState, playerId), CONFIG.PLAFOND_REVEIL);

        // 🧪 LE BOT CLIQUE « SUIVANTE » LUI AUSSI, en mêlée — hors production
        // seulement. Sans ça il attendait le filet de 22 s après CHAQUE
        // dévoilement, et tous les bots restaient loin derrière au même
        // rythme : le même défaut que celui du tour par tour (voir `pret`),
        // resté ouvert ici.
        if (e.bot && process.env.NODE_ENV !== 'production') {
            if (e.tBot) clearTimeout(e.tBot);
            e.tBot = setTimeout(() => { e.tBot = null; avancerPour(gameState, playerId); },
                                1200 + Math.random() * 1800);
        }
    }

    function avancerPour(gameState, playerId) {
        const etat = gameState.dive;
        const e = etat.joueurs.get(playerId);
        if (!etat.active || !e || e.question || e.fini) return;
        if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }
        e.numero += 1;
        const borne = etat.sansFond ? etat.tirage.length : etat.questions;
        if (e.numero >= borne) finirPour(gameState, playerId);
        else poserPour(gameState, playerId);
    }

    // Un joueur a fini ses questions. Il reste à l'écran — il voit les
    // autres descendre — et la partie se clôt quand le dernier a fini.
    // `raison` vaut 'absent' quand c'est le filet qui sort le plongeur, et
    // rien du tout quand il a simplement fini ses questions. L'écran s'en
    // sert pour dire POURQUOI c'est fini — sans quoi quelqu'un qui revient
    // croit à un bug.
    function finirPour(gameState, playerId, raison) {
        const etat = gameState.dive;
        const e = etat.joueurs.get(playerId);
        if (!e || e.fini) return;
        e.fini = true;
        e.raisonFin = raison || null;
        e.question = null;
        e.liste = null;
        if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }
        versJoueur(gameState, playerId, 'dive-attente-fin', {
            classement: classement(gameState),
            raison: raison || null,
        });
        if (joueursActifs(gameState).every(([, j]) => j.fini)) { terminer(gameState); return; }
        armerFinale(gameState);
        // Les autres apprennent qu'il a fini — ou qu'il est sorti : sans ça,
        // leur écran d'attente le montrait encore « en cours » jusqu'à la
        // prochaine réponse de quelqu'un d'autre.
        annoncerPlongeurs(gameState);
    }

    // 🏁 LE COMPTE À REBOURS FINAL. Mêlée bornée seulement : en tour par
    // tour personne ne finit avant les autres, et en sans-fond personne ne
    // finit tout court.
    // ⚠️ LA MOITIÉ SE COMPTE SUR LES PRÉSENTS (`joueursActifs`) : un onglet
    // fermé ne doit ni retarder le décompte ni compter comme un plongeur
    // qu'on attend. Un parti, lui, compte comme « fini » — il ne bougera
    // plus. À deux, le premier qui finit l'arme donc tout de suite.
    // ⚠️ IL NE S'ARME QU'UNE FOIS : on n'allonge pas le délai à chaque
    // nouveau fini, sinon le dernier quart repousserait la fin sans arrêt.
    // ⚠️ L'ÉCHÉANCE PART EN `reste` (des millisecondes), jamais en date : le
    // client la recale sur SA montre — voir le point d'horloge du CLAUDE.md.
    // À l'échéance, `terminer` classe chacun sur ses mètres du moment : la
    // question en cours d'un retardataire ne compte simplement pas.
    function armerFinale(gameState) {
        const etat = gameState.dive;
        if (!etat.active || etat.finaleA || etat.finale === false) return;
        if (enTourParTour(etat) || etat.sansFond) return;
        const actifs = joueursActifs(gameState);
        const finis = actifs.filter(([, j]) => j.fini).length;
        if (actifs.length < 2 || finis * 2 < actifs.length) return;
        const duree = CONFIG.FINALE_MS || 60000;
        etat.finaleA = Date.now() + duree;
        etat.tFinale = setTimeout(() => {
            etat.tFinale = null;
            if (etat.active) terminer(gameState);
        }, duree);
        diffuser(gameState, 'dive-finale', { reste: duree, total: duree });
    }

    // ── Résolution : le cœur du mode ────────────────────────────────
    function resoudre(gameState) {
        const etat = gameState.dive;
        if (!etat.active || !etat.question) return;
        if (etat.timeoutFin) { clearTimeout(etat.timeoutFin); etat.timeoutFin = null; }

        const souffle = souffleDe(etat, etat.numero);
        const lignes = [];
        const gains = new Map();
        // Ce que CHACUN a répondu, pour sa relecture de fin de partie.
        const siens = new Map();

        for (const [clef, donneurs] of etat.reponses) {
            // `metres` forcé : la réponse de test, qui court-circuite le
            // partage comme le bonus. Sa clé étant unique, elle est seule
            // dans son lot de toute façon.
            const force = donneurs[0].metres;
            const base = prixPalier(donneurs[0].palier, donneurs[0].exhaustif);
            // ⚠️ LE PARTAGE. Trois joueurs sur Luffy touchent un tiers des
            // mètres chacun. C'est ce qui punit le réflexe sans créer de
            // course : l'ordre d'arrivée ne change rien au partage.
            const part = force != null ? force : base / donneurs.length;
            for (const d of donneurs) {
                // Le bonus de vitesse s'applique APRÈS le partage et
                // individuellement : répondre tôt reste payant, mais ne
                // permet jamais de « prendre » la réponse à l'autre.
                const vitesse = 1 + CONFIG.BONUS_VITESSE * (d.reste / souffle);
                gains.set(d.playerId, force != null ? force : Math.round(part * vitesse));
                siens.set(d.playerId, { nom: d.nom, palier: d.palier, partage: donneurs.length });
            }
            lignes.push({
                nom: donneurs[0].nom,
                palier: donneurs[0].palier,
                partage: donneurs.length,
                metres: Math.round(part),
                // `poids` : les favoris AniList du personnage, ou la
                // popularité de l'œuvre. L'écran l'affiche en clair — c'est
                // ce qui fait comprendre POURQUOI une réponse vaut peu.
                poids: donneurs[0].poids || 0,
                qui: donneurs.map((d) => (etat.joueurs.get(d.playerId) || {}).username).filter(Boolean),
                // Pour que chaque joueur retrouve SA ligne dans le lot.
                ids: donneurs.map((d) => d.playerId),
            });
            // Brûlée pour ceux qui l'ont donnée, pas pour le salon. Le
            // registre commun ne sert plus qu'à ne pas la reproposer dans
            // « pour descendre plus bas ».
            for (const d of donneurs) {
                const e = etat.joueurs.get(d.playerId);
                if (e && e.brulees) e.brulees.add(clef);
            }
            etat.brulees.add(clef);
            etat.dejaDites.add(clef);
        }

        // Ceux qui n'ont rien trouvé remontent. Jamais au-dessus de la
        // surface : on ne peut pas avoir une profondeur négative.
        // ⚠️ LES PARTIS NE REMONTENT PAS. La remontée punit celui qui n'a
        // rien trouvé ; appliquée à un onglet fermé, elle ferait dériver la
        // profondeur d'un absent manche après manche, et le podium final
        // mentirait sur ce qu'il avait atteint quand il jouait encore.
        const coules = [];
        for (const [pid, e] of joueursActifs(gameState)) {
            let delta = gains.get(pid);
            if (delta === undefined) {
                const ko = echec(etat, e);
                delta = ko.delta;
                if (ko.coule) coules.push(pid);
            }
            e.profondeur = Math.max(0, e.profondeur + delta);
            if (e.profondeur > e.record) e.record = e.profondeur;
            // ⚠️ ON RANGE LE TEXTE DE LA QUESTION AVEC LA RÉPONSE. À la fin
            // de la partie, l'énoncé n'existe plus nulle part — `etat.tirage`
            // sera jeté avec le salon. Sans lui, la relecture montrerait
            // « Pandaman, +900 m » sans dire de quelle question il venait,
            // et le joueur ne saurait pas ce qu'il a bien joué.
            const sien = siens.get(pid) || null;
            e.resultats.push({
                numero: etat.numero + 1,
                question: etat.question ? etat.question.texte : '',
                nom: sien ? sien.nom : null,
                palier: sien ? sien.palier : 0,
                partage: sien ? sien.partage : 0,
                delta,
                profondeur: e.profondeur,
            });
            e.aRepondu = false;
        }

        // Les plus rares d'abord : la relecture doit montrer la trouvaille,
        // pas l'ordre alphabétique.
        lignes.sort((a, b) => b.palier - a.palier || b.metres - a.metres);

        // ⚠️ CES DEUX LISTES SONT CE QUI FAIT APPRENDRE LE JOUEUR, et elles
        // ne coûtent rien : la liste des réponses est déjà en mémoire, elle
        // est déjà triée. « Les plus citées » montre ce que tout le monde
        // aurait répondu, « pour descendre plus bas » montre ce qu'il
        // fallait oser. Sans elles, une réponse à 25 m ne dit pas au joueur
        // ce qu'il aurait pu faire — et le mode n'apprend rien.
        const { plusCitees, pourDescendre } = apprendre(etat.liste, etat.brulees);

        // Gardé pour la reprise, comme en mêlée : il est commun au salon
        // puisque la manche l'est, et chacun y retrouve sa ligne par les ids.
        etat.dernierReveil = {
            numero: etat.numero + 1,
            total: etat.sansFond ? 0 : etat.questions,
            // Qui a coulé cette manche. Chacun y cherche son identifiant :
            // le dévoilement est commun, le naufrage ne l'est pas. Les vies,
            // elles, voyagent dans le classement — une par joueur.
            coules,
            lignes,
            classement: classement(gameState),
            plusCitees,
            pourDescendre,
            // Combien de joueurs n'ont rien trouvé : l'écran le dit sans
            // nommer personne.
            muets: joueursActifs(gameState).filter(([pid]) => !gains.has(pid)).length,
            // Les six paliers, pour que l'écran puisse situer celui atteint
            // sans recopier le barème.
            paliers: CONFIG.PALIERS,
            // ⚠️ L'ÉCHÉANCE DU DÉVOILEMENT, PARCE QUE L'ATTENTE DOIT SE VOIR.
            // Le plafond existait déjà — 22 s — mais rien ne l'annonçait :
            // celui qui avait cliqué lisait « on attend les autres… » devant
            // un bouton éteint, sans savoir si ça durerait deux secondes ou
            // une minute. Une attente bornée et affichée n'est plus la même
            // attente. Le serveur envoie la date de fin, pas la durée : le
            // client la décompte comme il décompte le souffle.
            finReveil: Date.now() + CONFIG.PLAFOND_REVEIL,
        };
        diffuser(gameState, 'dive-reveil', etat.dernierReveil);

        etat.liste = null;
        // ⚠️ ET LA QUESTION AUSSI, sans quoi plus rien n'avance. `pret()` et
        // `avancer()` se gardent par `if (etat.question) return` — c'est
        // ainsi qu'ils refusent un clic arrivé pendant qu'on joue. Oublier
        // de la vider ici laissait donc le salon croire qu'une question
        // était en cours pendant le révélé : le bouton « Question suivante »
        // n'avait aucun effet, et le joueur restait sur « On attend les
        // autres… » même SEUL. Signalé par Adem le 2 décembre 2026.
        etat.question = null;
        etat.numero += 1;
        etat.prets = new Set();

        // ⚠️ LE PLAFOND N'EST PLUS UN DÉLAI, C'EST UN FILET. Avant, on
        // attendait systématiquement `PAUSE_REVEIL` — en solo, le joueur
        // regardait quatre secondes un écran qu'il avait fini de lire en
        // une. Adem l'a signalé le 2 décembre 2026 : « faut que tout
        // s'enchaîne vite ». Maintenant c'est `dive-suivant` qui avance, et
        // le minuteur ne sert qu'à débloquer un salon où quelqu'un est
        // parti sans cliquer.
        etat.timeoutFin = setTimeout(() => avancer(gameState), CONFIG.PLAFOND_REVEIL);

        // 🧪 ET LES BOTS CLIQUENT « SUIVANTE ». Hors production seulement.
        // ⚠️ SANS ÇA, LES BOTS CASSAIENT LE TOUR PAR TOUR qu'ils servaient à
        // éprouver : ils répondaient bien, mais ne passaient jamais à la
        // suite. Le salon attendait donc le filet de 22 s à CHAQUE question,
        // et le joueur lisait « on attend les autres » après avoir cliqué,
        // alors que tout le monde avait répondu. Signalé par Adem le
        // 4 décembre 2026 — ce n'était pas le mode qui était en faute,
        // c'étaient mes bots qui ne jouaient qu'à moitié.
        // Une seconde et demie au plus : assez pour voir le révélé arriver
        // avant qu'ils ne poussent, jamais assez pour qu'on les attende.
        if (process.env.NODE_ENV !== 'production') {
            for (const [pid, e] of etat.joueurs) {
                if (!e.bot || e.master || e.fini || e.parti) continue;
                if (e.tBot) clearTimeout(e.tBot);
                e.tBot = setTimeout(() => { e.tBot = null; pret(gameState, pid); },
                                    600 + Math.random() * 900);
            }
        }
    }

    // Avance à la question suivante. Idempotent : deux joueurs qui cliquent
    // en même temps ne sautent pas une question.
    function avancer(gameState) {
        const etat = gameState.dive;
        if (!etat.active || etat.question) return;
        if (etat.timeoutFin) { clearTimeout(etat.timeoutFin); etat.timeoutFin = null; }
        // Sans fond, la borne n'est plus le réglage mais le catalogue : on
        // s'arrête quand il n'y a plus une seule question à poser.
        const borne = etat.sansFond ? etat.tirage.length : etat.questions;
        if (etat.numero >= borne) terminer(gameState);
        else poser(gameState);
    }

    // Un joueur dit qu'il a fini de lire. Dès que TOUS l'ont dit, on part —
    // en solo, c'est donc immédiat.
    function pret(gameState, playerId) {
        const etat = gameState.dive;
        // En mêlée il n'y a personne à attendre : « prêt » veut dire « à moi
        // la suivante », et elle part pour lui seul.
        if (!enTourParTour(etat)) {
            if (!etat.active || etat.entree) return;
            avancerPour(gameState, playerId);
            return;
        }
        // `entree` : pendant l'ouverture il n'y a pas encore de question, donc
        // rien à passer. Sans ce garde, un « prêt » égaré au démarrage
        // sauterait l'entrée en scène et poserait la question dans le noir.
        if (!etat.active || etat.question || etat.entree) return;
        if (!etat.prets) etat.prets = new Set();
        etat.prets.add(playerId);
        const vivants = joueursActifs(gameState);
        if (!vivants.length || vivants.every(([pid]) => etat.prets.has(pid))) avancer(gameState);
    }

    // ── Le départ d'un joueur ───────────────────────────────────────
    // ⚠️ RIEN NE GÉRAIT ÇA, ET LA MÊLÉE L'A RENDU VISIBLE. En tour par tour,
    // un onglet fermé ne se remarquait pas : la question courait son souffle
    // de toute façon, et le salon avançait au même rythme. En mêlée, chaque
    // plongeur a sa propre chaîne — souffle, puis filet de dix secondes,
    // puis question suivante — et celle d'un absent continuait toute seule
    // jusqu'au bout : les présents attendaient le podium jusqu'à trois
    // minutes et demie derrière un fantôme.
    //
    // Il reste au classement avec son nom et sa dernière profondeur ; il ne
    // retient plus rien. Même contrat que Choice et Codanime, qui ont la
    // même fonction, appelée au même endroit dans `server.js`.
    function quitter(gameState, playerId) {
        const etat = gameState.dive;
        const e = etat.joueurs.get(playerId);
        if (!etat.active || !e || e.parti) return;
        e.parti = true;
        e.aRepondu = false;
        if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }
        e.question = null;
        e.liste = null;

        if (!enTourParTour(etat)) {
            // Sa plongée s'arrête là. S'il était le dernier qu'on attendait,
            // la partie se clôt maintenant au lieu de l'attendre.
            e.fini = true;
            if (joueursActifs(gameState).every(([, j]) => j.fini)) { terminer(gameState); return; }
            armerFinale(gameState);
            annoncerPlongeurs(gameState);
            return;
        }

        // Tour par tour : il pouvait être le dernier qu'on attendait, soit
        // sur la question en cours, soit sur le dévoilement.
        const actifs = joueursActifs(gameState);
        if (etat.question) {
            if (actifs.length && actifs.every(([, j]) => j.aRepondu)) {
                if (etat.timeoutFin) clearTimeout(etat.timeoutFin);
                etat.timeoutFin = setTimeout(() => resoudre(gameState), 30);
            }
            return;
        }
        if (etat.prets && (!actifs.length || actifs.every(([pid]) => etat.prets.has(pid)))) {
            avancer(gameState);
        }
    }

    // ⚠️ EN SANS-FOND, LE CLASSEMENT SE FAIT SUR LE RECORD, pas sur la
    // profondeur du moment. Quelqu'un qui vient de couler est à zéro ; le
    // classer dernier parce qu'il a plongé trop loin serait exactement
    // l'inverse de ce que le mode récompense. Ailleurs les deux sont égaux,
    // puisqu'on ne remonte jamais à la surface d'un coup.
    function classement(gameState) {
        const parRecord = !!gameState.dive.sansFond;
        return joueursVivants(gameState)
            .map(([playerId, e]) => ({
                playerId, username: e.username,
                profondeur: e.profondeur, record: e.record,
                vies: gameState.dive.sansFond ? e.vies : 0,
                // 📊 OU EN EST CHACUN, pour l écran « les autres descendent
                // encore ». `resultats` reçoit une ligne par question
                // RÉSOLUE — c est donc le compte juste, au moment même où la
                // profondeur bouge, et il ne dépend pas de `numero`, qui
                // avance au départ de la question suivante et non à la réponse.
                faites: (e.resultats || []).length,
                fini: !!e.fini,
                // Sorti par le filet ou parti du salon : l écran dit « sorti »
                // plutôt qu un compte figé qu on croirait encore en cours.
                sorti: (!!e.fini && e.raisonFin === 'absent') || !!e.parti,
            }))
            .sort((a, b) => (parRecord ? b.record - a.record : b.profondeur - a.profondeur));
    }

    // ── Fin ─────────────────────────────────────────────────────────
    function terminer(gameState) {
        const etat = gameState.dive;
        if (!etat.active) return;
        etat.active = false;
        // ⚠️ C'EST ICI QUE `inProgress` RETOMBE, ET L'OUBLIER REND « REJOUER »
        // MUET. Le drapeau est posé par `demarrer` (voir le commentaire
        // là-bas) ; il faut donc aussi le lever ici, exactement comme le font
        // Choice, Codanime, Ascension et Collect à leur propre fin. Sans ça
        // `/admin/replay` voit une partie encore en cours et répond 400 : le
        // client pose `hostError`, que l'écran de fin n'affiche pas, et le
        // bouton paraît mort alors que la requête est bien partie. Le salon
        // restait coincé sur sa plongée finie jusqu'à ce que l'hôte le quitte.
        gameState.inProgress = false;
        if (etat.timeoutFin) { clearTimeout(etat.timeoutFin); etat.timeoutFin = null; }
        // ⚠️ ET L'ANNONCE GROUPÉE, qui est un minuteur comme un autre : restée
        // armée, elle diffuse un classement dans une partie finie, par-dessus
        // l'écran de fin.
        if (etat.tPlongeurs) { clearTimeout(etat.tPlongeurs); etat.tPlongeurs = null; }
        // Le compte à rebours final : la partie a pu finir avant lui.
        if (etat.tFinale) { clearTimeout(etat.tFinale); etat.tFinale = null; }
        etat.finaleA = null;
        // Les listes de réponses pèsent plusieurs mégaoctets : on les rend.
        if (etat.listes) etat.listes.clear();
        // ⚠️ ET LES MINUTEURS DE CHAQUE JOUEUR, en mêlée : il y en a un par
        // plongeur, pas un pour le salon. Oubliés, ils réveillent une partie
        // finie quelques secondes plus tard et posent une question à un
        // salon qui n'existe plus.
        for (const [, e] of etat.joueurs) {
            if (e.minuteur) { clearTimeout(e.minuteur); e.minuteur = null; }
            // 🧪 Et celui du bot : il répondrait à une question qui n'existe
            // plus, dans un salon qu'on vient de fermer.
            if (e.tBot) { clearTimeout(e.tBot); e.tBot = null; }
            e.question = null;
            e.liste = null;
        }
        etat.question = null;
        etat.liste = null;

        const table = classement(gameState);
        const gagnant = table[0] || null;

        gameState.winnerScreenData = {
            gameMode: 'dive',
            // Sans fond, ce qu'on affiche est le RECORD : le vainqueur vient
            // peut-être de couler, et sa profondeur du moment vaut zéro.
            winner: gagnant ? {
                username: gagnant.username,
                profondeur: etat.sansFond ? gagnant.record : gagnant.profondeur,
            } : null,
            classement: table,
            decor: etat.decor,
            questions: etat.questions,
            difficulte: etat.difficulte,
            sansFond: !!etat.sansFond,
        };
        diffuser(gameState, 'dive-game-ended', gameState.winnerScreenData);

        // La relecture part joueur par joueur : chacun n'a cité que ses
        // propres réponses, et c'est ça qu'il veut revoir.
        for (const [pid, e] of gameState.dive.joueurs) {
            if (e.master) continue;
            versJoueur(gameState, pid, 'dive-relecture', {
                donnees: e.donnees, resultats: e.resultats, record: e.record,
            });
        }

        // ⚠️ LA SANS-FOND N'EST PAS ENREGISTRÉE, ET DONC NE RAPPORTE RIEN.
        // Décidé avec Adem le 3 décembre 2026 : une partie sans longueur n'a
        // pas de barème comparable aux six autres modes, et l'xp se calcule
        // précisément sur une durée et un nombre de manches. Ne pas
        // l'enregistrer la retire aussi de l'historique — c'est le prix, et
        // il est assumé : on y joue pour le record, qui vit dans le
        // classement de fin, pas pour la fiche.
        if (etat.sansFond) return;
        // ⚠️ `gameState` ET `gagnants`, ET LEUR ABSENCE COÛTAIT DEUX CHOSES.
        // Jusqu'au 4 décembre 2026 cet appel passait un `classement` que
        // `recordFinishedGame` n'accepte pas, et rien d'autre. Donc :
        //   · `reglagesDeLaPartie(undefined)` rendait `null`, et le panneau
        //     n'avait AUCUNE bulle d'info sur une partie de Dive — ni les
        //     réglages, ni même l'hôte. Signalé par Adem, capture à l'appui.
        //   · `crediterXpDeLaPartie` sort sur `!gameState` : personne n'a
        //     jamais touché d'XP ni de rubis sur Dive. Celui-là ne se voyait
        //     pas du tout, et c'est le plus grave des deux.
        // La signature est `{ mode, playersCount, winnerName, duration,
        // gagnants, gameState }` — s'en écarter échoue en silence.
        //
        // ⚠️ `gagnants` EST UNE LISTE DE playerId, jamais de pseudos : deux
        // joueurs peuvent porter le même nom dans un salon, et créditer par
        // le nom paierait les deux. Voir le commentaire du socle.
        recordFinishedGame({
            mode: 'dive',
            playersCount: gameState.initialPlayerCount || table.length,
            winnerName: gagnant ? gagnant.username : null,
            gagnants: gagnant ? [gagnant.playerId] : [],
            duration: etat.demarreA ? Math.round((Date.now() - etat.demarreA) / 1000) : 0,
            ordre: table.map((l) => l.playerId),
            gameState,
        });
    }

    // Ce qu'un joueur qui se reconnecte doit retrouver.
    function etatPour(gameState, playerId) {
        const etat = gameState.dive;
        const moi = etat.joueurs.get(playerId);
        if (!etat.active || !moi) return { enCours: false };
        // En mêlée, « où en est la partie » n'a pas de réponse à l'échelle du
        // salon : la seule qui compte est « où en est CE joueur ».
        const melee = !enTourParTour(etat);
        const numero = melee ? moi.numero : etat.numero;
        const question = melee ? moi.question : etat.question;
        const finA = melee ? moi.finA : etat.finA;
        // ⚠️ CE QUI MANQUAIT ICI SE VOYAIT À CHAQUE F5. La reprise ne rendait
        // que la question et la profondeur : on revenait sans son record,
        // sans la famille de la question, avec « Souffle 7 s » là où le
        // souffle était de 20, et — le pire — devant une carte VIDE si l'on
        // rafraîchissait pendant le dévoilement ou, en mêlée, après avoir
        // fini. Un rafraîchissement doit rendre l'écran qu'on avait, pas un
        // écran approchant.
        //
        // ⚠️ `phase` DIT QUEL ÉCRAN REMONTER, et le client ne le devine plus.
        // Il le déduisait de `texte` : vide voulait dire « pas de question »,
        // ce qui recouvrait trois situations différentes.
        const reveil = melee ? moi.dernierReveil : etat.dernierReveil;
        let phase = 'question';
        if (moi.fini) phase = 'fini';
        else if (!question && reveil) phase = 'reveil';
        else if (!question) phase = 'entree';
        return {
            enCours: true,
            phase,
            numero: numero + 1,
            total: etat.questions,
            // La liste est au cache (`listeDe`) : la reprendre ne coûte rien.
            texte: question ? texteAffiche(question, listeDe(etat, question), melee && moi.nues) : null,
            famille: question ? question.famille : '',
            // Le souffle DE CETTE QUESTION, pas ce qu'il en reste : c'est lui
            // que la bandelette annonce (« Souffle 14 s »), et il se réduit
            // au fil des paliers.
            souffle: souffleDe(etat, numero),
            reste: (question && finA) ? Math.max(0, Math.round((finA - Date.now()) / 1000)) : 0,
            profondeur: moi.profondeur,
            record: moi.record,
            aRepondu: !!moi.aRepondu,
            // Sa réponse posée, pour la remettre en grand à la place du
            // champ. En mêlée elle vit dans `reponse` ; en tour par tour
            // elle est la dernière qu'il ait citée.
            maRep: moi.aRepondu
                ? ((moi.reponse && moi.reponse.nom) || moi.donnees[moi.donnees.length - 1] || '')
                : '',
            donnees: moi.donnees,
            // Qui a déjà posé, pour rallumer les liserés de la flotte après
            // un F5. ⚠️ VIDE EN MÊLÉE, ET CE N'EST PAS UN OUBLI : là-bas
            // chacun est sur sa propre question, « il a répondu » ne veut
            // rien dire à l'échelle du salon, et `dive-poses` n'y part
            // jamais. Une liste non vide y allumerait des bateaux au hasard.
            repondu: enTourParTour(etat)
                ? joueursActifs(gameState).filter(([, e]) => e.aRepondu).map(([id]) => id)
                : [],
            classement: classement(gameState),
            decor: etat.decor,
            tourParTour: enTourParTour(etat),
            sansFond: !!etat.sansFond,
            vies: etat.sansFond ? moi.vies : 0,
            fini: !!moi.fini,
            // 🏁 Le compte à rebours final, s'il court : un F5 doit le rendre.
            finaleReste: etat.finaleA ? Math.max(0, etat.finaleA - Date.now()) : 0,
            finaleTotal: CONFIG.FINALE_MS || 60000,
            // Le dévoilement tel qu'il a été envoyé, renvoyé tel quel. Son
            // `finReveil` est une date absolue : le décompte reprend où il
            // en était, sans qu'on ait à le recalculer.
            reveil: phase === 'reveil' ? reveil : null,
        };
    }

    // ⚠️ `resoudrePour` EST EXPORTÉ POUR LA MÊME RAISON QUE `resoudre` :
    // sans lui, un test devrait laisser expirer un souffle de cinq secondes
    // par question pour éprouver un raté. Le jeu, lui, ne l'appelle jamais
    // de l'extérieur — c'est le minuteur du joueur qui le déclenche.
    return { demarrer, poser, saisir, resoudre, resoudrePour, terminer, classement, etatPour,
             souffleDe, pret, avancer, quitter, prixPalier,
             // 🏁 Pour les suites seulement : c'est le seul chemin vers « il a
             // fini » qui ne demande pas de jouer quinze souffles.
             finirPour };
}

module.exports = { etatNeuf, creerModule };
