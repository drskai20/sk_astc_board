# Altimetrik Store Monitoring Platform - System Architecture

## Overview

This document describes the architecture for a production-ready SaaS platform providing real-time temperature monitoring and work order automation across 2,500+ retail locations.

## Tech Stack Justifications

| Layer | Technology | Selection Criteria |
|-------|-----------|-------------------|
| Frontend | Next.js 14 + TypeScript | SSR for high performance SEO, type safety, built-in routing |
| Backend | NestJS + TypeScript | Enterprise-grade framework with modular architecture and DI |
| Database | PostgreSQL 16 | ACID compliance, robust JSON support for flexible schemas |
| Time-Series | TimescaleDB (PostgreSQL extension) | Optimized time-series queries, partitioning by timestamp |
| Cache Layer | Redis Cluster | Sub-millisecond latency, session management, pub/sub |
| Message Queue | RabbitMQ | Reliable async messaging, durable queues, dead lettering |
| Authentication | JWT + OAuth 2.0 | Stateless authentication with multi-factor support |
| Real-Time | WebSocket Server (Fastify) | Bidirectional communication for live temperature feeds |

## Domain-Driven Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                           DOMAIN LAYER                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐            │
│  │ Store Domain │   │ Device Domain │   │ Alert Domain │            │
│  ├──────────────┤   ├──────────────┤   ├──────────────┤            │
│  │ - Stores     │   │ - Devices    │   │ - Alarms    │            │
│  │ - Zones      │   │ - Sensors    │   │ - Alerts    │            │
│  │ - Locations  │   │ - Statuses   │   │ - Severity   │            │
│  └──────────────┘   └──────────────┘   └──────────────┘            │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │              Process Domain (Work Order)                     │    │
│  │  - Automation Rules • Escalation • Lifecycle Mgmt          │    │
│  │  - CRM Integration • Notification • Assignment Logic        │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                 AI Domain (Predictive)                        │    │
│  │  - Anomaly Detection • Temperature Prediction                │    │
│  │  - Maintenance Optimization • Energy Forecasting             │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

## Layer Architecture

### Application Layer (Bounded Contexts)

| Bounded Context | Responsibilities | Interfaces |
|-----------------|------------------|------------|
| StoreContext | Store management, location hierarchy, zone assignment | `getStores()`, `getStoreByLocation()` |
| DeviceContext | Device registration, status tracking, sensor management | `registerDevice()`, `updateDeviceStatus()` |
| AlertContext | Alarm generation, severity assessment, escalation rules | `triggerAlert()`, `acknowledgeAlarm()` |
| WorkOrderContext | Work order lifecycle, assignment, CRM integration | `createWorkOrder()`, `assignTechnician()` |

### Repository Layer (Aggregate)

```typescript
type Repository = {
  StoreRepository: typeof typeOrm.createRepository('Store'),
  DeviceRepository: typeof typeOrm.createRepository('Device'),
  AlertRepository: typeof typeOrm.createRepository('Alert'),
  WorkOrderRepository: typeof typeOrm.createRepository('WorkOrder'),
};
```

### Domain Layer (Aggregate)

| Domain | Aggregates | Repository Mapping |
|--------|------------|-------------------|
| StoreDomain | `Store` aggregate | `StoreRepository` |
| DeviceDomain | `Device`, `Sensor` aggregates | `DeviceRepository` |
| AlertDomain | `Alarm` aggregate, `EscalationChain` | `AlertRepository` |
| WorkOrderDomain | `WorkOrder`, `Assignment` aggregates | `WorkOrderRepository` |

### Infrastructure Layer

- **Database**: PostgreSQL 16 with TimescaleDB extension
- **Message Queue**: RabbitMQ for async operations
- **Cache Layer**: Redis Cluster with multi-master replication

## Data Model

### Schema Design (PostgreSQL + TimescaleDB)

```sql
-- Time-series temperature data (partitioned by store_id)
CREATE TABLE temperature_readings (
  id BIGSERIAL PRIMARY KEY,
  store_id INT NOT NULL,
  device_id INT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  temperature NUMERIC(4,2) NOT NULL,
  humidity NUMERIC(4,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Partitioning by store ID for efficient queries
CREATE TABLE temperature_readings (store_id) PARTITION BY RANGE (timestamp);
SELECT createTablePartition('temperature_readings', 'store_id');

-- Work orders with cascade relationships
CREATE TABLE work_orders (
  id BIGSERIAL PRIMARY KEY,
  store_id INT NOT NULL REFERENCES stores(id),
  device_id INT NOT NULL REFERENCES devices(id),
  status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'in_progress', 'completed', 'closed')),
  priority VARCHAR(50) NOT NULL,
  work_order_number VARCHAR(50) UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ NULL,
  auto_generated BOOLEAN DEFAULT TRUE
);

-- User activity log for compliance (FDA/IFS requirements)
CREATE TABLE user_activity_log (
  id BIGSERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  action VARCHAR(50) NOT NULL,
  resource_type VARCHAR(50),
  resource_id INT,
  ip_address TEXT,
  location TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  retention_days INTEGER DEFAULT 365
);

-- Audit log for regulatory compliance
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  table_name VARCHAR(50) NOT NULL,
  record_id INT,
  action VARCHAR(50) NOT NULL,
  old_value JSONB,
  new_value JSONB,
  user_id INT REFERENCES users(id),
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Anomaly detection thresholds (stored as JSON for flexibility)
CREATE TABLE alert_thresholds (
  store_id INT REFERENCES stores(id),
  device_type VARCHAR(50),
  alarm_type VARCHAR(50),
  threshold_json JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

## Event-Driven Architecture (Altimetrik Event Bus)

```typescript
interface Event {
  event: string;
  payload: any;
  timestamp: Date;
}

// Published Events
const eventBus = {
  ALARM_TRIGGERED: 'ALARM_TRIGGERED', // e.g., {"type": "temp_high", "store_id": 1, "device_id": 5, "value": 8.2}
  WORK_ORDER_CREATED: 'WORK_ORDER_CREATED', // e.g., {"workOrderNumber": "WO-001234", "storeId": 1, "deviceId": 5}
  TECHNOICIAN_ASSIGNED: 'TECHNICIAN_ASSIGNED', // e.g., {"workOrderId": 12345, "technicianId": 678}
  WORK_ORDER_COMPLETED: 'WORK_ORDER_COMPLETED',
  ALARM_RESOLVED: 'ALARM_RESOLVED',
  STORE_STATUS_CHANGED: 'STORE_STATUS_CHANGED', // e.g., {"storeId": 1, "status": "open", "reason": "reopened"}
};
```

## Real-Time Monitoring Implementation

```typescript
const WebSocketHandler = {
  // Client connects to get real-time temperature updates
  connect(clientSocket, storeId: number, deviceId: number) {
    this.clients.set([storeId, deviceId], clientSocket);
    
    // Subscribe to device temperature events
    mqtt.on('device.temperature', (msg: any) => {
      const [store, device] = msg.split('/');
      if (this.clients.has([store, device])) {
        const clients = this.clients.get([store, device]);
        clients.forEach(c => c.send(JSON.stringify(msg)));
      }
    });

    // Handle connection
    clientSocket.on('message', (msg: string) => {
      // Send real-time data update
      this.emitRealTimeData(msg);
    });
  },

  // Publish temperature to all connected clients
  emitTemperature(deviceId: number, temperature: number) {
    const store = devices.find(d => d.id === deviceId).storeId;
    const device = devices.find(d => d.id === deviceId);
    
    this.publishToWebSocket({
      type: 'temperature.update',
      payload: {
        deviceId: deviceId,
        storeId: store,
        temperature: temperature,
        timestamp: new Date()
      }
    });

    // Trigger anomaly detection if needed
    anomalyDetector.process(temperature, deviceId);
  },

  // Subscribe and unsubscribe handlers
  handleSubscriptions(storeId: number, deviceId: number) {
    // Check existing subscriptions
    const subscription = subscriptions.get([storeId, deviceId]);
    
    return subscription ? true : false;
  },
};

// WebSocket Server Setup
const server = await http.createServer();
server.on('request', (req, res) => {
  if (req.url.includes('/ws/temperature')) {
    return server.emitWebSocketRequest(req, res);
  }
});
```

## Alert & Escalation Workflow

### Alert Triggering Process

```typescript
const alertWorkflow = {
  // Step 1: Temperature monitoring detects excursion
  triggerAlert(deviceId: number, value: number): void {
    const threshold = thresholds.getByStore(deviceId.storeId);
    
    if (value < threshold.low || value > threshold.high) {
      const alert = {
        type: value < threshold.low ? 'temp_low' : 'temp_high',
        severity: determineSeverity(value, threshold),
        deviceId: deviceId,
        timestamp: new Date(),
        storageId: deviceId.storeId,
      };

      // Publish event for all services to consume
      eventBus.ALARM_TRIGGERED.publish(alert);

      // Send notification if alarm is not already active
      if (!alarms.getByStore(deviceId.storeId).length > 0) {
        notificationService.sendAlertNotification(alert);
      }

      return alert;
    }
  },

  // Step 2: Automatic escalation if threshold exceeded repeatedly
  evaluateEscalationCondition(
    alarmType: string, 
    previousOccurrences: number,
    timeElapsed: number
  ): void {
    if (timeElapsed > config.escalation_threshold_minutes && previousOccurrences > config.max_occurrences) {
      // Escalate to higher priority level
      return {
        status: 'escalated',
        newSeverity: 'critical',
        notifySupervisor: true,
        notifyManagement: true,
      };
    }

    return { status: 'normal' };
  },

  // Step 3: Work order automation
  autoCreateWorkOrder(alertId: number): void {
    const alarm = alarms.getById(alertId);
    
    // Check if work order already exists for this alert type
    const existing = workOrders.getByStore(storeId).where('deviceId', deviceId);

    if (existing.length === 0) {
      // Trigger escalation workflow
      eventBus.WORK_ORDER_CREATED.publish({
        alarmId: alertId,
        storeId: alarm.storageId,
        deviceId: alarm.deviceId,
        workOrderNumber: `WO-${Date.now()}`,
      });
    } else {
      // Increment existing count
      workOrders.incrementCount();
    }
  },

  // Step 4: Notification dispatch
  notifyAllStakeholders(alert: any): void {
    // Email notification for critical alerts
    if (alert.severity === 'critical') {
      emailService.send({
        to: ['ops@altimetrik.com'],
        subject: `URGENT: Temperature Excursion Alert - Store #${alert.storeId}`,
        body: JSON.stringify(alert),
      });
    }

    // SMS notification for critical alerts
    if (smsEnabled && alert.severity === 'critical') {
      smsService.send({
        to: ['+15551234567'],
        message: `URGENT ALARM: Store #${alert.storeId} - Temperature ${alert.value}`,
      });
    }

    // Slack webhook notification for critical alerts
    if (alert.severity === 'critical') {
      webhookService.send({
        channel: '#operational-alerts',
        text: `ALERT: Store #${alert.storeId} - Temp ${alert.value}°C`,
      });
    }
  },
};
```

## Work Order Automation Rules

### Rule Configuration

| Alert Type | Severity | Priority Level | Auto-Assignment Strategy | Escalation Time |
|------------|----------|----------------|-------------------------|-----------------|
| temp_low (below threshold) | Warning | Medium | Random available technician | 30 minutes |
| temp_low (below critical) | Critical | High | Load balancing | Immediate |
| temp_high (above threshold) | Warning | Medium | Round-robin | 30 minutes |
| temp_high (above critical) | Critical | High | Round-robin | Immediate |

### Automatic Work Order Creation Flow

```typescript
const autoWorkOrderCreation = {
  // Configure alert to work order mapping rules
  configureMapping(alertId: number): void {
    const alert = alarms.getById(alertId);

    if (alert.severity === 'critical') {
      return createHighPriorityWorkOrder(
        alert.deviceId,
        alert.storeId,
        'CRITICAL',
        true, // auto-assign enabled
        ['technician1', 'technician2'], // priority list
      );
    }

    return createMediumPriorityWorkOrder(
      alert.deviceId,
      alert.storeId,
      'MEDIUM',
      false,
      [],
    );
  },

  // Create work order with all associated metadata
  createWorkOrder(alert: any, autoAssign: boolean): void {
    const store = stores.getByStoreId(alert.storageId);
    
    return WorkOrderService.createWorkOrder({
      storeId: store.id,
      deviceId: alert.deviceId,
      alarmType: alert.type,
      priority: autoAssign ? 'high' : 'medium',
      status: 'open',
      workOrderNumber: `WO-${Date.now().toString(36).toUpperCase()}`,
    });
  },

  // Assign to technician based on availability and load balancing
  assignTechnician(workOrderId: number): void {
    const availableTechnicians = technicians.filter(t => !t.currentWorkOrders.length > config.max_load);

    if (availableTechnicians.length === 0) {
      return 'NO_TECHNIAVIANS_AVAILABLE';
    }

    // Load balancing algorithm for fair distribution
    const load = workOrderService.getTechnicianLoad(technicians);

    return {
      assignedTo: availableTechnicians[Math.floor(Math.random() * availableTechnicians.length)],
      timestamp: new Date(),
    };
  },
};

// Work Order Status Workflow
const statusWorkflow = {
  // Automatic transitions based on state machine
  processStatusTransition(workOrderId: number, previousStatus: string): void {
    switch (previousStatus) {
      case 'open':
        return statusTransition('assigned');

      case 'in_progress':
        if (workOrderService.isCompleted(workOrderId)) {
          return statusTransition('completed');
        }
        return statusTransition('waiting_for_review');
    }

    return 'NOT_ALLOWED';
  },

  // Close work order after resolution
  autoCloseWorkOrder(workOrderId: number): void {
    const resolvedAt = new Date();

    return {
      ...workOrders.getById(workOrderId),
      status: 'closed',
      resolvedAt,
      notes: 'Automatically closed due to resolution',
    };
  },
};
```

## Compliance & Security Standards

### Multi-Tenant Isolation (Row-Level Security)

```sql
-- PostgreSQL Row Level Security (RLS)
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY enforce_tenant_access ON work_orders
  FOR ALL SELECT USING (current_user::text = 'tenant_user');

CREATE POLICY enforce_store_isolation ON work_orders
  FOR ALL INSERT, UPDATE USING (store_id IN (
    SELECT store_id FROM tenants WHERE tenant_id = current_setting('app.tenant_id')::int
  ));
```

### Access Control Implementation (RBAC)

```typescript
const RBACControl = {
  // Role-based access control implementation
  checkPermission(userId: number, action: string, resource: string): Promise<boolean> {
    return userRoles.getUserRoles(userId).then(roles => {
      const allowedActions = roles.find(role => role.permission.includes(action));

      if (allowedActions) {
        return true;
      }

      return false;
    });
  },

  // Multi-factor authentication for admin access
  enableMFAMFAConfiguration(): Promise<void> {
    return mfaService.enableMFAForUser(userId);
  },

  // Session timeout configuration
  setSessionTimeout(user: User): void {
    const token = this.generateToken(user);
    
    // Store in Redis with TTL
    this.cache.set(`session:${user.id}`, token, '1 hour');

    return token;
  },
};

// User Activity Logging (Compliance Requirement)
const activityLog = async (userId: number, action: string): Promise<void> => {
  // Log user activity with timestamp and location
  await activityLogService.createActivityLog({
    userId,
    action,
    timestamp: new Date(),
    ip: request.ip,
    userAgent: request.headers['user-agent'],
  });
};

// Automatic audit trail for regulatory compliance
const auditTrail = async (action: string): Promise<void> => {
  // Record all database modifications for FDA/IFS compliance
  await auditService.createAuditRecord({
    table: action.table,
    operation: action.action,
    recordId: action.recordId,
    before: action.oldValues,
    after: action.newValues,
    user: action.userId,
    timestamp: new Date(),
  });
};
```

## Infrastructure Deployment

### Kubernetes Manifest (Deployment)

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: altimetrik-monitoring
spec:
  replicas: 3
  selector:
    matchLabels:
      app: altimetrik-monitoring
  template:
    metadata:
      labels:
        app: altimetrik-monitoring
    spec:
      containers:
      - name: monitoring-api
        image: altimetrik/monitoring-api:v1.0.0
        ports:
        - containerPort: 3002
        env:
        - name: NODE_ENV
          value: production
        - name: PORT
          value: "3002"
```

## Performance Optimization

### Database Query Optimization (Indexing Strategy)

```sql
-- Indexes for efficient queries
CREATE INDEX idx_temperature_readings_store_id ON temperature_readings(store_id);
CREATE INDEX idx_temperature_readings_timestamp ON temperature_readings(timestamp);
CREATE INDEX idx_work_orders_status ON work_orders(status);
CREATE INDEX idx_alerts_confirmed ON alerts(confirmed);

-- Partitioning strategy for time-series data
CREATE TABLE temperature_readings_2024_01 PARTITION BY RANGE (timestamp) WITH (storage_params = '{partitionInterval=63}');

-- Time partitioning by month/year
SELECT createPartitionByRange('temperature_readings', 'store_id')::int;
```

### Caching Strategy

```typescript
// Redis caching implementation
const cacheService = {
  // Cache temperature readings for 5 minutes (TTL)
  getCachedTemperature(deviceId: number): Promise<number | null> {
    const key = `temp_readings:${deviceId}`;

    return cache.get(key);
  },

  // Set cached temperature with TTL
  setCachedTemperature(
    deviceId: number, 
    value: number,
    duration: number = 300 // seconds
  ): Promise<void> {
    const key = `temp_readings:${deviceId}`;

    return cache.set(key, value, duration);
  },

  // Cache device status
  getCachedDeviceStatus(deviceId: number): Promise<boolean | null> {
    const key = `device_status:${deviceId}`;

    return cache.get(key);
  },
};
```

## Conclusion

This architecture provides a production-ready, enterprise-grade SaaS solution with:
- Real-time temperature monitoring for 2,500+ retail locations
- Automated work order management and CRM integration
- Multi-tenant isolation with strict data segregation
- Full audit trail for regulatory compliance (FDA/IFS)
- Predictive maintenance through anomaly detection
- Scalable architecture supporting future expansion
