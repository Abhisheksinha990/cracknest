# CrackNest — Academic MongoDB & Full-Stack Setup Guide

## 1. Prerequisites
- **Python**: 3.10 or higher
- **Node.js**: v18 or higher (v20+ recommended)
- **MongoDB**: Community Server 7.x/8.x installed locally OR a free MongoDB Atlas cloud cluster.

---

## 2. MongoDB Configuration (Local vs. Atlas)

### Option A: Local MongoDB (Default)
Ensure the MongoDB Windows service is running:
```powershell
Get-Service MongoDB
# If stopped:
Start-Service MongoDB
```
Your `.env` will use:
```env
MONGODB_URI=mongodb://127.0.0.1:27017
DB_NAME=cracknest
```

### Option B: MongoDB Atlas (Cloud)
1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. Create a database user and whitelist your IP (or `0.0.0.0/0` for development).
3. Copy your connection string and update `backend/.env`:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority
DB_NAME=cracknest
```

---

## 3. Backend Setup & Seeding

```powershell
cd backend

# 1. Activate virtual environment
.\venv\Scripts\activate

# 2. Install dependencies (Motor, PyMongo, FastAPI, etc.)
pip install -r requirements.txt

# 3. Seed MongoDB with Verified Companies, Question Bank & Admin Account
python .\scripts\seed.py

# 4. Start the FastAPI server
uvicorn main:app --host 127.0.0.1 --port 5000 --reload
```
API endpoints and interactive Swagger docs will be accessible at:
- **API URL**: `http://127.0.0.1:5000`
- **Swagger Docs**: `http://127.0.0.1:5000/docs`
- **Health Check**: `http://127.0.0.1:5000/api/health`

---

## 4. Frontend Setup & Run

```powershell
cd frontend

# Install dependencies (React 19, Vite, Recharts, Framer Motion)
npm install

# Run dev server
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 5. Running Automated Pytest Suite

```powershell
cd backend
.\venv\Scripts\pytest.exe -v .\tests\test_api.py
```
Tests:
- Async health check verifying MongoDB 8.x connectivity.
- Complete authentication cycle (Signup ➔ Duplicate Email Rejection ➔ Login ➔ Token Verification).
- Interview persistence with embedded question subdocuments.
- Real-time MongoDB aggregation pipeline execution.

---

## 6. Default Admin Account
- **Email**: `admin@cracknest.com`
- **Password**: `Admin@123456`
- **Role**: `ADMIN` (Grants access to `/admin` and the **DB Insights** explain() diagnostics page).
