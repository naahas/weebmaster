// 🤖 LE MASTER — l'adversaire du Rush et de l'Ascension.
//
// Les deux moteurs sont indépendants et n'ont en commun que le joueur posé
// dans le salon, d'où une suite qui les exerce tous les deux : un Master qui
// marche au Rush ne dit rien d'un Master qui grimpe.
//
// ⚠️ Cette suite est LENTE, et elle doit l'être : elle mesure des RYTHMES.
// Le Master du Rush répond toutes les 4 à 5 s, celui de l'Ascension monte
// toutes les demi-durées d'étage — vérifier cela sans attendre reviendrait à
// relire le code, ce que le code fait déjà très bien tout seul.
//
// ⚠️ Elle laisse une ligne dans l'historique du site, comme les autres suites
// qui jouent de vraies manches.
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
const etat = () => fetch(BASE + '/game/state?code=' + code).then(r => r.json());

let ko = 0;
const check = (l, ok, extra) => {
    console.log(`${ok ? '✅' : '❌'} ${l}${extra ? ' → ' + extra : ''}`);
    if (!ok) ko++;
};

// Un joueur humain dans le salon : le Master a besoin de quelqu'un à qui être
// comparé, et le classement en direct ne part que vers de vraies sockets.
async function humain(id, nom, ecoutes) {
    const s = io(BASE, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    for (const [evt, fn] of Object.entries(ecoutes || {})) s.on(evt, fn);
    s.emit('register-authenticated', { playerId: id, username: nom });
    await wait(150);
    s.emit('join-lobby', { playerId: id, username: nom, code });
    await wait(400);
    return s;
}

(async () => {
    // ═══════════════════════════════════════════════════════════
    // ⚡ RUSH — le Master dans le classement en direct
    // ═══════════════════════════════════════════════════════════
    console.log('\n⚡ RUSH\n');
    await post('/admin/toggle-game', { lobbyMode: 'rush' });
    await post('/admin/rush/set-duree', { duree: 60 });
    // Sans limite par portrait : on mesure le rythme du Master, pas celui
    // d'un minuteur posé par-dessus.
    await post('/admin/rush/set-limite', { limite: 0 });

    const classements = [];
    const sock = await humain('m1', 'Humain', {
        'rush-classement': (x) => classements.push({ t: Date.now(), l: x.classement }),
    });

    sock.emit('salon-toggle-master', { actif: true, hostToken: jeton });
    await wait(500);

    let e = await etat();
    const auSalon = (e.players || []).map(p => p.username);
    check('le Master entre dans un salon de Rush', auSalon.includes('Master'), auSalon.join(', '));

    const depart = await post('/admin/start-game', {});
    check('la manche démarre avec lui', depart.body.success === true, depart.body.error || 'ok');

    const t0 = Date.now();
    console.log('   (on le regarde jouer 26 s…)');
    await wait(26000);

    const ligneMaster = (c) => (c.l || []).find(x => x.username === 'Master');
    const vues = classements.map(ligneMaster).filter(Boolean);
    check('il apparaît dans le classement en direct', vues.length > 0, vues.length + ' mise(s) à jour');

    const dernier = vues[vues.length - 1] || {};
    check('il a trouvé des portraits', (dernier.trouves || 0) >= 3,
        (dernier.trouves || 0) + ' trouvé(s) en 26 s');

    // Le rythme : une réponse toutes les 4 à 5 s, cassures comprises.
    const attendu = Math.round((Date.now() - t0) / 4500);
    check('son rythme tient les 4 à 5 s par portrait',
        vues.length >= attendu - 2 && vues.length <= attendu + 2,
        vues.length + ' avancées pour ~' + attendu + ' attendues');

    // La cassure : le score retombe à zéro alors que le record, lui, tient.
    let casse = false, recordAvant = 0;
    for (const v of vues) {
        if (v.serie === 0 && recordAvant >= 3) casse = true;
        recordAvant = Math.max(recordAvant, v.record || 0);
    }
    check('il casse sa série une fois la cible atteinte', casse,
        'record ' + (dernier.record || 0) + ', série en cours ' + (dernier.serie || 0));
    check('son record survit à la cassure', (dernier.record || 0) >= 3,
        'record ' + (dernier.record || 0));

    await post('/admin/toggle-game', {});
    sock.close();
    await wait(400);

    // ═══════════════════════════════════════════════════════════
    // 🏔️ ASCENSION — le Master grimpe au chronomètre et gagne
    // ═══════════════════════════════════════════════════════════
    console.log('\n🏔️ ASCENSION\n');
    jeton = '';   // un salon neuf : l'autre vient d'être rendu au repos
    await post('/admin/toggle-game', { lobbyMode: 'ascension' });
    // Le plus petit barème : 10 étages, 20 s. Le Master monte donc toutes
    // les 10 s et touche le sommet en 100 s.
    await post('/admin/ascension/set-etages', { etages: 10 });
    await post('/admin/ascension/set-timer', { timer: 20 });

    const montees = [];
    let finAsc = null;
    const sock2 = await humain('m2', 'Grimpeur', {
        'ascension-progress': (x) => montees.push({ t: Date.now(), who: x.username, floor: x.floor }),
        'ascension-game-end': (x) => { finAsc = x; },
    });

    sock2.emit('salon-toggle-master', { actif: true, hostToken: jeton });
    await wait(500);

    e = await etat();
    const auSalon2 = (e.players || []).map(p => p.username);
    check('le Master entre dans un salon d\'Ascension', auSalon2.includes('Master'), auSalon2.join(', '));

    const depart2 = await post('/admin/start-game', {});
    check('la tour démarre avec lui', depart2.body.success === true, depart2.body.error || 'ok');

    // 3 s de décompte, puis un étage toutes les 10 s : à 26 s il est au 2e.
    await wait(26000);
    const siennes = montees.filter(m => m.who === 'Master');
    const etage = siennes.length ? siennes[siennes.length - 1].floor : 0;
    check('il monte un étage par demi-minuteur', etage >= 2 && etage <= 3,
        'étage ' + etage + ' après 26 s (10 s par étage)');

    console.log('   (on attend qu\'il atteigne le sommet, ~80 s…)');
    for (let i = 0; i < 200 && !finAsc; i++) await wait(500);

    check('sa montée termine la partie', !!finAsc, finAsc ? 'fin reçue' : 'aucune fin en 100 s');
    check('il est déclaré vainqueur',
        !!(finAsc && finAsc.winner && finAsc.winner.username === 'Master'),
        finAsc && finAsc.winner ? finAsc.winner.username : 'aucun');
    check('le podium le dit arrivé au sommet',
        !!(finAsc && finAsc.podium && finAsc.podium[0] && finAsc.podium[0].sommet),
        finAsc && finAsc.podium ? finAsc.podium.map(p => p.username + ' é' + p.floor).join(', ') : '—');

    await post('/admin/toggle-game', {});
    sock2.close();
    await wait(300);

    console.log(ko ? `\n${ko} échec(s)` : '\n✨ Le Master court au Rush et grimpe à l\'Ascension');
    process.exit(ko ? 1 : 0);
})();
