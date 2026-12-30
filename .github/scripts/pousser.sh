#!/usr/bin/env bash
# Envoie sur `main` les commits qu'une tâche radio vient de faire, en réessayant.
#
# Le 28/12/2026, GitHub a refusé deux envois de suite à 9 s d'écart (« fatal
# error in commit_refs_rules », un raté de leur côté). La tâche ne faisait que
# deux essais : la rotation était à l'antenne, mais pas enregistrée, et le
# secours l'a refaite. Ici : 7 essais étalés sur un peu plus de 5 minutes.
#
# POUSSER_ATTENTES : secondes d'attente entre les essais (les tests mettent 0).
set -uo pipefail

read -ra attentes <<< "${POUSSER_ATTENTES:-5 15 30 60 90 120}"
total=$(( ${#attentes[@]} + 1 ))

for (( essai = 1; essai <= total; essai++ )); do
  if git push; then
    if (( essai > 1 )); then echo "::notice::Enregistré au bout de $essai essais."; fi
    exit 0
  fi
  if (( essai == total )); then break; fi

  attente=${attentes[essai - 1]}
  echo "Essai $essai sur $total refusé, nouvel essai dans $attente s."
  sleep "$attente"

  # Un autre workflow a pu pousser entre-temps : se remettre à jour d'abord.
  if ! git pull --rebase origin main; then
    if [ -d "$(git rev-parse --git-path rebase-merge)" ] || [ -d "$(git rev-parse --git-path rebase-apply)" ]; then
      git rebase --abort
      echo "::error::Un autre workflow a modifié le même fichier : réessayer n'y changera rien."
      exit 1
    fi
    echo "Mise à jour impossible pour l'instant, on réessaie quand même."
  fi
done

echo "::error::GitHub a refusé l'enregistrement $total fois."
exit 1
