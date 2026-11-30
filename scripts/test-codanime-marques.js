// 🕵️🔖 LES MARQUES SURVIVENT A UNE CARTE VALIDEE.
//
// Un indice a quatre, c est quatre cartes qu on marque ENSEMBLE puis qu on
// engage une par une. Le serveur vidait `etat.votes` a chaque revelation :
// l equipe devait refaire ses trois marques restantes apres chaque bonne
// carte, alors que l accord, lui, tenait toujours. Corrige le 30 nov. 2026.
//
// Ce qu on exige, et rien d autre :
//   • deux cartes marquees, une validee → la marque de L AUTRE tient ;
//   • la carte validee, elle, perd la sienne (elle est retournee) ;
//   • et un CHANGEMENT DE TOUR vide tout : les marques de l adversaire
//     n ont rien a faire sur le tour suivant.
//
// ⚠️ IL FAUT UN SERVEUR LANCE (npm start, ou TEST_PORT=... node server.js).
// ⚠️ AUCUNE PARTIE N IRA A SON TERME : on revele UNE carte, et le salon est
// referme dans la foulee. Une partie de Codanime finie ecrit en base de
// PRODUCTION — le serveur local y est branche.
const { io } = require('socket.io-client');

const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
let ko = 0;
const dire = (bon, t, d) => {
    console.log((bon ? '  ✅ ' : '  ❌ ') + t + (!bon && d ? ' → ' + d : (d ? ' → ' + d : '')));
    if (!bon) ko++;
};
const titre = (t) => console.log('\n── ' + t);
const dors = (ms) => new Promise(r => setTimeout(r, ms));

const post = async (chemin, corps, jeton) => {
    const r = await fetch(BASE + chemin, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(jeton ? { 'X-Host-Token': jeton } : {}) },
        body: JSON.stringify(corps || {}),
    });
    return { statut: r.status, corps: await r.json().catch(() => ({})) };
};

// Le dernier etat recu par un joueur — c est lui qui porte les marques.
const dernier = (v) => v.etats[v.etats.length - 1] || {};
const marquesDe = (v) => (dernier(v).votes) || {};

(async () => {
    let jeton = null;
    const socks = {};
    try {
        const ouv = await post('/admin/toggle-game', {
            lobbyMode: 'codanime', playerId: 'hote', pseudo: 'Hote',
        });
        jeton = ouv.corps.hostToken;
        const code = ouv.corps.roomCode || ouv.corps.code;
        if (!code || !jeton) throw new Error('salon non ouvert — le serveur repond ' + ouv.statut);

        // ⚠️ DEUX AGENTS DANS LE MEME CAMP : il faut deux marques distinctes
        // pour montrer que celle qu on ne valide pas tient. A un seul agent,
        // on ne verrait rien.
        const gens = [['e1', 'EspionA'], ['a1', 'AgentA'], ['a2', 'AgentA2'], ['e2', 'EspionB'], ['a3', 'AgentB']];
        const vu = {};
        for (const [id, nom] of gens) {
            const s = io(BASE, { transports: ['websocket'] });
            await new Promise(r => s.on('connect', r));
            vu[id] = { etats: [] };
            s.on('codanime-etat', (d) => vu[id].etats.push(d));
            s.emit('register-authenticated', { playerId: id, username: nom });
            await dors(100);
            s.emit('join-lobby', { playerId: id, username: nom, code });
            socks[id] = s;
        }
        await dors(700);

        for (const [id, eq, role] of [['e1', 'A', 'espion'], ['a1', 'A', 'agent'],
                                      ['a2', 'A', 'agent'], ['e2', 'B', 'espion'], ['a3', 'B', 'agent']]) {
            await post('/admin/codanime/placer', { playerId: id, equipe: eq, role }, jeton);
        }
        // ⚠️ Le chrono A ZERO : sans ça le tour expire au milieu du test et
        // `ouvrirTour` vide les marques — on mesurerait le minuteur, pas la
        // regle.
        await post('/admin/codanime/set-chrono', { chrono: false }, jeton);
        await post('/admin/start-game', {}, jeton);
        await dors(900);

        const etat0 = dernier(vu.e1);
        const tourDe = etat0.tourDe;
        dire(!!tourDe, 'la partie demarre, un camp a la main', 'camp ' + tourDe);

        // L espion du camp qui joue annonce, pour ouvrir la phase de vote.
        const espion = tourDe === 'A' ? 'e1' : 'e2';
        const agents = tourDe === 'A' ? ['a1', 'a2'] : ['a3'];
        socks[espion].emit('codanime-indice', { nombre: 3, mot: 'lame' });
        await dors(500);
        dire(dernier(vu[espion]).phase === 'vote', 'et la phase de vote est ouverte',
            dernier(vu[espion]).phase);

        // ⚠️ L ESPION voit les camps : on lui demande deux cartes de SON
        // camp, pour que la premiere validee soit bonne et que le tour ne
        // passe pas a l adversaire.
        const grille = dernier(vu[espion]).grille || [];
        const siennes = grille.filter(c => c.camp === tourDe && !c.revelee).map(c => c.i);
        dire(siennes.length >= 2, 'au moins deux cartes a lui sur le plateau', siennes.length + ' cartes');
        const [cible, temoin] = siennes;

        titre('Deux cartes marquees, une validee');
        socks[agents[0]].emit('codanime-vote', { i: cible });
        await dors(250);
        socks[agents[0]].emit('codanime-vote', { i: temoin });
        await dors(400);

        const avant = marquesDe(vu[espion]);
        dire((avant[cible] || []).length === 1 && (avant[temoin] || []).length === 1,
            'les deux cartes portent bien une marque',
            JSON.stringify({ cible: (avant[cible] || []).length, temoin: (avant[temoin] || []).length }));

        socks[agents[0]].emit('codanime-valider', { i: cible });
        // ⚠️ On attend plus que le battement de la revelation (1,4 s) : c est
        // `ouvrirCoup`, APRES ce battement, qui vidait aussi les marques.
        await dors(2600);

        const apres = marquesDe(vu[espion]);
        const grilleApres = dernier(vu[espion]).grille || [];
        const estRetournee = (grilleApres.find(c => c.i === cible) || {}).revelee;

        dire(!!estRetournee, 'la carte validee est retournee');
        dire((apres[temoin] || []).length === 1,
            '🔖 LA MARQUE DE L AUTRE CARTE TIENT',
            (apres[temoin] || []).length + ' marque(s) sur la carte temoin');
        dire(!apres[cible] || apres[cible].length === 0,
            'et la carte retournee a perdu la sienne',
            JSON.stringify(apres[cible] || []));

        titre('Mais un changement de tour vide tout');
        // On engage une carte de l ADVERSAIRE : la main passe, et les
        // marques du camp precedent n ont plus rien a faire la.
        const phase = dernier(vu[espion]).phase;
        if (phase !== 'vote') {
            dire(false, 'le camp a encore la main pour continuer', 'phase ' + phase);
        } else {
            const ailleurs = (dernier(vu[espion]).grille || [])
                .filter(c => c.camp !== tourDe && c.camp !== 'assassin' && !c.revelee).map(c => c.i);
            socks[agents[0]].emit('codanime-vote', { i: ailleurs[0] });
            await dors(300);
            socks[agents[0]].emit('codanime-valider', { i: ailleurs[0] });
            await dors(2600);
            const fin = dernier(vu[espion]);
            dire(fin.tourDe && fin.tourDe !== tourDe, 'la main a changé de camp',
                tourDe + ' → ' + fin.tourDe);
            dire(Object.keys(fin.votes || {}).length === 0,
                'et le plateau repart sans aucune marque',
                JSON.stringify(fin.votes || {}));
        }
    } catch (e) {
        ko++;
        console.error('✗ ' + e.message + '\n' + e.stack);
    } finally {
        // ⚠️ DANS TOUS LES CAS : un salon d essai laisse ouvert reste visible
        // sur l accueil de production.
        for (const s of Object.values(socks)) { try { s.close(); } catch (e) { /* tant pis */ } }
        if (jeton) await post('/admin/toggle-game', {}, jeton).catch(() => {});
        console.log(ko ? '\n' + ko + ' echec(s)' : '\n✨ une carte validee n efface que sa propre marque');
        process.exit(ko ? 1 : 0);
    }
})();
