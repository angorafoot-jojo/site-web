# Guide de contribution au contenu

Ce guide explique comment ajouter ou modifier du contenu sur le site sans toucher au code.

> **Règle d'or** : le contenu vit dans `assets/data/*.json`. On ne modifie jamais le HTML pour ajouter un livre, une vidéo ou un audio.

---

## Sommaire

- [Ajouter un livre](#ajouter-un-livre)
- [Ajouter un audio / message](#ajouter-un-audio--message)
- [Ajouter un podcast](#ajouter-un-podcast)
- [Ajouter une vidéo YouTube](#ajouter-une-vidéo-youtube)
- [Ajouter un article](#ajouter-un-article)
- [Ajouter un cantique de louange](#ajouter-un-cantique-de-louange)
- [Modifier un partenaire](#modifier-un-partenaire)
- [Valider les données](#valider-les-données)

---

## Ajouter un livre

**Fichier** : `assets/data/books.json`

1. Ajouter le fichier EPUB dans `assets/books/`
2. Ajouter une entrée dans `books.json` :

```json
{
  "id": 1900,
  "title": "Titre du livre",
  "slug": "1900",
  "type": "livre",
  "source": "levangileduroyaume.com",
  "color": 3,
  "tags": ["royaume"],
  "pdf": "https://f005.backblazeb2.com/file/Livres-site-web/nom-du-fichier.pdf",
  "epub": "assets/books/1900.epub",
  "summary": "Une à trois phrases recopiées du livre, entre 60 et 400 signes."
}
```

- **Obligatoires** : `id`, `title`, `slug`, `type`, `source`, `color`, `tags`, `epub`
- `id` est un **nombre**, unique dans le fichier ; `slug` reprend ce nombre
- `color` : de 1 à 8 (couverture affichée dans la bibliothèque)
- `tags` : `royaume`, `vie`, `ministere`, `eschatologie`, et `en` pour un livre en anglais
- `summary` : affiché comme **extrait** sur la page du livre et dans les résultats Google. Recopier
  une phrase du livre, ne pas l'inventer. S'il manque, la validation affiche un avertissement.

---

## Ajouter un audio / message

**Fichier** : `assets/data/audios.json`

L'audio doit être hébergé sur **Backblaze B2** (jamais Google Drive comme source principale).

```json
{
  "id": 43,
  "title": "Titre du message",
  "slug": "audios_043_titre-du-message",
  "type": "audio",
  "source": "backblaze",
  "series": "Enseignement",
  "sectionName": "Messages individuels",
  "src": "https://f005.backblazeb2.com/file/audio-site-web/audios_043_titre-du-message.mp3",
  "duration": "23:45",
  "video_id": 87
}
```

- **Obligatoires** : tous, sauf `video_id`
- `slug` est **le nom du fichier MP3** sur Backblaze, sans `.mp3`
- `sectionName` : le groupe sous lequel le message apparaît ; `series` : l'étiquette courte
- `duration` : `MM:SS` ou `H:MM:SS`
- `video_id` : l'`id` de la même prédication dans `videos.json`, si elle existe en vidéo. Les deux
  durées doivent être identiques à 2 secondes près, sinon la validation refuse

**Uploader sur Backblaze B2** :
1. Se connecter sur [backblaze.com](https://www.backblaze.com)
2. Aller dans le bucket `audio-site-web`
3. Uploader le fichier MP3
4. Copier l'URL publique dans le champ `src`
5. Lancer `python3 scripts/telechargement-audio.py --tous` (il demande une clé Backblaze).
   Sans cette étape, le message s'écoute normalement, mais son lien de téléchargement
   l'ouvre dans un onglet au lieu de l'enregistrer

⚠️ **Envoyer un fichier sous un nom déjà pris remplace le message en ligne.** Backblaze garde
l'ancien fichier **30 jours**, puis l'efface définitivement. Pour le récupérer avant : dans le
bucket, cliquer sur le chiffre entre parenthèses à côté du nom, puis télécharger l'ancienne version.

---

## Ajouter un podcast

**Fichier** : `assets/data/podcasts.json`

Même format que les audios, sans `video_id`. Le flux RSS est généré automatiquement depuis ce fichier lors du déploiement.

```json
{
  "id": 25,
  "title": "Titre de l'épisode",
  "slug": "podcasts_025_titre-de-l-episode",
  "type": "audio",
  "source": "backblaze",
  "series": "Fondements",
  "sectionName": "Nom de la série",
  "src": "https://f005.backblazeb2.com/file/audio-site-web/podcasts_025_titre-de-l-episode.mp3",
  "duration": "32:10"
}
```

---

## Ajouter une vidéo YouTube

**Fichier** : `assets/data/videos.json`

Récupérer l'ID YouTube depuis l'URL de la vidéo :
`https://www.youtube.com/watch?v=`**`dQw4w9WgXcQ`** → l'ID est `dQw4w9WgXcQ`

```json
{
  "id": 96,
  "title": "Titre de la vidéo",
  "slug": "titre-de-la-video",
  "type": "video",
  "source": "youtube",
  "youtube_id": "dQw4w9WgXcQ",
  "series": "Messages individuels",
  "meta": "Enseignement",
  "date": "2024-06-15",
  "duration": "45:30",
  "summary": "Description de la vidéo (facultatif)"
}
```

- **Obligatoires** : tous, sauf `meta` et `summary`
- `date` : jour de **mise en ligne sur YouTube**, au format `AAAA-MM-JJ`. Google l'exige pour
  proposer la vidéo dans ses résultats ; une date absente ou mal écrite est refusée
- `duration` : celle affichée par YouTube, `MM:SS` ou `H:MM:SS`

Les vidéos sont regroupées par `series` sur la page Vidéos.

---

## Ajouter un article

**Fichier** : `assets/data/articles.json`

Un article peut avoir un EPUB, un PDF, ou les deux.

```json
{
  "id": 17,
  "title": "Titre de l'article",
  "slug": "17",
  "type": "article",
  "source": "levangileduroyaume.com",
  "color": 5,
  "cat": "vie",
  "year": 2024,
  "en": false,
  "pdf": "https://f005.backblazeb2.com/file/Livres-site-web/nom-du-fichier.pdf",
  "epub": "assets/articles/17.epub",
  "summary": "Une à trois phrases recopiées de l'article, entre 60 et 400 signes."
}
```

- **Obligatoires** : `id`, `title`, `slug`, `type`, `source`, `color`, `cat`, `year`
- `cat` : `vie`, `meditation`, `royaume` ou `eschatologie`
- `en` : `true` pour un article en anglais

---

## Ajouter un cantique de louange

**Fichier** : `assets/data/louange.json`

```json
{
  "id": 15,
  "title": "Titre du cantique",
  "type": "yt",
  "source": "dQw4w9WgXcQ",
  "duration": "4:12"
}
```

- `type` : toujours `yt`. Le cantique doit être sur YouTube : c'est de là que vient son image
- `source` : l'**identifiant** YouTube (11 caractères), pas l'URL entière
- `duration` : la durée affichée par YouTube, `M:SS`
- Mettre à jour le nombre de cantiques dans `louange.html` et `index.html` ; la CI prévient s'il est faux

---

## Modifier un partenaire

**Fichier** : `assets/data/partners.json`

```json
{
  "id": 9,
  "name": "Nom de l'organisation",
  "type": "Site web",
  "url": "https://exemple.org/",
  "label": "Visiter le site",
  "color_start": "#1a3060",
  "color_end": "#2e5090",
  "initial": "N"
}
```

- **Tous obligatoires** ; `url` commence par `https://`
- `initial` : la lettre affichée sur la pastille, dont `color_start` et `color_end` font le dégradé

---

## Valider les données

Avant de pousser une modification, vérifier que les JSON sont valides :

```bash
node scripts/validate-data.mjs --quick
```

Cette commande vérifie :
- ✅ Syntaxe JSON correcte
- ✅ Champs obligatoires présents
- ✅ `id`, `slug` et fichier média uniques dans chaque fichier
- ✅ Fichiers EPUB locaux présents
- ✅ Dates et durées bien écrites, `video_id` cohérent avec la vidéo

En cas d'erreur, le message indique le fichier et l'`id` de l'élément concerné.

---

## Règles importantes

- **Un fichier EPUB doit peser moins de 5 Mo.** Il est téléchargé en entier avant la première page. Au-delà, le contrôle avertit ; ce sont presque toujours les photos. Pour les réduire sans toucher au texte : `python3 scripts/alleger-epub.py assets/books/1900.epub`
- **Découper un livre en chapitres** (un fichier par chapitre dans l'EPUB) : le lecteur les charge au fil de la lecture
- **Toujours utiliser des slugs uniques** (minuscules, tirets, pas d'accents)
- **Le champ `id` est permanent** — ne pas le modifier après publication (utilisé par les URL des pages individuelles)
- **Tout nouvel audio va sur Backblaze B2** (plus de Google Drive)
- **Retirer un contenu** : la CI peut alors refuser, en citant une ancienne adresse du site WordPress. Dans `assets/data/redirections.json`, remplacer sa page par une autre, par exemple `livres.html`
- **Texte brut dans les JSON, jamais d'entités HTML.** Écrire `Temps & Saisons`, `l'Église`, `"citation"` — et **non** `Temps &amp; Saisons` ni `&#39;`. L'échappement est fait automatiquement au rendu (`escapeHtml`) ; mettre une entité dans la donnée produit un double-échappement (le visiteur verrait littéralement `&amp;`).

> 💡 Ajouter ou modifier du **contenu** (JSON) ne demande rien de plus. En revanche, si tu touches un fichier **CSS ou JS**, une commande est à lancer : voir [DEPLOYMENT.md](DEPLOYMENT.md#4--cache-busting-après-modification-css--js).
