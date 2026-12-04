# CrackNest Deployment Guide (Render + Netlify)

1. **Frontend**: **Netlify** (Vite + React)
2. **Backend**: **Render** (Node.js + Express)
3. **Database**: **MongoDB Atlas** (free cluster)

```mermaid
graph TD
    Client[User Browser] --> Frontend[Netlify <br> React app]
    Frontend -->|VITE_API_URL| Backend[Render <br> Node + Express]
    Backend --> DB[(MongoDB Atlas)]
    Backend --> AI[Google Gemini API]
```

---

## Step 1: Database (MongoDB Atlas)

1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. Create a database user and allow access from anywhere (`0.0.0.0/0`), since Render's IPs change.
3. Copy the connection string, e.g. `mongodb+srv://<user>:<password>@cluster0.xxxx.mongodb.net/cracknest`.

---

## Step 2: Backend (Render)

The repo includes `render.yaml`, so Render can pick up these settings automatically. To set it up by hand:

1. In the Render Dashboard click **New +** -> **Web Service** and connect the GitHub repo.
2. Settings:
   - **Root Directory**: `backend`
   - **Language**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Environment variables:
   - `MONGODB_URI`: the Atlas connection string from Step 1
   - `GEMINI_API_KEY`: your Google Gemini API key
   - `JWT_SECRET`: any long random string
   - `ALLOWED_ORIGINS`: your Netlify URL (fill in after Step 3)
4. Deploy, then open `https://<your-backend>.onrender.com/api/health` to check it is running.

---

## Step 3: Frontend Deployment (Netlify)

Netlify is optimized for fast, global hosting of React/Vite single-page applications.

### 1. Configure Netlify Settings
1. Go to [Netlify.com](https://www.netlify.com/) and sign up / log in.
2. Click **Add new site** -> **Import an existing project** -> **GitHub**.
3. Choose your `cracknest` repository.
4. Configure the Site settings:
   - **Base directory**: `frontend`
   - **Build command**: `npm run build` (This runs `vite build`)
   - **Publish directory**: `frontend/dist` (Vite compiles your static assets into the `dist` folder)

### 2. Set Environment Variables
Before clicking Deploy, click **Environment variables** -> **Add a single variable**:
- **`VITE_API_URL`**: Set this to your backend API route, which must end with `/api`.
  - *Example*: `https://cracknest-backend.onrender.com/api`

### 3. Deploy
1. Click **Deploy [Site Name]**.
2. Netlify will build your React application.
3. Once completed, Netlify will generate a site URL for you (e.g., `https://wonderful-cookie-12345.netlify.app`). You can change this to a custom domain or a custom Netlify subdomain (e.g., `https://cracknest.netlify.app`) under **Site configuration** -> **Domain management**.

### 4. Update Backend CORS Allowed Origins
Now that you have your Netlify URL:
1. Go back to your Render Dashboard for your backend.
2. Navigate to **Environment Variables**.
3. Edit the `ALLOWED_ORIGINS` variable and set it to your Netlify URL (e.g. `https://cracknest.netlify.app`).
4. Save the changes. Render will automatically redeploy the backend with the updated CORS permissions.

---

## Troubleshooting & Verification

### 1. React Router 404 on Page Refresh
If you refresh the browser while on a route like `/dashboard` and get a Netlify `404 Not Found` error, ensure that you have the redirect rules set up.
*Your project already includes the correct file: `frontend/public/_redirects` contains:*
```text
/*    /index.html   200
```
This tells Netlify to redirect all routes to the frontend React router index so it can render the page correctly.

### 2. CORS Errors in the Browser Console
If you see errors like `Access-Control-Allow-Origin header is missing` or `CORS preflight failed`:
- Verify that `ALLOWED_ORIGINS` in your backend environment variables exactly matches the URL in the browser address bar (including `https://` but **without** a trailing slash `/`).
- `ALLOWED_ORIGINS` can hold several URLs separated by commas. `*` is not supported.

### 3. Database Connection Issues
If the backend logs `Failed to connect to MongoDB`:
- Check `MONGODB_URI` (user, password and cluster name).
- In Atlas, make sure Network Access allows `0.0.0.0/0`.

### 4. AI Features Not Working
Open `/api/health/gemini` on your backend. If it shows an error, check `GEMINI_API_KEY`.
