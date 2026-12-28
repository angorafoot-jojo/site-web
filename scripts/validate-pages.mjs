#!/usr/bin/env node
/**
 * scripts/validate-pages.mjs
 * Vérifie ce que chaque page HTML doit contenir (CLAUDE.md §8, §9 et §10).
 *
 * Chaque règle correspond à un défaut réellement trouvé sur ce site, ou à une
 * exigence écrite du projet. Portée : pages de la racine et pages générées.
 *
 * Usage : node scripts/validate-pages.mjs
 * Sortie : 0 si tout est conforme, 1 sinon.
 *
 * Limite : lecture du fichier HTML, pas du rendu. Ce que le JavaScript écrit,
 * les contrastes et le comportement au clavier ne sont pas vus ici.
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT     = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOMAINE  = 'https://levangileduroyaume.com/';
const DOSSIERS = ['livres', 'articles', 'videos', 'audios', 'podcasts'];
/* Page d'erreur : ni adresse canonique ni partage, elle n'est pas indexée. */
const SANS_SEO = new Set(['404.html']);

const lire  = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html  = d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html')).sort();
const pages = [...html('.'), ...DOSSIERS.flatMap(d => html(d).map(f => `${d}/${f}`))];

const erreurs = [];
const avertissements = [];
const refuser = (page, message) => erreurs.push(`${page} : ${message}`);
const avertir = (page, message) => avertissements.push(`${page} : ${message}`);

const attribut = (balise, nom) => balise.match(new RegExp(`\\s${nom}\\s*=\\s*"([^"]*)"`, 'i'))?.[1];
const balises  = (source, nom) => source.match(new RegExp(`<${nom}\\b[^>]*>`, 'gi')) ?? [];

/* ── Règles d'une page ─────────────────────────────────────────── */
function controler(page, vus) {
  /* Les commentaires peuvent citer du HTML : on les retire avant d'analyser. */
  const source = lire(page).replace(/<!--[\s\S]*?-->/g, '');
  const metas  = Object.fromEntries(balises(source, 'meta')
    .map(b => [attribut(b, 'name') ?? attribut(b, 'property'), attribut(b, 'content')])
    .filter(([cle]) => cle));

  /* Structure */
  if (!/<html[^>]*\slang="/.test(source)) refuser(page, '<html> sans attribut lang');
  const h1 = balises(source, 'h1').length;
  if (h1 !== 1) refuser(page, `${h1} balise(s) <h1>, il en faut une seule`);
  if (!/\sid="main-content"/.test(source)) refuser(page, 'id="main-content" absent : « Aller au contenu » ne mène nulle part');

  const ids = [...source.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) refuser(page, `id="${id}" utilisé plusieurs fois`);

  /* En-tête commun : nav.js le dessine, main.js l'anime, navigation.css l'habille. */
  if (/assets\/js\/nav\.js/.test(source)) {
    if (!/assets\/js\/main\.js/.test(source)) refuser(page, 'nav.js sans main.js : le menu mobile ne s\'ouvre pas');
    if (!/assets\/css\/navigation\.css/.test(source)) refuser(page, 'nav.js sans navigation.css : en-tête et pied de page sans style');
  }

  /* Accessibilité et sécurité */
  for (const b of balises(source, 'img')) if (attribut(b, 'alt') === undefined) refuser(page, `image sans alt : ${attribut(b, 'src')}`);
  for (const b of source.match(/<(?:div|span)\b[^>]*\srole="button"[^>]*>/gi) ?? []) refuser(page, `faux bouton, utiliser <button> : ${b.slice(0, 80)}`);
  for (const [, ouverture, contenu] of source.matchAll(/(<button\b[^>]*>)([\s\S]*?)<\/button>/gi)) {
    const texte = contenu.replace(/<[^>]*>/g, '').trim();
    if (!texte && !attribut(ouverture, 'aria-label') && !attribut(ouverture, 'aria-labelledby')) refuser(page, `bouton sans nom : ${ouverture.slice(0, 80)}`);
  }
  for (const b of balises(source, 'iframe')) if (!attribut(b, 'title')) refuser(page, `iframe sans title : ${attribut(b, 'src')}`);
  for (const b of balises(source, 'a')) {
    if (attribut(b, 'target') !== '_blank') continue;
    const rel = attribut(b, 'rel') ?? '';
    if (!rel.includes('noopener') || !rel.includes('noreferrer')) refuser(page, `target="_blank" sans rel="noopener noreferrer" : ${attribut(b, 'href')}`);
  }

  /* Référencement et partage */
  const titre = source.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  for (const [nom, valeur] of [['title', titre], ['description', metas.description]]) {
    if (!valeur) { refuser(page, `${nom} absent`); continue; }
    const deja = vus[nom].get(valeur);
    /* Description commune = souvent un même contenu publié deux fois. À signaler,
       sans bloquer : le corriger est une décision éditoriale. */
    if (deja) (nom === 'title' ? refuser : avertir)(page, `même ${nom} que ${deja}`);
    else vus[nom].set(valeur, page);
  }
  if (SANS_SEO.has(page)) return;

  const canonique = balises(source, 'link').filter(b => attribut(b, 'rel') === 'canonical').map(b => attribut(b, 'href'));
  const attendue  = DOMAINE + (page === 'index.html' ? '' : page);
  if (canonique.length !== 1 || canonique[0] !== attendue) refuser(page, `canonical attendu ${attendue}, trouvé ${canonique.join(', ') || 'aucun'}`);
  for (const cle of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type', 'twitter:card']) {
    if (!metas[cle]) refuser(page, `${cle} absent`);
  }
  const image = metas['og:image'];
  if (image?.startsWith(DOMAINE) && !fs.existsSync(path.join(ROOT, image.slice(DOMAINE.length)))) refuser(page, `og:image introuvable : ${image}`);
}

const vus = { title: new Map(), description: new Map() };
pages.forEach(page => controler(page, vus));

/* ── Règles d'ensemble ─────────────────────────────────────────── */
const plan      = new Set([...lire('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(DOMAINE, '') || 'index.html'));
const publiees  = lire('.github/workflows/ci.yml');
for (const page of pages) {
  if (!SANS_SEO.has(page) && !plan.has(page)) refuser(page, 'absente de sitemap.xml');
  if (!page.includes('/') && !publiees.includes(` ${page} `)) refuser(page, 'absente de la liste blanche de ci.yml : elle ne serait pas publiée');
}
for (const page of plan) if (!pages.includes(page)) refuser('sitemap.xml', `annonce ${page}, qui n'existe pas`);

/* Données : toujours par EduRoyaume.loadJson() (utils.js). Un fetch() direct peut
   donner d'anciennes données au nouveau code juste après une mise en ligne. */
const scripts = fs.readdirSync(path.join(ROOT, 'assets/js'), { recursive: true }).filter(f => f.endsWith('.js')).map(f => `assets/js/${f}`);
for (const js of scripts) {
  if (/\bfetch\([^)]*(?:assets\/data|dataUrl)/.test(lire(js))) refuser(js, 'charge des données sans EduRoyaume.loadJson()');
}
const quiChargent = scripts.filter(js => js !== 'assets/js/utils.js' && /\.loadJson\(/.test(lire(js)));
for (const page of html('.')) {
  const ordre  = [...lire(page).matchAll(/<script\b[^>]*\ssrc="([^"?]+)/g)].map(m => m[1]);
  const utils  = ordre.indexOf('assets/js/utils.js');
  const fautif = ordre.find((js, i) => quiChargent.includes(js) && (utils < 0 || utils > i));
  if (fautif) refuser(page, `${fautif} a besoin de utils.js, chargé avant lui`);
}

/* Nombres écrits à la main dans les pages. Simple avertissement : ajouter un
   contenu ne doit pas bloquer un contributeur. */
const COMPTES = [
  ['articles.html', 'articles', /(\d+) articles/g],
  ['audios.html',   'audios',   /(\d+) (?:messages audio|enseignements)/g],
  ['index.html',    'louange',  /(\d+) cantiques/g],
  ['livres.html',   'books',    /(\d+) livres/g],
  ['louange.html',  'louange',  /(\d+) cantiques/g],
  ['podcasts.html', 'podcasts', /(\d+) (?:podcasts|enseignements)/g],
];
for (const [page, donnees, motif] of COMPTES) {
  const total = JSON.parse(lire(`assets/data/${donnees}.json`)).length;
  for (const [texte, nombre] of lire(page).matchAll(motif)) {
    if (Number(nombre) !== total) avertir(page, `annonce « ${texte} », il y en a ${total} dans ${donnees}.json`);
  }
}

if (avertissements.length) console.warn(avertissements.map(a => `⚠ ${a}`).join('\n'));
if (erreurs.length) {
  console.error(erreurs.map(e => `✗ ${e}`).join('\n'));
  console.error(`\n${erreurs.length} défaut(s) sur ${pages.length} pages.`);
  process.exit(1);
}
console.log(`✓ ${pages.length} pages conformes`);
