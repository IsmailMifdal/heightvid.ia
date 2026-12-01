# Prismora · heightvid.ia

Clone d’interface d’une suite créative IA (image, vidéo, audio), construit à partir du rapport de rétro-ingénierie de higgsfield.ai.
La structure, la navigation et le parcours de génération sont reproduits ; la marque, les textes, les noms de modèles et les visuels sont originaux.

C’est une **maquette fonctionnelle** : aucune requête n’est envoyée à un modèle d’IA. Les résultats sont des illustrations SVG générées localement à partir du prompt.

## Stack

Même socle que le site analysé :

- [TanStack Start](https://tanstack.com/start) + TanStack Router (React 19, rendu SSR)
- Tailwind CSS v4
- Inter et Space Grotesk auto-hébergées (`@fontsource-variable`)
- Icônes `lucide-react`

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build && npm start   # build de production puis serveur Node (.output/)
npm run typecheck
```

## Déploiement

Le site est déployé sur Vercel (projet `heightvid-ia`) : https://heightvid-ia.vercel.app

Le plugin [Nitro](https://nitro.build) (`vite.config.ts`) emballe le serveur selon l’hébergeur : sur Vercel il produit
`.vercel/output` (fonction serveur + fichiers statiques), ailleurs un serveur Node autonome dans `.output/`.

```bash
npx vercel deploy --prod
```

## Pages

| Route | Contenu |
| --- | --- |
| `/` | Accueil : hero avec prompt, outils, nouveautés, studios, section agents/MCP, concours |
| `/ai/image` | Espace de génération d’images : modèle, format, résolution, nombre d’images, coût en crédits en direct, historique |
| `/ai/video` | Espace vidéo : onglets Créer/Éditer, mode Référence/Prolonger, mouvements de caméra, durée, résolution |
| `/mcp` | Connexion d’un assistant (Claude, Claude Code, ChatGPT, CLI, autre) et outils exposés |
| `/studios` | Ateliers métier (pub, shorts, immobilier, avatar, manga…) |
| `/pricing` | Offres et recharge de crédits fictifs |
| `/api/server-time` | Route serveur JSON `{ server_now_ms, source }` |
| `/*` | Toute autre route de la carte du site affiche « Bientôt disponible » |

## Fonctionnement de la maquette

- **Crédits** (`src/lib/credits.tsx`) : solde de départ de 200, débité à chaque génération, conservé dans `localStorage`. La page Tarifs permet d’en rajouter.
- **Coûts** (`src/lib/catalog.ts`) : image = coût du modèle × multiplicateur de résolution × nombre ; vidéo = coût/seconde × durée × multiplicateur de résolution.
- **Jobs** (`src/lib/jobs.ts`) : file simulée avec barre de progression, historique par type conservé dans `localStorage`. Pour brancher une vraie API, remplacez `submit` par un appel réseau et la progression par un suivi du job.
- **Visuels** (`src/components/Art.tsx`) : scènes SVG procédurales (paysage, ville, vagues, halos) dérivées du prompt. Elles remplacent les vidéos en lecture auto de l’original, pour un poids de page bien plus faible. Chaque résultat se télécharge en SVG.

## Écarts volontaires avec le site analysé

- Le zoom reste autorisé (pas de `maximum-scale=1, user-scalable=no`).
- Pas d’analytics, de pixels publicitaires ni de `fetch` global patché.
- Aucune URL construite avec une variable non définie (le bug `/ai/undefined` relevé dans le rapport).
- Lien d’évitement « Aller au contenu », onglets et sélecteurs avec rôles ARIA, animations coupées si `prefers-reduced-motion`.

## Avertissement

Projet de démonstration sans lien avec Higgsfield. Aucun logo, texte, vidéo ni nom de modèle du site d’origine n’est repris.
