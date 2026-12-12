// ═══════════════════════════════════════════════════════════════════════
// 🎵 RUSH OPENING — l'écran de l'extrait (la carte floutée qui bouge au son)
// ═══════════════════════════════════════════════════════════════════════
// Porté depuis le banc /prototypes/rush-opening, réglage retenu par Adem le
// 12 déc. 2026 : pulsation + égaliseur + lueur, flou 45 px qui se dissipe de
// 56 % sur l'extrait, 47 % de gris, révélation « Éclat », 0,9 s avant la suite.
//
// Vue ne touche jamais à l'intérieur de la vitre : ce module y pose ses calques
// (comme quiz-ecran.js), parce qu'il les anime à chaque image. app.js ne fait
// que l'appeler : `lire` à chaque extrait, `reveler` quand le serveur dit
// l'issue de l'extrait d'avant, `arreter` en fin de manche.
//
// ⚠️ LE SON VIENT DE /son/<jeton>, MÊME ORIGINE, CHARGÉ EN BLOB : c'est ce qui
// permet à l'analyseur de l'entendre (un audio d'une autre origine rend du
// silence), et le serveur ne donne jamais le lien Deezer.
// ⚠️ Il passe par le contexte de son.js (`Son.contexte()`) : un second
// contexte aurait son propre déverrouillage, et ignorerait la sourdine du site.
window.RushOpeningEcran = (function () {
    var R = { flouDep: 45, dissipe: 56, gris: 47, force: 0.97, pause: 900 };

    var carte, vitre, flou, nette, flash, note, titre, titreB, titreS, cv, cx, ec, ecx;
    var audio, actx, src, analyseur, gainMusique, sortieSfx, donnees;
    var etat = 'repos', limite = 20, debut = 0, enCours = null, minuteur = null, jeton = 0;
    var lisse = { b: 0, m: 0, a: 0, v: 0 }, parts = [], ondes = [], boucle = null;

    function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; }

    // ── Monter les calques dans la carte (idempotent) ──
    function monter(c) {
        if (!c) return false;
        if (carte === c && c.querySelector('.ro-flou')) return true;
        carte = c;
        vitre = c.querySelector('.rush-vitre');
        vitre.innerHTML = '';
        nette = el('img', 'ro-net', vitre); nette.alt = ''; nette.draggable = false;
        flou = el('img', 'ro-flou', vitre); flou.alt = ''; flou.draggable = false;
        el('div', 'ro-voile', vitre);
        note = el('div', 'ro-note', vitre); note.textContent = '♪';
        flash = el('div', 'ro-flash', vitre);
        titre = el('div', 'ro-titre', vitre);
        titreB = el('b', '', titre); titreS = el('span', '', titre);
        // L'égaliseur vit à côté de la carte, dans la scène
        cv = c.parentNode.querySelector('.ro-fx') || el('canvas', 'ro-fx', c.parentNode);
        cx = cv.getContext('2d');
        if (!ec) {
            ec = el('canvas', 'ro-eclats', document.body); ecx = ec.getContext('2d');
            addEventListener('resize', tailleEclats); tailleEclats();
        }
        if (!boucle) boucle = requestAnimationFrame(image);
        return true;
    }

    // ── Le son ──
    function brancher() {
        if (analyseur) return true;
        actx = (window.Son && Son.contexte && Son.contexte()) || null;
        if (!actx) {
            try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
        }
        audio = new Audio();
        src = actx.createMediaElementSource(audio);
        analyseur = actx.createAnalyser(); analyseur.fftSize = 256; analyseur.smoothingTimeConstant = 0.55;
        donnees = new Uint8Array(analyseur.frequencyBinCount);
        gainMusique = actx.createGain(); gainMusique.gain.value = 0;
        src.connect(analyseur); analyseur.connect(gainMusique); gainMusique.connect(actx.destination);
        sortieSfx = actx.createGain(); sortieSfx.gain.value = 0.55; sortieSfx.connect(actx.destination);
        return true;
    }
    function muet() { return window.Son && Son.estActif && !Son.estActif(); }
    function volume(cible, ms) {
        if (!gainMusique) return;
        var t = actx.currentTime; gainMusique.gain.cancelScheduledValues(t);
        gainMusique.gain.setValueAtTime(gainMusique.gain.value, t);
        gainMusique.gain.linearRampToValueAtTime(muet() ? 0 : cible, t + ms / 1000);
    }

    // ── Couleur dominante de la jaquette, pour la lueur et l'égaliseur ──
    function teinte(url) {
        var i = new Image(); i.onload = function () {
            try {
                var c = document.createElement('canvas'); c.width = c.height = 24; var g = c.getContext('2d'); g.drawImage(i, 0, 0, 24, 24);
                var d = g.getImageData(0, 0, 24, 24).data, best = [232, 180, 74], bs = 0;
                for (var k = 0; k < d.length; k += 4) {
                    var r = d[k], gg = d[k + 1], b = d[k + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), s = mx ? (mx - mn) / mx : 0, sc = s * (mx / 255);
                    if (sc > bs && mx > 60) { bs = sc; best = [r, gg, b]; }
                }
                if (carte) carte.style.setProperty('--ro-glow', best.join(','));
            } catch (e) { /* une image qui refuse la lecture garde l'or */ }
        }; i.src = url;
    }
    function glow() { return (carte && carte.style.getPropertyValue('--ro-glow')) || '232,180,74'; }

    // ── Un extrait ──
    // `retard` : la révélation de l'extrait d'avant se joue d'abord. Le son est
    // téléchargé PENDANT ce temps-là, donc il n'y a pas de silence entre deux.
    function lire(portrait, opts) {
        if (!portrait || !portrait.son || !carte) return;
        opts = opts || {};
        limite = opts.limite || 20;
        var n = ++jeton;
        var son = telecharger(portrait.son);
        var img = new Image(); img.src = portrait.img;
        // Le suivant se télécharge pendant qu'on écoute celui-ci.
        if (portrait.apres) { telecharger(portrait.apres.son); var img2 = new Image(); img2.src = portrait.apres.img; }
        clearTimeout(minuteur);
        minuteur = setTimeout(function () {
            if (n !== jeton) return;
            preparer(portrait);
            son.then(function (b) {
                if (n !== jeton || !b) return;
                if (!brancher()) return;
                if (actx.state === 'suspended') actx.resume();
                if (enCours) URL.revokeObjectURL(enCours);
                enCours = URL.createObjectURL(b);
                audio.src = enCours; audio.currentTime = 0;
                audio.play().then(function () { if (n !== jeton) return; etat = 'joue'; debut = performance.now(); volume(0.85, 400); })
                    .catch(function () { etat = 'joue'; debut = performance.now(); });
            });
        }, opts.retard || 0);
    }
    // Les sons téléchargés, par adresse : le préchargé est repris tel quel. On
    // n'en garde que quatre — une manche en enchaîne des dizaines.
    var cache = new Map();
    function telecharger(url) {
        if (cache.has(url)) return cache.get(url);
        var p = fetch(url).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; });
        p.then(function (b) { if (!b) cache.delete(url); });
        cache.set(url, p);
        while (cache.size > 4) cache.delete(cache.keys().next().value);
        return p;
    }
    function preparer(portrait) {
        etat = 'charge';
        carte.classList.remove('ro-revele');
        [nette, flou, titre, flash].forEach(function (e) { e.getAnimations().forEach(function (a) { a.cancel(); }); });
        titre.style.opacity = 0; titre.className = 'ro-titre';
        nette.style.opacity = 0; flou.style.opacity = 1;
        flou.src = nette.src = portrait.img; teinte(portrait.img);
    }

    // ── La révélation de l'extrait qui s'achève ──
    function reveler(issue, info) {
        if (!carte) return;
        jeton++;                                   // un extrait en attente ne doit plus partir
        clearTimeout(minuteur);
        etat = 'revele';
        var trouve = issue === 'trouve';
        titreB.textContent = info ? info.serie : '';
        titreS.textContent = info ? (info.type + info.num + ' · ' + info.titre + ' — ' + info.artiste) : '';
        titre.className = 'ro-titre' + (issue === 'rate' ? ' rate' : issue === 'joker' ? ' joker' : '');
        carte.classList.add('ro-revele');
        // « Éclat » : le flou tombe sous un flash blanc, la carte rebondit
        nette.style.opacity = 1;
        flou.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
        flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
        carte.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        titre.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
        if (trouve) { eclater(); sonValide(info && info.serie ? (info.combo || 0) : 0); }
        else if (issue === 'joker') { consumer(true); sonJoker(); }
        else { consumer(false); sonRate(); }
        // Trouvé : la chanson s'efface VITE, pour laisser la place au son de
        // la validation. Raté ou joker : le fondu lent d'avant.
        volume(0, trouve ? 160 : Math.max(200, R.pause - 150));
        setTimeout(function () { if (etat === 'revele' && audio) audio.pause(); }, R.pause);
    }

    function arreter() {
        jeton++; clearTimeout(minuteur); etat = 'repos';
        if (audio) { volume(0, 200); setTimeout(function () { audio.pause(); }, 220); }
    }

    // ── Les particules de la validation ──
    // ⚠️ La taille se LIT sur le canevas (sa boîte CSS), jamais sur innerWidth /
    // innerHeight : sur iPhone ceux-ci suivent le viewport VISUEL — clavier
    // ouvert, zoom au focus du champ — alors que le canevas couvre le viewport de
    // MISE EN PAGE. Le tampon plus petit que sa boîte était étiré, et tout
    // l'effet grossissait depuis le coin haut-gauche : l'onde de la carte
    // traversait l'écran (Adem, 12 déc. 2026). D'où aussi le recalage à chaque
    // effet, le resize n'étant pas toujours émis.
    var ecW = 0, ecH = 0;
    function tailleEclats() {
        var w = ec.clientWidth || document.documentElement.clientWidth, h = ec.clientHeight || document.documentElement.clientHeight;
        var d = Math.min(2, devicePixelRatio || 1);
        if (w === ecW && h === ecH && ec.width === Math.round(w * d)) return;
        ecW = w; ecH = h; ec.width = Math.round(w * d); ec.height = Math.round(h * d); ecx.setTransform(d, 0, 0, d, 0, 0);
    }
    function perimetre(t, w, h) {
        var P = 2 * (w + h), d = t * P;
        if (d < w) return [d, 0]; d -= w;
        if (d < h) return [w, d]; d -= h;
        if (d < w) return [w - d, h]; d -= w;
        return [0, h - d];
    }
    function eclater() {
        tailleEclats();
        var r = carte.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, g = glow();
        var teintes = [g, '255,236,190', '255,255,255', '232,180,74'];
        for (var i = 0; i < 90; i++) {
            var q = perimetre(Math.random(), r.width, r.height), x = r.left + q[0], y = r.top + q[1];
            var a = Math.atan2(y - y0, x - x0) + (Math.random() - 0.5) * 0.9, v = 3 + Math.random() * 9;
            parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, vie: 1, dec: 0.012 + Math.random() * 0.018, t: 1.5 + Math.random() * 3.5, c: teintes[i % 4], trait: Math.random() < 0.45 });
        }
        ondes.push({ x: x0, y: y0, w: r.width, h: r.height, k: 0 });
    }
    // ⏳ Le temps écoulé (ou « passer ») : la carte se consume. Des braises
    // rouges et des cendres partent des bords et MONTENT, lentement — l'inverse
    // de la gerbe de la victoire, qui jaillit et retombe. Une onde rouge, plus
    // lente. Le joker, lui, lâche quelques étincelles d'or.
    function consumer(joker) {
        tailleEclats();
        var r = carte.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
        var teintes = joker ? ['245,197,66', '255,236,190', '255,255,255'] : ['255,90,60', '255,140,90', '255,200,150', '120,110,104'];
        var n = joker ? 50 : 100;
        for (var i = 0; i < n; i++) {
            var q = perimetre(Math.random(), r.width, r.height), x = r.left + q[0], y = r.top + q[1];
            var a = Math.atan2(y - y0, x - x0), v = 0.6 + Math.random() * 2.2;
            parts.push({ x: x, y: y, vx: Math.cos(a) * v + (Math.random() - 0.5), vy: Math.sin(a) * v * 0.5 - (1 + Math.random() * 2.2),
                vie: 1, dec: 0.008 + Math.random() * 0.012, t: 2 + Math.random() * 3.5, c: teintes[i % teintes.length],
                trait: false, g: -0.015, frein: 0.985 });
        }
        ondes.push({ x: x0, y: y0, w: r.width, h: r.height, k: 0, c: joker ? '245,197,66' : '255,80,60', vit: 0.03 });
    }

    // ── Les sons, synthétisés, sur une sortie à part (pas dans l'analyseur) ──
    function note2(f, t0, dur, type, vol, glisse) {
        var o = actx.createOscillator(), g = actx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
        if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t0 + dur);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(sortieSfx); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function souffle(t0, dur, vol, de, a) {
        var n = Math.floor(actx.sampleRate * dur), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        var s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(de, t0); f.frequency.exponentialRampToValueAtTime(a, t0 + dur); g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(sortieSfx); s.start(t0);
    }
    function pretSfx() { return actx && sortieSfx && !muet(); }
    // La validation : coup sourd, souffle qui monte, arpège qui grimpe d'un
    // demi-ton tous les cinq de combo — on entend la série monter.
    var combo = 0;
    function sonValide() {
        if (!pretSfx()) return; var t = actx.currentTime, k = Math.pow(2, Math.min(12, Math.floor(combo / 5)) / 12);
        // ⚠️ Plus fort que le raté et le joker (Adem, 11 déc. 2026) : il tombe
        // sur la chanson qui s'éteint et s'y confondait.
        note2(140, t, 0.22, 'sine', 1.1, 50);
        souffle(t, 0.28, 0.5, 900, 6000);
        [0, 4, 7, 12].forEach(function (st, i) {
            note2(660 * k * Math.pow(2, st / 12), t + 0.03 + i * 0.045, 0.34, 'triangle', 0.34);
            note2(1320 * k * Math.pow(2, st / 12), t + 0.03 + i * 0.045, 0.22, 'sine', 0.13);
        });
    }
    // Une suggestion fausse : rien n'est perdu, juste un « non » bref et sourd.
    function sonRefus() { if (!pretSfx()) return; var t = actx.currentTime; note2(180, t, 0.12, 'square', 0.06, 150); note2(150, t + 0.09, 0.14, 'square', 0.06, 120); }
    // ⏳ Le temps écoulé : un coup sourd, un souffle qui DESCEND (la carte se
    // consume) et deux notes qui tombent d'une quarte. Aussi présent que la
    // validation, sinon il se perdait dans la chanson qui s'éteint.
    function sonRate() {
        if (!pretSfx()) return; var t = actx.currentTime;
        note2(120, t, 0.35, 'sine', 0.9, 45);
        souffle(t, 0.6, 0.45, 4000, 300);
        note2(392, t + 0.04, 0.3, 'triangle', 0.22, 380);
        note2(294, t + 0.16, 0.5, 'triangle', 0.24, 270);
        note2(147, t + 0.16, 0.55, 'sawtooth', 0.05, 120);
    }
    function sonJoker() { if (!pretSfx()) return; var t = actx.currentTime; souffle(t, 0.3, 0.25, 3000, 800); [0, 7, 12].forEach(function (st, i) { note2(880 * Math.pow(2, st / 12), t + i * 0.06, 0.4, 'sine', 0.14); }); }

    // ── La boucle d'images ──
    function bande(de, a) { var s = 0; for (var i = de; i < a; i++) s += donnees[i]; return s / (a - de) / 255; }
    function image(now) {
        boucle = requestAnimationFrame(image);
        // La carte a quitté la page (fin de manche, autre mode) : on s'arrête.
        if (carte && !document.body.contains(carte)) {
            carte = null; cancelAnimationFrame(boucle); boucle = null;
            if (audio) audio.pause();
            if (ecx) ecx.clearRect(0, 0, ecW, ecH);
            parts = []; ondes = [];
            return;
        }
        var F = R.force;
        if (analyseur && etat === 'joue') {
            analyseur.getByteFrequencyData(donnees);
            var b = bande(1, 7), m = bande(8, 40), a = bande(40, 110), v = bande(1, 110);
            lisse.b += (b - lisse.b) * 0.45; lisse.m += (m - lisse.m) * 0.25; lisse.a += (a - lisse.a) * 0.3; lisse.v += (v - lisse.v) * 0.15;
        } else { lisse.b *= 0.9; lisse.m *= 0.9; lisse.a *= 0.9; lisse.v *= 0.9; }

        if (carte && flou && etat !== 'revele') {
            var prog = etat === 'joue' ? Math.min(1, (now - debut) / (limite * 1000)) : 0;
            var bl = R.flouDep * (1 - prog * R.dissipe / 100);
            var p = Math.pow(lisse.b, 2.2) * F;
            flou.style.filter = 'blur(' + bl.toFixed(1) + 'px) brightness(' + (1 + p * 0.9).toFixed(2) + ') grayscale(' + R.gris + '%)';
            flou.style.transform = 'scale(' + (1.18 + p * 0.1).toFixed(3) + ')';
        }
        if (carte) {
            if (!carte.getAnimations().length) carte.style.transform = etat === 'joue' ? 'scale(' + (1 + Math.pow(lisse.b, 2.4) * 0.035 * F).toFixed(4) + ')' : '';
            carte.style.setProperty('--ro-glow-r', (30 + lisse.a * 90 * F).toFixed(0) + 'px');
            carte.style.setProperty('--ro-glow-a', (etat === 'revele' ? 0.35 : Math.min(0.85, 0.25 + lisse.a * 1.2 * F)).toFixed(2));
        }

        // L'égaliseur, de part et d'autre de la carte
        if (carte && cv) {
            var M = 110, W = carte.offsetWidth, H = carte.offsetHeight, dpr = Math.min(2, devicePixelRatio || 1);
            var cw = W + M * 2, ch = H + M * 2;
            if (cv._w !== cw || cv._h !== ch) {
                cv.width = cw * dpr; cv.height = ch * dpr; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
                cx.setTransform(dpr, 0, 0, dpr, 0, 0); cv._w = cw; cv._h = ch;
            }
            cx.clearRect(0, 0, cw, ch);
            if (analyseur && etat === 'joue') {
                var g = glow(), N = 30, pas = H / N;
                cx.lineCap = 'round'; cx.lineWidth = Math.max(2, pas * 0.5);
                for (var i = 0; i < N; i++) {
                    var bin = 2 + Math.floor(Math.pow(i / N, 1.25) * 80), val = donnees[bin] / 255;
                    // Sur téléphone la carte touche presque les bords : l égaliseur se fait court.
                    var L = 2 + Math.pow(val, 1.8) * (innerWidth < 601 ? 24 : 85) * F, y = M + H - (i + 0.5) * pas;
                    cx.strokeStyle = 'rgba(' + g + ',' + (0.25 + val * 0.7).toFixed(2) + ')';
                    cx.beginPath(); cx.moveTo(M - 10, y); cx.lineTo(M - 10 - L, y); cx.stroke();
                    cx.beginPath(); cx.moveTo(M + W + 10, y); cx.lineTo(M + W + 10 + L, y); cx.stroke();
                }
            }
        }

        // Les éclats
        if (ecx && (parts.length || ondes.length)) {
            ecx.clearRect(0, 0, ecW, ecH);
            ecx.globalCompositeOperation = 'lighter';
            var gg = glow();
            ondes = ondes.filter(function (o) { return (o.k += o.vit || 0.045) < 1; });
            ondes.forEach(function (o) {
                var e = 10 + o.k * 140; ecx.strokeStyle = 'rgba(' + (o.c || gg) + ',' + (0.9 * (1 - o.k)).toFixed(2) + ')'; ecx.lineWidth = 6 * (1 - o.k) + 1;
                ecx.beginPath();
                if (ecx.roundRect) ecx.roundRect(o.x - o.w / 2 - e, o.y - o.h / 2 - e, o.w + e * 2, o.h + e * 2, 10 + e * 0.3);
                else ecx.rect(o.x - o.w / 2 - e, o.y - o.h / 2 - e, o.w + e * 2, o.h + e * 2);
                ecx.stroke();
            });
            parts = parts.filter(function (q) { return (q.vie -= q.dec) > 0; });
            parts.forEach(function (q) {
                var fr = q.frein || 0.955;
                q.x += q.vx; q.y += q.vy; q.vx *= fr; q.vy = q.vy * fr + (q.g !== undefined ? q.g : 0.12);
                ecx.fillStyle = ecx.strokeStyle = 'rgba(' + q.c + ',' + q.vie.toFixed(2) + ')';
                if (q.trait) { ecx.lineWidth = q.t * 0.7; ecx.beginPath(); ecx.moveTo(q.x, q.y); ecx.lineTo(q.x - q.vx * 3, q.y - q.vy * 3); ecx.stroke(); }
                else { ecx.beginPath(); ecx.arc(q.x, q.y, q.t * q.vie, 0, 6.283); ecx.fill(); }
            });
            ecx.globalCompositeOperation = 'source-over';
            if (!parts.length && !ondes.length) ecx.clearRect(0, 0, ecW, ecH);
        }
    }

    return {
        monter: monter, lire: lire, reveler: reveler, arreter: arreter,
        // Le combo courant, pour que l'arpège de la validation monte avec lui.
        combo: function (n) { combo = n || 0; },
        PAUSE: R.pause,
        refus: function () { sonRefus(); },
    };
})();
