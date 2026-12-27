// 🔑 La clef d'un geste de Rumble, calculée DES DEUX CÔTÉS (serveur et page).
//
// Le joueur doit voir tout de suite si sa carte est bonne : un aller-retour au
// serveur se sent à chaque clic. Mais envoyer les réponses les écrirait en clair
// dans l'onglet réseau. Le serveur envoie donc l'EMPREINTE de chaque bon geste ;
// la page empreint le geste du joueur et regarde s'il y est.
//
// ⚠️ C'est un voile, pas un coffre : qui sait lire ce fichier peut tout essayer.
// Le serveur, lui, revérifie chaque geste et tient seul les places et les points.
//
// ⚠️ Chargé en <script> par home.html ET en `require` par server-rumble.js : ni
// `import` ni `export` (même montage que niveaux.js).
function rumbleCle(grain, geste) {
    const s = grain + ':' + geste;
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761);
        b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
if (typeof module !== 'undefined' && module.exports) module.exports = { rumbleCle };
