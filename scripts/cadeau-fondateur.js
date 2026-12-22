// 🎁 LE CADEAU DE LA 1.8 (Adem, 22 dec. 2026)
//
// Tous les comptes inscrits qui ont joue AU MOINS CINQ PARTIES recoivent :
//   · les titres exclusifs « Fondateur » (prefixe) et « de la genese » (suffixe) ;
//   · la bombe Perle noire, la bulle Galaxie, le bateau Hollandais Volant ;
//   · les fonds d accueil Reze et Mikasa.
//
// ⚠️ ON AJOUTE, ON NE REMPLACE RIEN : ce que le joueur possede deja (C LA et son titre Divin, Tetrix et sa
// bombe Givre) reste a lui, et rien n est equipe a sa place.
// ⚠️ Sans `--ecrire`, rien n est ecrit : l essai a blanc dit qui recevrait quoi.
//
//   node scripts/cadeau-fondateur.js            # essai a blanc
//   node scripts/cadeau-fondateur.js --ecrire   # pour de vrai (base de PRODUCTION)

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const COS = require('../src/script/cosmetiques.js');
const { TITRES_PAR_ID } = require('../src/script/titres.js');

const ECRIRE = process.argv.includes('--ecrire');
const MIN_PARTIES = 5;
const TITRES = ['fondateur', 'delagenese'];
const OBJETS = { bombes: ['perle'], bulles: ['galaxie'], bateaux: ['dutchman'], fonds: ['a-reze', 'a-snk'] };

for (const id of TITRES) if (!TITRES_PAR_ID[id]) throw new Error('Titre inconnu : ' + id);
for (const [r, ids] of Object.entries(OBJETS)) for (const id of ids) if (!COS.objetCosmetique(r, id)) throw new Error('Objet inconnu : ' + r + '/' + id);

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

(async () => {
    const comptes = [];
    for (let de = 0; ; de += 1000) {
        const { data, error } = await supabase.from('comptes').select('id, pseudo, parties, titres, cosmetiques')
            .gte('parties', MIN_PARTIES).order('parties', { ascending: false }).range(de, de + 999);
        if (error) throw error;
        comptes.push(...data);
        if (data.length < 1000) break;
    }
    console.log(`${comptes.length} compte(s) avec ${MIN_PARTIES} parties ou plus.${ECRIRE ? '' : '  (essai a blanc — --ecrire pour distribuer)'}\n`);

    let faits = 0, deja = 0;
    for (const c of comptes) {
        const titres = Array.isArray(c.titres) ? [...c.titres] : [];
        const brut = c.cosmetiques && typeof c.cosmetiques === 'object' ? c.cosmetiques : {};
        const possede = { ...(brut.possede || {}) };
        const ajouts = [];
        for (const id of TITRES) if (!titres.includes(id)) { titres.push(id); ajouts.push(id); }
        for (const [r, ids] of Object.entries(OBJETS)) {
            const l = Array.isArray(possede[r]) ? [...possede[r]] : [];
            for (const id of ids) if (!l.includes(id)) { l.push(id); ajouts.push(r + '/' + id); }
            possede[r] = l;
        }
        console.log(`  ${String(c.parties).padStart(4)} parties  ${(c.pseudo || '(sans pseudo)').padEnd(22)} ${ajouts.length ? '+ ' + ajouts.length + ' objet(s)' : 'deja servi'}`);
        if (!ajouts.length) { deja++; continue; }
        if (!ECRIRE) continue;
        // ⚠️ `equipe` et tout autre champ de la colonne sont gardes tels quels : on ne remplace que `possede`.
        const { error } = await supabase.from('comptes').update({ titres, cosmetiques: { ...brut, possede } }).eq('id', c.id);
        if (error) { console.error('    ⚠️ echec :', error.message); continue; }
        faits++;
    }
    console.log(`\n${ECRIRE ? faits + ' compte(s) servis' : (comptes.length - deja) + ' compte(s) seraient servis'}, ${deja} deja servi(s).`);
})().catch((e) => { console.error(e); process.exit(1); });
