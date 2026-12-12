// 🎵 Rush Opening — le Rush, joué sur des extraits d'openings.
//
// Ce qui se mesure ici :
//   1. le réglage « Contenu » vaut Portraits par défaut, et passe à Openings ;
//   2. ⭐ ce qui voyage sur le fil ne dit PAS la réponse : ni nom de série, ni
//      nom de fichier, ni identifiant Deezer — l'image et le son passent sous
//      jeton ;
//   3. le son se télécharge vraiment par `/son/<jeton>`, et un jeton inventé
//      rend 404 ;
//   4. les suggestions : un titre tapé rend l'œuvre, une seule ligne par
//      franchise ;
//   5. choisir la bonne suggestion compte ; la mauvaise est REFUSÉE sans rien
//      casser — seuls la limite et « passer » cassent ;
//   6. ⭐ la révélation de l'extrait fini part APRÈS coup (`precedent`), avec
//      son issue ;
//   7. taper le nom suffit aussi, sans passer par la liste ;
//   8. deux extraits du même anime ont au moins DEUX autres entre eux.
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

const solution = async (playerId) => {
    const r = await post('/admin/rush/solution', { playerId });
    return r.body;
};

const brancher = async (id, nom) => {
    const s = io(BASE, { transports: ['websocket'] });
    await new Promise(r => s.on('connect', r));
    const vu = { portraits: [], departs: [], brut: [] };
    const j = {};
    s.on('rush-portrait', (x) => vu.portraits.push(x));
    s.on('rush-choix-faux', () => { j.faux = (j.faux || 0) + 1; });
    s.on('rush-game-started', (x) => vu.departs.push(x));
    s.onAny((evt, x) => { if (evt.startsWith('rush')) vu.brut.push(JSON.stringify(x)); });
    s.emit('register-authenticated', { playerId: id, username: nom });
    await wait(120);
    s.emit('join-lobby', { playerId: id, username: nom, code });
    Object.assign(j, { s, id, nom, vu });
    return j;
};
const dernier = (j) => j.vu.portraits[j.vu.portraits.length - 1];
const suggerer = (j, texte) => new Promise(r => j.s.emit('rush-suggerer', texte, r));

(async () => {
    await post('/admin/toggle-game', { lobbyMode: 'rush' });

    // ── 1. Le réglage ──
    let e = await etat();
    check('le contenu vaut Portraits par défaut', e.rush && e.rush.contenu === 'portraits',
        e.rush ? String(e.rush.contenu) : 'pas de bloc rush');
    check('les comptes de chansons sont annoncés', e.rush && e.rush.opComptes && e.rush.opComptes.OP > 0,
        JSON.stringify(e.rush && e.rush.opComptes));
    const refus = await post('/admin/rush/set-contenu', { contenu: 'pizza' });
    check('un contenu inventé est refusé', refus.status >= 400, String(refus.status));
    await post('/admin/rush/set-contenu', { contenu: 'openings' });
    await post('/admin/rush/set-optype', { opType: 'tout' });
    e = await etat();
    check('le contenu passe à Openings', e.rush.contenu === 'openings' && e.rush.opType === 'tout',
        e.rush.contenu + ' / ' + e.rush.opType);

    const a = await brancher('ro1', 'Oreille');
    await wait(500);

    // Hors manche, pas de suggestions.
    const horsManche = await suggerer(a, 'shingeki');
    check('pas de suggestions hors manche', !horsManche || horsManche.length === 0,
        JSON.stringify(horsManche));

    const depart = await post('/admin/start-game', {});
    check('la manche démarre', depart.body.success === true, depart.body.error || 'ok');
    await wait(600);

    const d0 = a.vu.departs[a.vu.departs.length - 1] || {};
    check('le départ annonce le contenu', d0.contenu === 'openings', String(d0.contenu));

    // ── 2. Ce qui voyage ──
    const p0 = dernier(a);
    check('le premier extrait arrive', p0 && p0.portrait && p0.portrait.son && p0.portrait.img,
        JSON.stringify(p0 && p0.portrait));
    check('l\'image est sous jeton', /^\/pic\/[a-f0-9]+/.test(p0.portrait.img), p0.portrait.img);
    check('le son est sous jeton', /^\/son\/[a-f0-9]+$/.test(p0.portrait.son), p0.portrait.son);
    check('le premier extrait n\'a pas de révélation', !p0.precedent);
    const sol = await solution(a.id);
    const fil = a.vu.brut.join('\n').toLowerCase();
    check('⭐ le nom de la série ne voyage pas', sol.nom && !fil.includes(sol.nom.toLowerCase()), sol.nom);
    check('⭐ aucun identifiant Deezer ni fichier de jaquette', !/deezer|animepic|\.webp/.test(fil));

    // ── 3. Le son ──
    const r = await fetch(BASE + p0.portrait.son);
    const corps = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
    check('le son se télécharge', r.ok && corps.length > 50000,
        r.status + ' · ' + corps.length + ' octets · ' + r.headers.get('content-type'));
    const faux = await fetch(BASE + '/son/' + 'a'.repeat(40));
    check('un jeton inventé rend 404', faux.status === 404, String(faux.status));

    // ── 4. Les suggestions ──
    const snk = await suggerer(a, 'shingeki');
    check('« shingeki » rend des suggestions', Array.isArray(snk) && snk.length > 0, JSON.stringify(snk));
    const ws = (snk || []).map(o => o.w);
    check('une seule ligne par œuvre', new Set(ws).size === ws.length);
    const court = await suggerer(a, 'a');
    check('une lettre seule ne rend rien d\'absurde', Array.isArray(court) && court.length <= 5,
        String(court && court.length));

    // ── 5. La bonne suggestion ──
    const bonne = await suggerer(a, sol.nom.slice(0, 6));
    const laBonne = (bonne || []).find(o => o.w === sol.w);
    check('la bonne œuvre figure dans les suggestions', !!laBonne,
        sol.nom + ' → ' + JSON.stringify(bonne));
    a.s.emit('rush-choix', { w: sol.w });
    await wait(400);
    const p1 = dernier(a);
    check('la bonne suggestion compte', p1.reussi === true && p1.serie === 1,
        'reussi=' + p1.reussi + ' série=' + p1.serie);
    check('⭐ la révélation part après coup', p1.precedent && p1.precedent.issue === 'trouve'
        && p1.precedent.serie === sol.nom, JSON.stringify(p1.precedent));
    check('un nouvel extrait, un nouveau son', p1.portrait.son !== p0.portrait.son);

    // ── 7. Taper le nom suffit ──
    const sol2 = await solution(a.id);
    a.s.emit('rush-saisie', { texte: sol2.nom });
    await wait(400);
    const p2 = dernier(a);
    check('taper le nom compte aussi', p2.reussi === true && p2.serie === 2,
        sol2.nom + ' → reussi=' + p2.reussi + ' série=' + p2.serie);

    // ── 5 bis. La mauvaise suggestion casse ──
    const sol3 = await solution(a.id);
    a.s.emit('rush-choix', { w: sol3.w + 1 });
    await wait(400);
    const p3 = dernier(a);
    check('⭐ une mauvaise suggestion NE casse PAS la série', p3 === p2 && a.faux === 1,
        'portraits reçus ' + a.vu.portraits.length + ', refus ' + a.faux);
    // Le bouton « passer », lui, casse.
    a.s.emit('rush-passer');
    await wait(400);
    const p3b = dernier(a);
    check('« passer » casse la série', p3b.reussi === false && p3b.serie === 0,
        'reussi=' + p3b.reussi + ' série=' + p3b.serie);
    check('sa révélation dit « raté »', p3b.precedent && p3b.precedent.issue === 'rate', JSON.stringify(p3b.precedent));

    // ── Le joker ──
    a.s.emit('rush-joker');
    await wait(400);
    const p4 = dernier(a);
    check('le joker révèle aussi', p4.joker === true && p4.precedent && p4.precedent.issue === 'joker',
        JSON.stringify(p4.precedent));

    // ── L'écart : deux extraits du même anime ont au moins deux autres entre eux ──
    await wait(1050);   // le « passer » du contrôle précédent bloque encore une seconde
    const suite = [];
    for (let i = 0; i < 30; i++) {
        suite.push((await solution(a.id)).w);
        a.s.emit('rush-passer');
        await wait(1050);   // « passer » a un délai d une seconde côté serveur
    }
    const proches = suite.filter((w, i) => i > 0 && (suite[i - 1] === w || suite[i - 2] === w)).length;
    check('⭐ jamais le même anime à moins de deux extraits d’écart', proches === 0,
        proches + ' rapprochement(s) sur ' + suite.length + ' extraits');

    // ── Retour aux portraits ──
    a.s.disconnect();
    await post('/admin/close-room', {}).catch(() => {});
    console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ tout passe');
    process.exit(ko ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
