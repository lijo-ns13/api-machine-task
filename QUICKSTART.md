# Quick Start Guide

## Prerequisites
- Node.js 18+
- PostgreSQL 15+
- Redis 7+ (optional, but recommended)
- Docker & Docker Compose (for containerized setup)

## Quick Setup (5 minutes)

### Option 1: Docker (Recommended)

1. **Clone and setup**
   ```bash
   git clone <repository-url>
   cd machine-task
   ```

2. **Start services**
   ```bash
   docker-compose up -d
   ```

3. **Run migrations**
   ```bash
   docker-compose exec app npm run migrate
   ```

4. **Access the API**
   - API: http://localhost:3000
   - Docs: http://localhost:3000/api-docs
   - Health: http://localhost:3000/health

### Option 2: Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Setup environment**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials
   ```

3. **Start PostgreSQL and Redis**
   ```bash
   # PostgreSQL
   # Make sure PostgreSQL is running on localhost:5432

   # Redis
   redis-server
   ```

4. **Run migrations**
   ```bash
   npm run migrate
   ```

5. **Verify setup**
   ```bash
   npm run verify
   ```

6. **Start server**
   ```bash
   npm run dev
   ```

## First API Call

### 1. Register an App

You'll need a Google ID token. For testing, you can use Google's OAuth playground or create a test token.

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "idToken": "your-google-id-token",
    "appName": "My Test App",
    "domain": "example.com"
  }'
```

Save the `apiKey` from the response!

### 2. Collect an Event

```bash
curl -X POST http://localhost:3000/api/analytics/collect \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ak_live_<your-api-key>" \
  -d '{
    "event": "button_click",
    "url": "https://example.com/page",
    "device": "mobile",
    "userId": "user123"
  }'
```

### 3. Get Event Summary

```bash
curl "http://localhost:3000/api/analytics/event-summary?event=button_click" \
  -H "X-API-Key: ak_live_<your-api-key>"
```

## Testing

Run the test suite:
```bash
npm test
```

## Troubleshooting

### Database Connection Issues
- Ensure PostgreSQL is running
- Check database credentials in `.env`
- Verify database exists: `createdb analytics_db`

### Redis Connection Issues
- Redis is optional - the app will work without it (just no caching)
- To use Redis: `redis-server` or use Docker

### Port Already in Use
- Change `PORT` in `.env` or docker-compose.yml
- Kill process using port 3000: `lsof -ti:3000 | xargs kill`

## Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Check API documentation at `/api-docs` when server is running
- Review the code structure in `src/` directory

