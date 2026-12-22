---
name: verification-radio
description: "Relevé de santé de la radio Parole Prophétique FM, par commandes reproductibles au lieu de la mémoire. À utiliser dès qu'il faut dire si la radio tourne, vérifier la ponctualité de la rotation (23h30 UTC) ou du reset de minuit (00h00 UTC), compter les doublons, trous d'antenne et coupures, contrôler la garde de frontière, lire un rapport diffusion_<date>.log, enquêter sur une panne du déclencheur cron-job.org, ou mettre à jour les chiffres de Radio/README.md §0 et de CLAUDE.md §18. Déclencheurs — « vérifie la radio », « est-ce que la radio tourne », « relevé radio », « audit radio », « ponctualité », « la rotation est-elle partie », « trou d'antenne », « doublon de message », « état de la radio »."
---

# Vérification radio — Parole Prophétique FM

## Règle d'or

> **Aucun statut n'est écrit de mémoire.** Chaque affirmation sortie de cette skill
> porte : la commande qui la produit, sa sortie, le dénominateur, et la date du relevé.

Jonathan l'a demandé explicitement : *« on pense que tout va bien alors que pas du tout »*.
Un « ✅ tout fonctionne » sans commande à côté est un bug de documentation, pas un verdict.
Si une commande ne peut pas être lancée (pas de réseau, `gh` non authentifié), le dire —
ne pas combler avec ce que dit le README, dont les chiffres sont **datés** et donc périmables.

Commencer par `git pull` : les rapports et logs sont commités par les workflows, un clone
local est presque toujours en retard.

## Les deux sources, et ce qu'elles ne disent pas

| Source | Répond à | Ne répond **pas** à |
|---|---|---|
| `gh run list --workflow <nom>.yml` | à quelle heure le job **est parti** | ce qui est passé à l'antenne |
| `Radio/logs/diffusion_<date>.log` | ce qui est passé **à l'antenne** la veille | l'heure de départ des jobs |

⚠️ **Piège n° 1 — ne jamais conclure sur l'un en lisant l'autre.** La ligne `PONCTUALITÉ`
du rapport mesure *la fin de l'opération*, pas le départ du job : elle peut annoncer
« rotation à 23h36 (+7 min) » alors que `gh run list` montre un départ à 23:31:02. Les deux
chiffres sont justes, ils ne mesurent pas la même chose. **Un retard de déclencheur ne se
constate que dans `gh run list`.**

Ce piège était **écrit en dur dans le générateur de rapport** jusqu'au 29/11/2026 : tout
retard de plus de 15 min produisait « le déclencheur externe (cron-job.org) n'a pas répondu
et le cron GitHub de secours a rattrapé en retard ». Le 28/11 cette phrase est sortie pour
une rotation partie à **23:30:59 en `workflow_dispatch`**, qui avait seulement duré 966 s au
lieu de ~330 s ; le secours n'est parti que le lendemain à 05:14:30. Depuis le correctif, le
rapport énonce ce qu'il mesure et ne déduit qu'une chose : **un plan écrit avant minuit vient
du déclencheur externe** (le secours n'a jamais atterri avant 03h sur ce dépôt), et ce
retard-là passe en ⚠️, pas en ❌. Un `PONCTUALITÉ : ⚠️` se lit donc « job lent », un
`PONCTUALITÉ : ❌` « opération réellement décalée » — et dans les deux cas, seul
`gh run list` nomme le déclencheur.

## Le relevé

`./.claude/skills/verification-radio/releve.sh` enchaîne les blocs A à F ci-dessous en
affichant chaque commande au-dessus de sa sortie — la sortie est donc auto-vérifiable.
Il n'agrège rien et ne rend aucun verdict : c'est à la lecture de le faire, avec les pièges
ci-dessous. Lancer les commandes à la main marche aussi bien ; elles sont la référence.

### A. Ponctualité des deux jobs critiques

```bash
gh run list --workflow radio-rotation.yml --limit 10 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'
gh run list --workflow radio-midnight-reset.yml --limit 10 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'
```

Lecture :
- `workflow_dispatch` = **cron-job.org, le vrai déclencheur**. C'est cette ligne qui compte.
- `schedule` = cron GitHub de **secours**, structurellement en retard (+51 min à +5 h) et
  neutralisé par design (rotation idempotente, reset gardé par `midnight_watch_<date>.log`).
  Sa présence n'est pas une anomalie ; son absence non plus.
- Attendu quand tout va bien : rotation à **23:30:5x–23:31:0x**, reset à **00:01:1x**.
- Un `workflow_dispatch` manquant une nuit = panne du déclencheur externe → voir
  `Radio/REMISE_EN_SERVICE_DECLENCHEUR.md` (les jobs cron-job.org morts refusent de se
  réactiver : il faut en **recréer des neufs**, constaté le 24/11/2026).

⚠️ **Piège n° 2 — il n'y a pas de marge : le restart tombe juste APRÈS la couverture.**
Le job part à +70 s, mais le restart de l'AutoDJ n'est confirmé que vers 00:02:04-00:02:11
(+124 à +131 s), alors que `000_TRANSITION` s'arrête à +120 s. La coupure survient donc hors
du créneau, pendant que `BLOC_A` est à l'antenne. Ne pas répéter « la marge est d'une
minute » : mesuré faux le 29/11/2026.

### B. Garde de frontière — son log n'est pas sa preuve de vie

```bash
gh run list --workflow radio-boundary-guard.yml --limit 12 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'
```

⚠️ **Piège n° 3** — le workflow ne commite son log que **s'il a retiré un doublon**
(`if: steps.guard.outputs.dedup == 'true'`). « Pas de `logs/boundary_watch_*.log` » veut
dire « rien retiré », **pas** « pas exécuté ». Seul `gh run list` dit si elle tourne.
Ses `workflow_dispatch` attendus : **06:01:1x / 12:01:1x / 18:01:1x UTC**.
0 doublon retiré n'est un échec que si les rapports montrent des doublons à retirer.

### C. Verdicts quotidiens

```bash
awk 'FNR==4' Radio/logs/diffusion_*.log | tail -10          # ligne « État » des 10 derniers jours
grep -h "^État :" Radio/logs/diffusion_*.log | sed -E 's/·.*//' | sort | uniq -c
ls Radio/logs/diffusion_*.log | wc -l                        # le dénominateur, toujours
```

⚠️ **Piège n° 4 — `sed -n '4p'` ne marche pas** sur un glob : `sed` enchaîne les fichiers en
un seul flux et ne sort que la 4ᵉ ligne du premier. Utiliser `awk 'FNR==4'`.

⚠️ **Piège n° 5 — `État : 0 coupure/trou` et `Bilan : N anomalie(s)` ne comptent pas la même
chose.** Une journée peut afficher `0 coupure` en ligne 4 et `2 anomalie(s)` au Bilan. Ne
jamais lire l'un pour l'autre ; citer les deux si on parle d'anomalies.

Lignes utiles d'un rapport : `État :` (l. 4), `PONCTUALITÉ :` (l. 5), `ATTENDU` (hors
verdict), `SERVEUR :`, `RESET MINUIT :`, `INCIDENTS CORRÉLÉS`, puis `Bilan :` et `JINGLES :`
en pied. La rafale d'événements serveur pendant la rotation et le reset est **attendue** et
hors verdict depuis le correctif du 26/11/2026 (`evening_rotation_time()` ouvre une 2ᵉ
fenêtre en fin de journée, en lisant `plans/plan_<J+1>.json`).

### D. Les deux anomalies structurelles — expliquées le 22/12/2026

⚠️ **Ce ne sont pas des silences.** Les jingles de `000_TRANSITION` jouent, mais `/history` ne
les renvoie pas : le titre d'avant paraît suivi d'un trou. Preuve et compte à jour :

```bash
python3 Radio/verifier_trous_minuit.py    # « … ne prouve pas qu'il était rempli : 0 » attendu
```

Depuis ce correctif, `playback_report.py` écrit `🎵 PUIS JINGLES DE TRANSITION` à la place. Un
`TROU APRÈS` de minuit dans un rapport **postérieur au 22/12/2026** est donc un vrai signal (ou
une nuit sans journal serveur) : le traiter. Les commandes et chiffres qui suivent valent pour
les rapports antérieurs, et restent là comme historique.

```bash
# 1. Trou du redémarrage de minuit (~2 min vers 00:01:4x) — la plus GRAVE
for f in Radio/logs/diffusion_*.log; do grep -qE "^00:0[0-4]:.*(TROU APRÈS|COUPÉ)" "$f" && echo "$f"; done | wc -l

# 2. Dernière louange de la nuit tronquée (BLOC_E_LOUANGE_NUIT, 23h5x) — la plus FRÉQUENTE
for f in Radio/logs/diffusion_*.log; do grep -qE "^23:.*BLOC_E_LOUANGE_NUIT.*(TROU APRÈS|COUPÉ)" "$f" && echo "$f"; done | wc -l
```

Rendre ces deux nombres **sur le dénominateur du bloc C**, jamais seuls.
Dénominateur à préférer pour (1) : **21 / 51 jours hors panne (41 %)**. Les 22/90 sont
dilués par les 40 nuits où le reset tombait à 03 h-05 h et ne pouvait pas créer de trou à
minuit. (2) vaut **52 / 90 (58 %)**, écarts de −462 s (05/09) à +226 s (19/11) — mesures du
29/11/2026 au soir.

⚠️ **Ces fractions se périment seules, sans qu'il arrive quoi que ce soit.** Les rapports
sont élagués à 90 jours : la fenêtre glisse d'un jour par nuit. Le 29/11, entre deux mesures
de la **même journée**, le 30/08 est sorti et le 28/11 est entré — (1) est passé de 20/51 à
21/51 et (2) de 51/90 à 52/90. Donc : relire la fenêtre (`ls … | sed -n '1p;$p'`) et la citer
avec le chiffre, et **vérifier que les jours d'un tableau par périodes somment au nombre de
rapports** — le tableau du README annonçait 46+39+3 pour 90 rapports, et personne ne l'a vu.
⚠️ **`000_TRANSITION` n'apparaît dans AUCUN des 90 rapports — et pourtant elle joue.**
Le vidage du 29/11/2026 donne `played_at` = 00:01:45 UTC cette nuit-là, dans sa fenêtre.
C'est la journalisation qui l'ignore (`is_jingle: true`, hypothèse non confirmée). Piège :
**une absence au journal ne prouve pas qu'une playlist est muette** — erreur commise puis
corrigée le 29/11. Sa preuve de diffusion est `played_at`, via
`gh workflow run radio-test-playlists.yml` (lecture seule).
Le « correctif à 180 s » qui circulait est faux — mesuré sur la fin réelle des 21 trous, un
créneau à 00:03 n'en couvre que 19 %, autant que les 120 s actuelles. Cible : **300 s**,
et **aucun média à ajouter** (3 titres, `total_length` = 324 s, relevé le 29/11).
Procédure chiffrée : `Radio/PROCEDURE_TROU_DE_MINUIT.md` (29/11/2026). Vérifier sur
**14 jours** : à 41 % de base, 3 jours propres ont 1 chance sur 5 d'arriver pour rien.
(2) ne se traite qu'après (1) : le titre suivant enchaîne, l'effet est mineur.

### E. Alertes bâillonnées — à faire **en premier** si quelque chose semble muet

```bash
gh issue list --state open --label radio --json number,title,labels,createdAt --jq '.[] | [.number, .createdAt, .title] | @tsv'
```

⚠️ **Piège n° 6, le plus coûteux de l'histoire du projet** — chaque workflow d'alerte sort
sans rien créer si une issue ouverte porte **ses** labels. Une issue laissée ouverte rend
donc la radio aveugle sur son sujet : `#16` a bâillonné cinq workflows pendant **68 jours**,
`#18` a tenu 11 occurrences. Sortie vide = alertes réarmées. Sinon : traiter, **puis fermer**.

Sujets en usage : `flux`, `garde`, `remplissage`, `fondus`, `capture` (avec `radio`+`alerte`),
plus `declencheur`, `validation` et `urgent` (avec `radio`).

### F. JINGLES — ce n'est pas un indicateur de santé

```bash
grep -h "^JINGLES :" Radio/logs/diffusion_*.log
```

Sur 90 jours la ligne va de **72 % à 131 %** (moyenne des journées 95,0 %, remesuré le
29/11/2026). Le « 99,9 % » qui circule est une moyenne sur 30 jours, pas une cible.
**Une seule journée n'est jamais un verdict** — 89 % ou 94 % est du bruit, pas une régression.

## Ce qu'il faut rendre

1. **Tableau nuit par nuit** pour la ponctualité : nuit · heure de la rotation (+écart) ·
   heure du reset (+écart) · `event` · `conclusion`.
2. **Chaque fréquence avec son dénominateur** et la fenêtre couverte (premier et dernier
   rapport disponibles, pas « 90 jours » de mémoire).
3. **La date du relevé**, dans le texte, pour chaque chiffre.
4. **Ce qui n'a pas pu être vérifié** : auditeurs (aucune statistique d'audience collectée),
   jingles réellement sautés côté serveur (la capture Liquidsoap ne tourne que ~19,5 % des
   heures prévues → les comptages serveur sont des **minorants**), et toute commande qui a
   échoué.
5. **Le nombre de jours de la fenêtre récente**, s'il est petit : « 3 jours montrent un
   retour au niveau d'avant, ils ne le démontrent pas » est une phrase à reprendre telle
   quelle. Il faut 2 à 3 semaines pour comparer des moyennes.

## Interdits

- Écrire « tout fonctionne » sans la commande à côté.
- Donner un chiffre sans sa date de mesure ni son dénominateur.
- Présenter une fenêtre de quelques jours comme une tendance.
- Conclure à un retard du déclencheur depuis la ligne `PONCTUALITÉ` du rapport (piège n° 1).
- Conclure que la garde de frontière ne tourne pas depuis l'absence de son log (piège n° 3).
- Lire `Bilan : N anomalie(s)` comme le nombre de coupures (piège n° 5).

## Après le relevé

Si des chiffres changent, les inscrire dans `Radio/README.md` §0 **et** dans le tableau de
dette de `CLAUDE.md` §18, chacun avec sa date de mesure et sa commande. Ne jamais laisser un
chiffre non daté derrière soi.

⚠️ Convention de commit du projet : **ne jamais écrire le jeton `skip ci` littéralement dans
un message de commit**, même pour l'expliquer — GitHub Actions et Cloudflare le cherchent
partout dans le message et sauteraient tous les checks. En parler en toutes lettres.

## Références

- `Radio/README.md` §0 (état daté), §2 (workflows et horaires), §8 (dépannage)
- `Radio/AUDIT_2026-11-17.md` §7 (commandes de reproduction d'origine), §3 (pièges priorisés)
- `Radio/REMISE_EN_SERVICE_DECLENCHEUR.md` (procédure cron-job.org)
- `CLAUDE.md` §18 (dette technique et ce qui ne doit pas être re-signalé)
