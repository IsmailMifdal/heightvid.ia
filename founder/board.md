# Conseil d’administration : Prismora

Séance du 10/12/2026. Mémos complets : `founder/board/offers.md`, `monopoly.md`, `product.md`. Dossier remis : `founder/board/brief.md`.

## 1. Le vote

| Regard | Note | Vote |
|---|---|---|
| Offre (offers lens) | 4/10 | FUND IF |
| Monopole (monopoly lens) | 3/10 | PASS |
| Produit (product lens) | 4/10 | FUND IF |

**2 FUND IF, 1 PASS. Note moyenne : 3,7/10.**

Le conseil ne finance pas Prismora tel qu’il est présenté aujourd’hui. Deux membres financeraient une version resserrée, sous conditions. Le troisième passe, faute d’avantage défendable.

## 2. Les risques soulevés par plusieurs membres

1. **Un produit de revendeur, sans différence visible (les trois membres).** Les modèles sont loués à fal.ai, accessibles à tous au même tarif, et la structure du site reprend celle de higgsfield.ai. Seuls la langue et l’euro distinguent Prismora. Or une suite existante peut traduire son interface, et la marge brute de 30 à 40 % est justement celle que la concurrence vient effacer.
2. **Un catalogue d’outils, pas un résultat (Offre et Produit ; le Monopole demande quel petit marché posséder).** Une douzaine de modèles et d’outils, aucune promesse en une phrase, et des studios métier (la seule brique qui réduirait l’effort du créateur) non construits.
3. **Aucune distribution (Offre et Monopole).** Pas de canal choisi, moins de 500 €, quelques heures par semaine. On ne sait ni comment arrivent les 100 premiers clients, ni combien chacun coûte.
4. **Un marché non vérifié (les trois membres).** Nombre de créateurs francophones payants, prix des concurrents, taux de conversion des 30 crédits offerts : tout reste inconnu.

Risques signalés par un seul membre :
- **Produit** : des coutures visibles. Un solde fal.ai à zéro fait échouer les générations en silence, et les studios « Bientôt » promettent ce qui n’existe pas.
- **Produit** : cinq premières minutes fragiles. 30 crédits = 4 images ou une seule vidéo de 5 s, des noms de modèles obscurs, une monnaie abstraite.
- **Monopole** : dépendance totale à fal.ai, sur les prix comme sur le catalogue de modèles.

## 3. Conditions à remplir (checklist pour la suite du pack)

- [ ] **Choisir une niche et un résultat**, puis le dire en une phrase : « Prismora aide [ce créateur précis] à [ce résultat] en [ce temps] ». (Offre, Produit, Monopole)
- [ ] **Construire un seul parcours complet autour de ce résultat**, par exemple le short vertical, du prompt à la vidéo 9:16 avec voix off. Le mettre en avant sur l’accueil et faire passer le reste du catalogue au second plan. (Offre, Produit)
- [ ] **Formuler une offre-résultat** avec une garantie réelle, au-delà du remboursement technique, et des bonus peu coûteux à livrer : modèles de prompts, formats prêts, voix off incluse. → `/founder-offer` (Offre)
- [ ] **Concevoir les cinq premières minutes** pour que les 30 crédits offerts produisent un résultat qu’on a envie de publier. (Produit)
- [ ] **Vérifier qu’un créateur comprend le crédit** et ce qu’il obtient pour 5 €. → `/founder-consumer` (Produit, Offre)
- [ ] **Établir qui vend déjà quoi à ce créateur, et à quel prix**, et s’assurer que l’offre ne se résume pas à « moins cher, en français ». → `/founder-competitors` (les trois membres)
- [ ] **Vérifier que la marge finance l’acquisition**, après frais Stripe, Vercel et Railway, y compris sur le pack à 5 €. → `/founder-cfo` (Offre, Produit)
- [ ] **Choisir le canal des 100 premiers clients** et estimer leur coût. → `/founder-marketing` puis `/founder-cfo` (Offre, Monopole)
- [ ] **Désigner l’avantage durable visé** (technologie, réseau, échelle ou marque) et sa première brique concrète. (Monopole)
- [ ] **Retirer de l’interface tout ce qui est « Bientôt »** tant que ce n’est pas construit. (Produit)
- [ ] **Fermer les coutures avant le lancement** : solde fal.ai rechargé avec une alerte automatique, Stripe en mode réel, message clair au client si un fournisseur tombe. → `/founder-ops` (Produit)
- [ ] **Obtenir une première preuve** : quelques créateurs payants et des exemples avant/après publiables. → `/founder-launch` (Offre)

## 4. La version la plus forte que le conseil voit

Ce n’est pas ce qui a été présenté. La version la plus forte n’est pas une suite IA généraliste en français : c’est **un studio d’un seul résultat pour un créateur précis**.

Par exemple : « des shorts verticaux prêts à publier, avec voix off française, en quelques minutes ». Le créateur donne une idée ou un script, et Prismora enchaîne l’image, l’animation, le recadrage 9:16 et la voix off. Tout cela est déjà construit sous forme d’outils séparés : il reste à les assembler en un parcours, puis à le vendre comme un résultat (un nombre de shorts par mois) plutôt que comme des crédits. Le catalogue actuel reste disponible pour les utilisateurs avancés.

Sur l’avantage durable, le conseil reste divisé :
- **Offre et Produit** voient la défense dans la qualité de ce parcours et dans la preuve accumulée (exemples, cas clients).
- **Monopole** doute que « créateurs francophones » soit un marché que l’on puisse dominer. Il suggère un métier plus étroit (agents immobiliers, restaurateurs, créateurs manga), où un petit acteur peut devenir la référence avant d’élargir. Il passe tant que cet avantage n’est pas nommé.

C’est au fondateur de trancher, idéalement après le panel d’acheteurs simulé.
