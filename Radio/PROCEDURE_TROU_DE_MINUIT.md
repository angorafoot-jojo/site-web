# Procédure — couvrir le trou d'antenne de minuit

**Rédigée le 29/11/2026.** Tous les chiffres de ce document portent leur date et leur
commande de reproduction. Si vous lisez ceci plus de deux mois après, relancez les commandes
du §5 avant d'agir : les rapports s'accumulent et les fréquences bougent.

---

## 0. ⚠️ Conclusion du 22/12/2026 — ce trou n'a jamais été un silence

**Lire ce paragraphe avant tout le reste.** Les §1 à §7 cherchent à couvrir un silence de
~2 min. Ce silence n'existe pas : pendant tout l'intervalle, le serveur joue les jingles de
`000_TRANSITION`. C'est l'historique d'AzuraCast qui ne les journalise pas.

Journal de Liquidsoap, nuit du 20/12, que le rapport signalait « TROU APRÈS +281 s » :

```
00:01:30  PANIC (redémarrage de l'AutoDJ)
00:01:37  Prepared  jingle_avant_message_04       ← seul titre vu par le rapport
00:01:47  Prepared  jingles_de_transition_1
00:03:22  ended     jingles_de_transition_1   →   Prepared jingles_de_transition_2
00:04:51  ended     jingles_de_transition_2   →   Prepared jingles_de_transition_1
00:06:27  ended     jingles_de_transition_1   →   Prepared pqe_j8 (message du jour)
```

| Mesuré le 22/12/2026 sur 89 rapports (22/09 → 20/12) | |
|---|---|
| Journées avec un « trou » entre 00:00 et 00:05 | 18 |
| … dont le serveur ne prouve pas qu'il était rempli | **0** |
| Vraie coupure au redémarrage (PANIC → reprise) | 4 à 12 s |

Reproduire : `python3 Radio/verifier_trous_minuit.py` (lecture seule, sans clé d'API).

**Le changement du 01/12/2026 (créneau de 2 à 5 min) reposait donc sur une prémisse fausse.**
Il n'a supprimé aucun silence, et il a un coût : le message du jour commence plus tard.

| Début du message du jour | Nuits | Médiane | Extrêmes |
|---|---|---|---|
| Avant (22/09–14/10 et 25/11–30/11) | 29 | **00:03:30** | 00:01:47 – 00:05:43, plus une nuit à 01:04 |
| Après (01/12–20/12) | 19 | **00:06:09** | 00:03:20 – 00:07:02 |

**Annulé le 22/12/2026 à 16h13 UTC**, sur décision de Jonathan : `000_TRANSITION` est revenue à
00:00–00:02 et `BLOC_A` commence à 00:02. Relu sur le serveur : `0->2` et `2->559`, et aucun autre
champ des 21 playlists n'a changé. Le code suit dans la PR 41 (`EXPECTED_SLOTS`).
**Reste à mesurer** : le début du message devrait revenir vers 00:03:30. Pas avant 14 nuits.
Les §4 à §7 décrivent le passage à 5 min : ils ne sont plus à appliquer.

**Ce qui n'est pas prouvé :** le journal montre que ces fichiers sont lus et décodés. Personne
n'a écouté l'antenne à cette heure pour confirmer qu'ils sont audibles.

**La leçon :** le §1.3 établissait déjà que la playlist jouait sans être journalisée. Il
suffisait d'en déduire que le « trou » mesuré *par ce même journal* pouvait être un artefact.
Avant de corriger une anomalie, vérifier que l'instrument qui la mesure la voit vraiment.

---

## 1. Ce que la mesure a changé dans le diagnostic

Cette procédure devait appliquer une recommandation simple : *« allonger `000_TRANSITION` de
120 s à 180 s »*. En mesurant avant d'écrire, **quatre des affirmations qui la fondaient se
sont révélées fausses** — puis une cinquième, qui était l'une de mes propres corrections.
Elles sont toutes corrigées ici, chacune avec sa date, et c'est l'essentiel de ce document.

> **Le fil, pour qui le reprend :** la piste de départ (180 s) était trop courte (§1.1), la
> fréquence était diluée (§1.2), la « marge d'une minute » n'existait pas (§1.4), la playlist
> semblait ne jamais jouer (§1.3) — et cette dernière alarme était fausse à son tour : le
> relevé du §3.1 prouve qu'elle joue, c'est le journal qui l'ignore. **Conclusion : le
> changement à 300 s est la bonne action, et il ne demande aucun ajout de média.**

### 1.1 — 180 s ne corrigerait presque rien

Le chiffre de 180 s était une estimation, jamais confrontée aux données. En relevant la fin
réelle de chaque trou (heure de début + durée réellement diffusée du titre) sur les
**21 anomalies de 00:00–00:04 observées hors période de panne** :

| Créneau `000_TRANSITION` | Trous couverts |
|---|---|
| 00:00–00:02 (120 s, l'actuel) | 4 / 21 — **19 %** |
| 00:00–00:03 (**180 s, la recommandation d'origine**) | 4 / 21 — **19 %** |
| 00:00–00:04 (240 s) | 17 / 21 — 80 % |
| **00:00–00:05 (300 s)** | **21 / 21 — 100 %** |

Les trous finissent en deux paquets : quatre avant 00:02, puis **dix-sept entre 00:03:12 et
00:04:46**. Un créneau à 00:03 tombe pile dans le creux entre les deux : il n'attrape rien de
plus que les 120 s actuelles. **La valeur à viser est 300 s (00:00–00:05)**, pas 180 s.

### 1.2 — La fréquence était sous-estimée

`CLAUDE.md` annonce 22 journées sur 90, soit 24 %. C'est exact, mais dilué : pendant les
40 nuits de panne du déclencheur, le reset tombait à 03 h–05 h, donc il ne pouvait pas créer
de trou à minuit. **Sur les 51 journées où la chaîne fonctionnait normalement, le trou touche
21 journées — 41 %** (remesuré le 29/11/2026 au soir : la fenêtre de 90 jours glisse,
le 28/11 est entré et le 30/08 est sorti). C'est le chiffre qui décrit le comportement normal du système.

### 1.3 — `000_TRANSITION` joue bel et bien — c'est le journal qui l'ignore

> **Corrigé le 29/11/2026 à 03h05 UTC, après exécution de l'étape 0 (§3).** Ce paragraphe
> affirmait d'abord que la playlist « ne joue jamais ». C'était faux, et c'est la cinquième
> affirmation fausse de cette piste. Le vidage de la configuration donne
> `"played_at": 1795910505`, soit **2026-11-29 00:01:45 UTC** : elle a joué la nuit même où
> ce document a été écrit, à l'intérieur de sa fenêtre. Le texte d'origine est conservé
> ci-dessous parce que l'observation, elle, reste vraie et reste un piège de lecture.

La playlist **n'apparaît dans aucun des 90 rapports de diffusion** :

```bash
grep -l " 000_TRANSITION " Radio/logs/diffusion_*.log | wc -l   # → 0
ls Radio/logs/diffusion_*.log | wc -l                           # → 90
```

Ce que les rapports montrent à la place, à l'heure où elle devrait jouer :

```
2026-11-27  00:01:33  015_REMPLISSAGE        jingle avant message 03     ✅
            00:01:42  BLOC_A_SERIE_DU_JOUR   jingle avant message 04     ⚠️ TROU APRÈS +133s
            00:04:05  BLOC_A_SERIE_DU_JOUR   la moisson 2 adé            ✅
2026-10-14  00:01:33  ?                      AzuraCast is Live!          ✅
```

Le premier titre **journalisé** de la journée est attribué à `015_REMPLISSAGE` — le filet de
secours — ou à une source non identifiée, jamais à `000_TRANSITION`. Le restart de l'AutoDJ
est confirmé vers 00:02:04–00:02:11, soit **après** la fin du créneau de 00:02, pendant que
`BLOC_A` est à l'antenne et sans couverture.

**L'explication est la journalisation, pas le silence** — mais pas celle qu'on croyait.
La configuration porte `"is_jingle": true`, et ce champ a longtemps été tenu ici pour « la
seule candidate » à l'absence de la playlist dans l'historique.

✅ **Hypothèse réfutée le 01/12/2026, par lecture du code source d'AzuraCast.** Le champ a
bien deux effets, mais aucun ne retire la playlist de l'historique que lit notre rapport :

| Effet de `is_jingle` | Fichier source | Portée réelle |
|---|---|---|
| Liquidsoap rejoue les métadonnées du titre **précédent** pendant le jingle | `util/docker/stations/liquidsoap/azuracast.liq`, `azuracast.handle_jingle_mode` | Le lecteur de l'auditeur continue d'afficher le titre d'avant. N'efface rien côté base |
| La ligne d'historique est marquée `is_visible = false` | `backend/src/Entity/SongHistory.php`, `updateVisibility()` | La masque sur les listes **publiques** (`nowplaying`, rapport « best and worst ») |

Or l'endpoint que lit `playback_report.py` est `/api/station/{id}/history`, et sa requête
**ne filtre pas sur `is_visible`** (`backend/src/Controller/Api/Stations/HistoryAction.php`) :

```php
->where('sh.station = :station')
->andWhere('sh.timestamp_start >= :start AND sh.timestamp_start <= :end')
->andWhere('sh.listeners_start IS NOT NULL')
```

Une playlist marquée jingle **devrait donc apparaître** dans nos rapports. `is_jingle`
n'explique pas son absence.

⚠️ **Nouveau candidat, lui aussi non confirmé** : la troisième ligne de cette requête,
`listeners_start IS NOT NULL`. Une diffusion dont AzuraCast n'a jamais relevé l'audience —
ce qui est précisément le cas pendant le redémarrage de l'AutoDJ — sort de l'endpoint sans
laisser de trace. Ce n'est pas établi : il faudrait interroger l'API sur une nuit connue
(29/11, `played_at` = 00:01:45) et regarder le champ. Jusque-là, ne pas l'écrire comme acquis.

Reproduire la réfutation (aucune authentification requise) :

```bash
gh search code "is_jingle" --repo AzuraCast/AzuraCast --limit 30 --json path,textMatches
curl -sS -H 'Accept: application/vnd.github.raw' https://api.github.com/repos/AzuraCast/AzuraCast/contents/backend/src/Controller/Api/Stations/HistoryAction.php
```

⚠️ L'infobulle de l'option, elle, n'aurait pas tranché : elle dit « Enable this setting to
prevent metadata from being sent to the AutoDJ » (`frontend/components/Stations/Playlists/Form/BasicInfo.vue`),
une formule plus vague que le code et qu'on aurait pu lire à tort comme « n'entre pas dans
l'historique ». **Lire ce que le code fait, pas ce que l'interface en dit.**

Conséquence pour la suite : **le redimensionnement du créneau garde tout son sens** — la
playlist joue, elle a du contenu, son créneau est simplement trop court par rapport au moment
où le restart atterrit. Mais il faut cesser de chercher la ligne `000_TRANSITION` dans les
rapports comme preuve de bon fonctionnement : elle n'y figurera pas davantage après le
changement. Voir le critère d'arrêt au §5, corrigé en conséquence.

### 1.4 — Ce qui reste vrai

La couverture du début de journée, elle, fonctionne : hors panne, le premier titre arrive
toujours dans les 111 s (médiane 98 s, 51 jours sur 51 dans les 120 s). Les trous de 5 à
9 minutes en début de journée viennent **tous** de la période de panne. Le problème n'est
donc pas le démarrage de la journée — c'est le restart qui survient *après*, vers 00:02.

---

## 2. Avant de commencer

- Accès administrateur AzuraCast (`https://parole-prophetique-fm.levangileduroyaume.com`).
- Le dépôt en local : **le changement touche aussi du code**, voir §4.3. Modifier AzuraCast
  seul déclenche une alerte (§6, piège n° 2).
- Compter 20 min pour les étapes 0 à 4, puis **2 semaines** d'observation.
- ⚠️ Ne jamais toucher au sous-domaine radio dans le DNS. Rien ici ne le demande.

---

## 3. Étape 0 — relever la configuration réelle

> ✅ **Exécutée le 29/11/2026 à 03h05 UTC** — run
> [46218769823](https://github.com/angorafoot-jojo/site-web/actions/runs/46218769823), succès
> en 2 s. Résultat au §3.1. À rejouer avant toute intervention, la configuration pouvant
> avoir changé depuis.

Le dépôt contient déjà un workflow de diagnostic en lecture seule qui vide la configuration
complète de cette playlist. Il ne modifie rien.

```bash
gh workflow run radio-test-playlists.yml
```

Puis, une fois le run terminé :

```bash
gh run view "$(gh run list --workflow radio-test-playlists.yml --limit 1 --json databaseId --jq '.[0].databaseId')" --log | sed -n '/PLAYLIST 000_TRANSITION/,$p'
```

(`gh run view --log` sans identifiant échoue hors mode interactif — d'où le `--jq` qui le
récupère. Vérifié le 29/11/2026.)

Dans le vidage, relever **cinq champs** et les noter avant de continuer :

| Champ | Attendu | Ce qu'un écart signifie |
|---|---|---|
| `is_enabled` | `true` | Désactivée → elle ne jouera jamais, quel que soit son créneau. **Cas A** |
| `schedule_items` | 1 entrée, `start_time: 0`, `end_time: 2` (entiers HHMM) | Liste vide → playlist en rotation générale, pas planifiée. **Cas A** |
| Nombre de médias | ≥ 1 | 0 → playlist vide : rien à diffuser. **Cas A** |
| Durée totale des médias | ≥ la durée du créneau | Inférieure → elle s'épuise avant la fin et le filet prend le relais. **Cas B** |
| `order` / `avoid_duplicates` | — | Un ordre séquentiel sur un seul média qui ne se rejoue pas donne le **cas B** |

### 3.1 — Ce que le relevé du 29/11/2026 a donné

```json
{
  "name": "000_TRANSITION",  "id": 34,     "type": "default",
  "is_enabled": true,        "is_jingle": true,
  "order": "shuffle",        "avoid_duplicates": true,   "weight": 3,
  "num_songs": 3,            "total_length": 324,
  "played_at": 1795910505,   "queue_reset_at": 1795910130,
  "schedule_items": [
    { "id": 93, "start_time": 0, "end_time": 2, "days": [], "loop_once": false }
  ]
}
```

| Champ | Valeur | Ce qu'il établit |
|---|---|---|
| `is_enabled` | `true` | Activée. **Pas** le cas A |
| `schedule_items` | 1 créneau, `0` → `2` (HHMM) | Planifiée, 00:00–00:02 = **120 s**. Chiffre confirmé |
| `num_songs` / `total_length` | 3 titres, **324 s** | ⭐ **324 s > 300 s : il n'y a aucun média à ajouter.** La seule inconnue du §4.1 est levée |
| `played_at` | `1795910505` = **2026-11-29 00:01:45 UTC** | ⭐ **Elle joue.** Preuve horodatée, la nuit même |
| `queue_reset_at` | 2026-11-28 23:55:30 UTC | Sa file est réamorcée avant minuit, comme attendu |
| `is_jingle` | `true` | Rejoue les métadonnées du titre précédent et masque la ligne des listes publiques — mais **n'explique pas** son absence de nos rapports : l'endpoint lu ne filtre pas sur `is_visible`. Réfuté le 01/12/2026, voir §1.3 |
| `order` / `avoid_duplicates` | `shuffle` / `true` | Elle ne rejouera pas le même titre dans la fenêtre : avec 3 titres pour 324 s, un créneau de 300 s est servi sans répétition |

**Verdict : cas B.** La playlist joue, elle est activée, elle a plus de contenu qu'il n'en
faut. Son créneau de 120 s se referme juste avant que le restart n'atterrisse (+124 à +131 s).
Passer au §4 — et sans ajouter de média.

Elle a joué à 00:01:45, soit **15 s avant la fermeture de son créneau**. C'est la marge
réelle, et elle explique à elle seule pourquoi le trou suit immédiatement.

### Les trois cas (pour une ré-exécution ultérieure)

- **Cas A — elle ne peut pas jouer** (`is_enabled: false`, `num_songs: 0`, ou
  `schedule_items` vide). → Corriger *cela* d'abord, réobserver **une semaine**, puis
  seulement envisager le créneau.

- **Cas B — activée, du contenu, mais le créneau se referme avant ou pendant le restart.**
  → C'est le cas constaté le 29/11. Passer au §4.

- **Cas C — activée, du contenu, créneau couvrant le restart, et le trou persiste quand
  même.** → La cause n'est plus la couverture. Ne rien élargir une seconde fois : ouvrir une
  issue avec le vidage et chercher côté délai de reprise de Liquidsoap
  (`capture_liquidsoap_log`). Ne pas « essayer plus large pour voir » : on perdrait la mesure
  de référence.

⚠️ **`played_at` est la preuve de diffusion, pas le journal.** Une playlist peut jouer sans
figurer dans `diffusion_<date>.log`. Ne jamais conclure d'une absence dans le journal qu'une
playlist est muette — c'est l'erreur commise ici le 29/11, corrigée le même jour.

---

## 4. Étape 1 à 3 — le changement (cas B uniquement)

> ✅ **Appliqué le 01/12/2026 vers 03h39 UTC.** Les deux playlists ont été modifiées dans
> l'interface AzuraCast (v0.17.2), puis **relues depuis le serveur** — pas seulement
> vérifiées à l'écran :
>
> ```js
> (await (await fetch('/api/station/1/playlists')).json())
>   .filter(p => ['000_TRANSITION','BLOC_A_SERIE_DU_JOUR'].includes(p.name))
>   .map(p => [p.name, p.schedule_items.map(s => s.start_time + '->' + s.end_time)]);
> // => 000_TRANSITION 0->5  ·  BLOC_A_SERIE_DU_JOUR 5->559
> ```
>
> `start_time` / `end_time` sont des entiers **HHMM**, pas des minutes : `5` = 00h05 et
> `559` = 05h59. Le reste de la fiche est inchangé (3 titres, 324 s, Mode Jingle, aucun
> jour coché, pas de bouclage). La vérification sur 14 jours commence au rapport du
> **01/12/2026**, lisible le 02/12 — voir §5.

### 4.1 — Le changement côté AzuraCast

1. **Playlists** → `000_TRANSITION` → onglet **Scheduling**.
2. L'entrée existante indique `00:00` → `00:02`. Porter l'heure de fin à **`00:05`**.
3. **Rien à ajouter côté contenu.** Relevé le 29/11/2026 : 3 titres, `total_length` = **324 s**,
   soit 24 s de plus que le créneau visé, en `shuffle` avec `avoid_duplicates`. Vérifier
   quand même que ces deux valeurs n'ont pas changé depuis (§3), puis passer.
4. Playlist `BLOC_A_SERIE_DU_JOUR` → **Scheduling** : porter l'heure de début de `00:02` à
   **`00:05`**. Sans cela les deux playlists se chevauchent de 00:02 à 00:05 et c'est
   AzuraCast qui tranche — exactement l'ambiguïté qu'on cherche à supprimer.
5. **Ne pas** activer l'option `interrupt` sur `000_TRANSITION` : `validate_paths.py`
   la surveille et la refuse.

### 4.2 — Pourquoi 300 s et pas 240 s

240 s couvre 80 % des trous observés, 300 s les couvre tous, et la marge coûte ~1 minute de
jingle par jour sur une antenne qui en diffuse 34. Avec 41 % de fréquence de base, viser 80 %
laisserait un trou tous les 12 jours environ — assez rare pour qu'on croie le problème réglé,
assez fréquent pour qu'il revienne. C'est le piège que ce projet connaît bien.

### 4.3 — Le code à changer dans le même mouvement

Trois endroits encodent le créneau de 2 minutes. Les modifier **avant** ou **en même temps**
que AzuraCast, jamais après.

| Fichier | Changement |
|---|---|
| `Radio/validate_paths.py` — `EXPECTED_SLOTS` | `"000_TRANSITION": (0, 2)` → `(0, 5)` **et** `"BLOC_A_SERIE_DU_JOUR": (2, 559)` → `(5, 559)` |
| `Radio/README.md` §1, tableau des playlists | `00h00 – 00h02` → `00h00 – 00h05` et `BLOC_A` `00h02 – 05h59` → `00h05 – 05h59` |
| `Radio/playback_report.py` — commentaires l. 80-83 et l. 97 | Ils affirment que les 2 min couvrent la coupure. Corriger le texte ; `MIDNIGHT_RESET_WINDOW` vaut déjà `00:00–00:03` et n'a pas besoin de bouger pour autant que les rapports restent lisibles |

✅ Les trois sont faits (01/12/2026), plus la docstring de
`test_reset_tardif_rend_la_bascule_sur_silence_bien_reelle`, qui citait « les 2 min ».
**182 tests verts.** Aucun test ne portait sur `EXPECTED_SLOTS` : la valeur n'est contrôlée
qu'à l'exécution de `validate_paths.py` contre l'API, ce qui reste une lacune connue.

Puis :

```bash
python3 -m pytest Radio/ -q        # 179 tests au 29/11/2026
```

Deux tests citent la durée de 120 s (`test_playback_report.py` l. 598 et l. 695) : s'ils
échouent, c'est le signal qu'ils documentaient l'ancienne hypothèse. Les mettre à jour avec
un commentaire expliquant pourquoi la valeur a changé — pas en les supprimant.

---

## 5. Étape 4 — vérification sur 2 semaines

Avec 41 % de fréquence de base, **trois jours sans trou ne prouvent rien** : il y a une
chance sur cinq d'enchaîner trois jours propres sans avoir rien corrigé. Il faut 14 relevés.

Chaque matin, après `git pull` :

```bash
# Le trou est-il revenu cette nuit ?
awk 'FNR==4' Radio/logs/diffusion_*.log | tail -3
grep -A2 "^INCIDENTS CORRÉLÉS" Radio/logs/diffusion_$(date -u -v-1d +%F).log

# La ligne TROU de 00:0x a-t-elle disparu ?
awk '/^HEURE/{f=1;next} f && /^00:0[0-5]:/' Radio/logs/diffusion_$(date -u -v-1d +%F).log

# Elle a bien joué cette nuit ? (played_at, PAS le journal — voir §3.1)
gh workflow run radio-test-playlists.yml   # puis lire played_at dans le vidage
```

⚠️ **Ne pas chercher `000_TRANSITION` dans le journal** : elle n'y figure pas et, selon toute
vraisemblance, n'y figurera pas davantage après le changement — la cause exacte restant
ouverte depuis la réfutation d'`is_jingle` (§1.3). Sa preuve de diffusion est le champ
`played_at` du vidage, pas une ligne de rapport. Le critère d'arrêt porte donc sur la
**disparition du trou**, jamais sur l'apparition d'une ligne.

À la fin des 14 jours, recalculer la fréquence et la comparer à la référence :

```bash
for f in Radio/logs/diffusion_*.log; do grep -qE "^00:0[0-5]:.*(TROU APRÈS|COUPÉ)" "$f" && echo "$f"; done | wc -l
```

### Références à battre (mesurées le 29/11/2026)

| Mesure | Avant le changement | Objectif |
|---|---|---|
| Trou 00:00–00:04, jours sains | **21 / 51 — 41 %** | 0 / 14 |
| `played_at` dans la fenêtre de minuit | ✅ 00:01:45 le 29/11 | inchangé — elle doit continuer à jouer |
| Premier titre journalisé de la journée | ≤ 111 s, 51/51 | inchangé — ne pas dégrader |
| `total_length` ≥ créneau | 324 s ≥ 300 s | inchangé — surveiller si on retire un média |

⚠️ **Le critère d'arrêt est double, mais pas celui annoncé d'abord.** Ce tableau exigeait
initialement que `000_TRANSITION` apparaisse 14 fois sur 14 dans les rapports : **critère
impossible**, elle n'y figure pas par construction (§1.3). Le vrai double critère est : la
ligne `TROU` de 00:0x disparaît **et** `played_at` reste dans la fenêtre de minuit à chaque
relevé. Si le trou disparaît alors que `played_at` a cessé de tomber à minuit, c'est que
quelque chose d'autre a changé et le problème reviendra.

### Si le trou persiste après 14 jours

Ne pas élargir le créneau une seconde fois : on passe au **cas C** du §3.1. La cause n'est
plus la couverture mais le restart lui-même, et la piste devient le délai de reprise de
Liquidsoap — hors du périmètre de cette procédure.

---

## 6. Pièges connus

1. **Trois jours ne sont pas une tendance.** Avec 41 % de base, il faut 14 relevés. Ce projet
   a déjà conclu trop vite quatre fois ; le §1 de ce document en est la liste.
2. **Modifier AzuraCast sans le code fait crier `radio-validate-paths.yml`**, qui ouvre une
   issue GitHub. Et une issue d'alerte ouverte **bâillonne toutes les alertes du même sujet**
   — l'issue #16 a rendu cinq workflows muets pendant 68 jours. Si une issue de validation
   s'ouvre : corriger `EXPECTED_SLOTS`, **puis fermer l'issue**.
3. **Ne jamais écrire le jeton « skip ci » littéralement dans un message de commit.** GitHub
   Actions et Cloudflare le cherchent partout dans le message et sauteraient tous les checks,
   laissant une CI verte qui n'a rien exécuté. En parler en toutes lettres.
4. **Le rapport mesure l'écriture du plan, pas le départ du job.** Un retard de déclencheur
   ne se constate que dans `gh run list`.
5. **`État : 0 coupure/trou` et `Bilan : N anomalie(s)` ne comptent pas la même chose.** Citer
   les deux quand on parle d'anomalies.
6. **`sed -n '4p'` ne marche pas sur un glob** : `sed` enchaîne les fichiers en un seul flux.
   Utiliser `awk 'FNR==4'`.

---

## 7. Ce que cette procédure ne couvre pas

- **La cause du restart lui-même.** Le reset de minuit redémarre l'AutoDJ par conception ;
  cette procédure cherche à couvrir le silence, pas à le supprimer.
- **La louange de nuit tronquée** (`BLOC_E_LOUANGE_NUIT`, 23h5x, 52 journées sur 90). Plus
  fréquente mais mineure — le titre suivant enchaîne. À traiter après, séparément.
- **Les jingles réellement sautés côté serveur.** La capture Liquidsoap ne tourne que ~19,5 %
  des heures prévues : tout comptage serveur est un **minorant**.
- **Ce qu'entendent les auditeurs.** Aucune statistique d'audience n'est collectée. « Trou à
  l'antenne » veut dire « absence de titre dans le journal de diffusion », ce qui est un
  indice de silence, pas une preuve.

---

## 8. Références

- `Radio/README.md` §0 (état daté), §1 (tableau des playlists), §2 (workflows)
- `CLAUDE.md` §18 (dette technique, ligne « trou de minuit »)
- `Radio/AUDIT_2026-11-17.md` §7 (commandes d'origine)
- `.claude/skills/verification-radio/` (relevé de santé, pièges numérotés)
- `.github/workflows/radio-test-playlists.yml` (vidage de `000_TRANSITION`, lecture seule)
