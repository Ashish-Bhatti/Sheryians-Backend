# Auth and Notification Services

This guide documents the packages, files, configuration, and setup steps for the Auth and Notification services.

## What the services do

1. Auth handles Google sign-in, saves user details in MongoDB, and creates a JWT.
2. After a successful sign-in, Auth publishes a login-notification message to the `auth_notification_queue` RabbitMQ queue.
3. Notification consumes messages from that queue and sends a login email through Gmail using OAuth2.

## Packages and where they are used

Packages are installed separately in each service directory; their versions are recorded in that service's `package.json` and `package-lock.json`.

### Auth (`auth/`)

| Package | Purpose | Where it is used |
| --- | --- | --- |
| `express` | HTTP server and routes | `auth/src/app.js`, `auth/src/routes/auth.routes.js` |
| `passport`, `passport-google-oauth20` | Google OAuth sign-in | Google strategy in `auth/src/app.js`; sign-in routes in `auth/src/routes/auth.routes.js` |
| `mongoose` | MongoDB connection and user model | `auth/src/config/db.js`, `auth/src/models/user.model.js` |
| `jsonwebtoken` | Sign a one-hour JWT after sign-in | `auth/src/routes/auth.routes.js` |
| `cookie-parser` | Parse cookies in Express | `auth/src/app.js` |
| `amqplib` | Publish login notifications to RabbitMQ | `auth/src/config/mq.js` |
| `morgan` | HTTP request logging | `auth/src/app.js` |
| `dotenv` | Load local environment variables | `auth/src/app.js` |
| `nodemon` (development dependency) | Restart the service during development | `auth/package.json` `dev` script |

### Notification (`notification/`)

| Package | Purpose | Where it is used |
| --- | --- | --- |
| `express` | HTTP server and health/readiness endpoints | `notification/src/app.js` |
| `amqplib` | Consume login notifications from RabbitMQ | `notification/src/mq.js`, `notification/src/app.js` |
| `nodemailer` | Send email using Gmail OAuth2 | `notification/src/email.js` |
| `morgan` | HTTP request logging | `notification/src/app.js` |
| `dotenv` | Load local environment variables | `notification/server.js` |
| `nodemon` (development dependency) | Restart the service during development | `notification/package.json` `dev` script |

Both services use `npm run dev` for local development and `npm start` to start with Node.js directly. Their Dockerfiles install dependencies from their respective package manifests.

## Important configuration

Set these variables in each service's local `.env` file when running outside Kubernetes. Use real values locally, keep the files out of version control, and never put credentials in this guide.

**Auth (`auth/.env`):**

```env
AUTH_MONGO_URI=<MongoDB connection URI>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
JWT_SECRET=<private JWT signing secret>
RABBITMQ_URL=<RabbitMQ connection URI>
```

**Notification (`notification/.env`):**

```env
EMAIL_ADDRESS=<Gmail address used to send notifications>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
GOOGLE_REFRESH_TOKEN=<Google OAuth refresh token>
RABBITMQ_URL=<RabbitMQ connection URI>
```

The Kubernetes manifests read these values from Secrets:

- Auth: `k8s/auth-deployment.yml` reads MongoDB, RabbitMQ, Google OAuth, and JWT values.
- Notification: `k8s/notification-deployment.yml` reads RabbitMQ and Gmail OAuth values.
- Service ports and probes are defined in `k8s/auth-service.yml`, `k8s/notification-service.yml`, and the corresponding deployment files.

Create or update the referenced Kubernetes Secrets with your own credentials before starting the deployments. Do not commit populated Secret manifests or share secret values.

## Setup guide

### Run locally

1. Start MongoDB and RabbitMQ, and make sure both connection URIs are reachable from your machine.
2. Create the local `.env` files shown above in `auth/` and `notification/`. Configure Google OAuth credentials and a Gmail OAuth refresh token for the email sender.
3. Install dependencies in each service:

   ```powershell
   cd auth
   npm install
   cd ..\notification
   npm install
   ```

4. Start Auth in one terminal:

   ```powershell
   cd auth
   npm run dev
   ```

5. Start Notification in another terminal:

   ```powershell
   cd notification
   npm run dev
   ```

6. Check service health at `http://localhost:3000/_status/healthz` and `http://localhost:4000/_status/healthz`.
7. Test the notification flow by signing in through Auth's `/api/auth/google` route and confirming the email arrives.

### Run with Kubernetes and Skaffold

1. Make sure your Kubernetes cluster is running and RabbitMQ/MongoDB are reachable from the services.
2. Create or update Kubernetes Secrets for the variables referenced by the Auth and Notification deployment manifests.
3. Apply the ingress-nginx controller if it is not already installed (the project setup command is in `ReadMe.md`).
4. From the project root, run:

   ```powershell
   skaffold dev
   ```

Skaffold builds the Auth and Notification images and applies their Deployment and Service manifests as configured in `skaffold.yaml`.

## Check these integration details

- **RabbitMQ message encoding:** Auth passes an object to `sendAuthNotification` in `auth/src/routes/auth.routes.js`, but `auth/src/config/mq.js` passes that value directly to `Buffer.from`. The Notification consumer expects JSON and calls `JSON.parse`. Serialize the message with `JSON.stringify` before creating the buffer so the producer and consumer agree on the message format.
- **Email environment variable name:** `notification/src/email.js` reads `EMAIL_ADDRESS`, while `k8s/notification-deployment.yml` currently injects `EMAIL_USER`. Align these names before deploying, or the email sender will not receive the configured sender address.
- **Queue name:** Both services must use the same `auth_notification_queue` name.