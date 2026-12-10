# Dossier remis au conseil : Prismora

Ce dossier décrit le projet tel que le fondateur l’a présenté et tel qu’il existe aujourd’hui. Il ne contient aucun avis sur l’idée.

## L’idée

- **Nom** : Prismora (site en ligne : https://heightvid-ia.vercel.app, code : dépôt GitHub IsmailMifdal/heightvid.ia).
- **Ce que c’est** : une suite web de création par IA. L’utilisateur génère des images, des vidéos et de l’audio, et retouche des images, en payant à l’usage avec des crédits. Les modèles d’IA ne sont pas développés par Prismora : ils sont loués à l’usage à fal.ai, un fournisseur qui donne accès à des modèles tiers (Google, ByteDance, Kuaishou, Black Forest Labs, ElevenLabs…).
- **Client visé** : les créateurs de contenu francophones (TikTok, Instagram, YouTube) qui produisent chaque semaine des visuels et des vidéos courtes.
- **Marché de lancement** : France et pays francophones. Site entièrement en français, prix en euros.
- **Budget et temps** : moins de 500 € pour le lancement, quelques heures par semaine.
- **Acquisition** : aucun canal choisi pour l’instant.

## Origine

Le projet est parti d’une analyse publique (rétro-ingénierie du front-end, sans accès privé) du site higgsfield.ai, une suite créative IA américaine. Prismora reprend la structure générale (navigation Image / Vidéo / Audio, espaces de génération avec prompt et coût affiché sur le bouton, studios métier) avec sa propre marque, ses propres textes et ses propres visuels.

## Ce qui existe déjà (site en ligne, testé)

- **Comptes** : inscription par e-mail et mot de passe, 30 crédits offerts.
- **Crédits** : solde stocké côté serveur ; le prix de chaque génération est calculé par le serveur et débité avant l’envoi ; une génération qui échoue est remboursée automatiquement ; historique des mouvements de crédits.
- **Outils image** : texte → image (Nano Banana 2, Nano Banana Pro, FLUX.2 [pro], FLUX.1 [schnell], jusqu’à 4 images de référence), édition d’image par prompt, « personnage cohérent » (mêmes traits d’une image à l’autre), inpaint au pinceau, upscale ×2/×4, rééclairage, détourage.
- **Outils vidéo** : texte ou image → vidéo (Seedance 1.5 Pro, Kling 2.5 Turbo Pro, Hailuo 02) avec préréglages de mouvement de caméra, recadrage d’une vidéo dans un autre format (par exemple 16:9 → 9:16).
- **Outils audio** : voix off (ElevenLabs, plus de 25 langues), musique (Lyria 2), bruitages.
- **Paiement** : Stripe Checkout pour les packs et les abonnements, webhook et portail client fonctionnels, en mode test pour l’instant.
- **Pas encore construit** : les « studios » métier (pub, shorts, immobilier, avatar, manga…) et un serveur MCP pour piloter le site depuis un assistant IA ; ils sont affichés comme « Bientôt ».
- **À faire avant lancement** : recharger le solde fal.ai (vide au dernier test), passer Stripe en mode réel.

## Prix

| Offre | Prix | Crédits | Prix du crédit |
|---|---|---|---|
| Pack | 5 € | 200 | 0,025 € |
| Pack | 20 € | 1 000 | 0,020 € |
| Pack | 50 € | 3 000 | 0,0167 € |
| Abonnement Créateur | 19 €/mois (16,15 €/mois en annuel) | 1 000/mois | 0,019 € (0,0162 € en annuel) |
| Abonnement Studio | 59 €/mois (50,15 €/mois en annuel) | 3 500/mois | 0,0169 € (0,0143 € en annuel) |

Coût en crédits de quelques générations : image Nano Banana 2 = 7 ; image Nano Banana Pro = 13 ; image FLUX.1 [schnell] = 1 ; vidéo Seedance 1.5 Pro 5 s en 720p = 30 ; vidéo Kling 2.5 Turbo Pro 10 s = 80 ; voix off = 1 crédit par 100 caractères ; musique (≈ 30 s) = 9 ; upscale = 2,6 crédits par mégapixel de sortie.

## Coûts connus

- Les prix en crédits ont été fixés pour qu’un crédit couvre environ 0,01 € de coût fal.ai (tarifs fal.ai relevés par le fondateur ; exemple : image Nano Banana 2 = 0,08 $, vidéo Kling 2.5 Turbo Pro = 0,07 $/s). Au crédit le moins cher (0,0167 €), la marge brute visée est d’environ 40 % ; elle descend vers 30 % sur l’abonnement Studio annuel.
- Frais fixes connus : hébergement Vercel, base de données Postgres sur Railway (facturée à l’usage), frais Stripe sur chaque paiement. Montants exacts non relevés.

## Ce qui n’est pas connu (à ne pas inventer)

Taille du marché, nombre de créateurs francophones payants, coût d’acquisition d’un client, taux de conversion de l’offre gratuite, prix des concurrents directs (Higgsfield, et les autres suites IA), marque déposée ou non.
