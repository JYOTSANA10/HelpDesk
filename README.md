# Helpdesk

A MERN support desk with employee, agent, and admin roles. Employees can create and track their own tickets; agents and admins can view the queue, assign work, change status and priority, and reply in the conversation.

## Requirements

- Node.js 18+
- MongoDB running locally or a MongoDB connection string

## Start locally

1. Copy `server/.env.example` to `server/.env` and set a private `JWT_SECRET` and your MongoDB URI.
2. Install dependencies with `npm install`, `npm install --prefix server`, and `npm install --prefix client`.
3. Seed the database with `npm run seed`.
4. Start the API and client with `npm run dev`.
5. Open `http://localhost:5173`.

The API uses port 5000 by default. Set `VITE_API_URL` in `client/.env` if it is hosted elsewhere.

## Docker Compose

Run `docker compose up --build -d` to start MongoDB, the API, and the client. Open `http://localhost:8080`. The Compose stack uses its own MongoDB volume and a local development JWT secret; set `JWT_SECRET` in the shell or a root `.env` before using it beyond local development. To create the demo accounts in the Compose database, run `docker compose exec api npm run seed`.

## Seeded sign-in accounts

All accounts use the `SEED_PASSWORD` from `server/.env` (default: `DeskDemo2026!`).

| Role | Email |
| --- | --- |
| Admin | `admin@supportdesk.test` |
| Agent | `agent@supportdesk.test` |
| Employee | `employee1@supportdesk.test` |
| Employee | `employee2@supportdesk.test` |

The seed command upserts these four users and adds three sample tickets only when the ticket collection is empty. It preserves existing tickets on later runs.
