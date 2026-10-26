# BugForge — Local Development & Setup Guide

A complete, beginner-friendly guide to setting up, configuring, and running the **BugForge** backend locally.

---

## 1. System Prerequisites

Ensure you have the following installed on your workstation:

* **Node.js**: `v20.x` or `v22.x` (LTS recommended). Check with:
  ```powershell
  node -v
  ```
* **npm**: `v10.x` or higher. Check with:
  ```powershell
  npm -v
  ```
* **MongoDB**: Either a free cloud cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) (recommended) or a local MongoDB community instance (`mongodb://localhost:27017/Registration_db`).
* **Git**: Installed for version control.

---

## 2. Step-by-Step Installation

### Step 2.1: Navigate to the Backend Directory
Open PowerShell or your terminal and move into the backend folder:

```powershell
cd "C:\STUDENT ADMIN PANEL\BugForge\backend"
```

### Step 2.2: Install Dependencies
Run npm install to pull all required runtime and development packages:

```powershell
npm install
```

> **Tip for Slow Networks / ECONNRESET in India**:
> If npm experiences intermittent connection drops to the default registry, run:
> ```powershell
> npm install --registry=https://registry.yarnpkg.com/
> ```

---

## 3. Environment Configuration (`.env`)

In `C:\STUDENT ADMIN PANEL\BugForge\backend`, create a file named `.env` by copying [`.env.example`](file:///C:/STUDENT%20ADMIN%20PANEL/BugForge/backend/.env.example):

```powershell
Copy-Item .env.example .env
```

### Variable Reference:

| Key | Example Value | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Local HTTP port for the Express server. |
| `NODE_ENV` | `development` | Set to `development` locally or `production` when deployed. |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the Vite frontend. |
| `MONGODB_URI` | `mongodb+srv://...` | MongoDB connection string (Atlas or Local). |
| `JWT_SECRET` | `your_secret_32_chars_min` | Secret key used to sign and verify user JWT session tokens. |
| `JWT_EXPIRES_IN` | `1d` | Token validity duration (e.g., `1d`, `12h`, `7d`). |
| `ADMIN_NAME` | `BugForge Administrator` | Display name for the initial admin account. |
| `ADMIN_EMAIL` | `admin@bugforge.college.edu` | Email for initial administrator login. |
| `ADMIN_PASSWORD` | `ChangeThisSecurePassword123!` | Strong password for the admin account (min 8 chars). |
| `ADMIN_COLLEGE` | `BugForge Security Team` | Affiliated organization/college for the admin. |
| `MAX_FILE_SIZE_MB` | `5` | Maximum screenshot file attachment size in Megabytes. |

---

## 4. MongoDB Atlas Database Configuration

Follow these steps to connect your cloud database:

1. **Sign Up / Log In**: Go to [MongoDB Atlas](https://www.mongodb.com/atlas).
2. **Create a Free Cluster**: Choose the free **M0 Sandbox** (shared tier).
3. **Database Access (User)**:
   * Navigate to **Security -> Database Access**.
   * Click **Add New Database User**.
   * Select **Password** authentication.
   * Provide a username (e.g. `bugforge_user`) and a secure password.
   * Assign the role: **Read and write to any database**.
4. **Network Access (IP Whitelist)**:
   * Navigate to **Security -> Network Access**.
   * Click **Add IP Address**.
   * Add your current IP address, or select **Allow Access from Anywhere (`0.0.0.0/0`)** for testing across multiple devices.
5. **Get Connection String**:
   * Navigate to **Database -> Clusters -> Connect**.
   * Select **Drivers** (Node.js).
   * Copy the connection string and paste it into `MONGODB_URI` in `.env`:
     ```env
     MONGODB_URI=mongodb+srv://bugforge_user:<password>@cluster0.abcde.mongodb.net/Registration_db?retryWrites=true&w=majority
     ```
   * *Replace `<password>` with your database user password and specify `/Registration_db`.*

---

## 5. Seed Initial Administrator Account

Before logging into the Admin Panel, initialize the administrator account:

```powershell
npm run seed:admin
```

**What this script does:**
* Connects to your MongoDB database using `MONGODB_URI`.
* Checks if `ADMIN_EMAIL` exists:
  * If it exists: updates the password and ensures `role: "ADMIN"`.
  * If it does not exist: creates a new user with `role: "ADMIN"` and securely hashes the password with bcrypt.
* Safely disconnects and exits with code 0.

---

## 6. Starting the Backend Server

### Development Mode (with automatic file reload)
```powershell
npm run dev
```
*Uses Node's native `--watch` flag. Any modifications to controllers, models, or routes automatically reload the server.*

### Production Mode
```powershell
npm start
```

### Expected Startup Output:
```text
====================================================
🛡️  BugForge Security Backend API Server Started
🌐 Server Port:      http://localhost:5000
🩺 Health Endpoint:  http://localhost:5000/api/health
📊 DB Health Check:  http://localhost:5000/api/health/db
⚙️  Environment:      development
====================================================
✅ [MongoDB] Connected successfully to database: Registration_db
🚀 [MongoDB] Established connection to cluster (cluster0.abcde.mongodb.net)
```

---

## 7. Verifying the Installation

Open a second terminal window or browser to test the endpoints:

1. **API Service Health**:
   ```powershell
   curl.exe http://localhost:5000/api/health
   ```
   *Output*: `{"status":"UP","service":"BugForge Backend API", ...}`

2. **Database Connectivity**:
   ```powershell
   curl.exe http://localhost:5000/api/health/db
   ```
   *Output*: `{"status":"HEALTHY","database":{"connected":true,"state":"connected", ...}}`

3. **Run Automated Test Suite**:
   ```powershell
   npm test
   ```
   *Output*: 17 out of 17 tests passed!

---

## 8. Common Troubleshooting Solutions

### 1. `EADDRINUSE: address already in use :::5000`
Another process is using port 5000. Find and terminate the process:
```powershell
# In PowerShell:
Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process -Force
```
Or simply change `PORT=5001` in your `.env` file.

### 2. `MongooseError: Operation buffering timed out`
* Check that your current IP address is whitelisted in MongoDB Atlas under **Network Access**.
* Verify your computer has internet access.
* Double-check that your MongoDB username and password in `.env` do not have unescaped special characters.

### 3. `Invalid email or password` when logging into Admin
* Re-run `npm run seed:admin` to reset the administrator password to whatever is currently set in `.env`.
