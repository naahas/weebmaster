// ════════════════════════════════════════════════════════════
// ⚔️ CLASH DE BOUT EN BOUT — serveur lancé à côté
// ════════════════════════════════════════════════════════════
// Une vraie partie, jouée par de vraies sockets. Ce que la suite du moteur
// ne peut pas voir : le salon qui s'ouvre, le mode qui démarre, le duel qui
// arrive, le choix qui part — et surtout LA FUITE. Ni `clash-duel`, ni
// `clash-reprise`, ni `/game/state` ne doivent porter le chiffre caché.
//
// ⚠️ CETTE SUITE NE TERMINE JAMAIS LA PARTIE, volontairement. `terminer`
// appelle `recordFinishedGame`, qui écrit dans la base — et le serveur
// local écrit dans celle de PRODUCTION. On joue quelques duels, puis on se
// déconnecte : rien n'entre dans l'historique public.
//
//   npm start   (dans un autre terminal)
//   npm run test:clash-salon

const { io } = require('socket.io-client');
const MDP = require('./mdp-hote');

const PORT = process.env.TEST_PORT || process.env.PORT || 7000;
const BASE = 'http://localhost:' + PORT;

let ok = 0, ko = 0;
const dire = (bon, texte, detail) => {
    console.log((bon ? '✅ ' : '❌ ') + texte + (detail ? ' → ' + detail : ''));
    bon ? ok++ : ko++;
};
const titre = (t) => console.log('\n═══ ' + t + ' ═══\n');
const dodo = (ms) => new Promise((r) => setTimeout(r, ms));

function brancher(code, pseudo, id) {
    return new Promise((resolve) => {
        const s = io(BASE, { transports: ['websocket'], forceNew: true });
        // ⚠️ `fins` et `desactive` existent pour prouver une ABSENCE : Clash
        // n'a pas de podium (Adem, 6 déc. 2026). Un test qui ne compte que ce
        // qui arrive ne peut pas voir un écran de fin revenir par mégarde.
        const recu = { duels: [], verdicts: [], depart: null, reprise: null,
                       fins: [], desactive: false };
        s.on('connect', () => {
            s.emit('register-authenticated', { playerId: id, username: pseudo, avatar: 'goku.webp' });
            setTimeout(() => {
                s.emit('join-lobby', { code, playerId: id, username: pseudo, avatar: 'goku.webp' });
                setTimeout(() => resolve({ s, recu, id, pseudo }), 350);
            }, 150);
        });
        s.on('clash-game-started', (d) => { recu.depart = d; });
        s.on('clash-duel', (d) => { recu.duels.push(d); });
        s.on('clash-verdict', (d) => { recu.verdicts.push(d); });
        s.on('clash-reprise', (d) => { recu.reprise = d; });
        s.on('clash-fin', (d) => { recu.fins.push(d); });
        s.on('game-deactivated', () => { recu.desactive = true; });
    });
}

(async () => {
    titre('1. OUVRIR UN SALON EN CLASH');

    const ouverture = await (await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motDePasse: MDP, lobbyMode: 'clash', playerId: 'hote-clash' }),
    })).json();
    const jeton = ouverture.hostToken;
    const code = ouverture.roomCode;
    dire(!!jeton, 'le salon s’ouvre et rend un jeton', code);
    if (!jeton) { console.log('\n💥 ' + JSON.stringify(ouverture)); process.exit(1); }

    titre('2. LES RÉGLAGES — DEUX, ET PAS CEUX DE BOMBANIME');

    const r0 = ouverture.reglages || {};
    dire(!!r0.clash, 'les réglages du salon portent la section « clash »');
    // ⚠️ « DEUX NOUVEAUX » PAR DÉFAUT, et pas « le gagnant reste » : celui-ci
    // garde la carte qui VAUT LE PLUS, donc le tenant monte en popularité
    // jusqu'à se figer sur un personnage que plus rien ne bat. Si ce défaut
    // repasse à `reste`, le mode redevient prévisible au bout de dix manches.
    dire(r0.clash && r0.clash.sousMode === 'nouveaux', '⚠️ deux nouveaux à chaque duel, par défaut',
         String(r0.clash && r0.clash.sousMode));
    // ⚠️ PLUS DE RÉGLAGE « PERSONNAGES », retiré le 5 décembre 2026 : le
    // vivier est TOUJOURS entier. Les filtres qui le remplaceront choisiront
    // par le sens (une série, les protagonistes), pas par le rang. Si un
    // `vivier` reparaît dans les réglages, un cap numérique est revenu.
    dire(r0.clash && !('vivier' in r0.clash), '⚠️ et AUCUN réglage « vivier » — le casting est entier');
    // ⚠️ `reglagesDuSalon` porte TOUTES les sections quel que soit le mode —
    // c'est le gabarit qui filtre, pas la charge utile. Le défaut du tiroir
    // (Clash héritait de « Série », « Mèche », « Mouvement ») venait d'un
    // `v-else` fourre-tout dans home.html, pas d'ici. Ce qui se vérifie à ce
    // niveau, c'est seulement que Clash a bien SA section.
    dire(r0.clash && ['sousMode', 'montee'].every((k) => k in r0.clash),
         'et elle porte les deux réglages',
         r0.clash ? Object.keys(r0.clash).join(', ') : '-');

    const admin = async (chemin, corps) => {
        const r = await fetch(BASE + chemin, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
            body: JSON.stringify(corps || {}),
        });
        return { statut: r.status, corps: await r.json().catch(() => ({})) };
    };
    let a = await admin('/admin/clash/set-sous-mode', { sousMode: 'nouveaux' });
    dire(a.statut === 200 && a.corps.sousMode === 'nouveaux', 'le sous-mode se change');
    a = await admin('/admin/clash/set-sous-mode', { sousMode: 'pizza' });
    dire(a.statut === 400, 'un sous-mode inventé est refusé');
    a = await admin('/admin/clash/set-vivier', { vivier: 120 });
    dire(a.statut === 404, '⚠️ la route du vivier n’existe plus', `HTTP ${a.statut}`);
    dire(r0.clash && r0.clash.montee === true, 'la montée est active par défaut');
    a = await admin('/admin/clash/set-montee', { montee: false });
    dire(a.statut === 200 && a.corps.montee === false, 'la montée se débranche');
    await admin('/admin/clash/set-montee', { montee: true });
    await admin('/admin/clash/set-sous-mode', { sousMode: 'nouveaux' });

    titre('3. UN SEUL JOUEUR, PUIS LE DÉPART');

    const ada = await brancher(code, 'Ada', 'j-ada');
    // 🚪 Un second joueur, et il a un seul rôle : prouver qu'un départ ne
    // coupe QUE celui qui part. Sans lui, « quitter, c'est finir » ne se
    // distingue pas de « quitter ferme le salon ».
    const bob = await brancher(code, 'Bob', 'j-bob');
    const depart = await (await fetch(BASE + '/admin/start-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
        body: JSON.stringify({}),
    })).json();
    dire(depart.success === true, 'la partie démarre à un seul joueur', JSON.stringify(depart));
    dire(depart.mode === 'clash', 'et c’est bien Clash qui répond');
    await dodo(500);

    // ⚠️ L'ÉVÉNEMENT D'OUVERTURE EST CE QUI FAIT ENTRER DANS LA PARTIE. Il
    // s'appelait `clash-depart` et personne ne l'écoutait : la partie
    // démarrait côté serveur, l'hôte restait sur l'écran du salon et devait
    // rafraîchir pour voir le jeu. Si cette ligne tombe, le bug est revenu.
    dire(!!ada.recu.depart, '⚠️ l’ouverture « clash-game-started » est diffusée');
    dire(ada.recu.depart && ada.recu.depart.sousMode === 'nouveaux', 'et elle porte le sous-mode',
         ada.recu.depart ? ada.recu.depart.sousMode : '-');
    dire(ada.recu.duels.length === 1, 'un duel est arrivé', String(ada.recu.duels.length));
    const d1 = ada.recu.duels[0] || {};
    dire(!!(d1.gauche && d1.droite), 'avec ses deux cartes');
    dire(!!(d1.gauche && d1.gauche.img && d1.gauche.nom), 'portrait et nom compris');

    titre('3. ⚠️ LA FUITE');

    dire(d1.gauche && d1.gauche.valeur === undefined, 'la carte de gauche voyage SANS son chiffre');
    dire(d1.droite && d1.droite.valeur === undefined, 'celle de droite non plus');
    dire(!/\bvaleur\b/.test(JSON.stringify(d1)), 'aucun champ « valeur » dans la charge utile');

    ada.s.emit('clash-get-state');
    await dodo(300);
    const rep = ada.recu.reprise || {};
    dire(rep.active === true, 'la reprise répond');
    dire(rep.duel && rep.duel.droite && rep.duel.droite.valeur === undefined,
         '⚠️ et elle ne divulgue pas le chiffre caché non plus');

    const etat = await (await fetch(BASE + '/game/state?code=' + code)).json();
    const texte = JSON.stringify(etat);
    dire(!/"favoris"/.test(texte), '⚠️ /game/state ne porte aucun « favoris »');
    dire(!/clash-favoris/.test(texte), 'ni le nom du fichier du vivier');

    titre('4. JOUER TROIS DUELS');

    for (let i = 0; i < 3; i++) {
        ada.s.emit('clash-choix', { cote: 'gauche' });
        await dodo(320);
        const v = ada.recu.verdicts[i];
        if (!v) { dire(false, `duel ${i + 1} : aucun verdict`); break; }
        dire(typeof v.juste === 'boolean', `duel ${i + 1} : le verdict tombe`,
             `${v.juste ? 'juste' : 'raté'}, série ${v.serie}`);
        dire(v.gauche.valeur > 0 && v.droite.valeur > 0,
             `duel ${i + 1} : les deux chiffres sortent À LA RÉPONSE`);
        dire(v.perdant === (v.gauche.valeur < v.droite.valeur ? 'gauche' : 'droite'),
             `duel ${i + 1} : la carte qui casse est la moins aimée`);
        ada.s.emit('clash-suivant');
        await dodo(320);
    }
    dire(ada.recu.duels.length >= 3, 'les duels se sont enchaînés', String(ada.recu.duels.length));

    titre('5. QUITTER, C’EST FINIR — ET SANS PODIUM');

    // 🚪 Décision d’Adem du 6 déc. 2026 : il n’y a pas de fin de partie. Le
    // seul moment où ça s’arrête est celui où l’on s’en va.
    //
    // ⚠️ ET SON ENTRÉE DOIT SURVIVRE À SON DÉPART. Elle porte son record, que
    // la récolte du classement lit à la fermeture du salon : `quitter`
    // l’effaçait, et le palmarès du partant valait zéro. Le défaut ne se
    // voyait nulle part — le mode marchait, il ne classait simplement personne.
    const duelsBobAvant = bob.recu.duels.length;
    ada.s.emit('leave-lobby', { playerId: ada.id, username: 'Ada' });
    await dodo(500);
    dire(!ada.recu.fins.length, '⚠️ quitter ne renvoie AUCUN podium au partant');
    dire(!bob.recu.desactive, '⚠️ et ça ne coupe PAS la partie de celui qui reste');

    // Bob continue : la preuve que le départ d’un non-hôte n’arrête que lui.
    bob.s.emit('clash-choix', { cote: 'gauche' });
    await dodo(320);
    bob.s.emit('clash-suivant');
    await dodo(320);
    dire(bob.recu.duels.length > duelsBobAvant,
         '… il reçoit même un duel de plus après le départ d’Ada',
         duelsBobAvant + ' → ' + bob.recu.duels.length);

    titre('6. L’HÔTE REFERME — ET LÀ NON PLUS, PAS D’ÉCRAN DE FIN');

    // ⚠️ C’est la vraie porte de sortie, et celle de TOUS les modes :
    // « l’hôte referme son salon, il n’a rien à annoncer » (app.js). C’est
    // elle qui appelle `terminer`, donc la seule qui récolte les records.
    const ferme = await (await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
        body: JSON.stringify({ motDePasse: MDP, playerId: 'hote-clash' }),
    })).json();
    dire(ferme && ferme.isActive === false, 'le salon se referme',
         JSON.stringify(ferme).slice(0, 60));
    await dodo(500);
    dire(!bob.recu.fins.length,
         '⚠️ AUCUN podium n’atteint les joueurs restants',
         bob.recu.fins.length + ' message(s) de fin');
    dire(bob.recu.desactive === true,
         '… c’est `game-deactivated` qui les ramène au lobby, comme partout ailleurs');
    bob.s.close();

    console.log(`\n${ok} verts, ${ko} rouge${ko > 1 ? 's' : ''}`);
    process.exit(ko ? 1 : 0);
})();
