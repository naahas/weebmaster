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
    ok(`${cat.length} questions`, cat.length > 400, `obtenu ${cat.length}`);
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
    const e = cat.filter((q) => Q.jouable(q, 'expert')).length;
    ok(`normal ${n} < expert ${e}`, n < e);
    ok('normal garde de quoi jouer', n >= 40, `${n} questions`);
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
    ok('⚠️ un obscur d’une série CONNUE garde son palier',
       A.plafondSerie([[90, 1]]) === 6, `Blue Lock -> ${A.plafondSerie([[90, 1]])}`);
    ok('⚠️ un obscur d’une série inconnue est plafonné au plancher',
       A.plafondSerie([[9000, 3]]) === 2, `rang 9000 -> ${A.plafondSerie([[9000, 3]])}`);
    ok('⚠️ et un personnage sans série du tout aussi',
       A.plafondSerie([]) === 2 && A.plafondSerie(null) === 2);
    ok('la plus CONNUE de ses séries décide, pas la première',
       A.plafondSerie([[9000, 1], [7, 40]]) === 6);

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
        // ⚠️ Un CLAN ne passe pas : « Cite un Uchiha » est une question à
        // part entière, et l'accepter ici paierait sa réponse.
        ok('⚠️ un nom de clan est refusé : « Uchiha »', !dit('Uchiha'),
           dit('Uchiha') ? dit('Uchiha').nom : '');
        ok('⚠️ idem « Uzumaki »', !dit('Uzumaki'));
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

    console.log('\n— Tirage —');
    const tirage = Q.tirer({ nb: 7 });
    ok('rend bien 7 questions', tirage.length === 7, `${tirage.length}`);
    ok('aucun doublon dans une partie',
       new Set(tirage.map((q) => q.id)).size === tirage.length);
    ok('`exclure` est respecté',
       !Q.tirer({ nb: 7, exclure: tirage.map((q) => q.id) }).some((q) => tirage.find((x) => x.id === q.id)));
    ok('un filtre de familles est respecté',
       Q.tirer({ nb: 5, familles: ['persos'] }).every((q) => q.famille === 'persos'));

    console.log('\n— Listes de réponses —');
    for (const q of tirage.slice(0, 3)) {
        const l = Q.listeReponses(q);
        ok(`« ${q.texte.replace(/<\/?em>/g, '').slice(0, 40)} » : ${l.length} réponses`,
           l.length >= 14 && l.every((x) => x.clefs.length && x.palier >= 1 && x.palier <= 6));
    }

    console.log(`\n${rouge ? '✗' : '✓'} ${vert} verts, ${rouge} rouge${rouge > 1 ? 's' : ''}\n`);
    process.exit(rouge ? 1 : 0);
})();
