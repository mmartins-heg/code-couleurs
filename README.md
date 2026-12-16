# Code Couleurs

Code Couleurs est un jeu de déduction en français, utilisable sur ordinateur et smartphone. Retrouvez quatre couleurs cachées en dix essais maximum, à l’aide des nombres de couleurs bien placées et présentes mais mal placées.

## État actuel

- Disponible : six couleurs avec libellés et symboles, quatre positions modifiables, dix essais, indices tenant compte des doublons, historique, victoire, défaite et nouvelle partie.
- Disponible : API commune de test **0.2**, utilisant exactement la même partie et le même moteur que l’interface, accessible uniquement avec `?test=1`.
- Disponible : tests Node.js sans dépendances et page de vérification de l’intégration dans le navigateur.
- Dépôt public : [mmartins-heg/code-couleurs](https://github.com/mmartins-heg/code-couleurs). `test` conserve la première version ; `jalon-1` identifie la version API 0.2 vérifiée. Ces tags remplacent respectivement les anciens noms `jalon-1` et `jalon-2`.
- Limites connues : partie en mémoire, réinitialisée en quittant ou actualisant la page ; aucun compte ni sauvegarde. Le jeu s’exécute dans le navigateur et ne prétend pas résister à une inspection technique.
- Disponible : [jeu publié sur GitHub Pages](https://mmartins-heg.github.io/code-couleurs/). La section Jalon 2 présente les vérifications récentes, dont un essai sur smartphone.

## Commencer

Adresses GitHub Pages :

- [Jouer](https://mmartins-heg.github.io/code-couleurs/).
- [Ouvrir le mode test](https://mmartins-heg.github.io/code-couleurs/?test=1).
- [Vérifier l’intégration de l’API](https://mmartins-heg.github.io/code-couleurs/docs/verification.html).

En mode normal, une partie aléatoire démarre immédiatement. Sélectionner une position, choisir une couleur puis valider après avoir rempli les quatre positions. Les couleurs peuvent se répéter et les propositions restent modifiables avant validation. La combinaison reste cachée pendant la partie. Après une victoire ou une défaite, le jeu affiche le résultat et les quatre couleurs du code secret dans l’ordre. **Nouvelle partie** lance un nouveau tirage et masque le nouveau code.

En mode test (`?test=1`), appeler `startGame()` ou cliquer sur **Nouvelle partie** pour quitter l’état initial `not-started`. L’emplacement du code reste masqué, même en fin de partie. En cas de victoire, la proposition gagnante figure dans l’historique.

Pour jouer localement sans installation, télécharger et extraire tout le projet, puis ouvrir `index.html` en conservant les fichiers voisins. JavaScript doit être activé. Une page de fichier sur `github.com` affiche le code source, pas le jeu.

Pour utiliser aussi la page de vérification, lancer le serveur local depuis le dossier du projet. Node.js **24.22.1** est l’environnement vérifié ; npm et les paquets externes ne sont pas nécessaires.

```sh
node server.mjs
```

Ouvrir [http://localhost:4173](http://localhost:4173), puis au besoin [la page de contrôle locale](http://localhost:4173/docs/verification.html). Arrêter le serveur avec `Ctrl+C`. Il écoute uniquement sur l’ordinateur local.

Pour publier ou reprendre la configuration GitHub Pages : dans **Settings → Pages**, sélectionner **Deploy from a branch**, la branche `main` et **/(root)**, puis enregistrer. Il n’y a aucune compilation. Les chemins relatifs et `.nojekyll` permettent l’hébergement sous `/code-couleurs/`. Voir la [documentation officielle GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Installer Code Couleurs

Le jeu peut être installé sous le nom **Code Couleurs**, avec son icône à quatre pastilles. Sur un smartphone, scannez le QR code avec l’appareil photo. Il ouvre le jeu publié et affiche le guide d’installation. Vous pouvez aussi ouvrir le guide depuis **Installer l’application** sous le titre du jeu. [Ouvrir le guide d’installation](https://mmartins-heg.github.io/code-couleurs/?installer=1)

<img src="docs/qr-installation.png" alt="QR code vers le guide d’installation de Code Couleurs" width="200" height="200">

- **iPhone ou iPad** — Dans Safari, ouvrez **Partager**, puis **Sur l’écran d’accueil**. Activez **Ouvrir comme app web** si l’option apparaît, puis touchez **Ajouter**.
- **Android** — Dans Chrome, ouvrez le menu **⋮**, puis **Ajouter à l’écran d’accueil** et **Installer**.
- **Ordinateur** — Dans Chrome ou Edge, utilisez l’icône ou le menu **Installer**. Sur Mac, Safari propose **Fichier → Ajouter au Dock**.

Après un premier chargement en ligne, le jeu peut démarrer hors connexion. La partie reste en mémoire pendant que l’application est ouverte. L’installation se fait depuis une adresse HTTPS ou, pour les essais en local, depuis le serveur Node.js.

## Exemple d’utilisation

- Entrée ou action : avec le secret d’exemple `rouge, rouge, bleu, vert`, proposer `rouge, bleu, rouge, rouge`.
- Résultat attendu : **1 bien placée**, **2 mal placées**, un seul essai consommé et la proposition conservée dans l’historique. Les indices n’indiquent aucune position.
- Entrée ou action : valider une proposition incomplète.
- Résultat attendu : un message explique le refus, sans consommer d’essai ni modifier l’historique.

Pour reproduire l’exemple via la console du navigateur, ouvrir le jeu avec `?test=1`, attendre que `window.codeSecretTest` soit disponible, puis exécuter :

```js
const api = window.codeSecretTest;
api.version; // "0.2"
api.getConfig();
await api.startGame({ secret: ["rouge", "rouge", "bleu", "vert"] });
const state = await api.submitGuess(["rouge", "bleu", "rouge", "rouge"]);
console.assert(state.attempts === 1);
console.assert(state.lastResult.wellPlaced === 1);
console.assert(state.lastResult.misplaced === 2);
api.getState();
```

La configuration renvoyée est :

```json
{
  "apiVersion": "0.2",
  "rulesVersion": "code-couleurs-1.0",
  "secretLength": 4,
  "maxAttempts": 10,
  "allowDuplicates": true,
  "colors": ["rouge", "bleu", "vert", "jaune", "orange", "violet"]
}
```

`getConfig()` et `getState()` sont synchrones. `startGame(options?)` et `submitGuess(guess)` renvoient des promesses, résolues après la mise à jour de l’écran. Attendre chaque appel avant le suivant.

L’état contient `status` (`not-started`, `playing`, `won` ou `lost`), `attempts`, `history: [{ guess, result: { wellPlaced, misplaced } }]`, `lastGuess`, `lastResult` et `lastError`. Les trois derniers champs valent initialement `null`. Les résultats sont sérialisables en JSON et indépendants de l’état interne. Aucun champ `secret` ou `solution` n’est renvoyé.

`startGame()` et `startGame({})` effectuent un tirage aléatoire. `{ secret: [...] }` impose un code pour un test. Toute autre clé ou forme d’options est refusée. Un démarrage invalide rejette la promesse avec une `Error` portant `code` et `message`, sans modifier l’état ni l’écran, y compris `lastError`.

Un refus de `submitGuess` résout la promesse vers l’état courant avec `lastError: { code, message }`, sans changer les données de jeu. Priorités : `game-not-started`, `game-finished`, `invalid-type`, `invalid-length`, `invalid-color`. Un tableau doit être dense et composé de chaînes ; leur type est contrôlé avant la longueur, puis les couleurs autorisées. Un démarrage réussi ou une proposition valide efface `lastError`.

Sans `?test=1`, `window.codeSecretTest` n’est pas exposé. Aucun appel à un serveur applicatif ou service d’IA, aucune clé et aucune donnée personnelle ne sont nécessaires.

## Vérifier

Depuis le dossier du projet :

```sh
node --test
```

Résultat local le **19 novembre 2026**, sous Windows avec Node.js 24.22.1 : **19 tests réussis, aucun échec**. Ils couvrent configuration, état initial, T01 à T09, priorités des refus, options invalides, indépendance des données, nouveau tirage, victoire au dixième essai, défaite, blocage et redémarrage. Un contrôle exhaustif compare les **1 679 616 couples** de codes à un calcul indépendant par fréquences. Un autre contrôle vérifie que les scripts de la page se compilent sans chargeur de modules.

Dans [la page de vérification](https://mmartins-heg.github.io/code-couleurs/docs/verification.html), cliquer sur **Exécuter les contrôles**. Elle charge le véritable jeu dans un cadre et compare l’API avec l’écran. Résultat local via HTTP, puis confirmé sur **l’adresse GitHub Pages publiée** dans le navigateur intégré de Codex le **19 novembre 2026** : **20 contrôles réussis, aucun échec**. Cela couvre notamment l’absence de l’API en mode normal, les promesses, T01 à T09, les refus, la victoire au dixième essai, la défaite, l’absence de révélation, les copies indépendantes, les actions de l’interface et le rechargement propre du mode test. Cette page ne remplace pas l’outil de test de l’enseignant, non fourni.

Le workflow GitHub des tests et le premier déploiement Pages ont réussi pour le commit applicatif `0412675`. L’interface publiée a aussi été examinée à **375 × 812** et **1280 × 1050** : sélection, validation d’une proposition, historique, indices et nouvelle partie fonctionnels ; aucun débordement horizontal observé. Le tag `jalon-1` (anciennement `jalon-2`) ajoute à ce même code la documentation des résultats.

Contrôles manuels utiles : modifier une position avant validation ; jouer au clavier (`Tab`, `Entrée` ou `Espace`) ; ouvrir et fermer les règles ; examiner les propositions et indices ; relancer une partie ; vérifier sur un smartphone physique. L’ouverture directe `file://` n’est pas contrôlable par l’outil de navigateur utilisé ici ; le chargement sans modules est testé séparément.

Les résultats historiques du 17 novembre concernaient la première version, désormais repérée par `test`, et ne constituent pas la vérification de l’API 0.2. [La capture initiale](docs/apercu-ordinateur.jpg) illustre uniquement la présentation de cette première version.

## Jalon 2

### Interface mobile avant et après

J’ai demandé une interface mobile qui permette de voir les commandes et l’historique sans défiler entre les deux. Codex a proposé de réduire les espacements et de placer **Valider la proposition** et **Nouvelle partie** côte à côte. J’ai retenu cette disposition pour garder les commandes et les indices du dernier coup visibles ensemble, puis j’ai validé sa publication.

Le **2 décembre 2026**, Codex a rejoué le même essai en mode normal sur les deux versions, dans son navigateur intégré réglé à **375 × 812 px**. Depuis une partie neuve, Codex a validé la proposition `rouge, bleu, vert, jaune`, vérifié la première ligne de l’historique et le compteur, puis mesuré les positions depuis le haut de la page.

| Version testée | Bas des commandes | Bas des dix lignes d’historique | Résultat observé |
| --- | ---: | ---: | --- |
| Avant · `97137a0`, extrait de Git et servi en local | 870 px | 1 606 px | Il fallait défiler pour atteindre le bas des commandes et voir l’historique complet. |
| Après · `1ea80b5`, servi par GitHub Pages | 325 px | 705 px | Les commandes, les dix lignes et la légende étaient visibles ensemble. La légende se terminait à 799 px et la page tenait dans les 812 px de l’écran. |

Dans les deux versions, la proposition a été enregistrée à la première ligne et le compteur affichait neuf essais restants. [Jeu publié](https://mmartins-heg.github.io/code-couleurs/) · [Déploiement du commit `1ea80b5`](https://github.com/mmartins-heg/code-couleurs/actions/runs/46856283802)

### Essai sur smartphone

J’ai joué en mode normal sur mon smartphone avec la version publiée sur GitHub Pages. J’ai terminé une partie pour vérifier que les quatre couleurs du code secret s’affichent à la fin. **Résultat observé.** Le code secret s’est bien affiché. Le modèle du smartphone et le navigateur restent à préciser.

### Scénario avec doublons sur GitHub Pages

Le **2 décembre 2026**, Codex a relancé le contrôle **T09** sur le commit publié `1ea80b5`. Le contrôle fixe le secret à `rouge, rouge, bleu, vert`, puis envoie la proposition `rouge, bleu, rouge, rouge` via l’API 0.2 en mode test.

**Résultat obtenu.** L’API a renvoyé **1 bien placée et 2 mal placées**, avec **1 essai consommé**. L’écran affichait **9 essais restants** et une seule ligne remplie dans l’historique, avec la proposition et les mêmes indices. T09 fait partie des **21 contrôles réussis, sans échec**, sur la page du projet. [Page de vérification publiée](https://mmartins-heg.github.io/code-couleurs/docs/verification.html)

## Se repérer

| Fichier ou dossier | Rôle |
| --- | --- |
| `index.html` | Page, règles et chargement des scripts. |
| `style.css` | Présentation ordinateur/mobile et focus clavier. |
| `game-core.js` | Moteur unique : état, validation, indices, démarrage et propositions. |
| `game.js` | Adaptateur en module pour les tests et intégrations. |
| `app.js` | Interface et API commune, branchées sur la même instance du moteur. |
| `tests/game.test.js` | Tests des règles et du contrat 0.2. |
| `tests/classic-loading.test.js` | Contrôle du chargement sans modules. |
| `docs/verification.html` et `docs/verification.js` | Contrôles API/interface reproductibles dans le navigateur. |
| `server.mjs` | Serveur local statique de développement, sans API HTTP. |
| `.github/workflows/checks.yml` | Exécution des tests Node.js sur GitHub. |
| `AGENTS.md` | Consignes de travail. |

Les sources de référence sont les sept règles fournies pour le projet (`code-couleurs-1.0`) et le document pédagogique **API commune de test — Code secret en couleurs, contrat 0.2, édition Google 1.5, mise à jour du 28/10/2026**. Le document pédagogique n’est pas redistribué dans ce dépôt.

Les règles communes restent : quatre couleurs parmi les six identifiants exacts, répétitions possibles, secret fixe, dix essais maximum, contrôle des occurrences restantes après les bien placées, victoire prioritaire au dixième essai, historique conservé jusqu’au redémarrage et refus sans consommation d’essai. Un nouveau tirage peut donner le même code par hasard.

Le projet utilise un site statique sans dépendances ni stockage de la partie.

## Aide et reprise

Signaler un problème dans les [Issues du dépôt](https://github.com/mmartins-heg/code-couleurs/issues) avec les étapes, le navigateur, le résultat attendu et observé, sans données privées. Responsable : propriétaire du dépôt, `mmartins-heg`.

Pour contribuer : lire `AGENTS.md`, limiter les modifications au sujet traité, exécuter `node --test` et les contrôles d’intégration pertinents, puis décrire les résultats dans une pull request. La licence de diffusion reste à choisir par le propriétaire ; aucun texte de licence n’a été attribué sans décision de sa part.
