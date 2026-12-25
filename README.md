# Prismora · heightvid.ia

Suite créative IA (image, vidéo, audio) inspirée de la structure de higgsfield.ai, avec sa propre marque.
Les générations passent par [fal.ai](https://fal.ai), les comptes et crédits sont stockés dans Postgres, les paiements passent par Stripe Checkout.

Sans clé fal.ai, le site tourne en **mode démo** : tout fonctionne (comptes, crédits, historique), mais les résultats sont des aperçus simulés.
Sans clé Stripe, les boutons de paiement sont désactivés.

## Stack

Même socle que le site analysé :

- [TanStack Start](https://tanstack.com/start) + TanStack Router (React 19, rendu SSR)
- Tailwind CSS v4
- Inter et Space Grotesk auto-hébergées (`@fontsource-variable`)
- Icônes `lucide-react`
- Postgres (driver `postgres`), base hébergée sur Railway

## Démarrer

```bash
npm install
DATABASE_URL=postgres://… npm run dev        # http://localhost:3000
```

```bash
npm run build && npm start   # build de production puis serveur Node (.output/)
npm run typecheck
```

## Tester gratuitement, sans fal.ai

Le dossier `local/` remplace fal.ai par de petits modèles ouverts de Hugging Face, sur un simple processeur.
Rien n’est facturé par fal.ai et le site en ligne n’est pas touché.

- **Dans le navigateur, sans rien installer** : [ouvrir dans GitHub Codespaces](https://codespaces.new/IsmailMifdal/heightvid.ia/tree/local-models).
  Le site s’ouvre tout seul ; l’e-mail et le mot de passe de test s’affichent dans le terminal.
- **Sur une machine Debian ou Ubuntu** (4 cœurs, 16 Go de mémoire, 25 Go libres, Node 22) : `bash local/start.sh`

| Fonction | En mode local | Licence |
| --- | --- | --- |
| Images, retouche, relight | `stabilityai/sd-turbo` | Stability AI Community (usage commercial limité) |
| Voix | `hexgrad/Kokoro-82M` | Apache 2.0 |
| Sous-titres | `Systran/faster-whisper-small` | MIT |
| Scripts | `Qwen/Qwen3-1.7B` | Apache 2.0 |
| Détourage | `rembg` (u2net) | MIT pour l’outil |
| Vidéos | mouvement de caméra sur une image (ffmpeg) | |
| Musique, bruitages | sons de synthèse provisoires | |

Ces moteurs servent à tester le parcours, pas à juger la qualité de fal.ai. `local/engines.py` choisit le moteur de chaque outil.

## Déploiement

Le site est déployé sur Vercel (projet `heightvid-ia`) : https://heightvid-ia.vercel.app

Le plugin [Nitro](https://nitro.build) (`vite.config.ts`) emballe le serveur selon l’hébergeur : sur Vercel il produit
`.vercel/output` (fonction serveur + fichiers statiques), ailleurs un serveur Node autonome dans `.output/`.

```bash
npx vercel deploy --prod
```

## Variables d’environnement

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Postgres (comptes, sessions, crédits, historique). Le schéma est créé automatiquement au premier appel. |
| `FAL_KEY` | Clé API fal.ai. Sans elle : mode démo. |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe (`sk_test_…` pour tester, `sk_live_…` en production). Sans elle : paiement désactivé. |
| `SUPERUSER_CODE` | Facultatif. Code à usage unique (20 caractères minimum) à saisir sur `/activation` pour rendre un compte illimité. Mort après usage : changez-le pour ajouter un autre super utilisateur. |

Les générations d’un super utilisateur ne débitent aucun crédit, mais fal.ai les facture normalement.

### Stripe

1. Ajoutez `STRIPE_SECRET_KEY` dans Vercel (Settings → Environment Variables), puis redéployez.
2. Créez un webhook (Stripe → Developers → Webhooks) vers `https://<votre-domaine>/api/stripe/webhook` pour les événements
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.deleted`.
   Le webhook relit chaque événement auprès de Stripe : aucun secret de signature n’est nécessaire.
3. Pour le bouton « Factures et abonnement », enregistrez une fois la configuration du portail client (Stripe → Settings → Billing → Customer portal).

Les packs de crédits sont crédités dès le retour de Checkout (vérification côté serveur) ; les renouvellements d’abonnement passent par le webhook. Chaque paiement n’est crédité qu’une fois.

## Fonctionnalités

| Route | Outil | Modèle fal.ai |
| --- | --- | --- |
| `/ai/image` | Texte → image, avec jusqu’à 4 références | Nano Banana 2 / Pro, FLUX.2 [pro], Z-Image Turbo, FLUX.1 [schnell] |
| `/image/edit` | Édition guidée par prompt | Nano Banana 2 Edit |
| `/image/character` | Personnage cohérent | Nano Banana 2 Edit |
| `/image/inpaint` | Repeindre une zone au pinceau | FLUX.1 Fill [pro] |
| `/upscale` | Agrandissement ×2 / ×4 | Clarity Upscaler ou SeedVR2 |
| `/apps/relight` | Rééclairage | IC-Light v2 |
| `/image/remove-bg` | Détourage | BiRefNet v2 |
| `/ai/video` | Texte ou image → vidéo, mouvements de caméra | Seedance 1.5 Pro, Kling 2.5 Turbo Pro, Hailuo 02, Wan 2.2 Turbo |
| `/ai/video/reframe` | Recadrage vidéo | LTX 2.3 Reframe |
| `/audio` | Voix off, musique, bruitages | ElevenLabs Multilingual v2 ou Chatterbox, Lyria 2 ou ACE-Step, ElevenLabs SFX v2 |
| `/studios/shorts` | Studio Shorts : idée → script → images → animation 9:16 → voix → musique → montage → sous-titres | Moteurs au choix, montage par `ffmpeg-api/compose`, sous-titres par `auto-subtitle`, script par Gemini Flash Lite (`openrouter/router`) |
| `/login`, `/account` | Inscription, connexion, solde, historique des crédits | |
| `/pricing` | Packs de crédits et abonnements | Stripe Checkout |

Les identifiants de modèles et leurs paramètres sont regroupés dans `src/lib/catalog.ts`. Ils ont été vérifiés contre les types de `@fal-ai/client` 1.11 (novembre 2026) ; si fal renomme un modèle, il suffit de modifier ce fichier.

### Crédits

- 30 crédits offerts à l’inscription.
- Le prix est calculé côté serveur (`quote()` dans `catalog.ts`) et débité atomiquement avant l’envoi ; un job qui échoue est remboursé automatiquement.
- Les fichiers envoyés (références, masques, vidéos) sont réduits dans le navigateur puis déposés sur le stockage fal ; 4 Mo maximum par fichier.

## Architecture

- `src/server/` : code serveur uniquement (Postgres, sessions scrypt + cookie httpOnly, fal.ai, Stripe, validation).
- `src/server/functions.ts` : fonctions serveur TanStack Start appelées par les pages.
- `src/routes/api/stripe/webhook.ts` : webhook Stripe.
- `src/server/shorts.ts` : chaîne d’étapes du Studio Shorts. Il n’y a pas de tâche de fond : chaque interrogation de la page fait avancer les étapes prêtes, et l’état est enregistré en base (`jobs.pipeline`). Une étape ratée est retentée une fois ; un échec bloquant rembourse tout, une musique ratée est remboursée seule.
- Les pages interrogent l’état des jobs toutes les 2,5 s tant qu’une génération est en cours.

## Tests locaux

L’application peut être testée sans clés en pointant `FAL_QUEUE_URL`, `FAL_REST_URL` et `STRIPE_API_URL` vers un faux serveur local.

## Avertissement

Projet sans lien avec Higgsfield. Aucun logo, texte ni vidéo du site d’origine n’est repris.
