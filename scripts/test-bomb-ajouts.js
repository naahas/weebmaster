// 💣 LES PERSONNAGES AJOUTÉS DEPUIS LE PANNEAU — npm run test:bomb-ajouts (sans serveur ni base)
// Sur la VRAIE banque et la vraie règle de blocage, avec une table en mémoire.
const { getAllNamesToBlock, CHARACTER_VARIANTS, THEME_MAPPING } = require('../character-variants');
const listes = JSON.parse(require('fs').readFileSync(__dirname + '/../bombdata.json', 'utf8')).Character;
const ajouts = require('../server-bomb-ajouts');
let ko = 0;
const dit = (t, ok, plus) => { if (!ok) ko++; console.log((ok ? '  ✅ ' : '  ❌ ') + t + (ok || plus === undefined ? '' : ' — ' + JSON.stringify(plus))); };
const souple = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[\s'’\-.]/g, '');

let T = [], n = 0;
const supabase = { from: () => { let f = null, geste = (l) => l; const q = {
    select: () => q, order: () => q, limit: () => q,
    insert(r) { T.push({ id: ++n, ...r }); return q; }, update(m) { geste = (l) => l.forEach((x) => Object.assign(x, m)); return q; }, delete() { geste = (l) => { T = T.filter((x) => !l.includes(x)); }; return q; },
    eq(c, v) { f = (x) => x[c] === v; return q; },
    then: (ok) => { if (f) geste(T.filter(f)); ok({ data: T.map((x) => ({ ...x })), error: null }); },
}; return q; } };
let volumes = 0;
const groupes = (s) => CHARACTER_VARIANTS[THEME_MAPPING[s] || s];

(async () => {
    const avant = JSON.stringify(listes), gAvant = JSON.stringify(CHARACTER_VARIANTS);
    ajouts.brancher({ supabase, listes, groupes, bloquer: getAllNamesToBlock, souple, anilist: () => null, valider: (x) => (souple(x) === 'NARUTOO' ? 'NARUTO' : null), change: (p) => { volumes = p.length; } });
    const t = (...noms) => ajouts.tester('Naruto', noms);
    dit('un nom de la banque est « déjà en jeu », casse et points ignorés', t('naruto  uzumaki')[0].etat === 'deja' && t('Naruto-Uzumaki')[0].comme === 'NARUTO UZUMAKI');
    dit('un inconnu est « nouveau »', t('Zorglub Essai')[0].etat === 'neuf' && !t('Zorglub Essai')[0].nbLies);
    dit('une faute que le correcteur rattrape se dit', t('Narutoo')[0].etat === 'proche');
    dit('un mot partagé se dit avant l’ajout', t('Grand Naruto')[0].lies.includes('NARUTO'), t('Grand Naruto'));
    dit('un filtre inconnu est refusé', !(await ajouts.enregistrer({ serie: 'Rien', noms: ['A B'] })).ok);
    dit('un nom déjà en jeu est refusé', !(await ajouts.enregistrer({ serie: 'Naruto', noms: ['Zorglub', 'Sasuke'] })).ok && !T.length);
    dit('un nom qui se confondrait demande confirmation', !!(await ajouts.enregistrer({ serie: 'Naruto', noms: ['Grand Naruto'] })).confirmer && !T.length);
    const r = await ajouts.enregistrer({ serie: 'Naruto', noms: ['Zorglub Essai', 'le zorg', 'LE ZORG', ''] });
    dit('l’ajout entre, en majuscules et sans doublon', r.ok && T[0].noms.join() === 'ZORGLUB ESSAI,LE ZORG', T);
    dit('en jeu tout de suite', listes.Naruto.includes('ZORGLUB ESSAI') && listes.Naruto.includes('LE ZORG') && volumes === 1);
    dit('citer un surnom bloque le nom', getAllNamesToBlock('LE ZORG', listes.Naruto, 'Naruto').includes('ZORGLUB ESSAI'));
    dit('les autres filtres ne l’ont pas', !listes.Bleach.includes('ZORGLUB ESSAI') && ajouts.tester('Bleach', ['Zorglub Essai'])[0].etat === 'neuf');
    dit('ses propres noms ne gênent pas une modification', ajouts.tester('Naruto', ['Zorglub Essai', 'Zorgy'], 1).every((x) => x.etat === 'neuf'));
    await ajouts.enregistrer({ id: 1, serie: 'Bleach', noms: ['Zorglub Essai', 'Zorgy'] });
    dit('modifié : l’ancien part, le nouveau arrive', !listes.Naruto.includes('LE ZORG') && listes.Bleach.includes('ZORGY') && T.length === 1);
    await ajouts.supprimer(1);
    dit('supprimé : la banque et les groupes sont exactement comme avant', JSON.stringify(listes) === avant && JSON.stringify(CHARACTER_VARIANTS) === gAvant && volumes === 0);
    T.push({ id: 9, serie: 'Naruto', noms: ['SASUKE'] }); await ajouts.charger();
    dit('un ajout passé depuis dans bombdata.json ne compte pas deux fois', JSON.stringify(listes) === avant && volumes === 0);
    console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ Tout est bon'); process.exit(ko ? 1 : 0);
})();
