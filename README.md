# CareQuest

CareQuest is a full-stack self-care and wellness web app designed to help users build healthier daily routines.

It combines mood tracking, journaling, habits, goals, tasks, and personal insights in one calm and friendly experience.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Database Setup](#database-setup)
- [API Endpoints](#api-endpoints)
- [Deployment Notes](#deployment-notes)
- [Security Notes](#security-notes)
- [Team Workflow](#team-workflow)

## Overview

CareQuest helps users stay consistent with personal wellness through:

- Daily mood logging
- Reflection journaling
- Habit streak tracking
- Goal progress tracking
- Task management
- Weekly and monthly summary insights

The app includes:

- Frontend pages (HTML, CSS, JavaScript)
- A PHP backend API
- MySQL persistence for user and activity data

## Features

### Authentication and Profiles

- Sign up and log in
- Session-based authentication
- Profile updates (display name, avatar, bio)
- Guest mode for quick exploration

### Wellness Modules

- Tasks: create, complete, and delete tasks
- Mood tracker: log mood and optional note
- Journal: create and review entries
- Habits: mark daily habits and maintain streaks
- Goals: create goals, set categories/deadlines, update progress
- Insights: activity summaries and trend data

### UX Details

- Calm visual theme with animated landing section
- Separate pages for each wellness area
- Client-side session helpers and API abstraction

## Tech Stack

- Frontend: HTML5, CSS3, Vanilla JavaScript
- Backend: PHP 8+
- Database: MySQL (InnoDB, utf8mb4)
- Hosting target: InfinityFree-compatible backend + static frontend hosting

## Project Structure

```text
SELF_CARE_PROJECT/
├─ assets/
│  ├─ fonts/
│  ├─ images/
│  └─ videos/
├─ pages/
│  ├─ dashboard.html
│  ├─ goals.html
│  ├─ habits.html
│  ├─ insights.html
│  ├─ journal.html
│  ├─ login.html
│  ├─ mood.html
│  ├─ profile.html
│  ├─ relax.html
│  ├─ signup.html
│  └─ tasks.html
├─ scripts/
│  ├─ app.js
│  ├─ auth.js
│  ├─ deploy-config.js
│  ├─ guest.js
│  └─ relax.js
├─ src/
│  ├─ config.php
│  ├─ db.php
│  ├─ helpers.php
│  └─ routes.php
├─ styles/
│  └─ *.css
├─ index.html
├─ index.php
├─ schema.mysql.sql
└─ README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/louuuka/SELF_CARE_PROJECT.git
cd SELF_CARE_PROJECT
```

### 2. Configure backend

Edit `src/config.php` with your database credentials and allowed origins.

### 3. Create database tables

Import `schema.mysql.sql` into your MySQL database.

### 4. Run locally with PHP built-in server

Use `index.php` as the router so API routes like `/auth/login` work:

```bash
php -S localhost:3001 index.php
```

Then open:

```text
http://localhost:3001
```

## Database Setup

Run the schema file:

```sql
SOURCE schema.mysql.sql;
```

Main tables:

- `users`
- `sessions`
- `tasks`
- `moods`
- `journal_entries`
- `habits`
- `goals`

## API Endpoints

### Health

- `GET /health`
- `GET /health?db=1`

### Auth

- `POST /auth/signup`
- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/me`
- `PATCH /auth/me`
- `POST /auth/clear-data`

### Tasks

- `GET /tasks`
- `POST /tasks`
- `PATCH /tasks/:id`
- `DELETE /tasks/:id`

### Moods

- `GET /moods?limit=7`
- `POST /moods`

### Journal

- `GET /journal?limit=10`
- `POST /journal`

### Habits

- `GET /habits`
- `POST /habits/:id/log`
- `DELETE /habits/:id/log`

### Goals

- `GET /goals`
- `POST /goals`
- `PATCH /goals/:id`
- `DELETE /goals/:id`

### Summaries

- `GET /dashboard/summary`
- `GET /insights/summary`

## Deployment Notes

- Frontend and backend can run on one domain or split hosts.
- `scripts/deploy-config.js` controls API base URL used by frontend scripts.
- If deploying frontend and backend on different domains, set `API_BASE` to your backend base URL.

## Security Notes

Current `src/config.php` stores database credentials directly in source.

For production hardening, recommended next steps:

- Move credentials to environment variables or server-protected config
- Restrict CORS origins to trusted domains only
- Rotate database password before production release

## Team Workflow

Suggested branch flow:

1. Create feature branch from `main`
2. Open pull request into `main`
3. Review and test changes
4. Merge after approval

---

Built with care for healthy routines and small daily progress.
