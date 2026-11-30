// 💣⌨️ Le réglage « Correcteur » de BombAnime.
//
// Ce qu on exige :
//   • il part a VRAI sur un salon neuf, et il figure dans `reglagesDuSalon`
//     (sans quoi il resterait fige d un salon a l autre) ;
//   • il voyage jusqu au joueur par « bombanime-config-updated » ;
//   • allume, « zorro » vaut ZORO ;
//   • eteint, « zorro » est REFUSE et « zoro » passe ;
//   • eteint, la forme souple tient TOUJOURS : « monkeydluffy » reste bon.
//     Ce n est pas une tolerance mais le meme nom sans ses points ;
//   • et il ne se change pas en pleine partie.
//
// ⚠️⚠️ AUCUNE MANCHE NE DOIT ALLER A SON TERME : le serveur local ecrit dans
// la base de PRODUCTION, et c est `emitBombanimeGameEnded` qui y ecrit. La
// premiere version de ce script y a laisse TROIS parties — elle jouait a deux
// avec le timer par defaut, soit 2 joueurs x 2 vies x 8 s = 32 s avant que
// tout le monde soit mort, et ses attentes depassaient ce budget.
//
// D ou les trois gardes ci-dessous, et il faut les trois :
//   • QUATRE joueurs et le timer AU MAXIMUM — 4 x 2 x 10 s, un budget de
//     80 s la ou les mesures en prennent une vingtaine ;
//   • des attentes BORNEES COURT (voir `LIMITE_TOUR` et `taper`) ;
//   • et une alarme sur « bombanime-game-ended » : si une manche finit
//     malgre tout, le script le DIT au lieu de passer au vert sur une ligne
//     ecrite en production.
const io = require('socket.io-client');
const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const dors = ms => new Promise(r => setTimeout(r, ms));

let ko = 0;
const dit = (l, ok, e) => { console.log((ok ? '✅ ' : '❌ ') + l + (e ? '  → ' + e : '')); if (!ok) ko++; };
const titre = t => console.log('\n── ' + t + ' ──');

const admin = (route, jeton, corps) => fetch(BASE + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
    body: JSON.stringify(corps || {}),
}).then(r => r.json().then(j => ({ status: r.status, body: j })));

const ouvrir = () => fetch(BASE + '/admin/toggle-game', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lobbyMode: 'bombanime', playerId: 'cr-hote' }),
}).then(r => r.json());

const fermer = j => fetch(BASE + '/admin/toggle-game', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': j }, body: '{}' });

// ⚠️ UNE MANCHE FINIE EST UNE LIGNE EN PRODUCTION. On la guette au lieu de
// l esperer : le drapeau est releve a la fin, et il fait echouer le script.
let manchesFinies = 0;

// Quatre joueurs dans le salon, chacun avec son carnet de ce qu il a recu.
async function attabler(code, prefixe) {
    const clients = [];
    for (let i = 0; i < 4; i++) {
        const s = io(BASE, { transports: ['websocket'] });
        const id = prefixe + i;
        await new Promise(r => s.on('connect', r));
        s.emit('register-authenticated', { playerId: id, username: 'J' + prefixe + i, avatarUrl: null });
        await dors(60);
        s.emit('join-lobby', { code, playerId: id, username: 'J' + prefixe + i });
        const c = { s, id, config: null, tours: [], pris: [], refus: [] };
        s.on('bombanime-config-updated', d => { c.config = d; });
        s.on('bombanime-turn-start', d => { c.tours.push(d); });
        s.on('bombanime-name-accepted', d => { c.pris.push(d); });
        s.on('bombanime-name-rejected', d => { c.refus.push(d); });
        if (i === 0) s.on('bombanime-game-ended', () => { manchesFinies++; });
        clients.push(c);
    }
    await dors(500);
    return clients;
}

// Rend le client dont c est le tour. L intro passe avant le premier tour, et
// sa duree n est pas un contrat : on ATTEND l evenement au lieu de dormir.
//
// ⚠️ `depuis` compte les tours DEJA vus, et il n est pas une precaution : le
// carnet garde le tour precedent une fraction de seconde apres une reponse
// acceptee. Sans lui, on relisait l ancien porteur et le nom suivant partait
// de la mauvaise socket — « not_your_turn », pour une raison qui n avait rien
// a voir avec ce qu on mesurait.
const LIMITE_TOUR = 9000;
async function aQuiLeTour(clients, depuis = 0, limiteMs = LIMITE_TOUR) {
    const t0 = Date.now();
    while (Date.now() - t0 < limiteMs) {
        if (clients[0].tours.length > depuis) {
            const d = clients[0].tours[clients[0].tours.length - 1];
            if (d && d.currentPlayerId) {
                const c = clients.find(x => x.id === d.currentPlayerId);
                if (c) return c;
            }
        }
        await dors(150);
    }
    return null;
}

// Tape un nom et rend ce que le serveur en a fait.
async function taper(clients, porteur, nom) {
    const avantPris = porteur.pris.length, avantRefus = porteur.refus.length;
    porteur.s.emit('bombanime-submit-name', { name: nom });
    for (let i = 0; i < 20; i++) {
        if (porteur.pris.length > avantPris) return { pris: porteur.pris[porteur.pris.length - 1] };
        if (porteur.refus.length > avantRefus) return { refus: porteur.refus[porteur.refus.length - 1] };
        await dors(100);
    }
    return {};
}

(async () => {
    let o = null;
    try {
        // ── 1. Le defaut, et la presence dans les reglages du salon ──
        titre('un salon neuf');
        o = await ouvrir();
        dit('le salon annonce « correcteur »', o.reglages.bombanime.correcteur !== undefined,
            String(o.reglages.bombanime.correcteur));
        dit('et il part a VRAI', o.reglages.bombanime.correcteur === true,
            String(o.reglages.bombanime.correcteur));

        const r1 = await admin('/admin/bombanime/set-correcteur', o.hostToken, { correcteur: false });
        dit('on peut l eteindre', r1.status === 200 && r1.body.correcteur === false, JSON.stringify(r1.body));
        await fermer(o.hostToken);

        o = await ouvrir();
        dit('un salon NEUF le remet a vrai', o.reglages.bombanime.correcteur === true,
            String(o.reglages.bombanime.correcteur));

        // ── 2. Il voyage jusqu au joueur ──
        titre('ce que le salon recoit');
        let clients = await attabler(o.roomCode, 'ca');
        await admin('/admin/bombanime/set-correcteur', o.hostToken, { correcteur: false });
        await dors(300);
        dit('« bombanime-config-updated » le porte',
            clients[0].config && clients[0].config.correcteur === false,
            JSON.stringify(clients[0].config && clients[0].config.correcteur));
        await admin('/admin/bombanime/set-correcteur', o.hostToken, { correcteur: true });
        await dors(300);
        dit('et il porte le retour a vrai',
            clients[0].config && clients[0].config.correcteur === true,
            JSON.stringify(clients[0].config && clients[0].config.correcteur));

        // ── 3. Allume : « zorro » vaut ZORO ──
        titre('correcteur ALLUME');
        await admin('/admin/bombanime/update-serie', o.hostToken, { serie: 'OnePiece' });
        // ⚠️ LE TIMER AU MAXIMUM, et ce n est pas un detail de confort : c est
        // lui qui achete le temps avant qu une manche puisse finir, donc avant
        // qu une ligne parte en production.
        await admin('/admin/bombanime/set-timer', o.hostToken, { timer: 10 });
        await admin('/admin/start-game', o.hostToken, {});
        let porteur = await aQuiLeTour(clients);
        dit('la manche part et quelqu un tient la bombe', !!porteur,
            porteur ? porteur.id : 'aucun tour recu');

        if (porteur) {
            const z = await taper(clients, porteur, 'zorro');
            dit('« zorro » est accepte', !!z.pris, z.refus ? 'refus : ' + z.refus.reason : 'ok');
            dit('et il est credite ZORO', z.pris && z.pris.name === 'ZORO',
                z.pris ? z.pris.name : '—');
        }

        // ⚠️ En pleine partie, le reglage ne bouge plus.
        const enCours = await admin('/admin/bombanime/set-correcteur', o.hostToken, { correcteur: false });
        dit('on ne l eteint pas en pleine partie', enCours.status === 400, 'HTTP ' + enCours.status);

        clients.forEach(c => c.s.close());
        await fermer(o.hostToken);   // ⚠️ la manche n ira pas a son terme

        // ── 4. Eteint : il faut ecrire juste ──
        titre('correcteur ETEINT');
        o = await ouvrir();
        await admin('/admin/bombanime/update-serie', o.hostToken, { serie: 'OnePiece' });
        await admin('/admin/bombanime/set-timer', o.hostToken, { timer: 10 });
        await admin('/admin/bombanime/set-correcteur', o.hostToken, { correcteur: false });
        clients = await attabler(o.roomCode, 'ce');
        await admin('/admin/start-game', o.hostToken, {});
        porteur = await aQuiLeTour(clients);
        dit('la manche part', !!porteur, porteur ? porteur.id : 'aucun tour recu');

        if (porteur) {
            const faux = await taper(clients, porteur, 'zorro');
            dit('« zorro » est REFUSE', !!faux.refus && faux.refus.reason === 'character_not_found',
                faux.pris ? 'accepte comme ' + faux.pris.name : (faux.refus || {}).reason);

            const juste = await taper(clients, porteur, 'zoro');
            dit('« zoro » passe toujours', !!juste.pris && juste.pris.name === 'ZORO',
                juste.pris ? juste.pris.name : 'refus : ' + ((juste.refus || {}).reason || '—'));

            // ⚠️ LA FORME SOUPLE N EST PAS UNE TOLERANCE. Le correcteur ne
            // touche que le TROISIEME etage ; la ponctuation et les espaces
            // ne comptent jamais, parce que « monkeydluffy » est le meme nom
            // et non une faute de frappe.
            // « zoro » vient de passer : la bombe a donc change de main.
            const suivant = await aQuiLeTour(clients, clients[0].tours.length);
            const souple = await taper(clients, suivant || porteur, 'monkeydluffy');
            dit('« monkeydluffy » reste bon, correcteur eteint',
                !!souple.pris && souple.pris.name === 'MONKEY D LUFFY',
                souple.pris ? souple.pris.name : 'refus : ' + ((souple.refus || {}).reason || '—'));
        }

        clients.forEach(c => c.s.close());

        titre('et rien n est parti en base');
        dit('aucune manche n est allee a son terme', manchesFinies === 0,
            manchesFinies ? manchesFinies + ' partie(s) ECRITE(S) en production — rallonge le budget' : '');
    } catch (e) {
        ko++;
        console.error('✗ ' + e.message + '\n' + e.stack);
    } finally {
        // ⚠️ Dans TOUS les cas : un salon de test laisse ouvert reste visible
        // sur l accueil de production.
        if (o && o.hostToken) await fermer(o.hostToken).catch(() => {});
        console.log(ko ? '\n' + ko + ' echec(s)' : '\n✨ le correcteur se regle, et ne regle que la tolerance');
        process.exit(ko ? 1 : 0);
    }
})();
