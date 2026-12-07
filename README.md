# Quizclub

Quizclub est une application web française de quiz à niveaux. Les joueurs répondent à des questions, débloquent les niveaux suivants et retrouvent leur progression. Les administrateurs créent et publient des quiz illustrés, puis peuvent lancer des sessions de groupe en mode libre ou Kahoot.

Ce guide accompagne le projet de l’installation jusqu’à sa mise en ligne sur Vercel avec Supabase.

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Installer et lancer le projet](#2-installer-et-lancer-le-projet)
3. [Créer le projet Supabase](#3-créer-le-projet-supabase)
4. [Créer la base de données](#4-créer-la-base-de-données)
5. [Configurer la connexion des joueurs](#5-configurer-la-connexion-des-joueurs)
6. [Créer le compte administrateur](#6-créer-le-compte-administrateur)
7. [Connecter l’application à Supabase en local](#7-connecter-lapplication-à-supabase-en-local)
8. [Tester l’application](#8-tester-lapplication)
9. [Envoyer le code sur GitHub](#9-envoyer-le-code-sur-github)
10. [Déployer sur Vercel](#10-déployer-sur-vercel)
11. [Utiliser l’application en production](#11-utiliser-lapplication-en-production)
12. [Dépannage](#12-dépannage)
13. [Sécurité et limites à connaître](#13-sécurité-et-limites-à-connaître)

## 1. Prérequis

- Un compte [GitHub](https://github.com/), un compte [Supabase](https://supabase.com/) et un compte [Vercel](https://vercel.com/).
- Node.js 20.19 ou plus récent (ou 22.12 ou plus récent).
- Le dépôt GitHub `lefaucheuraxel/quiz_online`.

Les commandes ci-dessous sont écrites pour Windows PowerShell. Si `npm` est bloqué par la politique d’exécution PowerShell, utilisez `npm.cmd` comme dans les exemples.

## 2. Installer et lancer le projet

Si le dépôt n’est pas encore sur votre ordinateur :

```powershell
git clone https://github.com/lefaucheuraxel/quiz_online.git
Set-Location quiz_online
```

Installez les dépendances et démarrez le serveur de développement :

```powershell
npm.cmd install
npm.cmd run dev
```

Ouvrez l’adresse locale affichée dans le terminal, généralement `http://localhost:5173`.

Sans configuration Supabase, Quizclub démarre en **mode aperçu** avec des quiz de démonstration. La progression et les quiz créés dans ce mode restent dans le stockage local du navigateur; ils ne sont pas envoyés à Supabase et ce mode ne protège pas l’administration. Il sert uniquement à découvrir l’interface.

## 3. Créer le projet Supabase

1. Dans Supabase, créez un nouveau projet et choisissez un mot de passe solide pour sa base de données.
2. Attendez la fin de la création du projet.
3. Récupérez l’URL du projet et sa **clé publishable**. Selon l’interface Supabase, elles se trouvent dans **Connect** ou dans **Project Settings → API**.
4. Conservez ces deux valeurs pour les étapes locales et Vercel.

L’URL doit ressembler à `https://votre-projet.supabase.co`. Ne lui ajoutez pas `/rest/v1/`.

## 4. Créer la base de données

1. Ouvrez **SQL Editor** dans le tableau de bord Supabase.
2. Choisissez **New query**.
3. Ouvrez le fichier [`supabase/schema.sql`](./supabase/schema.sql) dans ce dépôt et copiez tout son contenu.
4. Collez le SQL dans l’éditeur Supabase et cliquez **Run**.
5. Vérifiez qu’aucune erreur n’est affichée.

Ce script crée les profils, les quiz, les niveaux, les questions, les choix de réponse, les réponses correctes, la progression, l’historique des réponses individuelles et les tables/fonctions des sessions en direct. Il active aussi les règles RLS et les fonctions qui protègent l’administration, calculent les scores et gèrent les profils. Il ajoute les tables de session à Supabase Realtime lorsqu’elles ne le sont pas déjà. Il crée le bucket public `quiz-illustrations` : seuls les admins peuvent y envoyer des images; les illustrations de quiz sont lisibles par les joueurs. Il peut être réexécuté pour recréer ses politiques et fonctions.

## 5. Configurer la connexion des joueurs

Supabase Auth utilise normalement une adresse e-mail. Pour permettre la connexion avec un nom et un mot de passe, Quizclub transforme le nom en adresse technique, par exemple `Camille Martin` devient `camillemartin@joueurs.quizclub.app`.

1. Dans Supabase, ouvrez **Authentication → Sign In / Providers → Email** (le libellé peut varier légèrement).
2. Désactivez **Confirm email** ou **Email confirmations**.
3. Enregistrez le réglage.

Les joueurs peuvent alors créer leur compte depuis l’application avec un nom et un mot de passe d’au moins 8 caractères. Choisissez un nom distinct et réutilisez-le exactement pour vous reconnecter.

## 6. Créer le compte administrateur

Le compte admin utilise une véritable adresse e-mail; il est différent d’un compte joueur.

1. Dans Supabase, ouvrez **Authentication → Users**.
2. Cliquez **Add user** et créez l’utilisateur avec l’adresse e-mail et le mot de passe de l’administrateur. Si l’option apparaît, confirmez l’utilisateur automatiquement.
3. Dans **SQL Editor**, remplacez l’adresse de l’exemple par celle que vous venez d’enregistrer, puis exécutez :

   ```sql
   insert into public.admin_users (user_id)
   select id
   from auth.users
   where email = 'admin@votre-domaine.fr'
   on conflict (user_id) do nothing;
   ```

4. Dans l’application, ouvrez l’onglet **Administration** et connectez-vous avec cette adresse et ce mot de passe.

Si la requête n’ajoute aucune ligne, vérifiez l’adresse et que l’utilisateur existe dans **Authentication → Users**. N’attribuez jamais le rôle admin depuis le navigateur ou les métadonnées publiques de l’utilisateur : l’accès est déterminé par la table `admin_users`.

## 7. Connecter l’application à Supabase en local

Le modèle de variables est dans [`.env.example`](./.env.example). Si `.env.local` n’existe pas encore, copiez le modèle :

```powershell
Copy-Item .env.example .env.local
```

Ouvrez `.env.local` et remplacez les valeurs par celles de votre projet Supabase. Si le fichier existe déjà, modifiez-le sans l’écraser :

```dotenv
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-cle-publishable
```

N’ajoutez ni guillemets ni `/rest/v1/` à l’URL. Arrêtez puis relancez `npm.cmd run dev` après avoir modifié le fichier.

Le fichier `.env.local` est ignoré par Git. Ne le forcez pas dans un commit.

## 8. Tester l’application

1. Ouvrez l’application locale.
2. Créez un compte joueur avec un nom et un mot de passe.
3. Connectez-vous et ouvrez un quiz. Répondez à toutes les questions : le score et la progression sont enregistrés dans Supabase, puis le récapitulatif indique les réponses justes, les réponses à corriger et les explications disponibles.
4. Connectez-vous ensuite depuis l’onglet **Administration** avec le compte admin.
5. Créez un quiz avec un titre, un thème, au moins un niveau et au moins une question par niveau. Chaque question doit avoir au moins deux choix et une seule bonne réponse. Une illustration est facultative; les formats PNG, JPG et WebP jusqu’à 5 Mo sont acceptés. Ajoutez un texte alternatif pour chaque image.
6. Publiez le quiz depuis la liste des quiz existants. Un quiz en brouillon n’est pas visible aux joueurs.
7. Depuis le tableau de bord admin, créez une session à partir d’un quiz publié. Choisissez **Libre** pour laisser chaque participant avancer à son rythme ou **Kahoot** pour afficher une question à la fois. Partagez le code de six caractères avec les joueurs connectés.
8. Les joueurs saisissent le code sur leur tableau de bord. En mode libre, l’admin voit la progression, les choix et la répartition des réponses. En mode Kahoot, il ferme chaque question pour révéler les résultats, puis lance la suivante. Les joueurs voient les résultats après leur révélation.

Le bouton **Préremplir un quiz exemple** charge *Le jardin des curieux*, un parcours avec des illustrations originales. Vous pouvez le modifier, le créer puis le publier. En mode aperçu sans Supabase, les images importées sont limitées à 256 Ko et restent dans le navigateur.

Le code est partagé : tout utilisateur connecté qui le connaît peut rejoindre la session tant qu’elle est dans la salle d’attente. Une session rejointe reste accessible depuis le tableau de bord après actualisation. Les sessions en direct nécessitent le schéma SQL exécuté dans le projet Supabase.

Pour vérifier la compilation de production avant le déploiement :

```powershell
npm.cmd run build
```

## 9. Envoyer le code sur GitHub

Vercel déploie le code présent sur GitHub; il ne lit pas directement les fichiers non envoyés depuis votre ordinateur.

Dans VS Code :

1. Ouvrez **Contrôle de code source**.
2. Vérifiez les changements. `.env.local` ne doit pas apparaître, car il est ignoré par Git.
3. Ajoutez les fichiers du projet au commit.
4. Créez un commit, par exemple `Ajout de l’application Quizclub`.
5. Cliquez **Sync Changes** ou **Push** pour envoyer le commit sur la branche `main`.

Vous pouvez vérifier sur GitHub que `package.json`, `src/` et `supabase/schema.sql` sont bien présents sur `main` avant de continuer.

## 10. Déployer sur Vercel

### Importer le dépôt

1. Dans Vercel, cliquez **Add New → Project**.
2. Importez le dépôt GitHub `lefaucheuraxel/quiz_online`.
3. Gardez le dossier racine `./` et le préréglage **Vite**.
4. Vérifiez les paramètres de compilation :
   - **Build Command** : `npm run build`
   - **Output Directory** : `dist`
   - **Install Command** : laissez la détection automatique

Ces valeurs sont normalement détectées par Vercel. L’intégration Supabase proposée dans les intégrations facultatives n’est pas nécessaire : ce projet utilise déjà son URL et sa clé configurées ci-dessous.

### Ajouter les variables Supabase

Dans **Environment Variables**, ajoutez ces deux variables :

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | L’URL du projet, par exemple `https://votre-projet.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | La clé publishable Supabase |

Pour ces deux valeurs accessibles au navigateur, choisissez le type **Config** dans Vercel, pas **Secret**. Sélectionnez **Production** et **Preview**; ajoutez **Development** si vous utilisez aussi `vercel dev`.

Si une variable a déjà été sauvegardée comme **Secret** et ne peut pas être changée en **Config**, supprimez-la puis recréez-la avec le bon type. N’utilisez jamais de clé `service_role` pour ces variables.

Cliquez ensuite sur **Deploy**. Vercel installe les dépendances, construit l’application et affiche une URL quand le déploiement passe à l’état **Ready**. Cliquez sur **Visit** pour ouvrir le site.

### Si le projet Vercel existe déjà

- Ouvrez **Settings → Environment Variables** pour vérifier les deux variables et leurs environnements.
- Après toute modification de variables, relancez le déploiement pour que Vite les intègre au site.
- Ouvrez **Deployments** pour suivre le dernier build.
- Si l’écran Overview indique **No Production Deployment**, vérifiez que le code a bien été poussé sur `main`, puis ouvrez **Deployments** pour voir si un build est en cours ou en erreur.

Le fichier [`vercel.json`](./vercel.json) configure le retour vers l’application pour les routes côté client.

## 11. Utiliser l’application en production

- Les joueurs créent leur compte depuis l’écran d’accueil et utilisent leur nom et leur mot de passe.
- L’administrateur utilise **Administration** avec son adresse e-mail et son mot de passe Supabase.
- L’administrateur crée un quiz, ajoute ses niveaux et questions, puis choisit **Publier**.
- Les joueurs peuvent ouvrir les quiz publiés. Un score d’au moins 70 % valide le niveau et débloque le suivant.
- Après chaque niveau, le joueur voit sa réponse, la bonne réponse si nécessaire et l’explication de la question.
- Dans **Détails** sur un quiz, l’admin consulte les participants uniques et les pourcentages de réponses cumulés entre tentatives classiques et sessions en direct. Il peut aussi rouvrir les résultats de chaque session.
- L’admin peut supprimer un quiz ou une session. Supprimer un quiz supprime aussi ses niveaux, tentatives, progression et sessions liées; une confirmation est demandée.
- Dans **Profils joueurs**, l’admin voit les comptes, leur date de création et leur dernière activité (connexion, progression, tentative ou participation à une session). Il peut sélectionner des joueurs pour les supprimer ou choisir un seuil d’inactivité en jours; le seuil par défaut est de 90 jours. Les comptes administrateurs et le compte admin connecté ne peuvent pas être supprimés depuis ces actions. La suppression d’un joueur efface aussi ses données liées et est définitive.
- Les administrateurs peuvent créer des sessions avec un quiz publié et suivre les participants, leurs réponses et le pourcentage de progression. En mode Kahoot, l’hôte ferme chaque question et contrôle le passage à la suivante.
- Les changements envoyés sur `main` déclenchent un nouveau déploiement Vercel. Les autres branches peuvent produire des déploiements de prévisualisation.

## 12. Dépannage

### Vercel n’affiche aucun déploiement

Vérifiez que les derniers fichiers ont été commités et poussés sur la branche connectée à Vercel (généralement `main`). Un fichier présent uniquement dans VS Code n’est pas encore visible par Vercel. Consultez ensuite **Deployments**.

### Le build Vercel échoue

Ouvrez le déploiement en erreur puis ses **Build Logs**. Vérifiez que le dépôt contient `package.json`, que le dossier racine est `./`, que le préréglage est Vite, et que la commande de build est `npm run build`.

### L’application s’ouvre, mais Supabase ne répond pas

- Vérifiez les noms exacts `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
- Vérifiez que l’URL se termine par `.supabase.co`, sans `/rest/v1/`.
- Vérifiez que les variables sont définies pour l’environnement du déploiement, puis redéployez.
- Vérifiez que le contenu de `supabase/schema.sql` a été exécuté dans le bon projet Supabase.
- Si les sessions ne sont pas disponibles, réexécutez le fichier complet `supabase/schema.sql` dans le SQL Editor Supabase, puis reconnectez-vous.

### Erreur `function gen_random_bytes(integer) does not exist` à la création d’une session

Cette erreur vient d’une ancienne définition de `create_live_session`. Exécutez dans le SQL Editor Supabase le bloc `create or replace function public.create_live_session(...)` à jour depuis [`supabase/schema.sql`](./supabase/schema.sql), qui génère maintenant le code avec `pg_catalog.gen_random_uuid()`.

### L’inscription joueur échoue avec une erreur de confirmation

Dans Supabase, désactivez la confirmation des e-mails dans les réglages du fournisseur Email, puis réessayez.

### L’administrateur voit l’espace joueur, pas l’atelier

Vérifiez que son utilisateur existe dans **Authentication → Users** et que son adresse a été ajoutée à `public.admin_users` par la requête SQL de l’étape 6. Déconnectez-vous puis reconnectez-vous.

### Aucun quiz n’apparaît

Les quiz de démonstration ne sont visibles qu’en mode aperçu sans Supabase. Dans le projet connecté, créez un quiz avec le compte admin et publiez-le.

## 13. Sécurité et limites à connaître

- La clé publishable Supabase et l’URL du projet sont destinées au navigateur. Les règles RLS et les fonctions SQL du schéma protègent les données.
- Ne placez jamais de clé `service_role`, de mot de passe de base de données ou d’autre secret dans `VITE_*`, dans le dépôt Git ou dans le navigateur.
- Les bonnes réponses sont conservées séparément des choix affichés aux joueurs; Supabase les renvoie avec le récapitulatif uniquement lors de l’enregistrement de la tentative.
- Les choix des tentatives classiques passées avant l’ajout de l’historique ne peuvent pas être reconstitués. Le nombre de participants historiques est estimé depuis la progression enregistrée; les pourcentages classiques commencent avec les nouvelles tentatives après la mise à jour SQL.
- Les noms de joueurs sont convertis en identifiants e-mail techniques qui ne reçoivent pas de messages. La récupération de mot de passe par e-mail n’est donc pas disponible.
- Une session par code n’est pas une liste d’invitations nominative : toute personne ayant un compte et le code peut rejoindre avant le démarrage. Ne partagez le code qu’avec le groupe prévu.
- Utilisez un nom de joueur unique et réutilisez-le à chaque connexion. Deux noms qui se normalisent de la même façon peuvent désigner le même identifiant.
- Le mode aperçu stocke les données dans le navigateur et n’est pas sécurisé. Il ne remplace ni Supabase ni l’authentification réelle en production.
