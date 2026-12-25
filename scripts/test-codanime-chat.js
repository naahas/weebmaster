// 🕵️ Codanime : le chat des spectateurs reste entre eux.
//
// Un spectateur voit la grille de l espion : son message ne doit pas même
// ATTEINDRE la socket d un joueur, ni en direct ni par l historique. Eux
// lisent tout. Les deux sortes sont éprouvées : le badge posé par l hôte
// (dans `players`) et la tribune (arrivé en pleine partie).
//
//   npm start   (dans un autre terminal), puis npm run test:codanime-chat
const { io } = require('socket.io-client');
const BASE = process.env.BASE || 'http://localhost:7000';
const wait = (ms) => new Promise(r => setTimeout(r, ms));
let ko = 0;
const check = (l, ok, x) => { console.log(`${ok ? '✅' : '❌'} ${l}${!ok && x !== undefined ? ' → ' + x : ''}`); if (!ok) ko++; };
let jeton = '', code = '';
const post = (p, b) => fetch(BASE + p, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton }, body: JSON.stringify(b || {}),
}).then(async r => ({ statut: r.status, corps: await r.json().catch(() => ({})) }));
const sieges = {};   // le jeton de siège que le vrai client garde et présente
const brancher = async (id) => {
    const s = io(BASE, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    const j = { s, id, chat: [], histo: null };
    s.on('chat-message', m => j.chat.push(m.texte));
    s.on('chat-historique', l => { j.histo = l.map(m => m.texte); });
    s.on('siege', d => { sieges[id] = { [d.roomCode || d.code]: d.jeton }; });
    s.emit('register-authenticated', { playerId: id, username: id, roomCode: code, sieges: sieges[id] || {} });
    await wait(120);
    s.emit('join-lobby', { playerId: id, username: id, code, sieges: sieges[id] || {} });
    await wait(300);
    return j;
};
const dire = async (j, texte) => { j.s.emit('chat-envoyer', { texte }); await wait(300); };

(async () => {
    const o = await post('/admin/toggle-game', { lobbyMode: 'codanime', playerId: 'cc-e1', pseudo: 'cc-e1' });
    jeton = o.corps.hostToken; code = o.corps.roomCode;
    const J = {};
    for (const id of ['cc-e1', 'cc-a1', 'cc-e2', 'cc-a2', 'cc-badge']) J[id] = await brancher(id);
    for (const [playerId, equipe, role] of [['cc-e1', 'A', 'espion'], ['cc-a1', 'A', 'agent'], ['cc-e2', 'B', 'espion'], ['cc-a2', 'B', 'agent']]) {
        await post('/admin/codanime/placer', { playerId, equipe, role });
    }
    const b = await post('/admin/codanime/spectateur', { playerId: 'cc-badge', veut: true });
    check('le badge est posé', b.corps.spectateur === true);
    const d = await post('/admin/start-game');
    check('la partie démarre', d.statut === 200, JSON.stringify(d.corps));
    await wait(400);
    J.trib = await brancher('cc-trib');

    const joueurs = ['cc-e1', 'cc-a1', 'cc-e2', 'cc-a2'].map(i => J[i]);
    const specs = [J['cc-badge'], J.trib];
    await dire(J['cc-badge'], 'secret du badge');
    await dire(J.trib, 'secret de la tribune');
    await dire(J['cc-a1'], 'mot de joueur');

    for (const t of ['secret du badge', 'secret de la tribune']) {
        check(`« ${t} » : aucun joueur ne le reçoit`, joueurs.every(j => !j.chat.includes(t)));
        check(`« ${t} » : les deux spectateurs le reçoivent, une fois`, specs.every(j => j.chat.filter(x => x === t).length === 1));
    }
    check('« mot de joueur » arrive à tout le monde', [...joueurs, ...specs].every(j => j.chat.includes('mot de joueur')));

    for (const j of [...joueurs, ...specs]) j.s.emit('chat-historique');
    await wait(400);
    check('l historique d un joueur ne les porte pas', joueurs.every(j => j.histo.includes('mot de joueur') && !j.histo.some(t => /secret/.test(t))));
    check('celui d un spectateur porte tout', specs.every(j => j.histo.filter(t => /secret/.test(t)).length === 2 && j.histo.includes('mot de joueur')));

    // Rafraîchissement d un badgé : il doit rester du bon côté.
    J['cc-badge'].s.disconnect(); await wait(200);
    const retour = await brancher('cc-badge');
    retour.s.emit('chat-historique'); await wait(300);
    check('un badgé qui rafraîchit retrouve les messages', !!retour.histo && retour.histo.includes('secret du badge'), JSON.stringify(retour.histo));

    await post('/admin/toggle-game', {});
    for (const j of [...Object.values(J), retour]) j.s.disconnect();
    console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ Tout est vert');
    process.exit(ko ? 1 : 0);
})();
