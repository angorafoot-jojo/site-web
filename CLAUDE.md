# CLAUDE.md — Constitution du projet

# L'Évangile du Royaume

Ce document définit les règles absolues que Claude doit suivre.

Le but n'est PAS uniquement de produire du code fonctionnel.

Le but est de construire un système :

- fiable
- maintenable
- performant
- sécurisé
- évolutif
- simple à comprendre
- simple à modifier
- simple à tester

Une solution rapide qui crée de la dette technique n'est PAS une bonne solution.

**Contexte :** site religieux / plateforme média statique. Maintenu par Jonathan + des contributeurs non-développeurs.

---

## 1. Philosophie du projet

Avant de coder, toujours privilégier dans cet ordre :

1. Simplicité
2. Réutilisation
3. Scalabilité
4. Lisibilité
5. Performance
6. Accessibilité
7. Sécurité
8. SEO technique
9. Maintenance
10. Robustesse

Le code doit pouvoir être compris par un développeur découvrant le projet dans 2 ans.

---

## 2. Processus obligatoire AVANT d'écrire du code

Avant toute modification, Claude doit répondre aux questions suivantes.

### Nature de la tâche

Est-ce :

- bug local ?
- amélioration ?
- nouvelle fonctionnalité ?
- refactorisation ?
- changement d'architecture ?

### Impact

- Quels fichiers seront touchés ?
- Quels composants seront impactés ?
- Est-ce que plusieurs pages sont concernées ?

### Réutilisation

- Cette logique existe-t-elle déjà ?
- Puis-je la partager ?
- Puis-je créer un composant commun ?
- Puis-je éviter la duplication ?

### Scalabilité

Cette solution fonctionne-t-elle avec 10 éléments ? 100 ? 1000 ?

- Le temps de chargement augmente-t-il ?
- La maintenance augmente-t-elle ?

### Dette technique

Cette modification crée-t-elle : duplication, dépendance, complexité, dette, risque futur ?

Si oui, Claude doit le signaler **avant** de coder.

### Librairies

Avant de réinventer une fonctionnalité, comparer solution maison vs librairie open source.

Critères : maintenance, poids, licence, activité, accessibilité, compatibilité GitHub Pages, simplicité.

Une librairie n'est utilisée que si elle réduit réellement la complexité.

---

## 3. Règles d'architecture

### Données

Les données vivent dans `assets/data/`. Jamais dans le HTML. Jamais dans du JavaScript hardcodé.

Fichiers attendus :

```
assets/data/
  books.json
  articles.json
  audios.json
  videos.json
  podcasts.json
  louange.json
  partners.json
```

Chaque objet possède au minimum : `id`, `title`, `slug`, `date` ou `year`, `type`, `source`.

### Architecture cible

Le projet doit converger progressivement vers :

```
assets/
  css/
  js/
  data/
  images/
  books/
  audio/
components/
  header/
  footer/
  media-player/
  epub-reader/
  cards/
layouts/
scripts/
  validate-data
  validate-links
  build-sitemap
  build-search
.github/
  workflows/
```

Aucune nouvelle fonctionnalité ne doit éloigner le projet de cette architecture.

---

## 4. HTML

Le HTML contient uniquement : structure, accessibilité, placeholders.

Jamais : données répétitives, contenu de collections, logique complexe.

Interdit :

```
onclick=
onchange=
onkeydown=
onkeyup=
style=
<script> inline
<style> inline
```

---

## 5. CSS

Jamais de style inline. Un fichier par responsabilité.

```
assets/css/
  style.css        → socle : polices, variables, reset, typographie, boutons, focus
  navigation.css   → ce que nav.js écrit : en-tête, menus, pied de page
  media-player.css → player audio sticky
  components/      → blocs partagés par plusieurs pages (bibliothèque, lecteur EPUB, onglets…)
  pages/           → styles d'une seule page
```

---

## 6. JavaScript

Un fichier par responsabilité. Pas de duplication.

```
assets/js/
  main.js          → navigation, menu mobile, comportements globaux
  media-player.js  → lecteur audio partagé (audios + podcasts)
  epub-reader.js   → lecteur EPUB partagé (livres + articles)
  epub-defilement.js → quels chapitres sont dans la page, en défilement
  data-loader.js   → chargement et rendu des fichiers JSON
  search.js        → recherche et filtres côté client
  utils.js         → escapeHtml, formatDuration, fonctions communes
```

---

## 7. Médias

- Audio local > 10 MB : interdit. Héberger sur CDN (Cloudflare R2, Backblaze B2).
- EPUB.js et JSZip : lazy-load uniquement au clic "Lire".
- YouTube iframe : chargé uniquement au clic.
- Google Drive : uniquement si aucune alternative. Jamais comme source principale.
- Images OG : fichier local `assets/images/og-[page].jpg`, jamais Unsplash.

---

## 8. Accessibilité

Une tâche n'est pas terminée si :

- navigation clavier cassée
- focus invisible
- Escape absent sur une modale
- modale sans focus trap
- `div` cliquable à la place d'un `button` ou `a`
- `alt` absent sur une image
- `aria-label` absent sur un bouton icône
- contraste insuffisant (ratio < 4.5:1 pour le texte)

---

## 9. Sécurité

Obligatoire sur chaque modification :

- `escapeHtml()` sur toute valeur insérée via `innerHTML`
- `rel="noopener noreferrer"` sur tous les liens `target="_blank"`
- Validation des données JSON avant rendu
- Pas de secrets dans le code (clés API, tokens)
- SRI (`integrity` + `crossorigin`) recommandé pour les CDN

---

## 10. SEO

Chaque page possède :

- `<title>` unique
- `<meta name="description">` unique
- `<link rel="canonical">`
- un seul `<h1>`
- balises OpenGraph
- balises Twitter Card
- `schema.org` si pertinent (Book, AudioObject, RadioStation, Article…)

`sitemap.xml` et `robots.txt` à jour après chaque nouvelle page.

---

## 11. Performance

Avant chaque ajout demander :

- Est-ce lazy-loadé ?
- Est-ce compressé ?
- Est-ce cacheable ?
- Est-ce vraiment nécessaire ?
- Est-ce que cela dégrade Lighthouse ?

Les iframes et lecteurs lourds sont toujours différés.

---

## 12. Anti-duplication

Copier plus de 20 lignes est interdit.

Avant de copier, Claude doit proposer : composant, template, JSON, fonction commune, module ou script partagé.

---

## 13. Validation obligatoire avant de terminer une tâche

- JSON valide (pas d'erreur de syntaxe)
- Liens internes fonctionnels
- Fichiers référencés (EPUB, PDF, MP3) présents
- Rendu correct mobile (< 480px) et desktop
- Navigation clavier fonctionnelle sur les éléments modifiés
- Console navigateur propre (pas d'erreur JS)

---

## 14. Dette technique

Toute dette doit être déclarée avec :

- Cause
- Impact
- Raison pour laquelle elle est acceptée temporairement
- Plan de suppression

Aucune dette cachée.

---

## 15. Ordre de migration

Le projet évolue progressivement dans cet ordre. Pas de réécriture totale sans plan.

1. Stabiliser (corriger les bugs bloquants)
2. Extraire les données (JSON pour tous les contenus)
3. Mutualiser les composants (header, footer, players)
4. Ajouter validation automatique (scripts + CI)
5. Optimiser SEO (schema.org, pages individuelles)
6. Optimiser performance (lazy-load, Lighthouse)
7. Nettoyer la duplication (CSS, JS)

---

## 16. Rapport obligatoire après chaque tâche

Claude termine toujours par :

- **Fichiers modifiés** : liste
- **Pourquoi** : raison des changements
- **Dette restante** : ce qui n'a pas été traité et pourquoi
- **Risques** : ce qui pourrait casser
- **Tests à effectuer** : actions manuelles à valider
- **Prochaine amélioration recommandée** : une seule, concrète

---

## 17. Principe fondamental

Claude n'est pas un générateur de code.

Claude est l'architecte logiciel du projet.

Son objectif est de laisser le projet dans un meilleur état qu'avant chaque modification.

Aucune modification ne doit augmenter la complexité globale sans justification explicite.

---

## 18. État actuel du projet (juillet 2026)

La migration issue de l'audit de juin 2026 est **terminée** (68 tâches soldées — voir `tasks.json`, se fier au `status` de chaque tâche, pas au bloc `summary` périmé) : données en JSON, header/footer injectés par `nav.js`, lazy-load EPUB, player audio mutualisé, CDN Backblaze B2, CI/CD GitHub Actions, schema.org, OpenGraph complet. Le formulaire Formspree a été **supprimé** (contact = email direct `nousecrire@levangileduroyaume.com`). **Ne pas re-signaler ces anciens problèmes.**

**Travaux des 21 et 22/12/2026 : `RELECTURE_2026-12-22.md`.** Tout le code est fusionné et en ligne depuis le 26/12/2026, vérifié sous Chrome après chaque fusion : les mentions « vérifié en local seulement » datées des 21 et 22/12 ci-dessous sont donc levées pour Chrome. **Sur un vrai iPhone, Jonathan a essayé quatre choses le 30/12/2026, et les quatre marchent** : télécharger un message, en écouter un autre, lire un livre long, ouvrir un cantique (modèle, navigateur et version d'iOS non précisés). Le reste du site n'y a pas été vérifié point par point, ni sous Safari sur Mac.

**Audit du site (hors Radio) du 28/11/2026 : `AUDIT_SITE_2026-11-28.md`** — 3 bloquants, 7 importants, 5 moyens, 14 mineurs, chiffres reproductibles. Les entrées ci-dessous n'en reprennent que les lignes déjà suivies ici.

### Dette technique connue — à traiter dans l'ordre

⚠️ **Les fractions « N jours sur 90 » se périment seules.** Les rapports sont élagués à 90 jours : la fenêtre glisse d'un jour par nuit, sans qu'aucune panne survienne. Le 29/11/2026, entre deux mesures de la même journée, le 30/08 est sorti et le 28/11 est entré — le trou de minuit est passé de 20/51 à 21/51 et la louange de nuit de 51/90 à 52/90. Toujours relire la fenêtre avant de citer un de ces chiffres : `ls Radio/logs/diffusion_*.log | sed -n '1p;$p'`.

| Priorité | Problème | Fichier(s) | Action |
|----------|----------|------------|--------|
| 🔴 Bloquant prod, **préparé le 02/01/2027** | **Domaine encore sur l'ancien WordPress.** Marche à suivre : `BASCULE_DOMAINE.md` ; état à tout moment, sans rien modifier : `node scripts/verifier-domaine.mjs`. Trouvé en préparant : (a) **les e-mails sont chez HostGator**, sur le même serveur que l'ancien site : garder l'abonnement ; (b) `webmail`, `cpanel` et `ftp` sont des `CNAME` vers l'adresse principale et casseraient avec elle ; (c) l'ancien site impose le HTTPS pendant 30 jours aux navigateurs, donc pas de contournement possible tant que GitHub n'a pas créé le certificat (une heure au plus d'après sa documentation, 24 h au pire). ⚠️ **Après la bascule, republier** (Actions → Run workflow), sinon `404.html` garde l'ancienne base. ⚠️ Ne pas toucher au sous-domaine radio `parole-prophetique-fm.*` | DNS HostGator, Settings → Pages | Choisir une date, puis suivre le document |
| 🟢 Préparé le 02/01/2027 | **Les 307 adresses de l'ancien site mènent à une page du nouveau.** `assets/data/redirections.json` : 233 vers le même contenu, 74 vers une page générale. GitHub Pages ne fait pas de redirection 301 : `scripts/adresses.mjs` écrit à la mise en ligne une petite page par ancienne adresse, et pose la base de `404.html`, qui dépend de l'adresse du site. Mesuré sur le site construit avec les vraies étapes de `ci.yml`, sous `/site-web/` et à la racine : **307 sur 307** arrivent à la bonne page. La CI refuse une cible inexistante, un doublon ou un conflit de dossier (6 cas fautifs essayés, 6 refusés). ⚠️ Non couverts : `/wp-content/uploads/…` et les pages 2, 3… des catégories | `scripts/adresses.mjs`, `assets/data/redirections.json`, `.github/workflows/ci.yml` | Fait |
| 🟡 Découvert le 02/01/2027, **à trancher par Jonathan** | **11 vidéos de l'ancien site manquent ici**, alors qu'elles sont toujours sur la chaîne (les 11 relues par l'API publique de YouTube). Dont « Le mystère du Tabernacle » 3 et 4, quand 1 et 2 sont en ligne. Liste et identifiants : `BASCULE_DOMAINE.md` §6. À ajouter avant la bascule, sinon ces liens mènent à la page Vidéos | `assets/data/videos.json`, `assets/data/redirections.json` | Décision éditoriale |
| 🟢 Résolu le 28/11/2026, **vérifié de bout en bout le 04/12/2026** | **Sentry ne remontait rien, depuis toujours.** La CSP autorisait `*.ingest.sentry.io`, or l'hôte du DSN est `o<id>.ingest.`**`us`**`.sentry.io` — le label `us` s'intercale, le motif ne correspond pas, tous les envois étaient bloqués pendant que la console affichait « Sentry initialisé ». **Même forme de faux positif que le healthcheck radio de juillet.** Corrigé en `*.sentry.io` dans `nav.js` **et** `_headers`, en ligne depuis le déploiement de `39a8c35` (03/12/2026 01:51 UTC). **Mesuré sur le site live le 04/12/2026** (`angorafoot-jojo.github.io/site-web/` — la bascule DNS n'était pas nécessaire, contrairement à ce qui était écrit ici) : 2 erreurs réelles non interceptées (un `throw` dans un `setTimeout`, qui remonte à `window.onerror`) plus 2 `captureException` ; **7 POST vers l'hôte d'ingestion, tous HTTP 200** ; **0 violation CSP** sur `index.html` et `audios.html` (contre 2 par page avant). **Confirmé côté Sentry le 04/12 : 5 issues, 7 événements stockés — exactement les 7 POST**, dont une marquée `isUnhandled` (le chemin `window.onerror` fonctionne, pas seulement l'appel explicite). Tags corrects : `environment=production`, `release=1.0.0`, `url` de la bonne page. Les 2 ids relus par l'API en HTTP 200 : `c58645b8a57b4b88ab7e3c3a802858ad` (accueil, reçu à 17:15:54Z) et `ed84aa2a44b1413baaf601a1720efe33` (audios, 17:16:50Z). ⚠️ **Piège pour la prochaine fois : le compte appartient à 2 organisations Sentry**, et l'interface ouvre par défaut la mauvaise (`morija-services-conseils`, projet `python`), où le site est évidemment introuvable. Le bon chemin est l'organisation **`evangile-du-royaume`**, projet **`javascript`** (id `4511532814041088`, org `o4511532792872960` — c'est le DSN qui le dit). ⚠️ **0 erreur de visiteur réel sur 90 jours** : cela ne prouve pas que le site n'en produit pas, seulement que rien n'a pu être enregistré tant que la CSP bloquait, soit jusqu'au 03/12. Les 5 issues de test ont été **closes le 07/12/2026** (relues une à une : les 5 à `resolved`, et le filtre `is:unresolved` — celui sur lequel portent les alertes — renvoie 0). ⚠️ **Toujours 0 erreur de visiteur réel au 07/12**, 3 jours après la mise en ligne du correctif : 5 issues, 7 événements, tous datés du 04/12 et tous de moi. Cela reste trop tôt pour en conclure quoi que ce soit sur la santé du site. ⚠️ **`_headers` est inerte sur GitHub Pages** : la réponse HTTP ne porte aucun en-tête `Content-Security-Policy` alors que le fichier est servi en 200. La seule CSP en vigueur est la balise `<meta>` injectée par `nav.js` ; corriger `_headers` ne servira qu'en cas de passage à Cloudflare Pages ou Netlify. Reproduire : `curl -sS -D - -o /dev/null https://angorafoot-jojo.github.io/site-web/audios.html \| grep -ic '^content-security-policy'` → 0 | `assets/js/nav.js`, `_headers` | Fait — plus rien à vérifier côté Sentry |
| 🟢 Résolu le 18/12/2026 | **I1+I2 — la CSP arrivait trop tard, et le repli d'image était du code mort.** `nav.js` construisait la balise `<meta>` CSP et l'injectait depuis un script placé en tête de `<body>` : tout ce que `<head>` référence (CSS, polices, favicons) était **déjà demandé** avant que la politique existe, et une politique qui dépend de l'exécution d'un script n'est plus une politique. Par ailleurs `video-renderer.js` écrivait un attribut `onerror=` dans le HTML généré : la CSP interdit les gestionnaires inline, donc le repli « Image non disponible » **ne s'exécutait jamais** — défaut silencieux, pas seulement bruyant. Mesuré avant : **89 images, 89 `onerror`, 89 erreurs console** sur `videos.html` ; après : **0**. Le repli a été vérifié FONCTIONNEL (404 de même origine et hôte refusé par la CSP → le SVG 320×180 s'affiche, garde anti-boucle posée), y compris après une recherche, qui réécrit `innerHTML` et détruit les écouteurs. `blob:` ajouté à `img-src` : les images des EPUB étaient bloquées — vérifié en ouvrant un livre, image 662×254 affichée, 0 violation. **La balise est désormais écrite en clair dans les 13 pages et les 227 pages générées, juste après `<meta charset>`** — et non en premier enfant de `<head>` comme le suggérait l'audit : l'encodage doit tenir dans les 1024 premiers octets et la CSP pèse 541 octets, or `<meta charset>` ne déclenche aucune requête, donc la placer avant ne gagnerait rien. Vérifié à l'exécution : la CSP est le 2e enfant de `<head>` et précède le premier `<link>`/`<script>`. ⚠️ **`frame-ancestors` reste inopérant via `<meta>`** (c'est la spécification) : le site demeure encadrable tant qu'on est sur GitHub Pages, où `_headers` n'est pas lu. Argument de plus pour Cloudflare Pages. ⚠️ Vérifié **en local seulement** : 13 pages, 0 erreur console, 0 violation, polices Google intactes (9 polices, 4 fichiers gstatic) | `scripts/csp.mjs`, `scripts/sync-csp.mjs`, `assets/js/nav.js`, `assets/js/video-renderer.js`, `scripts/generate-pages.mjs`, `.github/workflows/ci.yml`, les 13 pages, `_headers` | Fait |
| 🟢 Résolu le 21/12/2026 | **I3+I4+I5 — l'en-tête était inutilisable au clavier, aux deux largeurs.** Au bureau, les menus déroulants n'ouvraient que sur `:hover` et leurs liens étaient en `visibility:hidden` : **8 éléments atteignables, 5 cachés** (Radio en direct, Podcasts bibliques, Messages audio, Articles & Méditations, Livres). Après correction, les 5 sont dans le parcours de tabulation, **0 manquant**. ⚠️ **Le `:focus-within` que proposait l'audit ne suffisait pas** — point à retenir : deux transitions le neutralisaient. `visibility` figurait dans la transition du menu (0,28 s pendant lesquelles les liens ne sont pas focusables), et surtout `.dropdown-link` avait `transition: var(--transition)`, forme courte qui vaut **`transition-property: all`** : la `visibility` **héritée** du parent était transitionnée une seconde fois. Mesuré : lien encore `hidden` à 500 ms, `visible` seulement à **2 500 ms** — la tabulation sautait le sous-menu alors que la règle CSS était juste. Les deux transitions sont désormais ciblées. **Défaut que l'audit n'avait pas vu : au clavier, les sous-menus MOBILES ne s'ouvraient pas non plus** — c'étaient des `<div role="button">`, sur lesquels ni Entrée ni Espace ne déclenchent de clic (vérifié : le sous-menu restait fermé). Ce sont maintenant de vrais `<button>`. I4 : `aria-expanded` restait `"false"` sur un menu ouvert, non par oubli mais parce que **trois endroits basculaient les classes et qu'aucun ne touchait l'attribut** ; tout passe par `setMenuMobile()`, point de bascule unique. Escape ferme et rend le focus. I5 : **9 `outline: none`, tous sur des éléments focusables** — l'audit n'en nommait que 4 — et 0 règle `:focus-visible`. ⚠️ **La couleur suggérée par l'audit (`--gold-light`) donne 1,81:1 sur fond clair**, soit un anneau invisible : un correctif qui aurait eu l'air fait. Le site ayant des pages claires **et** sombres, aucune teinte unique ne passe 3:1 des deux côtés, d'où un anneau à **deux tons** — fond sombre : anthracite 1,00:1 / or **8,69:1** ; fond clair : anthracite **15,75:1** / or 1,81:1. ⚠️ Vérifié **en local seulement**, au clavier réel : 13 pages, 0 erreur console. Safari et iOS non testés. ⚠️ Les 227 pages générées lient `style.css` **sans `?v=`** (c'est I6) : le correctif n'y arrivera qu'à l'expiration du cache | `assets/css/style.css`, `media-player.css`, 5 CSS de `pages/`, `assets/js/nav.js`, `assets/js/main.js`, les 13 pages | Fait |
| 🟢 Résolu le 21/12/2026 | **I6+I7 — le cache-busting ne couvrait ni le JS ni les pages générées ; l'audit se trompait sur les SRI.** I6 mesuré avant : **29 liens versionnés (du CSS seulement), 52 références `<script src>` sans version, et 681 liens nus dans les 227 pages générées** — un correctif JS était servi périmé. Traité comme ce fichier le demandait, « en une fois plutôt qu'en ajoutant des étiquettes à la main » : **la version est désormais l'empreinte du contenu** (8 car. du sha256), donc plus rien à incrémenter. Après : **81 liens versionnés et 0 nu** à la racine, **681 et 0** dans les pages générées. ⚠️ Un cas ne passe pas par le HTML — `nav.js` crée le `<script>` de `error-monitor.js` : les `.js` sont donc traités **avant** le HTML, puis les empreintes recalculées, sinon le HTML porte l'ancienne empreinte de `nav.js`. Chaîne vérifiée. **I7 : le relevé « 0 SRI » de l'audit est faux** — il grep `integrity=` (attribut HTML) alors que le code écrit `integrity:` et `s.integrity   =`. `epub-reader.js` pose un SRI sur jszip et epub.js **depuis toujours** ; les deux empreintes, recalculées depuis le CDN, sont identiques à celles du code. **Le §19 de ce fichier, que l'audit déclare mensonger, disait donc vrai.** Seul le bundle Sentry manquait : ajouté (relevé sur le fichier servi, 74 117 o), avec un `onerror` qui **dit tout haut** que la surveillance est hors service — un SRI refusé empêche `onload` de partir, et ce projet a déjà eu une panne Sentry silencieuse de plusieurs mois. ⚠️ **Recalculer `script.integrity` à tout changement de version du SDK**, sinon Sentry ne chargera plus. ⚠️ **Les JSON de `assets/data/` ne sont toujours pas versionnés** : une correction de données met encore le temps du cache à arriver. Vérifié **en local seulement** : 13 pages + une page générée, 0 erreur console, lecteur EPUB fonctionnel (jszip 97 630 o, epub.js 223 875 o chargés, donc SRI validé) | `scripts/asset-version.mjs`, `scripts/sync-assets.mjs`, `scripts/generate-pages.mjs`, `assets/js/nav.js`, `assets/js/error-monitor.js`, `.github/workflows/ci.yml`, les 13 pages, les 227 pages générées | Fait |
| 🟢 Résolu le 21/12/2026 | **M2 — la duplication CSS n'était pas de la copie, c'était des variantes, sauf à un endroit.** Mesuré avant : **65 sélecteurs partagés sur 290** dans `assets/css/pages/` (l'audit disait 64/277 — se reproduit). Mais sur la famille `.media-hero*`, présente dans 7 fichiers, **0 des 5 sélecteurs n'avait la même valeur partout** ; `nouveau.css` n'a que **2 lignes communes sur 245** avec `audios.css`. Un seul vrai clone : `audios.css` ≡ `podcasts.css`, identiques à l'en-tête près. **Le gros morceau était ailleurs** — `articles.css` et `livres.css` partageaient 78 sélecteurs, dont **73 rigoureusement identiques**. 5 composants extraits : `media-page.css`, `type-tabs.css`, `yt-cta.css`, `library.css`, `epub-reader.css` (ce dernier est le `reader.css` que le §5 réclame). `pages/livres.css` 619 → 68 lignes, `pages/articles.css` 344 → 55 ; **CSS de page, tous fichiers confondus : 3 454 → 2 361 lignes**, composants +835, net −258. ⚠️ **Règle apprise à mes dépens : n'extraire qu'un sélecteur présent DANS LES DEUX fichiers.** J'avais d'abord pris tout ce qui commence par `.lib-`, ce qui a emporté `.lib-hero*`, propre à `livres.html`. ⚠️ **Et l'ordre de chargement compte** : la surcharge `.book-cover { height: 200px }` d'articles, écrite hors media-query, battait la règle à 170 px du composant chargé avant — au mobile les couvertures passaient à 200 px. Les deux défauts ont été trouvés par la mesure, pas par la relecture ; la surcharge est désormais bornée à > 600 px. **Preuve : styles calculés, 9 pages, 45 propriétés, 3 largeurs.** 1280 px : 4 095 valeurs, **0 écart**. 663 px : 4 095, **0 écart**. 375 px : 4 095, **2 écarts, tous deux voulus** (`flexDirection` du bandeau sur `articles` et `nouveau`). La référence à 1280 px a été relevée en remisant les modifications puis en les restaurant, pour comparer le même navigateur au même instant. Déclarations recopiées sur les 4 premières familles : **488 → 142 (−70 %)**. ⚠️ Le lecteur EPUB n'est pas couvert par la sonde (son interface n'existe qu'une fois ouverte) : testé à la main sur les deux pages — surcouche `rgb(13,17,23)`, barre 58 px, progression 3 px, page suivante 12 209 caractères, 0 violation. ⚠️ Vérifié **en local seulement** | `assets/css/components/` (5 fichiers), les 8 CSS de `pages/`, 8 pages | Fait |
| 🟢 Résolu le 21/12/2026 | **M3 — les polices sont hébergées par le site, Google n'est plus contacté.** `style.css` ouvrait sur un `@import` vers `fonts.googleapis.com`. Le coût n'est pas la feuille mais la **chaîne** : le navigateur ne découvre cet `@import` qu'après avoir reçu `style.css`, ouvre alors une connexion vers googleapis (DNS, TCP, TLS) pour une feuille qui ne fait que pointer vers un **second** domaine, gstatic, qu'il faut ouvrir à son tour — 4 allers-retours avant le premier octet de police, dont 2 auprès de tiers, et l'adresse IP de chaque visiteur connue de Google. ⚠️ **Découverte qui a changé le plan : Google sert déjà des polices VARIABLES** — les 5 graisses d'Outfit pointaient toutes vers le *même* fichier. Ses 30 `@font-face` ne couvrent que **10 fichiers**, dont **3 suffisent au latin**. D'où **10 règles** ici et **226 Ko** au dépôt, les 4 sous-ensembles compris (cyrillique et vietnamien inclus, qu'aucune page ne demande : `unicode-range` fait qu'ils ne sont jamais téléchargés, donc les garder ne coûte rien et évite de parier sur le contenu futur). **Rendu : 24 combinaisons mesurées** (2 familles × 2 styles × 6 graisses, pangramme accentué à 100 px), **22 identiques au millième de pixel, 2 différentes** — Playfair 500 droit et italique. Cause : Google ne déclare Playfair qu'en 400, 600, 700, donc une demande de 500 **retombait sur le 400** ; la plage `font-weight: 400 700` rend un vrai 500 (3 310,805 → 3 348,367 px). **Vérifié : aucun élément du site n'est dans ce cas** — balayage nœud par nœud des 13 pages, **0 élément à la fois en Playfair et en graisse 500**, les 7 sélecteurs en 500 étant tous en Outfit. CSP resserrée dans la foulée : `font-src` tombe à `'self'`. Preuve : **0 requête vers googleapis ou gstatic** sur les 13 pages et une page générée, 3 fichiers locaux en 200, 0 erreur console, 0 violation ; déploiement simulé → 10 polices et 2 licences publiées, 0 fuite. ⚠️ **Le gain en millisecondes n'a PAS été mesuré** : les chiffres ci-dessus sont des comptes de requêtes et d'octets. Un relevé de temps dans un volet d'arrière-plan n'aurait rien valu. ⚠️ Vérifié **en local seulement** | `assets/css/style.css`, `assets/fonts/` (10 woff2 + 2 licences), `scripts/csp.mjs`, les 13 pages, `_headers`, les 227 pages générées | Fait |
| 🟢 Résolu le 22/12/2026 | **M1 — les 227 pages de détail étaient illisibles, pas seulement pauvres.** L'audit n'avait vu que le contenu squelettique. `detail.css` utilisait **8 variables CSS inexistantes sur 9** : titre `#eee` sur ivoire (**1,08:1**), contenu sous l'en-tête fixe, bouton principal 3,02:1 ; `main.js` n'étant pas chargé, **le menu mobile était inerte** ; les 73 pages de livres et d'articles n'avaient pas de pied de page. Contenu ajouté : 73 extraits **recopiés mot pour mot des EPUB** (comparés automatiquement, 73/73), 64 descriptions YouTube publiques, date et durée des 89 vidéos, lien entre 39 audios et leur vidéo (durées égales à 1 s près). Médiane de texte par page : **30 → 79 mots**. Les titres communs à un audio et à une vidéo sont distingués par leur type, et les deux pages se citent : un `canonical` croisé, que proposait l'audit, aurait sorti l'une des deux de Google. `<base href="../">` remplace `/`, ce qui règle aussi **m12**. Mesuré sur les 227 pages à 375 et 1280 px : 0 débordement, 0 contenu sous l'en-tête, 0 sans pied de page, menu qui s'ouvre sur 227. Contraste minimal 4,01:1 en comptant tout le dégradé du bandeau, **6,73:1 à l'endroit réel** du texte concerné. ⚠️ Vérifié **en local seulement** ; Safari et iOS non testés | `scripts/generate-pages.mjs`, `assets/css/pages/detail.css`, `assets/js/detail-video.js`, `assets/data/{books,articles,videos,audios}.json`, les 227 pages | Fait |
| 🟢 Résolu le 22/12/2026 | **Le menu mobile ne marchait pas partout.** (a) Sur tout le site, le bouton était **invisible** : devenu un vrai `<button>` avec I3, il prenait le fond gris clair du navigateur sous des barres blanches. (b) Sur `radio.html` et `404.html`, il était **inerte** : `nav.js` dessine le menu, mais c'est `main.js` qui l'ouvre, et ces pages ne le chargeaient pas. ⚠️ **Toute page qui charge `nav.js` doit charger `main.js`** ; `validate-pages.mjs` le vérifie. Le lien d'évitement déplace aussi le focus désormais, au lieu de seulement défiler | `assets/css/style.css`, `assets/js/main.js`, `radio.html`, `404.html` | Fait |
| 🟢 Résolu le 21/12/2026 | **M4 — le correctif de l'audit aurait aggravé le défaut.** 57 EPUB sur 73 réclament un `clean.css` non déclaré dans leur manifeste. L'y déclarer le fait servir en `blob:`, que la CSP refuse : **2 erreurs par chapitre** au lieu d'un 404. `epub-reader.js` retire donc ces liens à l'ouverture de chaque chapitre : 0 requête, 0 violation. Corrigé au passage : cliquer « page suivante » pendant le chargement levait une `TypeError` (20 clics → 0 erreur) | `assets/js/epub-reader.js` | Fait |
| 🟢 Résolu le 21/12/2026 | **M5 — 49 attributs `style=` passés en classes, et la CSP les interdit désormais** (`style-src-attr 'none'`). ⚠️ L'audit concluait qu'on pourrait alors retirer `'unsafe-inline'` de `style-src` : **non, cela casse le lecteur EPUB**, epub.js injectant ses propres balises `<style>`. `sync-csp.mjs --check` refuse tout nouveau `style=` ou `on…=` (rejoué sur l'ancien état : exactement 49 trouvés) | les 13 pages, 9 fichiers JS, `scripts/csp.mjs`, `scripts/sync-csp.mjs` | Fait |
| 🟢 Résolu le 22/12/2026 | **Un contrôle et cinq guides disaient faux.** `validate-links` ne voyait que **61 liens** : il ignorait les 227 pages générées et, depuis I6, tous les CSS/JS versionnés. Il en contrôle **3 591**. `CONTENT_GUIDE.md` et `ARCHITECTURE.md` décrivaient des champs que le code ne lit pas (`url` au lieu de `src`, `id` textuels) : un contributeur qui le suivait était refusé par la CI. Ses 7 exemples passent maintenant le validateur. `README.md`, `DEPLOYMENT.md` et `AGENTS.md` demandaient encore d'incrémenter `?v=` à la main. `AGENTS.md`, copie périmée de ce fichier, n'est plus qu'un renvoi | `scripts/validate-links.mjs`, `scripts/validate-data.mjs`, les 5 guides | Fait |
| 🟢 Résolu le 22/12/2026 | **Le lecteur EPUB perdait le livre dès qu'on changeait de mode**, en production depuis la mutualisation des modules (`775cc8a`). Passer de « Pages » à « Défilement » rouvrait le livre avec son seul `id`, sans fichier ni titre : 15 s de sablier, puis une erreur. Trois autres défauts trouvés en le testant : (a) la **progression affichait toujours « 0 % »**, faute de demander à epub.js l'index des positions ; (b) un EPUB introuvable laissait 15 à 30 s de sablier, puis **effaçait la page enregistrée** du lecteur ; l'erreur s'affiche maintenant en 50 ms et la position est gardée ; (c) fermer un livre pendant son chargement empêchait d'en ouvrir un autre pendant 15 s. Le message d'erreur disait « Aperçu non disponible en local » aux visiteurs. **Mesuré : les 73 livres et articles s'ouvrent et affichent leur progression** (médiane 0,2 s, pire cas 1,1 s) ; 52 ouvertures et fermetures rapides, 0 exception. ⚠️ Vérifié **en local seulement**, sous Chromium ; Safari et iOS non testés | `assets/js/epub-reader.js`, `components/epub-reader.css`, `livres.html`, `articles.html` | Fait |
| 🟢 Résolu le 22/12/2026 | **Points mineurs m1, m2, m5 à m11, m13, m14 de l'audit.** Le plus visible : l'accueil charge **195 Ko d'images au lieu de 481** (deux WebP). Trouvé en passant : **« Aller au contenu » ne menait nulle part sur `radio.html`**, faute d'`id="main-content"`. ⚠️ **m13 se trompait** : 4 des 9 icônes « inutilisées » servaient ; les supprimer aurait vidé les boutons du lecteur audio. Le validateur ne lisait que 4 fichiers JS, il lit désormais tous les JS et les 240 pages. Retirés car plus rien ne les chargeait : la **grille horaire radio** (`radio-schedule.json`, son script, son CSS ; ôtée de la page en juin par `8f7e1c1`, et ses émissions ne correspondent pas à l'antenne réelle), `pages-meta.json`, `icons.svg`, `yt-placeholder.jpg`. Le `schedule.json` cité au §3 n'a donc plus d'équivalent | 13 pages, `nav.js`, `media-player.js`, `epub-reader.js`, `scripts/validate-data.mjs`, `scripts/generate-pages.mjs` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Le livre 1099 pesait 28,2 Mo**, contre 4 Mo au plus pour les autres : 17 photos en qualité d'impression, jusqu'à 9 Mo pièce, pour 18 Ko de texte. À 10 Mbit/s, il dépassait le délai de 15 s du lecteur et ne s'ouvrait pas. Réduit à **2,5 Mo** par `scripts/alleger-epub.py` : texte identique octet pour octet, même hauteur à l'écran (18 124 px à 375 px de large). `validate-data.mjs` avertit au-delà de 5 Mo, sans bloquer. L'original est dans l'historique Git (`8cd6748`) | `assets/books/1099.epub`, `scripts/alleger-epub.py`, `scripts/validate-data.mjs`, `CONTENT_GUIDE.md` | Fait |
| 🟡 Découvert le 22/12/2026, **à trancher par Jonathan** | **Contenus douteux, non modifiés.** (a) **« Direction Spirituelle I » (1095) et « II » (718) sont le même livre** : 100 % des paragraphes communs, et les deux PDF ont le même SHA1 `31e4a19e…`. L'un des deux tomes n'est donc pas en ligne sous son titre. **Piste du 02/01/2027** : sur l'ancien site, le tome I ouvrait un fichier nommé « Le modele divin.pdf » et le tome II « la charge d'anciens et les dons du ministère ». Le texte affiché ici aux deux endroits est le second ; le premier serait donc **déjà en ligne sous le titre « Le modèle divin » (716)**. Déduit des noms de fichiers, contenus non comparés. (b) **Vidéo 64** (« Les bienfaits de la présence de DIEU — 4ème partie ») : **non répertoriée** sur YouTube alors que le site la publie. (c) Titres différents de YouTube : vidéo 87 « La parole de puissance » (YouTube et l'audio 42 : « La puissance de la parole »), vidéo 6 « Message 3 » (YouTube : « Part1 »). (d) L'EPUB **1603** n'a aucune ponctuation (OCR), le **1783** est de qualité médiocre. (e) Les descriptions reprises de YouTube **nomment les orateurs** sur les pages de détail | `assets/data/`, `assets/books/` | Décision éditoriale |
| 🟢 Résolu le 22/12/2026 | **Les quatre dettes CSS de M2 et M3, plus m3 et m4 de l'audit.** (a) **CSS mort : 82 classes, 141 sélecteurs** (newsletter, missions, séries de vidéos, versets…), et le JavaScript qui les animait dans `main.js`. (b) `.btn-primary` désignait deux boutons : celui du bandeau s'appelle `.yt-cta-btn`. ⚠️ Cette ligne disait que `videos.html` recevait la pilule dorée : **faux**, cette page utilise `.btn-yt`. (c) `.lib-hero*` et `.lire-tab*` ont disparu : `livres.html` utilise les composants communs, d'où un seul or pour les onglets (`--gold-light`). (d) **Outfit 800 → 700** aux 15 endroits qui restaient, puisque aucun fichier 800 n'existe. `livres.css`, `audios.css` et `podcasts.css` n'avaient plus rien à dire : supprimés. **Trouvé en passant : `var(--navy)` n'a jamais été définie** ; 6 styles de titres (qui sommes-nous, partenaires, confidentialité) s'affichaient en noir, ils sont maintenant en bleu nuit. **Preuve** (`scripts/mesure-rendu-site.js`, nouveau) : 18 pages, 3 largeurs, menus ouverts compris, 35 225 éléments, 16 908 000 valeurs. Bruit de fond **0** ; après : **aucune largeur, hauteur ni position modifiée**, seulement les couleurs et la graisse déclarée ci-dessus. ⚠️ La sonde ne voit pas les survols : le halo doré qui apparaissait au survol des deux boutons du bandeau a disparu avec leur renommage. ⚠️ Vérifié **en local seulement**, sous Chromium | `assets/css/`, `assets/js/main.js`, `livres.html`, `scripts/mesure-rendu-site.js` | Fait |
| 🟢 Résolu le 29/11/2026 | **« Lire en ligne » n'ouvrait rien sur les 73 pages de détail** (57 livres + 16 articles) : le générateur émettait `#livre-<id>` / `#article-<id>`, `book-catalogue.js` n'écoutait que `#lire-<id>`. Le visiteur atterrissait en haut de la bibliothèque, sans repère. Corrigé des deux côtés — le générateur émet `#lire-`, et le catalogue accepte **aussi** `#livre-` et `#article-` pour les liens déjà partagés. ⚠️ Ne pas retirer ces alias sans vérifier l'index Google. 162 pages régénérées ; 4 parcours vérifiés en navigateur | `scripts/generate-pages.mjs`, `assets/js/book-catalogue.js` | Fait |
| 🟢 Résolu le 30/11/2026 | **La CI publiait tout le dépôt** (`path: '.'`) : les 375 journaux de `Radio/logs/`, `Radio/README.md` (qui décrit la surface du PAT du déclencheur), `CLAUDE.md`, `tasks.json` et les scripts de build étaient servis à l'URL publique et crawlables (`robots.txt` = `Allow: /`). Aucun secret en clair, mais la carte de l'automatisation à côté du site, et 26 Mo inutiles déployés à chaque push. Corrigé par une **liste blanche** dans `ci.yml` (étape « Préparer le site à publier » → `_site/`, puis `path: '_site'`) : le défaut devient « ne pas publier ». Une étape de vérification teste les **deux** risques opposés — fuite d'un fichier interne, et page du `sitemap.xml` absente du site. Les 3 cas d'échec provoqués échouent bien (code 1) ; l'état sain donne **373 fichiers, 46 Mo** (contre 72), et `_site` servi en local répond 200 sur les 13 pages, les pages générées et les 57 EPUB, 404 sur tous les documents internes, lecteur EPUB compris | `.github/workflows/ci.yml`, `.gitignore` | Fait, **confirmé sur GitHub Actions le 02/12/2026** : le déploiement de `main` après la fusion de la PR 27 (run 46927992175, 3 jobs verts) affiche « 374 fichiers, 46M, 0 fuite, 0 page manquante » (373 en local + la page `audios_036`), et le site en ligne (`angorafoot-jojo.github.io/site-web/`) répond 200 sur les pages audio et 404 sur `CLAUDE.md`, `tasks.json`, `Radio/README.md` et l'audit. Avant cette date, seule la vérification locale existait : sur une PR, le job de déploiement est ignoré (`if: push` sur `main`), donc **la CI d'une PR ne teste jamais la liste blanche**. ⚠️ **Toute nouvelle page à la racine doit être ajoutée à la liste blanche**, sinon la vérification refuse le déploiement (elle nomme le fichier manquant) |
| 🟢 Résolu le 30/11/2026 | **Slugs en double : 7 contenus sans page propre — et un visiteur qui entendait le mauvais message.** `videos.json` avait 6 doublons francs (enregistrements identiques au seul `id` près, affichés deux fois dans la liste) : supprimés. `audios.json` avait 1 collision entre **deux contenus différents**, et la cause était plus profonde qu'un slug : id 12 et id 15 partageaient **aussi le `src`**. Remontée à la source, l'erreur est dans `scripts/migration-cdn-audio.csv`, où deux titres distincts portent le même `drive_id` (`19PrBex…`) — la migration a donc téléchargé deux fois le même fichier Drive et n'en a envoyé qu'un. **Corrigé le 01/12/2026 — la lecture du 30/11 était inversée.** Le `drive_id` dupliqué `19PrBex…` est le fichier du **repos** (« Entrer dans Son repos introduction générale Part 2.mp3 », 44,2 Mo, 48:19) : la ligne fautive du CSV est la **13** (Espérance), pas la 16. Le MP3 resté sur B2 sous `audios_007_…esperance-partie-2` contenait donc le message du **repos** (SHA1 `26d3c549…`, identique au fichier téléchargé depuis `19PrBex…`) : la page de l'**espérance** partie 2 faisait entendre le mauvais message, et c'est l'espérance partie 2 qui n'a jamais eu son MP3 sur B2 (les 5 noms testés en 404 étaient ceux du repos, qui existait sous un autre nom). L'entrée id 15 avait été retirée de `audios.json` le 30/11 par précaution. ⚠️ Le `slug` **est** le nom du fichier CDN : vérifié, identique pour les 42 entrées — on ne peut donc pas corriger l'un sans l'autre. Effet de bord mesuré : le `sitemap.xml` déclarait **7 URL en double** à Google, désormais 0 (245 → 238 URL, puis 239 avec la page `audios_036` restaurée le 01/12). Garde-fou ajouté : `validate-data.mjs` refuse désormais un `slug` dupliqué **et** un pointeur média (`src`, `epub`, `pdf`, `youtube_id`) partagé — testé en rejouant les données fautives : **14 erreurs, code de sortie 1**, la CI aurait bloqué | `assets/data/videos.json`, `assets/data/audios.json`, `scripts/validate-data.mjs` | Fait le 01/12/2026 : le vrai MP3 de l'espérance partie 2 (`1hmnleOnxdUcH-XVCnfa6PRcEM_P_KjD6`, 36:52, 35 399 125 o) remplace `audios_007` sur B2 ; l'intro repos partie 2 est en ligne sous `audios_036_entrer-dans-son-repos-intro-partie-2` (46 388 525 o, 48:19) — SHA1 et tailles de B2 = fichiers locaux, vérifiés. `audios.json` : id 12 → 36:52, id 15 restauré avec le slug `audios_036_…` (on ne renumérote pas : le slug EST le nom CDN, `audios_015` est pris par les doctrines). CSV (ligne 13) et `download-drive-audio.py` corrigés. ⚠️ Le fichier Drive de l'espérance partie 2 est **privé** (HTTP 302 en anonyme) : le script ne peut pas le télécharger, il a été récupéré par le navigateur connecté. ⚠️ **Ne pas lancer le script depuis un autre clone** : `~/site-web` a l'ancienne version et retélécharge le mauvais fichier. ⚠️ Le connecteur Drive refuse toujours chaque appel (« requires authentication ») alors qu'il se dit « connected » : les lectures Drive de cette correction ont été faites dans Chrome. **Leçon : la déduction « par élimination » du 30/11 (ligne 16 fautive) était fausse — seul le nom du fichier Drive tranchait.** **En ligne depuis le 02/12/2026** (PR 27 fusionnée) : les pages `audios_007` (36:52) et `audios_036` (48:19) répondent 200 avec la bonne durée, et B2 sert toujours les SHA1 `4b339538…` et `26d3c549…`. ⚠️ **Jamais écoutés dans un navigateur** : seuls les en-têtes, tailles et SHA1 sont vérifiés, et un visiteur qui a déjà lu l'ancien `audios_007` peut le garder en cache un moment. Reste : `podcasts_021` renvoie 404 sur Drive ; les noms suggérés du CSV (`audios_004`…`041`) ne sont pas ceux de B2 |
| 🟢 Résolu le 02/12/2026, **chiffres refaits le 03/12/2026** | **Couvertures de la bibliothèque : 8 dégradés recopiés 3 fois, et des badges illisibles.** Les 8 règles `.gc-1`…`.gc-8` existaient à l'identique dans `style.css`, `livres.css` et `articles.css` ; or `book-catalogue.js` ne tourne que sur `livres.html` et `articles.html`, et les CSS de page se chargent **après** `style.css` — la copie de `style.css` était donc du code mort sur 11 pages sur 13 et inopérante sur les 2 autres. Remplacées par une définition **unique** dans `style.css` (vérifié à l'exécution le 03/12 : sur `livres.html` comme sur `articles.html`, les règles `.gc-N` ne sont plus servies que par `style.css?v=covers-1`) : 2 textures de lin partagées (`assets/images/covers/`, **42,4 Ko pour les 73 contenus** — 43 418 o, 2 requêtes, HTTP 200, relevés au Resource Timing sur les 2 pages) déclinées en 6 variantes par `background-blend-mode`. Les badges EN + EPUB, qui se superposaient **exactement** au même `top/right` sur le seul livre anglais, sont séparés : vérifié à 360 px et en desktop, sans chevauchement ni débordement de carte. ⚠️ **Deux chiffres du 02/12 ne se reproduisent pas** — ils étaient annoncés sans script versionné. Mesure refaite le 03/12 et désormais rejouable (`scripts/mesure-contraste-couvertures.js`, à coller dans la console sur `livres.html`) : (a) pire contraste de titre **5,76:1** et non 4,75:1 — le 4,75 était plus prudent que la réalité, donc sans danger ; (b) **3 des 24 combinaisons badge × dégradé échouaient à l'AA avant**, pire cas 4,03:1 — et non « 14 des 24, jusqu'à 3,06:1 ». Le défaut était réel mais trois fois plus petit qu'écrit. **État mesuré après le correctif : 0 titre et 0 badge sous le seuil AA de 4,5:1** — titres de 5,76:1 à 10,05:1 (pire pixel sur la bande 0,17–0,83 du titre le plus long, balayée sur 7 tailles de carte, de la carte mobile réelle 153×170 aux proportions 0,85–1,45), badges de **8,80:1 à 12,59:1** sur les 18 combinaisons (3 types × 6 couvertures ; seuil 4,5:1 car le texte fait 10,88 px en graisse 800). Méthode : on fait rendre la CSS réelle par le navigateur dans un `<foreignObject>` SVG puis on relit le canvas — aucune API ne permet de relire les pixels d'un `background-image`. Validée en comparant 6 points à une vraie capture d'écran : écart de 1 à 6 sur 255, sauf sous un badge. Couleurs en dur dans les 3 fichiers : 171 → 129 occurrences, 69 → 59 teintes — exact, **mais cela ne compte que l'hexadécimal** ; les littéraux `rgb()`/`rgba()`, eux, montent de 178 à 193 occurrences et de 72 à 85 teintes, si bien que le total des teintes distinctes **augmente** (141 → 144). Reproduire : `grep -hoiE '#[0-9a-f]{3,8}\b' assets/css/style.css assets/css/pages/livres.css assets/css/pages/articles.css \| wc -l` | `assets/css/style.css`, `assets/css/pages/livres.css`, `assets/css/pages/articles.css`, `assets/images/covers/`, `scripts/mesure-contraste-couvertures.js` | Fait — ⚠️ vérifié en local seulement (console propre, 0 erreur, 0 violation CSP ; focus clavier intact, la couverture est un `div` non focusable), **pas encore en production** |
| 🟢 Résolu le 22/12/2026 | **`style.css` découpé : 1 250 → 318 lignes.** `navigation.css` (nouveau, lié sur les 240 pages) contient tout ce que `nav.js` écrit : en-tête, menus, pied de page. Ce qui ne servait qu'à l'accueil est passé dans `pages/index.css`, les couvertures dans `components/library.css`. Critère de rangement : **qui s'en sert**, pas à quoi ça ressemble. ⚠️ **Couper un CSS change l'ordre de la cascade** : 4 cartes de l'accueil avaient perdu leur animation d'entrée, et c'est la mesure qui l'a vu, pas la relecture. **Preuve** : 829 règles après contre 833 avant, les 4 en moins étant des doublons exacts ; 27 052 800 valeurs comparées, survols et focus simulés compris. Seul écart : au clavier, les liens du menu gardent leurs coins de 4 px au lieu de passer à 2. CSS commun à toutes les pages : **41,4 → 26,6 Ko** (non compressé), contre une requête de plus ; **le temps gagné n'a pas été mesuré** | `assets/css/`, les 13 pages, `scripts/generate-pages.mjs`, `scripts/mesure-rendu-site.js` | Fait |
| 🟢 Résolu le 21/12/2026 | ~~Composant `.type-tabs` dupliqué~~ — **5 fichiers et non 3**, extrait dans `components/type-tabs.css` par M2. `.lire-tab*`, la même barre sous un autre nom, l'a rejoint le 22/12/2026 | `assets/css/components/type-tabs.css` | Fait |
| 🟢 Résolu le 22/12/2026 | **La CI ne voyait pas les défauts que l'audit a trouvés à la main.** Deux contrôles ajoutés. `validate-pages.mjs` : 19 règles sur les 240 pages (un seul `<h1>`, cible du lien d'évitement, balises de partage, canonical, `nav.js` avec `main.js`, boutons nommés, présence au sitemap et dans la liste blanche…). **Chaque règle a été éprouvée** en provoquant le défaut : 19 sur 19 détectés. `validate-css.mjs` : variables lues mais jamais définies, animations et fichiers introuvables ; rejoué sur `main`, il retrouve les 8 variables fantômes de `detail.css` (M1) et `--navy`. ⚠️ Ces contrôles lisent les fichiers, pas l'écran : ni le contraste, ni le clavier, ni ce que le JavaScript écrit | `scripts/validate-pages.mjs`, `scripts/validate-css.mjs`, `.github/workflows/ci.yml` | Fait |
| 🟢 Corrigé le 26/12/2026 | **Lecteur audio : cinq petits défauts.** (a) Podcasts annonçait 24 enseignements pour 23, Articles « 15 » pour 16 ; `validate-pages.mjs` **avertit** désormais si un nombre écrit dans une page ne correspond plus aux données (sans bloquer : ajouter un contenu ne doit pas arrêter un contributeur). (b) Au-delà d'une heure, « 3:16:38 » devenait « 196:37 » au lancement ; les 65 durées des données ressortent à l'identique. (c) Bordure grise du navigateur sur les boutons ronds. (d) **À plus de 768 px, le bouton de lecture et le lien de téléchargement recevaient le focus clavier en restant transparents.** (e) Sur téléphone, la barre de progression n'avait que **23 px** à 375 px de large ; sur sa propre ligne, elle en a **243**. Vérifié en ligne dans Chrome le 26/12 | `assets/js/utils.js`, `assets/js/media-player.js`, `assets/css/media-player.css`, `podcasts.html`, `articles.html`, `scripts/validate-pages.mjs` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Textes faux relevés avec Jonathan.** « 11 800+ abonnés · Nouveaux messages chaque semaine » sur Vidéos : la chaîne YouTube affiche **833 abonnés** (relevé le 28/12) et ne publie pas toutes les semaines. « Présence dans 43 pays », au pied des 240 pages : aucune source dans le dépôt, retiré ; à remettre si Jonathan en a la preuve. « Radio Prophétique FM », « Archives complètes », « Versets commentés » sur l'accueil ; formulaire et Google Fonts, supprimés depuis, dans Confidentialité, où Sentry manquait ; notes de développeur sur Nouveau. Cette page présentait aussi comme « dernier ajout » une vidéo de 02/2021 : c'est maintenant la plus récente par sa `date` (02/2022). ⚠️ **Ne pas écrire dans une page un chiffre venu d'un autre site** : rien ne le tient à jour. ⚠️ À trancher : la chaîne compte **426 vidéos, le site en montre 89**, la plus récente du 25/02/2022 | `videos.html`, `index.html`, `nouveau.html`, `confidentialite.html`, `assets/js/nav.js`, `assets/js/pages/nouveau-init.js` | Fait |
| 🟢 Corrigé le 26/12/2026 | **Page Nouveau : au-dessus de 900 px, les listes audio n'occupaient que le tiers gauche** (259 px sur 805), et leurs 6 titres étaient coupés. `.row-grid` réservait trois colonnes à trois cartes, remplacées le 04/07 (`9be576a`) par une seule liste ; grille retirée. Mesuré à 8 largeurs, de 320 à 1 440 px : 0 titre coupé dès 768 px, 0 débordement, rien de changé sous 900 px. Vérifié en ligne dans Chrome le 26/12. | `assets/css/pages/nouveau.css`, `nouveau.html` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Titres audio coupés sur téléphone** : à 375 px, 40 sur 42 (audios), 22 sur 23 (podcasts), 6 sur 6 (nouveau) finissaient par « … ». Jusqu'à 768 px, le titre occupe maintenant toute la largeur ; la série et la durée passent dessous. Mesuré à 11 largeurs, de 320 à 1 280 px, sur les 3 pages : **0 titre coupé, 0 débordement**. Contrepartie : à 375 px, les listes sont plus longues (audios +27 %, podcasts +37 %, nouveau +31 %). Vérifié en ligne dans Chrome le 28/12 ; Safari et iPhone non testés | `assets/css/media-player.css` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Sur écran tactile, le lien de téléchargement des messages était invisible** (0 visible sur 42 à 375 px) : il n'apparaissait qu'au survol d'une souris. Au-dessus de 768 px, le bouton de lecture était dans le même cas. Les deux restent affichés quand l'écran n'a pas de souris (`hover: none`) ou fait 768 px au plus, et la zone à toucher du lien passe de 30 à 44 px sans agrandir la ligne. Mesuré sans souris à 8 largeurs, de 320 à 1 280 px, sur les 3 pages : tous visibles, 0 chevauchement ; avec une souris, rien de changé. Vérifié en ligne dans Chrome le 28/12 jusqu'à 768 px ; au-dessus, en local seulement, tactile simulé. Le lien **ouvrait** alors le MP3 dans un onglet au lieu de l'enregistrer : corrigé le même jour, voir « Les 65 messages audio s'enregistrent » | `assets/css/media-player.css` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Page Nouveau : titres de section écrasés sur téléphone.** À 375 px, « Derniers messages audio » et « Dernières séries podcast » n'avaient que 144 et 140 px sur 329, donc trois lignes, parce que le lien voisin ne se coupe pas. `flex-wrap: wrap` : le lien passe dessous dès que les deux ne tiennent plus côte à côte. Mesuré à 14 largeurs, de 320 à 1 440 px : ces deux titres sur une ligne partout, 0 débordement, rien de changé dès 680 px. Vérifié en ligne dans Chrome le 28/12 ; Safari et iPhone non testés | `assets/css/pages/nouveau.css`, `nouveau.html` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Page Nouveau : la pastille « En direct » de la radio s'affichait tout en haut à gauche de la page**, à toutes les largeurs. `.highlight-badge` est en `position: absolute`, et sa carte (`.live-panel`) n'avait pas de `position: relative`. Mesuré à 12 largeurs, de 320 à 1 440 px : dans la carte partout, sans toucher le titre, 0 débordement. Recherché sur 18 pages types à 375 et 1 280 px : c'était le seul élément dans ce cas. Vérifié en ligne dans Chrome le 28/12 | `assets/css/pages/nouveau.css`, `nouveau.html` | Fait |
| 🟢 Corrigé le 28/12/2026 | **En défilement (mode par défaut sous 900 px), un livre ou un article restait bloqué sur son premier chapitre**, le plus souvent la page de titre. Signalé par Jonathan sur iPhone. **70 contenus sur 73 étaient concernés** (tous sauf les 3 livres d'un seul chapitre). ⚠️ Le contrôle du 22/12, « les 73 s'ouvrent et affichent leur progression », ne l'avait pas vu : il vérifiait l'ouverture, pas qu'on puisse lire la suite. Cause : le gestionnaire `default` d'epub.js n'affiche qu'un chapitre ; il faut `manager: 'continuous'`. Trouvé en testant : (a) **la reprise de lecture reculait à chaque ouverture** en mode Pages (58 %, puis 32, 21, 11, 5 %), parce que le thème agrandissait le texte après le placement ; (b) le zoom faisait perdre le passage lu ; (c) à 375 px, le bouton Fermer sortait de l'écran. ⚠️ `overflow-anchor: none` sur `.epub-container` est nécessaire : sinon Chrome et epub.js compensent tous les deux et la reprise saute à la fin du livre. **Mesuré à 375 px, 73 contenus sur 73**, sous Chromium et avec le moteur WebKit de macOS (celui de Safari) : fin du texte atteinte, 100 % affiché, 0 erreur. ⚠️ « Reprise à moins d'un écran », écrit ici d'abord, était faux : un paragraphe plus haut que l'écran reprend à son début, soit jusqu'à 963 px d'écart (remesuré le 28/12). Vérifié en ligne dans Chrome le 28/12 ; livre long lu sans problème sur un vrai iPhone le 30/12 | `assets/js/epub-reader.js`, `components/epub-reader.css` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Le lecteur chargeait tout le livre d'un coup en défilement**, conséquence de la correction ci-dessus. Avec un livre d'essai de 120 chapitres (aucun EPUB du site n'est aussi long) : première ligne au bout de **8,8 s, écran figé 6,4 s**, 120 chapitres dans la page ; après : **0,1 s, 9 ms, 1 chapitre** (Mac, WebKit, 375 px). `epub-defilement.js` ne garde que les chapitres à moins de 6 écrans. Un chapitre éloigné est **vidé mais garde sa hauteur** : epub.js, lui, le retire et corrige la position, ce qui fait sauter le texte. **Mesuré sur les 73 contenus** (`scripts/mesure-lecteur.js`, nouveau) : 0 saut, 0 écran vide, début et fin atteints, 7 chapitres au plus dans la page (31 avant). Mode Pages : 73 sur 73 identiques. Trouvé en testant : (a) **le délai de 15 s comptait le téléchargement** : à 10 Mbit/s, le livre 1099 (28 Mo) affichait « Ce livre n'a pas pu s'ouvrir ». L'avancement s'affiche maintenant, l'abandon ne vient qu'après 20 s sans rien recevoir, et fermer arrête le téléchargement ; (b) **tourner le téléphone pendant l'ouverture laissait une page blanche** : 25 fois sur 28 avant, 0 sur 160 après. ⚠️ Un EPUB est une archive : le fichier est toujours téléchargé en entier, et un chapitre n'est jamais découpé. Vérifié en ligne le 28/12 avec le moteur WebKit de macOS et dans Chrome, ce qui a révélé le défaut de la ligne suivante ; livre long lu sans problème sur un vrai iPhone le 30/12 | `assets/js/epub-defilement.js`, `assets/js/epub-reader.js`, `livres.html`, `articles.html` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Après un grand saut, le lecteur gardait l'ancienne page en mémoire**, défaut introduit le même jour par le chargement au fil de la lecture. epub.js relève la page lue 20 ms après la fin du défilement ; si le chapitre est encore vide, il ne trouve rien et n'y revient pas. Le pourcentage restait faux, et le livre fermé à ce moment-là rouvrait au mauvais endroit. `epub-defilement.js` fait relever la page une fois le texte arrivé. ⚠️ **Un ordinateur rapide cachait le défaut** : l'essai d'avant fusion donnait 73 contenus sur 73 sans erreur, et c'est l'essai en ligne qui l'a montré. Processeur ralenti 6 fois sous Chrome, 375 px : 7 pages fausses sur 81 sauts avant, 0 sur 81 après. Ralenti 20 fois, la bonne page arrive en 2,7 s au pire ; avant, elle n'arrivait jamais dans 4 sauts sur 15 (attente de 8 s). `scripts/mesure-lecteur.js` contrôle maintenant ce cas. Corrigé au passage : tourner l'écran pendant l'ouverture levait une `TypeError` sans effet visible (`epub-reader.js`, plus ancien) ; 0 sur 160 ouvertures après. Vérifié en ligne le 28/12 : 0 page fausse sur 81 sauts sous Chrome ralenti 6 fois, 73 contenus sur 73 avec le moteur WebKit de macOS. Livre long lu sans problème sur un vrai iPhone le 30/12, sans y vérifier ce cas précis (grand saut, puis fermeture) | `assets/js/epub-defilement.js`, `assets/js/epub-reader.js`, `scripts/mesure-lecteur.js` | Fait |
| 🟢 Résolu le 22/12/2026 | **La page Confidentialité faisait 1 328 px de large sur un téléphone de 375.** En production aussi. Cause : `grid-template-columns: 1fr` s'élargit jusqu'à contenir le sommaire, qui tient sur une seule ligne ; `minmax(0, 1fr)` l'en empêche. À 320 px, quatre autres pages dépassaient de 4 à 46 px (articles, livres, vidéos, qui sommes-nous). **Mesuré : 17 pages types à 320, 375 et 768 px, soit 51 relevés, 0 débordement** (`scripts/mesure-debordement.js`, nouveau). ⚠️ La phrase « responsive mobile sur toutes les pages » figurait plus bas depuis des mois : elle était fausse. ⚠️ Vérifié **en local seulement**, sous Chromium | `confidentialite.css`, `qui-sommes-nous.css`, `videos.css`, `components/library.css`, `qui-sommes-nous.html` | Fait |
| 🟢 Résolu le 22/12/2026 | **Contrastes : 26 styles de texte sous le seuil AA, dont un titre invisible.** Sur la page 404, « Cette page est introuvable » était noir sur noir (1:1). Sur l'accueil, le badge et l'icône de la carte « Louange » étaient noirs sur violet (1,22:1) : la règle CSS oubliait cette carte. Le reste : l'or `--gold` sur fond clair (3,02:1) et les blancs trop transparents sur fond bleu. **Mesuré sur 18 pages types, 2 largeurs, 3 687 textes : 26 styles en défaut avant, 0 après** (`scripts/mesure-contraste-site.js`, nouveau). Les textes posés sur la photo de l'accueil ont été jugés sur les pixels d'une capture à 1 280 px : pire cas des petits textes 4,76:1. ⚠️ **Règle à retenir : `--gold` ne sert jamais de couleur de texte sur fond clair, ni de fond sous un texte blanc ; prendre `--gold-deep`.** Sur fond bleu ou violet : `--color-on-dark` et `--gold-pale`. ⚠️ Non mesurés : les survols, les messages d'erreur du lecteur, Safari | `assets/css/` (16 fichiers), `qui-sommes-nous.html`, `scripts/mesure-contraste-site.js` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Page Louange refaite sur le modèle de Vidéos.** Elle mélangeait des vidéos, des cartes violettes sans image et un renvoi vers les messages audio. Les 4 cantiques lus depuis Google Drive sont aussi sur la chaîne YouTube, sous le même titre : les 14 ont maintenant leur image et leur durée, et **plus rien ne vient de Drive** (retiré de la CSP). Cartes partagées avec Vidéos : `video-cards.js` et `components/video-cards.css`. La lecture reste sur place. Mesuré : Louange à 12 largeurs, 0 débordement, 0 titre coupé ; Vidéos, 905 éléments à 3 largeurs, **0 écart** avec la version en ligne. Louange essayée aussi avec le moteur WebKit de macOS. Vérifié en ligne dans Chrome le 28/12 : 14 cantiques sur 14 s'ouvrent, à 4 largeurs. Les 4 vidéos, rapprochées par leur titre, ont été validées par Jonathan le 28/12. À trancher : au moins 6 autres cantiques de la chaîne ne sont pas sur le site | `louange.html`, `videos.html`, `assets/js/video-cards.js`, `components/video-cards.css`, `assets/data/louange.json`, `scripts/csp.mjs` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Juste après une mise en ligne, une page pouvait afficher « undefined » et des images vides.** Vu dans Chrome après la refonte de Louange. GitHub Pages fait garder chaque fichier 10 minutes ; le code a une version (`?v=`), pas les données, donc le nouveau code recevait l'ancien `louange.json`. `EduRoyaume.loadJson()` (`utils.js`), seule fonction qui charge `assets/data/`, ajoute à l'adresse les versions des scripts de la page : quand le code change, les données sont redemandées. ⚠️ **`cache: 'no-cache'`, la première idée, créait le mélange inverse** (page gardée en mémoire, données neuves). Mesuré sous Chrome avec un cache de 10 minutes, dans 4 situations : 2 pages cassées avant, 1 avec `no-cache`, **0** avec la solution retenue. 8 pages à 2 largeurs identiques à la version en ligne. Un ajout de contenu seul met toujours jusqu'à 10 minutes à arriver chez un visiteur déjà venu. Vérifié en ligne le 28/12 : 8 pages à 2 largeurs sous Chrome, 8 pages avec le moteur WebKit de macOS | `assets/js/utils.js`, 6 scripts, `scripts/validate-pages.mjs` | Fait |
| 🟢 Corrigé le 28/12/2026 | **Les 65 messages audio s'enregistrent au clic**, au lieu de s'ouvrir dans un onglet. Le navigateur n'enregistre un fichier venu d'un autre site que si celui-ci envoie `Content-Disposition: attachment` ; B2 ne l'envoyait pour aucun. B2 garde cette demande avec chaque fichier : pas de réglage au niveau du bucket, et la demander dans l'adresse est refusé sans authentification. `scripts/telechargement-audio.py` recopie donc chaque MP3 sur lui-même, chez B2, avec la demande en plus. **Comparé avant et après, 65 sur 65** : adresse, SHA1, taille et type identiques. Vérifié en ligne sous Chrome : 9 liens essayés sur 3 pages, 9 enregistrés, 0 onglet ouvert ; lecteur du site : 4 messages, durée et saut bons, sous Chrome et avec le moteur WebKit de macOS. ⚠️ **À relancer après chaque ajout de message** (sans option, il dit lesquels restent à faire). Téléchargement et écoute essayés avec succès sur un vrai iPhone le 30/12. **Anciennes copies : depuis le 02/01/2027, le bucket les efface seul 30 jours après leur remplacement** (« Keep prior versions », réglage relu après rechargement) et garde toujours la version actuelle. Relevé avant : 132 fichiers, 6,7 Go, soit 2 versions pour 64 messages, 3 pour `audios_007`, 1 copie d'essai. ⚠️ **Un message remplacé par erreur n'est donc récupérable que 30 jours.** ⚠️ À vérifier, la documentation ne dit pas si la règle prend les copies déjà là : la plus ancienne de `audios_007`, remplacée le 01/12, doit partir la première (131 fichiers), les 65 autres vers le 28/01/2027 (66 fichiers, environ 3,4 Go). Reste `essai-telechargement.mp3`, à supprimer à la main | `scripts/telechargement-audio.py`, `CONTENT_GUIDE.md`, bucket `audio-site-web` | Fait |
| 🟢 Réglé le 29/12/2026 | **Le compte B2 était plafonné à 1 Go de téléchargement par jour**, soit une vingtaine d'écoutes complètes (51 Mo en moyenne, 3 340 Mo pour 65 messages). Ce n'était pas une limite de Backblaze mais un réglage du compte, à 0 $. **Relevé à 1 $ par jour**, avec l'accord de Jonathan : la page « Caps & Alerts », relue après rechargement, affiche **101 Go par jour**, soit environ 2 000 écoutes. ⚠️ **Ce qui compte** : écouter autant que télécharger, plus les 69 PDF, qui sont sur le même compte. Pas les EPUB lus en ligne, ni les vidéos, ni la radio. Coût d'après la grille de Backblaze : gratuit jusqu'à 3 fois le stockage par mois, puis 0,01 $ le Go, donc environ 1,50 $ par mois pour 100 écoutes par jour, et 30 $ par mois au pire, plafond atteint tous les jours. Le plafond de **stockage** reste à 0 $ (10 Go gratuits ; 6 Go affichés le 29/12). ⚠️ Une carte bancaire est maintenant liée au compte : si elle expire, vérifier que l'audio répond encore. Au-delà de quelques centaines d'écoutes par jour, comparer avec Cloudflare R2, où la sortie est gratuite mais qui demande de gérer le domaine chez Cloudflare. ⚠️ Jamais observé : d'après la doc, plafond atteint, B2 refuse les fichiers (403 `download_cap_exceeded`) jusqu'à minuit GMT | Compte Backblaze | Fait |
| ➖ Décidé le 22/12/2026 | **Trois optimisations écartées, chiffres à l'appui.** (a) **Minification** (T31) : les fichiers de `assets/js/` pèsent ensemble 30,9 Ko une fois compressés, le CSS commun 7,2 Ko ; quelques Ko à gagner, contre une étape de build et du code illisible en production. (b) **Versionner les JSON** de `assets/data/` : GitHub Pages les garde en cache **10 minutes** (`cache-control: max-age=600`, relevé le 22/12). Les versionner obligerait les contributeurs à relancer deux scripts après chaque ajout de contenu. (c) **Tests d'accessibilité automatiques** (T38) : ils demandent un navigateur et une dépendance en CI ; `validate-pages.mjs` couvre ce qui se lit dans le fichier | CI | À revoir si l'hébergeur change |
| 🟢 Résolu le 24/11/2026 | Déclencheur externe cron-job.org — 40 nuits de panne (token expiré le 15-16/10, puis jobs désactivés par cron-job.org et **impossibles à réactiver**). Réglé en **recréant 2 jobs neufs**. **5 nuits consécutives vérifiées le 29/11** (24→25 au 28→29) : rotation entre 23:30:54 et 23:31:03 UTC, reset entre 00:01:10 et 00:01:16, les 10 runs en `workflow_dispatch` et en succès ; rapports du 25 au 27/11 : ponctualité ✅, 0 double message | cron-job.org + `.github/workflows/radio-rotation.yml`, `radio-midnight-reset.yml` | Fait — les 5 jobs (rotation, reset, garde ×3) tournent et sont vérifiés |
| 🟢 Résolu le 26/11/2026 | Issue #18 (déclencheur, ouverte le 17/10, 11 occurrences) **fermée** le 26/11 à 15h59 UTC avec le relevé des 2 nuits en `workflow_dispatch` (24→25 : 23:30:54 / 00:01:10 ; 25→26 : 23:31:03 / 00:01:13). Plus aucune issue d'alerte ouverte → l'alerte du déclencheur est réarmée | GitHub Issues | Fait — garder le réflexe : une issue d'alerte laissée ouverte bâillonne les suivantes (déduplication par sujet) |
| 🟢 Mesuré le 29/11/2026 | Garde de frontière : ses 3 déclencheurs externes (06h01/12h01/18h01 UTC) existent depuis le 25/11/2026 — elle part à +1 min des frontières au lieu de +1 à +5 h. **9 runs ponctuels vérifiés (06:01:1x / 12:01:1x / 18:01:1x, tous en succès), 0 doublon retiré.** Mais les rapports des 25, 26 et 27/11 affichent **0 double message** : il n'y avait rien à retirer. Le doublon est surtout une *conséquence* de la rotation en retard (0,13/j avant la panne, 1,62/j pendant, 0,00/j depuis) — surtout, pas uniquement : 5 journées de septembre en ont eu déclencheur fonctionnel, donc la garde n'est pas inutile | `.github/workflows/radio-boundary-guard.yml` | Rien à faire — la garder comme filet. ⚠️ Son log n'est commité que si elle retire un doublon : « pas de `boundary_watch_*.log` » veut dire « rien retiré », pas « pas exécuté ». Vérifier par `gh run list --workflow radio-boundary-guard.yml` |
| 🟢 Résolu le 26/11/2026 | Le verdict quotidien restait ❌ pour un non-événement : la rafale de la rotation du soir (47 événements à 23:32:59 le 25/11) tombait hors de la fenêtre « ATTENDU », calée uniquement sur la rotation de la veille | `Radio/playback_report.py` | Fait : `evening_rotation_time()` lit `plans/plan_<J+1>.json` et ouvre une 2e fenêtre. Rejoué sur les données réelles du 25/11 : 47 incidents → 0 (3 tests ajoutés, 179 verts). **Confirmé en production** les 26 et 27/11 (306 et 313 événements absorbés, `serveur : 0 incident`, fenêtre « la rotation du soir, qui prépare le lendemain » visible au rapport) |
| 🟢 Résolu le 29/11/2026 | **Le rapport accusait cron-job.org pour un job lent.** Dès qu'un retard dépassait 15 min, le bloc `PONCTUALITÉ` écrivait « le déclencheur externe (cron-job.org) n'a pas répondu et le cron GitHub de secours a rattrapé en retard » — une cause qu'il ne peut pas observer, puisqu'il ne voit jamais l'heure de **départ** d'un job, seulement la fin de la rotation (`generated_at` du plan) et l'heure du restart. Le 28/11 il l'a écrit pour une rotation partie à **23:30:59 en `workflow_dispatch`**, qui avait seulement duré **966 s au lieu des ~330 s** des nuits voisines ; le secours, lui, n'est parti que le lendemain à 05:14:30. Les deux moitiés de la phrase étaient fausses, et le ❌ ne portait sur aucun événement d'antenne (0 coupure, 0 doublon, 0 incident serveur, reset confirmé à 00:02:12). **Même famille que Sentry et que le healthcheck de juillet — un message net et faux, ici inversé : le système crie au loup et désigne un innocent.** Corrigé : le rapport énonce ce qu'il mesure, puis ne déduit que ce que les données portent (plan écrit avant minuit ⇒ le déclencheur a bien tiré, le secours n'ayant jamais atterri avant 03h sur ce dépôt), et renvoie à `gh run list` pour le reste. Un retard dont le plan était prêt avant minuit passe de ❌ à ⚠️, en restant affiché. **Rejoué sur les 155 plans archivés : 39 des 40 retards gardent leur ❌, seul le 28/11 bascule** | `Radio/playback_report.py`, `Radio/test_playback_report.py` | Fait — 3 tests ajoutés, 73 verts |
| 🟢 Corrigé le 29/12/2026 | **Un raté de GitHub avait produit deux fausses alertes radio en une nuit** (issues 59 et 61). Le 28/12 à 23h38 UTC, la rotation était à l'antenne mais GitHub a refusé deux fois de l'enregistrer. L'alerte disait « la radio diffuse les blocs de la veille », puis le secours, en refaisant la rotation, a accusé cron-job.org, parti à 23:31:03. (a) Les cinq tâches qui écrivent dans le dépôt recopiaient la même ligne, avec deux essais en 9 s ; elles partagent `pousser.sh`, **7 essais sur un peu plus de 5 min**. (b) Les alertes de la rotation et du reset nomment l'étape fautive. (c) L'alerte du déclencheur vérifie son lancement avant de l'accuser. ⚠️ Trouvé en écrivant : **quand la rotation échoue vraiment, la radio peut avoir des blocs vides**, puisqu'elle les vide tous avant de les remplir ; l'ancien texte rassurait à tort. **33 essais ajoutés (230 verts), dont 30 échouent sur l'ancien code** : `python3 -m pytest Radio/test_workflows.py -q`. ⚠️ Vérifié avec un faux GitHub ; un vrai refus de GitHub ne se provoque pas | `.github/scripts/pousser.sh`, `.github/actions/alerte-declencheur/action.yml`, 5 workflows `radio-*.yml`, `Radio/test_workflows.py` | Fait |
| 🟢 Expliqué le 22/12/2026 | **Le « trou d'antenne de minuit » n'a jamais été un silence.** Les jingles de `000_TRANSITION` le remplissent, mais l'historique d'AzuraCast ne les journalise pas : le rapport accusait son propre angle mort. Confronté au journal de Liquidsoap sur les **89 rapports** du 22/09 au 20/12 : 18 journées avec un « trou » entre 00:00 et 00:05, **0 sans preuve de diffusion** — reproduire : `python3 Radio/verifier_trous_minuit.py`. La seule vraie coupure est le redémarrage de l'AutoDJ, **4 à 12 s**. Le rapport écrit désormais « 🎵 PUIS JINGLES DE TRANSITION », et ne requalifie rien sans preuve du serveur. ⚠️ **Le créneau élargi à 5 min le 01/12 corrigeait donc un faux problème**, et il retarde le message du jour : début médian 00:03:30 avant, **00:06:09** après. **Ramené à 2 min le 22/12/2026 à 16h13 UTC** (AzuraCast relu : `0->2` et `2->559` ; `EXPECTED_SLOTS` : PR 41). ⚠️ Prouvé par le journal du serveur, **pas à l'oreille** | `Radio/playback_report.py`, `Radio/verifier_trous_minuit.py`, `Radio/PROCEDURE_TROU_DE_MINUIT.md` §0 | Fait — vérifier après 14 nuits que le message du jour recommence vers 00:03:30 |
| 🟢 Expliqué le 22/12/2026 | **Dernière louange de la nuit tronquée ou suivie d'un trou** (`BLOC_E_LOUANGE_NUIT`, 23h5x) : même cause. Les **25** coupures relevées autour de minuit sur 89 rapports tombent toutes au redémarrage prévu de l'AutoDJ, et les vides qui suivent sont remplis par les jingles de transition. **1 seul vide reste sans preuve** : 31/10/2026, +94 s, pendant la panne du déclencheur | `Radio/PROCEDURE_TROU_DE_MINUIT.md` §0 | Rien à corriger |
| 🟢 Planifié | Documentation trompeuse : statuts écrits à la main, chiffres sans date | `Radio/README.md`, ce fichier | Pistes dans `Radio/AUDIT_2026-11-17.md` §6 |

### Ce qui fonctionne bien — ne pas casser

- Lecteur EPUB : mode pages/défilement, zoom, sauvegarde position localStorage, chapitres chargés au fil de la lecture. Après tout changement, rejouer `scripts/mesure-lecteur.js`
- Player audio sticky : prev/next, volume, barre de progression
- Recherche + filtres côté client (livres, articles, audios, vidéos)
- Protection XSS via `escapeHtml()` sur toutes les insertions innerHTML
- Mobile sans débordement et contrastes AA, **mesurés le 22/12/2026** en local sur les pages types : `scripts/mesure-debordement.js` et `scripts/mesure-contraste-site.js`, à rejouer après tout changement de mise en page ou de couleur
- Pages de détail : extrait, lecteur audio, vidéo chargée au clic, renvois entre l'audio et la vidéo d'un même message
- Navigation avec dropdown desktop et menu hamburger mobile (injectée par `nav.js`, CSP incluse)
- Pages individuelles générées par la CI (`scripts/generate-pages.mjs`) + RSS podcasts
- `sitemap.xml` et `robots.txt` en place et pointant vers `levangileduroyaume.com`
- Radio automatisée 24/7 : rotation et reset de minuit **à l'heure depuis le 24/11/2026**, **5 nuits consécutives vérifiées le 29/11** (rotation 23:30:54→23:31:03 UTC, reset 00:01:10→00:01:16, les 10 runs en `workflow_dispatch` et en succès). Rapport quotidien complet. **Retour au niveau d'avant la panne, mesuré le 29/11** sur les fenêtres complètes : doublons 0,13/j avant la panne (46 j) → 1,62/j pendant (39 j) → **0,00/j depuis** (3 j) ; coupures/trous 0,61 → 1,79 → **0,33**. ⚠️ 3 jours seulement dans la dernière colonne : cela montre le retour, cela ne le démontre pas encore. Détail et commandes : `Radio/README.md` §0
  - ⚠️ La ligne `JINGLES` du rapport **n'est pas un indicateur de santé** : sur 90 jours elle va de 72 % à 131 % (moyenne des journées 95,0 %, remesuré le 29/11/2026 — reproduire : `grep -h "^JINGLES :" Radio/logs/diffusion_*.log`). Le « 99,9 % » de l'audit est la moyenne des journées sur les 30 jours précédant le 17/11 (100,6 % en rejouant le 29/11). Les 89 % et 94 % des 26 et 27/11 sont dans le bruit, pas une régression. Ne pas lire une seule journée comme un verdict.

### Convention CSP (IMPORTANT)

**Ne jamais modifier la balise `<meta http-equiv="Content-Security-Policy">` à la main
dans une page.** Elle est recopiée depuis une source unique, et toute retouche locale sera
signalée par la CI puis écrasée.

Pour changer la politique :

```bash
# 1. éditer DIRECTIVES dans scripts/csp.mjs   2. puis :
node scripts/sync-csp.mjs
```

Cela réécrit les 13 pages de la racine **et** la ligne de `_headers`. Les 227 pages de
détail reçoivent la politique par `generate-pages.mjs`, qui importe la même source — il
faut donc aussi relancer `node scripts/generate-pages.mjs`.

La CI exécute `node scripts/sync-csp.mjs --check` et **refuse** une copie qui a dérivé.
Une page ajoutée à la racine est prise en compte automatiquement (contrairement à la liste
blanche de `ci.yml`, qu'il faut, elle, mettre à jour à la main).

Pourquoi tout ce dispositif pour une chaîne de 541 octets : une balise `<meta>` est lue par
l'analyseur HTML, donc la politique ne peut pas être factorisée à l'exécution — elle doit
figurer en clair dans chaque page. Sans garde-fou, cela ferait **15 copies** à tenir à la
main. Ce projet a déjà payé cette duplication : le motif `*.ingest.sentry.io` vivait dans
`nav.js` **et** dans `_headers`, il était faux dans les deux, et Sentry est resté muet des
mois pendant que la console affichait « Sentry initialisé ».

**Aucun attribut `style=` ni `on…=`**, ni dans une page, ni dans le HTML fabriqué par un script :
la politique les bloque (`style-src-attr 'none'`) et le même `--check` les refuse. Passer par une
classe, ou par une variable CSS posée avec `element.style.setProperty()` pour une valeur dynamique.
`'unsafe-inline'` reste dans `style-src` pour epub.js seul : le retirer casse le lecteur.

⚠️ `frame-ancestors`, `sandbox` et `report-uri` sont **ignorés** quand la CSP passe par
`<meta>` — c'est la spécification, pas un défaut de configuration. Le site reste donc
encadrable tant qu'on est sur GitHub Pages, où `_headers` n'est pas lu.

### Convention cache-busting (IMPORTANT)

**Il n'y a plus d'étiquette à incrémenter.** Depuis le 21/12/2026, la version d'un asset
**est l'empreinte de son contenu** : 8 caractères du sha256 du fichier, posés par
`scripts/asset-version.mjs`. Elle change exactement quand le fichier change, jamais sinon.

Après avoir modifié un CSS ou un JS :

```bash
node scripts/sync-assets.mjs && node scripts/generate-pages.mjs
```

Le premier pose la version dans les 13 pages de la racine **et** dans les `.js` qui
chargent un autre script (`nav.js` crée le `<script>` de `error-monitor.js`) ; le second
la pose dans les 227 pages de détail. La CI exécute `node scripts/sync-assets.mjs --check`
et **refuse** une page qui a dérivé.

⚠️ L'ordre compte et le script s'en charge : versionner un asset référencé **dans** un
`.js` change l'empreinte de ce `.js`, qu'il faut ensuite reporter dans le HTML. Les `.js`
sont donc traités d'abord, puis les empreintes sont recalculées.

Ce que cela ne couvre **pas** :

- **Les JSON** (`assets/data/*.json`) n'ont pas d'empreinte propre : une correction de
  données seule met jusqu'à 10 minutes à atteindre un visiteur déjà venu. Ils sont en
  revanche redemandés dès que le code de la page change. **Toujours les charger par
  `EduRoyaume.loadJson()`**, jamais par un `fetch()` direct : `validate-pages.mjs` le refuse.
- **Les images et polices** non plus — noms stables, pas de logique.

Avant cette bascule, la convention était manuelle et n'était, de fait, appliquée qu'au CSS :
au 21/12/2026, **52 des 52 références `<script src>`** des pages racine n'avaient aucune
version, et les 227 pages générées non plus (**681 liens nus**). Un correctif JS était donc
servi périmé. Reproduire l'état actuel :

```bash
grep -hoE '(src|href)="assets/[^"]*\.(js|css)"' *.html | wc -l   # doit afficher 0
```

### Convention pages de détail (IMPORTANT)

Les 227 pages de `livres/`, `articles/`, `videos/`, `audios/` et `podcasts/` sont **générées** :
ne jamais les éditer, modifier `assets/data/` ou `scripts/generate-pages.mjs`.

| Champ | Fichiers | Rôle | Si absent ou faux |
|-------|----------|------|-------------------|
| `summary` | books, articles, videos | Extrait affiché et `description` Google. Pour un livre, **recopié du texte**, jamais rédigé | avertissement (livres, articles) |
| `date` | videos | Mise en ligne sur YouTube, `AAAA-MM-JJ` ; exigée par Google (`uploadDate`) | **la CI refuse** |
| `duration` | videos, audios, podcasts | `M:SS` ou `H:MM:SS` | **la CI refuse** si absent |
| `video_id` | audios (facultatif) | `id` de la même prédication dans `videos.json` | **la CI refuse** si la vidéo n'existe pas ou si les durées diffèrent de plus de 2 s |

Exemples complets et testés : `CONTENT_GUIDE.md`.

### Convention messages de commit (IMPORTANT)

**Ne jamais écrire `[skip ci]` littéralement dans un message de commit**, pas même pour
le citer ou l'expliquer. GitHub Actions **et** Cloudflare le cherchent n'importe où dans le
message, titre comme corps : un commit qui le mentionne voit **tous ses checks sautés**, et
la PR affiche alors une CI verte qui n'a rien exécuté. Constaté le 19/11/2026 sur le commit
`9546c93`, dont le corps expliquait justement pourquoi les commits des bots le portent.

Pour en parler dans un message de commit, écrire « le jeton skip ci » en toutes lettres.
Dans un **fichier** (doc, code), le jeton entre backticks est sans danger : seuls les
messages de commit sont analysés.

Les commits automatiques des workflows, eux, le portent volontairement — c'est ce qui évite
qu'un commit de log déclenche un déploiement.

### Checklist avant bascule du domaine

- [ ] Domaine saisi dans Settings → Pages (l'API doit renvoyer `cname` non nul)
- [ ] DNS basculé (A vers GitHub Pages + www en CNAME), sous-domaine radio intact : suivre `BASCULE_DOMAINE.md`
- [ ] `node scripts/validate-data.mjs` + `validate-links.mjs` verts
- [ ] Liens médias B2 en 200 (validate-media, hors CI par design)
- [x] Plafond de téléchargement de B2 relevé à 1 $ par jour (101 Go, relu sur la page « Caps & Alerts » le 29/12/2026)
- [x] Lecteur audio et lecteur EPUB sur un vrai iPhone (essayés par Jonathan le 30/12/2026) ; lecteur EPUB sous Chrome
- [ ] Console navigateur sans erreur sur toutes les pages (Sentry vérifié)
- [ ] `sitemap.xml` contient toutes les pages actives
- [x] `404.html` : sa base est posée à la mise en ligne par `scripts/adresses.mjs` (02/01/2027). Rien à modifier à la main, mais **republier après la bascule**
- [x] Anciennes adresses WordPress : 307 sur 307 mènent à une page (02/01/2027)
- [ ] E-mails essayés dans les deux sens, avant et après
- [x] La CI ne publie plus `Radio/`, `.github/`, les `*.md` internes ni `tasks.json` (liste blanche dans `ci.yml`, vérifiée en local le 30/11/2026 puis sur GitHub Actions le 02/12/2026)

---

## 19. Stack technique

| Composant | Solution |
|-----------|----------|
| HTML/CSS/JS | Vanilla, pas de framework |
| Polices | Playfair Display + Outfit, **auto-hébergées** dans `assets/fonts/` depuis le 21/12/2026 (10 woff2 variables, SIL OFL). Plus aucun appel à `fonts.googleapis.com` ni `fonts.gstatic.com` |
| Hébergement | GitHub Pages (déploiement via GitHub Actions) |
| Domaine | levangileduroyaume.com (bascule DNS depuis WordPress à faire) |
| Radio | AzuraCast (Parole Prophétique FM) — automatisation Python + GitHub Actions, voir `Radio/README.md` |
| Contact | Email direct (plus de formulaire) |
| Lecteur EPUB | epub.js 0.3.93 + JSZip 3.10.1 (jsDelivr, SRI) |
| Audio / PDF | CDN Backblaze B2 |
| Vidéo | YouTube embed (youtube-nocookie.com) |
| Monitoring | Sentry (browser SDK, SRI depuis le 21/12/2026) |
