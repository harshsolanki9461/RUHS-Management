# Interview Prep — Hospital Queue & Emergency System

Talking points, not scripts. Read these in your own words. Each section
maps to an actual file/function in the project so you can pull up the
code if asked to walk through it.

---

## 1. The origin story (always the opening question)

You don't need to memorize an answer here, you lived it. The honest
version is the strongest one: five visits to a government hospital in
ten days, a queue that didn't account for an emergency in progress, a
prescription with no matching stock in the pharmacy, a surgeon who
"comes in the morning only" with no way to check that from home. Name
one or two of these concretely rather than listing all of them, it lands
better as a story than as a list.

End the story with the pivot: *"so I designed a system around the three
things that actually failed me, queue visibility, emergency handling,
and stock visibility, instead of building a generic CRUD hospital app."*

## 2. "Walk me through the architecture"

- MERN stack: React (Vite) frontend, Express/Node backend, MongoDB via
  Mongoose, Socket.IO for anything that needs to update live.
- Two "views" in one app: **Patient view** (read-mostly, live board) and
  **Staff console** (the actions: call next, declare emergency, restock,
  set doctor status). In a real deployment these would likely be two
  separate apps with separate auth, you kept them in one app for the
  demo and can say so directly if asked.
- Four collections: `Department`, `Doctor`, `Token`, `InventoryItem`.
  `Token` is the busiest one, it represents both normal queue entries
  and emergency entries via a `type` field, rather than two separate
  collections, see Q5 below for why.

## 3. "Why Socket.IO instead of just polling?"

Polling (`setInterval` + fetch every N seconds) would work, but it means
either a noticeable delay before a patient at home sees an emergency
alert, or hammering the server with constant requests to keep latency
low. An emergency alert is exactly the kind of event where the delay
matters, you want the red banner to appear within roughly a second of a
staff member declaring it, not after the next poll cycle. Socket.IO lets
the server push `queue-update`, `emergency-declared`,
`emergency-resolved`, `doctor-status-update`, and `inventory-update`
events the instant they happen, every connected client just listens.

If pushed: *"what if a client disconnects mid-session?"* — Socket.IO
auto-reconnects, and on reconnect the client still has the regular REST
`GET` endpoints to pull a fresh snapshot, so a missed event doesn't
leave it permanently stale.

## 4. "Explain the emergency-interrupt logic in detail"

This is the centerpiece, expect follow-ups. Walk through
`backend/controllers/queueController.js`:

**Two equal patients, both emergencies, who goes first?**
Two queues aren't literally separate collections, but the query logic
treats them that way: `callNext` first looks for a `type: 'emergency'`
token with `severity: 'critical'`, sorted by `declaredAt`; if none, it
looks for `severity: 'urgent'`, sorted by `declaredAt`; only if neither
exists does it fall back to the normal queue sorted by `tokenNumber`.
So: critical always beats urgent, and within the same severity it's
strictly first-declared-first-served. No two tokens can tie, because
`declaredAt` is a timestamp and Mongo's sort is deterministic enough for
this scale.

**How does the queue resume after the emergency clears?**
Two moving parts. First, `declareEmergency` doesn't just create a new
emergency token, it also finds whoever is currently
`status: 'in-consultation'` on the *normal* queue for that department
and flips them to `status: 'paused'` rather than deleting or
re-queuing them at the back. Second, `resolveEmergency` checks whether
**any** emergency tokens are still `waiting` or `in-consultation` for
that department; only when the count hits zero does it flip
`Department.isEmergencyActive` back to `false` and flip that paused
token back to `in-consultation`, so the interrupted patient resumes
exactly where they were, not at the end of the line.

**Why check "zero remaining" instead of just resolving on every
resolve call?** Because emergencies can stack. If a second emergency
comes in while the first is still being handled, resolving the first
one shouldn't reopen the normal queue while the second is still active.
This was a deliberate design choice, you can say so explicitly, it
shows you considered the case before being asked about it.

## 5. "Why one Token model instead of separate Queue and Emergency models?"

Because most of the logic (token numbering, department association,
status transitions: waiting → in-consultation → completed) is identical
between the two. The only real difference is priority handling, which
lives entirely in the query logic (`callNext`), not in the schema. A
`type` discriminator field keeps the data model simple and avoids
duplicating the same shape twice. If the project grew to need very
different fields for emergencies (e.g. triage notes, vitals), splitting
into separate collections, or using Mongoose discriminators, would be
the next step, it's a reasonable trade-off to mention as a "what I'd
revisit at scale."

## 6. "What happens if two staff members hit 'call next' at the exact
same moment?"

Honest answer: as written, there's a small race-condition risk, two
near-simultaneous requests could both read "no one in consultation" and
both promote a token. For a single-department, single-counter demo this
is unlikely to actually trigger, but a production version should wrap
the read-then-write in `callNext` in a MongoDB transaction, or use an
atomic `findOneAndUpdate` with a status filter as part of the same
operation, so the "check current status, then update" isn't two
separate round trips. Naming this without being asked is a strong
signal that you understand concurrency, not just CRUD.

## 7. "How would you estimate wait time more accurately?"

Right now it's `waitingCount * department.avgConsultMinutes`, a static
average per department (see `Department.avgConsultMinutes`). Good
follow-up answer: track actual consultation duration per token
(`completedAt - calledAt`) and roll a moving average per department, or
even per doctor, instead of a hardcoded constant. That's a natural
"phase two" answer if asked how you'd improve accuracy.

## 8. "Why MongoDB instead of a relational database?"

Fair to be honest that either would work fine here, the data isn't
deeply relational. MongoDB was a reasonable fit because: the schemas are
simple and don't need complex joins (a token references one department,
a doctor references one department), and document writes for
status changes are frequent and benefit from MongoDB's straightforward
single-document atomic updates. If asked "would SQL have been better,"
a fair answer is that a relational DB would give you stronger
multi-row transactional guarantees out of the box, which matters more
for the concurrency question above, so it's a legitimate alternative,
not a wrong choice you're defending.

## 9. "What was the hardest part to build?"

Be honest, the pause/resume logic (Q4) is the genuinely tricky part,
everything else is fairly standard CRUD plus Socket.IO broadcasting.
Naming the actual hard part, instead of saying "everything was easy,"
is more credible and more interesting to an interviewer.

## 10. "What would you not build the same way if you started over?"

Good answers, pick one or two:
- Add authentication from day one instead of bolting it on later.
- Use MongoDB transactions around the queue-state-changing endpoints
  from the start, rather than treating concurrency as a later concern.
- Separate the patient-facing app from the staff console into two
  deployable apps, since they have very different security needs.

## 11. Quick technical facts to have ready

- Real-time layer: Socket.IO, events are `queue-update`,
  `emergency-declared`, `emergency-resolved`, `doctor-status-update`,
  `inventory-update`.
- Stock status is derived, not stored: `out-of-stock` (0),
  `low-stock` (≤ `lowStockThreshold`), `in-stock` (above threshold),
  computed in `inventoryController.withStockStatus`.
- Token lifecycle: `waiting → in-consultation → completed`, with
  `paused` as the extra state only used for an interrupted normal-queue
  patient.
- Frontend: React with Vite (not Create React App, faster dev server),
  Axios for REST calls, Socket.IO client for live updates, no global
  state library, plain `useState`/`useEffect` since the app is small
  enough not to need Redux/Zustand, a perfectly fine thing to say if
  asked "why no state management library."

## 12. If they ask about your Agentic AI training

This project does **not** use LangChain/Pinecone/agents, be upfront
about that rather than overselling it. It's a real-time systems and
concurrency project, not an AI project. If you want an AI story too,
that should come from a different project (e.g. upgrading the chatbot
on your Farmer-to-Consumer platform with LangChain + Pinecone), keep
the two stories separate and don't blur them together under pressure.

---

## Part 2 — Backend fundamentals

You mentioned you've mainly done frontend before this. That's fine, but
it means a fresher-level interviewer may test basic backend concepts on
top of the project-specific questions above. These all map to real code
in this repo, so you can point at the file while you answer.

**What is Express, and why use it?**
Express is a minimal web framework for Node.js. Plain Node can handle
HTTP requests, but you'd be manually parsing URLs, methods, and request
bodies yourself. Express gives you a clean way to define routes and
middleware. In `server.js`, Express mounts four route groups:
`/api/departments`, `/api/queue`, `/api/inventory`, `/api/doctors`.

**What is middleware?**
A function that runs between an incoming request and your route
handler, it can inspect or modify the request, then calls `next()` to
pass control along (or sends a response and stops there). Two examples
sit right at the top of `server.js`: `app.use(cors())` lets the
frontend, on a different port, call this API at all, without it the
browser blocks the request. `app.use(express.json())` parses incoming
JSON bodies into `req.body`, without it every `req.body` in your
controllers would be `undefined`.

**What is CORS, and why does this project need it?**
CORS (Cross-Origin Resource Sharing) is a browser rule that blocks a
page on one origin (`localhost:5173`) from calling an API on a
different origin (`localhost:5000`) unless the server explicitly
allows it. `cors()` middleware adds the headers that make the browser
permit it. Socket.IO needs its *own* CORS config separately
(`cors: { origin: process.env.CLIENT_URL }` in `server.js`), since
WebSocket connections aren't covered by Express's CORS middleware.

**What is Mongoose, and how is it different from MongoDB itself?**
MongoDB is the actual database, it stores JSON-like documents.
Mongoose is an ODM (Object Document Mapper) for Node: it lets you
define schemas with field types, required fields, and enums (see
`models/`), and gives you a JS API (`Token.find()`, `Department.save()`,
`Doctor.findByIdAndUpdate()`) instead of writing raw MongoDB queries.
It also models relationships, `Token.department` stores a
`Department._id` via `ref: 'Department'`, which is how one token knows
which department it belongs to.

**Why async/await everywhere, and what's the try/catch for?**
Every database call returns a Promise, it doesn't resolve instantly.
`async/await` lets that code read top-to-bottom instead of nesting
`.then()` callbacks. Every controller function wraps its body in
`try { ... } catch (err) { res.status(400).json({ message: err.message }) }`,
so if a database call fails (bad ID, validation error, connection
drop), the request still gets a clean JSON error response instead of
crashing the whole server.

**REST basics: what do GET/POST/PUT/DELETE mean in this project?**
- `GET` — read data, no side effects. `GET /api/queue/:departmentId`
  returns the current queue snapshot.
- `POST` — create something or trigger an action. `POST /api/queue/token`
  issues a token, `POST /api/queue/emergency` declares one.
- `PUT` — update something that already exists. `PUT /api/doctors/:id/status`,
  `PUT /api/inventory/:id`.
- `DELETE` — remove something. `DELETE /api/inventory/:id`.

**Why split code into `routes/`, `controllers/`, and `models/`?**
- `models/` defines the shape of the data (Mongoose schemas).
- `controllers/` holds the actual logic: read from the DB, apply
  business rules, send a response.
- `routes/` just maps a URL + HTTP method to a controller function, no
  logic lives there.
This keeps each route file a short, scannable list of endpoints, while
the real logic stays in one testable place. It's a lightweight version
of the MVC pattern, without a "view" layer, since this is an API, not a
server-rendered page.

**What is Socket.IO, and how is it different from a normal REST call?**
A REST request is request-response: the client asks once, the server
answers once, done. Socket.IO keeps a persistent connection open (built
on WebSocket, with fallbacks for older browsers) so the **server** can
push data to the client at any time, without being asked first. That's
what makes the live board possible: the moment `callNext` or
`declareEmergency` runs, the server `emit`s an event and every
connected browser updates instantly, no refresh, no polling.

**What are environment variables, and why use a `.env` file?**
Config that changes per machine or environment, your database
connection string, the port, which frontend origin is allowed, doesn't
belong hardcoded in source code (especially not a DB password committed
to GitHub). `dotenv` loads a `.env` file into `process.env` at startup.
`.env` itself is git-ignored; `.env.example` is committed instead, as a
template showing what's needed without exposing real values.

**What is an enum, and where does this project use one?**
A field restricted to a fixed set of allowed values. In `Token.js`:
`status: { type: String, enum: ['waiting', 'in-consultation', 'completed', 'paused'] }`.
Mongoose rejects any write that tries to set it outside that list, used
on `Token.status`, `Token.type`, `Token.severity`, and `Doctor.status`
so invalid states get caught at the database layer instead of silently
corrupting data.

**If asked "have you deployed this anywhere?"**
Be honest if you haven't, that's normal for a portfolio project. You
can say what you'd use: the backend on a service like Render or
Railway, the frontend on Vercel or Netlify, and MongoDB Atlas for the
database, the same stack you've already listed as skills on your
resume (Vercel, Render).
