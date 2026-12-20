// Cartes de collection — partagées par les bancs /prototypes/cartes et
// /prototypes/classeur. carteHTML() fabrique une carte, animer() la rend vivante.
// ═══ Les personnages (portraits du Rush, servis sous /rushpic/) ═══
const PERSOS = [
  ['gojo','Satoru Gojo','Jujutsu Kaisen','五条'],['luffy','Monkey D. Luffy','One Piece','麦'],['itachi','Itachi Uchiha','Naruto','鴉'],
  ['levi','Levi Ackerman','Attack on Titan','兵'],['zoro','Roronoa Zoro','One Piece','剣'],['goku','Son Goku','Dragon Ball','悟'],
  ['naruto','Naruto Uzumaki','Naruto','狐'],['sukuna','Ryomen Sukuna','Jujutsu Kaisen','呪'],['eren','Eren Jäger','Attack on Titan','巨'],
  ['makima','Makima','Chainsaw Man','支'],['rem','Rem','Re:Zero','鬼'],['tanjiro','Tanjiro Kamado','Demon Slayer','炭'],
  ['vegeta','Vegeta','Dragon Ball','王'],['kakashi','Kakashi Hatake','Naruto','写'],['killua','Killua Zoldyck','Hunter × Hunter','雷'],
  ['frieren','Frieren','Frieren','魔'],['anya','Anya Forger','Spy × Family','心'],['power','Power','Chainsaw Man','血'],
  ['madara','Madara Uchiha','Naruto','獄'],['aizen','Sosuke Aizen','Bleach','鏡'],['lelouch','Lelouch','Code Geass','王'],
  ['light','Light Yagami','Death Note','神'],['ichigo','Ichigo Kurosaki','Bleach','月'],['zenitsu','Zenitsu Agatsuma','Demon Slayer','雷'],
];
const STYLES = [
  ['prisme','01','Prisme','Le holo arc-en-ciel des grandes cartes à collectionner : cadre argent, paillettes qui suivent la lumière.'],
  ['or','02','Sceau d\'or','Noir et or gravé, coins coupés art déco, lettres en métal. La carte qu\'on met sous verre.'],
  ['encre','03','Encre','Une case de manga : trame, lignes de vitesse, sceau rouge. La seule en noir et blanc.'],
  ['cristal','04','Cristal','Plein cadre, bandeau en verre dépoli, réfraction pastel au survol.'],
  ['neon','05','Néon','Cyber : coins coupés, contour lumineux, lignes de balayage, glitch au survol.'],
  ['cosmos','06','Cosmos','Portrait dans une arche, galaxie et poussière d\'étoiles qui défilent sous la lumière.'],
  ['sang','07','Sang','Plein cadre assombri, kanji géant en contour, grain de film. La plus brutale.'],
  ['washi','08','Washi','La DA du site : papier, encre, pavé à tranche, filet d\'or, sceau vermillon.'],
  ['vitrail','09','Vitrail','Verre au plomb sous une arche gothique, tesselles de couleur, rayons qui partent du bas.'],
  ['ukiyo','10','Ukiyo-e','Estampe : vagues seigaiha indigo, cartouche vermillon vertical, papier crème.'],
  ['pixel','11','Pixel','Seize bits : coins en escalier, boîte de dialogue de RPG, barre de PV.'],
  ['chrome','12','Chrome','Métal liquide de l\'an 2000, lettres chromées, irisation huileuse au survol.'],
  ['polaroid','13','Polaroid','L\'instantané : bord blanc, scotch, nom au marqueur, fuite de lumière.'],
  ['avis','14','Avis de recherche','Parchemin brûlé, portrait sépia, tampon rouge. MORT OU VIF.'],
  ['givre','15','Givre','Glace : bords gelés qui mangent le portrait, éclats qui scintillent.'],
  ['magma','16','Magma','Obsidienne fendue, la lave respire dans les fissures, braises qui montent.'],
  ['sakura','17','Sakura','Rose poudré, cadre arrondi, pétales qui tombent en continu.'],
  ['tarot','18','Tarot','L\'arcane : arche dorée, double filet, chiffre romain, titre en italique.'],
  ['plan','19','Plan','Calque d\'architecte : quadrillage, portrait au trait, cotes, cartouche.'],
  ['pop','20','Pop','Comics : trame rouge sur jaune, contour épais, explosion POW!.'],
  ['marbre','21','Marbre','Veines grises sur blanc, filets d\'or, frise grecque.'],
  ['eclipse','22','Éclipse','Tout est noir sauf une couronne. La souris éclaire le visage comme une lampe.'],
  ['jade','23','Jade','Pierre verte marbrée, cadre gravé en relief, sceau d\'or carré.'],
  ['circuit','24','Circuit','Carte mère : pistes vertes qui s\'allument, puce et broches sous le nom.'],
  ['aqua','25','Aquarelle','Le portrait bave sur le papier, taches pastel, coup de pinceau sous le nom.'],
  ['velours','26','Velours','Pourpre royal, coins d\'or, couronne, nom doré en italique.'],
  ['holo','27','Hologramme','Projection cyan qui vacille, balayage, cône de lumière depuis le socle.'],
  ['vapeur','28','Vapeur','Vaporwave : soleil rayé, grille néon qui défile, ombres rose et cyan.'],
];
const RARETES = { prisme:'★★★', or:'極', encre:'神', cristal:'SSR', neon:'UR', cosmos:'✦✦', sang:'LEGEND', washi:'伝',
  vitrail:'聖', ukiyo:'浮', pixel:'LV99', chrome:'Y2K', polaroid:'♥', avis:'賞', givre:'氷', magma:'炎', sakura:'桜', tarot:'XVII',
  plan:'TYPE-S', pop:'POW!', marbre:'Ω', eclipse:'蝕', jade:'玉', circuit:'v2.0', aqua:'彩', velours:'冠', holo:'PROJ', vapeur:'夢' };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));

function carteHTML(style, p, n, leg, total = PERSOS.length * STYLES.length) {
  const [id, nom, serie, kanji] = p;
  const extra = style === 'prisme' ? '<div class="bas"></div>' : style === 'cristal' ? '<div class="vitre"></div>' : style === 'sang' ? `<div class="kanji">${esc(kanji)}</div>` : '';
  return `<div class="carte s-${style}${leg ? ' leg' : ''}" style="--img:url(/rushpic/${id}.webp)"><div class="c-in">
    <div class="c-face">
      <div class="c-art"><img src="/rushpic/${id}.webp" alt="" draggable="false"></div>
      ${extra}<div class="deco"></div><div class="deco2"></div><div class="kj">${esc(kanji)}</div><div class="c-cadre"></div>
      <div class="nom">${esc(nom)}</div><div class="serie">${esc(serie)}</div>
      <div class="num">№ ${String(n).padStart(3, '0')}/${total}</div><div class="rar">${RARETES[style]}</div>
      <div class="c-foil"></div><div class="c-glare"></div>
    </div>${leg ? '<div class="c-liser"></div>' : ''}
    <div class="c-dos"><span>魂</span><small>SHONENMASTER</small></div>
  </div></div>`;
}

function ajuster(racine) {
  racine.querySelectorAll('.nom').forEach((n) => {
    n.style.fontSize = '';
    let t = parseFloat(getComputedStyle(n).fontSize);
    while (n.scrollWidth > n.clientWidth + 1 && t > 9) { t -= .5; n.style.fontSize = t + 'px'; }
  });
}

// ═══ La mécanique : inclinaison lissée, flottement au repos ═══
// Chaque carte vise une cible (souris ou flottement) et s'en approche de 12 %
// par image : la souris qui sort ne la fait pas claquer, elle retombe.
const vivantes = new Set();
function animer(el, opts = {}) {
  const repos = opts.repos !== false, clic = opts.clic !== false;
  const st = { repos, f: 0, x: .5, y: .5, tx: .5, ty: .5, o: 0, to: 0, survol: false, t0: Math.random() * 10 };
  el._st = st;
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    st.tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    st.ty = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    st.survol = true; st.to = 1;
  });
  el.addEventListener('pointerleave', () => { st.survol = false; });
  if (clic) el.addEventListener('click', () => el.classList.toggle('dos'));
  vivantes.add(el);
}
function boucle(t) {
  for (const el of vivantes) {
    if (!el.isConnected) { vivantes.delete(el); continue; }
    const st = el._st;
    if (!st.survol && !st.repos) { st.tx = .5; st.ty = .5; st.to = 0; }
    else if (!st.survol) {
      const k = t / 1000 + st.t0;
      st.tx = .5 + Math.sin(k * .7) * .28; st.ty = .5 + Math.cos(k * .55) * .22; st.to = .55;
    }
    st.x += (st.tx - st.x) * .12; st.y += (st.ty - st.y) * .12; st.o += (st.to - st.o) * .08;
    st.f += ((el.classList.contains('dos') ? 180 : 0) - st.f) * .14;
    el.classList.toggle('montre-dos', st.f > 90);
    const s = el.style;
    s.setProperty('--f', st.f.toFixed(1) + 'deg');
    s.setProperty('--mx', (st.x * 100).toFixed(1) + '%');
    s.setProperty('--my', (st.y * 100).toFixed(1) + '%');
    s.setProperty('--px', (25 + st.x * 50).toFixed(1) + '%');
    s.setProperty('--py', (25 + st.y * 50).toFixed(1) + '%');
    s.setProperty('--ry', ((st.x - .5) * 26).toFixed(2) + 'deg');
    s.setProperty('--rx', ((.5 - st.y) * 22).toFixed(2) + 'deg');
    s.setProperty('--o', st.o.toFixed(3));
  }
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);
