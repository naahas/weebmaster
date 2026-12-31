// ════════════════════════════════════════════════════════════
// ⚔️ CLASH DE BOUT EN BOUT — serveur lancé à côté
// ════════════════════════════════════════════════════════════
// Une vraie partie, jouée par de vraies sockets. Ce que la suite du moteur
// ne peut pas voir : le salon qui s'ouvre, le mode qui démarre, le duel qui
// arrive, le choix qui part — et surtout LA FUITE. Ni `clash-duel`, ni
// `clash-reprise`, ni `/game/state` ne doivent porter le chiffre caché.
//
// ⚠️ ELLE REFERME SES SALONS, DONC ELLE TERMINE SES PARTIES (sections 6 et
// 7) : `toggle-game` appelle `terminer`, qui appelle `recordFinishedGame`.
// Ce qui l'empêche d'écrire dans la base de PRODUCTION — la même des deux
// côtés — n'est donc pas cette suite, c'est `SANS_HISTORIQUE` (server.js,
// 5 déc. 2026), qui coupe les insertions hors production. Cet en-tête
// affirmait l'inverse (« ne termine jamais la partie »), et c'était faux
// depuis que la section 6 existe : refermer le salon EST ce qu'elle éprouve.
// ⚠️ Ne pas lancer avec `HISTORIQUE_LOCAL=1` : ces parties entreraient dans
// l'historique public et dans le palmarès du site.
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
        // ⚔️ Depuis le 10 déc. 2026 le podium existe (Marathon à N duels,
        // Survie, ou « Terminer ») ; `fins` prouve maintenant qu'il NE part
        // PAS quand on quitte ou quand l'hôte referme.
        const recu = { duels: [], verdicts: [], depart: null, reprise: null,
                       fins: [], desactive: false, votes: [] };
        s.on('clash-vote', (d) => { recu.votes.push(d); });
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
    // 🎯 L'AXE COMPARÉ. ⚠️ `fans` par défaut : c'est le mode d'origine, et le
    // seul qui compte au palmarès. Si ce défaut bascule, toutes les parties
    // sortent du classement sans que rien ne le dise.
    dire(r0.clash && r0.clash.theme === 'fans', '🎯 l’axe comparé vaut « fans » par défaut',
         String(r0.clash && r0.clash.theme));
    // ⚠️ ET LA LISTE PART AVEC, comme celle des filtres : le tiroir ne la
    // recopie pas. Sans elle, la ligne « Thème » s'afficherait sans un seul
    // bouton — un réglage visible et inatteignable.
    dire(Array.isArray(r0.clash && r0.clash.themes) && r0.clash.themes.length >= 2
         && r0.clash.themes.every((t) => t.id && t.nom && t.unite),
         '… et la LISTE des axes voyage avec, nom et unité compris',
         JSON.stringify(r0.clash && r0.clash.themes));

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

    // 🎯 ⚠️ LE THÈME, ET LE PIÈGE QUI VIENT AVEC : LES FILTRES SONT PAR AXE.
    // « Protagonistes » n'a aucun sens sur des séries. Un salon posé dessus
    // qui bascule sur les épisodes garderait un filtre que le tirage ignore
    // (`vivierDe` retombe sur « tout ») pendant que le tiroir l'affiche
    // encore actif — un mensonge à l'écran, pire qu'une panne.
    a = await admin('/admin/clash/set-filtre', { filtre: 'protagonistes' });
    dire(a.statut === 200, 'on pose « Protagonistes » sur l’axe des favoris');
    a = await admin('/admin/clash/set-theme', { theme: 'episodes' });
    dire(a.statut === 200 && a.corps.theme === 'episodes', '🎯 l’axe des épisodes se choisit',
         JSON.stringify(a.corps));
    let st = await (await fetch(BASE + '/game/state?code=' + code)).json();
    dire(st.clash && st.clash.theme === 'episodes', '… et `/game/state` le dit',
         String(st.clash && st.clash.theme));
    dire(st.clash && st.clash.filtre === 'tout',
         '⚠️ … et le filtre est REMIS À « TOUT » par la bascule',
         String(st.clash && st.clash.filtre));
    // ⚠️ Et la route refuse maintenant le filtre de l'autre axe : si elle
    // l'acceptait, le garde-fou ci-dessus ne serait qu'un coup de balai.
    a = await admin('/admin/clash/set-filtre', { filtre: 'protagonistes' });
    dire(a.statut === 400, '⚠️ … et « Protagonistes » y est désormais REFUSÉ',
         `HTTP ${a.statut}`);
    a = await admin('/admin/clash/set-theme', { theme: 'tailles' });
    dire(a.statut === 400, 'un axe inventé est refusé', `HTTP ${a.statut}`);
    // ⚠️ ON REVIENT AUX FAVORIS : tout ce qui suit (« la carte qui casse est
    // la moins aimée », l'absence du mot « favoris » dans `/game/state`) lit
    // l'axe d'origine. L'axe des épisodes a sa section à lui, tout en bas,
    // dans un salon à part — un test qui change un réglage sans le rendre
    // laisse ses voisins échouer pour une raison qui n'est pas la leur.
    a = await admin('/admin/clash/set-theme', { theme: 'fans' });
    dire(a.statut === 200 && a.corps.theme === 'fans', '… et l’on revient aux favoris');

    // ⚔️ MARATHON ET SURVIE (10 déc. 2026). ⚠️ Les sections 3 à 6 éprouvent
    // les duels PROPRES À CHACUN, au rythme du test : on éteint donc les duels
    // communs et le chrono, et l'on remet l'infini (sinon l'arrivée de Bob
    // passerait le salon à 30). La section 8 joue les duels communs.
    a = await admin('/admin/clash/reglage', { cle: 'mode', valeur: 'pizza' });
    dire(a.statut === 400, '⚔️ un mode inventé est refusé', `HTTP ${a.statut}`);
    a = await admin('/admin/clash/reglage', { cle: 'nbDuels', valeur: 17 });
    dire(a.statut === 400, '… un nombre de duels inventé aussi', `HTTP ${a.statut}`);
    a = await admin('/admin/clash/reglage', { cle: 'communs', valeur: false });
    dire(a.statut === 200 && a.corps.communs === false, 'les duels communs se débranchent');
    await admin('/admin/clash/reglage', { cle: 'chrono', valeur: false });
    await admin('/admin/clash/reglage', { cle: 'nbDuels', valeur: 0 });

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

    titre('7. 🎯 L’AXE DES ÉPISODES, DANS SON PROPRE SALON');

    // 🎯 Ce que la suite du moteur ne peut PAS voir, et c'est tout l'intérêt
    // de le refaire ici : que le serveur SERVE vraiment `/animepic/`. Le
    // moteur vérifie que le fichier existe sur le disque ; il ne dit rien du
    // montage express, et un dossier non servi aurait donné un duel parfait
    // avec deux cadres vides.
    const ouv2 = await (await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motDePasse: MDP, lobbyMode: 'clash', playerId: 'hote-eps' }),
    })).json();
    const jeton2 = ouv2.hostToken, code2 = ouv2.roomCode;
    dire(!!jeton2, 'un second salon s’ouvre', code2);

    const admin2 = async (chemin, corps) => {
        const r = await fetch(BASE + chemin, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton2 },
            body: JSON.stringify(corps || {}),
        });
        return { statut: r.status, corps: await r.json().catch(() => ({})) };
    };
    await admin2('/admin/clash/set-theme', { theme: 'episodes' });
    const eve = await brancher(code2, 'Eve', 'j-eve');
    const dep2 = await (await fetch(BASE + '/admin/start-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton2 },
        body: JSON.stringify({}),
    })).json();
    dire(dep2.success === true, 'la partie démarre sur les épisodes', JSON.stringify(dep2));
    await dodo(500);

    dire(eve.recu.depart && eve.recu.depart.theme === 'episodes',
         '⚠️ l’ouverture porte l’axe joué', eve.recu.depart ? eve.recu.depart.theme : '-');
    // ⚠️ L'UNITÉ VOYAGE AVEC LE DÉPART. Elle était écrite en dur dans le
    // gabarit (« favoris ») : sans ce champ, les épisodes sortaient sous le
    // mot du premier axe — un nombre juste avec la mauvaise légende, et rien
    // à l'écran pour le signaler.
    dire(eve.recu.depart && eve.recu.depart.unite === 'ÉPISODES',
         '⚠️ … et SON UNITÉ, qui ne se devine pas côté client',
         eve.recu.depart ? String(eve.recu.depart.unite) : '-');
    // ⚠️ ET SA QUESTION. Elle était écrite en dur dans le gabarit : l'axe
    // des épisodes demandait « Qui est le plus populaire ? » au-dessus de
    // deux séries comparées en longueur. Un rendu l'a trouvée, aucun test ne
    // lisait ce texte — celui-ci le lit.
    dire(eve.recu.depart && typeof eve.recu.depart.question === 'string'
         && !/populaire/i.test(eve.recu.depart.question),
         '⚠️ … et SA QUESTION, qui ne parle plus de popularité',
         eve.recu.depart ? String(eve.recu.depart.question) : '-');

    const de = eve.recu.duels[0] || {};
    dire(!!(de.gauche && de.droite), 'un duel de séries arrive');
    dire(!!(de.gauche && /^\/animepic\//.test(de.gauche.img || '')),
         'la jaquette part sous `/animepic/`', de.gauche ? de.gauche.img : '-');
    // ⚠️⚠️ AUCUN SOUS-TITRE SUR CET AXE, ET SURTOUT PAS UNE ANNÉE (Adem,
    // 7 déc. 2026). Elle y a figuré une journée et elle MENTAIT : le nombre
    // compare toute la franchise, l'année affichée est celle du premier
    // épisode. Si une date revient sous le nom, c'est ce contrôle qui tombe.
    dire(de.gauche && !de.gauche.soustitre,
         '⚠️ … et AUCUN sous-titre — surtout pas une année, elle induisait en erreur',
         de.gauche ? JSON.stringify(de.gauche.soustitre) : '-');
    dire(de.gauche && de.gauche.valeur === undefined && de.droite.valeur === undefined,
         '⚠️ et aucun nombre d’épisodes ne voyage avec le duel');

    // 🖼️ LE CONTRÔLE QUI N'EXISTE QUE DE BOUT EN BOUT : les deux jaquettes
    // se téléchargent vraiment, et ce sont des images.
    for (const [cote, c] of [['gauche', de.gauche], ['droite', de.droite]]) {
        if (!c || !c.img) { dire(false, `la jaquette ${cote} n’a pas d’adresse`); continue; }
        const img = await fetch(BASE + c.img);
        dire(img.status === 200 && /^image\//.test(img.headers.get('content-type') || ''),
             `🖼️ la jaquette ${cote} se télécharge vraiment`,
             `HTTP ${img.status} · ${img.headers.get('content-type')}`);
    }

    eve.s.emit('clash-choix', { cote: 'gauche' });
    await dodo(1100);   // duels communs : la révélation part 600 ms après le dernier choix
    const ve = eve.recu.verdicts[0] || {};
    dire(typeof ve.juste === 'boolean', 'le verdict tombe sur cet axe aussi',
         `${ve.juste ? 'juste' : 'raté'}`);
    dire(ve.gauche && ve.gauche.valeur > 0 && ve.droite.valeur > 0,
         '… et les deux nombres d’épisodes sortent À LA RÉPONSE',
         `${ve.gauche && ve.gauche.valeur} contre ${ve.droite && ve.droite.valeur}`);
    eve.s.close();
    // ⚠️ On referme par `toggle-game`, comme la section 6 : c'est ce qui
    // libère le salon. Le laisser ouvert ferait traîner une partie de mise au
    // point dans le direct du panneau pendant dix minutes.
    await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton2 },
        body: JSON.stringify({ motDePasse: MDP, playerId: 'hote-eps' }),
    });

    titre('8. ⚔️ MARATHON ET SURVIE, EN DUELS COMMUNS');

    const ouv3 = await (await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motDePasse: MDP, lobbyMode: 'clash', playerId: 'hote-sur' }),
    })).json();
    const jeton3 = ouv3.hostToken, code3 = ouv3.roomCode;
    const admin3 = async (corps) => {
        const r = await fetch(BASE + '/admin/clash/reglage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton3 },
            body: JSON.stringify(corps),
        });
        return { statut: r.status, corps: await r.json().catch(() => ({})) };
    };
    const etat3 = async () => ((await (await fetch(BASE + '/game/state?code=' + code3)).json()).clash || {});
    const r3 = (ouv3.reglages && ouv3.reglages.clash) || {};
    dire(r3.mode === 'marathon' && r3.nbDuels === 0 && r3.communs === true && r3.chrono === true && r3.vies === 2,
         '⚔️ défaut : Marathon à l’infini, duels communs, chrono, deux vies en Survie', JSON.stringify(r3));
    const pia = await brancher(code3, 'Pia', 'j-pia');
    dire((await etat3()).mode === 'marathon', 'seul, on reste au Marathon à l’infini');
    const quo = await brancher(code3, 'Quo', 'j-quo');
    dire((await etat3()).mode === 'survie', '⚠️ au DEUXIÈME joueur, le salon passe tout seul en Survie');
    await admin3({ cle: 'mode', valeur: 'marathon' });
    const ray = await brancher(code3, 'Ray', 'j-ray');
    dire((await etat3()).mode === 'marathon', '⚠️ … mais plus une fois que l’hôte y a touché');

    await admin3({ cle: 'mode', valeur: 'survie' });
    await admin3({ cle: 'chrono', valeur: false });
    // Une vie pour la suite : elle éprouve l'élimination au premier faux pas.
    await admin3({ cle: 'vies', valeur: 1 });
    const dep3 = await (await fetch(BASE + '/admin/start-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton3 },
        body: JSON.stringify({}),
    })).json();
    dire(dep3.success === true, 'une Survie démarre à trois', JSON.stringify(dep3));
    await dodo(500);
    dire(pia.recu.depart && pia.recu.depart.mode === 'survie' && pia.recu.depart.vies === 1,
         'l’ouverture dit le mode et les vies', JSON.stringify(pia.recu.depart && pia.recu.depart.mode));
    const trio = [pia, quo, ray];
    const memeDuel = (n) => new Set(trio.map((p) => {
        const d = p.recu.duels[n] || {};
        return (d.gauche && d.gauche.id) + '|' + (d.droite && d.droite.id);
    })).size === 1;
    dire(memeDuel(0), '⚠️ les trois reçoivent LE MÊME duel');

    // On ne connaît pas la réponse (elle ne voyage pas) : on répartit les
    // camps pour qu'il y ait forcément un perdant, puis on rejoue jusqu'au
    // dernier en lice. Trois duels au plus.
    pia.s.emit('clash-choix', { cote: 'gauche' });
    await dodo(300);
    dire(quo.recu.votes.some((v) => v.playerId === 'j-pia' && v.cote === 'gauche'),
         '👥 en direct, les autres voient Pia partir à gauche');
    quo.s.emit('clash-choix', { cote: 'droite' });
    ray.s.emit('clash-choix', { cote: 'droite' });
    await dodo(1200);
    const v1 = pia.recu.verdicts[0] || {};
    dire(v1.commun === true && Array.isArray(v1.votes) && v1.votes.length === 3,
         'la révélation part en avance (tout le monde a choisi), avec les trois camps');
    // 👥 La foule : le duel porte qui attend en bas, le verdict qui tombe.
    const f0 = (pia.recu.duels[0] || {}).foule;
    dire(f0 && Array.isArray(f0.gens) && f0.gens.length === 3 && f0.gens.every((g) => g.vies === 1),
         '👥 le duel porte la foule — trois visages, une vie chacun', JSON.stringify(f0));
    const ch = v1.chute || [];
    dire(ch.length === 3 && ch.some((c) => c.perdu) && ch.every((c) => !c.perdu || c.elimine),
         '💥 le verdict dit qui tombe — à une vie, perdre c’est être éliminé', JSON.stringify(ch));
    for (let tour = 1; tour < 4 && !pia.recu.fins.length; tour++) {
        await dodo(3400);
        if (pia.recu.fins.length) break;
        const vivants = trio.filter((p) => { const v = p.recu.verdicts[p.recu.verdicts.length - 1]; return v && !v.elimine; });
        vivants.forEach((p, i) => p.s.emit('clash-choix', { cote: i % 2 ? 'droite' : 'gauche' }));
        await dodo(1200);
    }
    await dodo(3600);
    const fin3 = pia.recu.fins[0];
    dire(!!fin3, '🏁 la Survie finit toute seule, et le podium part');
    dire(fin3 && trio.some((p) => p.id === fin3.gagnant) && fin3.classement[0].playerId === fin3.gagnant
         && !fin3.classement[0].elimine,
         '… avec un vainqueur : le dernier en lice, premier du classement',
         fin3 && fin3.classement.map((l) => l.username + (l.elimine ? '†' + l.elimineAu : '')).join(' '));
    dire(trio.every((p) => p.recu.fins.length === 1), '… reçu par les trois');
    trio.forEach((p) => p.s.close());
    await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton3 },
        body: JSON.stringify({ motDePasse: MDP, playerId: 'hote-sur' }),
    });

    titre('8. SURVIE À DEUX AU MOINS, ET LE BOT');

    const ouv4 = await (await fetch(BASE + '/admin/toggle-game', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motDePasse: MDP, lobbyMode: 'clash', playerId: 'j-sol' }),
    })).json();
    const poster4 = (route, corps) => fetch(BASE + '/admin/' + route, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Token': ouv4.hostToken }, body: JSON.stringify(corps),
    }).then(async (r) => ({ statut: r.status, corps: await r.json().catch(() => ({})) }));
    const sol = await brancher(ouv4.roomCode, 'Sol', 'j-sol');
    let liste = []; sol.s.on('lobby-update', (d) => { liste = d.players || []; });
    const bot4 = async (actif) => { sol.s.emit('bombanime-toggle-bot', { actif, hostToken: ouv4.hostToken }); await dodo(300); };
    await bot4(true);
    dire(!liste.some((p) => p.username === 'Master'), 'en Marathon, pas de bot');
    await poster4('clash/reglage', { cle: 'mode', valeur: 'survie' });
    const seul = await poster4('start-game', {});
    dire(!seul.corps.success, '⚠️ seul en Survie, la partie ne part pas', JSON.stringify(seul.corps));
    await bot4(true);
    dire(liste.some((p) => p.username === 'Master'), 'le bot s’ajoute en Survie');
    const part = await poster4('start-game', {});
    dire(part.corps.success === true, 'et la partie part à deux', JSON.stringify(part.corps));
    await dodo(600);
    sol.s.emit('clash-choix', { cote: 'gauche' });
    await dodo(3600);
    const v4 = sol.recu.verdicts[0];
    dire(v4 && (v4.votes || []).length === 2, '🤖 le bot a choisi son camp', JSON.stringify(v4 && v4.votes));
    await poster4('toggle-game', { motDePasse: MDP, playerId: 'j-sol' });
    sol.s.close();

    console.log(`\n${ok} verts, ${ko} rouge${ko > 1 ? 's' : ''}`);
    process.exit(ko ? 1 : 0);
})();
