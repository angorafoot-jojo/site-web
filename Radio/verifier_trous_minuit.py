"""Confronte les « trous » de minuit des rapports archivés au journal du serveur.

    python3 Radio/verifier_trous_minuit.py

Lecture seule, aucun appel réseau. Relit chaque rapport diffusion_<date>.log,
recalcule ses anomalies avec et sans la preuve apportée par
liquidsoap_events_<date>.log, et affiche les deux comptes. Sert à reproduire
les chiffres de PROCEDURE_TROU_DE_MINUIT.md §0.
"""
from __future__ import annotations

import re
import sys
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from playback_report import (load_sibling_logs, playback_incidents,  # noqa: E402
                             transitions_from_logs)

LOGS = Path(__file__).parent / "logs"
LIGNE = re.compile(
    r"(\d\d:\d\d:\d\d) (.{28}) +(\S+) +(\S+)\s+(?:[+-]\d+s)?\s*"
    r"(?:✅|⚠️ TROU APRÈS|🎵 PUIS JINGLES DE TRANSITION|❌ COUPÉ|❔ durée inconnue|⏳ [^)]*\))\s+(.*)$")


def secondes(texte: str) -> int:
    h, m, s = re.fullmatch(r"(?:(\d+)h)?(\d+)m(\d+)s", texte).groups()
    return int(h or 0) * 3600 + int(m) * 60 + int(s)


def historique(jour: date) -> list[dict]:
    """Reconstruit l'historique AzuraCast d'une journée depuis son rapport."""
    fichier = LOGS / f"diffusion_{jour}.log"
    if not fichier.exists():
        return []
    entrees = []
    for ligne in fichier.read_text(encoding="utf-8").splitlines():
        m = LIGNE.match(ligne)
        if m:
            debut = datetime.fromisoformat(f"{jour} {m[1]}").replace(tzinfo=timezone.utc)
            entrees.append({"played_at": debut.timestamp(), "duration": secondes(m[3]),
                            "playlist": m[2].strip(), "song": {"title": m[5]}})
    return entrees


def main() -> int:
    jours = sorted(date.fromisoformat(f.stem.removeprefix("diffusion_"))
                   for f in LOGS.glob("diffusion_*.log"))
    if not jours:
        print("Aucun rapport archivé.")
        return 1
    avant, apres, restants = 0, 0, []
    for jour in jours:
        passages = historique(jour) + historique(jour + timedelta(days=1))[:2]
        preuves = transitions_from_logs(load_sibling_logs(jour, LOGS))

        def trous(transitions):
            return [a for a in playback_incidents(passages, jour, transitions=transitions)
                    if a["kind"] == "TROU" and a["dt"].time() < time(0, 5)]

        avant += bool(trous(()))
        sans_preuve = trous(preuves)
        apres += bool(sans_preuve)
        restants += [f"{a['dt']:%F %T}  +{a['severity']:.0f} s  {a['title']}"
                     for a in sans_preuve]
    print(f"{len(jours)} rapports, du {jours[0]} au {jours[-1]}")
    print(f"Journées avec un « trou » entre 00:00 et 00:05 : {avant}")
    print(f"  … dont le serveur ne prouve pas qu'il était rempli : {apres}")
    print("\n".join(restants))
    return 0


if __name__ == "__main__":
    sys.exit(main())
