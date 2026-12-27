// Fabrique les motifs des bombes de Noel (src/img/noel/*.svg). Tout est PROJETE sur une
// sphere : un motif plat pose sur un disque se lit comme un autocollant.
//   node scripts/noel-motifs.js
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'src', 'img', 'noel');
const n = (v) => +v.toFixed(1);
// Un generateur graine : le meme dessin a chaque passage.
let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
const svg = (nom, corps) => { const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${corps}</svg>`; fs.writeFileSync(path.join(OUT, nom + '.svg'), s); console.log(nom, (s.length / 1024).toFixed(1) + ' Ko'); };
// (longitude, latitude) en radians -> point du disque
const P = (lon, lat, R = 50) => [50 + R * Math.sin(lon) * Math.cos(lat), 50 + R * Math.sin(lat)];

// ── Sucre d orge : six bras enroules ──
{
    const bras = (dec, larg, coul) => { let d = '';
        for (let i = 0; i < 6; i++) { const a = [], b = [];
            for (let r = 0; r <= 52; r += 4) { const t = i * Math.PI / 3 + dec + Math.pow(r / 50, 1.15) * 1.5;
                a.push([50 + r * Math.cos(t), 50 + r * Math.sin(t)]); b.unshift([50 + r * Math.cos(t + larg), 50 + r * Math.sin(t + larg)]); }
            d += 'M' + a.concat(b).map((p) => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z'; }
        return `<path d="${d}" fill="${coul}"/>`; };
    svg('sucre', bras(0, .56, '#c8102e') + bras(.68, .07, '#c8102e'));
}

// ── Pull : des mailles en V, un jacquard (flocon entre deux frises) ──
{
    const M = ['................', 'x.x.x.x.x.x.x.x.', '.v.v.v.v.v.v.v.v', '................', '.......x........', '.....x.x.x......', '......xxx.......', '...x..xxx..x....', '....xxxxxxx.....', '...x..xxx..x....', '......xxx.......', '.....x.x.x......', '.......x........', '................', '.v.v.v.v.v.v.v.v', 'x.x.x.x.x.x.x.x.', '................'];
    const L = M.length, C = 15, fond = [], blanc = [], vert = [];
    for (let j = 0; j < L; j++) for (let i = 0; i < C; i++) {
        const lo = (u) => ((u - C / 2) / C) * Math.PI * .98, la = (v) => ((v - L / 2) / L) * Math.PI * .92;
        const p = (u, v) => P(lo(i + u), la(j + v)).map(n).join(' ');
        const d = `M${p(0, -.15)}L${p(.5, .35)}L${p(1, -.15)}L${p(1, .55)}L${p(.5, 1.05)}L${p(0, .55)}Z`;
        const c = M[j][i]; (c === 'x' ? blanc : c === 'v' ? vert : fond).push(d);
    }
    const s = 'stroke="#2a0208" stroke-opacity=".42" stroke-width=".7" stroke-linejoin="round"';
    svg('pull', `<path d="${fond.join('')}" fill="#fff" fill-opacity=".05" ${s}/><path d="${blanc.join('')}" fill="#fbf3e4" ${s}/><path d="${vert.join('')}" fill="#2f9a5b" ${s}/>`);
}

// ── Sapin : aiguilles, guirlande d or en helice, deux jeux d ampoules ──
{
    let clair = '', sombre = '';
    for (let k = 0; k < 330; k++) { const lo = (alea() - .5) * 2.9, la = (alea() - .5) * 2.8, [x, y] = P(lo, la), l = 3.5 + alea() * 3.5, a = Math.PI / 2 + (alea() - .5) * 1.5;
        const s = `M${n(x)} ${n(y)}l${n(Math.cos(a) * l)} ${n(Math.sin(a) * l)}`; if (k % 3) sombre += s; else clair += s; }
    const fil = [], amp = [[], []]; let q = 0;
    [-.78, -.12, .56].forEach((b) => { const pts = [];
        for (let lo = -1.5; lo <= 1.501; lo += .1) pts.push(P(lo, b + lo * .16 + .13 * Math.cos(lo * 1.3)));
        fil.push('M' + pts.map((p) => n(p[0]) + ' ' + n(p[1])).join('L'));
        for (let lo = -1.05; lo <= 1.1; lo += .42) amp[q++ % 2].push([...P(lo, b + lo * .16 + .13 * Math.cos(lo * 1.3) + .06), q]); });
    svg('sapin', `<g fill="none" stroke-linecap="round"><path d="${sombre}" stroke="#021a0e" stroke-opacity=".55" stroke-width="1.5"/><path d="${clair}" stroke="#7fd89a" stroke-opacity=".5" stroke-width="1.1"/><path d="${fil.join('')}" stroke="#3a2404" stroke-opacity=".6" stroke-width="4"/><path d="${fil.join('')}" stroke="#e6b13c" stroke-width="2.4"/><path d="${fil.join('')}" stroke="#fff3bf" stroke-width="1" stroke-dasharray="1.4 2.2"/></g>`);
    const coul = ['#ff3b46', '#ffd84a', '#4ac8ff', '#ff8ad0'];
    amp.forEach((l, i) => svg('sapin-' + 'ab'[i], l.map(([x, y], m) => { const c = coul[(m * 3 + i * 2) % 4]; return `<circle cx="${n(x)}" cy="${n(y)}" r="6.4" fill="${c}" opacity=".32"/><circle cx="${n(x)}" cy="${n(y)}" r="3.3" fill="${c}"/><circle cx="${n(x - .9)}" cy="${n(y - .9)}" r="1.1" fill="#fff"/>`; }).join('')));
}

// ── Boule de Noel : deux bandes d or et une frise de losanges, en latitude ──
{
    const lat = (b) => { const p = []; for (let lo = -1.57; lo <= 1.58; lo += .157) p.push(P(lo, b + .2 * Math.cos(lo)).map(n).join(' ')); return 'M' + p.join('L'); };
    let los = '', pts = '';
    for (let i = -4; i <= 4; i++) { const lo = i * .36, b = (u) => .2 * Math.cos(u), q = (u, v) => P(u, v + b(u)).map(n).join(' ');
        los += `M${q(lo, -.19)}L${q(lo + .13, 0)}L${q(lo, .19)}L${q(lo - .13, 0)}Z`;
        const [x, y] = P(lo + .18, b(lo + .18)); if (i < 4) pts += `<circle cx="${n(x)}" cy="${n(y)}" r="1.5"/>`; }
    const or = (d, w) => `<path d="${d}" stroke="#5c3206" stroke-opacity=".55" stroke-width="${w + 1.6}"/><path d="${d}" stroke="url(#o)" stroke-width="${w}"/>`;
    svg('boule', `<defs><linearGradient id="o"><stop offset="0" stop-color="#b9801c"/><stop offset=".3" stop-color="#fff0b4"/><stop offset=".6" stop-color="#e6b13c"/><stop offset="1" stop-color="#7d4f0c"/></linearGradient></defs><g fill="none">${or(lat(-.34), 3)}${or(lat(.34), 3)}</g><path d="${los}" fill="url(#o)" stroke="#5c3206" stroke-opacity=".5" stroke-width=".8"/><g fill="#fff3c4">${pts}</g>`);
}

// ── Boule a neige : la scene sous le verre ──
{
    const sap = (x, y, h, c) => [0, 1, 2].map((i) => { const w = h * (.2 + i * .1), t = y - h + i * h * .24; return `<path d="M${x} ${n(t)}L${n(x + w)} ${n(t + h * .42)}L${n(x - w)} ${n(t + h * .42)}Z" fill="${c}"/><path d="M${x} ${n(t)}L${n(x + w * .52)} ${n(t + h * .22)}L${x} ${n(t + h * .15)}L${n(x - w * .52)} ${n(t + h * .22)}Z" fill="#f4fbff"/>`; }).join('');
    svg('neige', `<defs><radialGradient id="c" cx=".5" cy=".62" r=".75"><stop offset="0" stop-color="#5b8fd0"/><stop offset=".45" stop-color="#23477f"/><stop offset="1" stop-color="#0a1836"/></radialGradient><radialGradient id="l"><stop offset="0" stop-color="#ffd77a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#c)"/><path d="M0 66Q26 52 52 63T100 58V100H0Z" fill="#9dbfe6"/>${sap(19, 74, 34, '#13472f')}${sap(80, 73, 40, '#0f3d2a')}<circle cx="50" cy="66" r="24" fill="url(#l)"/><path d="M37 75V60L50 48L63 60V75Z" fill="#7c2f22"/><path d="M33 62L50 45L67 62L64 64.5L50 51L36 64.5Z" fill="#f7fcff"/><path d="M57 50V43.500H61V54Z" fill="#5c2018"/><rect x="42" y="61" width="6.500" height="6.500" fill="#ffe08a"/><path d="M52.500 75V63.500Q55.500 60.500 58.500 63.500V75Z" fill="#ffb84a"/><path d="M0 76Q28 67 55 75T100 73V100H0Z" fill="#eef7ff"/><path d="M0 88Q40 78 100 88V100H0Z" fill="#cfe3f6"/>`);
}
