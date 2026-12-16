# Parcours Playwright de l’atelier 8

Depuis ce dossier, installer la dépendance de test et le navigateur, puis lancer les parcours.

```powershell
npm install
npx playwright install chromium
npm test -- https://mmartins-heg.github.io/code-couleurs/ ./rapports/jeu-publie
```

Ouvrir `rapport.html` dans le dossier indiqué et garder les PNG à côté du rapport. Chaque parcours a son action, son attendu, son résultat et une capture si le navigateur a pu la prendre. Un écart ou un parcours non vérifié donne un code de sortie de 1.

Pour suivre l’exécution à l’écran, définir `$env:CODE_COULEURS_HEADED = '1'`. Pour utiliser Microsoft Edge déjà installé, définir `$env:CODE_COULEURS_BROWSER = 'msedge'`. Un troisième argument facultatif permet de comparer les principaux fichiers reçus à un commit du dépôt local.

Les parcours couvrent les commandes tactiles à 375 et 320 pixels de large, le clavier, la modification d’une proposition, les répétitions, le refus d’une proposition incomplète, la victoire au dixième essai, la défaite et le redémarrage. Les deux parcours de fin de partie fixent le tirage dans le navigateur à Rouge, Bleu, Vert, Jaune et vérifient quand le jeu révèle cette combinaison. Toutes les propositions passent par les commandes visibles en mode normal.
