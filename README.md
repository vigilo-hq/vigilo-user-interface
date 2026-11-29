# Vigilo User Interface (`vigilo-user-interface`)

Public-Facing Real-Time Crowd Dynamics, Pedestrian Intelligence, and Location-Restricted Live Video Dashboard built with **Next.js 16**, **React 19**, and **WebGL Shaders (OGL)**.

Part of the **Vigilo** intelligent crowd flow and public safety platform. Connects to [`vigilo-geo-server`](https://github.com/vigilo-hq/vigilo-geo-server) for geofenced cloud streams and [`vigilo-edge-api`](https://github.com/vigilo-hq/vigilo-edge-api) for local station edge telemetry.

---

## Architecture and Core Design

The Vigilo User Interface is designed as a mission-critical, zero-scroll command dashboard that provides commuters, pedestrians, and station operators with instantaneous situational awareness.

```
 +-------------------------------------------------------------------------+
 |                 vigilo-user-interface (Next.js 16 App)                 |
 |                                                                         |
 |  +---------------------+   +---------------------+   +----------------+ |
 |  | usePassengerLocation|   | useNearestCamera    |   | Dashboard Feed | |
 |  | (HTML5 Geolocation) |-->| (500m Geofence Gate)|-->| (MJPEG View)   | |
 |  +---------------------+   +---------------------+   +----------------+ |
 +---------------------------------------|---------------------------------+
                                         | Proximity-Gated Streams
                                         v
                      Vigilo Cloud Geo Server (/api/geo/...)
```

### 1. Strict Proximity Geofencing & Privacy Shield
- **Location-Restricted Access**: Camera feeds are strictly bound to nearby pedestrians (default 500m radius).
- **Automated Geofence Detection**: The dashboard queries browser geolocation via `navigator.geolocation.watchPosition`.
- **Out-of-Range Privacy Shield**: If the user is physically outside the 500-meter radius of all active cameras (or denies location permissions), the video player element is completely unmounted and an **"Out of Range"** privacy shield is displayed.
- **HMAC Stream Token Binding**: Requests to the Geo Server append verified coordinates and short-lived HMAC tokens to prevent stream URL link-sharing or remote surveillance from distant locations.

### 2. High-Density Telemetry Bento Grid
- **Crowd Surge Probability Meter**: Live animated probability meter indicating real-time crowd compression risks:
  - *Safe Sparse Flow* (0% - 39%): Normal pedestrian transit.
  - *Elevated Density* (40% - 64%): Emerging congestion.
  - *Chokepoint Bottleneck* (65% - 100%): Severe crowd surge alert.
- **Spatial Metric Tiles**:
  - *Pedestrian Count*: Instantaneous bounding count.
  - *Area Density Index*: Pedestrians per megapixel.
  - *Dense Zones*: Clusters of 6 or more individuals.
  - *Abnormal Gatherings*: Huddles of 3 to 5 people.
- **Interactive Vision Overlays**:
  - *Ground Density Heatmap*: Toggle perspective-scaled 2D Gaussian thermal accumulation.
  - *Spatial Clusters*: Toggle convex hull perimeter polygons.

### 3. Liquid Glass Aesthetic and WebGL Shaders
- Hardware-accelerated fluid molten chrome background using lightweight WebGL fragment shaders (`OGL`).
- Translucent liquid glass containers with specular highlights and adaptive backdrop blurs.

---

## Configuration Reference

Set these environment variables in `.env.local` or container settings:

| Variable | Default | Description |
|---|---|---|
| `GEO_SERVER_URL` | `https://vigilo-geo-server.onrender.com` | Base URL of the central Vigilo Cloud Geo Server. |
| `INTERNAL_BACKEND_URL` | `http://127.0.0.1:8000` | Target URL of local on-premise `vigilo-edge-api` service. |
| `NEXT_PUBLIC_GEO_RADIUS_METERS` | `500` | Client-side geofence search radius in meters. |

---

## Getting Started

### Prerequisites
- Node.js 20.x or 22.x LTS
- npm or pnpm

### Local Development
```bash
# 1. Clone and navigate to repository
cd vigilo-user-interface

# 2. Install dependencies
npm install

# 3. Create local configuration
echo "GEO_SERVER_URL=https://vigilo-geo-server.onrender.com" > .env.local

# 4. Start Next.js development server
npm run dev
```

Open `http://localhost:3000` in your browser. Allow location permissions when prompted to detect your proximity to active safety cameras.

### Production Build
```bash
# Compile optimized standalone build with Turbopack
npm run build

# Start production server
npm start
```

---

## Docker Deployment

This repository includes a multi-stage `Dockerfile` optimized for minimal image footprint.

```bash
# Build Docker image
docker build -t vigilo-user-interface .

# Run container
docker run -p 3000:3000 \
  -e GEO_SERVER_URL="https://vigilo-geo-server.onrender.com" \
  vigilo-user-interface
```

---

Part of the **[Vigilo](https://github.com/vigilo-hq)** ecosystem.
