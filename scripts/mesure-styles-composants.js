/* ══════════════════════════════════════════════════════════════════
   mesure-styles-composants.js — prouver qu'une refonte CSS ne change
   rien à ce que voit le visiteur
   ══════════════════════════════════════════════════════════════════

   À coller dans la console du navigateur, sur le site servi en local.
   Relève les styles CALCULÉS des composants partagés, page par page,
   et les garde dans localStorage. On relève AVANT la modification,
   puis APRÈS, et on compare : tout écart est signalé.

   Pourquoi les styles calculés et non une capture d'écran : une
   capture ne dit pas CE QUI a changé, et deux captures diffèrent pour
   un rien (police en cours de chargement, scrollbar). Ici on compare
   4 095 valeurs nommées, et un écart désigne la propriété fautive.

   ⚠️ Ce que cette sonde NE couvre PAS :
     - ce qui n'est pas dans PROPS (ombres portées fines, scrollbar-width…) ;
     - les états :hover, :focus et les animations ;
     - la géométrie réelle. Quand le MODÈLE de boîte change
       volontairement (passage en colonne au mobile), les styles
       calculés diffèrent forcément : il faut alors comparer les
       rectangles, comme cela a été fait pour nouveau.html.

   ── Mode d'emploi ────────────────────────────────────────────────
   1. AVANT de modifier le CSS, sur chaque page concernée :
          mesureComposants('avant')
   2. Modifier le CSS.
   3. Sur chaque page, puis une fois à la fin :
          mesureComposants('apres')
          mesureComposants.comparer()
   4. Pour recommencer :  mesureComposants.oublier()

   Relever aussi à 375 px (barre d'outils → mobile) : les règles
   @media ne se voient pas autrement.
   ══════════════════════════════════════════════════════════════════ */

(function (global) {
  'use strict';

  var PROPS = ('backgroundImage,backgroundColor,color,fontSize,fontFamily,fontWeight,fontStyle,' +
    'paddingTop,paddingBottom,paddingLeft,paddingRight,marginTop,marginBottom,display,alignItems,' +
    'justifyContent,flexWrap,flexDirection,flexShrink,gap,borderTopWidth,borderTopColor,borderTopStyle,' +
    'borderBottomWidth,borderBottomColor,borderBottomStyle,borderRadius,letterSpacing,lineHeight,' +
    'maxWidth,width,height,overflowX,overflowY,position,top,zIndex,textTransform,textDecorationLine,' +
    'whiteSpace,opacity,transitionProperty,transitionDuration,boxShadow,textAlign').split(',');

  var SELS = ['.media-hero', '.media-hero-inner', '.media-hero-eyebrow', '.media-hero-title',
    '.media-hero-sub', '.media-body', '.type-tabs', '.type-tabs-inner', '.type-tab', '.type-tab.active',
    '.yt-cta', '.yt-cta-left', '.yt-cta span', '.yt-cta strong', '.yt-cta-icon',
    '.lib-toolbar', '.lib-select', '#lib-search', '.book-card', '.book-cover', '.book-title', '.book-read-btn'];

  function cle(phase) {
    /* la largeur entre dans la clé : une mesure mobile ne doit jamais
       être comparée à une mesure desktop */
    return '__mc_' + phase + '_' + (window.innerWidth <= 480 ? 'm' : 'd') + '_' + location.pathname;
  }

  function mesureComposants(phase) {
    if (phase !== 'avant' && phase !== 'apres') {
      throw new Error("Phase attendue : 'avant' ou 'apres'");
    }
    var releve = {};
    SELS.forEach(function (s) {
      var el = document.querySelector(s);
      if (!el) return;              /* sélecteur absent de cette page : normal */
      var cs = getComputedStyle(el), r = {};
      PROPS.forEach(function (p) { r[p] = cs[p]; });
      releve[s] = r;
    });
    localStorage.setItem(cle(phase), JSON.stringify(releve));
    return location.pathname + ' @' + window.innerWidth + 'px : ' +
      Object.keys(releve).length + ' sélecteur(s) relevé(s) en « ' + phase + ' »';
  }

  mesureComposants.comparer = function () {
    var ecarts = [], compares = 0, pages = 0;
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('__mc_avant_') !== 0) return;
      pages++;
      var avant = JSON.parse(localStorage.getItem(k));
      var brut = localStorage.getItem(k.replace('__mc_avant_', '__mc_apres_'));
      if (!brut) { ecarts.push(k.slice(11) + ' : relevé « apres » MANQUANT'); return; }
      var apres = JSON.parse(brut), ou = k.slice(11);
      Object.keys(avant).forEach(function (s) {
        if (!apres[s]) { ecarts.push(ou + ' | ' + s + ' : a DISPARU'); return; }
        Object.keys(avant[s]).forEach(function (p) {
          compares++;
          if (avant[s][p] !== apres[s][p]) {
            ecarts.push(ou + ' | ' + s + ' | ' + p + ' : ' + avant[s][p] + '  →  ' + apres[s][p]);
          }
        });
      });
      Object.keys(apres).forEach(function (s) {
        if (!avant[s]) ecarts.push(ou + ' | ' + s + ' : est APPARU');
      });
    });
    return { pages: pages, valeursComparees: compares, ecarts: ecarts.length, detail: ecarts };
  };

  mesureComposants.oublier = function () {
    var n = 0;
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('__mc_') === 0) { localStorage.removeItem(k); n++; }
    });
    return n + ' relevé(s) effacé(s)';
  };

  global.mesureComposants = mesureComposants;
})(window);
