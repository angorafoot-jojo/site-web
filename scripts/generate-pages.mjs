#!/usr/bin/env node
/* ============================================================
   scripts/generate-pages.mjs
   Génère les pages HTML individuelles pour chaque item de
   chaque JSON de contenu.

   Usage :
     node scripts/generate-pages.mjs         → génère tout
     node scripts/generate-pages.mjs --dry   → liste sans écrire

   Sorties : livres/, audios/, articles/, videos/, podcasts/ [slug].html,
   plus sitemap.xml. Le nombre de pages est affiché à l'exécution.

   D'où vient le texte des pages (tout est dans assets/data/) :
     - livres, articles : `summary`, un extrait du texte lui-même
     - vidéos           : `date`, `duration` et `summary`, relevés sur YouTube
     - audios           : `video_id` désigne la vidéo du même message, dont
                          la page reprend la date et la présentation
   `node scripts/validate-data.mjs` signale ce qui manque.
   ============================================================ */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { META as CSP_META } from './csp.mjs';
import { versionnerAssets } from './asset-version.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = join(__dirname, '..');
const DATA_DIR  = join(ROOT, 'assets', 'data');
const DRY_RUN   = process.argv.includes('--dry');

const BASE_URL = 'https://levangileduroyaume.com';
const SITE_NAME = "L'Évangile du Royaume";

/* ── Lecture des données ─────────────────────────────────────── */
function loadJson(file) {
  const raw  = readFileSync(join(DATA_DIR, file), 'utf8');
  const data = JSON.parse(raw);
  /* Les JSON utilisent des clés numériques "0","1","2"... */
  return Object.values(data);
}

/* ── Échapper le HTML ────────────────────────────────────────── */
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/* Audios et vidéos se citent mutuellement (même message, deux supports). */
const AUDIOS = loadJson('audios.json');
const VIDEOS = loadJson('videos.json');

/* ── Créer un répertoire si absent ───────────────────────────── */
function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

/* ── Formats ─────────────────────────────────────────────────── */

/** "3:15:48" → "PT3H15M48S" (ISO 8601, exigé par schema.org). */
function dureeIso(duree) {
  if (!/^\d+(:\d{2}){1,2}$/.test(duree || '')) return '';
  const [s, m, h = 0] = duree.split(':').map(Number).reverse();
  return 'PT' + (h ? `${h}H` : '') + `${m}M${s}S`;
}

/** "2022-02-04" → "4 février 2022". */
function dateFr(iso) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(iso)).replace(/^1 /, '1er ');
}

/** Coupe au mot : au-delà d'environ 155 signes, Google tronque lui-même. */
function tronquer(texte, max = 155) {
  if (texte.length <= max) return texte;
  return texte.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:.]+$/, '') + '…';
}

/** Jusqu'à 6 contenus voisins : les suivants dans la liste (en boucle, pour
    que chaque page en reçoive), rendus dans l'ordre d'origine. */
function voisins(items, item, memeGroupe) {
  const groupe = items.filter(memeGroupe);
  const i      = groupe.indexOf(item);
  return [...groupe.slice(i + 1), ...groupe.slice(0, i)].slice(0, 6)
    .sort((a, b) => items.indexOf(a) - items.indexOf(b));
}

/* ── Étiquettes des thèmes (clé des JSON → texte affiché) ────── */
const THEMES = {
  eschatologie: 'Eschatologie',
  meditation:   'Méditation',
  ministere:    'Ministère',
  royaume:      'Royaume',
  vie:          'Vie',
};
const theme = (cle) => THEMES[cle] || cle;

/* ── Collections : ce qui distingue un type de page d'un autre ─ */
const COLLECTIONS = {
  livres:   { type: 'Livre',         label: 'Bibliothèque',           retour: 'Tous les livres',    suite: 'À lire aussi',    ogType: 'book' },
  articles: { type: 'Article',       label: 'Articles & Méditations', retour: 'Tous les articles',  suite: 'À lire aussi',    ogType: 'article' },
  videos:   { type: 'Vidéo',         label: 'Vidéos',                 retour: 'Toutes les vidéos',  suite: 'À voir aussi',    ogType: 'video.other' },
  audios:   { type: 'Message audio', label: 'Messages audio',         retour: 'Tous les messages',  suite: 'À écouter aussi', ogType: 'website' },
  podcasts: { type: 'Podcast',       label: 'Séries podcast',         retour: 'Tous les podcasts',  suite: 'À écouter aussi', ogType: 'website' },
};

const ORGANISATION = { '@type': 'Organization', 'name': SITE_NAME, 'url': BASE_URL };

const urlDe  = (dir, item) => `${BASE_URL}/${dir}/${item.slug || item.id}.html`;
const lienDe = (dir, item) => `${dir}/${item.slug || item.id}.html`;

/* ── Boutons ─────────────────────────────────────────────────── */
function bouton({ href, texte, icone, principal, externe }) {
  return `<a class="detail-btn detail-btn--${principal ? 'primary' : 'secondary'}" href="${esc(href)}"${externe ? ' target="_blank" rel="noopener noreferrer"' : ''}>
          ${icone ? `<svg width="18" height="18" aria-hidden="true"><use href="#icon-${icone}"/></svg>` : ''}${esc(texte)}
        </a>`;
}

/* ── Gabarit unique des 5 types de pages ─────────────────────────
   Bandeau sombre et corps ivoire viennent de components/media-page.css,
   comme sur les pages de listing. Le bandeau n'est pas décoratif :
   l'en-tête du site est transparent, écrit en blanc et en position fixe —
   sans fond sombre dessous, il est illisible et recouvre le contenu. */
function buildPage({ dir, item, titreOnglet, description, ogImage, schema, meta, media, actions, extrait, suite, scripts = [] }) {
  const c         = COLLECTIONS[dir];
  const title     = item.title;
  const canonical = urlDe(dir, item);
  const onglet    = `${titreOnglet || title} | ${SITE_NAME}`;

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      { '@type': 'ListItem', 'position': 1, 'name': SITE_NAME, 'item': BASE_URL + '/' },
      { '@type': 'ListItem', 'position': 2, 'name': c.label, 'item': `${BASE_URL}/${dir}.html` },
      { '@type': 'ListItem', 'position': 3, 'name': title, 'item': canonical },
    ],
  };
  /* « < » neutralisé : un titre contenant </script> fermerait la balise. */
  const jsonLd = JSON.stringify(
    [{ '@context': 'https://schema.org', 'name': title, 'url': canonical, ...schema }, breadcrumb], null, 2
  ).replace(/</g, '\\u003c');

  const metaHtml = meta.filter(Boolean).map(m => `<li>${esc(m)}</li>`).join('');

  const extraitHtml = extrait ? `
      <section class="detail-section" aria-labelledby="detail-extrait">
        <h2 class="detail-section__title" id="detail-extrait">${esc(extrait.titre)}</h2>
        ${extrait.citation
          ? `<blockquote class="detail-extrait"${extrait.langue === 'fr' ? '' : ` lang="${extrait.langue}"`}>${esc(extrait.texte)}</blockquote>`
          : `<p class="detail-texte">${esc(extrait.texte)}</p>`}
      </section>` : '';

  const suiteHtml = suite.length ? `
      <nav class="detail-section" aria-labelledby="detail-suite">
        <h2 class="detail-section__title" id="detail-suite">${esc(c.suite)}</h2>
        <ul class="detail-suite">
          ${suite.map(v => `<li><a href="${esc(lienDe(dir, v))}">${esc(v.title)}</a>${v.duration ? ` <span class="detail-suite__duree">${esc(v.duration)}</span>` : ''}</li>`).join('\n          ')}
        </ul>
      </nav>` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  ${CSP_META}
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- Ramène tous les chemins à la racine du site. « ../ » et non « / » :
       fonctionne aussi quand le site n'est pas à la racine du domaine. -->
  <base href="../">
  <title>${esc(onglet)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type"        content="${c.ogType}">
  <meta property="og:url"         content="${canonical}">
  <meta property="og:title"       content="${esc(onglet)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image"       content="${ogImage || `${BASE_URL}/assets/images/og-default.png`}">
${ogImage ? '' : `  <meta property="og:image:width"  content="1200">
  <meta property="og:image:height" content="630">
`}  <meta property="og:image:alt"   content="${esc(ogImage ? title : SITE_NAME)}">
  <meta property="og:site_name"   content="${SITE_NAME}">
  <meta property="og:locale"      content="fr_FR">
  <meta name="twitter:card"       content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="assets/images/favicon.svg">
  <link rel="icon" type="image/png"     href="assets/images/favicon.png" sizes="32x32">
  <link rel="stylesheet" href="assets/css/style.css">
  <link rel="stylesheet" href="assets/css/navigation.css">
  <link rel="stylesheet" href="assets/css/components/media-page.css">
  <link rel="stylesheet" href="assets/css/pages/detail.css">
  <script type="application/ld+json">
  ${jsonLd}
  </script>
</head>
<body data-page="${dir}" data-detail>
<script src="assets/js/nav.js"></script>

<main id="main-content">
  <div class="media-hero detail-hero">
    <div class="container detail-container">
      <nav class="detail-breadcrumb" aria-label="Fil d'Ariane">
        <a href="index.html">Accueil</a> <span aria-hidden="true">›</span>
        <a href="${dir}.html">${esc(c.label)}</a>
      </nav>
      <p class="media-hero-eyebrow">${esc(c.type)}</p>
      <h1 class="media-hero-title">${esc(title)}</h1>
      ${metaHtml ? `<ul class="detail-meta">${metaHtml}</ul>` : ''}
    </div>
  </div>

  <div class="media-body">
    <div class="container detail-container">
      ${media || ''}
      <div class="detail-actions">
        ${actions.filter(Boolean).map(bouton).join('\n        ')}
      </div>${extraitHtml}${suiteHtml}
      <a class="detail-back" href="${dir}.html">← ${esc(c.retour)}</a>
    </div>
  </div>
</main>

${['main.js', ...scripts].map(s => `<script src="assets/js/${s}"></script>`).join('\n')}
</body>
</html>`;
}

/* ══════════════════════════════════════════════════════════════
   GÉNÉRATEURS PAR TYPE
   Chacun ne décrit que ce qui lui est propre ; le reste est commun.
══════════════════════════════════════════════════════════════ */

/* ── Livres et articles : un texte, son extrait, son PDF ─────── */
function pageDeLecture({ dir, item, items, langue, cles, clesDe, meta, schema }) {
  return buildPage({
    dir, item, meta,
    description: tronquer(item.summary || `Lire « ${item.title} » en ligne, gratuitement, sur ${SITE_NAME}.`),
    schema: {
      ...schema,
      'inLanguage': langue,
      ...(item.summary ? { 'description': item.summary } : {}),
      ...(cles.length  ? { 'keywords': cles.map(theme).join(', ') } : {}),
      ...(item.pdf ? { 'encoding': { '@type': 'MediaObject', 'contentUrl': item.pdf, 'encodingFormat': 'application/pdf' } } : {}),
    },
    actions: [
      item.epub && { href: `${dir}.html#lire-${item.id}`, texte: 'Lire en ligne', icone: 'livre', principal: true },
      item.pdf  && { href: item.pdf, texte: 'Télécharger le PDF', icone: 'download', externe: true },
    ],
    extrait: item.summary && { titre: 'Extrait', texte: item.summary, citation: true, langue },
    suite: voisins(items, item, x => clesDe(x)[0] === cles[0]),
  });
}

function generateBook(item, items) {
  /* « en » est rangé parmi les thèmes, mais c'est une langue. */
  const clesDe = (x) => (x.tags || []).filter(t => t !== 'en');
  const langue = (item.tags || []).includes('en') ? 'en' : 'fr';
  const cles   = clesDe(item);
  return pageDeLecture({
    dir: 'livres', item, items, langue, cles, clesDe,
    meta: [cles.length && `Thème : ${cles.map(theme).join(', ')}`, langue === 'en' && 'En anglais'],
    /* provider et non publisher : le site diffuse ces livres, il n'en est
       pas toujours l'éditeur (certains portent l'ISBN de Mareh Publishers). */
    schema: { '@type': 'Book', 'bookFormat': 'https://schema.org/EBook', 'provider': ORGANISATION },
  });
}

function generateArticle(item, items) {
  const clesDe = (x) => [x.cat].filter(Boolean);
  const langue = item.en ? 'en' : 'fr';
  const cles   = clesDe(item);
  return pageDeLecture({
    dir: 'articles', item, items, langue, cles, clesDe,
    meta: [cles.length && `Thème : ${cles.map(theme).join(', ')}`, item.year && String(item.year), langue === 'en' && 'En anglais'],
    schema: {
      '@type': 'Article', 'headline': item.title, 'publisher': ORGANISATION,
      ...(item.year ? { 'datePublished': String(item.year) } : {}),
    },
  });
}

/* ── Vidéos ──────────────────────────────────────────────────── */
function generateVideo(item, items) {
  const id    = item.youtube_id;
  const audio = AUDIOS.find(a => a.video_id === item.id);
  const vue   = `https://www.youtube.com/watch?v=${id}`;
  const affiche = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
  const description = `${item.title} — vidéo de ${item.duration}. ${item.summary || `Série : ${item.series}.`}`;

  return buildPage({
    dir: 'videos', item, ogImage: affiche,
    titreOnglet: `${item.title} (vidéo)`,
    description: tronquer(description),
    meta: [item.series, `Durée : ${item.duration}`, `Mise en ligne le ${dateFr(item.date)}`],
    schema: {
      '@type': 'VideoObject',
      'inLanguage': 'fr',
      'description': item.summary || description,
      'uploadDate': item.date,
      'duration': dureeIso(item.duration),
      'thumbnailUrl': affiche,
      'embedUrl': `https://www.youtube-nocookie.com/embed/${id}`,
      'isPartOf': { '@type': 'CreativeWorkSeries', 'name': item.series },
      'publisher': ORGANISATION,
    },
    /* Un lien vers YouTube, que detail-video.js transforme en lecteur au
       clic : rien n'est chargé avant (§7), et tout marche sans JavaScript. */
    media: `<a class="detail-video" data-youtube="${esc(id)}" href="${vue}" target="_blank" rel="noopener noreferrer">
        <img src="${affiche}" alt="" width="480" height="360">
        <span class="detail-video__play"><svg width="22" height="22" aria-hidden="true"><use href="#icon-play"/></svg>Lire la vidéo</span>
      </a>`,
    actions: [
      audio && { href: lienDe('audios', audio), texte: 'Écouter en audio', icone: 'audio' },
      { href: vue, texte: 'Voir sur YouTube', icone: 'external', externe: true },
    ],
    extrait: item.summary && { titre: 'À propos', texte: item.summary },
    suite: voisins(items, item, x => x.series === item.series),
    scripts: ['detail-video.js'],
  });
}

/* ── Audios et podcasts : un MP3, une série ──────────────────── */
function pageAudio({ dir, item, items, video, schema }) {
  const series  = item.series || item.sectionName;
  const summary = item.summary || (video && video.summary);
  const nature  = dir === 'podcasts' ? 'podcast' : 'message audio';
  return buildPage({
    dir, item,
    titreOnglet: `${item.title} (${dir === 'podcasts' ? 'podcast' : 'audio'})`,
    description: tronquer(`${item.title} — ${nature} de ${item.duration}. ${summary || `Série : ${series}.`}`),
    meta: [series, `Durée : ${item.duration}`, video && `Message publié le ${dateFr(video.date)}`],
    schema: { 'inLanguage': 'fr', ...(summary ? { 'description': summary } : {}), 'publisher': ORGANISATION, ...schema },
    media: `<audio class="detail-audio" controls preload="none" src="${esc(item.src)}" aria-label="Écouter : ${esc(item.title)}"></audio>`,
    actions: [
      video && { href: lienDe('videos', video), texte: 'Voir la vidéo', icone: 'video' },
      { href: `${dir}.html`, texte: dir === 'podcasts' ? 'Toutes les séries' : 'Tous les messages audio', icone: 'headphones' },
    ],
    extrait: summary && { titre: 'À propos', texte: summary },
    suite: voisins(items, item, x => (x.series || x.sectionName) === series),
  });
}

function generateAudio(item, items) {
  /* Même message, filmé : date et présentation viennent de la vidéo. */
  const video = VIDEOS.find(v => v.id === item.video_id);
  return pageAudio({
    dir: 'audios', item, items, video,
    schema: {
      '@type': 'AudioObject',
      'contentUrl': item.src,
      'encodingFormat': 'audio/mpeg',
      'duration': dureeIso(item.duration),
      ...(video ? { 'datePublished': video.date } : {}),
      'isPartOf': { '@type': 'CreativeWorkSeries', 'name': item.series },
    },
  });
}

function generatePodcast(item, items) {
  return pageAudio({
    dir: 'podcasts', item, items,
    schema: {
      '@type': 'PodcastEpisode',
      'timeRequired': dureeIso(item.duration),
      'associatedMedia': { '@type': 'AudioObject', 'contentUrl': item.src, 'encodingFormat': 'audio/mpeg', 'duration': dureeIso(item.duration) },
      'partOfSeries': { '@type': 'PodcastSeries', 'name': item.series || item.sectionName },
    },
  });
}

/* ══════════════════════════════════════════════════════════════
   MISE À JOUR DU SITEMAP
══════════════════════════════════════════════════════════════ */
function buildSitemap(generatedUrls) {
  const staticUrls = [
    { loc: `${BASE_URL}/`,                          changefreq: 'weekly',  priority: '1.0' },
    { loc: `${BASE_URL}/radio.html`,                changefreq: 'daily',   priority: '0.9' },
    { loc: `${BASE_URL}/podcasts.html`,             changefreq: 'weekly',  priority: '0.8' },
    { loc: `${BASE_URL}/audios.html`,               changefreq: 'weekly',  priority: '0.8' },
    { loc: `${BASE_URL}/videos.html`,               changefreq: 'weekly',  priority: '0.8' },
    { loc: `${BASE_URL}/articles.html`,             changefreq: 'weekly',  priority: '0.7' },
    { loc: `${BASE_URL}/livres.html`,               changefreq: 'monthly', priority: '0.7' },
    { loc: `${BASE_URL}/louange.html`,              changefreq: 'weekly',  priority: '0.7' },
    { loc: `${BASE_URL}/nouveau.html`,              changefreq: 'monthly', priority: '0.6' },
    { loc: `${BASE_URL}/qui-sommes-nous.html`,      changefreq: 'monthly', priority: '0.5' },
    { loc: `${BASE_URL}/nospartenaires.html`,       changefreq: 'monthly', priority: '0.5' },
    { loc: `${BASE_URL}/confidentialite.html`,      changefreq: 'yearly',  priority: '0.3' },
  ];

  const allUrls = [
    ...staticUrls,
    ...generatedUrls.map(loc => ({ loc, changefreq: 'monthly', priority: '0.5' })),
  ];

  const urlElements = allUrls
    .map(u => `  <url><loc>${u.loc}</loc><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlElements}
</urlset>
`;
}

/* ══════════════════════════════════════════════════════════════
   POINT D'ENTRÉE PRINCIPAL
══════════════════════════════════════════════════════════════ */
const configs = [
  { file: 'books.json',    dir: 'livres',   fn: generateBook    },
  { file: 'audios.json',   dir: 'audios',   fn: generateAudio   },
  { file: 'articles.json', dir: 'articles', fn: generateArticle },
  { file: 'videos.json',   dir: 'videos',   fn: generateVideo   },
  { file: 'podcasts.json', dir: 'podcasts', fn: generatePodcast },
];

let totalGenerated  = 0;
let totalErrors     = 0;
const generatedUrls = [];

for (const { file, dir, fn } of configs) {
  let items;
  try {
    items = loadJson(file);
  } catch (e) {
    console.error(`❌ Impossible de lire ${file} :`, e.message);
    totalErrors++;
    continue;
  }

  const outDir = join(ROOT, dir);
  if (!DRY_RUN) ensureDir(outDir);

  let count = 0;
  for (const item of items) {
    const slug = String(item.slug || item.id);
    if (!slug) { console.warn(`⚠️  Item sans slug dans ${file} :`, item); continue; }

    try {
      /* Version de contenu sur les CSS/JS : sans elle, un visiteur d'une
         page de détail reçoit l'ancien fichier après un correctif. Les 227
         pages n'avaient aucune version (681 liens nus) — c'est I6. */
      const html = versionnerAssets(fn(item, items));
      const outPath = join(outDir, `${slug}.html`);
      const url     = `${BASE_URL}/${dir}/${slug}.html`;

      if (DRY_RUN) {
        console.log(`  [dry] ${dir}/${slug}.html → ${url}`);
      } else {
        writeFileSync(outPath, html, 'utf8');
      }

      generatedUrls.push(url);
      count++;
    } catch (e) {
      console.error(`❌ Erreur sur ${dir}/${slug} :`, e.message);
      totalErrors++;
    }
  }

  console.log(`✅ ${dir} : ${count} pages générées`);
  totalGenerated += count;
}

/* ── Sitemap ─────────────────────────────────────────────────── */
const sitemapPath = join(ROOT, 'sitemap.xml');
const sitemapXml  = buildSitemap(generatedUrls);
if (!DRY_RUN) {
  writeFileSync(sitemapPath, sitemapXml, 'utf8');
  console.log(`✅ sitemap.xml mis à jour (${12 + generatedUrls.length} URLs)`);
} else {
  console.log(`[dry] sitemap.xml contiendrait ${12 + generatedUrls.length} URLs`);
}

console.log(`\n📄 Total : ${totalGenerated} pages générées, ${totalErrors} erreurs.`);
if (totalErrors > 0) process.exit(1);
