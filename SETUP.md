# Guide d'Installation et d'Exécution — AGRISM

## 1. Prérequis

- **Node.js** v18+ — [nodejs.org](https://nodejs.org)
- **Docker Desktop** — [docker.com](https://www.docker.com/products/docker-desktop/)
- **Python** 3.9+ — [python.org](https://python.org)
- **Git** (optionnel) — [git-scm.com](https://git-scm.com)

> 💡 Docker Desktop doit être **en cours d'exécution** avant de lancer l'application.

---

## 2. Étapes d'installation

### 2.1 Démarrer les conteneurs Docker (PostgreSQL + pgAdmin)

```bash
docker compose up -d
```

Vérifier que les conteneurs sont bien démarrés :

```bash
docker ps
```

Vous devriez voir deux conteneurs : `agrism-db` (PostgreSQL) et `agrism-pgadmin` (pgAdmin).

### 2.2 Installer les dépendances backend

```bash
cd backend
npm install
```

### 2.3 Générer le client Prisma et créer les tables

```bash
cd backend
npx prisma generate
npx prisma migrate dev --name init
```

> ⚠️ La migration nécessite que PostgreSQL soit accessible sur `localhost:5432`.
> Les identifiants sont : `postgres` / `postgres` / base `agrism`.

### 2.4 Installer les dépendances frontend

```bash
cd frontend
npm install
```

---

## 3. Exécution de l'application

### Méthode 1 — Script tout-en-un (recommandée)

Lancer `start.bat` à la racine du projet :

```bash
.\start.bat
```

Ce script va :
1. Démarrer les conteneurs Docker
2. Attendre que PostgreSQL soit prêt
3. Générer le client Prisma
4. Appliquer les migrations
5. Lancer tous les services

### Méthode 2 — Manuellement

#### Terminal 1 — Backend

```bash
cd backend
node server.js
```

#### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

#### Terminal 3 — Services IA (optionnel)

```bash
cd ai-services
python app.py       # Prédiction maladies (port 5000)
python risk_app.py  # Évaluation des risques (port 5001)
```

---

## 4. Accès à l'application

| Service          | URL                                         |
|------------------|---------------------------------------------|
| **Frontend**     | http://localhost:5173                       |
| **Backend API**  | http://localhost:3000                       |
| **pgAdmin**      | http://localhost:5050                       |
| **IA Maladies**  | http://localhost:5000                       |
| **IA Risques**   | http://localhost:5001                       |

### Connexion pgAdmin

1. Ouvrir http://localhost:5050
2. Email : `admin@agrism.com` — Mot de passe : `admin`
3. Cliquer droit sur **Servers → Register → Server**
4. Onglet **General** — Name : `AGRISM DB`
5. Onglet **Connection** :
   - Host : `agrism-db`
   - Port : `5432`
   - Username : `postgres`
   - Password : `postgres`
6. Sauvegarder — les 13 tables apparaissent

---

## 5. Structure du projet

```
AGRISM/
├── docker-compose.yml       # PostgreSQL + pgAdmin
├── start.bat                # Lanceur tout-en-un
├── backend/
│   ├── server.js            # Serveur Express (port 3000)
│   ├── prisma/
│   │   ├── schema.prisma    # Modèle de données (13 tables)
│   │   └── client.js        # Instance PrismaClient
│   ├── controllers/         # Logique métier
│   └── routes/              # Définition des routes API
├── frontend/
│   └── src/
│       ├── app/pages/       # Pages React
│       └── locales/         # Traductions FR/AR
└── ai-services/             # Services Python IA
```

---

## 6. API disponibles

| Méthode | Endpoint                   | Description            |
|---------|----------------------------|------------------------|
| GET     | `/api/trame`               | Simulation drone       |
| GET     | `/api/analyses`            | Liste des analyses     |
| GET     | `/api/alerts`              | Liste des alertes      |
| POST    | `/api/predict-risk`        | Prédiction des risques |
| POST    | `/api/predict`             | Analyse d'image        |
| POST    | `/api/analyses`            | Sauvegarder analyse    |
| POST    | `/api/alert`               | Créer une alerte       |

---

## 7. Dépannage

### "ECONNREFUSED" sur le backend

Les services Python IA (port 5000, 5001) ne sont pas obligatoires. Le backend
utilise automatiquement des données de repli si ces services sont indisponibles.

### La vidéo drone ne s'affiche pas

Vérifiez votre connexion Internet. Si la vidéo ne charge pas, un fond
dégradé vert s'affiche automatiquement.

### "PrismaClientInitializationError"

Assurez-vous que Docker est en cours d'exécution et que PostgreSQL est accessible :

```bash
docker ps
docker logs agrism-db
```

### Réinitialiser la base de données

```bash
cd backend
npx prisma migrate reset --force
npx prisma db seed   # si un seed est disponible
```

### Port déjà utilisé

Modifier le port dans `backend/server.js` ou `docker-compose.yml` si un port
est déjà occupé sur votre machine.

---

## 8. Commandes utiles

```bash
# Voir les logs Docker
docker logs agrism-db
docker logs agrism-pgadmin

# Arrêter les conteneurs
docker compose down

# Effacer les données de la base
docker compose down -v

# Regénérer le client Prisma
cd backend && npx prisma generate

# Voir les migrations
cd backend && npx prisma migrate status
```
