// ══════════════════════════════════════════════════════════════════
// ⏳ LES TROIS MINUTEURS DU QUIZ — le chat, la bougie, l'éventail
//
// Retenus par Adem le 2 janv. 2027 au banc /prototypes-quiz-timer.html,
// qui charge CE fichier : ce qu'on y règle est ce qui tourne en jeu.
// Le SERVEUR en tire un par partie, le même pour tout le salon
// (`tirerDecorQuiz`, server.js). `tirer` ne sert qu'aux bancs. Style : fin de home-quiz.css, préfixe `qm-`.
//
// ⚠️ La fin (`finir`) se joue à la RÉVÉLATION, que le temps soit écoulé ou
// que tout le monde ait répondu avant. Elle laisse l'objet en place, calmé,
// jusqu'à la question suivante : le chat regarde la réponse par-dessus le
// bord, la bougie fume, l'éventail reste posé fermé.
// ══════════════════════════════════════════════════════════════════
const QuizMinuteurs = (() => {
    const n1 = (v) => Math.round(v * 10) / 10;

    // ── Le chat : sa queue bat les secondes, ses yeux s'ouvrent ──
    const QUEUE = 'M70 90C96 92 92 118 84 132C78 144 86 152 93 146';
    function chat(e) {
        e.innerHTML = `<div class="qm-bord"><svg class="qm-bete" width="96" height="156" viewBox="0 0 96 156">
            <g class="qm-queue"><g class="qm-bat"><path d="${QUEUE}" fill="none" stroke="var(--encre)" stroke-width="12" stroke-linecap="round"/><path d="${QUEUE}" fill="none" stroke="var(--chat)" stroke-width="7.5" stroke-linecap="round"/></g></g>
            <g class="qm-corps"><path class="qm-poil" d="M17 97C12 74 22 58 33 51C22 43 21 26 25 5L40 17Q46 15.5 52 17L67 5C71 26 70 43 59 51C70 58 80 74 75 97Z"/>
            <path d="M26 38L8 35M26 42L9 45M66 38L84 35M66 42L83 45" stroke="var(--encre)" stroke-width="1.5"/>
            <g class="qm-yeux"><ellipse class="qm-oeil" cx="36.5" cy="32" rx="7" ry="7"/><ellipse class="qm-oeil" cx="55.5" cy="32" rx="7" ry="7"/><g class="qm-regard"><ellipse class="qm-pup" cx="36.5" cy="32" rx="2" ry="5.6"/><ellipse class="qm-pup" cx="55.5" cy="32" rx="2" ry="5.6"/></g></g>
            <path d="M43.5 41h5l-2.5 3Z" fill="var(--accent)"/><g class="qm-nb"><circle class="qm-med" cx="46" cy="74" r="16"/><text class="qm-v" x="46" y="81.5" font-size="21"></text></g></g></svg></div>
            <svg class="qm-pattes" width="96" height="156" viewBox="0 0 96 156"><path class="qm-poil" d="M15 90Q15 84 22.500 84T30 90V98Q30 104 22.500 104T15 98Z"/><path class="qm-poil" d="M62 90Q62 84 69.500 84T77 90V98Q77 104 69.500 104T62 98Z"/><path class="qm-doigts" d="M20 97v5M25 97v5M67 97v5M72 97v5"/></svg>`;
        const q = e.querySelector('.qm-bat'), y = [...e.querySelectorAll('.qm-oeil')], p = [...e.querySelectorAll('.qm-pup')];
        const yeux = (o, large) => {
            y.forEach((k) => k.style.transform = `scaleY(${o.toFixed(3)})`);
            p.forEach((k) => k.style.transform = `scale(${large},${Math.min(1, o).toFixed(3)})`);
        };
        return {
            maj(c) {
                const u = c.reste < 3, a = Math.cos(Math.PI * c.reste * (u ? 2 : 1)) * (u ? 20 : 13);
                q.setAttribute('transform', `rotate(${n1(a - 6)} 72 92)`);
                yeux(u ? 1.12 : .16 + .8 * (1 - c.part), u ? .8 : 1);
            },
            fin() { q.setAttribute('transform', 'rotate(0 72 92)'); yeux(1.05, 1.7); },
        };
    }

    // ── La bougie : elle fond, puis on la souffle ──
    function bougie(e) {
        e.innerHTML = `<svg width="66" height="146" viewBox="0 0 66 146"><rect class="qm-cire qm-fut" x="20" width="26"/><g class="qm-haut">
            <g class="qm-feu"><circle class="qm-lueur" cx="33" cy="-16" r="30"/><path class="qm-fl" d="M33 -38C45 -22 45 -4 33 -3C21 -4 21 -20 33 -38Z" fill="#f0782a" stroke="var(--encre)" stroke-width="2"/><path class="qm-fl qm-i" d="M33 -24C40 -14 39 -5 33 -5C27 -5 27 -13 33 -24Z" fill="#ffe08a"/></g>
            <path d="M33 0V-7" stroke="#222" stroke-width="2.5"/>
            <g class="qm-souffle"><path pathLength="1" d="M104 -30C84 -36 66 -22 44 -24"/><path pathLength="1" d="M110 -16C88 -20 70 -8 46 -12"/><path pathLength="1" d="M100 -3C84 -6 74 2 58 -1"/></g>
            <g class="qm-etinc"><circle cx="31" cy="-12" r="2.4" style="--x:-26px;--y:-15px"/><circle cx="29" cy="-18" r="1.8" style="--x:-38px;--y:-4px"/><circle cx="33" cy="-15" r="2" style="--x:-18px;--y:-27px"/></g>
            <g class="qm-fumee"><path pathLength="1" d="M33 -9C22 -22 45 -32 33 -47C22 -61 43 -71 31 -88"/><path pathLength="1" d="M33 -9C43 -20 24 -34 36 -49C47 -62 27 -72 39 -84"/></g>
            <circle class="qm-braise" cx="33" cy="-8" r="3.2"/>
            <path class="qm-cire" d="M18 3Q33 -5 48 3V13Q48 18 45 18T42 13V10Q40 8 38 11V21Q38 26 35 26T32 21V12Q30 8 27 11V14Q26 18 22 17T18 12Z"/></g>
            <path d="M6 112H60L54 121H12Z" fill="var(--encre)"/><g class="qm-nb"><rect class="qm-pl" x="13" y="117" width="40" height="29"/><text class="qm-v" x="33" y="140" font-size="25"></text></g></svg>`;
        const b = e.querySelector('.qm-fut'), h = e.querySelector('.qm-haut');
        return {
            maj(c) {
                const y = 88 - 50 * c.part;
                b.setAttribute('y', n1(y + 4)); b.setAttribute('height', n1(108 - y));
                h.setAttribute('transform', `translate(0 ${n1(y)})`);
            },
            fin() {},
        };
    }

    // ── L'éventail : une lame par seconde, puis un coup sec sur la carte ──
    function eventail(e, duree) {
        const N = Math.max(3, Math.min(40, Math.round(duree))), pas = 168 / N, d = pas / 2, R = 92;
        const P = (r, a) => `${n1(Math.sin(a * Math.PI / 180) * r)} ${n1(-Math.cos(a * Math.PI / 180) * r)}`;
        let h = '';
        for (let k = 0; k < N; k++) {
            const a = k % 2 ? 'qm-b' : 'qm-a';
            h += `<g class="qm-lame"><path class="qm-os" d="M0 0L${P(36, 0)}"/><path class="qm-pap ${a}" d="M${P(34, -d)}L${P(74, -d)}L${P(74, d)}L${P(34, d)}Z"/><path class="qm-ban ${a}" d="M${P(74, -d)}L${P(R, -d)}L${P(R, d)}L${P(74, d)}Z"/></g>`;
        }
        e.innerHTML = `<svg width="2" height="2" viewBox="0 0 2 2"><g class="qm-bras">${h}</g><g class="qm-choc"><path d="M-99 -22L-112 -36M-86 -28L-92 -46M-106 -9L-124 -13"/></g><circle class="qm-moy" r="20"/><text class="qm-v qm-nb" y="8.5" font-size="25"></text></svg>`;
        const L = [...e.querySelectorAll('.qm-lame')];
        const tourner = (n) => L.forEach((l, k) => l.style.transform = `rotate(${n1(-84 + d + Math.min(k, n) * pas)}deg)`);
        return { maj(c) { if (c.neuf) tourner(Math.max(0, c.sec - 1)); }, fin() { tourner(0); } };
    }

    const SORTES = { chat, bougie, eventail };
    const NOMS = Object.keys(SORTES);

    // Au hasard, mais jamais deux fois le même de suite.
    let dernier = null;
    function tirer() {
        const choix = NOMS.filter((n) => n !== dernier);
        return (dernier = choix[Math.floor(Math.random() * choix.length)]);
    }

    // Pose un minuteur sur la carte. `maj(reste)` à chaque image (en secondes),
    // `finir(fige)` une seule fois ; `fige` saute droit à l'état final.
    function poser(carte, nom, duree) {
        const e = document.createElement('div');
        e.className = `qm qm-${nom}`;
        carte.appendChild(e);
        const m = SORTES[nom](e, duree), v = e.querySelector('.qm-v');
        let sec = -1, fini = false;
        const M = {
            el: e, nom,
            maj(reste) {
                if (fini) return;
                const s = Math.ceil(reste), neuf = s !== sec;
                sec = s;
                if (neuf) { v.textContent = s; e.classList.toggle('qm-urgent', s <= 3); }
                m.maj({ reste, sec: s, neuf, part: Math.max(0, Math.min(1, reste / duree)) });
            },
            finir(fige) {
                if (fini) return;
                fini = true;
                m.fin();
                e.classList.remove('qm-urgent');
                e.classList.add('qm-fini');
                if (fige) e.classList.add('qm-fige');
            },
        };
        M.maj(duree);
        return M;
    }
    return { NOMS, tirer, poser };
})();
