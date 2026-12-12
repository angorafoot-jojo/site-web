/* ───────────────────────────────────────────────────────────────────────────
   Mesure du contraste des couvertures de bibliothèque (livres / articles)

   POURQUOI CE FICHIER
   Le commit 37eeaf1 (02/12/2026) annonçait des ratios de contraste sans
   verser les scripts qui les avaient produits. Un chiffre qu'on ne peut pas
   rejouer n'est pas un chiffre : il ne se corrige jamais et il se périme sans
   qu'on le voie (CLAUDE.md §14, §16). Ce fichier rend les mesures rejouables.

   COMMENT S'EN SERVIR
     1. servir le site en local      npx serve .
     2. ouvrir                        http://localhost:<port>/livres.html
     3. coller tout ce fichier dans la console du navigateur
     4. await mesurerCouvertures()

   CE QUE ÇA MESURE, ET COMMENT
   Les couvertures sont des images WebP composées avec un dégradé par
   `background-blend-mode` : aucune API ne permet de relire les pixels d'un
   `background-image`. On fait donc rendre la MÊME CSS par le navigateur dans
   un <foreignObject> SVG, puis on relit le canvas. Ce n'est pas une
   ré-implémentation du dégradé ni du blend : c'est le moteur de rendu qui
   compose, on ne fait que relire.

   Méthode validée le 03/12/2026 en comparant 6 points de ce rendu hors écran
   aux pixels d'une vraie capture d'écran : écart de 1 à 6 sur 255 (bruit JPEG
   + rééchantillonnage), sauf sous un badge, absent du rendu de fond.

   Le pire pixel est cherché sur la bande 0,17 → 0,83 de la hauteur, étendue
   réelle du titre le plus long mesurée à 360 px de large.

   LIMITES — à dire en même temps que les chiffres
   - L'ombre portée du texte (`text-shadow`) est ignorée : elle ne peut
     qu'améliorer la lisibilité, le chiffre est donc prudent.
   - L'antialiasing du texte n'est pas pris en compte (WCAG ne le mesure pas).
   - Le seuil AA retenu est 4,5:1. Le texte des badges fait 10,88 px en
     graisse 800 : trop petit pour le seuil assoupli de 3,0:1.
   ─────────────────────────────────────────────────────────────────────────── */

/* Luminance relative, WCAG 2.1 — https://www.w3.org/TR/WCAG21/#dfn-relative-luminance */
const luminance = (r, g, b) => {
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const contraste = (l1, l2) =>
  (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

/** Charge un fichier du site en data URL (le SVG hors écran ne peut pas
 *  référencer une URL externe sans teinter le canvas). */
async function enDataURL(url) {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

/** Fait rendre une couverture (fond + grille décorative) par le navigateur,
 *  puis renvoie ses pixels. */
async function pixelsCouverture(variante, largeur, hauteur) {
  const grille = variante.deco
    ? `<div xmlns="http://www.w3.org/1999/xhtml" style="position:absolute;inset:0;` +
      `opacity:${variante.deco.opacite};background-image:` +
      `linear-gradient(${variante.deco.couleur} 1px, transparent 1px),` +
      `linear-gradient(90deg, ${variante.deco.couleur} 1px, transparent 1px);` +
      `background-size:32px 32px, 32px 32px"></div>`
    : '';

  const carte =
    `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;` +
    `width:${largeur}px;height:${hauteur}px;background-color:${variante.fond};` +
    `background-image:${variante.image};background-blend-mode:${variante.blend};` +
    `background-size:cover;background-position:center center;` +
    `background-repeat:no-repeat">${grille}</div>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}">` +
    `<foreignObject width="100%" height="100%">${carte}</foreignObject></svg>`;

  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });

  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, largeur, hauteur).data;
}

/** Pire contraste entre une couleur de texte et le fond, sur une bande
 *  verticale donnée en fractions de la hauteur. */
function pireContraste(pixels, largeur, hauteur, texte, de, a) {
  const lTexte = luminance(...texte);
  let pire = Infinity;
  for (let y = Math.round(hauteur * de); y < Math.round(hauteur * a); y++) {
    for (let x = 0; x < largeur; x++) {
      const i = (y * largeur + x) * 4;
      const r = contraste(lTexte, luminance(pixels[i], pixels[i + 1], pixels[i + 2]));
      if (r < pire) pire = r;
    }
  }
  return pire;
}

const SEUIL_AA = 4.5;

/* Encre et grille décorative, telles que définies dans style.css */
const SOMBRE = {
  texte: [255, 255, 255],
  deco: { couleur: 'rgb(255,255,255)', opacite: 0.07 },
};
const CLAIR = {
  texte: [15, 45, 107],
  deco: { couleur: 'rgb(15,45,107)', opacite: 0.045 },
};

/* Fond des badges : quasi opaque, mais la couverture transparaît encore
   de 10 à 12 % — on compose donc réellement, on ne suppose pas. */
const BADGES = {
  sombre: {
    fond: [11, 23, 51],
    alpha: 0.88,
    encres: { 'EPUB/PDF': [0x8f, 0xe0, 0x9a], 'Bientôt': [0xc9, 0xc4, 0xba], EN: [0x8f, 0xc4, 0xf5] },
  },
  clair: {
    fond: [253, 252, 250],
    alpha: 0.9,
    encres: { 'EPUB/PDF': [0x14, 0x52, 0x1a], 'Bientôt': [0x43, 0x43, 0x4c], EN: [0x0f, 0x2d, 0x6b] },
  },
};

async function construireVariantes() {
  const sombre = await enDataURL('assets/images/covers/cover-dark.webp');
  const clair = await enDataURL('assets/images/covers/cover-light.webp');

  return {
    'gc-1/7 Nuit': {
      ...SOMBRE, fond: '#0F2D6B', blend: '',
      image: `url('${sombre}')`,
    },
    'gc-2/8 Royal': {
      ...SOMBRE, fond: '#0F2D6B', blend: 'screen, normal',
      image: `linear-gradient(175deg, rgba(42,104,205,.62), rgba(18,56,132,.22)), url('${sombre}')`,
    },
    'gc-3 Braise': {
      ...SOMBRE, fond: '#0F2D6B', blend: 'screen, normal',
      image: `linear-gradient(175deg, rgba(176,122,40,.46), rgba(76,44,12,.34)), url('${sombre}')`,
    },
    'gc-4 Ivoire': {
      ...CLAIR, fond: '#FDFCFA', blend: '',
      image: `url('${clair}')`,
    },
    'gc-5 Parchemin': {
      ...CLAIR, fond: '#FDFCFA', blend: 'multiply, normal',
      image: `linear-gradient(175deg, rgba(237,232,216,.96), rgba(196,137,46,.34)), url('${clair}')`,
    },
    'gc-6 Azur': {
      ...CLAIR, fond: '#FDFCFA', blend: 'multiply, normal',
      image: `linear-gradient(175deg, rgba(226,236,250,.96), rgba(30,79,163,.3)), url('${clair}')`,
    },
  };
}

/**
 * Mesure les titres et les badges sur plusieurs tailles de carte.
 * Les proportions couvrent de la carte mobile réelle (153×170, soit 0,90)
 * jusqu'à 1,45, pour ne pas dépendre du hasard du recadrage `cover`.
 */
async function mesurerCouvertures() {
  const variantes = await construireVariantes();

  const tailles = [
    { nom: 'mobile 153×170', l: 153, h: 170 },
    { nom: 'desktop 213×220', l: 213, h: 220 },
    ...[0.85, 1.0, 1.15, 1.3, 1.45].map((p) => ({
      nom: 'proportion ' + p.toFixed(2),
      l: Math.round(200 * p),
      h: 200,
    })),
  ];

  const titres = [];
  const badges = [];

  for (const [nom, variante] of Object.entries(variantes)) {
    const estSombre = variante.texte[0] === 255;
    const jeuBadges = estSombre ? BADGES.sombre : BADGES.clair;

    let pireTitre = Infinity;
    let ouPire = null;
    const parTaille = {};

    for (const taille of tailles) {
      const pixels = await pixelsCouverture(variante, taille.l, taille.h);
      const r = pireContraste(pixels, taille.l, taille.h, variante.texte, 0.17, 0.83);
      parTaille[taille.nom] = +r.toFixed(2);
      if (r < pireTitre) {
        pireTitre = r;
        ouPire = taille.nom;
      }
    }
    titres.push({
      variante: nom,
      pire: +pireTitre.toFixed(2),
      dansLeCas: ouPire,
      AA: pireTitre >= SEUIL_AA ? 'ok' : 'ÉCHEC',
      detail: parTaille,
    });

    /* Badges : fond propre composé sur la couverture, bande haute de la carte */
    const l = 153;
    const h = 170;
    const fondSeul = await pixelsCouverture({ ...variante, deco: null }, l, h);
    const pires = {};
    for (const cle in jeuBadges.encres) pires[cle] = Infinity;

    for (let y = 0; y < Math.round(h * 0.22); y++) {
      for (let x = 0; x < l; x++) {
        const i = (y * l + x) * 4;
        const compose = [0, 1, 2].map(
          (j) => jeuBadges.fond[j] * jeuBadges.alpha + fondSeul[i + j] * (1 - jeuBadges.alpha)
        );
        const lFond = luminance(...compose);
        for (const [cle, encre] of Object.entries(jeuBadges.encres)) {
          const r = contraste(luminance(...encre), lFond);
          if (r < pires[cle]) pires[cle] = r;
        }
      }
    }
    for (const [cle, v] of Object.entries(pires)) {
      badges.push({
        combinaison: nom + ' × ' + cle,
        contraste: +v.toFixed(2),
        AA: v >= SEUIL_AA ? 'ok' : 'ÉCHEC',
      });
    }
  }

  const pireGlobalTitre = Math.min(...titres.map((t) => t.pire));
  const pireGlobalBadge = Math.min(...badges.map((b) => b.contraste));

  console.table(titres.map(({ detail, ...reste }) => reste));
  console.table(badges);
  console.log(
    `Seuil AA ${SEUIL_AA}:1 — pire titre ${pireGlobalTitre.toFixed(2)}:1, ` +
      `pire badge ${pireGlobalBadge.toFixed(2)}:1 ` +
      `(${titres.filter((t) => t.AA === 'ÉCHEC').length} titre(s) et ` +
      `${badges.filter((b) => b.AA === 'ÉCHEC').length} badge(s) sous le seuil)`
  );

  return { titres, badges, pireGlobalTitre, pireGlobalBadge };
}

console.log('Prêt. Lancer :  await mesurerCouvertures()');
