// ════════════════════════════════════════════════════════════════
// 🔗 LES VIGNETTES DES LIENS DE SALON — npm run apercus
// ════════════════════════════════════════════════════════════════
// Capture /prototypes/apercu-salon?mode=<id> à 1200 × 630 et l'écrit dans
// src/img/og-salon-<id>.jpg, un fichier par mode. C'est ce que Discord,
// WhatsApp ou X montrent sous un lien /XXXX (route `/:code` de server.js).
//
// ⚠️ À RELANCER QUAND ON TOUCHE À LA PAGE SOURCE : les images sont des
// instantanés, elles ne suivent rien toutes seules.
// ⚠️ ET LES NOMS CHANGENT AVEC ELLES, sinon personne ne les verra : Discord
// garde l'image d'une adresse en cache bien plus longtemps que nous. Le
// serveur ajoute `?v=` + la date du fichier à l'adresse (`versionApercu`),
// donc un fichier régénéré change d'adresse tout seul.
//
// Le serveur doit tourner (PORT, 7000 par défaut) : la page est servie par
// lui, avec les illustrations et les polices. Chrome est cherché à
// l'emplacement Windows habituel, ou dans la variable CHROME.
// Usage : npm run apercus            → les huit modes
//         npm run apercus -- rush    → un seul
// ════════════════════════════════════════════════════════════════
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const WS = require('ws');

const MODES = ['classic', 'bombanime', 'rush', 'ascension', 'collect', 'codanime', 'dive', 'clash'];
const BASE = 'http://localhost:' + (process.env.PORT || 7000);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SORTIE = path.join(__dirname, '..', 'src', 'img');
const dort = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const voulus = process.argv.slice(2).filter(m => MODES.includes(m));
    const liste = voulus.length ? voulus : MODES;
    if (!fs.existsSync(CHROME)) { console.error('❌ Chrome introuvable : ' + CHROME + ' (variable CHROME)'); process.exit(1); }
    try { await fetch(BASE + '/prototypes/apercu-salon'); }
    catch (e) { console.error('❌ Le serveur ne répond pas sur ' + BASE + ' — lance npm start à côté.'); process.exit(1); }

    const port = 9300 + Math.floor(Math.random() * 400);
    const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'apercu-'));
    const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profil, '--hide-scrollbars', '--mute-audio', 'about:blank']);
    let cible;
    for (let i = 0; i < 40 && !cible; i++) {
        await dort(250);
        try { cible = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(t => t.type === 'page'); } catch (e) { /* pas encore prêt */ }
    }
    if (!cible) { console.error('❌ Chrome ne répond pas.'); chrome.kill(); process.exit(1); }
    const ws = new WS(cible.webSocketDebuggerUrl);
    await new Promise(r => ws.on('open', r));
    let id = 0; const att = new Map();
    ws.on('message', m => { const d = JSON.parse(m); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } });
    const cmd = (method, params = {}) => new Promise(r => { const i = ++id; att.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

    await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
    await cmd('Page.enable');
    for (const mode of liste) {
        await cmd('Page.navigate', { url: BASE + '/prototypes/apercu-salon?mode=' + mode });
        await dort(1200);
        // ⚠️ Les polices ET l'illustration : capturée avant, la carte sortirait
        // en police de secours, ou sans personnage.
        await cmd('Runtime.evaluate', {
            expression: 'Promise.all([document.fonts.ready, ...[...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))])',
            awaitPromise: true,
        });
        await dort(300);
        const s = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
        const f = path.join(SORTIE, 'og-salon-' + mode + '.jpg');
        fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
        console.log('✅ ' + path.relative(process.cwd(), f) + ' — ' + Math.round(fs.statSync(f).size / 1024) + ' Ko');
    }
    ws.close(); chrome.kill();
    try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Chrome le tient encore, tant pis */ }
})();
