# Workboard

A project and task tracker with a Kanban board, search, project and priority filters, due dates, summary metrics, CSV export, and a JSON API.

**Stack:** JavaScript (ES modules), Node.js HTTP server, HTML, CSS. No third-party dependencies required.

## Run

Requires Node.js 20 or newer.

    npm start

Open http://127.0.0.1:3000. Tasks are stored in data/tasks.json. Set DATA_FILE to use a different location, or PORT to change the port. The server binds to localhost by default.

## Test

    npm test
    npm run check

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/tasks | List tasks; supports q, project, status, priority |
| POST | /api/tasks | Create task |
| GET | /api/tasks/:id | Get a task |
| PATCH | /api/tasks/:id | Edit a task |
| DELETE | /api/tasks/:id | Delete a task |
| GET | /api/summary | Progress and overdue counts |
| GET | /api/export.csv | Download task data |

**Implementation:** Validated JSON input, serialized writes with atomic file replacement, safe DOM rendering, responsive layout, and automated API tests.

This is designed for local use. It has no authentication and should not be exposed to the public internet without adding access controls.
