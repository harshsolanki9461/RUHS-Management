# Step-by-Step Setup Guide

Written assuming you've mostly done frontend before, no step is skipped.

## What you need before starting

1. **Node.js v18+** — check with `node -v` in a terminal. If it prints
   nothing or an error, install the LTS version from nodejs.org.
2. **A MongoDB database** — pick one:
   - **Option A (easiest, no local install): MongoDB Atlas.** A free
     cloud database. Go to mongodb.com/cloud/atlas, sign up, create a
     free (M0) cluster, create a database user with a username and
     password, and under Network Access add `0.0.0.0/0` (allow from
     anywhere — fine for a local dev project). Click "Connect" → "Drivers"
     to get a connection string that looks like:
     `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/`
   - **Option B: install MongoDB locally.** Download MongoDB Community
     Server from mongodb.com/try/download/community, install it, and
     make sure the `mongod` service is running. Your connection string
     is `mongodb://127.0.0.1:27017/hospital_management`.
3. **A terminal.** VS Code's built-in terminal (Terminal → New Terminal)
   works fine, or Command Prompt/PowerShell on Windows, Terminal on Mac.

## Step 1 — Unzip the project

Extract `hospital-management-system.zip` somewhere easy to find, e.g.
your Desktop. Inside you'll see two folders: `backend/` and `frontend/`.

## Step 2 — Set up the backend

Open a terminal and move into the backend folder:

```bash
cd path/to/hospital-management-system/backend
```

Install its dependencies (downloads Express, Mongoose, Socket.IO, etc.
into a `node_modules` folder — takes under a minute):

```bash
npm install
```

Create your real config file from the template:

```bash
cp .env.example .env
```

(On Windows Command Prompt, use `copy .env.example .env` instead.)

Open the new `.env` file in any text editor and set `MONGO_URI` to
whatever connection string you got in the "what you need" step above.
If you're using Atlas, also add the database name at the end, e.g.:

```
MONGO_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/hospital_management
```

Now populate the database with sample departments, doctors, and stock:

```bash
npm run seed
```

You should see `Seed data inserted` printed, then the script exits. If
you instead see a connection error, your `MONGO_URI` is wrong — double
check the username/password and that your IP is allowed (Atlas), or
that MongoDB is actually running (local install).

Start the backend server:

```bash
npm run dev
```

You should see:
```
MongoDB connected
Server running on port 5000
```

**Leave this terminal open and running** — this is your live backend.

## Step 3 — Set up the frontend

Open a **second, separate terminal** (don't close the first one) and
move into the frontend folder:

```bash
cd path/to/hospital-management-system/frontend
```

Install its dependencies:

```bash
npm install
```

Create its config file:

```bash
cp .env.example .env
```

The defaults already point at `http://localhost:5000`, so you don't
need to edit anything unless you changed the backend's port.

Start the frontend dev server:

```bash
npm run dev
```

You should see something like:
```
  VITE v5.x.x  ready in 400 ms
  ➜  Local:   http://localhost:5173/
```

**Leave this terminal open too** — you now have two terminals running,
backend and frontend.

## Step 4 — Open it in your browser

Go to **http://localhost:5173**. You should see "Patient view" with
four department boards: General OPD, Surgery, Orthopedics, Pediatrics
(this is the seed data from Step 2).

## Step 5 — Try every feature at least once

1. **Take a token.** In Patient view, pick a department, type a name,
   click "Take token". Note your token number.
2. **Call it.** Click "Staff console" (top right), select the same
   department, "Queue" tab, click "Call next". Your token should now
   show as "now serving".
3. **See it live.** Open a second browser tab to
   `http://localhost:5173`, leave it on Patient view. Go back to your
   first tab's staff console and call next again, or take a new token —
   watch the second tab update without you refreshing it.
4. **Trigger an emergency.** In staff console, fill the "Declare
   emergency" form (pick "Critical"), submit. Watch the red banner
   appear instantly on your other tab's Patient view.
5. **Resolve it.** Back in the Queue tab, you'll see an "Active
   emergencies" list with a "Resolve" button next to your emergency
   token. Click it — the red banner disappears from Patient view, and
   if a normal-queue patient was paused mid-consultation, they resume
   automatically.
6. **Inventory.** Staff console → Inventory tab, add an item with a low
   quantity, watch it get flagged "low stock" or "out of stock".
7. **Doctors.** Staff console → Doctors tab, tap "break" or "off" on a
   doctor, switch to Patient view, watch their department's doctor
   count update.

## Common errors and how to read them

| What you see | What it means | Fix |
|---|---|---|
| `MongoDB connection error` / `ECONNREFUSED` | Backend can't reach the database | Check `MONGO_URI` in `backend/.env`; for Atlas check username/password and IP allowlist; for local, make sure MongoDB is running |
| `Port 5000 already in use` | Something else is already using that port | Stop the other process, or change `PORT` in `backend/.env` and update `VITE_API_URL`/`VITE_SOCKET_URL` in `frontend/.env` to match |
| CORS error in the browser console | Frontend and backend URLs don't match what each expects | Make sure `CLIENT_URL` in `backend/.env` is exactly `http://localhost:5173` |
| Frontend loads but shows no departments | Backend isn't running, or you skipped the seed step | Check terminal 1 is still running with no errors; re-run `npm run seed` in `backend/` |
| `npm install` fails or hangs | Wrong folder, or no internet connection | Make sure you're inside `backend/` or `frontend/` (not the parent folder) when you run it |

## Before your interview

Actually do Step 5 yourself, end to end, at least once. If you're ever
asked "can you show me" or "walk me through what happens when...", you
want to be describing something you've watched happen, not something
you're guessing at from the code.
