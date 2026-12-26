# Audit technique — site web (hors Radio)

**Date :** 28 novembre 2026
**Périmètre :** `*.html`, `articles/`, `audios/`, `livres/`, `podcasts/`, `videos/`, `assets/`, `scripts/`, `.github/workflows/ci.yml`, `sitemap.xml`, `robots.txt`, `_headers`.
**Hors périmètre :** `Radio/` et les workflows `radio-*.yml` (demande explicite).
**Méthode :** lecture du dépôt + exécution des validateurs + **vérification en navigateur réel** (serveur local `npx serve`, Chromium, viewports 1440×900 et 375×812). Chaque chiffre ci-dessous est accompagné de sa commande ou de sa manipulation.

---

## 0. Ce qui va bien — à ne pas casser

Vérifié, pas supposé :

| Point | Preuve |
|---|---|
| Données JSON valides | `node scripts/validate-data.mjs` → **SUCCÈS, 353 contrôles OK** |
| Liens internes | `node scripts/validate-links.mjs` → **SUCCÈS, 114 liens, 0 cassé** |
| `sitemap.xml` exact | 245 URL, **245 résolvent vers un fichier réel**, 0 URL morte ; seule `404.html` est absente (correct) |
| SEO de base complet | 239 pages ont `<title>`, `description`, `canonical`, `og:image`, `twitter:card`, un seul `<h1>`, `schema.org` |
| Aucun handler inline dans le HTML | `grep -rE 'on(click|change|keydown|keyup|load|error|submit)=' --include='*.html' .` → **0** |
| `rel="noopener noreferrer"` | 0 `target="_blank"` sans `rel` (HTML **et** JS) |
| `escapeHtml()` appliqué | Les insertions `innerHTML` porteuses de données JSON passent toutes par `esc()` |
| Responsive mobile | 375×812 : `scrollWidth === clientWidth`, aucun débordement horizontal |
| `prefers-reduced-motion` | Pris en charge (`style.css:1394`) |
| Lecteur EPUB fonctionnel | Ouverture de `#lire-1818` et `#lire-1085` : texte rendu, barre d'outils, Escape, piège de focus |
| Flux RSS à jour | `podcast.xml` : 23 `<item>` = 23 entrées dans `podcasts.json` |

---

## 🔴 Bloquants

### B1 — La CSP bloque Sentry : le monitoring ne remonte **rien** — ✅ CORRIGÉ le 28/11/2026

Le `connect-src` autorise `*.ingest.sentry.io`, mais l'hôte réel du DSN est
`o4511532792872960.ingest.**us**.sentry.io`. Le motif ne correspond pas.

Console, sur **chaque page** du site :

```
Connecting to 'https://o4511532792872960.ingest.us.sentry.io/api/.../envelope/'
violates the following Content Security Policy directive:
"connect-src 'self' ... *.ingest.sentry.io". The action has been blocked.
```

Juste avant, la console affiche `[EduRoyaume] Sentry initialisé`. **C'est un faux positif
exactement du même type que le healthcheck radio de juillet** : le SDK se charge, s'annonce
initialisé, et aucun événement ne part. Tout ce que `error-monitor.js` capture est perdu.

- **Où :** `assets/js/nav.js:223`
- **Correctif appliqué :** `*.ingest.sentry.io` → `*.sentry.io` dans `assets/js/nav.js` **et** `_headers`, plus un commentaire dans `nav.js` expliquant pourquoi le motif plus étroit est un piège
- **Vérifié en navigateur (local) :**

  | Mesure | Avant | Après |
  |---|---|---|
  | Erreurs console, `index.html` | 2 | **0** |
  | Erreurs console, `audios.html` | 2 | **0** |
  | Évènement `securitypolicyviolation` sur l'hôte d'ingestion | oui | **aucun** |
  | `POST` vers l'hôte d'ingestion | « The action has been blocked » | **HTTP 401** (réponse réelle de Sentry ; 401 car l'en-tête d'auth n'est pas fourni par ce test manuel) |

- **Reste à faire :** confirmer en production — provoquer une erreur réelle sur le site live et vérifier qu'elle apparaît dans Sentry. Sur `localhost`, `error-monitor.js:160` renvoie `null` dans `beforeSend`, donc aucune erreur applicative n'est envoyée depuis le poste de développement : le test local prouve que **le chemin réseau est ouvert**, pas que la chaîne complète fonctionne

### B2 — « Lire en ligne » est mort sur 73 pages de détail — ✅ CORRIGÉ le 29/11/2026

Les pages générées pointent vers `livres.html#livre-<ID>` et `articles.html#article-<ID>` ;
`book-catalogue.js` n'écoute que `#lire-<ID>`.

Reproduit en navigateur :

| URL | `#reader-overlay` | Résultat |
|---|---|---|
| `livres.html#livre-1818` | `class=""`, `opacity:0`, `pointer-events:none`, `scrollY:0` | **lecteur fermé**, atterrissage en haut de la bibliothèque, aucun repère sur le livre demandé |
| `livres.html#lire-1818` | `class="open"`, `display:flex` | lecteur ouvert, livre chargé |

Aucun élément `#livre-1818` n'existe dans la page : le navigateur ne défile nulle part.

- **Où :** `scripts/generate-pages.mjs:143` et `:262` (émission) vs `assets/js/book-catalogue.js:226` (réception)
- **Portée :** 57 livres + 16 articles = **73 pages**, dont c'est l'action principale
- **Correctif appliqué :** `generate-pages.mjs` émet désormais `#lire-${id}` pour les deux types ; `book-catalogue.js` accepte `#lire-`, `#livre-` et `#article-`, pour que les liens déjà partagés ou indexés continuent de fonctionner. 162 pages régénérées.
- **Vérifié en navigateur (local), les quatre cas :**

  | Parcours | Résultat |
  |---|---|
  | `livres/1818.html` → clic « Lire en ligne » | lecteur ouvert sur « Évangile en cinq couleurs », contenu rendu |
  | `articles/1.html` → clic « Lire en ligne » | lecteur ouvert sur « Confession de la Parole de foi et de liberté », contenu rendu |
  | `livres.html#livre-1085` (ancienne ancre) | lecteur ouvert — rétrocompatibilité confirmée |
  | `articles.html#article-3` (ancienne ancre) | lecteur ouvert — rétrocompatibilité confirmée |

- **Note :** `validate-links.mjs` ne voit toujours pas ce type de bug — il ne contrôle que les 13 pages racine et ignore les ancres. Une règle « toute ancre `*.html#…` émise doit être reconnue par un gestionnaire » éviterait la récidive

### B3 — La CI publiait tout le dépôt, `Radio/` et documents internes compris  ✅ CORRIGÉ le 30/11/2026

`ci.yml` faisait `upload-pages-artifact` avec `path: '.'`. Étaient donc servis publiquement :

```
git ls-files -z | xargs -0 du -ch | tail -1     →  72 Mo
git ls-files 'Radio/logs/*' | wc -l             →  375 fichiers de log (17 Mo)
```

Accessibles à l'URL publique, et crawlables (`robots.txt` = `Allow: /`) :

- `/Radio/logs/diffusion_*.log` — 375 journaux d'exploitation
- `/Radio/README.md` — documente que le déclencheur repose sur un **PAT GitHub fine-grained `Actions: Read and write`** stocké chez cron-job.org, avec l'endpoint `POST /repos/angorafoot-jojo/site-web/actions/workflows/<fichier>.yml/dispatches` et le format exact de la requête
- `/CLAUDE.md`, `/AGENTS.md`, `/DEPLOYMENT.md`, `/ARCHITECTURE.md`, `/tasks.json`

Aucun secret en clair — vérifié. Mais c'est la carte complète de la surface d'attaque de
l'automatisation radio, publiée à côté du site. Et 26 Mo de `Radio/` déployés à chaque push
n'ont rien à faire sur un site de lecture.

#### Le correctif : une liste blanche, pas une liste d'exclusions

Deux étapes ajoutées au job `deploy`, avant l'upload, et `path: '_site'`.

Le choix de la **liste blanche** est délibéré. Avec une liste d'exclusions (`rsync --exclude`),
tout nouveau document interne — un prochain audit, une note d'architecture — serait publié par
oubli : le défaut par défaut serait « publier ». Ici le défaut est « ne pas publier », et il
faut une ligne explicite pour qu'un fichier sorte.

Ce choix a un coût symétrique : une nouvelle page à la racine serait oubliée. C'est pourquoi la
seconde étape teste **les deux risques opposés** :

1. **fuite** — aucun `*.md`, `*.py`, `tasks.json`, `.gitignore`, ni dossier `Radio/`, `scripts/`,
   `.github/`, `.claude/` ne doit se trouver dans `_site` ;
2. **page manquante** — toute URL de `sitemap.xml` doit correspondre à un fichier présent.
   Le sitemap est le bon juge : il est généré depuis les données et liste exactement ce que le
   site promet à Google.

#### Vérifié, en exécutant les étapes du YAML telles quelles

Les deux scripts ont été extraits du workflow et lancés localement, puis `_site` a été servi.

État sain : **373 fichiers, 46 Mo, 0 fuite, 0 page manquante** (contre 72 Mo auparavant —
les 26 Mo de `Radio/` ont disparu).

Les trois cas d'échec ont été provoqués, pour vérifier que le garde-fou se déclenche vraiment :

| Cas provoqué | Résultat |
|---|---|
| `cp CLAUDE.md _site/` | ✗ `Des fichiers internes allaient être publiés : _site/CLAUDE.md`, code 1 |
| `mkdir _site/Radio` | ✗ `_site/Radio ne doit pas être publié`, code 1 |
| page du sitemap retirée | ✗ `livres/1818.html est dans sitemap.xml mais absent de _site/`, code 1 |

Puis `_site` servi sur un port local :

- **200** sur les 13 pages racine, les pages générées (livres, audios, articles), `assets/css`,
  `assets/js`, `assets/data`, les **57 EPUB**, `podcast.xml`, `sitemap.xml`, `robots.txt`, `CNAME`
- **404** sur `/CLAUDE.md`, `/AGENTS.md`, `/ARCHITECTURE.md`, `/DEPLOYMENT.md`, `/README.md`,
  `/CONTENT_GUIDE.md`, `/tasks.json`, `/Radio/README.md`, `/Radio/logs/diffusion_2026-11-28.log`,
  `/scripts/generate-pages.mjs`, `/.github/workflows/ci.yml`, `/build_articles_epub2.py`,
  `/AUDIT_SITE_2026-11-28.md`
- **le lecteur EPUB s'ouvre et rend le texte** depuis le site préparé (livre 1818, `assets/books/1818.epub` en 200), ancre `#lire-1818` du correctif B2 comprise

Les deux seules erreurs console restantes sont les constats déjà connus et hors périmètre :
l'image `blob:` bloquée par `img-src` (I1) et le 404 de `clean.css` (M4). **Ni l'un ni l'autre
n'est une régression de la liste blanche** : `clean.css` n'a jamais existé dans le dépôt
(`git ls-files` le confirme) — il est présent *à l'intérieur* de l'EPUB (751 octets), mais
epub.js le résout depuis la racine du site au lieu du chemin interne de l'archive. C'est une
précision utile pour M4 : le fichier n'est pas manquant, c'est la résolution de chemin qui est
fautive.

`_site/` a été ajouté à `.gitignore` et supprimé en local : la CI le reconstruit à chaque
déploiement.

- **Reste à faire :** rien pour B3. ⚠️ En revanche, **toute nouvelle page à la racine doit être ajoutée à la liste** de l'étape « Préparer le site à publier » — l'étape de vérification refusera le déploiement sinon, avec le nom du fichier manquant

---

## 🟠 Important

### I1 — La CSP bloque le repli d'image et les images des EPUB

**Sur `videos.html` : 89 erreurs console** (onglet neuf, mesuré isolément, 30/11/2026).
C'était **97** au premier relevé, et les 8 de différence se décomposent exactement :

```
97   relevé initial (28/11)
 -2  violations CSP de Sentry, supprimées par le correctif B1
 -6  vignettes en double, supprimées par le correctif M6
= 89
```

Mesuré dans le DOM : **89 `img[onerror]`, 89 `img` au total, 89 erreurs** — une par image,
et plus aucune autre erreur sur cette page. Le compte suit donc exactement le nombre de
vignettes : c'est une **cause unique**, pas un bouquet de problèmes.

`video-renderer.js:54` génère pour chaque vignette un attribut `onerror="…"`. La CSP
interdit les handlers inline :

```
Executing inline event handler violates ... 'script-src 'self' cdn.jsdelivr.net browser.sentry-cdn.com'
```

Donc : code mort (le repli « Image non disponible » ne s'exécutera jamais), console saturée,
et violation du §4 de CLAUDE.md — `onerror=` est interdit, le fait qu'il soit produit par JS
plutôt qu'écrit dans le HTML n'y change rien.

Par ailleurs, `img-src 'self' data: img.youtube.com` n'autorise pas `blob:`. À l'ouverture
d'un livre :

```
Loading the image 'blob:http://localhost:3000/...' violates ... "img-src 'self' data: img.youtube.com"
```

Les images contenues dans les EPUB (couvertures, illustrations) sont bloquées.

- **Correctif :** remplacer l'attribut `onerror` par un `addEventListener('error', …)` posé après insertion ; ajouter `blob:` à `img-src`

### I2 — La CSP est injectée par JavaScript : elle arrive trop tard et perd ses directives clés

`nav.js:215-231` construit la balise `<meta http-equiv="Content-Security-Policy">` et l'insère
dans `<head>` **depuis un script placé en tête de `<body>`**. Conséquences :

1. Tout ce qui est référencé dans `<head>` (CSS, favicons, `@import` Google Fonts) est déjà demandé avant que la politique existe.
2. `frame-ancestors`, `sandbox` et `report-uri` sont **ignorés** quand la CSP passe par `<meta>` — c'est dans la spécification. Il n'y a donc aucune protection anti-iframe, et `X-Frame-Options` de `_headers` **n'est pas lu par GitHub Pages** (le fichier le dit lui-même). Le site est encadrable.
3. Une politique dépendante de l'exécution de JS n'est plus une politique.

- **Correctif :** écrire la balise `<meta>` CSP en **premier enfant de `<head>`** dans les 13 pages racine et dans le gabarit de `generate-pages.mjs`, et la retirer de `nav.js`. `frame-ancestors` restera inopérant tant qu'on est sur GitHub Pages — c'est un argument de plus pour Cloudflare Pages, où `_headers` est lu

### I3 — Navigation clavier cassée dans l'en-tête : 5 liens inatteignables

Les menus déroulants n'ouvrent que sur `:hover` (`style.css:317`). Aucune règle `:focus-within`
dans tout le CSS (0 occurrence). Les sous-menus sont en `visibility: hidden`, donc hors de
l'ordre de tabulation.

Relevé en navigateur à 1440 px :

```
focusables visibles  : Logo, Accueil, Nouveau, Écouter, Regarder, Lire, Louange, Live
focusables CACHÉS    : Radio en direct, Podcasts bibliques, Messages audio,
                       Articles & Méditations, Livres
```

Un utilisateur au clavier ne peut pas atteindre ces 5 destinations depuis l'en-tête. Le pied de
page les propose, donc le contenu reste accessible — mais le composant de navigation est
inutilisable au clavier. CLAUDE.md §8 : « Une tâche n'est pas terminée si navigation clavier cassée. »

- **Correctif :** ajouter `.nav-item:focus-within .dropdown { opacity:1; visibility:visible; transform:… }`, puis fermer sur Escape

### I4 — `aria-expanded` ment au lecteur d'écran

`nav.js:132` pose `aria-expanded="false"` en dur sur le bouton hamburger. `main.js:17-21`
bascule les classes mais ne touche jamais l'attribut.

Mesuré :

```
avant clic    : aria-expanded = "false"
après clic    : aria-expanded = "false"   ← menu réellement ouvert
menu_a_ouvert : true
```

Échec WCAG 4.1.2. Le `aria-label="Ouvrir le menu"` reste lui aussi figé.

- **Correctif :** dans `main.js`, `hamburger.setAttribute('aria-expanded', open)` et ajuster le libellé

### I5 — Le focus clavier est invisible sur plusieurs contrôles

- **0 règle `:focus-visible`** dans tout le CSS
- **9 déclarations `outline: none`**, dont sur des éléments focusables : `.radio-vol` (`pages/index.css:260`), `.radio-vol-range` (`pages/radio.css:186`), `.pb-vol-slider` (`media-player.css:234`), `.newsletter-input` (`style.css:1147`)
- Les 11 règles `:focus` existantes ne changent qu'une `border-color` — souvent sous le ratio 3:1 exigé pour un indicateur de focus (WCAG 1.4.11)

Les liens et boutons s'en sortent grâce à l'anneau par défaut du navigateur, mais les curseurs
de volume n'ont **aucun** indicateur.

- **Correctif :** une règle globale `:focus-visible { outline: 2px solid var(--gold-light); outline-offset: 2px; }` et suppression des `outline:none` sur éléments focusables

### I6 — Le cache-busting n'est appliqué ni au JS, ni aux pages générées

La convention est déclarée « IMPORTANT » dans CLAUDE.md. Son état réel :

```
liens assets versionnés (?v=)      : 28     ← uniquement du CSS
liens assets NON versionnés        : 53     ← la totalité des <script src>
?v= dans les 226 pages générées    : 0
```

De plus `livres.html` charge `style.css` **sans** version alors que `pages/livres.css` en a une.

Un correctif JavaScript peut donc être servi périmé ~10 min par GitHub Pages, et bien plus
longtemps par le cache navigateur. Le dernier commit touchant `assets/js/` est `c5679a4`
(04/07) — la version `contrast-aa-2`, elle, date de `7b649ec`.

- **Correctif :** versionner aussi les `<script src>`, ajouter `?v=` dans le gabarit de `generate-pages.mjs`, corriger `livres.html`. Mieux : un petit script de build qui propage une version unique (rejoint T31)

### I7 — Aucun SRI, nulle part

```
grep -rn 'integrity=' --include='*.html' --include='*.js' .   →  0
```

Trois scripts tiers sont exécutés sans contrôle d'intégrité :

- `cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js` (`epub-reader.js:17`)
- `cdn.jsdelivr.net/npm/epubjs@0.3.93/dist/epub.min.js` (`epub-reader.js:21`)
- `browser.sentry-cdn.com/8.45.1/bundle.min.js` (`error-monitor.js:135`)

CLAUDE.md §19 affirme « epub.js 0.3.93 + JSZip 3.10.1 (jsDelivr, **SRI**) ». **C'est faux.**
Le §9 ne le présente que comme « recommandé », mais le §19 le présente comme acquis.

- **Correctif :** ajouter `integrity="sha384-…"` sur les trois chargements, et corriger le §19

---

## 🟡 Moyen

### M1 — 226 pages de détail au contenu squelettique — ✅ CORRIGÉ le 22/12/2026

> Le défaut était plus grave que décrit ici : la mise en page elle-même était cassée (titre à 1,08:1, menu mobile inerte). Détail dans `CLAUDE.md` §18.

Chaque page générée contient : un fil d'Ariane, un `<h1>`, un tag, deux boutons, un lien retour.
Aucun texte, résumé, date ni auteur. La `description` est un gabarit :
`Lire "<titre>" — <tag> sur L'Évangile du Royaume.`

226 pages quasi identiques déclarées au sitemap, c'est le profil « contenu pauvre » que Google
déclasse, et du budget de crawl dépensé pour rien. À quoi s'ajoute B2 : leur seule action utile
ne fonctionne pas.

Également relevé : `og:type` vaut `website` sur des pages `Book` / `VideoObject` (devrait être
`book` / `video.other` / `article`), et **10 titres sont dupliqués** entre `audios/` et
`videos/` (même message publié sous deux formats) — sans `canonical` croisé pour départager.

- **Correctif :** injecter un extrait réel (1er paragraphe de l'EPUB, description YouTube, durée, date) ; `canonical` croisé ou `noindex` sur le doublon le moins pertinent

### M2 — Duplication CSS bien plus large que les `.type-tabs` documentés

CLAUDE.md annonce « composant `.type-tabs` dupliqué dans 3 CSS ». Mesure réelle :

```
Sélecteurs de classe présents dans ≥2 fichiers de assets/css/pages/ : 64 / 277
```

| Famille | Fichiers | Détail |
|---|---|---|
| `.media-hero*` | **7** | articles, audios, louange, nospartenaires, nouveau, podcasts, videos |
| `.type-tabs*` | **5** (pas 3) | articles, audios, podcasts, radio, videos — 38 lignes |
| `.media-body` | 5 | — |
| `.yt-cta*` | 4 | — |
| `.lib-*`, `.book-*`, `.gc-*` | 2 | `articles.css` et `livres.css` : **188 lignes strictement identiques, soit 56 %** du plus petit des deux |

Violation du §12 (« copier plus de 20 lignes est interdit »).

- **Correctif :** extraire `assets/css/components/` — `media-hero.css`, `type-tabs.css`, `yt-cta.css`, `library.css` — et vider les fichiers de page. C'est la même opération que le découpage de `style.css` déjà planifié : à faire d'un seul tenant

### M3 — Google Fonts chargé par `@import` : chaîne de requêtes sérialisée

`style.css:7` :

```css
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:…&family=Outfit:…&display=swap');
```

Les polices se chargent bien (vérifié : 9 fontes actives, Playfair rendu — largeur 311,42 px
contre 348,22 px pour Georgia à 64 px/700). Mais la chaîne est :
**HTML → style.css → googleapis CSS → gstatic woff2** = 4 allers-retours avant que les titres
aient leur police. C'est l'anti-patron que Lighthouse signale en « critical request chain ».

Second point, non technique : hotliner Google Fonts depuis un site destiné à un public
francophone/européen transmet l'IP de chaque visiteur à Google. C'est déclaré dans
`confidentialite.html`, donc pas une faute — mais l'auto-hébergement des deux polices supprime
à la fois le problème de performance et celui de confidentialité.

- **Correctif :** auto-héberger les woff2 dans `assets/fonts/` avec `@font-face` + `font-display:swap`. À défaut : `<link rel="preconnect">` + `<link rel="stylesheet">` dans `<head>`

### M4 — 57 EPUB sur 73 réclament un `clean.css` absent du manifeste — ✅ CORRIGÉ le 21/12/2026

> ⚠️ **Ne pas appliquer le correctif proposé ci-dessous** : déclarer `clean.css` au manifeste le fait servir en `blob:`, que la CSP refuse, soit 2 erreurs par chapitre. Détail dans `CLAUDE.md` §18.

À chaque ouverture de livre : `GET /clean.css → 404`.

Cause exacte : le fichier **existe** dans l'archive, à la racine, et les XHTML le réclament
(`<link rel="stylesheet" href="clean.css"/>`), mais il **n'est pas déclaré dans le manifeste
OPF** :

```
manifeste de 1085.epub → page_styles.css, stylesheet.css      (clean.css absent)
grep -c 'clean.css' *.opf → 0
```

epub.js ne réécrit donc pas son URL et le navigateur la résout à la racine du site. Les EPUB
sont au passage invalides au regard de la spécification (toute ressource doit figurer au
manifeste). Le texte s'affiche quand même — la feuille du livre, non.

```bash
for f in assets/books/*.epub assets/articles/*.epub; do unzip -l "$f" | grep -q clean.css && echo "$f"; done | wc -l   # → 57
```

- **Correctif :** ajouter `<item id="clean_css" href="clean.css" media-type="text/css"/>` au manifeste des 57 EPUB (script de reconditionnement), ou retirer les `<link>` orphelins

### M5 — 49 attributs `style=` en dur — ✅ CORRIGÉ le 21/12/2026

> ⚠️ `'unsafe-inline'` **doit rester** dans `style-src` : le retirer casse le lecteur EPUB. Détail dans `CLAUDE.md` §18.

```
25  dans les 11 pages racine  (index.html : 8, louange.html : 4, livres.html : 3, qui-sommes-nous.html : 3…)
24  générés par 8 fichiers JS (nav.js : 12, book-catalogue.js : 2, video-renderer.js : 2…)
 0  dans les 226 pages générées                      ← le générateur, lui, est propre
```

Violation des §4 et §5. C'est aussi ce qui force `'unsafe-inline'` dans `style-src` — le
commentaire de `nav.js:212` le reconnaît et annonce 28 attributs ; il y en a 49.

- **Correctif :** basculer en classes. Les cas réellement dynamiques (image de fond du carrousel, largeur de progression) se traitent par variable CSS posée en JS

---

### M6 — Slugs en double : 7 contenus sans page, et un message audio introuvable  ✅ CORRIGÉ le 30/11/2026

> **⚠️ Correction du 01/12/2026 — la conclusion « par élimination » plus bas était INVERSÉE.**
> Lu dans le Drive (nom du fichier, taille, durée) : le `drive_id` dupliqué `19PrBex…` est le fichier du
> **repos** (« Entrer dans Son repos introduction générale Part 2.mp3 », 44,2 Mo, 48:19). La ligne fautive
> du CSV est donc la **13** (Espérance), pas la 16 ; le MP3 resté sur B2 sous `audios_007_…esperance-partie-2`
> contenait le message du **repos** (SHA1 `26d3c549…`, identique au fichier téléchargé depuis `19PrBex…`),
> et c'est l'**espérance** partie 2 qui n'a jamais eu son MP3. Les passages « c'est la ligne 16 », « il n'a
> jamais été téléchargé ni envoyé sur B2 » et « Reste à faire » ci-dessous sont **périmés** : le vrai MP3 de
> l'espérance partie 2 (`1hmnle…`, 36:52) a remplacé `audios_007`, l'intro repos partie 2 est en ligne sous
> `audios_036_entrer-dans-son-repos-intro-partie-2`, l'entrée id 15 est restaurée. Détail dans `CLAUDE.md` §18.

Découvert en régénérant pour B2. Le générateur annonce plus de pages qu'il n'écrit de fichiers,
parce que le slug vient directement du JSON (`item.slug || item.id`, `generate-pages.mjs:133`)
et qu'il n'est jamais contrôlé :

```
videos.json    95 entrées →  89 fichiers   (6 écrasements)
audios.json    42 entrées →  41 fichiers   (1 écrasement)
```

Deux situations distinctes, et la seconde n'était pas un problème de slug.

**`videos.json` : 6 doublons francs.** Comparés champ par champ, les enregistrements sont
**identiques au seul `id` près** — six vidéos saisies deux fois (ids 90-95 doublant 84-89),
donc affichées deux fois dans la liste. Supprimées.

**`audios.json` : une collision entre deux contenus différents — cause plus profonde.**
Les ids 12 et 15 partageaient le slug, mais aussi le **`src`**. En remontant à la source,
l'erreur est antérieure au JSON : dans `scripts/migration-cdn-audio.csv`, deux titres distincts
portent le **même `drive_id`** (`19PrBexsSiufxaQmxO5LvwpxJ_EvzQUQq`) :

```
ligne 13  « En attendant sa bienheureuse espérance — Partie 2 »       drive_id=19PrBex…
ligne 16  « Entrer dans son repos — Introduction générale Partie 2 »  drive_id=19PrBex…
```

La migration a donc téléchargé deux fois le même fichier Drive et n'en a envoyé qu'un sur le CDN.
Le CSV *suggérait* bien deux noms distincts, donc l'intention était deux fichiers : c'est une
ligne dupliquée dont on a oublié de changer le `drive_id`, pas un enseignement publié deux fois.

**Conséquence : le MP3 de « Entrer dans son repos — Introduction générale Partie 2 » n'existe pas.**
5 noms candidats testés sur B2, tous en **404** (le bucket refuse le listing, HTTP 400) :

```
audios_015_entrer-dans-son-repos-introduction-generale-partie-2.mp3   404
audios_010_entrer-dans-son-repos-intro-partie-2.mp3                   404
audios_036_entrer-dans-son-repos-intro-partie-2.mp3                   404
audios_007_entrer-dans-son-repos-intro-partie-2.mp3                   404
audios_014_entrer-dans-son-repos-introduction-generale-partie-1.mp3   404
```

Et la page qui subsistait servait **le mauvais message sous le bon titre** : URL `…esperance-partie-2.html`,
`<title>` et `<h1>` « Entrer dans son repos — Introduction générale Partie 2 »,
`AudioObject` avec `partOfSeries: Repos` pointant le `contentUrl` de l'espérance. Un visiteur
cliquant sur le repos écoutait l'espérance, et Google recevait ce couple titre/audio incohérent.

⚠️ **Le `slug` *est* le nom du fichier sur le CDN** — vérifié : identique pour les 42 entrées,
0 écart. On ne peut donc pas corriger le slug sans corriger le fichier, et inversement.

**Décision prise :** l'entrée id 15 a été **retirée** de `audios.json`. Les trois options étaient
(a) la retirer, (b) lui donner un slug unique pointant un fichier inexistant → lecteur en 404,
(c) la laisser → faux message en ligne. (a) est la seule honnête faute du vrai fichier.
Le site perd temporairement un message ; il n'en annonce plus un faux.

**À restaurer tel quel dès que le vrai MP3 est identifié et envoyé sur B2**, en remplaçant
`slug` et `src` par le nom réel du fichier (les deux doivent coïncider) :

```json
{
  "id": 15,
  "title": "Entrer dans son repos — Introduction générale Partie 2",
  "slug": "audios_0XX_entrer-dans-son-repos-introduction-generale-partie-2",
  "type": "audio",
  "source": "backblaze",
  "series": "Repos",
  "sectionName": "Entrer dans son repos",
  "src": "https://f005.backblazeb2.com/file/audio-site-web/audios_0XX_entrer-dans-son-repos-introduction-generale-partie-2.mp3",
  "duration": "<durée réelle>"
}
```

La durée `48:19` de l'entrée retirée était celle du fichier de l'espérance : **ne pas la réutiliser.**

**L'enseignement n'est pas perdu : il est en ligne sur le site, en vidéo.** Vérifié le 30/11 via
l'oEmbed YouTube — les trois parties de la série répondent et portent le bon titre :

```
videos.json id=46  t0X7SZWtwAo  « Entrer dans Son repos  introduction générale  Part 1 »
videos.json id=47  ssFZLvfdDCk  « Entrer dans Son repos  introduction générale  Part 2 »  ← la partie manquante en audio
videos.json id=48  gC72IazyjbY  « Entrer dans Son repos  introduction générale  Part 3 »
```

C'est donc **la version audio seule qui manque**, pas le message : un visiteur peut déjà écouter
cet enseignement depuis la page Vidéos. Cela abaisse nettement la gravité du reste de M6 et
ouvre deux chemins pour le corriger : retrouver le fichier d'origine dans le Drive du ministère,
ou extraire la piste audio de la vidéo id=47.

À noter aussi : la série compte **3 parties en vidéo mais seulement 2 prévues en audio** dans le
CSV de migration — la partie 3 n'a jamais été planifiée en audio, ce n'est pas une perte récente.

Le connecteur Drive n'a pas pu être utilisé le 30/11 : la session le liste « connected », mais
chaque appel répond « This connector requires authentication », et la re-composition est refusée
(« only a failed server can be reconnected »). La réautorisation revient donc à l'utilisateur.
⚠️ Elle doit se faire sur **jonathan.angora@gmail.com** : c'est ce compte qui a les 11 dossiers
racine du ministère partagés en Éditeur. Se reconnecter sur `levangileduroyaume.vie@gmail.com`
ferait perdre cet accès.

Réessayé après une réautorisation annoncée par l'utilisateur : **l'état de session est resté
identique** (`connected`, 14 outils) et les appels sont restés refusés.

⚠️ **L'hypothèse de la « session périmée » a été testée, et elle est fausse.** On pouvait croire
que cette session gardait une référence périmée au connecteur et qu'une session neuve reprendrait
le jeton. Une session neuve a été lancée le 30/11 : elle obtient **exactement le même refus**, sur
`get_file_metadata` comme sur `search_files`, avec le même statut `connected`. Le problème n'est
donc pas local à une session — l'autorisation elle-même n'est pas valide, et le statut
`connected` est trompeur. **Même famille que Sentry (B1) et que le healthcheck radio de juillet :
un indicateur vert sur un composant qui ne fonctionne pas.** Ne pas relancer de session en
espérant que ça passe ; c'est la réautorisation du connecteur qui doit être constatée réussie.

Requêtes à rejouer quand le Drive répondra :

```
get_file_metadata  fileId: 19PrBexsSiufxaQmxO5LvwpxJ_EvzQUQq   (quel enseignement porte ce drive_id ?)
search_files       query: title contains 'repos' and mimeType contains 'audio'
                   puis « introduction », « intro », « partie 2 », « part 2 »
```

#### Quelle ligne du CSV est fautive : établi sans le Drive

En attendant, la question de fond se tranche depuis le dépôt seul. `scripts/download-drive-audio.py`
est le script qui a **réellement** téléchargé les fichiers, et sa table est sans ambiguïté :

```
# [Espérance]
("1YH_bfN…", "audios_006_en-attendant-sa-bienheureuse-esperance-partie-1.mp3"),
("19PrBex…", "audios_007_en-attendant-sa-bienheureuse-esperance-partie-2.mp3"),   ← le drive_id dupliqué
# [Repos]
("1JmTB3w…", "audios_008_entrer-dans-son-repos-necessite.mp3"),
("17Vtosw…", "audios_009_entrer-dans-son-repos-intro-partie-1.mp3"),
# [Le repos de YAHWEH]
("1-9f05t…", "audios_010_le-repos-de-yahweh-partie-1.mp3"),
```

Trois constats :

1. le `drive_id` dupliqué est rangé sous le bloc **Espérance** — c'est donc bien le fichier de
   l'espérance, et c'est **la ligne 16 du CSV** (celle du repos) qui porte un `drive_id` copié à tort ;
2. le bloc **Repos** n'a **aucune entrée** pour l'intro partie 2 : ni bonne, ni mauvaise ;
3. la numérotation est contiguë (006, 007, 008, 009, 010…) — aucun numéro n'a jamais été réservé
   pour ce message.

Conclusion : le MP3 n'a pas été perdu, **il n'a jamais été téléchargé ni envoyé sur B2**. Le nom
`audios_015_…` du CSV n'était qu'une suggestion jamais exécutée. Et le vrai `drive_id` de cet
enseignement **ne figure nulle part dans le dépôt** : seul le Drive peut le fournir.

**Effet de bord mesuré :** le `sitemap.xml` déclarait **7 URL en double** à Google (245 URL dont
7 dupliquées). Après correction : **238 URL, 0 doublon**. Correspondance 1:1 vérifiée dans les
cinq dossiers générés (89/89 vidéos, 41/41 audios, 57/57 livres, 16/16 articles, 23/23 podcasts),
0 page orpheline.

**Garde-fou ajouté** à `validate-data.mjs`, deux contrôles plutôt qu'un :

1. **slug unique** — c'est ce qui fait disparaître une page en silence ;
2. **pointeur média unique** (`src`, `epub`, `pdf`, `youtube_id`, via le `mediaFields` déjà
   déclaré dans chaque schéma) — c'est ce qui aurait attrapé le bug audio *même si les slugs
   avaient différé, ce qui était le vrai danger.* Vérifié qu'aucun média n'est légitimement
   partagé dans le projet (9 fichiers de `assets/data/`, 0 doublon après correction).

Les deux sont des **erreurs**, pas des warnings. Testés en rejouant les données fautives
depuis git : **14 erreurs, code de sortie 1** — la CI aurait bloqué. Sur les données corrigées :
`SUCCÈS`, code 0, et la validation complète (HEAD HTTP sur tous les médias) passe, donc aucune
autre entrée ne pointe un fichier absent.

- **Reste à faire :** retrouver le vrai MP3 de « Entrer dans son repos — Introduction générale Partie 2 » (Drive), l'envoyer sur B2, restaurer l'entrée. Et corriger le `drive_id` de la ligne 16 du CSV de migration, sinon une future réexécution reproduira l'erreur

---

## 🟢 Mineur

| # | Constat | Preuve |
|---|---|---|
| m1 | ✅ **Retiré le 22/12/2026.** `api.rss2json.com` autorisé dans `connect-src` — **jamais appelé** nulle part | `grep -rn rss2json --include='*.js' --include='*.html' .` → seulement la ligne CSP |
| m2 | ✅ **Supprimé le 22/12/2026.** `assets/data/pages-meta.json` n'est référencé par aucun code | `grep -rn 'pages-meta' .` → 0 hors le fichier lui-même |
| m3 | ✅ **Supprimé le 22/12/2026.** CSS mort : `.newsletter-form`, `.newsletter-input` (7 règles) — reliquat du formulaire supprimé, alors qu'aucun HTML ne les utilise | `grep -rn newsletter --include='*.html' .` → 0 |
| m4 | ✅ **Supprimé le 22/12/2026** : 82 classes, 141 sélecteurs. ~105 classes CSS sur 481 ne sont référencées nulle part (chiffre indicatif : les classes construites dynamiquement, type `gc-N`, gonflent le total) | script d'analyse, §CSS |
| m5 | ➖ **Laissé tel quel, volontairement** (22/12/2026) : X lit les balises `og:` à défaut ; les ajouter recopierait 3 lignes sur 240 pages sans effet. Twitter Card réduite à `twitter:card` — pas de `twitter:title/description/image` (le repli sur `og:` fonctionne, mais ce n'est pas ce qu'annonce le §10) | 1 balise `twitter:` par page |
| m6 | ✅ **Ajoutés le 22/12/2026** (12 pages et 227 générées). `og:image:width/height/alt`, `og:locale`, `og:site_name` absents partout | `grep -rn 'og:image:width' *.html` → 0 |
| m7 | ✅ **Corrigé le 22/12/2026**, plus un vrai `<main>`. `404.html` sans `<meta name="robots" content="noindex">` ni `description` | lecture |
| m8 | ✅ **Corrigé le 22/12/2026** : rôles de menu retirés, ce sont de simples listes de liens. `role="button"` sur des `<a href>` qui naviguent, `aria-haspopup="true"` sans moyen d'ouvrir, `role="menuitem"` posé sur le `<li>` et non sur le `<a>` focusable | `nav.js:103,115,108-110,120-121` |
| m9 | ✅ **Corrigé le 22/12/2026** : le lecteur utilise `trapFocus`. Piège de focus dupliqué : `utils.js:49` (`trapFocus`) et `epub-reader.js:348-357` réimplémentent la même logique — §12 | lecture |
| m10 | ✅ **Corrigé le 22/12/2026.** `media-player.js:200` insère `dl.href` dans `innerHTML` sans `esc()` (risque faible : valeur issue d'une propriété DOM déjà normalisée, mais c'est l'exception au §9) | lecture |
| m11 | ✅ **Corrigé le 22/12/2026** : WebP, 292 → 52 Ko ; l'image du héros 189 → 143 Ko. Les autres panneaux ne se chargent qu'à l'affichage : l'accueil passe de 481 à 195 Ko d'images. `slide1-agneau.png` : **292 Ko en PNG** pour 963×543 — le carrousel pèse ~653 Ko sur l'accueil | `ls -lhS assets/images/carousel/` |
| m12 | ✅ **Corrigé le 22/12/2026** (`<base href="../">`). `<base href="/">` dans les 226 pages générées : elles ne fonctionneront qu'à la racine d'un domaine. Tant que le DNS n'est pas basculé, leurs assets sont en 404 sur l'URL `github.io` | lecture + `CNAME` |
| m13 | ✅ **Corrigé le 22/12/2026** : 5 icônes retirées, pas 9. Les 4 autres **servaient** (`media-player.js`, pages de détail) : le validateur ne lisait que 4 fichiers JS, il les lit tous. Icônes du sprite inutilisées : `#icon-facebook`, `#icon-whatsapp`, `#icon-pause`, `#icon-skip-next/prev`, `#icon-download`, `#icon-chevron-up/down`, `#icon-close` (9 sur 31) | sortie de `validate-data.mjs` |
| m14 | ✅ **Corrigé le 22/12/2026** : le script est dans `scripts/`. Le JSON n'est ni versionné ni publié. `build_articles_epub2.py` et `azuracast_4_blocs_debug.json` traînent à la racine (le second est pourtant gitignoré par motif) | `ls` |

---

## Écarts entre la documentation et le code

Dans l'esprit du §14 et de la règle « jamais de statut vert écrit à la main ».

| Affirmation | Réalité |
|---|---|
| §19 « epub.js + JSZip (jsDelivr, **SRI**) » | **Aucun SRI** dans le dépôt |
| §18 « Protection XSS via escapeHtml() sur **toutes** les insertions innerHTML » | 1 exception (`media-player.js:200`) |
| §18 « navigation … injectée par nav.js, **CSP incluse** » | La CSP existe, mais injectée après `<head>` et sans `frame-ancestors` → protection partielle |
| §18 « Erreurs console Sentry **à confirmer** » | **Confirmé, et la cause est trouvée** : CSP (B1, corrigé). S'y ajoutent les erreurs de `videos.html` (I1) |
| §18 « `.type-tabs` dupliqué dans **3** CSS » | **5** fichiers ; et 63 autres sélecteurs sont dupliqués |
| `nav.js:212` « 28 attributs `style=` sur 10+ pages » | **49** (25 HTML + 24 JS) |
| Convention cache-busting « IMPORTANT » dit « les CSS **et** les JS » | Faux côté JS. Remesuré le 30/11 : **0 des 20 références JS** porte un `?v=` (`nav.js` 13 pages, `main.js` 11, `utils.js` 9…), **aucun fetch de JSON** n'est versionné, les valeurs sont des étiquettes (`contrast-aa-2`, `mp-1`) et non des numéros, et `livres.html` n'a aucun `?v=` sur `style.css`. Il n'y a donc rien à incrémenter lors d'une correction JS : les correctifs B1 (`nav.js`) et B2 (`book-catalogue.js`) dépendent de l'expiration du cache (~10 min annoncés par GitHub Pages), pas d'un changement d'URL |
| §13 « Console navigateur propre » | `videos.html` : **89** erreurs au 30/11 (89 `img[onerror]` pour 89 images — une par vignette, rien d'autre). C'était 97 : −2 grâce à B1, −6 grâce à M6. Reste la cause unique I1 (`onerror=` inline bloqué par la CSP). 2 à 4 erreurs sur les autres pages |

---

## Ordre de traitement recommandé

1. **B1** — un mot à changer dans la CSP, et le monitoring existe enfin pour de vrai. Sans lui, on audite à l'aveugle.
2. **B2** — 73 pages dont l'action principale est morte.
3. **B3** — avant la bascule DNS : ne pas publier `Radio/` et les docs internes sur le domaine public.
4. **I1 + I2** — console propre, et une CSP qui s'applique vraiment.
5. **I3 + I4 + I5** — accessibilité clavier (§8).
6. **I6 + I7** — cache-busting complet et SRI.
7. **M2 + M3** — à fusionner avec le découpage de `style.css` déjà planifié.
8. **M1 + M4** — qualité du contenu publié.

---

## Rapport (CLAUDE.md §16)

**Fichiers modifiés :** aucun. Audit en lecture seule ; ce fichier est le seul ajout.

**Pourquoi :** établir l'état réel du site par des mesures reproductibles plutôt que par la documentation existante, dont 8 affirmations se sont révélées fausses ou périmées.

**Dette restante :** la totalité de ce qui est listé ci-dessus. Non traité volontairement : `Radio/`, hors périmètre. Non mesuré : score Lighthouse réel (nécessite l'URL de production), contrastes WCAG calculés pixel par pixel (seules les règles `outline` ont été vérifiées), comportement iOS Safari.

**Risques :** aucun — rien n'a été modifié.

**Tests à effectuer pour confirmer B1 une fois corrigé :** ouvrir n'importe quelle page, console sans violation `connect-src`, puis provoquer une erreur JS et vérifier qu'elle apparaît dans Sentry. Pour B2 : ouvrir `livres/1818.html`, cliquer « Lire en ligne », le lecteur doit s'ouvrir sur le bon livre.

**Prochaine amélioration recommandée — une seule :** **B1 (28/11) et B2 (29/11) sont corrigés.** La suivante est **B3** — cesser de publier `Radio/` et les documents internes sur le domaine public, à faire *avant* la bascule DNS. **M6**, découvert en régénérant, est plus rapide et touche le contenu visible : 7 contenus sans page propre, dont un message audio perdu.
