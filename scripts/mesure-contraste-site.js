/* ============================================================
   scripts/mesure-contraste-site.js — contraste du texte, tout le site

   Pour chaque texte visible, compare sa couleur au fond réellement peint
   dessous (WCAG 1.4.3 : 4,5:1, ou 3:1 pour un grand texte).

   USAGE (serveur local, console sur http://localhost:3000/robots.txt)
     const s = document.createElement('script');
     s.src = '/scripts/mesure-contraste-site.js'; document.head.append(s);
     await contraste.passer()

   MÉTHODE
   - Le fond vient de elementsFromPoint, pas des parents : l'en-tête est
     transparent et flotte au-dessus du bandeau, son parent ne dit rien.
   - Un dégradé linéaire est calculé à l'endroit du texte (3 points) ; un
     dégradé radial est jugé sur sa couleur la plus défavorable.

   LIMITES
   - Texte posé sur une image : compté dans `nonJuges`, à voir à l'œil.
     Couvertures de livres : mesure-contraste-couvertures.js.
   - Les calques ::before et ::after ne sont pas vus.
   - État au repos : ni survol, ni lecteur EPUB ouvert.
   ============================================================ */
window.contraste = (function () {
  var PAGES = ['index', '404', 'articles', 'audios', 'confidentialite', 'livres', 'louange',
    'nospartenaires', 'nouveau', 'podcasts', 'qui-sommes-nous', 'radio', 'videos',
    'livres/1101', 'articles/1', 'audios/audios_007_en-attendant-sa-bienheureuse-esperance-partie-2',
    'podcasts/podcasts_010_l-eau-de-vie', 'videos/la-vraie-vigne-partie-2'];

  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ── Couleurs ──────────────────────────────────────────────── */
  function lire(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null;
    var v = m[1].split(/[ ,/]+/).map(parseFloat); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
  }
  function poser(dessus, fond) {
    return [0, 1, 2].map(function (i) { return dessus[i] * dessus[3] + fond[i] * (1 - dessus[3]); }).concat(1);
  }
  function luminance(c) {
    var v = c.slice(0, 3).map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  function rapport(a, b) {
    var x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
  }

  /* ── Dégradés ──────────────────────────────────────────────── */
  function decouper(texte) {
    var res = [], prof = 0, mot = '';
    for (var c of texte) {
      if (c === '(') prof++; if (c === ')') prof--;
      if (c === ',' && !prof) { res.push(mot.trim()); mot = ''; } else mot += c;
    }
    return res.concat(mot.trim());
  }
  function angle(mot, r) {
    if (/deg$/.test(mot)) return parseFloat(mot) * Math.PI / 180;
    var x = /right/.test(mot) ? 1 : /left/.test(mot) ? -1 : 0, y = /top/.test(mot) ? 1 : /bottom/.test(mot) ? -1 : 0;
    /* « to bottom right » vise le coin : l'angle dépend des proportions. */
    return x && y ? Math.atan2(x * r.height, y * r.width) : Math.atan2(x, y);
  }
  /* Couleurs possibles d'une couche background-image au point (x, y). */
  function couche(img, r, x, y) {
    var args = decouper(img.slice(img.indexOf('(') + 1, -1));
    var a = Math.PI;
    if (!/rgba?\(/.test(args[0])) { if (/^linear/.test(img)) a = angle(args[0], r); args.shift(); }
    var arrets = args.map(function (s) { var p = /([\d.]+)%\s*$/.exec(s); return { c: lire(s), p: p ? p[1] / 100 : null }; });
    if (!/^linear/.test(img)) return arrets.map(function (s) { return s.c; });
    arrets[0].p = arrets[0].p === null ? 0 : arrets[0].p;
    var fin = arrets.length - 1; if (arrets[fin].p === null) arrets[fin].p = 1;
    for (var i = 1; i < fin; i++) if (arrets[i].p === null) {
      var j = i; while (arrets[j].p === null) j++;
      arrets[i].p = arrets[i - 1].p + (arrets[j].p - arrets[i - 1].p) / (j - i + 1);
    }
    var sx = Math.sin(a), sy = -Math.cos(a), l = Math.abs(r.width * sx) + Math.abs(r.height * sy);
    var t = ((x - r.left - r.width / 2) * sx + (y - r.top - r.height / 2) * sy) / l + .5;
    if (t <= arrets[0].p) return [arrets[0].c];
    for (var k = 1; k <= fin; k++) if (t <= arrets[k].p) {
      var u = arrets[k - 1], v = arrets[k], q = (t - u.p) / (v.p - u.p || 1), al = u.c[3] + (v.c[3] - u.c[3]) * q;
      return [[0, 1, 2].map(function (n) {   /* mélange prémultiplié, comme le navigateur */
        return al ? (u.c[n] * u.c[3] * (1 - q) + v.c[n] * v.c[3] * q) / al : 0;
      }).concat(al)];
    }
    return [arrets[fin].c];
  }

  /* Fonds possibles au point (x, y) sous l'élément. null : image. */
  function fonds(el, d, w, x, y) {
    var tas = d.elementsFromPoint(x, y), rang = tas.indexOf(el);
    if (rang < 0) return undefined;                     /* recouvert ou hors champ */
    var pile = [];
    boucle: for (var e of tas.slice(rang)) {
      if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(e.tagName)) return null;
      var s = w.getComputedStyle(e), r = e.getBoundingClientRect();
      if (s.backgroundImage !== 'none') for (var img of decouper(s.backgroundImage)) {
        if (!/gradient/.test(img)) return null;
        var c = couche(img, r, x, y); pile.push(c);
        if (c.every(function (t) { return t[3] === 1; })) break boucle;
      }
      var u = lire(s.backgroundColor);
      if (u && u[3] > 0) { pile.push([u]); if (u[3] === 1) break; }
    }
    return pile.reverse().reduce(function (res, choix) {
      return [].concat.apply([], res.map(function (f) { return choix.map(function (c) { return poser(c, f); }); })).slice(0, 64);
    }, [[255, 255, 255, 1]]);
  }
  /* Opacité héritée : elle affaiblit le texte sans changer `color`. */
  function opacite(el, w) { var o = 1; for (; el; el = el.parentElement) o *= +w.getComputedStyle(el).opacity; return o; }

  async function page(p, largeur) {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:0;top:0;border:0;height:900px;width:' + largeur + 'px';
    f.src = '/' + p + '.html';
    await new Promise(function (r) { f.onload = r; document.body.append(f); });
    await attendre(1800);
    var d = f.contentDocument, w = f.contentWindow, res = { textes: 0, nonJuges: {}, defauts: {} };
    /* elementsFromPoint ignore ce qui a pointer-events: none. */
    var st = d.createElement('style');
    st.textContent = '*{pointer-events:auto!important;scroll-behavior:auto!important;transition:none!important}'; d.head.append(st);
    d.querySelectorAll('[data-animate]').forEach(function (e) { e.classList.add('visible'); });
    d.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) { a.cancel(); } });
    await attendre(300);

    function juger(el, texte) {
      var plage = d.createRange(); plage.selectNodeContents(texte);
      var r = [].filter.call(plage.getClientRects(), function (q) { return q.width > 1 && q.height > 1; })[0];
      if (!r) return;
      if (r.top < 90 || r.bottom > 880) {
        if (!el.closest('.site-header')) { el.scrollIntoView({ block: 'center' }); r = plage.getClientRects()[0]; }
      }
      var s = w.getComputedStyle(el), c = lire(s.color), y = r.top + r.height / 2, pire = 99, image = false;
      var cle = el.tagName.toLowerCase() + '.' + String(el.className).split(' ').join('.') + ' < ' + String(el.parentElement.className).split(' ')[0];
      [r.left + 2, r.left + r.width / 2, r.right - 2].forEach(function (x) {
        var F = fonds(el, d, w, x, y);
        if (F === null) image = true;
        if (F) F.forEach(function (b) { pire = Math.min(pire, rapport(poser([c[0], c[1], c[2], c[3] * op], b), b)); });
      });
      res.textes++;
      if (image || pire === 99) { res.nonJuges[(image ? 'image : ' : 'recouvert : ') + cle] = p + '@' + largeur; return; }
      var px = parseFloat(s.fontSize), grand = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
      if (pire >= (grand ? 3 : 4.5)) return;
      var o = res.defauts[cle] = res.defauts[cle] || { page: p + '@' + largeur, n: 0, rapport: 99, couleur: s.color, texte: texte.data.trim().slice(0, 30) };
      o.n++; o.rapport = Math.min(o.rapport, Math.round(pire * 100) / 100);
    }
    var op, noeuds = [], it = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) noeuds.push(it.currentNode);
    noeuds.forEach(function (t) {
      var el = t.parentElement;
      if (!t.data.trim() || el.closest('script,style,noscript,svg,[hidden],[aria-hidden="true"],.sr-only')) return;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
      op = opacite(el, w); juger(el, t);
    });
    f.remove();
    return res;
  }
  return {
    passer: async function (pages) {
      var total = { textes: 0, nonJuges: {}, defauts: {} };
      for (var l of [1280, 375]) for (var p of pages || PAGES) {
        var r = await page(p, l); total.textes += r.textes;
        Object.assign(total.nonJuges, r.nonJuges);
        for (var k in r.defauts) {
          var d = total.defauts[k];
          if (!d) total.defauts[k] = r.defauts[k]; else { d.n += r.defauts[k].n; d.rapport = Math.min(d.rapport, r.defauts[k].rapport); }
        }
      }
      return total;
    }
  };
})();
