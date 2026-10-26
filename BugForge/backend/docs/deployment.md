# BugForge — Production Deployment Guide

This guide outlines deployment procedures, security hardening, containerization, and cloud hosting configurations for the **BugForge** backend.

---

## 1. Production Architecture Overview

In production, the BugForge system operates in a decoupled client-server architecture:

```text
┌────────────────────────────────┐
│      Frontend (Vercel / CDN)   │  <-- React + Vite SPA
│   https://bugforge.college.edu │
└───────────────┬────────────────┘
                │ HTTPS (TLS 1.3)
                ▼
┌────────────────────────────────┐
│      Reverse Proxy / Gateway   │  <-- Nginx / Cloudflare
└───────────────┬────────────────┘
                │ Proxy Pass (Port 5000)
                ▼
┌────────────────────────────────┐
│      BugForge Node.js API      │  <-- Render / VPS / Docker (PM2)
│      NODE_ENV=production       │
└───────────────┬────────────────┘
                │ Encrypted Mongoose Connection
                ▼
┌────────────────────────────────┐
│      MongoDB Atlas Cluster     │  <-- Dedicated Replica Set (M0 / M10)
└────────────────────────────────┘
```

---

## 2. Cloud Platform Deployment (e.g. Render / Railway)

### 2.1 Deploying on Render

1. **Create Web Service**:
   * Connect your GitHub repository to [Render](https://render.com).
   * Choose **Web Service**.
2. **Build & Start Settings**:
   * **Root Directory**: `BugForge/backend`
   * **Environment**: `Node`
   * **Node Version**: `22` or `20`
   * **Build Command**: `npm install`
   * **Start Command**: `npm start`
3. **Health Check Path**:
   * Set **Health Check Path** to: `/api/health`
4. **Environment Variables**:
   Add the following secrets in the Render dashboard under **Environment**:

   | Key | Production Value |
   | :--- | :--- |
   | `NODE_ENV` | `production` |
   | `PORT` | `5000` (or leave default assigned by Render) |
   | `CLIENT_URL` | `https://your-bugforge-frontend.vercel.app` |
   | `MONGODB_URI` | `mongodb+srv://.../Registration_db?retryWrites=true&w=majority` |
   | `JWT_SECRET` | *Generate a 64-character cryptographic random string* |
   | `JWT_EXPIRES_IN` | `1d` |
   | `ADMIN_NAME` | `BugForge Lead Admin` |
   | `ADMIN_EMAIL` | `admin@college.edu` |
   | `ADMIN_PASSWORD` | *Strong 16+ character administrative password* |
   | `MAX_FILE_SIZE_MB` | `5` |

5. **Deploy**:
   Click **Create Web Service**. Render will automatically build the service, verify the health check at `/api/health`, and provide a production HTTPS URL.

---

## 3. Docker Containerization

### 3.1 Production Dockerfile
Create a `Dockerfile` inside `BugForge/backend/`:

```dockerfile
# Step 1: Base Image
FROM node:22-alpine AS base
WORKDIR /app

# Step 2: Install dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Step 3: Copy source files
COPY . .

# Step 4: Ensure uploads directory exists
RUN mkdir -p uploads && chown -R node:node /app

# Step 5: Switch to unprivileged user
USER node

# Step 6: Expose port and start
EXPOSE 5000
ENV NODE_ENV=production
CMD ["node", "src/server.js"]
```

### 3.2 Docker Compose (`docker-compose.yml`)
```yaml
version: '3.8'

services:
  backend:
    build: .
    container_name: bugforge-api
    restart: always
    ports:
      - "5000:5000"
    environment:
      - PORT=5000
      - NODE_ENV=production
      - CLIENT_URL=https://bugforge.college.edu
      - MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/Registration_db
      - JWT_SECRET=production_secret_key_at_least_32_chars
    volumes:
      - bugforge-uploads:/app/uploads

volumes:
  bugforge-uploads:
    driver: local
```

Build and run with:
```bash
docker compose up -d --build
```

---

## 4. VPS / Ubuntu Server Deployment (Nginx + PM2)

If hosting on an AWS EC2, DigitalOcean Droplet, or on-premise college server:

### Step 4.1: Install Process Manager (PM2)
```bash
npm install -g pm2
```

### Step 4.2: Start and Persist Backend with PM2
```bash
cd /var/www/bugforge/backend
pm2 start src/server.js --name "bugforge-api"
pm2 save
pm2 startup
```

### Step 4.3: Configure Nginx as Reverse Proxy
Edit `/etc/nginx/sites-available/bugforge.conf`:

```nginx
server {
    server_name api.bugforge.college.edu;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/bugforge.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### Step 4.4: Install Free SSL with Certbot
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d api.bugforge.college.edu
```

---

## 5. Pre-Deployment Security Checklist

- [ ] **`NODE_ENV=production`**: Ensures stack traces and internals are stripped from error responses.
- [ ] **Restricted CORS**: `CLIENT_URL` explicitly points to the production frontend domain (e.g. `https://bugforge.college.edu`). Avoid setting `*` in production.
- [ ] **Strong JWT Secret**: Generate a secure 256-bit secret string (do not reuse local development secrets).
- [ ] **Initial Admin Seeding**: Run `npm run seed:admin` once after database connection is verified, then remove or rotate `ADMIN_PASSWORD` from the environment if desired.
- [ ] **Database Network Whitelist**: In MongoDB Atlas, restrict IP access to your web server's static IP (or Render's outbound IPs).
- [ ] **Uploads Directory Permissions**: Ensure the `uploads/` folder is writeable by the Node process and backed up.
- [ ] **Automated Health Monitoring**: Set up a ping monitor (e.g. UptimeRobot or BetterStack) targeting `https://api.bugforge.college.edu/api/health`.
