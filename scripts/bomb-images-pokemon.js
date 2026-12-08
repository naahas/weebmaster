// 🖼️ BombAnime — les illustrations des Pokémon, prises chez PokéAPI.
//
//   npm run bomb:images:pokemon             essai à blanc : le rapport, rien d écrit
//   npm run bomb:images:pokemon -- --ecrire écrit dans bombimages.json
//
// ⚠️ POURQUOI PAS MYANIMELIST, comme les autres séries (bomb-images-mal.js) :
// la série Pokemon de BombAnime cite les Pokémon par leur NOM FRANÇAIS
// (« BULBIZARRE », « DRACAUFEU »), que MAL ne connaît pas. PokéAPI publie la
// table des noms par langue en un seul fichier CSV — langue 5 = français —
// et ses illustrations officielles sont rangées par numéro de Pokédex.
//
// Rien n est téléchargé : le jeu lie l image directement, comme pour MAL.
// ⚠️ Les illustrations sont CARRÉES (475×475) là où les portraits MAL sont
// en 225×350 : le cadre du jeu doit les afficher en entier, pas les rogner.
//
// Les dresseurs de la liste (Sacha, Pierre, Ondine…) n ont pas d image ici :
// le rapport les compte à part.

const fs = require('fs');
const path = require('path');

const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv';
const IMG = (n) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${n}.png`;
const FRANCAIS = '5';
const ecrire = process.argv.includes('--ecrire');

const norm = s => String(s || '').toUpperCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '');

(async () => {
    const r = await fetch(CSV);
    if (!r.ok) { console.error('PokéAPI', r.status); process.exit(1); }
    const idx = new Map();
    for (const ligne of (await r.text()).split(/\r?\n/).slice(1)) {
        // pokemon_species_id,local_language_id,name,genus — le nom n a jamais de virgule
        const [id, langue, nom] = ligne.split(',');
        if (langue === FRANCAIS && nom) idx.set(norm(nom), +id);
    }
    console.log(`PokéAPI : ${idx.size} noms français`);

    const noms = (require('../bombdata.json').Character || {}).Pokemon || [];
    const trouve = {}, manque = [];
    for (const nom of noms) {
        const n = idx.get(norm(nom));
        if (n) trouve[nom] = IMG(n); else manque.push(nom);
    }

    const cheminImages = path.join(__dirname, '..', 'bombimages.json');
    const toutes = JSON.parse(fs.readFileSync(cheminImages, 'utf8'));
    const avant = toutes.Pokemon || {};
    const gardees = Object.keys(avant).filter(k => !trouve[k]);

    console.log(`\nPokemon : ${noms.length} noms dans bombdata`);
    console.log(`  ✅ illustration      ${Object.keys(trouve).length}`);
    console.log(`  ❌ sans illustration ${manque.length} (surtout des dresseurs)`);
    console.log(`  📌 images gardées    ${gardees.length}`);
    if (manque.length) console.log('\nSans illustration :\n  ' + manque.join(', '));

    if (!ecrire) { console.log('\nEssai à blanc — rien n est écrit. Ajouter --ecrire.'); return; }
    const sortie = {};
    for (const k of gardees) sortie[k] = avant[k];
    Object.assign(sortie, trouve);
    toutes.Pokemon = sortie;
    fs.writeFileSync(cheminImages, JSON.stringify(toutes, null, 2) + '\n');
    console.log(`\n✍️  bombimages.json : Pokemon porte ${Object.keys(sortie).length} images.`);
})();
