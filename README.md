# City Hospital — Live Queue, Emergency & Inventory System

A MERN-stack project that replaces three things a patient currently has to
discover the hard way, by physically showing up: whether a doctor is
actually in today, how long the queue is, and whether the hospital
actually has the medicine it just prescribed.

## What it does

- **Live queue board** — patients see "now serving #N", how many people
  are waiting, and an estimated wait time, before leaving home.
- **Token-based queue** — patients (or staff, at a counter) issue a
  numbered token per department.
- **Emergency interrupt** — staff can declare an emergency, which jumps
  the queue, pauses normal service, and pushes a red live alert to
  everyone watching. The previously-served patient is not lost; they
  resume from the front once the emergency is resolved.
- **Inventory tracking** — medicines/supplies per department, with
  low-stock and out-of-stock flags, so the board can reflect reality
  instead of promising medicine that isn't there.
- **Doctor status** — available / on break / off, updated live by staff.

## Stack

- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.IO
- **Frontend:** React (Vite), Socket.IO client, Axios

## Project structure

```
backend/
  config/db.js              MongoDB connection
  models/                   Department, Doctor, Token, InventoryItem
  controllers/               queueController.js is the core logic
  routes/                    REST endpoints
  sockets/socketHandler.js  shared io instance
  seed.js                    populates sample departments/doctors/stock
  server.js                  app entrypoint

frontend/
  src/
    App.jsx                 view switcher (Patient / Staff)
    components/
      PatientView.jsx       live board + token request form
      DepartmentBoard.jsx   the "now serving" board card (per department)
      StaffView.jsx         staff console (department + tab picker)
      QueuePanel.jsx        call next / declare emergency
      InventoryPanel.jsx    stock list + restock controls
      DoctorPanel.jsx       doctor status toggles
    api.js, socket.js       Axios + Socket.IO client setup
    styles/index.css
```

## Running it locally

You'll need **Node.js 18+** and **MongoDB** (local install, or a free
MongoDB Atlas cluster — either works, just change `MONGO_URI`).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # edit MONGO_URI if needed
npm run seed                # populates sample departments, doctors, stock
npm run dev                 # starts the API on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # defaults already point at localhost:5000
npm run dev                 # starts Vite on http://localhost:5173
```

Open `http://localhost:5173`. Use **Patient view** to take a token, and
**Staff console** to call the next token, declare an emergency, restock
inventory, or change a doctor's status — watch the patient view update
live without refreshing.

## Core design decision: the emergency interrupt

This is the part worth being able to explain in detail (see
`INTERVIEW_PREP.md`). In short:

- Two logical queues per department: a normal FIFO queue (by token
  number) and an emergency queue.
- `callNext` always checks the emergency queue first — critical severity
  before urgent, and within the same severity, first declared is served
  first — and only falls back to the normal queue if no emergency is
  waiting.
- Declaring an emergency doesn't discard whoever was mid-consultation in
  the normal queue; their token is marked `paused`, not lost, and they
  resume from the front once every emergency for that department is
  resolved.
- The department only flips its `isEmergencyActive` flag back off once
  **zero** emergency tokens remain waiting/in-consultation — so two
  emergencies can stack without the first resolve reopening the normal
  queue too early.

## Known limitations / what a real deployment would still need

Worth saying out loud in an interview rather than hiding:

- **No authentication.** Anyone can open the staff console. A real
  deployment needs per-department staff logins.
- **No real patient medical records.** Intentionally — storing real
  diagnoses/prescriptions brings in data-protection obligations (e.g.
  India's DPDP Act) that are out of scope for a portfolio project. Only
  name + token + department are stored.
- **Single-hospital scale.** Not built for multi-hospital or
  high-concurrency use; for a real deployment you'd want database
  transactions around `callNext`/`declareEmergency` to avoid race
  conditions if two staff act at the same instant.
- **Accuracy depends on staff actually updating it** — the system is
  only as honest as the data entered, which is a real-world adoption
  problem, not a code problem.
