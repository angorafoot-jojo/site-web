#!/usr/bin/env bash
# Relevé de santé de la radio Parole Prophétique FM.
#
# Ce script n'agrège rien et ne rend AUCUN verdict : il affiche chaque commande
# au-dessus de sa sortie, pour que le résultat soit vérifiable sans lire le script.
# L'interprétation se fait à la lecture, avec les pièges de SKILL.md.
#
# Usage : ./.claude/skills/verification-radio/releve.sh
#   --no-gh   sauter les blocs qui ont besoin de GitHub (A, B, E)

set -uo pipefail

SKIP_GH=0
[ "${1:-}" = "--no-gh" ] && SKIP_GH=1

cd "$(git rev-parse --show-toplevel)" || { echo "Pas dans un dépôt git."; exit 1; }

echo "RELEVÉ RADIO — $(date -u '+%Y-%m-%d %H:%M UTC')"
echo "dépôt : $(git rev-parse --abbrev-ref HEAD) @ $(git rev-parse --short HEAD)"
echo "⚠️  Les logs sont commités par les workflows : faire 'git pull' avant, sinon le relevé est en retard."

# Affiche la commande, puis l'exécute. Rien d'autre.
run() {
  printf '\n$ %s\n' "$1"
  eval "$1" 2>&1 || printf '  ↳ ÉCHEC (code %s) — à signaler tel quel, ne pas combler avec le README\n' "$?"
}

section() {
  printf '\n\n==================================================================\n'
  printf '%s\n' "$1"
  printf '==================================================================\n'
}

if [ "$SKIP_GH" -eq 0 ]; then
  section "A. PONCTUALITÉ — workflow_dispatch = cron-job.org (le vrai déclencheur)
   attendu : rotation 23:30:5x-23:31:0x · reset 00:01:1x
   'schedule' = secours GitHub, en retard par design, neutralisé : pas une anomalie"
  run "gh run list --workflow radio-rotation.yml --limit 10 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'"
  run "gh run list --workflow radio-midnight-reset.yml --limit 10 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'"

  section "B. GARDE DE FRONTIÈRE — seule preuve de vie (son log n'est commité que
   si elle a retiré un doublon) · dispatch attendus 06:01:1x / 12:01:1x / 18:01:1x"
  run "gh run list --workflow radio-boundary-guard.yml --limit 12 --json createdAt,event,conclusion --jq '.[] | [.createdAt, .event, .conclusion] | @tsv'"
else
  section "A/B. SAUTÉS (--no-gh) — la ponctualité et la garde de frontière ne sont PAS
   vérifiées : ne rien conclure sur le déclencheur à partir de ce relevé"
fi

section "C. VERDICTS QUOTIDIENS — 'État' est en ligne 4 (awk FNR==4, pas sed 4p)
   rappel : 'État : 0 coupure' et 'Bilan : N anomalie(s)' ne comptent pas la même chose"
run "ls Radio/logs/diffusion_*.log | wc -l"
run "ls Radio/logs/diffusion_*.log | sed -n '1p;\$p'"
run "awk 'FNR==4' Radio/logs/diffusion_*.log | tail -10"
run "grep -h '^État :' Radio/logs/diffusion_*.log | sed -E 's/·.*//' | sort | uniq -c"

section "D. LE « TROU » DE MINUIT — rempli par des jingles non journalisés (22/12/2026).
   Seule la 1re commande compte ; les suivantes décrivent les rapports antérieurs."
run "python3 Radio/verifier_trous_minuit.py"
run "for f in Radio/logs/diffusion_*.log; do grep -qE '^00:0[0-4]:.*(TROU APRÈS|COUPÉ)' \"\$f\" && echo \"\$f\"; done | wc -l"
# Le compte ci-dessus est DILUÉ : pendant les 40 nuits de panne (17/10→24/11/2026)
# le reset tombait à 03h-05h et ne pouvait pas créer de trou à minuit. Le chiffre
# qui décrit le système normal est celui-ci — c'est lui qu'il faut rapporter.
run "n=0; d=0; for f in Radio/logs/diffusion_*.log; do j=\${f#Radio/logs/diffusion_}; j=\${j%.log}; if [[ \"\$j\" < 2026-10-17 || \"\$j\" > 2026-11-24 ]]; then d=\$((d+1)); grep -qE '^00:0[0-4]:.*(TROU APRÈS|COUPÉ)' \"\$f\" && n=\$((n+1)); fi; done; echo \"trou de minuit, HORS PANNE : \$n / \$d jours\""
run "for f in Radio/logs/diffusion_*.log; do grep -qE '^23:.*BLOC_E_LOUANGE_NUIT.*(TROU APRÈS|COUPÉ)' \"\$f\" && echo \"\$f\"; done | wc -l"

if [ "$SKIP_GH" -eq 0 ]; then
  section "E. ALERTES BÂILLONNÉES — sortie vide = alertes réarmées.
   Toute issue ouverte éteint les workflows de SON sujet : traiter PUIS fermer."
  run "gh issue list --state open --label radio --json number,title,labels,createdAt --jq '.[] | [.number, .createdAt, .title] | @tsv'"
fi

section "F. JINGLES — PAS un indicateur de santé (72 % à 131 % sur 90 j, moyenne 95,0 %
   mesurée le 29/11/2026). Une seule journée n'est jamais un verdict."
run "grep -h '^JINGLES :' Radio/logs/diffusion_*.log | tail -10"

printf '\n\n'
echo "Fin du relevé. À rendre : tableau nuit par nuit, chaque fréquence avec son"
echo "dénominateur et la fenêtre couverte, la date du relevé, et ce qui n'a pas pu"
echo "être vérifié (audience : aucune donnée ; jingles serveur : minorants ~19,5 %)."
