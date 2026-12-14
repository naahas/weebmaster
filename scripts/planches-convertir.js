// 📖 Les planches du quiz : passe en WebP tout ce qui traine dans
// src/img/planches/<serie>/ et supprime l original.
//
//   npm run planches:convertir
//
// Un dossier par série, au nom de la série du quiz (« bleach », « one-piece »,
// « kimetsu-no-yaiba »…), quatre ou cinq pages dedans. Les pages s affichent
// voilées et en fond : 1 100 px de haut suffisent, une page en PNG pèse dix fois
// sa version WebP.
//
// ⚠️ Le serveur lit le dossier AU DÉMARRAGE : une série ajoutée ne paraît
// qu après un redémarrage.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RACINE = path.join(__dirname, '..', 'src', 'img', 'planches');
const HAUT = 1100;
let faits = 0, avant = 0, apres = 0;
for (const serie of fs.existsSync(RACINE) ? fs.readdirSync(RACINE) : []) {
    const dir = path.join(RACINE, serie);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const nom of fs.readdirSync(dir)) {
        if (!/\.(png|jpe?g|bmp|avif)$/i.test(nom)) continue;
        const src = path.join(dir, nom);
        const dst = path.join(dir, nom.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.webp');
        if (fs.existsSync(dst)) { console.log('⏭️  déjà là : ' + serie + '/' + path.basename(dst)); continue; }
        execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src,
            '-vf', `scale=-2:'min(${HAUT},ih)'`, '-c:v', 'libwebp', '-quality', '74', dst]);
        avant += fs.statSync(src).size; apres += fs.statSync(dst).size;
        fs.unlinkSync(src); faits++;
    }
}
console.log(`✅ ${faits} planche(s) converties — ${Math.round(avant / 1024)} Ko → ${Math.round(apres / 1024)} Ko`);
