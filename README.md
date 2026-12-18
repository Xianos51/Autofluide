# L’Atelier

Jeu incrémentiel français, contemplatif et entièrement statique. L’interface utilise une palette claire et mate, un mode discret monochrome et une pause immédiate.

## Jouer

Le site est publié sur [GitHub Pages](https://xianos51.github.io/Autofluide/) par le workflow `.github/workflows/pages.yml`. Aucune installation, aucun compte et aucun service externe ne sont nécessaires.

La progression est enregistrée dans le stockage local du navigateur. Les réglages permettent d’exporter et d’importer une sauvegarde JSON pour changer d’appareil ou conserver une copie.

## Contenu de la version 1.0.0

- Huit machines avec achats ×1, ×10 ou maximum et paliers de rendement.
- Huit améliorations et huit recherches.
- Trois contrats aléatoires sans limite de temps.
- Opportunités facultatives et douze succès avec récompenses.
- Prestige à partir de 100 000 éclats par partie et cinq héritages permanents.
- Production hors ligne plafonnée, export/import et effacement de sauvegarde.
- Mode discret avec raccourci `Ctrl + Maj + D`, pause et affichage mobile.

**Version 1.0.0 — 18 décembre 2026.** La note de version est accessible depuis le pied de page et le badge d’en-tête.

## Vérifications

Le projet n’a aucune dépendance npm. Node.js 22 suffit pour lancer les tests :

```bash
npm test
npm run check
```

Les tests couvrent les ressources, les coûts, les paliers, les recherches, les contrats, les opportunités, le hors ligne, le prestige, les succès, les imports et les formats d’affichage.

Pour un aperçu local, servir le dossier avec n’importe quel serveur statique, par exemple :

```bash
python3 -m http.server 8080
```

## Structure

- `index.html` : structure accessible et dialogues.
- `styles.css` : thèmes standard et discret, mise en page adaptable.
- `src/data.js` : contenu et équilibrage.
- `src/engine.js` : calculs et règles du jeu, indépendants du DOM.
- `src/game.js` : interface et sauvegarde locale.
- `src/format.js` : formats français des nombres et durées.
- `tests/` : tests automatisés avec `node:test`.
- `.github/workflows/pages.yml` : tests et déploiement continu sur `main`.
- `.github/workflows/tests.yml` : vérifications automatiques des pull requests.
