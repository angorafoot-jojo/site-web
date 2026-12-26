/* ============================================================
   scripts/csp.mjs — SOURCE UNIQUE de la politique de sécurité

   POURQUOI CE FICHIER
   La CSP doit être présente en clair dans chaque page HTML : une
   balise <meta> est lue par l'analyseur, donc elle ne peut pas être
   factorisée à l'exécution. Sans précaution, cela ferait 15 copies à
   maintenir à la main (13 pages + le gabarit des pages générées +
   `_headers`).

   Ce projet a déjà payé cette duplication : le motif `*.ingest.sentry.io`
   vivait dans `nav.js` ET dans `_headers`, et il était faux dans les deux
   — tous les envois Sentry ont été bloqués pendant des mois pendant que
   la console affichait « Sentry initialisé ».

   Donc : la politique est écrite ICI, une fois. `scripts/sync-csp.mjs`
   la recopie dans les pages, et la CI refuse une page qui a dérivé.
   On ne modifie JAMAIS la balise à la main dans une page.

   POUR MODIFIER LA POLITIQUE
     1. éditer DIRECTIVES ci-dessous
     2. node scripts/sync-csp.mjs
     3. vérifier la console du navigateur sur une page réelle
     ============================================================ */

/* Chaque entrée : [directive, valeurs...]. Une directive sans valeur
   (upgrade-insecure-requests) s'écrit avec un tableau vide. */
export const DIRECTIVES = [
  ['default-src', "'self'"],
  ['script-src',  "'self'", 'cdn.jsdelivr.net', 'browser.sentry-cdn.com'],
  /* 'unsafe-inline' est ici pour epub.js, et pour lui seul : il crée des
     balises <style> dans l'iframe de chaque chapitre, et cette iframe
     (srcdoc) hérite de la CSP de la page. Testé le 21/12/2026 : sans lui,
     le lecteur affiche « Aperçu non disponible » sur les 73 titres.
     Ne pas le retirer sans rouvrir un livre. */
  ['style-src',   "'self'", "'unsafe-inline'"],
  /* Les attributs style="…", eux, sont interdits : le site n'en contient plus
     (M5 de l'audit) et sync-csp.mjs --check refuse qu'il en revienne.
     Ne concerne pas `element.style.x = …` en JavaScript, qui reste permis. */
  ['style-src-attr', "'none'"],
  /* Polices auto-hébergées depuis le 21/12/2026 (assets/fonts/) : plus aucun
     hôte Google n'est nécessaire, ni pour la feuille ni pour les fichiers. */
  ['font-src',    "'self'"],
  /* blob: — les images contenues dans les EPUB sont servies par epub.js
     sous forme d'URL blob:. Sans cela, couvertures et illustrations des
     livres sont bloquées (I1 de l'audit). */
  ['img-src',     "'self'", 'data:', 'blob:', 'img.youtube.com'],
  ['frame-src',   'www.youtube.com', 'www.youtube-nocookie.com', 'drive.google.com'],
  ['media-src',   "'self'", 'f005.backblazeb2.com', 'parole-prophetique-fm.levangileduroyaume.com'],
  /* *.sentry.io et NON *.ingest.sentry.io : l'hôte réel du DSN est
     o<id>.ingest.us.sentry.io — le label « us » s'intercale, et le motif
     plus étroit ne correspond pas. Ne pas resserrer sans vérifier la
     console sur une page réelle. */
  ['connect-src', "'self'", 'parole-prophetique-fm.levangileduroyaume.com', 'api.rss2json.com', '*.sentry.io'],
  ['object-src',  "'none'"],
  ['base-uri',    "'self'"],
  ['form-action', "'none'"],
  ['upgrade-insecure-requests'],
];

/** La politique, en une ligne. */
export const POLITIQUE = DIRECTIVES.map((d) => d.join(' ')).join('; ');

/** La balise <meta>, telle qu'elle doit apparaître dans les pages. */
export const META =
  '<meta http-equiv="Content-Security-Policy" content="' + POLITIQUE + '">';

/* Repère stable pour retrouver la balise dans un fichier, quel que soit
   son contenu. */
export const MARQUEUR = '<meta http-equiv="Content-Security-Policy"';
