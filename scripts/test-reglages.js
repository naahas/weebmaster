// Un salon NEUF affiche ses propres réglages, pas ceux de la session d'avant.
//
// Le défaut qui a mené à ce test : l'hôte terminait une partie BombAnime,
// cliquait Retour, rouvrait un salon BombAnime — et le tiroir annonçait encore
// « Bleach », la série qu'il avait choisie la fois d'avant. Le serveur, lui,
// venait de fabriquer un salon neuf avec son défaut : la manche se jouait en
// Naruto. L'écran et le jeu disaient deux choses différentes.
//
// La cause était une SECONDE écriture des défauts, côté client. Elle existait
// aussi pour Collect — l'écran annonçait douze animes quand le serveur en met
// dix — et rien ne l'avait signalé. D'où ce test, qui tient les deux bouts :
// `/admin/toggle-game` doit rendre TOUS les réglages du salon, et ils doivent
// être ceux d'`etatNeuf()`.
//
// ⚠️ Un réglage ajouté au tiroir sans être ajouté à `reglagesDuSalon` restera
// figé sur l'écran de l'hôte entre deux salons, en silence. C'est ce que la
// liste `ATTENDUS` ci-dessous empêche : elle doit grandir avec le tiroir.
const BASE = 'http://localhost:' + (process.env.TEST_PORT || process.env.PORT || 7000);
const MDP = require('./mdp-hote');   // mesure temporaire : ouverture du mode Classique

let ko = 0;
const check = (l, ok, extra) => {
    console.log((ok ? '✅ ' : '❌ ') + l + (extra ? ' → ' + extra : ''));
    if (!ok) ko++;
};

// Les champs que `reglagesDuSalon` doit porter, et leur valeur sur un salon neuf.
const ATTENDUS = {
    racine: ['mode', 'lives', 'questionTime', 'answersCount', 'questionsCount',
        'difficultyMode', 'serieFilter', 'noSpoil', 'speedBonus', 'bonusEnabled',
        'lobbyMode', 'teamNames'],
    bombanime: { serie: 'Manganime', timer: 8, lives: 2, meche: 'tour', ordre: 'horaire',
        correcteur: true },
    rush: { duree: 60, filtre: 'overall', multiplicateur: false, sequencePartagee: true },
    collect: { main: 4, animes: 10 },
    ascension: { etages: 15, timer: 30 },
    // ⚠️ Deux modes sont arrivés après cette liste et n'y ont jamais été
    // ajoutés. Rien n'était cassé — leurs réglages sont bien dans
    // `reglagesDuSalon` — mais rien ne le tenait : c'est exactement la
    // situation d'avant le défaut de BombAnime, et elle ne se voit pas.
    choice: { vies: 1, duree: 8, voirLesAutres: true, serieFiltre: 'overall' },
    // ⚠️ `series` (une liste, vide = Overall) n'est pas ici : la comparaison
    // est stricte, deux tableaux ne s'y égalent jamais. Elle a son propre
    // contrôle plus bas. Et 90 s, non plus 45 : le chrono couvre le TOUR
    // entier depuis le 29 nov. 2026 (`DUREE_TOUR_DEFAUT`, server-codanime.js).
    codanime: { chrono: true, dureeTour: 90, dureeIndice: 40, noms: true, piege: true },
    // ⚠️ ET LA LISTE AVAIT ENCORE DEUX MODES DE RETARD, le 6 déc. 2026 :
    // `dive` et `clash`. Le commentaire ci-dessus décrivait déjà la maladie —
    // elle est revenue par le même chemin, parce qu'un mode s'ajoute au jeu
    // sans que rien n'oblige à revenir ici. Même trou, le même jour, dans
    // `scripts/test-comptes.js`.
    dive: { decor: 'ocean', questions: 15, difficulte: 'normal', souffle: 20,
        tourParTour: false, sansFond: false, finale: true, redites: true },
    // 🔍 `filtre: 'tout'` est le réglage du 6 déc. 2026. C'est aussi le SEUL
    // qui compte au classement : un salon neuf qui ouvrirait sur autre chose
    // priverait son hôte du palmarès sans le lui dire.
    // 🎯 `theme: 'fans'` est le réglage du 7 déc. 2026, et il tombe sous la
    // même règle : c'est le seul axe qui compte au classement.
    clash: { sousMode: 'nouveaux', montee: true, filtre: 'tout', theme: 'fans' },
    rumble: { mode: 'points', nbDefis: 10, fin: 'temps', format: 'solo' },
};

// Les blocs par mode, écrits UNE fois : la boucle les vérifie tous sur
// chaque salon, et la liste des manquants se construit à partir d'eux.
const BLOCS = ['bombanime', 'rush', 'collect', 'ascension', 'choice', 'codanime',
               'dive', 'clash', 'rumble'];

async function ouvrir(mode) {
    const r = await fetch(BASE + '/admin/toggle-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: true, lobbyMode: mode, motDePasse: MDP, playerId: 'rg-hote' }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(mode + ' → ' + r.status + ' ' + JSON.stringify(j));
    return j;
}

const admin = (route, jeton, corps) => fetch(BASE + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
    body: JSON.stringify(corps),
}).then(r => r.json());

// L'état public du salon : il s'ouvre avec le seul code, et il porte les
// réglages du mode en cours.
const etatSalon = (code) => fetch(BASE + '/game/state?code=' + code).then(r => r.json());

const fermer = (jeton) => fetch(BASE + '/admin/toggle-game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Host-Token': jeton },
    body: JSON.stringify({}),
});

(async () => {
    // ── 1. Le cas exact du rapport ──
    console.log('── BombAnime : régler, fermer, rouvrir ──');
    let s = await ouvrir('bombanime');
    check('un salon neuf annonce ses réglages', !!s.reglages,
        s.reglages ? 'oui' : 'AUCUN — le client ne peut rien afficher');
    if (!s.reglages) { console.log('\n1 échec(s)'); process.exit(1); }

    check('la série de départ est le défaut', s.reglages.bombanime.serie === 'Manganime',
        s.reglages.bombanime.serie);

    await admin('/admin/bombanime/update-serie', s.hostToken, { serie: 'Bleach' });
    await admin('/admin/bombanime/set-lives', s.hostToken, { lives: 1 });
    await admin('/admin/bombanime/set-meche', s.hostToken, { meche: 'continue' });
    await fermer(s.hostToken);

    s = await ouvrir('bombanime');
    check('après fermeture, la série repart au défaut', s.reglages.bombanime.serie === 'Manganime',
        s.reglages.bombanime.serie + ' (était Bleach)');
    check('les vies aussi', s.reglages.bombanime.lives === 2, String(s.reglages.bombanime.lives));
    check('la mèche aussi', s.reglages.bombanime.meche === 'tour', s.reglages.bombanime.meche);
    await fermer(s.hostToken);

    // ── 2. Tous les modes annoncent TOUS leurs réglages ──
    console.log('\n── chaque mode dit ses réglages ──');
    for (const mode of ['classic', 'bombanime', 'rush', 'collect', 'ascension',
                        'choice', 'codanime', 'dive', 'clash', 'rumble']) {
        const o = await ouvrir(mode);
        const r = o.reglages || {};

        const manquants = ATTENDUS.racine.concat(BLOCS).filter(k => r[k] === undefined);
        check(mode.padEnd(10) + ' : aucun réglage manquant', manquants.length === 0,
            manquants.length ? manquants.join(', ') : Object.keys(r).length + ' champs');

        for (const bloc of BLOCS) {
            for (const [k, v] of Object.entries(ATTENDUS[bloc])) {
                if (r[bloc] && r[bloc][k] !== v) {
                    check('  ' + bloc + '.' + k + ' au défaut', false,
                        String(r[bloc][k]) + ' au lieu de ' + v);
                }
            }
        }
        await fermer(o.hostToken);
    }

    // ── 2 bis. Codanime : régler, fermer, rouvrir ──
    // Le cas de BombAnime rejoué sur le dernier mode arrivé. ⚠️ Ses deux
    // booléens partent à VRAI : c'est le sens où le défaut se voit le moins,
    // puisqu'un client qui ne lit rien les affiche cochés de toute façon.
    console.log('\n── Codanime : régler, fermer, rouvrir ──');
    let c = await ouvrir('codanime');
    check('le chrono part allumé', c.reglages.codanime.chrono === true,
        String(c.reglages.codanime.chrono));
    check('le temps par tour part à 90 s', c.reglages.codanime.dureeTour === 90,
        String(c.reglages.codanime.dureeTour));
    check('le piège part armé', c.reglages.codanime.piege === true,
        String(c.reglages.codanime.piege));

    // ⚠️ `series` est une LISTE, et la liste VIDE veut dire Overall
    // (`set-series` range ainsi le défaut). `serie` au singulier n'existe plus.
    const overall = (r) => Array.isArray(r.series) && r.series.length === 0;
    check('la série part sur Overall', overall(c.reglages.codanime),
        JSON.stringify(c.reglages.codanime.series));

    await admin('/admin/codanime/set-series', c.hostToken, { series: ['naruto'] });
    await admin('/admin/codanime/set-chrono', c.hostToken, { chrono: false });
    await admin('/admin/codanime/set-duree', c.hostToken, { duree: 135 });
    await admin('/admin/codanime/set-piege', c.hostToken, { piege: false });
    // ⚠️ On relit l'état RÉEL du salon, pas la réponse des routes : c'est le
    // seul moyen de savoir si le serveur a vraiment changé d'avis, et c'est
    // la moitié du test — un salon neuf qui repart au défaut ne prouve rien
    // si les réglages n'avaient jamais bougé.
    const regle = (await etatSalon(c.roomCode || c.code)).codanime || {};
    check('les quatre ont bien changé DANS le salon',
        Array.isArray(regle.series) && regle.series[0] === 'naruto' && regle.chrono === false
        && regle.dureeTour === 135 && regle.piege === false,
        JSON.stringify(regle));
    await fermer(c.hostToken);

    c = await ouvrir('codanime');
    check('un salon neuf revient à Overall', overall(c.reglages.codanime),
        JSON.stringify(c.reglages.codanime.series) + ' (était naruto)');
    check('un salon neuf rallume le chrono', c.reglages.codanime.chrono === true,
        String(c.reglages.codanime.chrono) + ' (était false)');
    check('et remet 90 s', c.reglages.codanime.dureeTour === 90,
        String(c.reglages.codanime.dureeTour) + ' (était 135)');
    check('et rearme le piège', c.reglages.codanime.piege === true,
        String(c.reglages.codanime.piege) + ' (était false)');
    await fermer(c.hostToken);

    // ── 2 ter. Clash : le filtre, régler / fermer / rouvrir ──
    // ⚠️ CELUI-CI A UNE CONSÉQUENCE QU'AUCUN AUTRE RÉGLAGE N'A : seul
    // « tout » compte au classement. Un salon neuf qui rouvrirait sur
    // « protagonistes » priverait son hôte du palmarès sans rien lui dire —
    // c'est exactement le défaut de BombAnime, en plus coûteux.
    console.log('\n── Clash : le filtre ──');
    let cl = await ouvrir('clash');
    check('le filtre part sur « tout »', cl.reglages.clash.filtre === 'tout',
        String(cl.reglages.clash.filtre));
    // ⚠️ La LISTE voyage aussi, et c'est elle qui dessine les boutons : sans
    // elle le réglage disparaît du tiroir à l'ouverture du salon, et ne
    // reviendrait qu'au premier changement — qu'on ne peut justement pas faire.
    const liste = cl.reglages.clash.filtres || [];
    check('la liste des filtres voyage avec', liste.length >= 2,
        liste.map(f => f.id + '(' + f.combien + ')').join(' '));
    check('… chacun porte un nom et un compte',
        liste.every(f => f.id && f.nom && typeof f.combien === 'number'),
        JSON.stringify(liste));

    await admin('/admin/clash/set-filtre', cl.hostToken, { filtre: 'protagonistes' });
    const regleCl = (await etatSalon(cl.roomCode || cl.code)).clash || {};
    check('le filtre a bien changé DANS le salon', regleCl.filtre === 'protagonistes',
        JSON.stringify(regleCl));
    // ⚠️ Une valeur inventée doit être REFUSÉE : prise telle quelle, elle
    // donnerait un vivier vide, donc une partie qui démarre sans poser de
    // duel. Une panne muette.
    const refus = await fetch(BASE + '/admin/clash/set-filtre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': cl.hostToken },
        body: JSON.stringify({ filtre: 'pizza' }),
    });
    check('⚠️ un filtre inventé est refusé', refus.status === 400, 'HTTP ' + refus.status);
    const apresRefus = (await etatSalon(cl.roomCode || cl.code)).clash || {};
    check('… et n écrase pas celui du salon', apresRefus.filtre === 'protagonistes',
        String(apresRefus.filtre));
    await fermer(cl.hostToken);

    cl = await ouvrir('clash');
    check('un salon neuf revient à « tout »', cl.reglages.clash.filtre === 'tout',
        String(cl.reglages.clash.filtre) + ' (était protagonistes)');
    await fermer(cl.hostToken);

    // 🎯 L'AXE COMPARÉ — même maladie, même filet. Et un piège de plus que le
    // filtre : LES DEUX RÉGLAGES SE TIENNENT. La liste des filtres dépend de
    // l'axe, donc basculer d'axe doit remettre le filtre à « tout » — sinon
    // le tiroir affiche « Protagonistes » actif sur des séries, que le tirage
    // ignore en silence (`vivierDe` retombe sur « tout »).
    console.log('\n── Clash : l axe comparé ──');
    cl = await ouvrir('clash');
    check('🎯 l’axe part sur « fans »', cl.reglages.clash.theme === 'fans',
        String(cl.reglages.clash.theme));
    const axes = cl.reglages.clash.themes || [];
    check('la liste des axes voyage avec', axes.length >= 2,
        axes.map(t => t.id + '(' + t.unite + ')').join(' '));
    check('… chacun porte un nom et une unité',
        axes.every(t => t.id && t.nom && t.unite), JSON.stringify(axes));

    await admin('/admin/clash/set-filtre', cl.hostToken, { filtre: 'protagonistes' });
    await admin('/admin/clash/set-theme', cl.hostToken, { theme: 'episodes' });
    const regleAx = (await etatSalon(cl.roomCode || cl.code)).clash || {};
    check('l’axe a bien changé DANS le salon', regleAx.theme === 'episodes',
        JSON.stringify(regleAx));
    check('⚠️ … et la bascule a REMIS le filtre à « tout »', regleAx.filtre === 'tout',
        String(regleAx.filtre) + ' (était protagonistes)');
    const refusAx = await fetch(BASE + '/admin/clash/set-theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Host-Token': cl.hostToken },
        body: JSON.stringify({ theme: 'tailles' }),
    });
    check('⚠️ un axe inventé est refusé', refusAx.status === 400, 'HTTP ' + refusAx.status);
    await fermer(cl.hostToken);

    cl = await ouvrir('clash');
    check('un salon neuf revient à « fans »', cl.reglages.clash.theme === 'fans',
        String(cl.reglages.clash.theme) + ' (était episodes)');
    // ⚠️ ET SA LISTE DE FILTRES REPART CELLE DES FAVORIS. Un salon neuf qui
    // garderait la liste du dernier axe joué n'offrirait plus
    // « Protagonistes » sans que rien ne dise pourquoi.
    check('… et « Protagonistes » est de retour dans sa liste',
        (cl.reglages.clash.filtres || []).some(f => f.id === 'protagonistes'),
        JSON.stringify(cl.reglages.clash.filtres));
    await fermer(cl.hostToken);

    // ── 3. Le piège des booléens ──
    // ⚠️ Un réglage à FAUX doit revenir à VRAI sur un salon neuf. Côté client,
    // un `r.speedBonus || this.speedBonus` l'aurait laissé coché : il faut
    // tester `undefined`, pas la vérité de la valeur.
    console.log('\n── le piège des booléens ──');
    let q = await ouvrir('classic');
    check('speedBonus part à vrai', q.reglages.speedBonus === true, String(q.reglages.speedBonus));
    await admin('/admin/set-speed-bonus', q.hostToken, { enabled: false });
    await admin('/admin/set-no-spoil', q.hostToken, { enabled: true });
    await fermer(q.hostToken);

    q = await ouvrir('classic');
    check('un salon neuf le remet à vrai', q.reglages.speedBonus === true, String(q.reglages.speedBonus));
    check('et noSpoil revient à faux', q.reglages.noSpoil === false, String(q.reglages.noSpoil));
    await fermer(q.hostToken);

    console.log(ko ? '\n' + ko + ' échec(s)' : "\n✨ Un salon neuf affiche ses propres réglages");
    process.exit(ko ? 1 : 0);
})().catch(e => { console.error('✗', e.message); process.exit(1); });
