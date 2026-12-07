# ThirdEye AI — Render Production Deployment Guide

This guide covers deploying the Spring Boot backend (`backend/`) to Render with a managed Render PostgreSQL database and connecting it to the Vercel frontend (`https://third-eye-mocha.vercel.app`).

---

## 1. Create the Managed PostgreSQL Database on Render

1. In the Render Dashboard, click **New +** -> **PostgreSQL**.
2. Choose a name (e.g. `thirdeye-postgres`), region (same region as your Web Service), and PostgreSQL version (15 or 16).
3. Click **Create Database**.
4. Once provisioned, open the database's **Connections** panel and note:
   - **Internal Database URL** / **Hostname**, **Port** (`5432`), **Database**, **Username**, and **Password**.
   - Build the JDBC URL from those values:
     ```
     jdbc:postgresql://<INTERNAL_HOST>:5432/<DATABASE_NAME>
     ```
     *(Use the **Internal Hostname** when the Web Service is in the same Render region/account.)*

---

## 2. Create the Render Web Service

1. Click **New +** -> **Web Service** and connect your GitHub repository (`sanjanahegde62-maker/thirdEye`).
2. Configure the service settings:
   - **Name:** `thirdeye-backend` (or your preferred service name)
   - **Branch:** `main`
   - **Root Directory:** `backend`
   - **Runtime / Language:** `Docker` *(uses `backend/Dockerfile`, which builds with Maven + Java 17 and runs `app.jar` on `${PORT:-8080}`)*
   - **Health Check Path:** `/api/health`

---

## 3. Configure Environment Variables on Render

Add the following environment variables in the Web Service's **Environment** tab (never commit secrets to Git):

| Variable | Value / Source | Required |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` | Yes |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<INTERNAL_HOST>:5432/<DATABASE_NAME>` | Yes |
| `SPRING_DATASOURCE_USERNAME` | PostgreSQL username from Render DB | Yes |
| `SPRING_DATASOURCE_PASSWORD` | PostgreSQL password from Render DB | Yes |
| `THIRDEYE_CORS_ALLOWED_ORIGINS` | `https://third-eye-mocha.vercel.app,https://*.vercel.app` | Yes |
| `SESSION_COOKIE_SAME_SITE` | `none` | Yes |
| `SESSION_COOKIE_SECURE` | `true` | Yes |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | `update` *(creates/updates schema safely on first boot)* | Recommended |
| `H2_CONSOLE_ENABLED` | `false` | Recommended |
| `RATE_LIMIT_ENABLED` | `true` | Recommended |

> Note: Render automatically injects `PORT`. `backend/Dockerfile` and `application.properties` bind Tomcat to `${PORT:8080}`.

---

## 4. Deploy and Verify

1. Click **Create Web Service** and wait for the Docker build and startup to complete.
2. Verify the public health endpoint:
   ```bash
   curl -i https://<your-render-service>.onrender.com/api/health
   ```
   Expected: `200 OK` with `{"status":"UP","service":"thirdeye-backend",...}`.
3. Verify CSRF endpoint:
   ```bash
   curl -i https://<your-render-service>.onrender.com/api/auth/csrf
   ```
   Expected: `200 OK` with JSON `{ "token": "...", "headerName": "X-XSRF-TOKEN", ... }`.

---

## 5. Connect the Vercel Frontend

1. In Vercel -> Project Settings -> **Environment Variables**, set:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
2. Also ensure the `/api/(.*)` rewrite destination in root `vercel.json` matches `https://<your-render-service>.onrender.com/api/$1` if `VITE_API_BASE_URL` is left unset.
3. Redeploy Vercel after updating environment variables so Vite bakes in `VITE_API_BASE_URL`.
