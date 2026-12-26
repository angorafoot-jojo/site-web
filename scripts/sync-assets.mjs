#!/usr/bin/env node
/* ============================================================
   scripts/sync-assets.mjs — pose la version de contenu sur les
   pages HTML de la racine.

   La version est l'empreinte du fichier (scripts/asset-version.mjs),
   donc il n'y a plus d'étiquette à incrémenter : on relance ce script
   après avoir modifié un CSS ou un JS, et la CI refuse une page qui a
   dérivé — même dispositif que pour la CSP.

   Les 227 pages de détail sont traitées par generate-pages.mjs, qui
   importe le même module.

   USAGE
     node scripts/sync-assets.mjs           écrit
     node scripts/sync-assets.mjs --check   vérifie seulement (CI), code 1 si dérive
   ============================================================ */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE, versionnerAssets, versionnerDansJS, oublierEmpreintes } from './asset-version.mjs';

const CHECK = process.argv.includes('--check');

const derives = [];
const ecrits = [];
const inconnus = [];

/* ── 1) Les scripts locaux chargés DEPUIS du JS ───────────────
   À faire en premier : versionner un asset référencé dans un .js change
   l'empreinte de ce .js, qu'il faut ensuite reporter dans le HTML. */
function fichiersJS(dossier) {
  const out = [];
  for (const e of readdirSync(dossier)) {
    const abs = join(dossier, e);
    if (statSync(abs).isDirectory()) out.push(...fichiersJS(abs));
    else if (e.endsWith('.js')) out.push(abs);
  }
  return out;
}

for (const abs of fichiersJS(join(RACINE, 'assets', 'js')).sort()) {
  const avant = readFileSync(abs, 'utf8');
  const apres = versionnerDansJS(avant, { inconnus });
  if (apres === avant) continue;
  const nom = abs.slice(RACINE.length + 1);
  if (CHECK) { derives.push(`${nom} : script local référencé sans version à jour`); continue; }
  writeFileSync(abs, apres);
  ecrits.push(nom);
}

/* Les .js viennent peut-être de changer : leurs empreintes sont caduques. */
oublierEmpreintes();

/* ── 2) Les pages HTML de la racine ──────────────────────────── */
const pages = readdirSync(RACINE).filter((f) => f.endsWith('.html')).sort();

for (const nom of pages) {
  const chemin = join(RACINE, nom);
  const avant = readFileSync(chemin, 'utf8');
  const apres = versionnerAssets(avant, { inconnus });

  if (apres === avant) continue;
  if (CHECK) { derives.push(`${nom} : version d'asset absente ou périmée`); continue; }
  writeFileSync(chemin, apres);
  ecrits.push(nom);
}

/* Un asset référencé mais absent du dépôt : lien mort, à signaler
   dans les deux modes — c'est une erreur, pas une dérive de version. */
const manquants = [...new Set(inconnus)];
if (manquants.length) {
  console.error('✗ ' + manquants.length + ' asset(s) référencé(s) mais introuvable(s) :');
  for (const f of manquants) console.error('   - ' + f);
  process.exit(1);
}

if (CHECK) {
  if (derives.length) {
    console.error('✗ versions d\'assets : ' + derives.length + ' page(s) ont dérivé');
    for (const d of derives) console.error('   - ' + d);
    console.error('\n  Corriger avec :  node scripts/sync-assets.mjs');
    process.exit(1);
  }
  console.log(`✓ versions d'assets : ${pages.length} pages à jour`);
} else {
  console.log(ecrits.length
    ? `✓ versions posées dans ${ecrits.length} page(s) : ${ecrits.join(', ')}`
    : `✓ versions d'assets : ${pages.length} pages déjà à jour`);
}
