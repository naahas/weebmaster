// Vérifie la fabrique de questions de Dive.
//
// ⚠️ LA MOITIÉ DE CE FICHIER GARDE DES EXPLOITS FERMÉS, pas des
// fonctionnalités. Les trois trouvés le 2 décembre 2026 payaient tous le
// palier maximum (1 700 m) pour un savoir nul :
//   · un figurant homonyme capté par un nom célèbre (socle, autre test) ;
//   · 4 228 réponses Abyssales sur « nom commençant par R » ;
//   · 5 994 réponses sur « anime d'aventure ».
// Si l'une de ces assertions casse un jour, ce n'est pas le test qui est
// trop strict : c'est le barème qui refuit.
//
//   npm run test:dive-questions

const A = require('../anilist-donnees');
const Q = require('../dive-questions');

let vert = 0;
let rouge = 0;
function ok(titre, condition, detail) {
    if (condition) { vert++; console.log(`  ✓ ${titre}`); }
    else { rouge++; console.log(`  ✗ ${titre}${detail ? `\n      ${detail}` : ''}`); }
}

(async () => {
    console.log('\n🌊 Fabrique de questions\n');
    await A.charger();
    if (!A.estPret()) { console.log('Socle absent.\n'); process.exit(1); }

    const t0 = Date.now();
    const cat = Q.construire();
    const ms = Date.now() - t0;

    console.log('— Construction —');
    // ⚠️ LE SEUIL NE PEUT PLUS ÊTRE « BEAUCOUP ». Il était à 400, écrit quand
    // rien n'était retiré ; le 4 décembre 2026 Adem a retiré les 757
    // questions hors jeu et le test a viré au rouge sur un catalogue
    // parfaitement sain. CURER FAIT BAISSER CE NOMBRE, C'EST LE BUT — un test
    // qui s'y oppose empêche le travail qu'il est censé protéger.
    // Ce qu'il faut garder, c'est qu'une PARTIE PLEINE se remplisse encore :
    // c'est éprouvé trois lignes plus bas, et c'est la vraie borne.
    ok(`${cat.length} questions tirables`, cat.length >= 100, `obtenu ${cat.length}`);
    // ⚠️ ET LA SEULE BORNE QUI COMPTE : trente questions, la partie la plus
    // longue qu'on puisse régler, dans les deux difficultés. En dessous, le
    // tirage se répète ou rend court, et c'est là qu'il faut s'alarmer.
    const plein = (d) => Q.tirer({ nb: 30, difficulte: d }).length;
    ok('une partie de 30 se remplit en normale', plein('normal') === 30, `${plein('normal')}`);
    ok('et en difficile', plein('difficile') === 30, `${plein('difficile')}`);
    // Le seuil est à 1,5 s et non à 350 ms : un dyno Heroku est plus lent
    // qu'une machine de bureau, et c'est la RÉGRESSION qu'on surveille —
    // la première version mettait 6,7 s.
    ok(`construit en ${ms} ms (< 1500)`, ms < 1500, `${ms} ms`);
    const familles = {};
    cat.forEach((q) => { familles[q.famille] = (familles[q.famille] || 0) + 1; });
    ok('les trois familles sont peuplées',
       familles.persos > 0 && familles.oeuvres > 0 && familles.industrie > 0,
       JSON.stringify(familles));

    console.log('\n— Difficulté —');
    const n = cat.filter((q) => Q.jouable(q, 'normal')).length;
    const e = cat.filter((q) => Q.jouable(q, 'difficile')).length;
    ok(`normale ${n} < difficile ${e}`, n < e);
    ok('normale garde de quoi jouer', n >= 40, `${n} questions`);
    // ⚠️ L'ANCIEN MOT RESTE COMPRIS. Le niveau s'appelait « expert » jusqu'au
    // 4 décembre 2026 ; un salon ouvert avant le déploiement, ou un onglet
    // pas encore rechargé, continue de l'envoyer. Le refuser transformerait
    // un renommage en panne.
    ok('⚠️ et « expert » veut encore dire « difficile »',
       cat.filter((q) => Q.jouable(q, 'expert')).length === e);
    // ── ⚠️ La difficulté se force, et elle prime sur le compte ──
    // Demandée par Adem le 4 décembre 2026 : le nombre de réponses connues
    // décide bien la plupart du temps, mais pas toujours, et il n'avait
    // aucune prise dessus. Une question forcée ne doit plus rien devoir au
    // compte — c'est tout l'intérêt.
    // ⚠️ LE TÉMOIN « HORS JEU » SE CHERCHE DANS `catalogue()`, PAS DANS `cat`.
    // `construire()` rend ce que le jeu peut TIRER, donc sans les retirées —
    // et depuis qu'Adem a retiré les hors-jeu, il n'y en a plus une seule
    // dedans : le test ne trouvait plus de témoin et rougissait. C'est aussi
    // l'explication du rouge intermittent vu plus tôt dans la journée : le
    // fichier changeait sous les pieds du test, pendant qu'il curait.
    // `catalogue()` rend TOUT, retirées comprises — c'est là qu'ils vivent.
    const dure = cat.find((q) => Q.jouable(q, 'normal'));
    const molle = Q.catalogue().find((q) => !Q.jouable(q, 'normal') && !Q.jouable(q, 'difficile'));
    if (dure && molle) {
        Q.FORCEES.set(dure.id, 'difficile');
        Q.FORCEES.set(molle.id, 'normal');
        ok('⚠️ forcée « difficile » : elle quitte la normale malgré son compte',
           !Q.jouable(dure, 'normal') && Q.jouable(dure, 'difficile'));
        ok('⚠️ forcée « normale » : elle entre, même sans assez de réponses',
           Q.jouable(molle, 'normal') && Q.jouable(molle, 'difficile'),
           `${molle.connus} connues`);
        Q.FORCEES.delete(dure.id);
        Q.FORCEES.delete(molle.id);
        ok('et tout revient au compte une fois la décision retirée',
           Q.jouable(dure, 'normal') && !Q.jouable(molle, 'normal'));
    } else { ok('⚠️ de quoi éprouver le forçage', false, 'pas de question témoin'); }
    // Régression : avec un seuil à 2 au lieu de 3, les manuelles d'industrie
    // comptaient 8 connues contre 10 exigées et disparaissaient toutes.
    ok('⚠️ les manuelles d’industrie restent jouables en normal',
       cat.some((q) => q.famille === 'industrie' && Q.jouable(q, 'normal')));

    // ⚠️ CE BLOC A CHANGÉ DE PROTECTION LE 3 DÉCEMBRE 2026, et c'est le
    // sujet du jour. Avant, on bornait la LISTE : « commence par R » gardait
    // ses 500 réponses les plus connues, et le test vérifiait la borne. Le
    // prix en était que 86 % du catalogue devenait injoignable — Adem citait
    // Shouichi Irie et Himizu, présents mais refusés.
    //
    // Maintenant la liste est entière et c'est le BARÈME qui protège :
    // `plafondSerie` / `plafondOeuvre` plafonnent ce qu'un inconnu rapporte.
    // Les assertions suivent ce déplacement — on ne mesure plus combien de
    // réponses sont acceptées, mais combien d'entre elles PAIENT le maximum.
    console.log('\n— Exploits fermés —');
    const r = cat.find((q) => q.id === 'initiale:r');
    const lr = r ? Q.listeReponses(r) : [];
    ok('« commence par R » accepte toute la lettre (était borné à 500)',
       lr.length > 4000, `${lr.length} réponses`);
    // ⚠️ L'ASSERTION QUI PROTÈGE VRAIMENT. Sur ces 5 330 réponses, 4 228
    // payaient 1 700 m avant la borne. Le plafond doit ramener ça à une
    // petite minorité : ceux-là sont les obscurs de séries CONNUES, et eux
    // méritent leur palier.
    const abyss = lr.filter((x) => x.palier === 6).length;
    ok('⚠️ mais une petite minorité seulement paie l’Abyssale (était 4228)',
       abyss < lr.length * 0.2, `${abyss} sur ${lr.length} (${Math.round(abyss / lr.length * 100)} %)`);

    const large = cat.filter((q) => ['genre', 'tag', 'annee'].includes(q.src.type))
        .map((q) => Q.listeReponses(q));
    ok('une question large n’est plus bornée à 800',
       Math.max(...large.map((l) => l.length)) > 2000,
       `max ${Math.max(...large.map((l) => l.length))}`);
    // ⚠️ ET SURTOUT : le bas d'une question large ne paie plus le maximum.
    // `palierParRang` est RELATIF, donc sans plafond la queue d'une liste de
    // 11 000 titres vaudrait 1 700 m — l'exploit, en pire qu'avant.
    const grande = large.sort((a, b) => b.length - a.length)[0] || [];
    const hautGrande = grande.filter((x) => x.palier === 6).length;
    ok('⚠️ et sa queue ne distribue plus l’Abyssale',
       hautGrande < grande.length * 0.15,
       `${hautGrande} sur ${grande.length}`);

    // Un titre réel mais inconnu reste ACCEPTÉ — on ne refuse pas une bonne
    // réponse — mais il ne paie presque rien. C'est tout le déplacement.
    const parTitre = (l, t) => l.find((x) => x.clefs.includes(A.norm(t)));
    const hero = grande.length ? parTitre(grande, 'HERO') : null;
    if (hero) ok('⚠️ un titre réel mais obscur passe, et vaut le plancher',
                 hero.palier <= 2, `« ${hero.nom} » palier ${hero.palier}`);

    // Et la contrepartie : une question CIBLÉE n'est pas bornée, parce que
    // citer un figurant de One Piece est une vraie connaissance.
    const op = cat.find((q) => /ONE PIECE/i.test(q.texte) && q.src.type === 'serie');
    ok('⚠️ mais une série garde toutes ses réponses',
       op && Q.listeReponses(op).length > 800,
       op ? `${Q.listeReponses(op).length} réponses` : 'question absente');

    // ── Le plafond lui-même, sur les cas qu'Adem a nommés ──
    ok('⚠️ Shouichi Irie (REBORN!, 27 favoris) est joignable',
       !!A.trouverPerso('Irie Shouichi'));
    // ⚠️ LES PLAFONDS SE DISENT EN METRES, PLUS EN NUMERO DE PALIER. L'echelle
    // est passee de huit a cent crans le 4 decembre 2026 : le numero a change,
    // le PRIX non. Un test ecrit sur le numero rougirait a chaque regraduation
    // sans que rien n'ait bouge pour le joueur — et c'est le prix qui est la
    // promesse.
    const enMetres = (p) => A.PALIERS[p];
    ok('⚠️ un obscur d’une série CONNUE garde son palier',
       enMetres(A.plafondSerie([[90, 1]])) === 1700,
       `Blue Lock -> ${enMetres(A.plafondSerie([[90, 1]]))} m`);
    ok('⚠️ un obscur d’une série inconnue est plafonné au plancher',
       enMetres(A.plafondSerie([[9000, 3]])) === 80,
       `rang 9000 -> ${enMetres(A.plafondSerie([[9000, 3]]))} m`);
    ok('⚠️ et un personnage sans série du tout aussi',
       enMetres(A.plafondSerie([])) === 80 && enMetres(A.plafondSerie(null)) === 80);
    ok('la plus CONNUE de ses séries décide, pas la première',
       enMetres(A.plafondSerie([[9000, 1], [7, 40]])) === 1700);

    console.log('\n— Énoncés —');
    ok('aucune année parasite « (2011) » en fin de titre',
       !cat.some((q) => /\((?:19|20)\d{2}\)<\/em>/.test(q.texte)),
       (cat.find((q) => /\((?:19|20)\d{2}\)<\/em>/.test(q.texte)) || {}).texte);
    ok('tous les énoncés commencent par « Cite »',
       cat.every((q) => q.texte.startsWith('Cite')));

    // ── Ce qu'un joueur tape vraiment ──
    console.log('\n— Prénoms, clans, abréviations —');
    const qNaruto = cat.find((q) => /de <em>Naruto<\/em>/.test(q.texte));
    if (qNaruto) {
        const ln = Q.listeReponses(qNaruto);
        const dit = (m) => A.correspondre(ln, m);
        // ⚠️ Un PRÉNOM suffit, et désigne le plus connu. Régression :
        // « Iori » était refusé parce qu'il n'était pas unique.
        ok('un prénom seul passe : « Sasuke »', !!dit('Sasuke'), 'refusé');
        ok('et désigne le plus aimé : « Itachi » → Itachi Uchiha',
           dit('Itachi') && /Itachi/.test(dit('Itachi').nom));
        // ⚠️ RETOURNÉ LE 4 DÉCEMBRE 2026, PAR ADEM, EN PARTIE. Un nom de
        // famille était refusé quand plusieurs personnages de la liste le
        // portaient — pour qu'« Uchiha », qui désigne un clan, ne paie pas
        // d'avance la réponse d'une question « Cite un Uchiha ». L'effet
        // réel était l'inverse de l'intention : Demon Slayer compte cinq
        // Rengoku, donc « Rengoku » était refusé, et la règle punissait
        // exactement les familles que tout le monde connaît.
        // Sa décision, mot pour mot : « on va accepter juste les prénom
        // seul / nom seul, si quelqu'un veut dire un perso précis il dit le
        // nom prénom ». Un nom de famille partagé désigne donc le plus aimé.
        ok('un nom de famille seul passe : « Uchiha » → le plus aimé',
           dit('Uchiha') && /Uchiha/.test(dit('Uchiha').nom),
           dit('Uchiha') ? dit('Uchiha').nom : 'refusé');
        ok('idem « Uzumaki »', dit('Uzumaki') && /Uzumaki/.test(dit('Uzumaki').nom),
           dit('Uzumaki') ? dit('Uzumaki').nom : 'refusé');
        // ⚠️ ET LE NOM COMPLET RESTE EXACT : c'est la contrepartie de la
        // règle, celle qui permet de viser quelqu'un de précis.
        ok('⚠️ et le nom complet désigne toujours le bon',
           dit('Sasuke Uchiha') && /Sasuke/.test(dit('Sasuke Uchiha').nom),
           dit('Sasuke Uchiha') ? dit('Sasuke Uchiha').nom : 'refusé');
        // ⚠️ LE CAS QUI A DÉCLENCHÉ TOUT ÇA, en partie réelle : « Hachibi »
        // est un alias de Gyuuki, et il était refusé.
        ok('⚠️ un alias seul passe : « Hachibi » → Gyuuki',
           dit('Hachibi') && /Gyuuki/i.test(dit('Hachibi').nom),
           dit('Hachibi') ? dit('Hachibi').nom : 'refusé');
    }
    const qJJK = cat.find((q) => /JUJUTSU KAISEN<\/em>/.test(q.texte));
    if (qJJK) {
        const lj = Q.listeReponses(qJJK);
        // Mais un nom de famille UNIQUE dans la liste passe : c'est ainsi
        // qu'on appelle ces personnages-là.
        ok('⚠️ un nom de famille unique passe : « Gojo »', !!A.correspondre(lj, 'Gojo'));
        ok('⚠️ et « Nanami »', !!A.correspondre(lj, 'Nanami'));
    }
    const qAct = cat.find((q) => /d’action/.test(q.texte));
    if (qAct) {
        const la = Q.listeReponses(qAct);
        const dit = (m) => A.correspondre(la, m);
        ok('les abréviations d’AniList marchent : snk, jjk, mha',
           !!dit('snk') && !!dit('jjk') && !!dit('mha'));
        ok('un raccourci nommé marche : « kabaneri »',
           !!dit('kabaneri') || !A.RACCOURCIS.kabaneri);
        // ⚠️ RÉGRESSION : le découpage automatique du premier mot acceptait
        // « Dragon » (254 titres) et « Hero » (342). Aucun seuil ne sépare
        // « kabaneri » de « bahamut », donc plus de découpage du tout.
        // ⚠️ « HERO » EST SORTI DE CETTE LISTE LE 3 DÉCEMBRE 2026, et il
        // faut dire pourquoi : il existe une œuvre dont c'est EXACTEMENT le
        // titre (rang 27 594, popularité 97). Tant que les listes étaient
        // tronquées à 800, elle n'y entrait jamais. Maintenant elle y est,
        // et la refuser serait refuser une bonne réponse. Ce que le test
        // voulait empêcher — qu'un mot vague PAIE — est garanti ailleurs,
        // par le plafond : ce titre-là vaut 80 m. « shingeki » et
        // « dragon », eux, ne sont le titre exact de rien et restent refusés.
        ok('⚠️ un mot trop vague reste refusé : « shingeki », « dragon »',
           !dit('shingeki') && !dit('dragon'),
           [dit('shingeki'), dit('dragon')].filter(Boolean).map((x) => x.nom).join(', '));
        ok('mais le titre entier passe toujours',
           !!dit('Attack on Titan') && !!dit('Shingeki no Kyojin'));
    }

    // ── ⚠️ Ce qu'une vraie partie a trouvé, le 4 décembre 2026 ──
    // Trois refus signalés par Adem pendant que deux de ses amis jouaient.
    // Chacun avait une cause différente, et c'est pour ça qu'ils sont ici
    // ensemble : ce bloc est la mémoire de la soirée.
    console.log('\n— ⚠️ Les refus d’une partie réelle —');
    const qH = cat.find((q) => /commence par <em>H<\/em>/.test(q.texte));
    if (qH) {
        const lh = Q.listeReponses(qH);
        const ditH = (m) => A.correspondre(lh, m, { initiale: 'h' });
        // Gyuuki tombait dans le seul seau G : la liste des H ne le contenait
        // pas, et son alias le plus connu était donc injouable.
        ok('⚠️ un alias qui commence par la lettre passe : « Hachibi »',
           !!ditH('Hachibi'), 'refusé');
        ok('⚠️ et son nom de catalogue, qui commence par G, reste refusé',
           !ditH('Gyuki'), ditH('Gyuki') ? ditH('Gyuki').nom : '');
    } else { ok('⚠️ la question en H existe', false, 'introuvable'); }

    const qDS = cat.find((q) => /personnage de <em>Demon Slayer/.test(q.texte));
    if (qDS) {
        const lds = Q.listeReponses(qDS);
        // Cinq Rengoku dans la série : l'ancienne règle les privait tous les
        // cinq de leur nom de famille.
        const r = A.correspondre(lds, 'Rengoku');
        ok('⚠️ « Rengoku » passe, et désigne Kyojuro — le plus aimé des cinq',
           r && /Kyoujurou|Kyojuro/i.test(r.nom), r ? r.nom : 'refusé');
    } else { ok('⚠️ la question Demon Slayer existe', false, 'introuvable'); }

    const qM = cat.find((q) => /studio <em>MAPPA<\/em>/.test(q.texte));
    if (qM) {
        const lm = Q.listeReponses(qM);
        const ditM = (m) => A.correspondre(lm, m);
        // La liste tient « Vinland Saga Season 2 » (MAPPA) mais pas « Vinland
        // Saga » (WIT). Le joueur tape le nom de la série, et il a raison.
        const v = ditM('Vinland Saga');
        ok('⚠️ le nom de la série vaut pour la saison que la liste contient',
           v && /Vinland Saga/i.test(v.nom), v ? v.nom : 'refusé');
        // ⚠️ ET LE GARDE QUI VA AVEC. Sans lui la règle du début de titre
        // ouvre tout : « dragon » est le nom d'un PERSONNAGE au catalogue, et
        // il payait Dragon Ball.
        ok('⚠️ mais un mot qui n’est le titre d’aucune œuvre reste refusé',
           !ditM('dragon') && !ditM('shingeki'),
           [ditM('dragon'), ditM('shingeki')].filter(Boolean).map((x) => x.nom).join(', '));
        // ⚠️ ET UNE SEULE LETTRE N'EST PAS UNE RÉPONSE : l'alias russe de
        // Vinland Saga Season 2 ne laissait que « 2 » après normalisation, et
        // taper « 2 » payait 200 m.
        ok('⚠️ et « 2 » ne paie rien', !ditM('2'), ditM('2') ? ditM('2').nom : '');
    } else { ok('⚠️ la question MAPPA existe', false, 'introuvable'); }

    console.log('\n— Tirage —');
    const tirage = Q.tirer({ nb: 7 });
    ok('rend bien 7 questions', tirage.length === 7, `${tirage.length}`);
    ok('aucun doublon dans une partie',
       new Set(tirage.map((q) => q.id)).size === tirage.length);
    ok('`exclure` est respecté',
       !Q.tirer({ nb: 7, exclure: tirage.map((q) => q.id) }).some((q) => tirage.find((x) => x.id === q.id)));
    // ⚠️ 28 déc. 2026 : « Cite un mangaka » tombait dans 100 % des parties de
    // quinze, parce que chaque famille avait un tiers des places.
    {
        const N = 600; const n = new Map(); let collees = 0; let voisines = 0;
        for (let i = 0; i < N; i++) {
            const p = Q.tirer({ nb: 15, difficulte: 'difficile' });
            p.forEach((q, k) => {
                n.set(q.texte, (n.get(q.texte) || 0) + 1);
                if (k && q.src.type !== 'main' && q.src.type === p[k - 1].src.type) collees++;
                if (/one piece/i.test(q.texte) && p.slice(k + 1, k + 7).some((x) => /one piece/i.test(x.texte))) voisines++;
            });
        }
        const [pire, fois] = [...n].sort((a, b) => b[1] - a[1])[0];
        ok('⚠️ aucune question ne revient dans plus de 15 % des parties', fois / N < 0.15, `${Math.round(100 * fois / N)} % : ${pire}`);
        ok('deux questions de même forme ne se suivent jamais', collees === 0, `${collees}`);
        ok('deux questions One Piece ont six autres entre elles', voisines === 0, `${voisines}`);
        const vues = new Map(tirage.map((q) => [q.id, 1]));
        let retour = 0;
        for (let i = 0; i < 200; i++) retour += Q.tirer({ nb: 7, dejaVues: vues }).filter((q) => vues.has(q.id)).length;
        ok('⚠️ ce qu’un joueur a déjà eu revient rarement', retour / 200 < 0.12, `${retour / 200} par partie`);
    }
    ok('un filtre de familles est respecté',
       Q.tirer({ nb: 5, familles: ['persos'] }).every((q) => q.famille === 'persos'));

    console.log('\n— Listes de réponses —');
    for (const q of tirage.slice(0, 3)) {
        const l = Q.listeReponses(q);
        // ⚠️ UNE LISTE ÉCRITE À LA MAIN SUIT D'AUTRES BORNES. Elle est
        // exhaustive, donc parfois courte (dix Chevaliers de Bronze, onze
        // joueurs de l'équipe Z), et ses figurants vont jusqu'au palier 100.
        // Le jeu la laisse sortir en normale dès dix réponses connues — c'est
        // `jouable` qui le dit, le test le reprend au lieu d'exiger 14 et
        // 1 700 m, ce qui le faisait rougir au hasard du tirage.
        if (q.src.type === 'main') {
            ok(`« ${q.texte.replace(/<\/?em>/g, '').slice(0, 40)} » : ${l.length} réponses (à la main)`,
               Q.jouable(q, 'normal') && l.every((x) => x.clefs.length
                   && x.palier >= 1 && x.palier < A.PALIERS.length));
            continue;
        }
        ok(`« ${q.texte.replace(/<\/?em>/g, '').slice(0, 40)} » : ${l.length} réponses`,
           // ⚠️ LA BORNE HAUTE EST CELLE QUE LE GENERE PEUT ATTEINDRE, pas le
           // haut de l'echelle. Les deux echelles de rarete s'arretent a
           // l'equivalent de l'ancien palier 6 — 1700 m — et les plafonds
           // aussi : au-dela, c'est une liste posee a la main. Ecrit en dur a
           // « 6 », ce test rougissait des que l'echelle a change de
           // graduation, sans qu'aucun prix ait bouge.
           l.length >= 14 && l.every((x) => x.clefs.length
               && x.palier >= 1 && A.PALIERS[x.palier] <= 1700));
    }

    console.log(`\n${rouge ? '✗' : '✓'} ${vert} verts, ${rouge} rouge${rouge > 1 ? 's' : ''}\n`);
    process.exit(rouge ? 1 : 0);
})();
