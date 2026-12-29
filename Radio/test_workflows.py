"""Tests de ce que les workflows radio font eux-mêmes : enregistrer et alerter.

Le 28/12/2026, un raté de GitHub a produit deux alertes fausses en une nuit :
« la radio diffuse les blocs de la veille » (les nouveaux étaient à l'antenne)
et « déclencheur externe défaillant » (il était parti à 23:31:03). Ici, on lit
les scripts dans les fichiers YAML et on les exécute, avec un faux GitHub.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

RACINE = Path(__file__).resolve().parent.parent
WORKFLOWS = RACINE / ".github" / "workflows"
POUSSER = RACINE / ".github" / "scripts" / "pousser.sh"


# ── Enregistrement : .github/scripts/pousser.sh ──────────────────────────────

def git(dossier: Path, *args: str) -> str:
    return subprocess.run(["git", *args], cwd=dossier, check=True, capture_output=True, text=True).stdout.strip()


def commiter(dossier: Path, nom: str, contenu: str) -> None:
    (dossier / nom).write_text(contenu, encoding="utf-8")
    git(dossier, "add", nom)
    git(dossier, "commit", "-qm", f"modifie {nom}")


@pytest.fixture
def depot(tmp_path: Path):
    """Un faux GitHub, la copie du run, et celle d'un autre workflow."""
    distant, run, autre = tmp_path / "distant.git", tmp_path / "run", tmp_path / "autre"
    git(tmp_path, "init", "-q", "--bare", "-b", "main", str(distant))
    for copie in (run, autre):
        git(tmp_path, "clone", "-q", str(distant), str(copie))
        git(copie, "config", "user.name", "Test")
        git(copie, "config", "user.email", "test@example.com")
        if copie is run:
            git(copie, "switch", "-qC", "main")
            commiter(copie, "etat.json", "43")
            git(copie, "push", "-q", "-u", "origin", "main")
    return distant, run, autre


def refuser(distant: Path, fois: int) -> Path:
    """Le serveur refuse les `fois` premiers envois, comme GitHub le 28/12/2026."""
    compteur = distant / "essais"
    compteur.write_text("0")
    crochet = distant / "hooks" / "pre-receive"
    crochet.parent.mkdir(exist_ok=True)
    crochet.write_text(
        f'#!/bin/sh\nn=$(($(cat "{compteur}") + 1)); echo $n > "{compteur}"\n'
        f'[ $n -gt {fois} ] || {{ echo "fatal error in commit_refs_rules" >&2; exit 1; }}\n'
    )
    crochet.chmod(0o755)
    return compteur


def pousser(run: Path, attentes: str = "0 0 0") -> subprocess.CompletedProcess:
    return subprocess.run(["bash", str(POUSSER)], cwd=run, capture_output=True, text=True,
                          env={**os.environ, "POUSSER_ATTENTES": attentes})


def test_pousser_du_premier_coup(depot):
    distant, run, _ = depot
    commiter(run, "etat.json", "44")
    assert pousser(run).returncode == 0
    assert git(distant, "show", "main:etat.json") == "44"


def test_pousser_sans_rien_a_envoyer(depot):
    _, run, _ = depot
    assert pousser(run).returncode == 0


def test_pousser_survit_a_trois_refus(depot):
    """La panne du 28/12 : l'ancienne ligne s'arrêtait au deuxième refus."""
    distant, run, _ = depot
    compteur = refuser(distant, 3)
    commiter(run, "etat.json", "44")
    resultat = pousser(run)
    assert resultat.returncode == 0, resultat.stderr
    assert "au bout de 4 essais" in resultat.stdout
    assert compteur.read_text().strip() == "4"
    assert git(distant, "show", "main:etat.json") == "44"


def test_pousser_echoue_franchement_si_le_refus_dure(depot):
    distant, run, _ = depot
    compteur = refuser(distant, 99)
    commiter(run, "etat.json", "44")
    resultat = pousser(run)
    assert resultat.returncode == 1
    assert "::error::GitHub a refusé l'enregistrement 4 fois." in resultat.stdout
    assert compteur.read_text().strip() == "4"


def test_pousser_garde_le_travail_d_un_autre_workflow(depot):
    distant, run, autre = depot
    git(autre, "pull", "-q", "origin", "main")
    commiter(autre, "journal.log", "capture")
    git(autre, "push", "-q", "origin", "HEAD:main")
    commiter(run, "etat.json", "44")
    assert pousser(run).returncode == 0
    assert git(distant, "show", "main:etat.json") == "44"
    assert git(distant, "show", "main:journal.log") == "capture"


def test_pousser_n_insiste_pas_sur_un_conflit(depot):
    distant, run, autre = depot
    git(autre, "pull", "-q", "origin", "main")
    commiter(autre, "etat.json", "50")
    git(autre, "push", "-q", "origin", "HEAD:main")
    commiter(run, "etat.json", "44")
    resultat = pousser(run)
    assert resultat.returncode == 1
    assert "a modifié le même fichier" in resultat.stdout
    assert git(distant, "show", "main:etat.json") == "50"
    assert "rebase" not in git(run, "status")


def test_attentes_reelles_et_fin_avant_minuit():
    """La rotation finit vers 23h38 : les essais doivent tenir avant le reset de 00h00."""
    ligne = next(l for l in POUSSER.read_text(encoding="utf-8").splitlines() if "POUSSER_ATTENTES:-" in l)
    attentes = [int(n) for n in ligne.split(":-")[1].split("}")[0].split()]
    assert attentes == sorted(attentes)
    assert 240 <= sum(attentes) <= 600


def test_aucun_workflow_ne_pousse_sans_reessayer():
    for fichier in WORKFLOWS.glob("radio-*.yml"):
        assert "git push" not in fichier.read_text(encoding="utf-8"), fichier.name


# ── Alertes : scripts lus dans les YAML, exécutés avec un faux GitHub ────────

sans_node = pytest.mark.skipif(shutil.which("node") is None, reason="node absent")

BANC = r"""
const cas = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const appels = [];
const VraieDate = Date;
class DateFixe extends VraieDate { constructor(...a) { super(...(a.length ? a : [cas.maintenant])); } }
const noter = (nom, reponse) => async (args) => { appels.push({ nom, args }); return { data: reponse }; };
const github = { rest: {
  issues: {
    create: noter('create', {}), createComment: noter('createComment', {}),
    listForRepo: async () => ({ data: cas.ouvertes || [] }),
  },
  actions: { listWorkflowRuns: async (args) => {
    appels.push({ nom: 'listWorkflowRuns', args });
    if (cas.refus) throw new Error(cas.refus);
    return { data: { workflow_runs: cas.runs || [] } };
  } },
} };
const context = { eventName: cas.evenement, runId: 1, serverUrl: 'https://github.com', repo: { owner: 'o', repo: 'r' } };
const muet = { log() {} };
const core = { notice(message) { appels.push({ nom: 'notice', args: { message } }); } };
const Asynchrone = Object.getPrototypeOf(async function () {}).constructor;
new Asynchrone('github', 'context', 'core', 'process', 'Date', 'console', cas.script)
  (github, context, core, { env: cas.env }, DateFixe, muet)
  .then(() => console.log(JSON.stringify(appels)))
  .catch((e) => { console.error(e); process.exit(1); });
"""


def executer(script: str, env: dict, **cas) -> list[dict]:
    assert "${{" not in script, "valeur GitHub collée dans le script : la passer par env"
    entree = {"script": script, "env": env, "evenement": "workflow_dispatch",
              "maintenant": "2026-12-28T23:38:40Z", **cas}
    resultat = subprocess.run(["node", "-e", BANC], input=json.dumps(entree), capture_output=True, text=True)
    assert resultat.returncode == 0, resultat.stderr
    return json.loads(resultat.stdout)


def alerte(workflow: str, env: dict, evenement: str = "workflow_dispatch") -> dict:
    """L'issue ouverte par « Notifier en cas d'échec » pour ces résultats d'étapes."""
    tache = next(iter(yaml.safe_load((WORKFLOWS / workflow).read_text(encoding="utf-8"))["jobs"].values()))
    etape = next(e for e in tache["steps"] if e["name"] == "Notifier en cas d'échec")
    # Les noms d'étapes lus par l'alerte doivent exister, sinon elle se trompe en silence.
    ids = {e.get("id") for e in tache["steps"]}
    for valeur in etape["env"].values():
        assert valeur.split("steps.")[1].split(".")[0] in ids
    assert set(etape["env"]) == set(env)
    appels = executer(etape["with"]["script"], env, evenement=evenement)
    assert [a["nom"] for a in appels] == ["create"]
    assert appels[0]["args"]["labels"] == ["radio", "urgent"]
    return appels[0]["args"]


@sans_node
@pytest.mark.parametrize("rotation, sauvegarde, evenement, titre, dit, ne_dit_pas", [
    # La nuit du 28/12/2026.
    ("success", "failure", "workflow_dispatch", "Rotation faite, mais pas enregistrée",
     ["a bien reçu ses nouveaux blocs", "le lancement de secours refera la rotation"], ["la veille", "écouter l'antenne"]),
    ("success", "failure", "schedule", "Rotation faite, mais pas enregistrée",
     ["a bien reçu ses nouveaux blocs", "deux jours de suite"], ["la veille", "lancement de secours refera"]),
    ("failure", "skipped", "workflow_dispatch", "Rotation radio échouée",
     ["vides ou incomplets", "écouter l'antenne"], ["a bien reçu"]),
    ("skipped", "skipped", "workflow_dispatch", "Rotation radio pas lancée",
     ["rediffuse les blocs de la veille"], ["a bien reçu", "vides"]),
    ("", "", "workflow_dispatch", "Rotation radio pas lancée", ["rediffuse les blocs de la veille"], ["a bien reçu"]),
    ("success", "success", "schedule", "une alerte n'est pas partie", ["faite et enregistrée"], ["la veille"]),
])
def test_alerte_rotation_dit_ce_qui_a_echoue(rotation, sauvegarde, evenement, titre, dit, ne_dit_pas):
    issue = alerte("radio-rotation.yml", {"ROTATION": rotation, "SAUVEGARDE": sauvegarde}, evenement)
    assert titre in issue["title"] and issue["title"].endswith("2026-12-28")
    for texte in dit:
        assert texte in issue["body"]
    for texte in ne_dit_pas:
        assert texte not in issue["body"]


@sans_node
@pytest.mark.parametrize("reset, sauvegarde, evenement, titre, dit", [
    ("success", "failure", "workflow_dispatch", "Reset AutoDJ fait, mais pas enregistré", "coupera une fois le titre"),
    ("success", "failure", "schedule", "Reset AutoDJ fait, mais pas enregistré", "L'antenne n'est pas touchée"),
    ("failure", "success", "workflow_dispatch", "Reset AutoDJ échoué", "Backend → Restart"),
    ("failure", "failure", "workflow_dispatch", "Reset AutoDJ échoué", "Backend → Restart"),
    ("skipped", "skipped", "workflow_dispatch", "Reset AutoDJ pas lancé", "n'a pas redémarré"),
    ("success", "success", "schedule", "une alerte n'est pas partie", "fait et enregistré"),
])
def test_alerte_reset_dit_ce_qui_a_echoue(reset, sauvegarde, evenement, titre, dit):
    issue = alerte("radio-midnight-reset.yml", {"RESET": reset, "SAUVEGARDE": sauvegarde}, evenement)
    assert titre in issue["title"]
    assert dit in issue["body"]


def declencheur(fichier="radio-rotation.yml", heure="23h30", maintenant="2026-12-29T04:53:54Z", **cas) -> list[dict]:
    action = yaml.safe_load((RACINE / ".github/actions/alerte-declencheur/action.yml").read_text(encoding="utf-8"))
    etape = action["runs"]["steps"][0]
    env = {"TACHE": "la rotation", "HEURE": heure, "CONSEQUENCE": "du retard.",
           "GITHUB_WORKFLOW_REF": f"o/r/.github/workflows/{fichier}@refs/heads/main"}
    assert set(etape["env"]) == set(env) - {"GITHUB_WORKFLOW_REF"}
    return executer(etape["with"]["script"], env, evenement="schedule", maintenant=maintenant, **cas)


def run(conclusion):
    return {"created_at": "2026-12-28T23:31:03Z", "conclusion": conclusion, "html_url": "https://x/1"}


@sans_node
def test_declencheur_non_accuse_quand_il_est_parti():
    """L'issue 61 du 29/12/2026 : le run de 23:31:03 existait, en échec, et avait déjà prévenu."""
    appels = declencheur(runs=[run("failure")])
    assert [a["nom"] for a in appels] == ["listWorkflowRuns", "notice"]


@sans_node
def test_declencheur_accuse_quand_il_n_est_pas_parti():
    issue = declencheur()[-1]
    assert issue["nom"] == "create"
    assert issue["args"]["labels"] == ["radio", "declencheur"]
    assert "Vérifié : aucun lancement externe de `radio-rotation.yml`" in issue["args"]["body"]


@sans_node
@pytest.mark.parametrize("conclusion", ["cancelled", "success", None])
def test_declencheur_parti_sans_avoir_prevenu(conclusion):
    """Un run annulé n'ouvre pas d'alerte : se taire ici cacherait la nuit manquée."""
    issue = declencheur(runs=[run(conclusion)])[-1]
    assert issue["nom"] == "create"
    assert "cron-job.org a bien lancé la tâche" in issue["args"]["body"]
    assert "n'a pas répondu." not in issue["args"]["body"]


@sans_node
def test_declencheur_alerte_quand_meme_si_github_ne_repond_pas():
    issue = declencheur(refus="403")[-1]
    assert issue["nom"] == "create"
    assert "Cause non vérifiée (403)" in issue["args"]["body"]


@sans_node
def test_declencheur_commente_l_issue_deja_ouverte():
    appel = declencheur(ouvertes=[{"number": 18, "comments": 3}])[-1]
    assert appel["nom"] == "createComment" and appel["args"]["issue_number"] == 18
    assert "5ᵉ occurrence" in appel["args"]["body"]


@sans_node
@pytest.mark.parametrize("fichier, heure, maintenant, fenetre", [
    ("radio-rotation.yml", "23h30", "2026-12-29T04:53:54Z", "2026-12-28T23:25:00Z..2026-12-29T00:00:00Z"),
    # Secours presque un jour en retard, comme le 03/12/2026.
    ("radio-rotation.yml", "23h30", "2026-12-29T22:13:00Z", "2026-12-28T23:25:00Z..2026-12-29T00:00:00Z"),
    ("radio-midnight-reset.yml", "00h00", "2026-12-29T05:31:09Z", "2026-12-28T23:55:00Z..2026-12-29T00:30:00Z"),
    ("radio-midnight-reset.yml", "00h00", "2026-12-29T23:10:00Z", "2026-12-28T23:55:00Z..2026-12-29T00:30:00Z"),
])
def test_declencheur_cherche_autour_de_l_heure_prevue(fichier, heure, maintenant, fenetre):
    demande = declencheur(fichier, heure, maintenant)[0]["args"]
    assert demande["created"] == fenetre
    assert demande["workflow_id"] == fichier and demande["event"] == "workflow_dispatch"


@pytest.mark.parametrize("workflow", ["radio-rotation.yml", "radio-midnight-reset.yml"])
def test_droit_de_lire_les_lancements(workflow):
    tache = next(iter(yaml.safe_load((WORKFLOWS / workflow).read_text(encoding="utf-8"))["jobs"].values()))
    assert tache["permissions"]["actions"] == "read"
