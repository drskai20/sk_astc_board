# Altimetrik Store Monitoring Platform - Installation Guide

## Overview

This guide will help you set up the Altimetrik SaaS application for development and production deployment. The platform provides real-time refrigeration monitoring across 2,500+ retail locations with AI-driven anomaly detection and automated work order management.

## Prerequisites Checklist

### System Requirements

| Component | Minimum Version | Recommended |
|-----------|-----------------|-------------|
| Node.js | v18 LTS | v18 LTS |
| npm | v9.x | v9.x |
| PostgreSQL | 16 | 16 with TimescaleDB extension |
| Redis | 7+ | 7.0 |
| Docker | 24.0+ | Latest LTS |

### Install Prerequisites

```bash
# Check Node.js version
node --version  # Should be v18.x.x

# Check npm version
npm --version   # Should be v9.x.x

# Check PostgreSQL installation
psql --version  # Should be 16.x.x
```

### Installation Steps

#### Step 1: Clone Repository

```bash
git clone https://github.com/altimetrik/store-monitoring.git
cd store-monitoring
```

#### Step 2: Install Dependencies

```bash
npm install
```

This will install all dependencies from `package.json`:
- **@nestjs/** - NestJS framework packages
- **typeorm** - Database ORM with PostgreSQL support
- **compression, helmet** - Security headers and compression
- **React, Next.js** - Frontend UI frameworks

#### Step 3: Set Up Environment Variables

```bash
# Copy environment template
cp .env.example .env.local

# Customize as needed
nano .env.local
```

Key configurations to customize:
- `JWT_SECRET` - Generate a secure random string (min 32 characters)
- `DATABASE_*` - Your database credentials
- `REDIS_URL` - Redis server connection URL
- `APP_NAME` - Application name for logs and headers

#### Step 4: Run Database Migrations

```bash
npx typeorm migration:run
```

This will create the required database tables:
- `devices` - Device registration table with serial numbers
- `storage_units` - Storage temperature monitoring data
- `work_orders` - Work order lifecycle management
- `user_activity_log` - Compliance audit trail
- `temperature_readings` - Time-series partitioned data

Verify migrations:

```bash
npx typeorm migration:show
```

#### Step 5: Start Development Server

```bash
npm run dev
```

Expected output:
```
✔ Altimetrik Store Monitoring Platform v1.0.0
🚀 Application enabled on http://localhost:3002
```

Access points:
- Frontend dashboard: `http://localhost:3000`
- API server: `http://localhost:3002/api/v1`

#### Step 6: Test Endpoints

```bash
# Health check
curl http://localhost:3002/health

# Root endpoint
curl http://localhost:3002/

# API health (requires authentication token)
curl http://localhost:3002/api/v1/health \
  -H "Authorization: Bearer test-token"
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00Z",
  "uptime": 123456.789,
  "version": "1.0.0"
}
```

## Development Workflow

### Creating New Features

#### Step 1: Create TypeScript Interface File
```typescript
// src/app/your-feature.ts
export interface YourFeature {
  id: number;
  name: string;
  type: 'info' | 'warning' | 'critical';
  createdAt: Date;
}
```

#### Step 2: Create TypeORM Entity (if needed)
```typescript
// src/app/storage/entity/your-entity.ts
import { Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('your_table')
export class YourEntity {}
```

#### Step 3: Run Tests
```bash
npm run test -- --run
```

## Production Deployment Workflow

### Option 1: Docker Desktop (Local Development)

```bash
# Build and run containers
docker-compose up --build -d

# Check services are running
docker ps

# View application logs
docker logs altimetrik_app
```

### Option 2: Kubernetes (Production)

```bash
# Apply deployment manifest
kubectl apply -f kubernetes/deployment.yaml

# Check deployment status
kubectl get pods -l app=altimetrik-monitoring

# Monitor logs
kubectl logs deployment/altimetrik-monitoring
```

### Option 3: GitHub Actions (CI/CD)

Push code to trigger automatic CI/CD pipeline.

## Common Issues & Solutions

### Issue: Connection refused to database

**Solution:**
```bash
# Check PostgreSQL service is running
sudo systemctl status postgresql

# Verify port is accessible
sudo lsof -i :5432

# Grant permissions to dev_user
sudo -u postgres psql -c "GRANT ALL ON DATABASE altimetrik_dev TO dev_user;"
```

### Issue: WebSocket connection timeout

**Solution:**
```bash
# Check Redis cache server status
redis-cli ping

# Verify port is accessible
netstat -tlnp | grep 6379
```

### Issue: JWT token validation fails

**Solution:**
```bash
# Verify environment variable is set correctly
cat .env.local | grep JWT_SECRET

# Regenerate if needed
node scripts/generate-jwt-secret.js > .env.local.JWT
```

## Quick Reference Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install all dependencies |
| `npm run dev` | Start development server |
| `npx typeorm migration:run` | Run database migrations |
| `npm run test` | Run unit tests |
| `npm run build` | Build production version |
| `npm run lint` | Run ESLint checks |

## Testing Workflow

1. Make changes to source code
2. Run unit tests: `npm test -- --run`
3. Run integration tests: `npm run test:integration`
4. Run linting: `npm run lint`
5. Build production version: `npm run build`

## Next Steps

- [ ] Configure authentication in `.env.local`
- [ ] Set up PostgreSQL database schema
- [ ] Create application users and roles
- [ ] Test temperature monitoring endpoints
- [ ] Run end-to-end tests

For complete API documentation, see [`API_DOCUMENTATION.md`](./src/app/API_DOCUMENTATION.md).

## Support

For issues or questions:
- Contact support@altimetrik.com
- See [`DEVELOPER_GUIDE.md`](./src/app/DEVELOPER_GUIDE.md) for development guidelines
- Review [`ARCHITECTURE.md`](./src/app/ARCHITECTURE.md) for system design details
