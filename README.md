<div align="center">

# Vigilo User Interface (`vigilo-user-interface`)

Public-Facing Real-Time Crowd Dynamics, Pedestrian Intelligence, and Location-Restricted Live Video Dashboard built with **Next.js 16**, **React 19**, and **WebGL Shaders (OGL)**.

Part of the **Vigilo** intelligent crowd flow and public safety platform. Connects to [`vigilo-geo-server`](https://github.com/vigilo-hq/vigilo-geo-server) for geofenced cloud streams and [`vigilo-edge-api`](https://github.com/vigilo-hq/vigilo-edge-api) for local station edge telemetry.

---

## Architecture and Core Design

The Vigilo User Interface is designed as a mission-critical, zero-scroll command dashboard that provides commuters, pedestrians, and station operators with instantaneous situational awareness.

</div>

<div align="left">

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

</div>

<div align="center">

### Strict Proximity Geofencing and Privacy Shield

Location-Restricted Access: Camera feeds are strictly bound to nearby pedestrians (default 500m radius).<br/>
Automated Geofence Detection: The dashboard queries browser geolocation via `navigator.geolocation.watchPosition`.<br/>
Out-of-Range Privacy Shield: If the user is physically outside the 500-meter radius of all active cameras (or denies location permissions), the video player element is completely unmounted and an Out of Range privacy shield is displayed.<br/>
HMAC Stream Token Binding: Requests to the Geo Server append verified coordinates and short-lived HMAC tokens to prevent stream URL link-sharing or remote surveillance from distant locations.

---

### High-Density Telemetry Bento Grid

**Crowd Surge Probability Meter**<br/>
Live animated probability meter indicating real-time crowd compression risks:<br/>
Safe Sparse Flow (0% - 39%): Normal pedestrian transit.<br/>
Elevated Density (40% - 64%): Emerging congestion.<br/>
Chokepoint Bottleneck (65% - 100%): Severe crowd surge alert.

<br/>

**Spatial Metric Tiles**<br/>
Pedestrian Count: Instantaneous bounding count.<br/>
Area Density Index: Pedestrians per megapixel.<br/>
Dense Zones: Clusters of 6 or more individuals.<br/>
Abnormal Gatherings: Huddles of 3 to 5 people.

<br/>

**Interactive Vision Overlays**<br/>
Ground Density Heatmap: Toggle perspective-scaled 2D Gaussian thermal accumulation.<br/>
Spatial Clusters: Toggle convex hull perimeter polygons.

---

### Liquid Glass Aesthetic and WebGL Shaders

Hardware-accelerated fluid molten chrome background using lightweight WebGL fragment shaders (`OGL`).<br/>
Translucent liquid glass containers with specular highlights and adaptive backdrop blurs.

---

## Configuration Reference

| Variable | Default | Description |
| :---: | :---: | :---: |
| `GEO_SERVER_URL` | `https://vigilo-geo-server.onrender.com` | Base URL of the central Vigilo Cloud Geo Server. |
| `INTERNAL_BACKEND_URL` | `http://127.0.0.1:8000` | Target URL of local on-premise `vigilo-edge-api` service. |
| `NEXT_PUBLIC_GEO_RADIUS_METERS` | `500` | Client-side geofence search radius in meters. |

---

## Getting Started

### Local Development

</div>

<div align="left">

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

</div>

<div align="center">

Open `http://localhost:3000` in your browser. Allow location permissions when prompted to detect your proximity to active safety cameras.

### Production Build

</div>

<div align="left">

```bash
# Compile optimized standalone build with Turbopack
npm run build

# Start production server
npm start
```

</div>

<div align="center">

---

## Docker Deployment

</div>

<div align="left">

```bash
# Build Docker image
docker build -t vigilo-user-interface .

# Run container
docker run -p 3000:3000 \
  -e GEO_SERVER_URL="https://vigilo-geo-server.onrender.com" \
  vigilo-user-interface
```

</div>

<div align="center">

---

Part of the **[Vigilo](https://github.com/vigilo-hq)** ecosystem.

</div>
