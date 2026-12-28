// Éprouve le moteur de Dive SANS serveur : pas de socket, pas de salon, pas
// de base. On lui donne un faux `gameState` et de faux `diffuser` /
// `versJoueur`, et on lit ce qu'il en fait.
//
// ⚠️ CE QUE CE FICHIER GARDE, C'EST LE TWIST. Le partage des mètres est la
// seule règle de Dive qu'on ne trouve nulle part ailleurs ; si une de ces
// assertions tombe, le mode redevient un clone.
//
//   npm run test:dive-moteur

const A = require('../anilist-donnees');
const Q = require('../dive-questions');
const diveMoteur = require('../server-dive');

let vert = 0;
let rouge = 0;
function ok(titre, condition, detail) {
    if (condition) { vert++; console.log(`  ✓ ${titre}`); }
    else { rouge++; console.log(`  ✗ ${titre}${detail ? `\n      ${detail}` : ''}`); }
}

const CONFIG = {
    MIN_PLAYERS: 1,
    // ⚠️ L'ÉCHELLE VIENT DU SOCLE, elle n'est plus recopiée ici. Elle a cent
    // crans depuis le 4 décembre 2026 : une copie à huit rendait `undefined`
    // sur tous les paliers au-dessus, donc zéro mètre, donc cinq assertions
    // rouges qui accusaient le moteur d'un défaut du banc d'essai.
    PALIERS: A.PALIERS,
    BONUS_VITESSE: 0.15,
    REMONTEE_PART: 0.12,
    REMONTEE_MIN: 60,
    SOUFFLE_PALIERS: [0, 2, 4, 6, 8, 9, 10],
    // Le plafond, très court ici : les tests ne lisent pas le révélé.
    PLAFOND_REVEIL: 10,
};

// Un salon de laboratoire : on garde tout ce qui est diffusé pour le relire.
// ⚠️ `surcharge` SERT AU PLAFOND DU RÉVÉLÉ. Il vaut 10 ms ici, pour que les
// parties en tour par tour s'enchaînent sans attendre ; mais en mêlée ce
// même plafond fait avancer le joueur TOUT SEUL pendant que le test regarde
// ailleurs, et on ne peut plus distinguer « il a cliqué » de « le filet a
// joué ». Le bloc mêlée se donne donc quelques secondes.
// ⚠️ LE LABORATOIRE EST EN TOUR PAR TOUR PAR DÉFAUT, ET LE SALON RÉEL NON.
// Depuis le 3 décembre 2026 un salon neuf démarre en mêlée ; mais la moitié
// de ce fichier éprouve le tour par tour — la question diffusée au salon, le
// partage des mètres, « tous prêts » — et lit `gs.dive.liste`, qui n'existe
// que là. Basculer le défaut ici aurait transformé ces assertions en tests
// muets d'un autre mode, sans qu'une seule ne rougisse.
// Le vrai défaut est gardé par son propre test, sur `etatNeuf()`.
function salon(joueurs, reglages = {}, surcharge = {}) {
    const emis = [];
    const prives = [];
    // ⚠️ ON GARDE CE QUI PART À L'HISTORIQUE. Il était jeté (`() => {}`), et
    // c'est ce qui a laissé passer le trou du 4 décembre 2026 : l'appel
    // omettait `gameState`, donc le panneau n'avait aucun réglage à montrer
    // et PERSONNE n'a jamais touché d'XP sur Dive. Rien ne le disait, puisque
    // rien ne regardait la charge utile.
    const archives = [];
    const gs = {
        roomCode: 'TEST',
        players: new Map(joueurs.map((j, i) => [`sock${i}`, j])),
        dive: Object.assign(diveMoteur.etatNeuf(), { tourParTour: true }, reglages),
    };
    const mod = diveMoteur.creerModule({
        diffuser: (g, evt, data) => emis.push({ evt, data }),
        versJoueur: (g, pid, evt, data) => prives.push({ pid, evt, data }),
        recordFinishedGame: (x) => archives.push(x),
        CONFIG: Object.assign({}, CONFIG, surcharge),
    });
    return {
        gs, mod, emis, prives, archives,
        dernier: (evt) => [...emis].reverse().find((e) => e.evt === evt),
        // La mêlée parle à UN joueur, pas au salon : ses questions et ses
        // dévoilements passent par `versJoueur`, donc par cette pile-ci.
        dernierPrive: (pid, evt) => [...prives].reverse()
            .find((e) => e.pid === pid && e.evt === evt),
        comptePrive: (pid, evt) => prives.filter((e) => e.pid === pid && e.evt === evt).length,
    };
}

const JOUEURS = [
    { playerId: 'p1', username: 'Adem' },
    { playerId: 'p2', username: 'Marie' },
    { playerId: 'p3', username: 'Tom' },
];

// ⚠️ LA PREMIÈRE QUESTION N'EST PLUS SYNCHRONE. Depuis l'entrée en scène du
// 3 décembre 2026, `demarrer` arme un minuteur et rend la main : le client a
// le temps de lever son voile et de fermer les bulles avant que le souffle
// ne commence à courir. Chaque démarrage de ce fichier doit donc attendre,
// sinon il lit un salon où rien n'a encore été posé. La marge est volontaire
// — un minuteur n'est jamais à la milliseconde.
const ENTREE_MS = 1700, MARGE = 150;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const apresEntree = () => attendre(ENTREE_MS + MARGE);

(async () => {
    console.log('\n🌊 Moteur de Dive\n');
    await A.charger();
    if (!A.estPret()) { console.log('Socle absent.\n'); process.exit(1); }
    Q.construire();

    // ── Démarrage ──
    console.log('— Démarrage —');
    // ⚠️ `tourParTour: true` EXPLICITE depuis le 3 décembre 2026 : la mêlée
    // est devenue le défaut du salon, et tout ce bloc éprouve le tour par
    // tour — question diffusée au salon, partage des mètres, « tous prêts ».
    // Sans ce réglage il testerait silencieusement l'autre mode.
    const { gs, mod, dernier, emis } = salon(JOUEURS, { questions: 5, souffle: 20, tourParTour: true });
    const r = mod.demarrer(gs, JOUEURS);
    ok('la partie démarre', r.success, r.error);
    ok('⚠️ mais un salon NEUF est en mêlée', diveMoteur.etatNeuf().tourParTour === false);
    ok('les trois joueurs sont en jeu', gs.dive.joueurs.size === 3);
    ok('tout le monde part de la surface',
       [...gs.dive.joueurs.values()].every((e) => e.profondeur === 0));
    ok('⚠️ la première question est retenue le temps de l\'entrée en scène',
       !dernier('dive-question'));
    ok('le classement de départ part avec le décor, pour peupler le monde',
       (dernier('dive-game-started').data.classement || []).length === 3);
    await apresEntree();
    const q1 = dernier('dive-question');
    ok('la première question est posée', !!q1 && q1.data.numero === 1, JSON.stringify(q1 && q1.data));
    // ⚠️ AU MOINS TROIS, PAS « PLUS DE DIX » : depuis le 5 décembre 2026 le
    // tirage puise dans tout le catalogue, et « l'équipe Taka » (4 réponses)
    // peut sortir en premier. Trois, c'est le plancher de `jouable`.
    ok('elle annonce son nombre de réponses possibles', q1 && q1.data.possibles >= 3,
       q1 && `${q1.data.possibles}`);

    // ── LE PARTAGE ──
    console.log('\n— ⚠️ Le partage des mètres —');
    const liste = gs.dive.liste;
    // ⚠️ LA PLUS CONNUE QUI N'EST PAS UNE SUGGESTION : depuis le 5 décembre
    // 2026, les deux réponses affichées entre parenthèses ne paient que le
    // premier palier, ce qui fausserait le calcul du partage ci-dessous.
    const sugg = liste._exemplesClefs || new Set();
    // ⚠️ Sous dix réponses il n'y a PAS de suggestions (5 déc. 2026) : la
    // question tirée au hasard peut être courte, on vérifie donc les deux cas.
    ok('les suggestions suivent la taille de la liste',
       liste.length >= 10 ? sugg.size >= 1 : sugg.size === 0, `${liste.length} réponses, ${sugg.size} suggestion(s)`);
    const commune = liste.find((r) => !sugg.has(r.clefs[0]));
    const rare = [...liste].reverse().find((r) => r !== commune && !sugg.has(r.clefs[0]));
    ok('la liste va du plus connu au plus rare',
       commune.palier <= rare.palier, `${commune.palier} → ${rare.palier}`);

    // Deux joueurs donnent LA MÊME réponse, le troisième une autre.
    const v1 = mod.saisir(gs, 'p1', commune.nom);
    const v2 = mod.saisir(gs, 'p2', commune.nom);
    const v3 = mod.saisir(gs, 'p3', rare.nom);
    ok('les trois réponses sont acceptées', v1.ok && v2.ok && v3.ok,
       JSON.stringify([v1, v2, v3]));
    ok('⚠️ répondre deux fois est refusé', !mod.saisir(gs, 'p1', rare.nom).ok);

    // ── ⚠️ QUI A POSÉ, ET PAS SEULEMENT COMBIEN ──
    // Ajouté le 4 décembre 2026, avec le souffle d'air qui s'échappe de la
    // coque du voisin sur l'écran des autres : jusque-là le salon ne savait
    // dire que « trois sur trois », et aucun bateau ne pouvait s'allumer.
    const tousPoses = emis.filter((e) => e.evt === 'dive-poses');
    ok('une annonce par réponse posée', tousPoses.length === 3,
       `${tousPoses.length} annonce(s)`);
    ok('⚠️ chacune ne nomme QUE le nouvel arrivant',
       tousPoses.map((e) => e.data.qui).join(',') === 'p1,p2,p3',
       JSON.stringify(tousPoses.map((e) => e.data)));
    ok('et le compte avance avec elles',
       tousPoses.map((e) => e.data.poses + '/' + e.data.sur).join(' ') === '1/3 2/3 3/3');
    // ⚠️ LA LISTE COMPLÈTE N'EST PAS ICI, ET C'EST VOULU : trente
    // identifiants rediffusés à trente sockets à chaque réponse coûtaient
    // une dizaine de mégaoctets par partie. L'état complet est dans
    // `etatPour`, éprouvé plus bas dans « Revenir après un rafraîchissement ».
    ok('⚠️ et surtout pas la liste entière à chaque fois',
       tousPoses.every((e) => !Array.isArray(e.data.repondu)));
    // ⚠️ LE TEST QUI COMPTE. Un nom de joueur ne divulgue rien, une réponse
    // oui : la recopier PARTAGE les mètres de celui qui l'a trouvée. Si un
    // jour quelqu'un ajoute la réponse à cette charge utile pour s'épargner
    // un aller-retour, c'est cette ligne qui doit l'arrêter.
    ok('⚠️ mais JAMAIS la réponse de qui que ce soit',
       tousPoses.every((e) => !JSON.stringify(e.data).includes(commune.nom)
                           && !JSON.stringify(e.data).includes(rare.nom)));

    mod.resoudre(gs);
    const rev = dernier('dive-reveil');
    ok('le révélé est diffusé', !!rev);
    const ligneCommune = rev.data.lignes.find((l) => l.nom === commune.nom);
    ok('la réponse commune est marquée partagée par 2',
       ligneCommune && ligneCommune.partage === 2, JSON.stringify(ligneCommune));

    const p1 = gs.dive.joueurs.get('p1');
    const p2 = gs.dive.joueurs.get('p2');
    const p3 = gs.dive.joueurs.get('p3');
    const base = CONFIG.PALIERS[commune.palier];
    ok(`⚠️ les deux se partagent : chacun ~${Math.round(base / 2)} m, pas ${base}`,
       p1.profondeur < base && p1.profondeur >= Math.round(base / 2),
       `p1 a ${p1.profondeur} m pour une base de ${base}`);
    ok('et ils touchent la même chose à quelques mètres près',
       Math.abs(p1.profondeur - p2.profondeur) <= 3,
       `${p1.profondeur} vs ${p2.profondeur}`);
    ok('⚠️ celui qui était seul touche tout',
       p3.profondeur >= CONFIG.PALIERS[rare.palier],
       `p3 a ${p3.profondeur} m pour une base de ${CONFIG.PALIERS[rare.palier]}`);

    // ── LE BRÛLAGE ──
    console.log('\n— ⚠️ Le brûlage —');
    ok('les réponses données sont brûlées', gs.dive.brulees.size === 2,
       `${gs.dive.brulees.size} brûlée(s)`);
    // On force la question suivante à être la même liste pour tester le refus.
    gs.dive.liste = liste;
    gs.dive.question = gs.dive.tirage[0];
    gs.dive.finA = Date.now() + 20000;
    // 🔁 LE RÉGLAGE `redites` (7 déc. 2026) : allumé par défaut, une réponse
    // déjà dite repasse. On le vérifie sur un AUTRE joueur, la même réponse
    // donnée à la question d'avant — p1 est gardé pour le refus qui suit.
    ok('🔁 un salon neuf accepte les redites', diveMoteur.etatNeuf().redites === true);
    ok('🔁 la partie retient tout ce qui a été dit', gs.dive.dejaDites.size === 2,
       `${gs.dive.dejaDites.size} dite(s)`);
    gs.dive.redites = true;
    const redite = mod.saisir(gs, 'p2', commune.nom);
    ok('🔁 réglage allumé : la réponse déjà dite est acceptée', redite.ok === true,
       JSON.stringify(redite));
    gs.dive.joueurs.get('p2').aRepondu = false;
    // ⚠️ Éteint, et c'est P3 qui la tente : il ne l'avait JAMAIS donnée.
    // Le refus doit venir de la mémoire de la partie, pas de la sienne.
    gs.dive.redites = false;
    const parUnAutre = mod.saisir(gs, 'p3', commune.nom);
    ok('🔁 réglage éteint : refusée même à qui ne l’avait jamais dite',
       !parUnAutre.ok && parUnAutre.raison === 'brulee', JSON.stringify(parUnAutre));
    const refus = mod.saisir(gs, 'p1', commune.nom);
    ok('une réponse brûlée est refusée', !refus.ok && refus.raison === 'brulee',
       JSON.stringify(refus));
    ok('et le refus dit laquelle, pour que l’écran puisse l’expliquer',
       refus.nom === commune.nom);
    ok('une réponse inexistante est refusée autrement',
       mod.saisir(gs, 'p2', 'zzzqqqxyz').raison === 'inconnue');
    // ⚠️ Depuis le 6 déc. 2026 les brûlées sont À CHACUN : p3 n'a pas donné
    // la commune, il peut la redire à une question suivante — réglage
    // `redites` rallumé, son défaut.
    gs.dive.redites = true;
    ok('⚠️ mais un AUTRE peut redire ce que p1 a dit',
       mod.saisir(gs, 'p3', commune.nom).ok);

    // ── « POUR DESCENDRE PLUS BAS » ──
    // ⚠️ EN MÊLÉE, CE QU'ON LIT ICI UN AUTRE PEUT LE TAPER PLUS TARD sur la
    // même question : « Syrup » proposé à un compte, tapé par un second,
    // 900 m (Adem, 6 déc. 2026). Rien au-dessus de 80 m, jamais — et 40 m
    // dès que la question en a.
    const pd = rev.data.pourDescendre || [];
    const prixDe = (nom) => { const r = liste.find((x) => x.nom === nom); return r ? CONFIG.PALIERS[r.palier] : 0; };
    // Le seuil de 40 m peut retomber à 80 quand les réponses à 40 m sont
    // déjà à l'écran (exemples, « les plus citées ») : on exige 80 au pire.
    ok('⚠️ « pour descendre plus bas » ne propose que des réponses qui ne rapportent presque rien',
       pd.every((n) => prixDe(n) <= 80),
       JSON.stringify(pd.map((n) => n + ' ' + prixDe(n) + ' m')));

    // ── LA REMONTÉE ──
    console.log('\n— La remontée —');
    const avant = p3.profondeur;
    gs.dive.reponses = new Map();
    [...gs.dive.joueurs.values()].forEach((e) => { e.aRepondu = false; });
    mod.resoudre(gs);
    ok('qui ne répond pas remonte', p3.profondeur < avant, `${avant} → ${p3.profondeur}`);
    ok('mais jamais au-dessus de la surface',
       [...gs.dive.joueurs.values()].every((e) => e.profondeur >= 0));
    // ⚠️ BORNÉ PAR LA PROFONDEUR, comme dans le moteur : un joueur à 30 m ne
    // remonte pas de 60. Le cas arrive dès que la question tirée a une réponse
    // « rare » peu profonde — ce test échouait alors au hasard.
    const attendu = Math.min(avant, Math.max(CONFIG.REMONTEE_MIN, Math.round(avant * CONFIG.REMONTEE_PART)));
    ok(`la remontée vaut le plancher ou 12 % (${attendu} m)`,
       Math.abs((avant - p3.profondeur) - attendu) <= 1,
       `perdu ${avant - p3.profondeur}`);

    // ── Le souffle se resserre ──
    console.log('\n— Le souffle —');
    const etat20 = Object.assign(diveMoteur.etatNeuf(), { souffle: 20 });
    const s0 = mod.souffleDe(etat20, 0);
    const s3 = mod.souffleDe(etat20, 3);
    const s9 = mod.souffleDe(etat20, 9);
    ok(`il se réduit : ${s0} → ${s3} → ${s9}`, s0 > s3 && s3 > s9);
    ok('et ne descend jamais sous 8 s', s9 >= 8, `${s9} s`);
    // ⚠️ LE DÉPART EST À 30, monté de 20 le 3 décembre 2026 — en deux fois,
    // Adem ayant rejoué entre les deux et trouvé 25 encore trop serré.
    const neuf = diveMoteur.etatNeuf();
    ok('⚠️ un salon neuf part à 20 s', neuf.souffle === 20, `${neuf.souffle} s`);
    ok('et la première question l’a en entier',
       mod.souffleDe(neuf, 0) === 20, `${mod.souffleDe(neuf, 0)} s`);

    // ── Fin de partie ──
    console.log('\n— Fin —');
    // Tour par tour explicite : ce bloc lit `gs.dive.liste`, qui n'existe
    // qu'en tour par tour — en mêlée chaque joueur a la sienne.
    const fin = salon(JOUEURS, { questions: 1, tourParTour: true });
    fin.mod.demarrer(fin.gs, JOUEURS);
    await apresEntree();
    fin.mod.saisir(fin.gs, 'p1', fin.gs.dive.liste[0].nom);
    fin.mod.resoudre(fin.gs);
    fin.gs.dive.numero = 1;
    fin.mod.terminer(fin.gs);
    const fini = fin.dernier('dive-game-ended');
    ok('la fin est diffusée', !!fini);
    ok('le classement est trié par profondeur',
       fini && fini.data.classement.every((j, i, t) => !i || t[i - 1].profondeur >= j.profondeur));
    ok('le vainqueur est le plus profond',
       fini && fini.data.winner && fini.data.winner.username === fini.data.classement[0].username);
    ok('chaque joueur reçoit sa relecture',
       fin.prives.filter((p) => p.evt === 'dive-relecture').length === 3,
       `${fin.prives.filter((p) => p.evt === 'dive-relecture').length} envoi(s)`);
    ok('la partie est bien close', fin.gs.dive.active === false);

    // ── ⚠️ CE QUI PART À L'HISTORIQUE ──
    // Posé le 4 décembre 2026, après deux trous restés invisibles des
    // semaines. L'appel passait un `classement` que `recordFinishedGame`
    // n'accepte pas, et RIEN d'autre : ni `gameState`, ni `gagnants`.
    // Conséquences, aucune bruyante :
    //   · `reglagesDeLaPartie(undefined)` rend `null`, donc le panneau
    //     n'avait pas une ligne d'info sur une partie de Dive ;
    //   · `crediterXpDeLaPartie` sort sur `!gameState`, donc personne n'a
    //     jamais gagné un point d'XP ni un rubis sur ce mode.
    // Le banc jetait l'appel (`() => {}`), et c'est ce qui a permis au trou
    // de vivre. Il le garde maintenant, et ces trois lignes le gardent.
    const arch = fin.archives[fin.archives.length - 1];
    ok('⚠️ la partie part bien à l’historique', !!arch);
    ok('⚠️ avec le `gameState` — sans lui, aucun réglage et aucun XP',
       !!(arch && arch.gameState), JSON.stringify(arch && Object.keys(arch)));
    ok('⚠️ et les gagnants par playerId, jamais par pseudo',
       !!(arch && Array.isArray(arch.gagnants)
          && (!arch.winnerName || arch.gagnants.length === 1)),
       JSON.stringify(arch && arch.gagnants));
    ok('le mode et la durée sont renseignés',
       !!(arch && arch.mode === 'dive' && typeof arch.duration === 'number'));

    // ── ⚠️ Le salon se souvient de ce qu'il a déjà posé ──
    // Adem, le 4 décembre 2026, après une soirée avec de vrais joueurs :
    // « les questions revenaient déjà en 3/4 parties ». `tirer` savait
    // exclure depuis toujours et personne ne s'en servait — chaque partie
    // repartait du catalogue entier.
    console.log('\n— ⚠️ Deux parties d’affilée dans le même salon —');
    const suite = salon(JOUEURS, { questions: 10, tourParTour: true });
    suite.mod.demarrer(suite.gs, JOUEURS);
    const p1q = [...suite.gs.dive.tirage.map((q) => q.id)];
    suite.gs.dive.numero = 10;
    suite.mod.terminer(suite.gs);
    suite.mod.demarrer(suite.gs, JOUEURS);
    const p2q = suite.gs.dive.tirage.map((q) => q.id);
    const communes = p2q.filter((id) => p1q.includes(id));
    ok('la deuxième partie ne repose AUCUNE question de la première',
       communes.length === 0, `${communes.length} en commun : ${communes.slice(0, 3).join(', ')}`);
    ok('et elle en sert bien dix', p2q.length === 10, `${p2q.length}`);
    // La mémoire suit le JOUEUR d'un salon à l'autre (28 déc. 2026).
    {
        let revues = 0; const deja = new Set();
        const gens = [{ playerId: 'fidele', username: 'Fidele' }];
        for (let s = 0; s < 6; s++) {
            const t = salon(gens, { questions: 10, tourParTour: true });
            t.mod.demarrer(t.gs, gens);
            for (let k = 0; k < 10; k++) {
                t.gs.dive.numero = k; t.mod.poser(t.gs);
                const id = t.gs.dive.question.id;
                if (deja.has(id)) revues++;
                deja.add(id);
            }
            t.mod.terminer(t.gs);
        }
        ok('⚠️ six salons neufs d’affilée : le même joueur ne revoit presque rien', revues <= 6, `${revues} sur 60`);
    }
    // ⚠️ LE FILET : au bout de quelques parties le vivier s'épuise, et un
    // salon qui refuserait de lancer la septième partie de la soirée serait
    // pire que des répétitions. On repart alors du catalogue entier.
    let parties = 2;
    let derniere = null;
    for (let i = 0; i < 40; i++) {
        suite.gs.dive.numero = 10;
        suite.mod.terminer(suite.gs);
        const r = suite.mod.demarrer(suite.gs, JOUEURS);
        if (!r.success) { derniere = r.error; break; }
        parties++;
    }
    ok('⚠️ et le salon ne se bloque JAMAIS, même après quarante parties',
       parties >= 40, `${parties} parties, puis « ${derniere} »`);

    // ── L'enchaînement, demandé le 2 décembre 2026 ──
    console.log('\n— ⚠️ L’enchaînement (« faut que tout s’enchaîne vite ») —');
    const rapide = salon(JOUEURS, { questions: 4 });
    rapide.mod.demarrer(rapide.gs, JOUEURS);
    await apresEntree();
    ['p1', 'p2', 'p3'].forEach((p) => rapide.mod.saisir(rapide.gs, p, rapide.gs.dive.liste[0].nom));
    rapide.mod.resoudre(rapide.gs);
    const rev2 = rapide.dernier('dive-reveil');
    ok('le révélé porte « les plus citées »',
       rev2 && Array.isArray(rev2.data.plusCitees) && rev2.data.plusCitees.length > 0);
    ok('et « pour descendre plus bas »',
       rev2 && Array.isArray(rev2.data.pourDescendre));
    ok('chaque ligne porte les favoris, pour expliquer le palier',
       rev2 && rev2.data.lignes.every((l) => typeof l.poids === 'number'));
    ok('et les ids, pour que chacun retrouve sa réponse',
       rev2 && rev2.data.lignes.every((l) => Array.isArray(l.ids) && l.ids.length));

    const avant2 = rapide.gs.dive.numero;
    rapide.mod.pret(rapide.gs, 'p1');
    ok('⚠️ un seul joueur prêt sur trois n’avance pas',
       rapide.gs.dive.numero === avant2);
    rapide.mod.pret(rapide.gs, 'p2');
    rapide.mod.pret(rapide.gs, 'p3');
    ok('⚠️ tous prêts : la question suivante part aussitôt',
       rapide.gs.dive.numero === avant2 && !!rapide.gs.dive.question,
       `numero ${rapide.gs.dive.numero}, question ${!!rapide.gs.dive.question}`);

    // En solo, « tous prêts » veut dire « lui », donc c'est immédiat.
    const solo = salon([JOUEURS[0]], { questions: 3 });
    solo.mod.demarrer(solo.gs, [JOUEURS[0]]);
    await apresEntree();
    solo.mod.saisir(solo.gs, 'p1', solo.gs.dive.liste[0].nom);
    solo.mod.resoudre(solo.gs);
    const q1solo = solo.gs.dive.numero;
    solo.mod.pret(solo.gs, 'p1');
    ok('⚠️ en solo, un seul clic suffit à enchaîner',
       !!solo.gs.dive.question && solo.gs.dive.numero === q1solo);

    // ── 🌀 LA MÊLÉE, demandée le 3 décembre 2026 ──
    // Ce que ce bloc garde : chacun sa manche, personne ne vole une réponse
    // à personne, et la partie ne se clôt qu'au dernier remonté.
    console.log('\n— 🌀 La mêlée (chacun à son rythme) —');
    const M = salon(JOUEURS, { questions: 2, tourParTour: false }, { PLAFOND_REVEIL: 4000 });
    M.mod.demarrer(M.gs, JOUEURS);
    await apresEntree();

    const e1 = M.gs.dive.joueurs.get('p1');
    const e2 = M.gs.dive.joueurs.get('p2');
    ok('chacun reçoit SA question, en privé', !!M.dernierPrive('p1', 'dive-question')
       && !!M.dernierPrive('p2', 'dive-question'));
    ok('⚠️ et le salon n’en diffuse aucune', !M.dernier('dive-question'));
    ok('même tirage pour tous', e1.question && e2.question
       && e1.question.texte === e2.question.texte);

    const rep = e1.liste[e1.liste.length - 1];     // une réponse rare
    ok('p1 répond', M.mod.saisir(M.gs, 'p1', rep.nom).ok);
    await attendre(90);                            // la résolution part à 30 ms
    ok('p1 est résolu seul, en privé', !!M.dernierPrive('p1', 'dive-reveil'));
    ok('⚠️ p2 n’a rien reçu : il est encore sur sa question',
       !M.dernierPrive('p2', 'dive-reveil') && e2.numero === 0 && !!e2.question);
    ok('p1 a descendu', e1.profondeur > 0, `${e1.profondeur} m`);
    // ⚠️ L'ANNONCE EST GROUPÉE SUR 200 ms depuis le 3 décembre 2026 : à
    // cinquante joueurs, une diffusion par réponse coûtait quarante-sept
    // mégaoctets par partie. Elle part donc un peu plus tard — d'où cette
    // attente, qui est la mesure du groupage et non une tolérance.
    ok('⚠️ rien n’est encore parti : l’annonce est groupée',
       !M.dernier('dive-plongeurs'));
    await attendre(260);
    ok('le salon apprend la nouvelle profondeur, pour les bateaux',
       !!M.dernier('dive-plongeurs'));
    ok('⚠️ sa ligne n’est PAS partagée',
       M.dernierPrive('p1', 'dive-reveil').data.lignes[0].partage === 1);

    ok('⚠️ p2 peut donner la MÊME réponse — elle n’est brûlée que pour p1',
       M.mod.saisir(M.gs, 'p2', rep.nom).ok);
    await attendre(90);
    // ⚠️ PAS « AUTANT », MAIS « PRESQUE ». Le bonus de vitesse vaut jusqu'à
    // 15 % du souffle restant : p2 a répondu une fraction de seconde après
    // p1, il touche donc un mètre de moins. Exiger l'égalité stricte faisait
    // échouer le test sur 1952 contre 1953.
    ok('et il touche le même palier, au bonus de vitesse près',
       Math.abs(e2.profondeur - e1.profondeur) <= e1.profondeur * 0.16,
       `${e2.profondeur} vs ${e1.profondeur}`);

    M.mod.pret(M.gs, 'p1');
    ok('⚠️ « suivante » n’avance que celui qui clique',
       e1.numero === 1 && !!e1.question && e2.numero === 0);
    ok('p1 ne peut pas se répéter', !M.mod.saisir(M.gs, 'p1', rep.nom).ok);

    // p1 finit ses deux questions ; la partie ne doit PAS se clore.
    M.mod.saisir(M.gs, 'p1', e1.liste[e1.liste.length - 1].nom);
    await attendre(90);
    M.mod.pret(M.gs, 'p1');
    ok('⚠️ le premier arrivé attend, la partie continue',
       e1.fini === true && M.gs.dive.active === true && !M.dernier('dive-game-ended'));
    ok('et on le lui dit', !!M.dernierPrive('p1', 'dive-attente-fin'));

    // p2 et p3 terminent à leur tour.
    for (const pid of ['p2', 'p3']) {
        const e = M.gs.dive.joueurs.get(pid);
        while (!e.fini) {
            if (e.question) {
                M.mod.saisir(M.gs, pid, e.liste[0].nom);
                await attendre(90);
            }
            M.mod.pret(M.gs, pid);
            await attendre(10);
        }
    }
    ok('⚠️ la partie se clôt quand le DERNIER a fini', !!M.dernier('dive-game-ended'));
    ok('et le classement porte les trois',
       M.dernier('dive-game-ended').data.classement.length === 3);

    // ── 🚪 Le départ d'un joueur ──
    // Ce que ce bloc garde : un onglet fermé ne retient plus personne, mais
    // garde sa place au classement.
    console.log('\n— 🚪 Quand quelqu’un s’en va —');

    // Mêlée : le parti ne bloque pas le podium.
    const Q1 = salon(JOUEURS, { questions: 1, tourParTour: false }, { PLAFOND_REVEIL: 4000 });
    Q1.mod.demarrer(Q1.gs, JOUEURS);
    await apresEntree();
    Q1.mod.quitter(Q1.gs, 'p3');
    ok('mêlée : le parti est rangé comme fini', Q1.gs.dive.joueurs.get('p3').fini === true);
    ok('⚠️ mais la partie continue pour les autres',
       Q1.gs.dive.active === true && !Q1.dernier('dive-game-ended'));
    ok('et son minuteur est éteint', Q1.gs.dive.joueurs.get('p3').minuteur === null);
    for (const pid of ['p1', 'p2']) {
        const e = Q1.gs.dive.joueurs.get(pid);
        Q1.mod.saisir(Q1.gs, pid, e.liste[0].nom);
        await attendre(90);
        Q1.mod.pret(Q1.gs, pid);
        await attendre(10);
    }
    ok('⚠️ le podium ne l’attend pas', !!Q1.dernier('dive-game-ended'));
    ok('et il y garde sa place',
       Q1.dernier('dive-game-ended').data.classement.some((j) => j.playerId === 'p3'));

    // Mêlée : le dernier présent s'en va → la partie se clôt.
    const Q2 = salon([JOUEURS[0]], { questions: 3, tourParTour: false }, { PLAFOND_REVEIL: 4000 });
    Q2.mod.demarrer(Q2.gs, [JOUEURS[0]]);
    await apresEntree();
    Q2.mod.quitter(Q2.gs, 'p1');
    ok('⚠️ le dernier parti clôt la partie', !!Q2.dernier('dive-game-ended'));

    // Tour par tour : il ne fait plus attendre la question en cours.
    const Q3 = salon(JOUEURS, { questions: 2 });
    Q3.mod.demarrer(Q3.gs, JOUEURS);
    await apresEntree();
    Q3.mod.saisir(Q3.gs, 'p1', Q3.gs.dive.liste[0].nom);
    Q3.mod.saisir(Q3.gs, 'p2', Q3.gs.dive.liste[1].nom);
    ok('tour par tour : deux sur trois ne suffisent pas', !Q3.dernier('dive-reveil'));
    Q3.gs.dive.joueurs.get('p3').profondeur = 500;   // il avait déjà descendu
    Q3.mod.quitter(Q3.gs, 'p3');
    await attendre(90);
    ok('⚠️ le troisième part : on résout sans attendre son souffle',
       !!Q3.dernier('dive-reveil'));
    ok('⚠️ et il ne remonte pas en son absence',
       Q3.gs.dive.joueurs.get('p3').profondeur === 500,
       `${Q3.gs.dive.joueurs.get('p3').profondeur} m`);

    // ── ↻ La reprise après un rafraîchissement ──
    // Ce que ce bloc garde : un F5 rend l'écran qu'on avait. Il en manquait
    // la moitié — le record, la famille, le souffle annoncé, la réponse
    // posée — et deux écrans entiers : le dévoilement et la plongée finie.
    console.log('\n— ↻ Revenir après un rafraîchissement —');
    // Plafond long : avec les 10 ms du reste du fichier, le dévoilement
    // serait déjà passé quand on vient le relire.
    const R = salon(JOUEURS, { questions: 2 }, { PLAFOND_REVEIL: 4000 });
    R.mod.demarrer(R.gs, JOUEURS);
    const r0 = R.mod.etatPour(R.gs, 'p1');
    ok('pendant l’ouverture : phase « entree », aucune question à montrer',
       r0.phase === 'entree' && !r0.texte);
    await apresEntree();
    const r1 = R.mod.etatPour(R.gs, 'p1');
    ok('pendant la question : l’énoncé, la famille, le souffle annoncé et le reste',
       r1.phase === 'question' && !!r1.texte && !!r1.famille
       && r1.souffle === 20 && r1.reste > 0,
       JSON.stringify({ phase: r1.phase, famille: r1.famille, souffle: r1.souffle, reste: r1.reste }));
    ok('et le rythme du salon', r1.tourParTour === true);

    R.mod.saisir(R.gs, 'p1', R.gs.dive.liste[0].nom);
    const r2 = R.mod.etatPour(R.gs, 'p1');
    ok('⚠️ sa réponse posée revient avec lui', r2.aRepondu === true && !!r2.maRep, r2.maRep);
    // ⚠️ ET LA FLOTTE AVEC. C'est ICI qu'est l'état complet de « qui a
    // posé » : pendant la question le salon n'annonce que le nouvel
    // arrivant, donc sans cette liste un onglet rafraîchi reviendrait devant
    // une flotte entièrement éteinte jusqu'à la question suivante.
    ok('⚠️ et les liserés de ceux qui ont déjà posé',
       Array.isArray(r2.repondu) && r2.repondu.length === 1 && r2.repondu[0] === 'p1',
       JSON.stringify(r2.repondu));

    R.mod.saisir(R.gs, 'p2', R.gs.dive.liste[1].nom);
    R.mod.saisir(R.gs, 'p3', R.gs.dive.liste[2].nom);
    await attendre(90);
    const r3 = R.mod.etatPour(R.gs, 'p1');
    ok('⚠️ pendant le dévoilement : l’écran entier, pas une carte vide',
       r3.phase === 'reveil' && !!r3.reveil && r3.reveil.lignes.length > 0,
       r3.phase);
    ok('et son décompte reprend où il en était',
       !!r3.reveil && r3.reveil.finReveil > Date.now());
    ok('le record aussi revient',
       r3.record === R.gs.dive.joueurs.get('p1').record && r3.record > 0, `${r3.record} m`);

    const RM = salon(JOUEURS.slice(0, 2), { questions: 1, tourParTour: false },
                     { PLAFOND_REVEIL: 4000 });
    RM.mod.demarrer(RM.gs, JOUEURS.slice(0, 2));
    await apresEntree();
    const em = RM.gs.dive.joueurs.get('p1');
    RM.mod.saisir(RM.gs, 'p1', em.liste[0].nom);
    await attendre(90);
    RM.mod.pret(RM.gs, 'p1');
    const r4 = RM.mod.etatPour(RM.gs, 'p1');
    ok('⚠️ mêlée, plongée finie : phase « fini », et le rythme suit',
       r4.phase === 'fini' && r4.fini === true && r4.tourParTour === false, r4.phase);
    // ⚠️ VIDE EN MÊLÉE, ET CE N'EST PAS UN OUBLI : chacun y est sur sa
    // propre question, donc « il a répondu » ne veut rien dire à l'échelle
    // du salon. Une liste non vide allumerait des bateaux au hasard.
    ok('⚠️ et aucun liseré allumé : la mêlée n’a pas de manche commune',
       Array.isArray(r4.repondu) && r4.repondu.length === 0,
       JSON.stringify(r4.repondu));

    // ── 🚪 Le filet contre l'absence, en mêlée ──
    // ⚠️ CE QUE CE BLOC GARDE : en mêlée personne n'attend personne, donc
    // rien n'arrêtait un plongeur parti se faire un café. En sans fond sa
    // partie tournait indéfiniment et le salon ne pouvait plus finir.
    // Trois questions SANS LA MOINDRE FRAPPE et sa plongée s'arrête ; se
    // tromper, en revanche, c'est jouer.
    console.log('\n— 🚪 Le plongeur qui s’absente —');
    const AB = salon([JOUEURS[0]], { sansFond: true, souffle: 25 },
                     { PLAFOND_REVEIL: 10 });
    AB.mod.demarrer(AB.gs, [JOUEURS[0]]);
    await apresEntree();
    const ab = AB.gs.dive.joueurs.get('p1');

    // Trois résolutions sans rien taper : on force l'échéance plutôt que
    // d'attendre soixante-quinze secondes.
    for (let i = 0; i < 3 && !ab.fini; i++) {
        AB.mod.resoudrePour(AB.gs, 'p1');
        await attendre(40);
    }
    ok('⚠️ trois silences et la plongée s’arrête', ab.fini === true,
       `muettes=${ab.muettes} fini=${ab.fini}`);
    ok('et il sait pourquoi', ab.raisonFin === 'absent', String(ab.raisonFin));
    ok('le joueur est prévenu',
       (AB.dernierPrive('p1', 'dive-attente-fin') || { data: {} }).data.raison === 'absent');

    // Se tromper n'est pas s'absenter : une frappe refusée remet le compteur
    // à zéro, parce qu'elle prouve qu'il y a quelqu'un.
    const AB2 = salon([JOUEURS[0]], { sansFond: true, souffle: 25 }, { PLAFOND_REVEIL: 10 });
    AB2.mod.demarrer(AB2.gs, [JOUEURS[0]]);
    await apresEntree();
    const ab2 = AB2.gs.dive.joueurs.get('p1');
    for (let i = 0; i < 5 && !ab2.fini; i++) {
        AB2.mod.saisir(AB2.gs, 'p1', 'zzzzzzzzzzz-nexiste-pas');   // refusée
        AB2.mod.resoudrePour(AB2.gs, 'p1');
        await attendre(40);
    }
    ok('⚠️ mais cinq mauvaises réponses ne sortent personne', ab2.fini !== true,
       `muettes=${ab2.muettes} fini=${ab2.fini}`);

    // ⚠️ Depuis le 6 déc. 2026 le filet ne vaut QU'EN SANS FOND : en partie
    // bornée, l'absent continue de plonger (le dévoilement passe seul).
    const AB3 = salon([JOUEURS[0]], { sansFond: false, tourParTour: false, questions: 10, souffle: 25 }, { PLAFOND_REVEIL: 10 });
    AB3.mod.demarrer(AB3.gs, [JOUEURS[0]]);
    await apresEntree();
    const ab3 = AB3.gs.dive.joueurs.get('p1');
    for (let i = 0; i < 4 && !ab3.fini; i++) {
        AB3.mod.resoudrePour(AB3.gs, 'p1');
        await attendre(40);
    }
    ok('⚠️ en partie bornée, quatre silences ne sortent personne', ab3.fini !== true,
       `muettes=${ab3.muettes} fini=${ab3.fini} numero=${ab3.numero}`);
    ok('et le dévoilement passe tout seul à la question suivante', ab3.numero >= 3 && !!ab3.question,
       `numero=${ab3.numero}`);
    AB3.mod.terminer && AB3.mod.terminer(AB3.gs);

    // ── 🕳️ La plongée sans fond ──
    // Ce que ce bloc garde : pas de dernière question, deux vies, et le
    // retour à la surface au deuxième raté — c'est toute la règle.
    console.log('\n— 🕳️ La plongée sans fond —');
    const SF = salon([JOUEURS[0]], { sansFond: true, questions: 5 }, { PLAFOND_REVEIL: 4000 });
    SF.mod.demarrer(SF.gs, [JOUEURS[0]]);
    await apresEntree();
    const sf = SF.gs.dive.joueurs.get('p1');
    ok('le tirage prend tout le catalogue, pas le réglage',
       SF.gs.dive.tirage.length > 50, `${SF.gs.dive.tirage.length} questions`);
    ok('on part avec deux vies', sf.vies === 2);
    // ⚠️ LA SANS-FOND EST TOUJOURS UNE MÊLÉE, même si le salon est réglé en
    // tour par tour : attendre les autres n'a pas de sens quand personne n'a
    // de dernière question. Ses questions partent donc en privé.
    ok('⚠️ elle force la mêlée, quel que soit le réglage du salon',
       SF.gs.dive.tourParTour === true && !!SF.dernierPrive('p1', 'dive-question')
       && !SF.dernier('dive-question'));
    ok('la bandelette n’annonce aucun total',
       SF.dernierPrive('p1', 'dive-question').data.total === 0);

    // Le souffle se resserre d'une seconde par question, plancher à 5.
    // ⚠️ Le départ est à 30 depuis le 3 décembre 2026 : la première question
    // l'a en entier (`numero` part de zéro), la 25ᵉ touche le plancher.
    ok('le souffle perd une seconde par question',
       SF.mod.souffleDe(SF.gs.dive, 0) === 20 && SF.mod.souffleDe(SF.gs.dive, 5) === 15);
    ok('⚠️ et descend jusqu’à cinq, pas huit',
       SF.mod.souffleDe(SF.gs.dive, 25) === 5 && SF.mod.souffleDe(SF.gs.dive, 99) === 5);

    // Une bonne réponse pour descendre, puis deux ratés. En mêlée, la
    // question et sa liste sont celles du JOUEUR.
    SF.mod.saisir(SF.gs, 'p1', sf.liste[sf.liste.length - 1].nom);
    await attendre(90);
    const atteint = sf.profondeur;
    ok('on descend normalement', atteint > 0, `${atteint} m`);

    // ⚠️ IL FAUT POSER LA QUESTION SUIVANTE AVANT DE LA RATER : la
    // résolution rend la main tout de suite s'il n'y a pas de question en
    // cours, et deux appels d'affilée ne feraient donc rien du tout.
    SF.mod.pret(SF.gs, 'p1');
    SF.mod.resoudrePour(SF.gs, 'p1');     // personne n'a répondu : premier raté
    ok('⚠️ un raté coûte une vie, pas des mètres',
       sf.vies === 1 && sf.profondeur === atteint, `${sf.vies} vie(s), ${sf.profondeur} m`);

    SF.mod.pret(SF.gs, 'p1');
    SF.mod.resoudrePour(SF.gs, 'p1');     // deuxième raté : on coule
    ok('⚠️ au deuxième on remonte TOUT en haut', sf.profondeur === 0);
    ok('et on repart avec deux vies', sf.vies === 2);
    ok('le record garde ce qu’on avait atteint', sf.record === atteint, `${sf.record} m`);
    ok('le naufrage est annoncé',
       (SF.dernierPrive('p1', 'dive-reveil').data.coules || []).includes('p1'));

    // La partie ne se termine pas toute seule : il faut l'hôte.
    ok('⚠️ rien ne l’a terminée', SF.gs.dive.active === true && !SF.dernier('dive-game-ended'));
    SF.mod.terminer(SF.gs);
    const finSF = SF.dernier('dive-game-ended');
    ok('l’hôte la termine, et le podium se lit sur le record',
       !!finSF && finSF.data.sansFond === true
       && finSF.data.winner.profondeur === atteint, JSON.stringify(finSF && finSF.data.winner));

    // ── ⚠️ Une suggestion ne paie que le minimum ──
    // Ajouté le 5 décembre 2026 : « Hell's Angels » affiché entre parenthèses
    // sur une question volley valait 488 m. Recopier ne doit pas faire plonger.
    console.log('\n— ⚠️ Les suggestions —');
    const SG = salon([JOUEURS[0]], { sansFond: true }, { PLAFOND_REVEIL: 4000 });
    SG.mod.demarrer(SG.gs, [JOUEURS[0]]);
    await apresEntree();
    const sg = SG.gs.dive.joueurs.get('p1');
    const qSg = SG.dernierPrive('p1', 'dive-question');
    const aDesSugg = /class="dive-ex">\(.+\)<\/span>$/.test((qSg && qSg.data.texte) || '');
    if (sg.liste.length < 10) {
        // ⚠️ Liste courte : PAS de parenthèses — deux suggestions sur quatre
        // réponses livraient la moitié de la question (« l'équipe Taka »).
        ok('⚠️ sous dix réponses, l’énoncé n’a pas de suggestions', !aDesSugg, qSg && qSg.data.texte);
    } else {
        ok('l’énoncé porte ses deux suggestions entre parenthèses', aDesSugg, qSg && qSg.data.texte);
        const exemple = sg.liste.find((r) => sg.liste._exemplesClefs.has(r.clefs[0]));
        SG.mod.saisir(SG.gs, 'p1', exemple.nom);
        await attendre(90);
        const plafondSg = CONFIG.PALIERS[1] * (1 + CONFIG.BONUS_VITESSE);
        ok(`⚠️ recopier une suggestion rapporte au plus ${Math.round(plafondSg)} m`,
           sg.profondeur > 0 && sg.profondeur <= plafondSg + 1,
           `${exemple.nom} (palier ${exemple.palier}) → ${sg.profondeur} m`);
    }

    // ── 🧪 La réponse de test ──
    // ⚠️ CE BLOC EST LÀ POUR LA PRODUCTION, pas pour la triche : ce qui
    // compte, c'est la dernière assertion. Le reste décrit juste l'outil.
    console.log('\n— 🧪 La réponse de test —');
    const TR = salon([JOUEURS[0]], { sansFond: true }, { PLAFOND_REVEIL: 4000 });
    TR.mod.demarrer(TR.gs, [JOUEURS[0]]);
    await apresEntree();
    const tr = TR.gs.dive.joueurs.get('p1');
    const verdictTriche = TR.mod.saisir(TR.gs, 'p1', 'plouf');
    await attendre(90);
    ok('« plouf » répond juste à n’importe quelle question', verdictTriche.ok === true);
    ok('et vaut 1500 m pile, sans bonus de vitesse',
       tr.profondeur === 1500, `${tr.profondeur} m`);

    // Deux fois de suite : rien ne l'a brûlée.
    TR.mod.pret(TR.gs, 'p1');
    TR.mod.saisir(TR.gs, 'p1', 'PLOUF ');
    await attendre(90);
    ok('⚠️ elle ne se brûle pas, on peut l’enchaîner',
       tr.profondeur === 3000, `${tr.profondeur} m`);

    // ⚠️ LA SEULE ASSERTION QUI PROTÈGE QUELQUE CHOSE. Si elle tombe, la
    // triche est jouable sur shonenmaster.com.
    const envAvant = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    TR.mod.pret(TR.gs, 'p1');
    const prod = TR.mod.saisir(TR.gs, 'p1', 'plouf');
    if (envAvant === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = envAvant;
    ok('⚠️ ET ELLE N’EXISTE PAS EN PRODUCTION',
       prod.ok === false && prod.raison === 'inconnue', JSON.stringify(prod));

    // ── 📜 LE BONUS DES LISTES EXHAUSTIVES (12 déc. 2026) ──
    // ⚠️ Le CONFIG de ce banc n'a pas `BONUS_LISTE` : toutes les assertions
    // au-dessus jouent donc le barème commun. Celles-ci posent le bonus.
    console.log('\n— 📜 Le bonus des listes exhaustives —');
    const BL = salon([JOUEURS[0]], {}, { BONUS_LISTE: { seuil: 40, plus: 350, facteur: 1.5 } });
    const px = BL.mod.prixPalier;
    ok('Saonel (cran 60) : 585 m au barème commun', px(60, false) === 585, `${px(60, false)}`);
    ok('⚠️ et 1 230 m dans une liste exhaustive', px(60, true) === 1230, `${px(60, true)}`);
    ok('sous le seuil rien ne bouge (cran 1 et 39)',
       px(1, true) === 25 && px(39, true) === CONFIG.PALIERS[39], `${px(1, true)} / ${px(39, true)}`);
    ok('le seuil lui-même est boosté (cran 40 : 650 m)', px(40, true) === 650, `${px(40, true)}`);
    ok('sans le réglage, aucun bonus', TR.mod.prixPalier(60, true) === 585, `${TR.mod.prixPalier(60, true)}`);

    console.log(`\n${rouge ? '✗' : '✓'} ${vert} verts, ${rouge} rouge${rouge > 1 ? 's' : ''}\n`);
    process.exit(rouge ? 1 : 0);
})();
