# Mission pour l’assistant de déploiement

Déploie la plateforme Share & Care fournie dans cette archive sur GitHub Pages avec Supabase. Travaille sur ces sources, préserve les visuels et la navigation par pages. Le site démarre sur la connexion et les rôles viennent du serveur. N’ajoute aucun compte prérempli, sélecteur de rôle après connexion ni données d’exemple dans le site.

## Préparer

1. Vérifie les accès disponibles. Identifie avec le propriétaire le dépôt cible, le projet Supabase, l’adresse publique de contact et le compte à habiliter pour l’équipe. Utilise les connexions autorisées. Ne demande aucun mot de passe, jeton privé ou clé secrète dans le chat.
2. Décompresse l’archive à la racine du dépôt. Conserve docs/, tests/ et le dossier caché .github/. Ne publie pas le ZIP tel quel. Préserve les fichiers et données déjà présents. Sur un dépôt existant, travaille sur une branche et vérifie les conflits. Retire de la source de publication les anciennes pages et fichiers autonomes.
3. Exécute node --check docs/app.js et node tests/ui.cjs. Pousse la branche et attends le résultat du workflow « Vérifications ». Il teste les écrans dans Chromium avec réponses réseau simulées et le parcours dans PostgreSQL isolé. Corrige les échecs avant mise en service. N’exécute jamais les fichiers tests/*.sql dans le projet réel.

## Configurer Supabase

1. Sur un projet neuf, exécute supabase.sql une seule fois dans SQL Editor avec les droits du propriétaire. Garde sc privé et public accessible à la Data API. La fonction public.sharecare contrôle les droits et filtre les résultats. Si le schéma sc existe déjà, sauvegarde et compare les schémas. Prépare une migration additive, notamment pour rev et dates sur sc.gifts, puis remplace la fonction. Ne supprime aucune table. N’invente pas de dates historiques.
2. Active Auth par e-mail et mot de passe, impose la confirmation d’adresse et un minimum de 10 caractères. Désactive la connexion anonyme. Configure un SMTP autorisé pour les adresses externes. Définis Site URL et l’URL de redirection autorisée à l’adresse HTTPS exacte de Pages, avec le chemin du dépôt et la barre oblique finale.
3. Dans les modèles d’e-mails, conserve le lien {{ .ConfirmationURL }} pour la confirmation d’inscription. Pour « Reset password », utilise impérativement le code {{ .Token }}. Le formulaire attend un code. Exemple de corps HTML :

```html
<p>Votre code Share &amp; Care est <strong>{{ .Token }}</strong>.</p>
<p>Saisissez-le sur la page de réinitialisation. Si vous n’avez rien demandé, ignorez ce message.</p>
```

4. Renseigne les trois constantes de docs/config.js. URL_API est l’URL HTTPS standard du projet, de la forme https://REFERENCE.supabase.co sans /rest/v1. KEY est la clé publique sb_publishable_… du même projet. CONTACT est l’e-mail public de l’équipe. Aucune clé service_role, sb_secret, clé SMTP ou autre secret ne doit figurer dans le dépôt. Si une valeur manque, l’écran « Ouverture prochaine » est normal. Ce n’est pas une mise en service complète.
5. Fais valider la notice d’utilisation des données par le propriétaire et complète-la selon ses pratiques de conservation et de suppression. Évite toute donnée personnelle de bénéficiaires dans les champs libres.

## Publier et habiliter

1. Après les tests, intègre les changements à main. Dans Settings → Pages, choisis Deploy from a branch → main → /docs et enregistre. Seul docs/ est le site. Aucune compilation. Les chemins relatifs et les liens # fonctionnent sous le chemin du dépôt. Attends la publication et vérifie l’adresse HTTPS retournée.
2. Le responsable crée lui-même un compte Donateur, confirme son e-mail puis se connecte une fois. Vérifie dans Authentication → Users l’UUID et l’adresse confirmée du compte explicitement désigné. Dans SQL Editor, remplace les deux valeurs ci-dessous et vérifie qu’une seule ligne revient.

```sql
update sc.members as m set role='a'
from auth.users as u
where m.id=u.id and m.id='UUID_VERIFIE'::uuid
  and u.email='ADRESSE_VERIFIEE' and u.email_confirmed_at is not null
  and m.role='d'
returning m.id,m.name;
```

3. Le responsable clique sur « Actualiser » et renseigne le point de collecte, ses horaires et un contact officiel. Aucun lieu n’est prérempli. Chaque membre habilité dispose des mêmes droits et voit les coordonnées des inscrits. Pour révoquer cet accès, le propriétaire remet le rôle à d pour l’UUID concerné dans SQL Editor.
4. L’organisme s’inscrit, confirme son adresse puis complète son profil. L’équipe vérifie son identité et son contact hors ligne avant validation dans « Comptes et accès ». Une modification du nom ou du contact suspend la validation.

## Vérifier et rendre compte

- Sur un environnement de recette distinct, tester avec trois comptes confirmés. Publier un besoin, annoncer un lot, enregistrer la collecte, écarter une pièce au tri, attribuer le reste et confirmer sa réception. Vérifier les dates et compteurs dans chaque espace après actualisation.
- Vérifier le refus des opérations interdites, la suspension d’un organisme et le rejet d’une action sur un lot modifié dans un autre onglet. Tester la récupération par code, la déconnexion et le rechargement d’une page interne.
- Sur le site publié, vérifier la connexion et les liens, l’affiche, le menu mobile et l’absence de données fictives. Ne crée pas de transactions fictives en production.
- Rends au propriétaire le lien du site, celui du dépôt, le résultat des tests réellement effectués et les éventuels réglages restants. Si un accès manque, indique précisément lequel. Ne déclare pas le service opérationnel sans vérifier les comptes et le backend.
