# AgentLock 2.0 — Backend Setup Guide

This guide describes how to run the current FastAPI gateway locally on Windows. It is based on the repository structure and configuration inspected for the December 4, 2026 handoff.

## 1. Prerequisites

- Git
- Docker Desktop, running
- Python installed and available as `python`
- A terminal such as Windows CMD or PowerShell

## 2. Clone the repository

From a directory where you want the project:

```cmd
git clone https://github.com/syedfaizanwo-cloud/woxensproject.git
cd woxensproject\gateway
```

The backend is in the repository's `gateway` directory.

## 3. Configure the environment

Create your private local environment file:

```cmd
copy .env.example .env
```

Edit `.env` and set a local development password. The same password must appear in both `POSTGRES_PASSWORD` and the password portion of `DATABASE_URL`.

Example for a fresh local development environment only:

```env
APP_NAME=AgentLock
APP_ENV=development
DEBUG=true

POSTGRES_PASSWORD=choose_a_local_dev_password
DATABASE_URL=postgresql+psycopg://agentlock:choose_a_local_dev_password@localhost:5432/agentlock

REDIS_URL=redis://localhost:6379/0
OPA_URL=http://localhost:8181

RISK_BLOCK_THRESHOLD=0.75
RISK_QUARANTINE_THRESHOLD=0.45
```

If the password contains URL-reserved characters, URL-encode it in `DATABASE_URL`.

**Never commit `.env` or share its contents.** Commit `.env.example` only. These are development defaults, not production secrets or production deployment instructions.

> Existing PostgreSQL volumes retain the database user's initialized password. Changing `POSTGRES_PASSWORD` in Compose does not automatically change the password inside an already initialized database. For an existing local database, keep using its current credentials unless you intentionally perform a separate database password migration. Do not delete Docker volumes to solve a credential mismatch.

## 4. Create and activate a Python virtual environment

```cmd
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

## 5. Validate and start PostgreSQL, Redis and OPA

Run these commands from the `gateway` directory:

```cmd
docker compose config --quiet
docker compose up -d
docker compose ps
```

Expected services:

- PostgreSQL 16 on `localhost:5432`
- Redis 7 on `localhost:6379`
- OPA 1.4.2 on `localhost:8181`

Wait for PostgreSQL and Redis to report healthy. OPA should report as running.

The Compose file mounts `init.sql` into the PostgreSQL container's initialization directory. Docker executes that initialization script when the database data directory is first created.

## 6. Start FastAPI

Keep Docker services running. In the activated virtual environment, from `gateway`:

```cmd
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Open these local endpoints:

- Health: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/docs`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

The health endpoint should return `{"status":"healthy"}`. Swagger/OpenAPI availability confirms that FastAPI is serving; it does not by itself prove every downstream service is healthy.

## 7. Stop services

Stop the FastAPI process with `Ctrl+C`.

To stop the Docker containers without deleting persisted data:

```cmd
docker compose stop
```

To start them again:

```cmd
docker compose start
```

Do not use `docker compose down -v` unless you intentionally want to delete the persisted database and Redis volumes.

## 8. Important current implementation boundaries

- The current gateway evaluates proposed tool requests; it does not execute the proposed tools.
- Human approval/rejection records a review result and synchronizes the quarantine queue. It does not execute the original operation. The review API returns `execution_status: NOT_EXECUTED`.
- The current `/v1/gateway/execute` request accepts `request_id`, `agent_id`, `role`, `tool_name` and `arguments`. It does not currently accept `user_request`, retrieved external context, MCP metadata or trusted authorization context.
- The current gateway's risk analyzer is called with `tool_name` and `arguments`. Do not assume the newly created AI security components are already wired into this endpoint.
- The current role values are `admin`, `developer` and `viewer`.

For the exact API contracts, read `API_INTEGRATION.md`.
