// npm run silhouettes -- <dossier>   (ou : node scripts/detourer-silhouettes.js <dossier> [sortie])
//
// Les images de l'étage Silhouette d'Ascension. Prend les sil_<id>.jpg/png d'un dossier
// (<id> = celui d'une fiche de characters dans ascensiondata.json) et écrit <id>.webp
// dans src/img/ascensionpic/ascensionsil. Il ne supprime rien à la source.
// ⚠️ Prévu pour un FOND BLANC UNI (Pinterest, rendus officiels). Relire le résultat :
// un trait de dessin troué peut laisser entrer le fond dans un vêtement blanc —
// c'est ce que R (5 par défaut) colmate. Sur une image difficile, le monter.
// Fond blanc uni -> transparent : remplissage depuis les bords sur les pixels
// presque blancs (seuls ceux RELIÉS au bord partent : le blanc d'une chemise reste),
// adoucissement du bord, recadrage serré, WebP avec alpha, 640 px de haut au plus.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const src = process.argv[2], out = process.argv[3] || path.join(__dirname, '..', 'src', 'img', 'ascensionpic', 'ascensionsil');
if (!src) { console.error('Usage : npm run silhouettes -- <dossier>'); process.exit(1); } fs.mkdirSync(out, { recursive: true });
const SEUIL = +(process.env.SEUIL || 232);   // min(r,g,b) au-dessus = « blanc de fond »
for (const f of fs.readdirSync(src).filter((x) => /^sil_.*\.(jpe?g|png|webp)$/i.test(x))) {
  const p = path.join(src, f);
  const [W, H] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p]).toString().trim().split(',').map(Number);
  const px = execFileSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 });
  // Le trait d'un dessin peut avoir des trous d'un pixel : par eux le remplissage entrerait
  // dans un bas ou une chemise blanche. On épaissit donc la barrière de R pixels.
  const R = +(process.env.R || 5), clair = (i) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) >= SEUIL;
  const blanc = (i) => { if (!clair(i)) return false; if (!R) return true; const x = i % W, y = (i / W) | 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && Math.min(px[(yy * W + xx) * 4], px[(yy * W + xx) * 4 + 1], px[(yy * W + xx) * 4 + 2]) < 200) return false; } return true; };
  const fond = new Uint8Array(W * H), pile = [];
  const pousser = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (fond[i] || !blanc(i)) return; fond[i] = 1; pile.push(i); };
  for (let x = 0; x < W; x++) { pousser(x, 0); pousser(x, H - 1); }
  for (let y = 0; y < H; y++) { pousser(0, y); pousser(W - 1, y); }
  while (pile.length) { const i = pile.pop(), x = i % W, y = (i / W) | 0; pousser(x + 1, y); pousser(x - 1, y); pousser(x, y + 1); pousser(x, y - 1); }
  // La barrière épaissie a laissé un liseré blanc de R pixels : on le repèle, couche par couche
  for (let k = 0; k < R + 1; k++) { const a = []; for (let i = 0; i < W * H; i++) { if (fond[i] || !clair(i)) continue; const x = i % W; if ((x > 0 && fond[i - 1]) || (x < W - 1 && fond[i + 1]) || fond[i - W] || fond[i + W]) a.push(i); } a.forEach((i) => (fond[i] = 1)); }
  // Morceaux détachés (traits, poussières) : on ne garde que ceux d'au moins 3 % du plus gros
  { const comp = new Int32Array(W * H).fill(-1), tailles = []; for (let d = 0; d < W * H; d++) { if (fond[d] || comp[d] >= 0) continue; const c = tailles.length, q = [d]; comp[d] = c; let n = 0; while (q.length) { const i = q.pop(); n++; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !fond[j] && comp[j] < 0) { comp[j] = c; q.push(j); } } tailles.push(n); } const max = Math.max(...tailles); for (let i = 0; i < W * H; i++) if (!fond[i] && tailles[comp[i]] < max * 0.03) fond[i] = 1; }
  // Bord : un pixel du perso qui touche le fond prend une alpha selon sa clarté (anticrénelage du JPG)
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (fond[i]) { px[i * 4 + 3] = 0; continue; }
    const voisinFond = (x > 0 && fond[i - 1]) || (x < W - 1 && fond[i + 1]) || (y > 0 && fond[i - W]) || (y < H - 1 && fond[i + W]);
    if (voisinFond) { const m = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); px[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((255 - m) * 255 / (255 - 180)))); }
    if (px[i * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const nom = f.replace(/\.[^.]+$/, '').replace(/^sil_/, '') + '.webp';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-',
    '-vf', `crop=${cw}:${ch}:${x0}:${y0},scale=-2:'min(640,ih)':flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', '-pix_fmt', 'yuva420p', path.join(out, nom)], { input: px });
  const part = (fond.reduce((a, b) => a + b, 0) / (W * H) * 100).toFixed(0);
  console.log(nom.padEnd(14), `${W}x${H} -> crop ${cw}x${ch}`, `fond ${part} %`, (fs.statSync(path.join(out, nom)).size / 1024).toFixed(0) + ' Ko');
}
