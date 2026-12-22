#!/usr/bin/env node
/* ============================================================
   scripts/asset-version.mjs — empreinte de contenu des assets

   Remplace la convention manuelle d'étiquettes `?v=covers-1`,
   `?v=a11y-1`… qui demandait de penser à incrémenter à la main et
   n'était, de fait, appliquée qu'au CSS : au 21/12/2026, 52 des 52
   références `<script src>` des pages racine n'avaient aucune version,
   et les 227 pages générées n'en avaient aucune non plus (681 liens).

   Ici la version EST le contenu : 8 caractères du sha256 du fichier.
   Elle change donc exactement quand le fichier change, jamais sinon,
   et personne n'a plus rien à incrémenter.

   Utilisé par scripts/sync-assets.mjs (pages racine) et par
   scripts/generate-pages.mjs (pages de détail).
   ============================================================ */

import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

const cache = new Map();

/** 8 hex du sha256 du contenu, ou null si le fichier n'existe pas. */
export function empreinte(cheminRelatif) {
  if (cache.has(cheminRelatif)) return cache.get(cheminRelatif);
  const abs = join(RACINE, cheminRelatif);
  let v = null;
  if (existsSync(abs)) {
    v = createHash('sha256').update(readFileSync(abs)).digest('hex').slice(0, 8);
  }
  cache.set(cheminRelatif, v);
  return v;
}

/** Vide le cache : à appeler après avoir modifié un asset dans la même exécution. */
export function oublierEmpreintes() { cache.clear(); }

/* src="assets/x.js"  href="assets/css/y.css"  avec ou sans ?v= déjà posé.
   Les pages générées utilisent <base href="../">, donc des chemins sans ../ ;
   le préfixe reste toléré par prudence. Images et polices ne sont pas
   versionnées : leurs noms sont stables et elles ne portent pas de logique. */
const REF = /(\s(?:src|href)=")((?:\.\.\/)*assets\/[^"?]+\.(?:css|js))(\?v=[^"]*)?(")/g;

/**
 * Pose `?v=<empreinte>` sur chaque référence locale .css / .js.
 * @param {string} html
 * @param {{inconnus?: string[]}} [opts] collecte les fichiers référencés mais absents
 */
/* Un script local chargé DEPUIS du JS : `em.src = 'assets/js/error-monitor.js'`
   dans nav.js. Les balises du HTML ne le couvrent pas, et c'était le seul
   asset qui restait sans version après le passage sur les pages. */
const REF_JS = /(\.src\s*=\s*')((?:\.\.\/)*assets\/[^'?]+\.(?:css|js))(\?v=[^']*)?(')/g;

/**
 * Pose la version sur les assets locaux référencés À L'INTÉRIEUR d'un fichier JS.
 * À appliquer AVANT de versionner le HTML : cela change l'empreinte du JS lui-même.
 */
export function versionnerDansJS(source, opts = {}) {
  return source.replace(REF_JS, (tout, avant, chemin, _ancienne, apres) => {
    const relatif = chemin.replace(/^(\.\.\/)+/, '');
    const v = empreinte(relatif);
    if (!v) { opts.inconnus?.push(relatif); return tout; }
    return `${avant}${chemin}?v=${v}${apres}`;
  });
}

export function versionnerAssets(html, opts = {}) {
  return html.replace(REF, (tout, avant, chemin, _ancienne, apres) => {
    const relatif = chemin.replace(/^(\.\.\/)+/, '');
    const v = empreinte(relatif);
    if (!v) { opts.inconnus?.push(relatif); return tout; }
    return `${avant}${chemin}?v=${v}${apres}`;
  });
}
