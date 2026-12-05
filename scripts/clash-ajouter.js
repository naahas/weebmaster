// ⚔️ Ajoute à Clash les N personnages les plus aimés d'une série PARMI CEUX
// QUI N'Y SONT PAS ENCORE. Demander 10 de Naruto quand on en a déjà 37 donne
// donc les dix SUIVANTS, pas dix lignes dont trente-sept déjà prises.
//
//   npm run clash:ajouter -- "Naruto" "Naruto" 10
//   npm run clash:ajouter -- "Naruto" "Naruto" 10 --ecrire
//   … --nommer "Nate River=Near" --nommer "Mihael Keehl=Mello"
//
// Le 1er argument est ce qu'on cherche chez MAL, le 2e le libellé AFFICHÉ
// sous la carte. Les deux diffèrent souvent : MAL dit « Kimetsu no Yaiba »,
// la carte doit dire « Demon Slayer ».
//
// ⚠️ IL N'ÉCRASE JAMAIS UN PORTRAIT EXISTANT : un nom déjà pris est souvent
// un HOMONYME (la Rem de Re:Zero et celle de Death Note), et `src/img` est
// servi avec sept jours de cache — une image réécrite reste l'ancienne chez
// les joueurs. En cas de collision il suffixe par la série.
//
// ⚠️ IL NE REDIMENSIONNE PAS. `scripts/portraits-convertir.js` borne à
// 300 px, note écrite quand le Rush montrait ses portraits à 225. Clash
// affiche la carte jusqu'à 620 px de haut : rapetissir rendrait les nouveaux
// visiblement plus flous que les 700 autres, qui font tous 225×350.
//
// ⚠️ RIEN N'EST ÉCRIT SANS `--ecrire`. L'essai à blanc sert à RELIRE LES
// NOMS, et ce n'est pas une politesse : voir `nomAffiche` plus bas.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RACINE = path.join(__dirname, '..');
const RUSHPIC = path.join(RACINE, 'src', 'img', 'rushpic');
const FICHIER = path.join(RACINE, 'clash-favoris.json');
const TAMPON = path.join(require('os').tmpdir(), 'clash-portraits');

const args = process.argv.slice(2);
const libres = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--nommer');
const [requete, serie, combienTxt] = libres;
const combien = parseInt(combienTxt, 10) || 10;
const ECRIRE = args.includes('--ecrire');
const FORCES = new Map();
args.forEach((a, i) => {
    if (a !== '--nommer') return;
    const [de, vers] = String(args[i + 1] || '').split('=');
    if (de && vers) FORCES.set(de.trim(), vers.trim());
});

if (!requete || !serie) {
    console.error('Usage : npm run clash:ajouter -- "<recherche MAL>" "<Série affichée>" [combien] [--ecrire]');
    process.exit(1);
}

const cle = (() => {
    const l = fs.readFileSync(path.join(RACINE, '.env'), 'utf8').split(/\r?\n/)
        .find((x) => x.trim().startsWith('MAL_CLIENT_ID='));
    if (!l) { console.error('MAL_CLIENT_ID absent de .env'); process.exit(1); }
    return l.trim().slice('MAL_CLIENT_ID='.length).trim().replace(/^["']|["']$/g, '');
})();

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => {
    const r = await fetch('https://api.myanimelist.net' + u, { headers: { 'X-MAL-CLIENT-ID': cle } });
    return r.ok ? r.json() : null;
};
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

// ⚠️ LE PRÉNOM, ET LE SURNOM SEULEMENT À LA MAIN.
// `alternative_name` ne contient pas que des surnoms : il contient aussi les
// TITRES. Premier essai sur Magi, Aladdin ET Judar sont devenus « Magi »,
// leur titre dans la série — comme « Kira » pour Light. Aucune règle
// automatique ne les distingue, d'où `--nommer` et l'essai à blanc.
function nomAffiche(n) {
    const civil = `${n.first_name || ''} ${n.last_name || ''}`.trim();
    if (FORCES.has(civil)) return FORCES.get(civil);
    return (n.first_name || n.last_name || '').trim();
}

// Une franchise s'étale sur plusieurs entrées MAL : Vegeta est dans Dragon
// Ball Z, Jotaro dans la partie 3. On suit les relations que MAL DÉCLARE, de
// proche en proche, au lieu de deviner des identifiants.
const LIEN = ['sequel', 'prequel', 'alternative_version', 'parent_story', 'side_story'];

async function personnagesDeLaFranchise(idDepart, maxEntrees) {
    const vus = new Set([idDepart]);
    const file = [idDepart];
    const out = new Map();
    let visites = 0;
    while (file.length && visites < maxEntrees) {
        const id = file.shift(); visites++;
        for (let p = 0; p < 12; p++) {
            const d = await get(`/v2/anime/${id}/characters?limit=100&offset=${p * 100}`
                              + `&fields=first_name,last_name,alternative_name,num_favorites,main_picture`);
            await pause(300);
            if (!d) break;
            for (const e of d.data) if (!out.has(e.node.id)) out.set(e.node.id, e.node);
            if (!d.paging || !d.paging.next) break;
        }
        const d = await get(`/v2/anime/${id}?fields=related_anime`);
        await pause(280);
        for (const r of (d && d.related_anime) || []) {
            if (LIEN.includes(r.relation_type) && !vus.has(r.node.id)) { vus.add(r.node.id); file.push(r.node.id); }
        }
        process.stdout.write(`\r  ${visites} entrée(s) MAL parcourue(s), ${out.size} personnages relevés...   `);
    }
    return [...out.values()];
}

(async () => {
    const rech = await get(`/v2/anime?q=${encodeURIComponent(requete)}&limit=5&fields=alternative_titles`);
    await pause(300);
    if (!rech || !rech.data.length) { console.error('Série introuvable : ' + requete); process.exit(1); }
    // Un titre EXACT bat un titre qui contient : « Kingdom » tombait sinon
    // sur « Magi: The Kingdom of Magic ».
    const k = slug(requete);
    const exact = rech.data.find((e) => {
        const a = e.node.alternative_titles || {};
        return [e.node.title, a.en, ...(a.synonyms || [])].filter(Boolean).some((t) => slug(t) === k);
    });
    const anime = (exact || rech.data[0]).node;
    console.log(`MAL [${anime.id}] ${anime.title}  →  affiché « ${serie} »\n`);

    const fichier = JSON.parse(fs.readFileSync(FICHIER, 'utf8'));
    const dejaMal = new Set(fichier.personnages.map((p) => p.malId));
    const dejaId = new Set(fichier.personnages.map((p) => p.id));
    const surDisque = new Set(fs.readdirSync(RUSHPIC));
    const dedansDeja = fichier.personnages.filter((p) => p.anime === serie).length;

    const tous = await personnagesDeLaFranchise(anime.id, 10);
    console.log('');

    // ⚠️ ON ÉCARTE D'ABORD, ON COUPE ENSUITE. Couper le top N puis retirer
    // les présents rendrait deux personnages quand on en demande dix.
    const neufs = tous
        .filter((c) => !dejaMal.has(c.id) && (c.num_favorites || 0) > 0)
        .sort((a, b) => (b.num_favorites || 0) - (a.num_favorites || 0));

    console.log(`${dedansDeja} déjà dans Clash sous « ${serie} », `
              + `${neufs.length} candidats restants, on prend les ${combien} premiers.\n`);

    fs.mkdirSync(TAMPON, { recursive: true });
    const ajouts = []; const refuses = [];

    for (const c of neufs) {
        if (ajouts.length >= combien) break;
        const civil = `${c.first_name || ''} ${c.last_name || ''}`.trim();
        const nom = nomAffiche(c);
        if (!nom) { refuses.push(`${civil || '(sans nom)'} — pas de nom exploitable`); continue; }
        let base = slug(nom);
        if (!base) { refuses.push(`${civil} — nom non translitérable`); continue; }
        let img = base + '.webp';
        if (surDisque.has(img) || dejaId.has(base)) { base += '-' + slug(serie).slice(0, 10); img = base + '.webp'; }
        if (surDisque.has(img) || dejaId.has(base)) { refuses.push(`${civil} — nom déjà pris : ${img}`); continue; }
        const url = c.main_picture && c.main_picture.medium;
        if (!url) { refuses.push(`${civil} — pas de portrait chez MAL`); continue; }

        try {
            const r = await fetch(url);
            if (!r.ok) { refuses.push(`${civil} — HTTP ${r.status}`); continue; }
            const brut = path.join(TAMPON, base + (path.extname(url).split('?')[0] || '.jpg'));
            fs.writeFileSync(brut, Buffer.from(await r.arrayBuffer()));
            execFileSync('ffmpeg', ['-y', '-i', brut, '-c:v', 'libwebp', '-quality', '88',
                                    '-compression_level', '6', path.join(ECRIRE ? RUSHPIC : TAMPON, img)],
                         { stdio: 'ignore' });
            ajouts.push({ id: base, nom, anime: serie, img, malId: c.id, favoris: c.num_favorites || 0 });
            surDisque.add(img); dejaId.add(base);
            console.log(`  + ${civil.padEnd(26)} → « ${nom} »  ${String(c.num_favorites).padStart(6)} fav   ${img}`);
        } catch (e) { refuses.push(`${civil} — ${e.message.slice(0, 60)}`); }
        await pause(160);
    }

    if (refuses.length) { console.log('\nRefusés :'); refuses.forEach((r) => console.log('  ✗ ' + r)); }
    console.log(`\n${ajouts.length} ajout(s).`);

    if (!ECRIRE) {
        console.log('ESSAI À BLANC — rien écrit. Relire les noms ci-dessus, puis relancer avec --ecrire.');
        return;
    }
    fichier.personnages = [...fichier.personnages, ...ajouts].sort((a, b) => b.favoris - a.favoris);
    fichier.at = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(FICHIER, JSON.stringify(fichier, null, 2) + '\n');
    console.log(`clash-favoris.json : ${fichier.personnages.length} personnages.`);

    // ⚠️ LA PAGE EST UN INSTANTANÉ : sans cette régénération elle montrerait
    // le casting d'avant sans rien dire.
    execFileSync(process.execPath, [path.join(__dirname, 'clash-page.js'), RACINE, 'clash-personnages.html'],
                 { stdio: 'inherit' });
})();
