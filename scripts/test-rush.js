// ⚡ Rush : réglages du salon, séquence commune, validation sans touche Entrée,
// série qui casse, et classement en fin de manche.
const { io } = require('socket.io-client');

const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const MDP = require("./mdp-hote");   // mesure temporaire : ouverture du mode Classique
const wait = (ms) => new Promise(r => setTimeout(r, ms));

let jeton = '', code = '';
const post = (p, b) => fetch(BASE + p, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
    body: JSON.stringify(Object.assign({ motDePasse: MDP }, b || {})),
}).then(r => r.json().then(j => {
    if (j.hostToken) jeton = j.hostToken;
    if (j.roomCode) code = j.roomCode;
    return { status: r.status, body: j };
}));
const etat = () => fetch(BASE + '/game/state?code=' + code).then(r => r.json());

let ko = 0;
const check = (l, ok, extra) => { console.log(`${ok ? '✅' : '❌'} ${l}${extra ? ' → ' + extra : ''}`); if (!ok) ko++; };

// Retrouve le personnage affiché à partir de son image : c'est tout ce que le
// serveur envoie, il ne divulgue jamais le nom.
// L image passe sous jeton : son nom de fichier disait la reponse. Le nom du
// portrait en cours se demande donc au serveur, par une porte refusee en
// production et fermee par le jeton d hote.
const nomDuPortrait = async (playerId) => {
    const r = await post('/admin/rush/solution', { playerId });
    return r.body ? r.body.nom : r.nom;
};

(async () => {
    await post('/admin/toggle-game', { lobbyMode: 'rush' });

    // ── Les réglages ──
    let e = await etat();
    check('durée par défaut à 60 s', e.rush && e.rush.duree === 60, e.rush && e.rush.duree + 's');
    check('séquence partagée par défaut', e.rush && e.rush.sequencePartagee === true);
    check('les filtres sont annoncés', e.rush && e.rush.filtres.length >= 2,
        e.rush ? e.rush.filtres.map(f => f.id + '(' + f.compte + ')').join(' ') : '');

    // ⚠️ 90 ET NON 30. Le barème est passé à [60, 90, 120] le jour où le
    // plancher d'xp de Rush est monté à 55 s : une manche de 30 ne rapporte
    // plus rien, elle a donc disparu du réglage. Ce test demandait encore 30
    // et échouait depuis — il n'avait pas été repassé après ce changement.
    const d = await post('/admin/rush/set-duree', { duree: 90 });
    check('la durée se change', d.status === 200 && d.body.duree === 90, d.body.error || '90s');
    const mauvaise = await post('/admin/rush/set-duree', { duree: 45 });
    check('une durée hors barème est refusée', mauvaise.status === 400, 'HTTP ' + mauvaise.status);
    // On rejoue la manche à la durée la plus courte du barème : le test doit
    // attendre qu'elle se termine pour de vrai, et 90 s d'attente pour
    // vérifier la même chose ne valent pas la minute de plus.
    await post('/admin/rush/set-duree', { duree: 60 });

    const sansLimite = await post('/admin/rush/set-limite', { limite: 0 });
    check('la limite par portrait peut être retirée', sansLimite.status === 200 && sansLimite.body.limite === 0);
    await post('/admin/rush/set-limite', { limite: 10 });

    const f = await post('/admin/rush/set-filtre', { filtre: 'big3' });
    check('le filtre se change', f.status === 200 && f.body.filtre === 'big3', f.body.error || 'big3');
    const inconnu = await post('/admin/rush/set-filtre', { filtre: 'nawak' });
    check('un filtre inconnu est refusé', inconnu.status === 400, 'HTTP ' + inconnu.status);
    await post('/admin/rush/set-filtre', { filtre: 'overall' });

    // ── Deux joueurs ──
    const joueurs = [];
    for (const [id, nom] of [['r1', 'Un'], ['r2', 'Deux']]) {
        const s = io(BASE, { transports: ['websocket'] });
        await new Promise(r => s.on('connect', r));
        const vu = { portraits: [], classements: [], fins: [] };
        s.on('rush-portrait', (x) => vu.portraits.push(x));
        s.on('rush-classement', (x) => vu.classements.push(x));
        s.on('rush-game-ended', (x) => vu.fins.push(x));
        // 🪑 Le jeton de siege, que le serveur donne a l entree du salon et
        // que le vrai client range dans son `localStorage`. Sans lui, la
        // socket neuve du F5 plus bas ne peut pas reprendre cette place —
        // c est tout l interet du jeton, et le test doit le porter comme le
        // navigateur le porte.
        const sieges = {};
        s.on('siege', (d) => { if (d && d.roomCode && d.jeton) sieges[d.roomCode] = d.jeton; });
        s.emit('register-authenticated', { playerId: id, username: nom });
        await wait(120);
        s.emit('join-lobby', { playerId: id, username: nom, code });
        joueurs.push({ s, id, nom, vu, sieges });
    }
    await wait(700);

    const depart = await post('/admin/start-game', {});
    check('la manche démarre', depart.body.success === true, depart.body.error || 'ok');
    await wait(500);

    const [a, b] = joueurs;
    check('chacun reçoit un portrait', a.vu.portraits.length === 1 && b.vu.portraits.length === 1);
    check('le serveur ne divulgue pas le nom',
        a.vu.portraits[0].portrait && !('nom' in a.vu.portraits[0].portrait),
        Object.keys(a.vu.portraits[0].portrait || {}).join(', '));
    check('la séquence est la même pour les deux',
        a.vu.portraits[0].portrait.img === b.vu.portraits[0].portrait.img,
        a.vu.portraits[0].portrait.img + ' / ' + b.vu.portraits[0].portrait.img);

    // ── La saisie, sans touche Entrée ──
    const nom1 = await nomDuPortrait(a.id);
    a.s.emit('rush-saisie', { texte: nom1.slice(0, 2) });   // début du nom : rien ne doit bouger
    await wait(250);
    check('un nom incomplet ne valide rien', a.vu.portraits.length === 1,
        a.vu.portraits.length + ' portrait(s)');

    a.s.emit('rush-saisie', { texte: nom1.toUpperCase() + ' ' });  // casse et espace ignorés
    await wait(300);
    check('le nom complet valide, quelle que soit la casse', a.vu.portraits.length === 2,
        a.vu.portraits.length + ' portrait(s)');
    check('la série monte à 1', a.vu.portraits[1].serie === 1 && a.vu.portraits[1].record === 1);

    // Deux de plus, pour une série de 3
    for (let i = 0; i < 2; i++) {
        const nom = await nomDuPortrait(a.id);
        a.s.emit('rush-saisie', { texte: nom });
        await wait(300);
    }
    const dernier = a.vu.portraits[a.vu.portraits.length - 1];
    check('la série suit les bonnes réponses', dernier.serie === 3 && dernier.record === 3,
        'série ' + dernier.serie + ', record ' + dernier.record);

    // ── Passer casse la série mais garde le record ──
    a.s.emit('rush-passer');
    await wait(300);
    const apresPasse = a.vu.portraits[a.vu.portraits.length - 1];
    check('passer remet la série à zéro', apresPasse.serie === 0, 'série ' + apresPasse.serie);
    check('le record du tour est conservé', apresPasse.record === 3, 'record ' + apresPasse.record);

    // ── Marteler « passer » : une seule passe par seconde ──
    await wait(1000);
    const avantRafale = a.vu.portraits.length;
    for (let i = 0; i < 5; i++) a.s.emit('rush-passer');
    await wait(400);
    check('cinq « passer » en rafale ne passent qu un portrait', a.vu.portraits.length - avantRafale === 1,
        (a.vu.portraits.length - avantRafale) + ' portrait(s) reçu(s)');

    // ── La reprise apres un rafraichissement ──
    // Le joueur recharge sa page : il doit retrouver son portrait, sa serie et
    // son record la ou il les avait laisses.
    let reprise = null;
    a.s.on('rush-reprise', (d) => { reprise = d; });
    a.s.emit('rush-get-state');
    await wait(400);
    check('une manche en cours se reprend', reprise && reprise.enCours === true);
    check('elle rend le portrait courant',
        reprise && reprise.portrait &&
        reprise.portrait.img === a.vu.portraits[a.vu.portraits.length - 1].portrait.img,
        reprise && reprise.portrait ? reprise.portrait.img : 'aucun');
    check('elle rend la serie et le record',
        reprise && reprise.serie === apresPasse.serie && reprise.record === apresPasse.record,
        reprise ? 'serie ' + reprise.serie + ', record ' + reprise.record : '');
    check('elle rend l heure de fin', reprise && reprise.finA > Date.now(),
        reprise ? Math.round((reprise.finA - Date.now()) / 1000) + 's restantes' : '');

    // ── Un vrai rafraichissement : socket neuve, comme le navigateur ──
    // Le test ci-dessus reutilisait la socket ouverte, qui etait deja rattachee
    // au salon : il ne pouvait donc pas voir qu apres un F5 la reprise n etait
    // jamais demandee. On rejoue ici la sequence exacte du client au chargement.
    a.s.disconnect();
    await wait(300);
    const neuve = io(BASE, { transports: ['websocket'] });
    await new Promise(r => neuve.on('connect', r));
    let repriseF5 = null;
    neuve.on('rush-reprise', (d) => { repriseF5 = d; });
    // ⚠️ `sieges` VOYAGE AVEC, comme le fait le navigateur : il les relit dans
    // son `localStorage`, qui survit au rafraichissement. Sans eux le serveur
    // refuse de rendre la place — c est exactement ce que le jeton protege,
    // et le laisser tomber ici ferait echouer le test pour la bonne raison.
    neuve.emit('register-authenticated', { playerId: a.id, username: a.nom, sieges: a.sieges });
    neuve.emit('rush-get-state');
    await wait(600);
    check('apres un F5, la socket neuve retrouve la manche',
        repriseF5 && repriseF5.enCours === true,
        repriseF5 ? 'enCours ' + repriseF5.enCours : 'aucune reponse');
    check('apres un F5, le portrait et le record sont les memes',
        repriseF5 && repriseF5.portrait && repriseF5.record === apresPasse.record,
        repriseF5 && repriseF5.portrait ? repriseF5.portrait.img + ', record ' + repriseF5.record : '');
    // Le compte a rebours du portrait ne doit pas repartir de zero : sinon un
    // rafraichissement bien place rallongeait un portrait difficile.
    const restant = repriseF5 && repriseF5.limiteA ? repriseF5.limiteA - Date.now() : null;
    check('apres un F5, la limite du portrait reprend ou elle en etait',
        restant !== null && restant > 0 && restant < 9500,
        restant === null ? 'aucune echeance transmise' : Math.round(restant) + ' ms restants sur 10000');
    a.s = neuve;
    a.s.on('rush-portrait', (x) => a.vu.portraits.push(x));
    a.s.on('rush-classement', (x) => a.vu.classements.push(x));
    a.s.on('rush-game-ended', (x) => a.vu.fins.push(x));

    // ── Aucun portrait ne revient deux fois ──
    const vus = a.vu.portraits.filter(p => p.portrait).map(p => p.portrait.img);
    check('aucun portrait ne se répète dans la manche', new Set(vus).size === vus.length,
        vus.length + ' portrait(s), ' + new Set(vus).size + ' distinct(s)');

    // ── Le classement suit ──
    const dernierClassement = a.vu.classements[a.vu.classements.length - 1];
    check('le classement place le meilleur en tête',
        dernierClassement && dernierClassement.classement[0].playerId === 'r1',
        dernierClassement ? dernierClassement.classement.map(c => c.username + ':' + c.record).join(' ') : '');

    // ── Un partant garde sa place au classement ──
    // Le pseudo est copie dans l etat Rush a l ouverture de la manche : sans
    // lui, un joueur absent de la liste des presents ressortait en « ? ».
    b.s.disconnect();
    await wait(600);
    a.s.emit('rush-passer');
    await wait(500);
    const apresDepart = a.vu.classements[a.vu.classements.length - 1];
    const partant = apresDepart && apresDepart.classement.find(c => c.playerId === 'r2');
    check('un joueur parti reste au classement, avec son pseudo',
        partant && partant.username === 'Deux',
        partant ? partant.username : 'absent du classement');

    // ── La fin de manche ──
    // ⚠️ L'attente suit le barème : la manche la plus courte fait 60 s depuis
    // que 30 a disparu, et la boucle en comptait 40. Elle abandonnait donc
    // AVANT la fin et déclarait trois échecs pour une manche qui allait très
    // bien — le genre de faux rouge qui apprend à ne plus lire les tests.
    console.log('   (on attend la fin des 60 s…)');
    for (let i = 0; i < 150 && a.vu.fins.length === 0; i++) await wait(500);
    check('la manche se termine seule', a.vu.fins.length === 1);
    const fin = a.vu.fins[0];
    check('elle désigne le vainqueur', fin && fin.winner && fin.winner.username === 'Un',
        fin && fin.winner ? fin.winner.username + ' avec ' + fin.winner.record : 'aucun');

    const apres = await etat();
    check('le salon est prêt à relancer', apres.inProgress === false, 'inProgress=' + apres.inProgress);

    await post('/admin/toggle-game', {});
    joueurs.forEach(j => j.s.close());
    await wait(300);

    console.log(ko ? `\n${ko} échec(s)` : '\n✨ Rush enchaîne les portraits et compte les séries');
    process.exit(ko ? 1 : 0);
})();
