# AminPass Loyalty Management System

AminPass is a production-ready, enterprise-grade loyalty management solution designed to connect businesses with their customers through stamp cards, reward cards, and passes integrated with Google Wallet and Apple Wallet. The platform comprises a containerized Node.js/Express.js backend, a Next.js (App Router) dashboard, and a cross-platform Flutter mobile application.

---

## Architecture Overview

```mermaid
graph TD
    %% Clients
    subgraph Clients ["Client Applications"]
        FlutterApp["Flutter Mobile App (iOS / Android)"]
        NextJS["Next.js Web Dashboard (System/Business Owners)"]
        AppleDevice["Apple Device Pass Updates"]
    end

    %% Routing
    subgraph Proxy ["Edge & Reverse Proxy"]
        Nginx["Nginx Reverse Proxy (Port 80 / 443)"]
    end

    %% Application Tier
    subgraph Services ["Application Tier"]
        ExpressApp["Express.js Server (Port 8001)"]
        SocketIO["Socket.io Server (Real-time events)"]
    end

    %% Storage & Caching
    subgraph Storage ["Storage Tier"]
        Postgres["PostgreSQL Database (Prisma ORM)"]
        Redis["Redis Cache & Socket Session Store"]
    end

    %% Third Party Integration
    subgraph ThirdParty ["Third-Party APIs"]
        Stripe["Stripe Payments & Billing"]
        Firebase["Firebase Cloud Messaging (FCM)"]
        GoogleWallet["Google Wallet API"]
        APNS["Apple Push Notification service (APNs)"]
    end

    %% Connections
    NextJS -->|HTTP Requests| Nginx
    FlutterApp -->|HTTP & Websockets| Nginx
    AppleDevice -->|WWS APNs Callback| Nginx
    
    Nginx -->|Routes /api, /uploads, /socket.io| ExpressApp
    Nginx -->|Routes other traffic| NextJS

    ExpressApp <-->|Real-time Notifications| SocketIO
    ExpressApp -->|Prisma Client| Postgres
    ExpressApp -->|Cache & Session Store| Redis
    
    ExpressApp -->|Subscriptions| Stripe
    ExpressApp -->|Push Notifications| Firebase
    ExpressApp -->|Loyalty Passes| GoogleWallet
    ExpressApp -->|Wallet Updates| APNS
```

---

## Folder Structure

```
├── .github/
│   └── workflows/
│       ├── ci.yml               # CI Pipeline (Linting, Prisma validation, Docker build check)
│       └── deploy.yml           # CD Pipeline (Automated Docker Registry pushes & SSH updates)
├── app/                         # Flutter Mobile Application
│   ├── android/                 # Native Android configuration
│   ├── ios/                     # Native iOS configuration
│   ├── lib/                     # Dart implementation source code
│   │   ├── app/                 # App controllers, bindings, and routes
│   │   ├── auth/                # Auth logic and UI
│   │   ├── core/                # Location, FCM notification, and HTTP services
│   │   └── main.dart            # Flutter app entry point
│   ├── pubspec.yaml             # Dart packages and assets registry
│   └── upload-keystore.jks      # Keystore (ignored in git)
├── backend/                     # Node.js/Express.js Backend Service
│   ├── prisma/                  # Prisma ORM models, migrations, and seed script
│   │   ├── schema.prisma        # Master database schema
│   │   └── seed.js              # Idempotent seed data (runs on dev startups)
│   ├── src/                     # Backend Source Code
│   │   ├── app/
│   │   │   ├── config/          # Environment loader, Redis config, Passport, and permissions
│   │   │   ├── middleware/      # Auth security scopes, errors, and subscription enforcers
│   │   │   ├── modules/         # Modules: auth, users, customers, staff, payments, cards
│   │   │   └── socket.js        # Socket.io configuration (CORS protected)
│   │   ├── app.js               # Express application initialization (Helmet, rate limits, CORS)
│   │   └── server.js            # Node HTTP server launcher & graceful shutdown handler
│   ├── Dockerfile               # Multi-stage lean production Dockerfile
│   └── .dockerignore            # Excludes dependencies, logs, and certificates
├── frontend/                    # Next.js Web Dashboard
│   ├── public/                  # Static assets
│   ├── src/                     # Next.js Source Code
│   │   └── app/                 # Next.js App Router pages and API integrations
│   ├── next.config.mjs          # Standalone output & Remote image configs
│   ├── Dockerfile               # Multi-stage standalone Next.js Dockerfile
│   └── .dockerignore            # Excludes build cache & node_modules
├── nginx/                       # Reverse Proxy Configurations
│   ├── nginx.conf               # Global Nginx performance & rate limiting
│   └── default.conf             # Virtual host routes (/api, /uploads, /socket.io, Next.js)
├── docker-compose.yml           # Orchestration for local development
├── docker-compose.prod.yml      # Orchestration for production (ports closed, resource limits)
└── .env.example                 # Central environment variable template
```

---

## Technology Stack

### Backend
- **Node.js** (v20+)
- **Express.js** (REST API Server)
- **Prisma ORM** (Database Client & Migration tool)
- **Socket.io** (Real-time updates)
- **Redis** (Caching, rate limits, session store)
- **Helmet, CORS, Compression** (Production middleware stack)

### Frontend
- **Next.js 16** (App Router, Standalone build output)
- **Tailwind CSS & DaisyUI** (Responsive dashboard styling)
- **Framer Motion** (Subtle micro-animations)

### Mobile App
- **Flutter & Dart SDK**
- **GetX & GetStorage** (State management, local storage)
- **Firebase Messaging** (FCM notifications)

### Database & Proxy
- **PostgreSQL 16**
- **Nginx** (Reverse Proxy, Rate limiting, GZIP, security headers)

---

## Environment Variables

Copy the master environment template to your local environment file:
```bash
cp .env.example .env
```

Ensure the following variables are customized:
- `DATABASE_URL`: PostgreSQL connection string.
- `REDIS_URL`: Redis connection string.
- `JWT_SECRET_TOKEN` & `JWT_REFRESH_TOKEN`: Hex secret keys for authentication.
- `GOOGLE_WALLET_ISSUER_ID` & `GOOGLE_APPLICATION_CREDENTIALS`: Service accounts for Google Wallet pass issuance.
- `APPLE_PASS_TYPE_ID` & `APPLE_P12_PATH`: Certificates for Apple Wallet support.

---

## Development Setup

### Docker Compose Setup (Recommended)

1. Make sure you have **Docker** and **Docker Compose** installed.
2. Setup the `.env` file from the root directory.
3. Build and spin up the environment:
   ```bash
   docker compose up --build
   ```
4. Access the platforms:
   - **Frontend Dashboard**: `http://localhost/`
   - **Backend API**: `http://localhost/api/`
   - **Backend API Health Check**: `http://localhost/health`

### Local Manual Setup

#### 1. Database Setup
Ensure PostgreSQL and Redis are running locally.
Create database: `aminpass_loyalty`.

#### 2. Backend Installation
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

#### 3. Frontend Installation
```bash
cd frontend
npm install
npm run dev
```

---

## Prisma Database Commands

All commands should be executed inside the `/backend` folder:
- **Generate Client**: `npx prisma generate`
- **Deploy Migrations**: `npx prisma migrate deploy`
- **Create a New Migration**: `npx prisma migrate dev --name <migration_name>`
- **Reset Database**: `npx prisma migrate reset`
- **Seed Database**: `npx prisma db seed`
- **Prisma GUI Studio**: `npx prisma studio`

---

## Production Deployment

### 1. Preparation
Ensure your certificates (Apple `.p12`, `.pem`, Google Service Account `.json`) are placed inside a persistent volume folder (e.g. `/var/www/aminpass/certs/`) on the server.

### 2. Startup
Run using production overrides to lock down database ports, apply resource constraints, and enable multi-replica limits:
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### 3. CI/CD Pipeline
GitHub Actions automatically:
- Lints code and validates Prisma schema file.
- Builds multi-stage production images (`Docker Build Validation`).
- Deploys automatically to your production VPS on tags/pushes to `main`.

---

## API Summary Documentation

| Method | Endpoint | Description | Auth Scope |
| :--- | :--- | :--- | :--- |
| **GET** | `/` | API Information / Root check | Public |
| **POST** | `/api/auth/signup` | Business Owner Registration | Public |
| **POST** | `/api/auth/login` | Business Owner/Staff login | Public |
| **GET** | `/api/customer/cards` | Get loyalty cards for customer | Customer |
| **POST** | `/api/payments/webhook` | Stripe Payment Webhook | raw body / Stripe Signature |
| **POST** | `/api/staff/redeem` | Process a customer point redemption | Staff / Business Owner |

---

## Troubleshooting & FAQ

- **Backend fails to start / missing variable error**: The backend uses environment validation on startup. If any required variable in `backend/src/app/config/env.js` is missing, the application will crash. Verify your `.env` contains all fields listed in `.env.example`.
- **Nginx routing fails to connect to backend**: Nginx depends on `backend` being healthy. Ensure `docker compose ps` shows `aminpass_backend` state is `healthy`.
- **Firebase / Push notification fails**: If `FIREBASE_KEY_FILE` is not set or file doesn't exist, push notifications will degrade gracefully and write warnings to the logs without crashing the Node.js process.

---

## License

This project is licensed under the terms of the private repository license. Unauthorized copying or redistribution is strictly prohibited.
