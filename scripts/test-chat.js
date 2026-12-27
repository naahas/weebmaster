// 💬 Le chat en partie (23 dec. 2026) : un fil par salon, joueurs ET tribune.
//
//   1. un joueur écrit, tout le salon le reçoit, avec le pseudo et l avatar
//      tenus par le SERVEUR (un pseudo glissé dans le message est ignoré) ;
//   2. qui arrive en pleine partie entre en tribune : « X regarde la partie »,
//      et il peut écrire (marqué spectateur) ;
//   3. son rafraîchissement ne redit PAS qu il regarde ;
//   4. l historique est rendu à qui le demande ;
//   5. trop vite = refusé ; un mot de la liste PARTOUT = refusé ;
//   6. qui quitte : « X a quitté la partie » ;
//   7. un autre salon n entend rien ;
//   8. le réglage « Chat » coupé : plus rien ne passe.
const { io } = require('socket.io-client');
const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const MDP = require('./mdp-hote');
const wait = (ms) => new Promise(r => setTimeout(r, ms));

const salon = () => {
    const S = { jeton: '', code: '' };
    S.post = (p, b) => fetch(BASE + p, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': S.jeton },
        body: JSON.stringify(Object.assign({ motDePasse: MDP }, b || {})),
    }).then(r => r.json().then(j => { if (j.hostToken) S.jeton = j.hostToken; if (j.roomCode) S.code = j.roomCode; return { status: r.status, body: j }; }));
    return S;
};
let ko = 0;
const check = (l, ok, extra) => { console.log(`${ok ? '✅' : '❌'} ${l}${extra ? ' → ' + extra : ''}`); if (!ok) ko++; };

const brancher = async (S, id, nom, avatar) => {
    const s = io(BASE, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    const vu = { chat: [], histo: [], refus: [] };
    s.on('chat-message', (m) => vu.chat.push(m));
    s.on('chat-historique', (l) => vu.histo.push(l));
    s.on('chat-refus', (d) => vu.refus.push(d));
    s.emit('register-authenticated', { playerId: id, username: nom });
    await wait(120);
    s.emit('join-lobby', { playerId: id, username: nom, code: S.code, avatar });
    await wait(300);
    return { s, id, nom, vu };
};

(async () => {
    const A = salon(), B = salon();
    await A.post('/admin/toggle-game', { lobbyMode: 'rush' });
    await B.post('/admin/toggle-game', { lobbyMode: 'rush' });
    const hote = await brancher(A, 'chat-h', 'HOTE', 'gojo.webp');
    const j2 = await brancher(A, 'chat-j2', 'JOUEUR2', 'levi.webp');
    const autre = await brancher(B, 'chat-x', 'AILLEURS', 'luffy.webp');
    // 0 — dans le salon, avant le lancement : on parle, même chat coupé dans les réglages
    await A.post('/admin/set-chat', { actif: false });
    j2.s.emit('chat-envoyer', { texte: 'on lance ?' });
    await wait(300);
    check('en attente du lancement, on parle même chat coupé', hote.vu.chat.some(x => x.texte === 'on lance ?'));
    await A.post('/admin/set-chat', { actif: true });
    await wait(500);
    const d = await A.post('/admin/start-game');
    check('la partie démarre', d.status === 200, JSON.stringify(d.body).slice(0, 80));
    await wait(400);
    hote.s.emit('chat-historique');
    await wait(200);
    check('le fil du salon continue dans la partie', (hote.vu.histo[hote.vu.histo.length - 1] || []).some(x => x.texte === 'on lance ?'));
    hote.vu.chat.length = 0;

    // 1
    j2.s.emit('chat-envoyer', { texte: '  salut   tout le monde ', pseudo: 'USURPE', playerId: 'chat-h' });
    await wait(300);
    const m = hote.vu.chat.find(x => !x.sys);
    check('le message arrive chez l hôte', !!m);
    check('pseudo et id tenus par le serveur', m && m.pseudo === 'JOUEUR2' && m.playerId === 'chat-j2', m && m.pseudo);
    check('l avatar est celui de l entrée', m && /levi\.webp/.test(m.avatar), m && m.avatar);
    check('espaces resserrés', m && m.texte === 'salut tout le monde', m && m.texte);
    check('un joueur n est pas marqué spectateur', m && m.spect === false);

    // 2
    const sp = await brancher(A, 'chat-sp', 'TRIBUNE', 'makima.webp');
    await wait(300);
    check('« TRIBUNE regarde la partie »', hote.vu.chat.some(x => x.sys && x.texte === 'TRIBUNE regarde la partie'));
    await wait(800);
    sp.s.emit('chat-envoyer', { texte: 'je regarde' });
    await wait(300);
    const ms = hote.vu.chat.find(x => x.texte === 'je regarde');
    check('le spectateur écrit, marqué spect', ms && ms.spect === true && ms.pseudo === 'TRIBUNE' && /makima/.test(ms.avatar));

    // 3
    sp.s.disconnect();
    await wait(300);
    const sp2 = await brancher(A, 'chat-sp', 'TRIBUNE', 'makima.webp');
    await wait(300);
    check('son retour ne redit pas qu il regarde', hote.vu.chat.filter(x => x.sys && /TRIBUNE regarde/.test(x.texte)).length === 1);

    // 4
    sp2.s.emit('chat-historique');
    await wait(300);
    const h = sp2.vu.histo[sp2.vu.histo.length - 1] || [];
    check('l historique est rendu', h.some(x => x.texte === 'salut tout le monde') && h.some(x => x.texte === 'je regarde'), h.length + ' messages');

    // 5
    hote.s.emit('chat-envoyer', { texte: 'un' });
    hote.s.emit('chat-envoyer', { texte: 'deux' });
    await wait(300);
    check('le second, trop rapproché, est refusé', hote.vu.refus.some(r => r.raison === 'vite') && !hote.vu.chat.some(x => x.texte === 'deux'));
    await wait(800);
    hote.s.emit('chat-envoyer', { texte: 'n i g g e r' });
    await wait(300);
    check('un terme interdit est refusé', hote.vu.refus.some(r => r.raison === 'interdit') && !hote.vu.chat.some(x => /g g e r/.test(x.texte)));
    await wait(800);
    hote.s.emit('chat-envoyer', { texte: 'x'.repeat(400) });
    await wait(300);
    const long = hote.vu.chat.find(x => /^x+$/.test(x.texte || ''));
    check('borné à 140 caractères', long && long.texte.length === 140, long && long.texte.length);

    // 6
    j2.s.emit('leave-lobby', {});
    await wait(300);
    check('« JOUEUR2 a quitté la partie »', hote.vu.chat.some(x => x.sys && x.texte === 'JOUEUR2 a quitté la partie'));

    // 8 — le réglage « Chat » coupé : le serveur refuse, et le dit
    const actifs = [];
    hote.s.on('chat-actif', (d) => actifs.push(d.actif));
    const avant = hote.vu.chat.length;
    const r = await A.post('/admin/set-chat', { actif: false });
    await wait(300);
    check('set-chat répond', r.status === 200 && r.body.actif === false);
    check('le salon est prévenu (chat-actif)', actifs.includes(false));
    const st = await fetch(BASE + '/game/state?code=' + A.code).then(x => x.json());
    check('/game/state porte chatActif', st.chatActif === false);
    await wait(800);
    hote.s.emit('chat-envoyer', { texte: 'muet' });
    await wait(300);
    check('chat coupé : rien ne passe', hote.vu.chat.length === avant);
    await A.post('/admin/set-chat', { actif: true });

    // 7
    check('l autre salon n a rien entendu', autre.vu.chat.length === 0, autre.vu.chat.length);

    for (const x of [hote, j2, sp2, autre]) x.s.disconnect();
    console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ Tout est vert');
    process.exit(ko ? 1 : 0);
})();
