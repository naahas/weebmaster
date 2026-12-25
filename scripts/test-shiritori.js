// 🔤 Le réglage Shiritori de BombAnime, sur une VRAIE manche.
//
// L'hôte et le bot (Master) jouent en Naruto. L'hôte répond à chaque tour avec
// un nom de la banque qui commence par la lettre annoncée ; le bot se débrouille
// seul (il passe par la même validation). Ce qu'on vérifie :
//   · le réglage s'ouvre, se lit dans /game/state, et se ferme ;
//   · chaque nom accepté commence par la lettre imposée au tour d'avant ;
//   · la lettre suivante est la DERNIÈRE lettre du nom accepté, ou libre (null)
//     seulement s'il ne reste aucun perso qui commence par elle ;
//   · une mauvaise lettre est refusée (`wrong_letter`) ;
//   · un rafraîchissement retrouve la lettre imposée et la bulle qui la porte ;
//   · après une explosion, la lettre repart libre.
const { io } = require('socket.io-client');
const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const wait = ms => new Promise(r => setTimeout(r, ms));
const NARUTO = require('../bombdata.json').Character.Naruto;

const lettres = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
const prem = n => lettres(n)[0];
const der = n => { const s = lettres(n); return s[s.length - 1]; };

let jeton = '', code = '';
const post = (p, b) => fetch(BASE + p, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
    body: JSON.stringify(b || {}),
}).then(r => r.json().then(j => {
    if (j.hostToken) jeton = j.hostToken;
    if (j.roomCode) code = j.roomCode;
    return { status: r.status, body: j };
}));

let ko = 0;
const check = (l, ok, extra) => {
    console.log(`${ok ? '✅' : '❌'} ${l}${extra !== undefined ? ' → ' + extra : ''}`);
    if (!ok) ko++;
};

(async () => {
    await post('/admin/toggle-game', { lobbyMode: 'bombanime' });
    await post('/admin/bombanime/update-serie', { serie: 'Naruto' });
    await post('/admin/bombanime/set-timer', { timer: 6 });
    await post('/admin/bombanime/set-lives', { lives: 2 });
    console.log('salon ' + code + '\n');

    console.log('── le réglage ──');
    let r = await post('/admin/bombanime/set-shiritori', { shiritori: true });
    check('la route l allume', r.body.shiritori === true);
    let etat = await fetch(BASE + '/game/state?code=' + code).then(x => x.json());
    check('/game/state le dit', JSON.stringify(etat).includes('"shiritori":true'));

    const s = io(BASE);
    await new Promise(res => s.on('connect', res));
    // 🪑 Le jeton de siège, remis à l'entrée : le rafraîchissement doit le présenter.
    const sieges = {};
    s.on('siege', d => { if (d && d.roomCode && d.jeton) sieges[d.roomCode] = d.jeton; });
    s.emit('register-authenticated', { playerId: 'h1', username: 'Hote' });
    await wait(150);
    s.emit('join-lobby', { playerId: 'h1', username: 'Hote', code });
    await wait(500);
    s.emit('bombanime-toggle-bot', { actif: true, hostToken: jeton });
    await wait(300);

    console.log('\n── la manche ──');
    const dits = new Set();
    let lettre = null, monTour = false, refusLettre = false, rejouer = null, testeFaute = false;
    const chaine = [], fautes = [], explosions = [];
    let libreApresExplosion = null, attendExplosion = false;

    s.on('bombanime-turn-start', d => {
        if (attendExplosion) { libreApresExplosion = d.lettreImposee === null; attendExplosion = false; }
        lettre = d.lettreImposee;
        monTour = d.currentPlayerId === 'h1';
        if (monTour && rejouer !== 'stop') jouer();
    });
    s.on('bombanime-name-accepted', d => {
        dits.add(d.name);
        if (lettre && prem(d.name) !== lettre) fautes.push(`${d.name} accepté sur ${lettre}`);
        const attendue = der(d.name);
        if (d.lettreImposee !== null && d.lettreImposee !== attendue) fautes.push(`${d.name} → ${d.lettreImposee} (attendu ${attendue})`);
        chaine.push(`${d.playerUsername}:${d.name}→${d.lettreImposee || 'libre'}`);
    });
    s.on('bombanime-name-rejected', d => { if (d.reason === 'wrong_letter') refusLettre = true; if (monTour) setTimeout(jouer, 50); });
    s.on('bombanime-explosion', d => { explosions.push(d.playerUsername); attendExplosion = true; });

    const essais = new Set();
    function jouer() {
        if (!monTour || rejouer === 'stop') return;
        // Une fois : tenter une mauvaise lettre, pour voir le refus.
        if (lettre && !testeFaute) {
            testeFaute = true;
            const faux = NARUTO.find(n => prem(n) && prem(n) !== lettre && !dits.has(n));
            s.emit('bombanime-submit-name', { name: faux });
            return;
        }
        const n = NARUTO.find(x => (!lettre || prem(x) === lettre) && !dits.has(x.toUpperCase()) && !essais.has(x));
        if (!n) return;            // plus rien : la bombe lui explosera dessus
        essais.add(n);
        s.emit('bombanime-submit-name', { name: n });
    }

    const depart = await post('/admin/start-game', {});
    check('la manche démarre', depart.body.success === true, depart.body.error || 'ok');
    await wait(9000);

    // ── le rafraîchissement, en pleine chaîne ──
    console.log('\n── rafraîchissement ──');
    const s2 = io(BASE);
    await new Promise(res => s2.on('connect', res));
    const reprise = new Promise(res => s2.on('bombanime-state', res));
    // Comme le vrai client : on se réenregistre, puis on rejoint le salon.
    s2.emit('register-authenticated', { playerId: 'h1', username: 'Hote', roomCode: code, sieges });
    await wait(400);
    s2.emit('bombanime-get-state');
    const st = await Promise.race([reprise, wait(3000).then(() => null)]);
    check('l état de reprise arrive', !!st);
    if (st) {
        check('il porte le réglage', st.shiritori === true);
        check('et la lettre imposée du moment', st.lettreImposee === lettre, `${st.lettreImposee} / ${lettre}`);
        check('et la bulle qui la porte', !!st.lettreDe || st.lettreImposee === null, st.lettreDe);
    }
    s2.close();
    // La socket d'origine a été remplacée : l'hôte ne joue plus, la bombe finira par lui exploser dessus.
    rejouer = 'stop';
    await wait(14000);

    console.log('\n   chaîne : ' + chaine.slice(0, 14).join('  '));
    console.log('   explosions : ' + JSON.stringify(explosions));
    check('la chaîne a avancé', chaine.length >= 4, chaine.length);
    check('chaque nom commence par la lettre imposée, et la suivante est sa dernière', !fautes.length, fautes.join(' ; ') || 'ok');
    check('une mauvaise lettre est refusée (wrong_letter)', refusLettre);
    check('il y a eu une explosion', explosions.length > 0, explosions.length);
    if (libreApresExplosion !== null) check('après une explosion, la lettre repart libre', libreApresExplosion);

    s.close();
    await post('/admin/bombanime/set-shiritori', { shiritori: false });
    await post('/admin/toggle-game', {});
    console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ tout passe');
    process.exit(ko ? 1 : 0);
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });
