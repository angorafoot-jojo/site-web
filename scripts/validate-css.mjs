#!/usr/bin/env node
/**
 * scripts/validate-css.mjs
 * Repère dans assets/css/ ce que le navigateur ignore en silence.
 *
 *   erreur        variable var(--x) définie nulle part (la couleur n'apparaît pas)
 *   erreur        @keyframes ou fichier url() introuvable
 *   avertissement classe qu'aucune page ni aucun script ne mentionne
 *
 * Usage : node scripts/validate-css.mjs
 * Sortie : 0 si aucune erreur, 1 sinon.
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tous = (dossier, ext) => fs.readdirSync(path.join(ROOT, dossier), { recursive: true })
  .map(f => path.join(dossier, f)).filter(f => f.endsWith(ext)).sort();
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const css     = tous('assets/css', '.css').map(f => ({ f, texte: lire(f).replace(/\/\*[\s\S]*?\*\//g, '') }));
const scripts = tous('assets/js', '.js').map(lire).join('\n');
const pages   = [...fs.readdirSync(ROOT).filter(f => f.endsWith('.html')),
  ...['livres', 'articles', 'videos', 'audios', 'podcasts'].flatMap(d => tous(d, '.html'))].map(lire).join('\n');
const complet = css.map(c => c.texte).join('\n');

const erreurs = [], avertissements = [];
const trouver = (texte, motif) => new Set([...texte.matchAll(motif)].map(m => m[1]));

/* Une variable peut aussi être posée par un script (setProperty). */
const variables = new Set([...trouver(complet, /(--[\w-]+)\s*:/g), ...trouver(scripts, /setProperty\(\s*['"](--[\w-]+)/g)]);
const images    = trouver(complet, /@keyframes\s+([\w-]+)/g);
/* Mots des pages et des scripts, plus les préfixes de classes assemblées :
   'gc-' + n dans un script couvre .gc-1, .gc-2… */
const mots      = new Set(`${pages}\n${scripts}`.match(/[A-Za-z][\w-]*/g));
const prefixes  = [...trouver(scripts, /\b([a-z][\w-]*-)['"`]\s*\+/g)];

for (const { f, texte } of css) {
  for (const v of trouver(texte, /var\(\s*(--[\w-]+)/g)) {
    if (!variables.has(v)) erreurs.push(`${f} : ${v} n'est définie nulle part`);
  }
  for (const [, valeur] of texte.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g)) {
    const nom = valeur.trim().match(/^[a-z][\w-]*/i)?.[0];
    if (nom && nom !== 'none' && !images.has(nom)) erreurs.push(`${f} : @keyframes ${nom} introuvable`);
  }
  /* Guillemets compris, sinon un url(#…) interne à une image data: passe pour un fichier. */
  for (const [, a, b, c] of texte.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")]+))/g)) {
    const cible = a ?? b ?? c;
    if (/^(data:|https?:|#)/.test(cible)) continue;
    if (!fs.existsSync(path.join(ROOT, path.dirname(f), cible.split(/[?#]/)[0]))) erreurs.push(`${f} : fichier introuvable ${cible}`);
  }
  const selecteurs = [...texte.matchAll(/([^{};]+)\{/g)].map(m => m[1]).filter(s => !s.trim().startsWith('@')).join(' ');
  for (const c of trouver(selecteurs, /\.([A-Za-z_][\w-]*)/g)) {
    if (!mots.has(c) && !prefixes.some(p => c.startsWith(p))) avertissements.push(`${f} : .${c} ne sert nulle part`);
  }
}

if (avertissements.length) console.warn(avertissements.map(a => `⚠ ${a}`).join('\n'));
if (erreurs.length) {
  console.error(erreurs.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${css.length} fichiers CSS : ${variables.size} variables, toutes les lectures définies`);
