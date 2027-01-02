// ══════════════════════════════════════════════════════════════════
// 🖼 LES FONDS DU QUIZ — ville, bibliothèque, mur de mangas, cerisier
//
// Retenus par Adem le 2 janv. 2027 au banc /prototypes-quiz-fonds.html,
// avec leur force de jour et de nuit (`jour`, `nuit`). Le SERVEUR en tire un par
// partie, le même pour tout le salon (`tirerDecorQuiz`, server.js, où un fond
// ajouté ici doit aussi être nommé). `tirer` ne sert qu'aux bancs.
// Style : fin de home-quiz.css, préfixe `qf-`.
//
// Tout est dessiné en tons du fond (--t1, --t2, --t3), un seul dessin pour les
// deux thèmes. Le hasard est à graine fixe : la ville est toujours la même.
// ⚠️ Le calque vit DANS #qz mais ne doit pas être refait à chaque question :
// quiz-ecran.js vide l'écran autour de lui (voir `rendre`).
// ══════════════════════════════════════════════════════════════════
const QuizFonds = (() => {
    const W = 1920, H = 1080;
    let tel = false;
    const graine = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const n1 = (v) => Math.round(v * 10) / 10;
    // Sur téléphone on ne voit qu'un tiers du dessin : le bord gauche, pas le milieu.
    const svg = (c, cale = 'xMidYMax') => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="${tel ? cale.replace('xMid', 'xMin') : cale} slice">${c}</svg>`;

    function ville() {
      const a = graine(7);
      const rang = (base, hmin, hmax, ton, fen) => {
        let x = -20, d = '', f = '';
        while (x < W + 20) {
          const l = 62 + a() * 110, cote = Math.abs((x + l / 2) - W / 2) / (W / 2);
          const h = hmin + (hmax - hmin) * (.25 + .75 * cote) * (.6 + a() * .4), y = base - h;
          d += `M${n1(x)} ${H}V${n1(y)}H${n1(x + l)}V${H}Z`;
          const k = a();
          if (k < .25) d += `M${n1(x + l * .3)} ${n1(y)}v-26h26v26Z`;                       // local technique
          else if (k < .45) d += `M${n1(x + l * .5)} ${n1(y)}v-58h3v58Z M${n1(x + l * .5 - 11)} ${n1(y - 44)}h25v3h-25Z`; // antenne
          else if (k < .6) d += `M${n1(x + l * .2)} ${n1(y)}v-10h5v-22h30v22h5v10Z`;        // citerne
          if (fen) for (let fy = y + 20; fy < H - 20; fy += 27) for (let fx = x + 13; fx < x + l - 16; fx += 21) if (a() < .34) f += `M${n1(fx)} ${n1(fy)}h9v12h-9Z`;
          x += l + (a() < .2 ? 14 : 0);
        }
        return `<path d="${d}" fill="var(--${ton})"/>` + (fen ? `<path d="${f}" fill="var(--t3)" opacity=".75"/>` : '');
      };
      const poteau = (x, s) => `<g stroke="var(--t3)" fill="none"><path d="M${x} ${H}V330" stroke-width="11"/><path d="M${x - 74} 372H${x + 74}M${x - 52} 424H${x + 52}" stroke-width="7"/><path d="M${x - 64} 372v-15M${x - 30} 372v-15M${x + 30} 372v-15M${x + 64} 372v-15" stroke-width="6"/></g><rect x="${x + s * 10 - (s < 0 ? 30 : 0)}" y="446" width="30" height="48" rx="5" fill="var(--t3)"/>`;
      const fil = (y, c) => `M-40 ${y - 60}Q70 ${y + 34} 196 ${y}Q960 ${y + c} 1724 ${y}Q1850 ${y + 34} 1960 ${y - 60}`;
      return svg(`<circle cx="1560" cy="250" r="128" fill="var(--t1)"/>${rang(H, 210, 620, 't1', false)}${rang(H, 90, 430, 't2', true)}
        ${poteau(196, 1)}${poteau(1724, -1)}<path d="${fil(357, 250)}${fil(374, 300)}${fil(425, 330)}" fill="none" stroke="var(--t3)" stroke-width="2.5"/>`);
    }
    function biblio() {
      const a = graine(33); let e = '';
      for (let r = 0; r < 4; r++) {
        const sol = 262 + r * 272; let x = -14;
        while (x < W + 20) {
          const serie = 3 + Math.floor(a() * 7), l = 26 + Math.floor(a() * 20), h = 176 + Math.floor(a() * 48), ton = a() < .6 ? 't1' : 't2', det = ton === 't1' ? 't2' : 't3', motif = Math.floor(a() * 3);
          for (let k = 0; k < serie && x < W + 20; k++) {
            e += `<rect x="${x}" y="${sol - h}" width="${l}" height="${h}" fill="var(--${ton})" stroke="var(--fond)" stroke-width="2"/>`;
            if (motif === 0) e += `<path d="M${x + l / 2} ${sol - h + 26}v${h * .46}" stroke="var(--${det})" stroke-width="${n1(l * .26)}"/><circle cx="${x + l / 2}" cy="${sol - 22}" r="${n1(l * .2)}" fill="var(--${det})"/>`;
            else if (motif === 1) e += `<rect x="${x + 1}" y="${sol - h + 16}" width="${l - 2}" height="26" fill="var(--${det})"/><path d="M${x + l / 2} ${sol - h + 60}v${h * .4}" stroke="var(--${det})" stroke-width="5"/>`;
            else e += `<rect x="${x + 1}" y="${sol - 62}" width="${l - 2}" height="38" fill="var(--${det})"/><path d="M${x + l / 2} ${sol - h + 20}v${h * .42}" stroke="var(--${det})" stroke-width="${n1(l * .3)}" stroke-dasharray="${n1(l * .34)} 5"/>`;
            x += l;
          }
          if (a() < .38) { const g = 30; e += `<g transform="rotate(${-10 - a() * 5} ${x + 44} ${sol})"><rect x="${x + 16}" y="${sol - 190}" width="${g}" height="190" fill="var(--t2)" stroke="var(--fond)" stroke-width="2"/></g>`; x += 70; }
          else if (a() < .4) x += 46;
        }
        e += `<rect x="0" y="${sol}" width="${W}" height="13" fill="var(--t3)"/>`;
      }
      return svg(e, 'xMidYMid');
    }
    // La lune en haut à gauche, la pagode et sa colline en bas à droite : les deux
    // coins que les branches laissaient vides (Adem, 2 janv. 2027).
    function decor() {
      const X = 1640; let p = '', y = 1004, l = 150;
      for (let k = 0; k < 5; k++) {
        const h = 46 - k * 3, t = l + 46;
        p += `<path d="M${n1(X - l / 2)} ${y}V${y - h}H${n1(X + l / 2)}V${y}Z" fill="var(--t2)"/><path d="M${n1(X - l * .28)} ${y}v${-h + 14}h${n1(l * .17)}v${h - 14}ZM${n1(X + l * .11)} ${y}v${-h + 14}h${n1(l * .17)}v${h - 14}Z" fill="var(--t1)"/>`;
        y -= h;
        p += `<path d="M${n1(X - t / 2 - 20)} ${y - 7}Q${n1(X - t / 2 + 8)} ${y + 3} ${n1(X - t / 2 + 16)} ${y + 3}H${n1(X + t / 2 - 16)}Q${n1(X + t / 2 - 8)} ${y + 3} ${n1(X + t / 2 + 20)} ${y - 7}Q${n1(X + l * .42)} ${y - 14} ${n1(X + l * .36)} ${y - 30}H${n1(X - l * .36)}Q${n1(X - l * .42)} ${y - 14} ${n1(X - t / 2 - 20)} ${y - 7}Z" fill="var(--t3)"/>`;
        y -= 28; l *= .84;
      }
      p += `<path d="M${X} ${y + 2}V${y - 84}" stroke="var(--t3)" stroke-width="6"/><path d="M${X - 11} ${y - 22}h22M${X - 9} ${y - 36}h18M${X - 7} ${y - 50}h14" stroke="var(--t3)" stroke-width="5"/>`;
      return `<circle cx="300" cy="215" r="150" fill="var(--clair)"/><path d="M1060 ${H}C1230 1046 1400 992 1640 1000S1880 1010 1960 984V${H}Z" fill="var(--t1)"/>${p}<path d="M1300 ${H}C1480 1052 1700 1034 1960 1046V${H}Z" fill="var(--t2)"/>`;
    }
    function cerisier() {
      const a = graine(12); let br = '', fl = '';
      const fleur = (x, y, r) => { const t0 = a() * 6; let s = ''; for (let k = 0; k < 5; k++) { const t = t0 + k * 1.2566; s += `<ellipse cx="${n1(x + Math.cos(t) * r * .62)}" cy="${n1(y + Math.sin(t) * r * .62)}" rx="${n1(r * .56)}" ry="${n1(r * .42)}" transform="rotate(${n1(t * 57.3)} ${n1(x + Math.cos(t) * r * .62)} ${n1(y + Math.sin(t) * r * .62)})"/>`; } fl += `<g fill="var(--rose)" opacity="${n1(.6 + a() * .4)}">${s}</g><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r * .2)}" fill="var(--fond)"/>`; };
      const pousse = (x, y, t, l, e, n) => {
        const x2 = x + Math.cos(t) * l, y2 = y + Math.sin(t) * l, m = (a() - .5) * l * .3;
        br += `<path d="M${n1(x)} ${n1(y)}Q${n1((x + x2) / 2 + m)} ${n1((y + y2) / 2 - m)} ${n1(x2)} ${n1(y2)}" stroke-width="${n1(e)}"/>`;
        if (n <= 2) for (let k = 0; k < 3; k++) fleur(x2 + (a() - .5) * 62, y2 + (a() - .5) * 62, 13 + a() * 12);
        if (!n) return;
        pousse(x2, y2, t + (a() - .5) * .3, l * .8, e * .7, n - 1);
        pousse(x2, y2, t + (a() < .5 ? -1 : 1) * (.45 + a() * .45), l * .68, e * .55, n - 1);
      };
      pousse(1960, 60, 2.72, 210, 24, 5); pousse(-50, 1010, -.5, 180, 22, 5);
      pousse(560, -50, 2.5, 120, 13, 3);                                   // le rameau devant la lune
      let pe = ''; for (let k = 0; k < 11; k++) pe += `<i class="qf-petale" style="left:${n1(a() * 100)}%;--d:${n1(17 + a() * 14)}s;--r:-${n1(a() * 30)}s;--x:${n1(-240 + a() * 130)}px;opacity:${n1(.5 + a() * .5)}"></i>`;
      return svg(`${decor()}<g fill="none" stroke="var(--t3)" stroke-linecap="round">${br}</g>${fl}`, 'xMidYMid') + pe;
    }
    // De vraies jaquettes, en gris. Cinq colonnes suffisent à un téléphone.
    const COUV = ['one-piece','berserk-1997','spy-family','naruto','bleach','death-note','demon-slayer','tokyo-revengers','fire-force','black-clover','fairy-tail','chainsaw-man','jujutsu-kaisen','haikyuu','blue-lock','dandadan','frieren','vinland-saga','gintama','dr-stone','soul-eater','mob-psycho-100','one-punch-man','tokyo-ghoul'];
    function mur() {
        let h = '';
        for (let c = 0; c < (tel ? 5 : 13); c++) {
            h += '<div class="qf-col">';
            for (let l = 0; l < 7; l++) h += `<img src="/animepic/${COUV[(c * 5 + l * 7) % COUV.length]}.webp" alt="" onerror="this.style.visibility='hidden'">`;
            h += '</div>';
        }
        return `<div class="qf-mur">${h}</div>`;
    }

    const FONDS = {
        ville: { dessin: ville, jour: .5, nuit: .3 },
        biblio: { dessin: biblio, jour: .4, nuit: .35 },
        mur: { dessin: mur, jour: .5, nuit: .3 },
        cerisier: { dessin: cerisier, jour: .4, nuit: .15 },
    };
    const NOMS = Object.keys(FONDS);

    let dernier = null;
    function tirer() {
        const choix = NOMS.filter((n) => n !== dernier);
        return (dernier = choix[Math.floor(Math.random() * choix.length)]);
    }

    // Un dessin ne se calcule qu'une fois par forme d'écran.
    const faits = {};
    function poser(racine, nom, petit) {
        let calque = racine.querySelector(':scope > .qf');
        if (!calque) {
            calque = document.createElement('div');
            calque.className = 'qf';
            calque.setAttribute('aria-hidden', 'true');
            racine.prepend(calque);
        }
        const cle = nom + (petit ? '-tel' : '');
        if (calque.dataset.fond === cle) return;
        const vieux = [...calque.children], premier = !vieux.length;
        calque.dataset.fond = cle;
        tel = petit;
        const c = document.createElement('div');
        c.className = 'qf-couche' + (premier ? '' : ' qf-entre');
        c.style.setProperty('--jour', FONDS[nom].jour);
        c.style.setProperty('--nuit', FONDS[nom].nuit);
        c.innerHTML = faits[cle] || (faits[cle] = FONDS[nom].dessin());
        calque.appendChild(c);
        vieux.forEach((v) => { v.classList.remove('qf-entre'); v.classList.add('qf-sort'); setTimeout(() => v.remove(), 650); });
    }
    return { NOMS, tirer, poser };
})();
