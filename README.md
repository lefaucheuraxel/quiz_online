# Quizclub

Une application française de quiz à niveaux : les joueurs retrouvent leur progression et les administrateurs créent puis publient des parcours complets.

## Démarrer en local

```bash
npm install
npm run dev
```

Sans variables Supabase, l’application s’ouvre en mode aperçu : les quiz et la progression sont enregistrés dans le navigateur. Pour utiliser le vrai backend, copiez `.env.example` vers `.env.local`, renseignez l’URL du projet et sa clé publishable, puis redémarrez Vite. `.env.local` est ignoré par Git.

## Préparer Supabase

1. Dans l’éditeur SQL du projet, exécutez [`supabase/schema.sql`](./supabase/schema.sql).
2. Dans **Authentication → Providers → Email**, désactivez la confirmation des adresses. Les comptes joueurs utilisent un nom et un mot de passe, convertis en adresse technique `nom@joueurs.quizclub.app` parce que Supabase Auth attend un identifiant e-mail. Cette adresse ne reçoit pas de courriel : la récupération de compte par e-mail n’est donc pas disponible.
3. Créez un utilisateur administrateur dans **Authentication → Users** avec une véritable adresse e-mail.
4. Copiez son UUID puis autorisez-le dans l’éditeur SQL :

   ```sql
   insert into public.admin_users (user_id)
   values ('UUID-DE-L-ADMIN');
   ```

Les joueurs se connectent avec leur nom et leur mot de passe. Ils ne peuvent pas choisir leur rôle. Seuls les comptes présents dans `admin_users` peuvent accéder à l’atelier; la vérification et les politiques de sécurité sont appliquées par Supabase.

La clé publishable peut être utilisée dans le navigateur. N’ajoutez jamais une clé `service_role` ou un secret Supabase aux variables `VITE_*`. Les politiques RLS et les fonctions SQL du schéma protègent les données, masquent les bonnes réponses et calculent les scores côté serveur.

## Déploiement sur Vercel

Importez le dépôt dans Vercel, puis ajoutez ces variables d’environnement au projet :

- `VITE_SUPABASE_URL` : URL du projet, par exemple `https://votre-projet.supabase.co` (sans `/rest/v1/`).
- `VITE_SUPABASE_ANON_KEY` : clé publishable Supabase.

Redéployez après l’ajout des variables. Le fichier `vercel.json` redirige les routes de l’application vers son point d’entrée.
