#!/usr/bin/env node
/* ============================================================
   scripts/sync-csp.mjs — recopie la CSP de `csp.mjs` partout

   La politique est écrite une seule fois, dans `scripts/csp.mjs`.
   Ce script la pose :
     - dans les pages HTML de la racine, juste APRÈS <meta charset>
     - dans la ligne Content-Security-Policy de `_headers`
   Et il refuse ce que cette politique bloque : les attributs style="…" et
   onclick="…", écrits dans une page ou dans le HTML généré par un script.

   Pourquoi après <meta charset> et non en premier enfant de <head> :
   la déclaration d'encodage doit tenir dans les 1024 premiers octets du
   document. La balise CSP pèse ~600 octets ; la placer avant repousserait
   le charset sans aucun gain, puisque <meta charset> ne déclenche aucune
   requête. La CSP arrive donc avant le premier élément qui en déclenche
   une (<link>, <script>), ce qui est la seule chose qui compte.

   USAGE
     node scripts/sync-csp.mjs           écrit
     node scripts/sync-csp.mjs --check   vérifie seulement (CI), code 1 si dérive
   ============================================================ */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { META, POLITIQUE, MARQUEUR } from './csp.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

const LIGNE_CHARSET = /^([ \t]*)<meta charset=[^>]*>[ \t]*$/m;
const LIGNE_CSP = new RegExp('^[ \\t]*' + MARQUEUR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^>]*>[ \\t]*\\r?\\n', 'm');

let derives = [];
let ecrits = [];

/* ── Pages HTML de la racine ──────────────────────────────── */
const pages = readdirSync(RACINE).filter((f) => f.endsWith('.html')).sort();

for (const nom of pages) {
  const chemin = join(RACINE, nom);
  const avant = readFileSync(chemin, 'utf8');

  const m = avant.match(LIGNE_CHARSET);
  if (!m) {
    derives.push(`${nom} : pas de <meta charset> sur une ligne à elle — insertion impossible`);
    continue;
  }

  /* Retirer la balise existante où qu'elle soit, puis la reposer au bon endroit. */
  const sansCSP = avant.replace(LIGNE_CSP, '');
  const indent = m[1];
  const apres = sansCSP.replace(LIGNE_CHARSET, (ligne) => ligne + '\n' + indent + META);

  if (apres === avant) continue;                       /* déjà conforme */
  if (CHECK) { derives.push(`${nom} : CSP absente ou différente de celle de csp.mjs`); continue; }
  writeFileSync(chemin, apres);
  ecrits.push(nom);
}

/* ── _headers (inerte sur GitHub Pages, utile sur Cloudflare/Netlify) ── */
const cheminHeaders = join(RACINE, '_headers');
try {
  const avant = readFileSync(cheminHeaders, 'utf8');
  const ligne = /^([ \t]*)Content-Security-Policy:.*$/m;
  if (!ligne.test(avant)) {
    derives.push('_headers : aucune ligne Content-Security-Policy');
  } else {
    const apres = avant.replace(ligne, (_l, ind) => `${ind}Content-Security-Policy: ${POLITIQUE}`);
    if (apres !== avant) {
      if (CHECK) derives.push('_headers : CSP différente de celle de csp.mjs');
      else { writeFileSync(cheminHeaders, apres); ecrits.push('_headers'); }
    }
  }
} catch {
  derives.push('_headers : fichier illisible');
}

/* ── Attributs inline que la CSP bloque ───────────────────────
   style="…" (style-src-attr 'none') et on…="…" (script-src sans
   'unsafe-inline') seraient ignorés par le navigateur SANS RIEN CASSER de
   visible au premier coup d'œil. C'est arrivé : le repli d'image de
   videos.html, écrit en onerror=, n'a jamais fonctionné. */
const INLINE = /<[a-z][^<>]*?\s(style|on[a-z]+)\s*=\s*["'][^<>]*/gi;
/* recursive : assets/js/pages/ génère aussi du HTML */
const scripts = readdirSync(join(RACINE, 'assets/js'), { recursive: true })
  .filter((f) => f.endsWith('.js')).map((f) => 'assets/js/' + f);
const interdits = [];
for (const nom of [...pages, ...scripts, 'scripts/generate-pages.mjs']) {
  const texte = readFileSync(join(RACINE, nom), 'utf8');
  for (const m of texte.matchAll(INLINE)) {
    const ligne = texte.slice(0, m.index).split('\n').length;
    interdits.push(`${nom}:${ligne} : attribut ${m[1]}= → passer par une classe CSS ou addEventListener`);
  }
}
if (interdits.length) {
  console.error(`✗ ${interdits.length} attribut(s) inline que la CSP bloque :`);
  for (const i of interdits) console.error('   - ' + i);
  process.exit(1);
}

/* ── Verdict ──────────────────────────────────────────────── */
if (CHECK) {
  if (derives.length) {
    console.error('✗ CSP : ' + derives.length + ' fichier(s) ont dérivé de scripts/csp.mjs');
    for (const d of derives) console.error('   - ' + d);
    console.error('\n  Corriger avec :  node scripts/sync-csp.mjs');
    process.exit(1);
  }
  console.log(`✓ CSP : ${pages.length} pages + _headers conformes à scripts/csp.mjs, 0 attribut inline`);
} else {
  if (derives.length) {
    console.error('✗ ' + derives.length + ' problème(s) :');
    for (const d of derives) console.error('   - ' + d);
    process.exit(1);
  }
  console.log(ecrits.length
    ? `✓ CSP écrite dans ${ecrits.length} fichier(s) : ${ecrits.join(', ')}`
    : `✓ CSP : ${pages.length} pages + _headers déjà conformes`);
}
