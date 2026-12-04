// Liste toutes les questions de Dive, telles que le jeu les tirera.
//
// ⚠️ ELLES NE SONT ÉCRITES NULLE PART, et c'est le sujet : sept sont
// rédigées à la main dans `dive-questions.js`, les cinq cents autres sont
// FABRIQUÉES au démarrage à partir du catalogue. Il n'y a donc pas de
// fichier à ouvrir — d'où cet outil, qui les recalcule à l'identique.
// Un fichier figé aurait menti dès la première mise à jour du catalogue.
//
//   npm run dive:questions              → tout, groupé par famille
//   npm run dive:questions -- persos    → une seule famille
//   npm run dive:questions -- expert    → seulement celles jouables en expert
//   npm run dive:questions -- fichier   → écrit docs/dive-questions.md

const fs = require('fs');
const path = require('path');
const A = require('../anilist-donnees');
const Q = require('../dive-questions');

const args = process.argv.slice(2).map((a) => a.toLowerCase());
const famille = ['persos', 'oeuvres', 'industrie'].find((f) => args.includes(f));
const difficulte = args.includes('expert') ? 'expert' : 'normal';
const versFichier = args.includes('fichier');

const propre = (t) => String(t).replace(/<\/?em>/g, '');

(async () => {
    await A.charger();
    if (!A.estPret()) { console.error('Socle AniList introuvable.'); process.exit(1); }
    const cat = Q.construire();

    const lignes = [];
    const dire = (s) => lignes.push(s);

    const retenues = cat.filter((q) => (!famille || q.famille === famille));
    const jouables = retenues.filter((q) => Q.jouable(q, difficulte));

    dire(`# Les questions de Dive`);
    dire('');
    dire(`${cat.length} au total · ${jouables.length} jouables en **${difficulte}**`
        + (famille ? ` · famille **${famille}**` : ''));
    dire('');
    dire('> Elles sont générées à chaque démarrage du serveur : cette liste est');
    dire('> une photo, pas une source. Pour la régénérer : `npm run dive:questions`.');
    dire('');

    // ⚠️ GROUPÉ PAR FORME, pas seulement par famille : c'est la forme qui
    // dit combien il en reste à écrire à la main. Savoir qu'il y a 338
    // questions « personnage » n'apprend rien ; savoir que 7 seulement sont
    // écrites à la main, si.
    const formes = {};
    retenues.forEach((q) => {
        const k = `${q.famille} · ${q.src.type}`;
        if (!formes[k]) formes[k] = [];
        formes[k].push(q);
    });

    Object.keys(formes).sort().forEach((k) => {
        const lot = formes[k];
        const ok = lot.filter((q) => Q.jouable(q, difficulte)).length;
        dire(`## ${k}`);
        dire('');
        dire(`${lot.length} question${lot.length > 1 ? 's' : ''} · ${ok} jouable${ok > 1 ? 's' : ''} en ${difficulte}`);
        dire('');
        lot.sort((a, b) => b.connus - a.connus).forEach((q) => {
            const jouable = Q.jouable(q, difficulte);
            const n = Q.listeReponses(q).length;
            dire(`- ${jouable ? '' : '~~'}${propre(q.texte)}${jouable ? '' : '~~'}`
                + `  *(${n} réponses, ${q.connus} connues)*`);
        });
        dire('');
    });

    const texte = lignes.join('\n');
    if (versFichier) {
        const dossier = path.join(__dirname, '..', 'docs');
        if (!fs.existsSync(dossier)) fs.mkdirSync(dossier);
        const cible = path.join(dossier, 'dive-questions.md');
        fs.writeFileSync(cible, texte, 'utf8');
        console.log(`Écrit : ${cible}  (${lignes.length} lignes)`);
    } else {
        console.log(texte);
    }
})();
