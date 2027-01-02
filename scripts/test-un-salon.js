// Un joueur n'est que dans UN salon : en rejoindre un autre le sort du premier, et l'hôte qui
// ouvre un second salon referme l'ancien (la liste montrait deux fois le même hôte).
// Serveur lancé à côté : npm run test:un-salon
const fs = require('fs');
const path = require('path');
const { io } = require('socket.io-client');
const URL = process.env.URL_TEST || 'http://localhost:7000';
const wait = (ms) => new Promise(r => setTimeout(r, ms));
let echecs = 0;
const ok = (c, t) => { console.log(`${c ? '✅' : '❌'} ${t}`); if (!c) echecs++; };
const graine = Date.now().toString(36);

const poste = (u, b, jeton) => fetch(URL + u, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(jeton ? { 'X-Host-Token': jeton } : {}) },
    body: JSON.stringify(b || {}),
}).then(r => r.json());
const ouvrir = (id) => poste('/admin/toggle-game', { lobbyMode: 'rush', playerId: id });
const etat = (code) => fetch(`${URL}/game/state?code=${code}`).then(r => r.json());
const liste = (nom) => fetch(`${URL}/api/salons-publics`).then(r => r.json()).then(d => d.salons.filter(s => s.hote === nom));

async function joueur(nom, id) {
    const s = io(URL, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    const j = { s, id: id || `us-${graine}-${nom}`, nom, ferme: 0, maj: null };
    s.on('game-deactivated', () => j.ferme++);
    s.on('lobby-update', (d) => { j.maj = d; });
    s.emit('register-authenticated', { playerId: j.id, username: nom });
    await wait(80);
    j.entrer = async (code, jeton) => { s.emit('join-lobby', { playerId: j.id, username: nom, code, hostToken: jeton }); await wait(300); };
    return j;
}

(async () => {
    const tous = [];
    const jetons = [];
    const nouveau = async (...a) => { const j = await joueur(...a); tous.push(j); return j; };
    const salon = async (id) => { const r = await ouvrir(id); jetons.push(r.hostToken); return r; };

    // 1. L'hôte ouvre un second salon sans fermer le premier, son ami le suit
    const hote = await nouveau('UsHote'); const ami = await nouveau('UsAmi');
    const a = await salon(hote.id);
    await hote.entrer(a.roomCode, a.hostToken); await ami.entrer(a.roomCode);
    const b = await salon(hote.id);
    await hote.entrer(b.roomCode, b.hostToken);
    ok(!(await etat(a.roomCode)).isActive, 'le premier salon est fermé');
    ok(ami.ferme === 1, 'l’ami resté dedans est prévenu');
    ok(hote.ferme === 0, 'l’hôte, lui, ne reçoit pas de fermeture');
    await ami.entrer(b.roomCode);
    ok((await liste('UsHote')).length === 1, 'la liste montre son salon une seule fois');
    ok(ami.maj && ami.maj.playerCount === 2, 'les deux sont bien dans le second');

    // 2. Un invité passe chez un autre hôte
    const autre = await nouveau('UsAutre');
    const c = await salon(autre.id);
    await autre.entrer(c.roomCode, c.hostToken); await ami.entrer(c.roomCode);
    ok((await etat(b.roomCode)).playerCount === 1, 'sa place est libérée dans l’ancien salon');
    ok((await etat(c.roomCode)).playerCount === 2, 'et il compte dans le nouveau');

    // 3. Recopier l'identifiant de l'hôte ne ferme pas son salon
    const faux = await nouveau('UsFaux', hote.id);
    await faux.entrer(c.roomCode);
    ok((await etat(b.roomCode)).isActive && hote.ferme === 0, 'un imposteur ne ferme pas le salon de l’hôte');

    // 4. En partie : la manche des autres continue, mais le salon n'est plus annoncé
    await ami.entrer(b.roomCode);
    await poste('/admin/start-game', {}, b.hostToken); await wait(400);
    const d = await salon(hote.id);
    await hote.entrer(d.roomCode, d.hostToken);
    const eb = await etat(b.roomCode);
    ok(eb.isActive && eb.inProgress, 'une partie en cours n’est pas coupée aux autres');
    ok((await liste('UsHote')).length === 1, 'et l’hôte n’apparaît qu’une fois');

    // 5. Deux appareils sur le même compte (la fonction du serveur, avec de faux salons)
    const src = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8').replace(/\r/g, '');
    const debut = src.indexOf('function quitterLesAutresSalons(');
    const corps = src.slice(debut, src.indexOf('\n}\n', debut) + 2);
    const essai = (o) => {
        const ancien = { roomCode: 'A', hostPlayerId: o.hote ? 'moi' : 'x', inProgress: !!o.enJeu, players: new Map([['pc', { playerId: 'moi' }]]), answers: new Map() };
        const neuf = { roomCode: 'B', hostPlayerId: o.hoteB ? 'moi' : 'y', players: new Map(), answers: new Map() };
        const rooms = new Map([['A', ancien], ['B', neuf]]);
        const f = new Function('rooms', 'socketInscrite', 'socketVivante', 'congedierSalon', 'broadcastLobbyUpdate', 'retirerSpectateur', 'codanime', 'diffuserReglagesCodanime', 'console', corps + '; return quitterLesAutresSalons;')(
            rooms, () => o.compte, () => true, (r) => rooms.delete(r.roomCode), () => {}, () => {}, {}, () => {}, { log() {} });
        f({ id: 'tel', leave() {} }, 'moi', neuf);
        return !rooms.has('A') ? 'ferme' : (ancien.players.size ? 'garde' : 'retire');
    };
    ok(essai({ hote: 1, hoteB: 1, compte: 1 }) === 'ferme', 'second salon ouvert depuis un autre appareil : l’ancien se ferme');
    ok(essai({ hote: 1, hoteB: 1, compte: 0 }) === 'garde', 'sans compte prouvé, on n’y touche pas');
    ok(essai({ hote: 1, hoteB: 1, compte: 1, enJeu: 1 }) === 'garde', 'une partie jouée sur l’autre appareil continue');
    ok(essai({ hote: 1, hoteB: 0, compte: 1 }) === 'garde', 'rejoindre un ami depuis le téléphone ne ferme pas le salon du PC');

    for (const j of jetons) await poste('/admin/toggle-game', {}, j).catch(() => {});
    for (const j of tous) j.s.close();
    console.log(echecs ? `\n❌ ${echecs} échec(s)` : '\n✅ Tout est bon');
    process.exit(echecs ? 1 : 0);
})();
