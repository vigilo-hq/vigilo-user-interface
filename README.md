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

## End-to-End System Data Flow Diagram (DFD)

</div>

<div align="left">

```mermaid
flowchart LR
    CAM["CCTV / RTSP / IP Cameras"]
    OP["Station Control Room Operator"]
    USER["Pedestrian / Passenger"]

    subgraph EDGE["vigilo-edge-api (On-Premise LAN)"]
        P1(["1.0 Video Ingestion & AI Pipeline\nYOLO26m + Conflux RF + Clustering"])
        D1[("D1: camera_registry.json\nCamera Config, lat/lon, is_public")]
        P2(["2.0 Edge REST & MJPEG API\nFastAPI :8000"])
        P3(["3.0 Reverse Outbound WS Bridge\nEdgeCloudBridge"])
    end

    subgraph ADMIN["vigilo-admin-interface (React 18 + Vite 6)"]
        P4(["4.0 Control Room Console\nMatrix Grid, GPS Calibration & Diagnostics"])
    end

    subgraph GEO["vigilo-geo-server (Cloud Coordinator)"]
        P5(["5.0 Edge WebSocket Gateway\nWS /ws/edge + Bearer Auth"])
        D2[("D2: GeoRegistryStore\nIn-Memory / Redis GEO Index")]
        D3[("D3: Annotated Frame Buffer\nLatest JPEG per cam_id")]
        P6(["6.0 Geofence Router & Token Gate\n500m Radius, 15m Hysteresis, HMAC"])
        P7(["7.0 Proximity Stream Relay & Reaper\n30s Idle Timeout / 5s Sweep"])
    end

    subgraph WEB["vigilo-user-interface (Next.js 16)"]
        P8(["8.0 Web Geolocation & Dashboard\nusePassengerLocation + useNearestCamera"])
    end

    subgraph APP["vigilo-user-app (Android Compose)"]
        P9(["9.0 Android GPS, Radar & Skia Player\nPassengerLocationProvider + VigiloApiClient"])
    end

    CAM -->|"Raw Video Frames"| P1
    D1 -->|"Camera Config & Visibility"| P1
    P1 -->|"Annotated Frames & Crowd Metrics"| P2
    P1 -->|"Latest Frames & 1Hz Telemetry"| P3
    P2 -->|"Persist Camera Config & lat/lon"| D1
    D1 -->|"Registered Camera Metadata"| P2

    OP -->|"Register Cam, Calibrate GPS, Toggle Power/Public"| P4
    P4 -->|"REST CRUD, Toggle, Ping & Diagnostics"| P2
    P2 -->|"Local MJPEG Feeds, Stats & Cloud WS Payloads"| P4
    P4 -->|"Multi-Cam Grid, Surge Ticker & Health"| OP

    P3 -->|"register_node, telemetry_batch, camera_updated, video_frame"| P5
    P5 -->|"start_stream / stop_stream"| P3
    P5 -->|"Upsert Camera State & Geo Index"| D2
    P5 -->|"Store Decoded JPEG Frames"| D3

    D2 -->|"Eligible Nearby Cameras"| P6
    P6 -->|"Mark stream_requested & Heartbeat"| D2
    P6 -->|"Trigger start_stream on Match"| P5
    P7 -->|"Verify Geofence/Token & Touch Heartbeat"| D2
    D3 -->|"Fresh JPEG Bytes"| P7
    P7 -->|"Idle Timeout Triggers stop_stream"| P5

    USER -->|"Browser GPS (watchPosition)"| P8
    P8 -->|"GET /api/geo/cameras & /nearest-camera (lat, lon, radius_m)"| P6
    P6 -->|"Nearby Cameras, Telemetry & 60s stream_token"| P8
    P8 -->|"GET /stream & POST /heartbeat (lat, lon, token)"| P7
    P7 -->|"Proximity-Verified MJPEG (or 403 Denied)"| P8
    P8 -->|"Live Video, Surge Meter / Out-of-Range Shield"| USER

    USER -->|"Android GPS / Network Location"| P9
    P9 -->|"GET /api/cameras & /nearest-camera (lat, lon, radius_m)"| P6
    P6 -->|"Nearby Cameras, Distance & 60s stream_token"| P9
    P9 -->|"GET /stream & POST /heartbeat (lat, lon, token)"| P7
    P7 -->|"Proximity-Verified MJPEG (or 403 Denied)"| P9
    P9 -->|"Hardware Canvas Feed, Navigator & Directory"| USER
```

</div>

<div align="center">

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
