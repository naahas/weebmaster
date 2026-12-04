// Vérifie le socle AniList : chargement, index, noms français, tolérance.
//
// ⚠️ Les attentes portent sur des SÉRIES ARCHI-CONNUES, jamais sur un
// figurant : l'export AniList sera régénéré un jour, et les favoris auront
// bougé. Que Luffy reste devant un homonyme obscur, en revanche, est vrai
// aujourd'hui et le restera.
//
//   npm run test:anilist

const A = require('../anilist-donnees');

let vert = 0;
let rouge = 0;

function ok(titre, condition, detail) {
    if (condition) { vert++; console.log(`  ✓ ${titre}`); }
    else { rouge++; console.log(`  ✗ ${titre}${detail ? `\n      ${detail}` : ''}`); }
}

function perso(texte, attendu) {
    const p = A.trouverPerso(texte);
    ok(`« ${texte} » → ${attendu}`,
       p && A.norm(p.nom).includes(A.norm(attendu)),
       p ? `obtenu « ${p.nom} » (${p.favoris} favoris)` : 'introuvable');
}

(async () => {
    console.log('\n🌊 Socle AniList\n');

    const t0 = Date.now();
    const charge = await A.charger();
    ok(`chargement (${Date.now() - t0} ms)`, charge === true && A.estPret());
    if (!A.estPret()) { console.log('\nSocle absent, on s\'arrête là.\n'); process.exit(1); }

    console.log('\n— Les noms que tout le monde tape —');
    perso('luffy', 'Luffy');
    perso('zoro', 'Zoro');
    perso('itachi', 'Itachi Uchiha');
    perso('goku', 'Goku');
    perso('mikasa', 'Mikasa');
    perso('gojo', 'Gojou');
    perso('naruto', 'Naruto Uzumaki');

    console.log('\n— Le plus aimé gagne (régression : ces trois tombaient sur des figurants) —');
    const itachi = A.trouverPerso('itachi');
    ok('« itachi » n\'est plus un figurant à 7 favoris',
       itachi && itachi.favoris > 10000, itachi ? `${itachi.nom}, ${itachi.favoris} favoris` : 'introuvable');
    const goku = A.trouverPerso('goku');
    ok('« goku » n\'est plus un figurant à 1 favori',
       goku && goku.favoris > 1000, goku ? `${goku.nom}, ${goku.favoris} favoris` : 'introuvable');
    const mikasa = A.trouverPerso('mikasa');
    ok('« mikasa » n\'est plus un figurant à 23 favoris',
       mikasa && mikasa.favoris > 10000, mikasa ? `${mikasa.nom}, ${mikasa.favoris} favoris` : 'introuvable');

    console.log('\n— Les noms français, qu\'AniList ignore —');
    const sangoku = A.trouverPerso('sangoku');
    ok('« sangoku » ne rapporte plus 1700 m',
       sangoku && sangoku.favoris > 1000, sangoku ? `${sangoku.nom}, ${sangoku.favoris} favoris` : 'introuvable');
    perso('livaï', 'Levi');
    perso('krilin', 'Kuririn');

    console.log('\n— Œuvres —');
    const op = A.trouverOeuvre('one piece');
    ok('« one piece » → ONE PIECE', op && /one piece/i.test(op.titre), op ? op.titre : 'introuvable');
    const aot = A.trouverOeuvre('shingeki no kyojin');
    ok('« shingeki no kyojin » → Attack on Titan', aot && /titan/i.test(aot.titre), aot ? aot.titre : 'introuvable');
    const br = A.trouverOeuvre('battle royale');
    ok('« battle royale » existe (manga seulement)', br && /battle royale/i.test(br.titre), br ? br.titre : 'introuvable');

    console.log('\n— Romanisations concurrentes —');
    ok('« katekyou » = « katekyo »', A.norm('Katekyou') === A.norm('Katekyo'));
    ok('« gokuu » = « goku »', A.norm('Gokuu') === A.norm('Goku'));
    ok('les accents tombent', A.norm('Livaï') === 'livai');

    console.log('\n— Tolérance aux fautes —');
    const liste = [
        { nom: 'Mikasa Ackerman', clefs: ['mikasaackerman', 'mikasa'] },
        { nom: 'Eren Yeager', clefs: ['erenyeager', 'eren'] },
        { nom: 'Ace', clefs: ['ace'] },
    ];
    ok('exact : « eren »', A.correspondre(liste, 'eren') === liste[1]);
    ok('deux fautes à 11+ lettres : « mikasaakerman »',
       A.correspondre(liste, 'mikasaakerman') === liste[0]);
    ok('pas de tolérance sous 5 lettres : « ice » ne vaut pas « Ace »',
       A.correspondre(liste, 'ice') === null);
    // ⚠️ LE SEUIL EST REDESCENDU DE 7 À 5 le 3 décembre 2026 : Adem veut la
    // même indulgence que dans BombAnime. Ce test est là pour qu'on ne le
    // remonte pas par réflexe en voyant l'exploit d'en dessous.
    const courts = [
        { nom: 'Nami', clefs: ['nami'], poids: 9000 },
        { nom: 'Sanji', clefs: ['sanji'], poids: 8000 },
    ];
    ok('cinq lettres suffisent : « namii » vaut Nami',
       A.correspondre(courts, 'namii') === courts[0],
       JSON.stringify(A.correspondre(courts, 'namii')));
    ok('quatre lettres, non : « nam » ne vaut rien',
       A.correspondre(courts, 'nam') === null);

    // ⚠️ L'EXPLOIT DU 2 DÉCEMBRE, ET CE QUI LE FERME MAINTENANT. « ichigo »
    // validait « Ichiyou Higuchi » dans une question Bungo Stray Dogs et
    // payait 450 m. Ce n'est plus le seuil qui l'arrête mais le garde
    // `dejaUnNomDuCatalogue` : « ichigo » est un vrai nom du catalogue, donc
    // ce joueur ne s'est pas trompé de frappe — il s'est trompé de question.
    const bsd = [
        { nom: 'Ichiyou Higuchi', clefs: ['ichiyohiguchi', 'ichiyo', 'higuchi'] },
        { nom: 'Osamu Dazai', clefs: ['osamudazai', 'dazai'] },
    ];
    ok('⚠️ « ichigo » ne vaut toujours pas « Ichiyou » (exploit fermé)',
       A.correspondre(bsd, 'ichigo') === null,
       JSON.stringify(A.correspondre(bsd, 'ichigo')));
    ok('mais la vraie faute de frappe passe : « dazaii » → Dazai',
       A.correspondre(bsd, 'dazaii') === bsd[1],
       JSON.stringify(A.correspondre(bsd, 'dazaii')));

    // ⚠️ À ÉGALITÉ, LE PLUS AIMÉ GAGNE. Sur une liste générée, « Nami »
    // cohabite avec « Nami Koyama » : refuser l'égalité, c'était refuser
    // exactement les fautes qu'on vient d'ouvrir.
    const homonymes = [
        { nom: 'Nami', clefs: ['nami'], poids: 9000 },
        { nom: 'Nami Koyama', clefs: ['namikoyama', 'nami'], poids: 3 },
    ];
    ok('⚠️ à égalité de distance, le plus aimé gagne',
       A.correspondre(homonymes, 'namii') === homonymes[0],
       JSON.stringify(A.correspondre(homonymes, 'namii')));
    // Et quand même le plus aimé ne départage pas, on refuse : là il n'y a
    // plus de règle, seulement un tirage au sort payé en mètres.
    const jumeaux = [
        { nom: 'Kirito', clefs: ['kiritoxx'], poids: 500 },
        { nom: 'Kiritsu', clefs: ['kiritsxx'], poids: 500 },
    ];
    ok('⚠️ deux candidats aussi aimés l\'un que l\'autre : refusé',
       A.correspondre(jumeaux, 'kiritzxx') === null);
    ok('inconnu refusé', A.correspondre(liste, 'xyzzyplover') === null);
    // « zorro » passe maintenant par la distance ET par l'alias — et c'est
    // l'alias qui dit au garde que « zorro » et Zoro sont la même personne,
    // sans quoi il refuserait sa propre correction.
    const equipage = [{ nom: 'Zoro Roronoa', clefs: ['zorororonoa', 'zoro'], poids: 30000 }];
    ok('« zorro » vaut Zoro, et le garde ne s\'y oppose pas',
       A.correspondre(equipage, 'zorro') === equipage[0],
       JSON.stringify(A.correspondre(equipage, 'zorro')));
    ok('l\'alias le dit aussi', A.trouverPerso('zorro') && /zoro/i.test(A.trouverPerso('zorro').nom),
       A.trouverPerso('zorro') ? A.trouverPerso('zorro').nom : 'introuvable');

    console.log('\n— Les titres volés —');
    // ⚠️ LE BUG D'ADEM, 3 décembre 2026 : il répond « demon slayer » et le
    // jeu lui compte « Onigiri », un ONA de 2016 dont AniList donne
    // « Demon Slayer » comme titre anglais. 188 clés étaient dans ce cas.
    ok('⚠️ « demon slayer » rend Kimetsu, pas Onigiri',
       /kimetsu/i.test((A.trouverOeuvre('demon slayer') || {}).titre || ''),
       (A.trouverOeuvre('demon slayer') || {}).titre);
    ok('et « onigiri » rend toujours Onigiri',
       (A.trouverOeuvre('onigiri') || {}).titre === 'Onigiri');
    // ⚠️ ON NE RÉATTRIBUE PAS UN MOT : « attack » ne désigne pas Attack on
    // Titan. La clé est retirée au petit et donnée à personne.
    ok('⚠️ « attack » n’est donné à personne', A.trouverOeuvre('attack') === null);
    ok('⚠️ ni « princess », ni « samurai »',
       A.trouverOeuvre('princess') === null && A.trouverOeuvre('samurai') === null);
    // ⚠️ RÉGRESSION ATTRAPÉE AU TEST : juger la clé sur chacun de ses
    // détenteurs bannissait « my hero academia » à cause d'un homonyme
    // minuscule. On la juge sur le PLUS CONNU de ses détenteurs.
    ok('⚠️ un titre exact n’est jamais volé à son propriétaire',
       (A.trouverOeuvre('my hero academia') || {}).titre === 'My Hero Academia',
       (A.trouverOeuvre('my hero academia') || {}).titre);
    // Les noms usuels nommés à la main dans RACCOURCIS.
    for (const [court, attendu] of [['kuroko', /kuroko/i], ['kaguya sama', /kaguya/i],
                                    ['mob psycho', /mob psycho/i], ['code geass', /code geass/i],
                                    ['sakamoto days', /sakamoto/i]]) {
        const o = A.trouverOeuvre(court);
        ok(`« ${court} » tombe juste`, !!o && attendu.test(o.titre), o ? o.titre : 'refusé');
    }
    ok('aucune cible de RACCOURCIS n’est introuvable',
       Object.values(A.RACCOURCIS).every((t) => A.trouverOeuvre(t) !== null),
       Object.values(A.RACCOURCIS).filter((t) => A.trouverOeuvre(t) === null).join(', '));

    console.log('\n— Ce qui n’est pas cotable —');
    // ⚠️ LES DEUX RÈGLES QUI ONT PERMIS D'OUVRIR LE CATALOGUE ENTIER le
    // 3 décembre 2026. Elles disent la même chose de deux façons : ce dont
    // on ne peut pas mesurer la rareté est payé au plancher, pas au maximum.
    // Les retirer, c'est rouvrir la ferme à 1 700 m sur 83 000 figurants.
    ok('⚠️ zéro favori : plafonné au plancher', A.plafondFavoris(0) === A.depuisHuit(2));
    ok('un seul favori suffit à être coté', A.plafondFavoris(1) === A.depuisHuit(6));
    ok('⚠️ une œuvre sous 1 000 de popularité n’est pas cotable',
       A.cotable(999) === false && A.cotable(1000) === true);
    // ⚠️ LE PLANCHER SE DIT EN METRES, PLUS EN NUMERO. L'echelle est passee a
    // cent crans le 4 decembre 2026 : le numero change, le PRIX non, et
    // c'est le prix qui est la promesse. Un test ecrit sur le numero
    // casserait a chaque regraduation sans que rien n'ait bouge pour le
    // joueur.
    ok('le plancher vaut toujours 80 m', A.PALIERS[A.PLANCHER] === 80,
       `palier ${A.PLANCHER} = ${A.PALIERS[A.PLANCHER]} m`);
    // Et le catalogue est bien celui, complet, qu'on a basculé ce jour-là.
    ok('le catalogue porte les persos sans favori',
       A.base.c.filter((p) => (p[4] || 0) === 0).length > 50000,
       A.base.c.filter((p) => (p[4] || 0) === 0).length + ' à zéro favori');
    ok('et les mangas confidentiels',
       A.base.m.length > 90000, A.base.m.length + ' mangas');

    console.log('\n— Rareté —');
    ok('favoris : le plus aimé est au palier 1', A.palierParFavoris(39000, 39000) === 1);
    ok('favoris : un inconnu paie 1700 m', A.PALIERS[A.palierParFavoris(1, 39000)] === 1700,
       `${A.PALIERS[A.palierParFavoris(1, 39000)]} m`);
    ok('rang : le 1er centile est au palier 1', A.palierParRang(10, 10000) === 1);
    ok('rang : la queue paie 1700 m', A.PALIERS[A.palierParRang(9500, 10000)] === 1700,
       `${A.PALIERS[A.palierParRang(9500, 10000)]} m`);

    console.log(`\n${rouge ? '✗' : '✓'} ${vert} vert${vert > 1 ? 's' : ''}, ${rouge} rouge${rouge > 1 ? 's' : ''}\n`);
    process.exit(rouge ? 1 : 0);
})();
