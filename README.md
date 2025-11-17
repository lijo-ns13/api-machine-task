# Website Analytics API

A scalable backend API for collecting and analyzing website analytics events. This system allows clients to track detailed analytics events such as clicks, website visits, referrer data, and device metrics with high performance and reliability.

## Features

### ✅ API Key Management
- **POST /api/auth/register** - Register a new website/app and generate an API key
- **POST /api/auth/api-key** - Retrieve API key information for a registered app
- **POST /api/auth/revoke** - Revoke an API key to prevent further use
- **POST /api/auth/regenerate** - Regenerate API key for an app
- Google OAuth integration for secure onboarding
- API key expiration handling

### ✅ Event Data Collection
- **POST /api/analytics/collect** - Submit analytics events from websites or mobile apps
- API key authentication via headers
- Automatic user agent parsing
- Support for custom metadata
- High-volume event ingestion with data integrity

### ✅ Analytics & Reporting
- **GET /api/analytics/event-summary** - Get analytics summary for specific event types
  - Time-based filtering (startDate, endDate)
  - App-based filtering
  - Event counts and unique user metrics
  - Device breakdown (mobile/desktop)
- **GET /api/analytics/user-stats** - Get user-based statistics
  - Total events per user
  - Device details
  - Recent events
  - IP address tracking
- Redis caching for improved performance

### ✅ Additional Features
- Rate limiting to prevent abuse
- Comprehensive API documentation (Swagger/OpenAPI)
- Docker containerization
- PostgreSQL database for scalable data storage
- Redis for caching
- Logging and monitoring
- Health check endpoint
- Comprehensive test coverage

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL 15
- **Cache**: Redis 7
- **Authentication**: Google OAuth 2.0
- **Documentation**: Swagger/OpenAPI
- **Testing**: Jest + Supertest
- **Containerization**: Docker & Docker Compose

## Prerequisites

- Node.js 18 or higher
- PostgreSQL 15 or higher
- Redis 7 or higher
- Docker and Docker Compose (for containerized deployment)
- Google OAuth credentials (for authentication)

## Installation

> **Quick Start**: For a faster setup, see [QUICKSTART.md](QUICKSTART.md)

### Local Development

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd machine-task
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and configure:
   - Database credentials
   - Redis connection
   - Google OAuth credentials
   - JWT secret
   - Other configuration options

4. **Set up the database**
   ```bash
   # Make sure PostgreSQL is running
   npm run migrate
   ```

5. **Start Redis**
   ```bash
   # Make sure Redis is running on localhost:6379
   redis-server
   ```

6. **Verify setup (optional)**
   ```bash
   npm run verify
   ```

7. **Start the development server**
   ```bash
   npm run dev
   ```

   The API will be available at `http://localhost:3000`
   API Documentation: `http://localhost:3000/api-docs`

### Docker Deployment

1. **Build and run with Docker Compose**
   ```bash
   docker-compose up -d
   ```

2. **Run database migrations**
   ```bash
   docker-compose exec app npm run migrate
   ```

3. **Access the application**
   - API: `http://localhost:3000`
   - API Docs: `http://localhost:3000/api-docs`
   - Health Check: `http://localhost:3000/health`

## API Documentation

### Authentication

All analytics endpoints require API key authentication. Include the API key in the request header:

```
X-API-Key: ak_live_<your-api-key>
```

Or use the Authorization header:

```
Authorization: Bearer ak_live_<your-api-key>
```

### Endpoints

#### 1. Register App
```http
POST /api/auth/register
Content-Type: application/json

{
  "idToken": "google-id-token",
  "appName": "My Website",
  "domain": "example.com"
}
```

**Response:**
```json
{
  "message": "App registered successfully",
  "app": {
    "id": "uuid",
    "name": "My Website",
    "domain": "example.com",
    "created_at": "2024-02-20T12:34:56Z"
  },
  "apiKey": "ak_live_...",
  "expiresAt": "2025-02-20T12:34:56Z"
}
```

#### 2. Collect Event
```http
POST /api/analytics/collect
X-API-Key: ak_live_<your-api-key>
Content-Type: application/json

{
  "event": "login_form_cta_click",
  "url": "https://example.com/page",
  "referrer": "https://google.com",
  "device": "mobile",
  "ipAddress": "192.168.1.1",
  "timestamp": "2024-02-20T12:34:56Z",
  "userId": "user123",
  "metadata": {
    "browser": "Chrome",
    "os": "Android",
    "screenSize": "1080x1920"
  }
}
```

#### 3. Get Event Summary
```http
GET /api/analytics/event-summary?event=login_form_cta_click&startDate=2024-02-15&endDate=2024-02-20&app_id=xyz123
X-API-Key: ak_live_<your-api-key>
```

**Response:**
```json
{
  "event": "login_form_cta_click",
  "count": 3400,
  "uniqueUsers": 1200,
  "deviceData": {
    "mobile": 2200,
    "desktop": 1200
  }
}
```

#### 4. Get User Stats
```http
GET /api/analytics/user-stats?userId=user789
X-API-Key: ak_live_<your-api-key>
```

**Response:**
```json
{
  "userId": "user789",
  "totalEvents": 150,
  "deviceDetails": {
    "browser": "Chrome",
    "os": "Android"
  },
  "ipAddress": "192.168.1.1",
  "lastEventTime": "2024-02-20T12:34:56Z",
  "recentEvents": [...]
}
```

For complete API documentation, visit `/api-docs` when the server is running.

## Testing

Run tests:
```bash
npm test
```

Run tests with coverage:
```bash
npm test -- --coverage
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Project Structure

```
machine-task/
├── src/
│   ├── config/
│   │   ├── database.js      # PostgreSQL connection
│   │   ├── redis.js         # Redis connection
│   │   └── logger.js        # Winston logger
│   ├── controllers/
│   │   ├── authController.js
│   │   └── analyticsController.js
│   ├── database/
│   │   ├── schema.sql       # Database schema
│   │   └── migrate.js       # Migration script
│   ├── middleware/
│   │   ├── auth.js          # API key authentication
│   │   └── rateLimiter.js   # Rate limiting
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── analyticsRoutes.js
│   ├── utils/
│   │   ├── googleAuth.js
│   │   ├── apiKeyGenerator.js
│   │   └── userAgentParser.js
│   ├── tests/
│   │   ├── auth.test.js
│   │   └── analytics.test.js
│   └── server.js            # Express app entry point
├── logs/                    # Application logs
├── docker-compose.yml
├── Dockerfile
├── jest.config.js
├── package.json
└── README.md
```

## Database Schema

### Apps Table
- Stores registered applications/websites
- Links to Google user accounts

### API Keys Table
- Stores hashed API keys
- Tracks expiration and revocation

### Events Table
- Stores all analytics events
- Indexed for efficient queries
- Supports JSON metadata

## Rate Limiting

- **Event Collection**: 1000 requests per 15 minutes per IP
- **Analytics Endpoints**: 100 requests per 15 minutes per IP
- **Auth Endpoints**: 20 requests per 15 minutes per IP

## Caching Strategy

- Event summaries are cached for 5 minutes
- User statistics are cached for 5 minutes
- Cache is automatically invalidated when new events are collected

## Deployment

### Environment Variables for Production

Ensure these are set in your production environment:

```env
NODE_ENV=production
PORT=3000
DB_HOST=your-db-host
DB_NAME=analytics_db
DB_USER=your-db-user
DB_PASSWORD=your-db-password
REDIS_HOST=your-redis-host
REDIS_PORT=6379
JWT_SECRET=your-secure-secret
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

### Deployment Platforms

The application can be deployed on:
- **Render**: Connect your GitHub repo and set environment variables
- **Railway**: Deploy using Docker or directly
- **AWS**: Use ECS, EKS, or EC2 with Docker
- **Heroku**: Use Heroku Postgres and Redis add-ons

### Deployment URL

**Live Application**: [Your Deployment URL Here]

## Challenges Faced & Solutions

### Challenge 1: High-Volume Event Ingestion
**Solution**: Implemented efficient database indexing, connection pooling, and async processing to handle large volumes of events without blocking.

### Challenge 2: API Key Security
**Solution**: API keys are hashed using bcrypt before storage. Only the key prefix is stored for identification, and keys are only shown once during registration.

### Challenge 3: Query Performance
**Solution**: 
- Created strategic database indexes on frequently queried columns
- Implemented Redis caching for frequently accessed analytics data
- Optimized SQL queries with proper joins and aggregations

### Challenge 4: Scalability
**Solution**: 
- Containerized application with Docker for easy scaling
- Used connection pooling for database connections
- Implemented caching layer to reduce database load
- Designed schema with proper indexing for efficient queries

### Challenge 5: Rate Limiting
**Solution**: Implemented different rate limits for different endpoint types using express-rate-limit, protecting the API from abuse while allowing legitimate high-volume usage.

## Future Enhancements

- [ ] Real-time analytics dashboard
- [ ] Webhook support for event notifications
- [ ] Advanced filtering and segmentation
- [ ] Export functionality (CSV, JSON)
- [ ] GraphQL API option
- [ ] Multi-region deployment support
- [ ] Event replay functionality
- [ ] Custom event schemas
- [ ] A/B testing integration
- [ ] Machine learning insights

## Checklist to Validate Task Completion

- ✅ **API Key Management** - Implemented API registration, authentication, and expiration handling
- ✅ **Event Collection API** - Endpoint for recording analytics events with authentication
- ✅ **Analytics Endpoints** - Queries optimized for different aggregation views
- ✅ **Testing** - Unit and integration tests covering all scenarios
- ✅ **Rate Limiting** - Prevents excessive data submission and retrieval
- ✅ **Containerization & Deployment** - Dockerized and ready for deployment
- ✅ **Caching** - Redis caching integration to improve API performance
- ✅ **Documentation** - API docs with clear endpoint details (Swagger/OpenAPI)

## License

MIT

## Support

For issues and questions, please open an issue in the GitHub repository.

