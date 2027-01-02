#!/usr/bin/env node
/* ============================================================
   scripts/adresses.mjs — les anciennes adresses WordPress

   L'ancien site donnait à chaque message une adresse comme
   levangileduroyaume.com/le-rocher-des-ages/. Ces adresses sont dans
   Google, sous des vidéos et dans des messages déjà envoyés.
   `assets/data/redirections.json` dit où chacune mène maintenant.

   GitHub Pages ne sait pas faire de redirection côté serveur (301). Ce
   script écrit donc, pour chaque ancienne adresse, une petite page qui
   envoie aussitôt vers la nouvelle, et qui la déclare comme adresse de
   référence (canonical) aux moteurs de recherche.

   Il règle aussi 404.html : cette page s'affiche à n'importe quelle
   profondeur (/2021/05/article/), où ses liens relatifs ne mènent nulle
   part. La bonne base dépend de l'endroit où le site est servi :
   /site-web/ sur github.io, / sur le domaine. GitHub la donne au moment
   de la mise en ligne, d'où le réglage ici et non dans le fichier.

   USAGE
     node scripts/adresses.mjs --check            vérifie le JSON (CI)
     node scripts/adresses.mjs _site /site-web    écrit dans le site à publier
   ============================================================ */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { META, MARQUEUR } from './csp.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://levangileduroyaume.com/';
const SOURCE = 'assets/data/redirections.json';

const ANCIENNE = /^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/;
const NOUVELLE = /^([a-z]+\/)?[A-Za-z0-9_-]+\.html$/;

const texte = readFileSync(join(RACINE, SOURCE), 'utf8');
const redirections = Object.entries(JSON.parse(texte));

/* ── Vérification ─────────────────────────────────────────── */
function verifier(dossier) {
  const erreurs = [];

  /* JSON.parse garde en silence la dernière de deux clés identiques. */
  const lignes = (texte.match(/^\s*"[^"]+"\s*:/gm) || []).length;
  if (lignes !== redirections.length) {
    erreurs.push(`${lignes - redirections.length} ancienne(s) adresse(s) écrite(s) deux fois`);
  }

  for (const [ancienne, nouvelle] of redirections) {
    if (!ANCIENNE.test(ancienne)) {
      erreurs.push(`« ${ancienne} » : écrire l'adresse sans / au début ni à la fin`);
    } else if (existsSync(join(dossier, ancienne))) {
      erreurs.push(`« ${ancienne} » : ce dossier existe déjà sur le nouveau site`);
    }
    if (!NOUVELLE.test(nouvelle) || !existsSync(join(dossier, nouvelle))) {
      erreurs.push(`« ${ancienne} » mène à « ${nouvelle} », page introuvable`);
    }
  }
  return erreurs;
}

function arreter(erreurs) {
  console.error(`✗ ${SOURCE} : ${erreurs.length} problème(s)`);
  erreurs.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}

/* ── Écriture dans le site à publier ──────────────────────── */
function pageDeRedirection(ancienne, nouvelle) {
  const cible = '../'.repeat(ancienne.split('/').length) + nouvelle;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  ${META}
  <meta http-equiv="refresh" content="0; url=${cible}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cette page a changé d'adresse — L'Évangile du Royaume</title>
  <link rel="canonical" href="${SITE}${nouvelle === 'index.html' ? '' : nouvelle}">
</head>
<body>
  <p>Cette page a changé d'adresse. <a href="${cible}">Aller à la nouvelle page</a></p>
</body>
</html>
`;
}

function reglerLa404(dossier, base) {
  const chemin = join(dossier, '404.html');
  const html = readFileSync(chemin, 'utf8');
  const ligne = html.split('\n').find((l) => l.includes(MARQUEUR));
  if (!ligne || /<base\s/.test(html)) {
    arreter(['404.html : balise CSP absente, ou <base> déjà présente']);
  }
  /* Juste après la CSP, donc avant le premier lien de la page. */
  writeFileSync(chemin, html.replace(ligne, () => `${ligne}\n  <base href="${base}/">`));
}

/* ── Programme ────────────────────────────────────────────── */
const [dossier, base = ''] = process.argv.slice(2);

if (dossier === '--check') {
  const erreurs = verifier(RACINE);
  if (erreurs.length) arreter(erreurs);
  console.log(`✓ ${redirections.length} anciennes adresses, toutes menées à une page existante`);
} else if (dossier && existsSync(join(dossier, '404.html')) && /^(\/[A-Za-z0-9_.-]+)*$/.test(base)) {
  const erreurs = verifier(dossier);
  if (erreurs.length) arreter(erreurs);
  for (const [ancienne, nouvelle] of redirections) {
    mkdirSync(join(dossier, ancienne), { recursive: true });
    writeFileSync(join(dossier, ancienne, 'index.html'), pageDeRedirection(ancienne, nouvelle));
  }
  reglerLa404(dossier, base);
  console.log(`✓ ${redirections.length} redirections écrites dans ${dossier}, 404 réglée sur « ${base}/ »`);
} else {
  console.error('Usage : node scripts/adresses.mjs --check | <dossier publié> [/base]');
  process.exit(1);
}
