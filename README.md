# FixDesk

A job tracker for phone and laptop repair shops, built with MongoDB, Express, React, Node.js and TypeScript.

This is a personal demo project. The shop, people and prices are made up.

## What it does

- **Customers** request a repair, get a tracking code and check progress without an account.
- **Staff** see open and overdue jobs, search and filter the job list, add notes and move jobs from New to In progress, Ready and Collected.
- **Owners** also see revenue and set prices. Technicians can't.

## Run it locally

You need Node.js 22 or later. MongoDB doesn't need to be installed: the first start downloads a temporary copy (about 900 MB), and data resets each time the server restarts.

```
cd server
npm install
npm run dev
```

In a second terminal:

```
cd client
npm install
npm run dev
```

Open http://localhost:5173 and choose "Try the demo".

## Test it

```
npm test
```

The tests call the real API against a real MongoDB. They cover sign in, roles, private data on the tracking page, status changes, two people editing the same job, search and paging.

## How it works

| Folder | Contents |
|---|---|
| `server/src/app.ts` | Routes and input checks |
| `server/src/jobs.ts` | Job rules and dashboard figures |
| `server/src/auth.ts` | Sessions and roles |
| `server/src/seed.ts` | Sample data |
| `client/src/pages` | Screens |

Some decisions worth knowing:

- **Sessions** are signed tokens in an HttpOnly cookie, so page scripts can't read them.
- **Status changes** only apply if the job is still in the status the user saw. If a colleague moved it first, the user is told instead of overwriting the change.
- **Tracking pages** return only the device, status and dates, never contact details, notes or prices.
- **Revenue** is left out of the API response for technicians, not just hidden on screen.

## Host it

Set the variables in `.env.example`, then run `npm run build` and `npm start`. Express serves both the API and the built client, so it deploys as one service.
