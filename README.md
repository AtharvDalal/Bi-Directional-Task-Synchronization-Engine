# Bi-Directional Task Synchronization Engine

A TypeScript-based task synchronization system that maintains bi-directional sync between a local database and Todoist using webhooks and polling strategies.

## Overview

This application provides real-time synchronization of tasks between a PostgreSQL database and Todoist. It handles create, update, and delete operations in both directions while managing conflicts and ensuring data consistency.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Sync Engine Architecture                     │
└─────────────────────────────────────────────────────────────────┘

    ┌──────────────┐                           ┌──────────────┐
    │   Todoist    │◄─────── Webhooks ────────►│  Express.js  │
    │   Platform   │                           │    Server    │
    └──────┬───────┘                           └──────┬───────┘
           │                                          │
           │ REST API                                 │
           │                                          │
    ┌──────▼───────┐                           ┌──────▼───────┐
    │   Todoist    │                           │     Task     │
    │   Service    │◄────── Sync Logic ───────►│  Controller  │
    └──────┬───────┘                           └──────┬───────┘
           │                                          │
           │                                          │
           └───────────► Prisma ORM ◄────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   PostgreSQL     │
                    │    Database      │
                    └──────────────────┘

Flow:
1. Local changes → API → Update local DB → Push to Todoist
2. Todoist changes → Webhook → Update local DB
3. Periodic sync → Pull from Todoist → Update local DB
4. Conflict detection → Last-write-wins strategy
```

## Key Features

- **Bi-directional Synchronization**: Changes in either system are reflected in the other
- **Webhook Integration**: Real-time updates from Todoist via webhooks
- **Conflict Resolution**: Automatic conflict detection and resolution using last-write-wins strategy
- **Sync Status Tracking**: Monitor sync status for each task (PENDING, SYNCED, FAILED, CONFLICT)
- **Idempotent Operations**: Duplicate event handling prevention
- **RESTful API**: Complete CRUD operations for task management

## Technology Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL
- **ORM**: Prisma
- **External Integration**: Todoist REST API v2
- **HTTP Client**: Axios

## Database Schema

```prisma
Task {
  id                  String
  title               String
  description         String?
  completed           Boolean
  externalTaskId      String?
  lastSyncedAt        DateTime?
  lastLocalUpdateAt   DateTime
  lastExternalUpdateAt DateTime?
  syncStatus          SyncStatus
  createdAt           DateTime
  updatedAt           DateTime
}

SyncStatus: PENDING | SYNCED | FAILED | CONFLICT
```

## API Endpoints

### Tasks
- `POST /api/v1/tasks` - Create a new task
- `GET /api/v1/tasks` - Get all tasks
- `GET /api/v1/tasks/:id` - Get task by ID
- `PUT /api/v1/tasks/:id` - Update task
- `DELETE /api/v1/tasks/:id` - Delete task

### Synchronization
- `POST /api/v1/sync/from-todoist` - Trigger sync from Todoist
- `POST /api/v1/sync/to-todoist` - Push local changes to Todoist
- `GET /api/v1/sync/status` - Get sync status for all tasks

### Webhooks
- `POST /api/v1/webhooks/todoist` - Todoist webhook endpoint

### OAuth
- `GET /api/v1/oauth/authorize` - Start OAuth flow
- `GET /api/v1/oauth/callback` - OAuth callback handler

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL database
- Todoist account and API token

### Installation

1. Clone the repository
```bash
git clone https://github.com/AtharvDalal/Bi-Directional-Task-Synchronization-Engine.git
cd Bi-Directional-Task-Synchronization-Engine
```

2. Install dependencies
```bash
npm install
```

3. Set up environment variables
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```
DATABASE_URL=postgresql://user:password@localhost:5432/taskdb
TODOIST_API_TOKEN=your_todoist_api_token
TODOIST_CLIENT_ID=your_client_id
TODOIST_CLIENT_SECRET=your_client_secret
PORT=3000
```

4. Run database migrations
```bash
npx prisma migrate dev
```

5. Start the server
```bash
npm run dev
```

The server will start on `http://localhost:3000`

## Running in Production

```bash
npm run build
npm start
```

## Sync Behavior

### Local to Todoist
When a task is created or updated locally:
1. Task is saved to the local database
2. Task is pushed to Todoist via REST API
3. Todoist task ID is stored in `externalTaskId`
4. Sync status is updated to `SYNCED`

### Todoist to Local
When a task is changed in Todoist:
1. Webhook notification is received
2. Task is fetched from Todoist
3. Local database is updated
4. Timestamps are compared to detect conflicts

### Conflict Resolution
- Compares `lastLocalUpdateAt` and `lastExternalUpdateAt`
- Last-write-wins strategy
- Conflicts are logged with `CONFLICT` status

## Project Structure

```
src/
├── api/v1/
│   ├── controllers/      # Request handlers
│   ├── routes/          # API route definitions
│   └── utils/           # Route utilities
├── common/
│   ├── errors/          # Error handling
│   ├── middlewares/     # Express middlewares
│   └── utils/           # Common utilities
├── integrations/
│   └── todoist/         # Todoist API integration
├── services/            # Business logic
│   ├── sync.service.ts  # Synchronization logic
│   └── task.service.ts  # Task operations
├── utils/               # Utility functions
└── index.ts            # Application entry point
```

## Development

Run in development mode with hot reload:
```bash
npm run dev
```

Build TypeScript:
```bash
npm run build
```

## Error Handling

The application includes comprehensive error handling:
- Global error middleware
- Async error wrapper for route handlers
- Sync failure tracking with retry capability
- Webhook validation


