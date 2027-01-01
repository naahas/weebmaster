// Un filet : une propriété calculée appelée AVEC des parenthèses dans le
// gabarit lève une TypeError et blanchit la page ; une méthode citée SANS
// parenthèses rend « function () {...} » ou un objet toujours vrai.
// « npm run check » ne voit ni l'un ni l'autre — ce sont des expressions
// parfaitement valides.
const fs = require('fs');
const app = fs.readFileSync('src/script/app.js', 'utf8');
const html = fs.readFileSync('src/html/home.html', 'utf8');

const iM = app.indexOf('    methods: {');
const nom = /^        (col[A-Za-z0-9_]*)\(/gm;
const calculees = new Set(), methodes = new Set();
const ou = new Map();   // nom → les lignes ou il est defini
let m;
while ((m = nom.exec(app))) {
    (m.index < iM ? calculees : methodes).add(m[1]);
    if (!ou.has(m[1])) ou.set(m[1], []);
    ou.get(m[1]).push(app.slice(0, m.index).split('\n').length);
}

const ko = [];

// ⚠️ DEUX FOIS LE MEME NOM, et rien ne proteste. Un objet JavaScript accepte
// une clef en double : la derniere ecrase la premiere, sans erreur ni
// avertissement. « npm run check » compile le gabarit, pas le script, et
// « new Function » n y voit qu une expression valide.
//
// C est arrive : une methode « colViser » ajoutee pour l apercu d une carte
// portait le nom du viseur du VOL, defini trois cents lignes plus bas. La
// nouvelle etait morte-nee, et le gabarit appelait le viseur du vol a chaque
// carte survolee — en lui passant une carte en guise de cible. Le vol
// devenait injouable, et rien nulle part ne le disait.
for (const [n, lignes] of ou) {
    if (lignes.length > 1) {
        ko.push(n + '  → défini ' + lignes.length + ' fois (lignes ' + lignes.join(', ') +
                ') — seule la dernière existe');
    }
}
// ⚠️ ET DANS TOUTES LES SECTIONS (computed, watch, methods…), pas seulement les noms en « col ».
// Deux observateurs `surHub` ont cohabité trois semaines : le premier, effacé, devait fermer les
// volets et relire les quêtes au retour d'une partie (1er janv. 2027).
{
    const vus = new Map();
    let section = '';
    app.split('\n').forEach((l, i) => {
        const t = l.match(/^    (\w+)\s*[:(].*\{\s*$/);
        if (t) section = t[1];
        else if (/^    \}/.test(l)) section = '';
        const k = ['computed', 'watch', 'methods'].includes(section) && l.match(/^        (?:async\s+|get\s+)?\*?['"]?([\w$.]+)['"]?\s*(?:\(.*\{|:\s)/);
        if (!k) return;
        const c = section + '.' + k[1];
        if (vus.has(c)) { if (!ou.has(k[1])) ko.push(c + '  → défini deux fois (lignes ' + vus.get(c) + ' et ' + (i + 1) + ') — seule la dernière existe'); }
        else vus.set(c, i + 1);
    });
    if (vus.size < 500) ko.push('la recherche de doublons ne lit que ' + vus.size + ' noms : les sections de app.js ont changé de forme');
}
for (const c of calculees) {
    if (new RegExp('\\b' + c + '\\s*\\(').test(html)) {
        ko.push(c + '  → propriété calculée, appelée avec des parenthèses');
    }
}
for (const c of methodes) {
    // « @click="fn" » est la forme normale d'un gestionnaire : Vue l'appelle
    // lui-même. On ne compte que les emplois EN PLUS de ceux-là.
    const sansParenthese = new RegExp('[^A-Za-z0-9_$.]' + c + '(?!\\s*\\()(?![A-Za-z0-9_$])', 'g');
    const gestionnaire = new RegExp('(@[a-z.]+|v-on:[a-z.]+)="' + c + '"', 'g');
    const total = (html.match(sansParenthese) || []).length;
    const permis = (html.match(gestionnaire) || []).length;
    if (total > permis) ko.push(c + '  → méthode, citée sans parenthèses (' + total + ' fois, dont ' + permis + ' en gestionnaire)');
}
console.log(ko.length ? 'À VÉRIFIER :\n  ' + ko.join('\n  ')
                      : '✅ aucun doublon, aucune confusion entre méthode et propriété calculée (' +
                        calculees.size + ' calculées, ' + methodes.size + ' méthodes)');
process.exit(ko.length ? 1 : 0);
