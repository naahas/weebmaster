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
// LE VIVIER
// ════════════════════════════════════════════════════════════════════
// 556 personnages, chacun avec son portrait de `rushpic` et ses favoris MAL.
// Voir l'en-tête de `clash-favoris.json` : il dit d'où ils viennent, et
// surtout qui MANQUE et pourquoi.
const FICHIER = path.join(__dirname, 'clash-favoris.json');

let VIVIER = null;

function charger() {
    if (VIVIER) return VIVIER;
    const brut = JSON.parse(fs.readFileSync(FICHIER, 'utf8'));
    // Trié par favoris décroissants une fois pour toutes : le rang d'un
    // personnage dans ce tableau EST sa notoriété, et le tirage s'en sert.
    VIVIER = brut.personnages
        .filter((p) => p && p.img && p.favoris > 0)
        .sort((a, b) => b.favoris - a.favoris);
    return VIVIER;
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
// `Math.pow(hasard, 1.7)` tasse le tirage vers 0 : le premier quart du
// vivier sort environ deux fois plus souvent que le dernier.
function rangPondere(n, hasard) {
    return Math.min(n - 1, Math.floor(Math.pow(hasard(), 1.7) * n));
}

// Le premier des deux : n'importe qui, à la notoriété près.
function tirerPremier(etat, exclus, hasard) {
    const pool = charger();
    for (let essai = 0; essai < 60; essai++) {
        const p = pool[rangPondere(pool.length, hasard)];
        if (p && !exclus.has(p.id)) return p;
    }
    return pool.find((p) => !exclus.has(p.id)) || pool[0];
}

// Le second : il doit être à la bonne distance du premier.
// ⚠️ SI AUCUN CANDIDAT NE TIENT DANS LA BANDE, ON ÉLARGIT PLUTÔT QUE DE
// RENDRE NULL. Aux deux bouts du classement la bande se vide — Lelouch à
// 182 116 n'a personne à 6 % près au-dessus de lui. Un duel un peu plus
// facile vaut mieux qu'une manche qui ne part pas.
function tirerSecond(etat, ref, exclus, serie, hasard) {
    const pool = charger();
    const montee = etat.montee !== false;
    const vise = ecartExige(serie, montee, hasard);
    const haut = bandeHaute(avancement(serie, montee));
    for (const seuil of [vise, vise * 0.7, 1.02, 1.0]) {
        const bons = pool.filter((p) => !exclus.has(p.id)
            && p.favoris !== ref.favoris
            && ecart(p.favoris, ref.favoris) >= seuil
            // ⚠️ UNE BORNE HAUTE, sinon la bande « au moins 1,06 » contient
            // aussi les écarts de 1 à 500, et on retombe sur le duel évident.
            && ecart(p.favoris, ref.favoris) <= seuil * haut);
        if (bons.length) return bons[rangPondere(bons.length, hasard)];
    }
    return pool.find((p) => !exclus.has(p.id) && p.favoris !== ref.favoris) || null;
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
        // Un seul thème en v1 : les favoris MAL. Les tailles et les vues
        // d'openings attendent d'être sourcées.
        theme: 'fans',
        // ⚠️ LA MONTÉE. `true` : plus la série avance, plus les deux scores
        // se rapprochent — c'est ce qui donne un sens au record, les premiers
        // duels se lisent et les vingtièmes se devinent. `false` : l'écart
        // exigé est tiré au hasard à chaque duel, sans ordre ni progression.
        // Appelé « Montée » et pas « Difficulté » : le réglage ne dit pas si
        // c'est dur, il dit si ça DEVIENT dur.
        montee: true,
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
    const c = { id: p.id, nom: p.nom, anime: p.anime, img: p.img };
    if (montrer) c.valeur = p.favoris;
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
        // ⚠️ `vus` NE SERT QU'À NE PAS SE RÉPÉTER TOUT DE SUITE. On ne garde
        // que les derniers : interdire les 300 déjà vus viderait le vivier
        // au bout d'une longue série, et c'est justement là qu'on y tient.
        const exclus = new Set(j.vus.slice(-40));

        if (etat.sousMode === 'reste' && j.gauche && j.serie > 0) {
            // Le gagnant reste : c'est celui des deux qui VAUT le plus, pas
            // celui qu'on a cliqué — on ne garde pas un perdant à l'écran.
            const tenant = j.droite && j.droite.favoris > j.gauche.favoris ? j.droite : j.gauche;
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
        if (charger().length < 20) return { success: false, error: 'Vivier trop maigre.' };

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
        diffuser(gameState, 'clash-game-started', { sousMode: etat.sousMode, theme: etat.theme });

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
        const juste = choisi.favoris >= autre.favoris;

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
        const perdant = j.gauche.favoris < j.droite.favoris ? 'gauche' : 'droite';

        return {
            ok: true, juste, perdant,
            gauche: { id: j.gauche.id, valeur: j.gauche.favoris },
            droite: { id: j.droite.id, valeur: j.droite.favoris },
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

    function terminer(gameState) {
        const etat = gameState.clash;
        if (!etat.active) return;
        etat.active = false;
        gameState.inProgress = false;
        const table = classement(gameState);
        const gagnant = table.length && table[0].record > 0 ? table[0] : null;
        diffuser(gameState, 'clash-fin', { classement: table });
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
            theme: etat.theme,
            duel: duelPublic(j),
            // ⚠️ `attend` dit au client s'il doit rouvrir le duel RÉSOLU ou
            // un duel en attente de clic. Sans lui, un joueur qui recharge
            // pendant l'animation revenait sur deux cartes muettes dont le
            // clic était refusé par le serveur, sans que rien ne l'explique.
            attend: j.attend,
            fini: j.fini,
        };
    }

    function quitter(gameState, playerId) {
        const etat = gameState.clash;
        if (etat && etat.joueurs) delete etat.joueurs[playerId];
    }

    return { demarrer, choisir, suivant, classement, terminer, etatPour, quitter,
             // exposés pour les tests : le tirage est la partie qui mérite
             // d'être éprouvée sans serveur.
             _interne: { charger, tirerPremier, tirerSecond, ecartExige, ecart,
                         bandeHaute, avancement } };
}

module.exports = { etatNeuf, creerModule, charger, FICHIER };
