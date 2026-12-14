# Altimetrik Store Monitoring Platform - API Documentation

## Base URL

`http://localhost:3002/api/v1`

## Authentication

All API endpoints require authentication except where noted. Use JWT Bearer tokens obtained from the login endpoint.

### Headers Required for Authenticated Endpoints

```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
Accept: application/json
```

---

## 1. Authentication & Authorization Endpoints

### POST /api/v1/auth/login

**Description**: Authenticate user and receive JWT access token.

**Request Body**:
```json
{
  "username": "user@example.com",
  "password": "hashed_password"
}
```

**Response**: `200 OK`
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user_id": 123,
  "role": "admin"
}
```

### GET /api/v1/auth/user

**Description**: Retrieve current user profile and role information.

**Request Headers**:
```
Authorization: Bearer <your_jwt_token>
```

**Response**: `200 OK`
```json
{
  "user": {
    "id": 123,
    "email": "user@example.com",
    "name": "John Doe",
    "role": "admin"
  }
}
```

---

## 2. Device Management Endpoints

### GET /api/v1/devices?storeId=1&type=refrigerator&status=active

**Description**: Retrieve all devices for a store with optional filters.

**Query Parameters**:
- `storeId` (optional): Filter by store ID
- `type` (optional): Filter by device type (`refrigerator`, `display_case`, `freezer`)
- `status` (optional): Filter by status (`active`, `inactive`, `maintenance`)

**Response**: `200 OK`
```json
{
  "count": 3,
  "data": [
    {
      "id": 1,
      "name": "Commercial Refrigerator #1",
      "type": "refrigerator",
      "unitType": "full",
      "storageId": 1,
      "status": "normal"
    }
  ]
}
```

### GET /api/v1/devices/:id

**Description**: Retrieve detailed device information including current status and latest readings.

**Response**: `200 OK`
```json
{
  "id": 1,
  "name": "Commercial Refrigerator #1",
  "type": "refrigerator",
  "storageId": 1,
  "status": "normal",
  "temperature": -1.5,
  "lastStatusUpdate": "2024-01-15T10:30:00Z"
}
```

### GET /api/v1/devices/:id/status

**Description**: Get current real-time status and temperature of a device.

**Response**: `200 OK`
```json
{
  "status": {
    "temperature": -1.5,
    "humidity": 65,
    "status": "normal",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

---

## 3. Temperature Monitoring Endpoints

### GET /api/v1/monitoring/temp/:deviceId/history?days=7

**Description**: Retrieve historical temperature readings for a specific device.

**Query Parameters**:
- `days` (optional): Number of days to retrieve (default: 30)

**Response**: `200 OK`
```json
{
  "deviceId": 1,
  "readings": [
    { "timestamp": "2024-01-15T10:00:00Z", "temperature": -1.5 },
    { "timestamp": "2024-01-15T11:00:00Z", "temperature": -1.6 }
  ],
  "statistics": {
    "averageTemp": -1.55,
    "maxTemp": -1.0,
    "minTemp": -2.0
  }
}
```

### GET /api/v1/monitoring/temp/current/:deviceId

**Description**: Retrieve current real-time temperature reading for a device.

**Response**: `200 OK`
```json
{
  "temperature": -1.5,
  "unit": "celsius",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### GET /api/v1/monitoring/temp/anomaly/:deviceId

**Description**: Get AI-powered anomaly detection score for device temperature.

**Response**: `200 OK`
```json
{
  "device": {
    "id": 1,
    "name": "Commercial Refrigerator #1"
  },
  "anomalyDetection": {
    "currentTemperature": -1.5,
    "baselineTemperature": -2.0,
    "deviationScore": 30.5,
    "isAnomaly": false,
    "confidenceScore": 87
  }
}
```

---

## 4. Alert Management Endpoints

### GET /api/v1/alarms

**Description**: Retrieve active or historical alarms with filtering options.

**Response**: `200 OK`
```json
{
  "alarms": [
    {
      "id": 1,
      "timestamp": "2024-01-15T10:30:00Z",
      "storageId": 1,
      "deviceId": 1,
      "severity": "critical",
      "alertType": "temp_high",
      "value": 7.5,
      "message": "Temperature exceeded threshold of 5°C"
    }
  ]
}
```

### POST /api/v1/alarms/:id/acknowledge

**Description**: Acknowledge an active alarm to indicate it has been reviewed.

**Response**: `200 OK`
```json
{
  "success": true,
  "alarmId": 1,
  "confirmed": true,
  "timestamp": "2024-01-15T11:00:00Z"
}
```

### POST /api/v1/alarms/:id/resolve

**Description**: Mark an alarm as resolved with optional resolution notes.

**Response**: `200 OK`
```json
{
  "success": true,
  "alarmId": 1,
  "resolvedAt": "2024-01-15T11:30:00Z"
}
```

---

## 5. Work Order Management Endpoints

### POST /api/v1/work-orders/automate

**Description**: Automatically create a work order from an alarm trigger.

**Response**: `200 OK`
```json
{
  "workOrderId": 123,
  "workOrderNumber": "WO-2024-00123",
  "status": "open",
  "priority": "high"
}
```

### GET /api/v1/work-orders/unassigned

**Description**: Retrieve all work orders awaiting technician assignment.

**Response**: `200 OK`
```json
[
  {
    "id": 1,
    "workOrderNumber": "WO-2024-00123",
    "status": "open",
    "priority": "high"
  }
]
```

### POST /api/v1/work-orders/:id/assign

**Description**: Assign a work order to a specific technician.

**Response**: `200 OK`
```json
{
  "success": true,
  "assignedToUserId": 456,
  "assignedAt": "2024-01-15T11:30:00Z"
}
```

### POST /api/v1/work-orders/:id/status

**Description**: Update work order status to progress through lifecycle states.

**Response**: `200 OK`
```json
{
  "success": true,
  "workOrderId": 1,
  "previousStatus": "open",
  "newStatus": "in_progress"
}
```

---

## 6. Store Management Endpoints

### GET /api/v1/stores

**Description**: Retrieve list of all stores in the system.

**Response**: `200 OK`
```json
[
  {
    "id": 1,
    "name": "Downtown Toronto",
    "zone": "Zone A",
    "address": "123 Bay Street, Toronto"
  }
]
```

---

## 7. Real-Time Monitoring (WebSocket)

### WebSocket Connection

```javascript
const socket = new WebSocket('wss://localhost:3000/ws/temperature');

socket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'temperature.update') {
    console.log('Temperature update:', data.temperature);
  }
};
```

### WebSocket Events

| Event Type | Description | Payload Example |
|------------|-------------|-----------------|
| `temperature.update` | Real-time temperature reading | `{ "type": "temperature.update", "device_id": 1, "temperature": -1.5 }` |
| `alarm.triggered` | New alarm triggered | `{ "type": "alarm.triggered", "alertId": 123 }` |
| `work_order.created` | Work order created automatically | `{ "type": "work_order.created", "orderId": 456 }` |

---

## Error Handling

### Standard Error Response Format

```typescript
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    field?: string;
  };
}
```

### Common Error Codes

| Code | Description | Usage |
|------|-------------|-------|
| `USER_NOT_FOUND` | `ERR_USER_NOT_FOUND` | User not found in database |
| `DEVICE_NOT_FOUND` | `ERR_DEVICE_NOT_FOUND` | Device not found |
| `WORK_ORDER_NOT_FOUND` | `ERR_WORK_ORDER_NOT_FOUND` | Work order not found |

### HTTP Status Codes

| Code | Description | Usage |
|------|-------------|-------|
| `200` | OK | Successful request |
| `400` | Bad Request | Invalid request body or parameters |
| `401` | Unauthorized | Missing or invalid authentication token |
| `403` | Forbidden | Insufficient permissions |
| `404` | Not Found | Resource not found |

---

## Authentication Flow Diagram

```
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│   User   │      │ Server  │      │ Database │      │ JWT Token│
│          │      │         │      │         │      │          │
│    Send  │      │ Validate│      │ Fetch    │      │Generate │
│   login  │      │ user    │      │ user data│      │token    │
└────┬─────┘      ├─────────>    │            │      └──────┬───┘
     │              │ 2. Request response       │          │
     │              │<─────────┐                 │          │
     │              │   Generate│               │          │
     │              │  JWT token│               │          │
     └─────────────>│      Send │               │          │
                    │    return  │           >──┘──┘──────┘
     │              │ 4. Response│                │
```
