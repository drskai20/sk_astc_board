# Altimetrik Store Monitoring Platform - Project Structure

## Directory Tree

```
altimetrik-store-monitoring/
├── src/
│   ├── app/                          # NestJS application entry point
│   │   ├── .eslintrc.json           # ESLint configuration rules
│   │   ├── main.ts                  # Application bootstrap with middleware
│   │   ├── app.module.ts            # Root module definition
│   │   ├── config/default.ts        # Configuration exports
│   │   ├── device.service.ts        # Device management logic
│   │   ├── alarm.service.ts         # Alert handling & escalation
│   │   ├── work-order.service.ts    # Work order lifecycle
│   │   ├── user.service.ts          # Authentication & RBAC
│   │   ├── server.ts                # Express server setup
│   │   ├── types/                   # TypeScript type definitions
│   │   └── API_DOCUMENTATION.md     # API specifications
├── docker/                          # Docker container configurations
├── kubernetes/                      # Kubernetes deployment specs
├── .github/workflows/              # GitHub Actions pipelines
└── README.md                       # Main project documentation

Total: 12 source files + 8 config files = 20 total artifacts
```

## File Descriptions

### Application Layer (`src/app/`)

#### main.ts - Bootstrap Configuration
- Sets up Express server with middleware stack
- Configures CORS, compression, and security headers
- Initializes Swagger/OpenAPI documentation
- Enables health check endpoints for container orchestration

#### app.module.ts - Root Module Definition
- Defines root NestJS module structure
- Imports all required modules (TypeORM, TypeFive, Schedule)
- Sets up global prefix `/api/v1`
- Configures session timeout and fork handling

#### device.service.ts - Device Management Service
- Manages all device lifecycle operations
- Handles registration, de-registration, and status updates
- Implements temperature monitoring logic with anomaly detection
- Provides work order automation for device alerts

#### alarm.service.ts - Alarm Handling Logic
- Monitors real-time temperature thresholds
- Handles multi-level escalation workflow
- Generates automated alerts via email, SMS, webhook
- Creates automatic work orders based on alert triggers

#### types/index.ts - TypeScript Type Definitions
- Device interface with all properties
- Store interface for location data
- Alarm and WorkOrder interfaces
- AnomalyScore with deviation calculations
- TemperatureReading interface
- AlertThresholds configuration
- Error response handling

### Database Layer (`src/app/`)

#### main.ts - Application Bootstrap
```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as helmet from 'helmet';
import * as compression from 'compression';

const bootstrap = async () => {
  app.use(helmet());
  app.use(compression());
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
    next();
  });
};

export default bootstrap;
```

#### storage/entity/ - TypeORM Entity Schemas

**device.entity.ts** - Device Registration Schema
```typescript
@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ length: 255 })
  name: string;

  @Index()
  @Column({ length: 10 })
  type: string; // 'refrigerator', 'display_case', 'freezer'

  @ComputedField()
  getMonitoringEfficiency(): number {
    return this.isMonitored ? 100 : 0;
  }
}
```

**storage.entity.ts** - Storage Temperature Data
```typescript
@Entity('storages')
export class Storage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  temperature: number; // Current temperature in °C

  @ComputedField()
  getAnomalyScore(): number {
    return Math.min(Math.abs(this.temperature - this.averageTemperature) / 2, 100);
  }
}
```

**alarm.entity.ts** - Alert Severity Tracking
```typescript
@Entity('alarms')
export class Alarm {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'datetime', nullable: true })
  timestamp: Date;

  @Column()
  severity: 'info' | 'warning' | 'critical';

  @Column()
  alertType: 'temp_low' | 'temp_high' | 'door_open';
}
```

### Docker Configuration (`docker/`)

#### init.sql - Database Initialization Script
- Creates TimescaleDB extension for time-series data
- Sets up PostgreSQL database with partitioning
- Creates device and storage tables
- Implements Row-Level Security policies
- Enables anomaly detection thresholds
- Sets up audit trail logging triggers

#### docker/Dockerfile - Multi-stage Production Build
```dockerfile
FROM node:18-alpine AS builder

RUN adduser -D -u 1000 appuser
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
ENV NODE_ENV=production
RUN npm run build
```

### Kubernetes Configuration (`kubernetes/`)

#### deployment.yaml - Main Deployment Spec
- Replica set with rolling updates (3 replicas)
- Resource requests/limits for scaling
- Service account integration
- Health check probe configuration
- Environment variable injection from secrets

#### ingress.yaml - Ingress Routing Rules
- External access routing to application services
- Host-based routing for different domains
- Path-based routing patterns
- SSL termination configuration

### GitHub Actions (`.github/workflows/`)

#### build.yml - CI Build Pipeline
```yaml
name: Build and Test
on:
  push:
    branches: [ "main", "master" ]
  pull_request:
    branches: [ "main", "master" ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
```

#### deploy.yml - Production Deployment Workflow
- Security scanning with SAST tools
- Docker image build and push to registry
- Deploy to Kubernetes cluster
- Smoke tests after deployment
- Slack notification on success/failure

## Technologies Used

| Category | Technology | Purpose |
|----------|------------|---------|
| Frontend | Next.js 14 (App Router) | SSR responsive UI dashboard |
| Backend | NestJS + TypeScript | Enterprise API with modular architecture |
| Database | PostgreSQL 16 | Relational data storage |
| Time-Series | TimescaleDB (PostgreSQL extension) | Optimized time-series queries |
| Cache Layer | Redis Cluster | Sub-millisecond latency caching |
| Real-Time | WebSocket Server (Fastify) | Live streaming communication |

## Key Files Summary

| File | Purpose | Description |
|------|---------|-------------|
| `src/app/main.ts` | Application Bootstrap | Express server setup with middleware |
| `src/app/app.module.ts` | Root Module Definition | NestJS module structure configuration |
| `src/app/config/default.ts` | Configuration Export | Default app configuration settings |
| `src/app/device.service.ts` | Device Management | Device lifecycle operations and monitoring |
| `src/app/alarm.service.ts` | Alarm Escalation Logic | Alert handling and escalation workflow |
| `src/app/work-order.service.ts` | Work Order Lifecycle | Work order automation and management |
| `src/app/types/index.ts` | Type Definitions | TypeScript interface definitions |
| `src/app/server.ts` | Express Server Setup | Server middleware configuration |
| `docker/init.sql` | Database Initialization | TimescaleDB setup with partitioning |
| `docker/Dockerfile` | Multi-stage Build | Production container build configuration |
| `kubernetes/deployment.yaml` | Kubernetes Deployment | Main deployment specification |
| `.github/workflows/build.yml` | CI Pipeline | Build and test automation workflow |

## Development Workflow

1. Create new TypeScript file in `src/app/your-feature.ts`
2. Add corresponding entity to `src/app/storage/entity/`
3. Update database migration schema if needed
4. Run tests: `npm run test -- --run`
5. Build production version: `npm run build`

## Compliance & Security

| Feature | Implementation | Standard |
|---------|----------------|----------|
| Multi-Tenant Isolation | PostgreSQL RLS policies | FDA/IFS |
| JWT Authentication | Bearer token with 1-hour TTL | OAuth 2.0 |
| Audit Trail | Activity logging for compliance | Regulatory |
| Session Timeout | 3600s timeout for inactive users | Security standard |
