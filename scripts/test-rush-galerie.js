// 🖼️ Rush : la galerie de fin de manche.
//
// Ce qu'on vérifie, et pourquoi chacun de ces points est un piège :
//
//   • elle arrive APRÈS « rush-game-ended » — le client monte l'écran de fin
//     sur ce message-là, et le bouton qui l'ouvre vit dedans ;
//   • elle est PROPRE À CHAQUE JOUEUR, parce que chacun avance dans la
//     séquence à son rythme : deux joueurs qui n'ont pas répondu autant de
//     fois ne doivent pas recevoir la même liste ;
//   • ⚠️⚠️ LE NOM CORRESPOND BIEN AU PORTRAIT QU'ON AVAIT SOUS LES YEUX. Le
//     curseur s'incrémente dans « rushMarquer » ; noter la galerie après lui
//     enregistrerait le visage SUIVANT avec l'issue du précédent. Le test
//     demande le nom au serveur AVANT de répondre et le compare à ce que la
//     galerie en dit — c'est le seul point qui ne se voit pas à l'œil ;
//   • l'issue de chaque ligne est bien celle du geste (trouvé / raté / joker) ;
//   • l'image reste JETONNÉE : le nom de fichier disait la réponse pendant la
//     manche, et il ne doit pas reparaître ici par la bande.
//
// ⚠️ IL JOUE UNE MANCHE COMPLÈTE, donc il écrit une ligne dans l'historique.
// Le serveur local parle à la base de PRODUCTION : lancer ce test n'est pas
// gratuit, et la manche la plus courte fait 60 s (45 est refusé).
const { io } = require('socket.io-client');

const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const MDP = require('./mdp-hote');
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

let ko = 0;
const check = (l, ok, extra) => {
    console.log(`${ok ? '✅' : '❌'} ${l}${extra ? ' → ' + extra : ''}`);
    if (!ok) ko++;
};

// Le nom du portrait COURANT d'un joueur. Porte d'administration, refusée en
// production : le serveur ne divulgue jamais le nom sur le fil du jeu.
const nomDuPortrait = async (playerId) => {
    const r = await post('/admin/rush/solution', { playerId });
    return (r.body && r.body.nom) || null;
};

const brancher = async (playerId, username) => {
    const s = io(BASE, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    const vu = { portraits: [], fins: [], galeries: [], sieges: {} };
    // Le jeton de siège : le navigateur le garde et le renvoie en revenant.
    s.on('siege', (d) => { if (d && d.roomCode && d.jeton) vu.sieges[d.roomCode] = d.jeton; });
    s.on('rush-portrait', (x) => vu.portraits.push(x));
    s.on('rush-game-ended', (x) => vu.fins.push({ x, t: Date.now() }));
    s.on('rush-galerie', (x) => vu.galeries.push({ x, t: Date.now() }));
    s.emit('register-authenticated', { playerId, username });
    await wait(120);
    s.emit('join-lobby', { playerId, username, code });
    await wait(300);
    return { s, vu, playerId };
};

(async () => {
    await post('/admin/toggle-game', { lobbyMode: 'rush' });
    await post('/admin/rush/set-duree', { duree: 60 });
    // ⚠️⚠️ LA LIMITE PAR PORTRAIT EST COUPÉE, ET SANS ÇA LE TEST NE VEUT
    // RIEN DIRE. Elle vaut 8 s par défaut : passé les cinq gestes voulus,
    // elle a continué de faire échouer une carte toutes les huit secondes
    // pendant les cinquante-cinq restantes. Mesuré au premier essai : douze
    // lignes au lieu de cinq pour A, huit pour B qui n'avait rien fait. Ce
    // n'était pas un défaut de la galerie — elle notait fidèlement des ratés
    // bien réels —, mais un test dont le résultat dépendait de l'horloge.
    // À zéro, seul le chrono global court, et la galerie ne contient plus que
    // ce que le test a VOULU y mettre.
    await post('/admin/rush/set-limite', { limite: 0 });

    const a = await brancher('g1', 'Un');
    const b = await brancher('g2', 'Deux');
    await wait(300);

    await post('/admin/start-game', {});
    await wait(900);

    // ── A joue : trois trouvés, un raté, un joker ──
    // On retient ce qu'on attend, dans l'ordre, pour le comparer à la galerie.
    const attendu = [];

    for (let i = 0; i < 3; i++) {
        const nom = await nomDuPortrait('g1');
        attendu.push({ nom, issue: 'trouve' });
        a.s.emit('rush-saisie', { texte: nom });
        await wait(450);
    }

    const rate = await nomDuPortrait('g1');
    attendu.push({ nom: rate, issue: 'rate' });
    a.s.emit('rush-passer');
    await wait(450);

    const passe = await nomDuPortrait('g1');
    attendu.push({ nom: passe, issue: 'joker' });
    a.s.emit('rush-joker');
    await wait(450);

    // ── B ne répond qu'une fois : sa galerie doit être plus courte ──
    const nomB = await nomDuPortrait('g2');
    b.s.emit('rush-saisie', { texte: nomB });
    await wait(500);

    console.log('   (on attend la fin des 60 s…)');
    for (let i = 0; i < 150 && a.vu.galeries.length === 0; i++) await wait(500);

    // ── L'arrivée ──
    check('la galerie arrive', a.vu.galeries.length === 1,
        a.vu.galeries.length + ' message(s)');
    check('elle arrive APRÈS la fin de manche',
        a.vu.fins.length === 1 && a.vu.galeries.length === 1
        && a.vu.galeries[0].t >= a.vu.fins[0].t,
        a.vu.fins.length ? (a.vu.galeries[0].t - a.vu.fins[0].t) + ' ms après' : 'aucune fin reçue');

    const gal = (a.vu.galeries[0] && a.vu.galeries[0].x.galerie) || [];
    const galB = (b.vu.galeries[0] && b.vu.galeries[0].x.galerie) || [];

    check('elle porte les cinq portraits résolus', gal.length === 5, gal.length + ' ligne(s)');
    check('celle de l autre joueur est la SIENNE, plus courte',
        galB.length === 1, galB.length + ' ligne(s) pour un seul geste');

    // ── Le point qui ne se voit pas à l'œil : nom ↔ portrait ──
    const mauvais = attendu.filter((att, i) => !gal[i] || gal[i].nom !== att.nom);
    check('chaque ligne porte le nom du portrait qu on avait sous les yeux',
        mauvais.length === 0,
        mauvais.length
            ? attendu.map((att, i) => att.nom + '≠' + (gal[i] ? gal[i].nom : '—')).join(', ')
            : attendu.map(a2 => a2.nom).join(' · '));

    const issuesKo = attendu.filter((att, i) => !gal[i] || gal[i].issue !== att.issue);
    check('l issue de chaque ligne est celle du geste',
        issuesKo.length === 0,
        gal.map(g => g.issue).join(' · '));

    // ── Le jeton tient ──
    check('les images restent jetonnées',
        gal.length > 0 && gal.every(g => /^\/pic\//.test(g.img)),
        gal.length ? gal[0].img : 'aucune image');
    check('aucun nom de fichier ne fuit par l adresse',
        gal.every(g => !/\.webp|\.png|rushpic/i.test(g.img)),
        gal.map(g => g.img).join(' ').slice(0, 80));

    // ── Le rafraîchissement sur le podium (7 déc. 2026) ──
    // La galerie partait une seule fois, à la fin : un F5 sur l'écran de fin
    // rendait le classement (`winnerScreenData`) mais pas elle, et le bouton
    // « Voir les personnages » disparaissait. Une socket neuve pour le même
    // joueur doit la recevoir à nouveau, identique.
    const neuve = io(BASE, { transports: ['websocket'] });
    await new Promise(r => neuve.on('connect', r));
    const regal = [];
    neuve.on('rush-galerie', (x) => regal.push(x));
    neuve.emit('register-authenticated', { playerId: a.playerId, username: 'Un', roomCode: code, sieges: a.vu.sieges });
    await wait(600);
    const g2 = (regal[0] && regal[0].galerie) || [];
    check('un rafraîchissement sur le podium RENVOIE la galerie',
        regal.length === 1 && g2.length === gal.length && g2.every((g, i) => g.nom === gal[i].nom),
        regal.length ? g2.length + ' ligne(s)' : 'rien reçu');
    neuve.close();

    // ── Nettoyage ──
    await post('/admin/toggle-game', {});
    a.s.close();
    b.s.close();
    await wait(300);

    console.log(ko ? `\n${ko} échec(s)` : '\n✨ La galerie rend à chacun ses portraits, avec le bon nom');
    process.exit(ko ? 1 : 0);
})();
