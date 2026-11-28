"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  UiloraLiquidChrome,
  LiquidNavMenu,
  DashboardVideoFeed,
  CrowdDynamicsCard,
  CameraDetailsCard,
  type TelemetryStats,
} from "@/src/components/ui";
import { usePassengerLocation } from "@/src/hooks/usePassengerLocation";
import {
  useNearestCamera,
  DEFAULT_GEO_RADIUS_METERS,
} from "@/src/hooks/useNearestCamera";

const DEFAULT_BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "";

const AUTO_START_STORAGE_KEY = "vigilo_auto_start_camera";

export interface GeoCameraSummary {
  cam_id: string;
  name: string;
  zone?: string;
  station_name?: string;
  lat?: number;
  lon?: number;
  distance_meters?: number;
  status?: string;
  active?: boolean;
  is_public?: boolean;
  is_crowd?: boolean;
  crowd_probability?: number;
  person_count?: number;
  people_per_megapixel?: number;
  dense_clusters_count?: number;
  gatherings_count?: number;
  stream_token?: string;
  stream_url?: string;
  mjpeg_url?: string;
}

export default function DashboardPage() {
  const [isPaused, setIsPaused] = useState(false);
  const backendUrl = DEFAULT_BACKEND_URL;
  const [streamConnected, setStreamConnected] = useState(false);
  const [streamError, setStreamError] = useState(false);
  const [isPowerToggling, setIsPowerToggling] = useState(false);

  // Cloud cameras registered via Edge Server to Geo Server
  const [cameras, setCameras] = useState<GeoCameraSummary[]>([]);
  const [selectedCamId, setSelectedCamId] = useState<string | null>(null);

  // Live GPS Location detector
  const {
    coords,
    permissionState,
    error: locationError,
    requestLocation,
  } = usePassengerLocation();

  // Dynamic Nearest Camera resolver with 15m geo-hysteresis & enforced geofence radius
  const {
    cameraData: nearestCamera,
    isOutOfRange,
    error: nearestError,
    refresh: refreshNearestCamera,
  } = useNearestCamera(coords, 2500, DEFAULT_GEO_RADIUS_METERS);

  // Initialize autoStartCamera lazily from localStorage to prevent setState in effect
  const [autoStartCamera, setAutoStartCamera] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(AUTO_START_STORAGE_KEY);
        if (stored !== null) {
          return stored === "true";
        }
      } catch {
        // ignore
      }
    }
    return false;
  });

  const hasAutoEngagedRef = useRef(false);

  const [stats, setStats] = useState<TelemetryStats>({
    status: "CONNECTING",
    is_suspended: true,
    is_crowd: false,
    crowd_probability: 0.0,
    people_count: 0,
    density_per_megapixel: 0.0,
    nearest_neighbor_distance: 0.0,
    dense_clusters_count: 0,
    gatherings_count: 0,
    isolated_count: 0,
    heatmap_enabled: true,
    clusters_enabled: true,
    fps: 0.0,
    capture_fps: 0.0,
    camera_connected: false,
    resolution: "Detecting...",
    camera_source: "Live Vision Ingestion",
    zone: "Central Station Hub • Operations Control Room",
    model_mesh: "YOLO26m + Conflux Random Forest + Spatial Clustering",
    uptime_seconds: 0,
  });

  const [streamKey, setStreamKey] = useState(0);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handleToggleAutoStart = useCallback(() => {
    setAutoStartCamera((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_START_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Poll nearby cameras strictly within user's detected GPS geofence
  const fetchTelemetry = useCallback(async () => {
    if (!coords) {
      setCameras([]);
      setSelectedCamId(null);
      setStreamConnected(false);
      setStreamError(false);
      return;
    }

    try {
      const params = new URLSearchParams({
        lat: String(coords.lat),
        lon: String(coords.lon),
        radius_m: String(DEFAULT_GEO_RADIUS_METERS),
      });
      const geoRes = await fetch(`/api/geo/cameras?${params.toString()}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });

      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const camList: GeoCameraSummary[] = geoData.cameras || [];
        setCameras(camList);

        if (camList.length > 0) {
          const current =
            camList.find((c) => c.cam_id === selectedCamId) || camList[0];

          if (!selectedCamId || !camList.some((c) => c.cam_id === selectedCamId)) {
            setSelectedCamId(current.cam_id);
          }

          const isOnline = current.status === "ONLINE" || Boolean(current.active);
          const isSuspended = !current.active || current.status === "STANDBY";

          setStats((prev) => ({
            ...prev,
            status: isSuspended ? "STANDBY" : (current.status || "ONLINE"),
            is_suspended: isSuspended,
            is_crowd: Boolean(current.is_crowd),
            crowd_probability:
              typeof current.crowd_probability === "number"
                ? current.crowd_probability
                : 0.0,
            people_count: current.person_count ?? 0,
            density_per_megapixel: current.people_per_megapixel ?? 0.0,
            dense_clusters_count: current.dense_clusters_count ?? 0,
            gatherings_count: current.gatherings_count ?? 0,
            camera_connected: isOnline,
            camera_source: current.name || current.cam_id,
            zone: current.zone || prev.zone,
            lat: current.lat ?? null,
            lon: current.lon ?? null,
            user_lat: coords.lat,
            user_lon: coords.lon,
            distance_meters: current.distance_meters ?? prev.distance_meters,
            resolution: "1920×1080",
          }));

          setStreamError(false);
          setStreamConnected(isOnline && !isSuspended);
          return;
        }
      }
    } catch {
      // Geo Server unreachable
    }

    // No nearby cameras within geofence (never fall back to global or local un-geofenced streams)
    setCameras([]);
    setSelectedCamId(null);
    setStreamConnected(false);
    setStats((prev) => ({
      ...prev,
      status: "OUT OF RANGE",
      is_suspended: true,
      is_crowd: false,
      crowd_probability: 0.0,
      people_count: 0,
      density_per_megapixel: 0.0,
      dense_clusters_count: 0,
      gatherings_count: 0,
      camera_connected: false,
      camera_source: "No Nearby Camera",
      lat: null,
      lon: null,
      user_lat: coords.lat,
      user_lon: coords.lon,
      distance_meters: null,
    }));
  }, [coords, selectedCamId]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      fetchTelemetry();
    }, 0);

    pollIntervalRef.current = setInterval(fetchTelemetry, 1500);
    return () => {
      clearTimeout(initialTimer);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [fetchTelemetry]);

  // Bind nearest camera and user coordinates to telemetry stats (or clear if out of range)
  useEffect(() => {
    if (!coords) {
      setSelectedCamId(null);
      setStreamConnected(false);
      return;
    }

    if (!nearestCamera || !nearestCamera.matched) {
      if (isOutOfRange) {
        setSelectedCamId(null);
        setCameras([]);
        setStreamConnected(false);
      }
      return;
    }

    if (
      nearestCamera.cam_id &&
      (!selectedCamId || selectedCamId !== nearestCamera.cam_id)
    ) {
      setSelectedCamId(nearestCamera.cam_id);
    }

    const isOnline = nearestCamera.status === "ONLINE" || Boolean(nearestCamera.active);
    const isSuspended = !nearestCamera.active || nearestCamera.status === "STANDBY";

    setStats((prev) => ({
      ...prev,
      status: isSuspended ? "STANDBY" : (nearestCamera.status || "ONLINE"),
      is_suspended: isSuspended,
      is_crowd: Boolean(nearestCamera.is_crowd),
      crowd_probability:
        typeof nearestCamera.crowd_probability === "number"
          ? nearestCamera.crowd_probability
          : prev.crowd_probability,
      people_count: nearestCamera.person_count ?? prev.people_count,
      density_per_megapixel:
        nearestCamera.people_per_megapixel ?? prev.density_per_megapixel,
      dense_clusters_count:
        nearestCamera.dense_clusters_count ?? prev.dense_clusters_count,
      gatherings_count:
        nearestCamera.gatherings_count ?? prev.gatherings_count,
      camera_connected: isOnline,
      camera_source: nearestCamera.name || nearestCamera.cam_id || prev.camera_source,
      zone: nearestCamera.zone || prev.zone,
      lat: nearestCamera.lat ?? prev.lat,
      lon: nearestCamera.lon ?? prev.lon,
      user_lat: coords.lat,
      user_lon: coords.lon,
      distance_meters: nearestCamera.distance_meters ?? prev.distance_meters,
      resolution: "1920×1080",
    }));

    setStreamError(false);
    setStreamConnected(isOnline && !isSuspended);
  }, [nearestCamera, coords, selectedCamId, isOutOfRange]);

  // Keep user coordinates updated in stats when location is acquired
  useEffect(() => {
    if (coords) {
      setStats((prev) => ({
        ...prev,
        user_lat: coords.lat,
        user_lon: coords.lon,
      }));
    }
  }, [coords]);

  const activeCameraSummary = cameras.find((c) => c.cam_id === selectedCamId);
  const activeStreamToken =
    activeCameraSummary?.stream_token ||
    (nearestCamera?.cam_id === selectedCamId
      ? nearestCamera?.stream_token
      : undefined);

  // Passenger Heartbeat Loop: keeps the proximity-verified cloud stream alive on Geo Server (30s reaper)
  useEffect(() => {
    if (!selectedCamId || !coords) return;

    const sendHeartbeat = async () => {
      try {
        const params = new URLSearchParams({
          lat: String(coords.lat),
          lon: String(coords.lon),
          radius_m: String(DEFAULT_GEO_RADIUS_METERS),
        });
        if (activeStreamToken) {
          params.set("token", activeStreamToken);
        }
        await fetch(
          `/api/geo/cameras/${selectedCamId}/heartbeat?${params.toString()}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
          }
        );
      } catch {
        // ignore
      }
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 10000);
    return () => clearInterval(interval);
  }, [selectedCamId, coords, activeStreamToken]);

  // If user enabled auto-start and a nearby camera is matched, wake up camera once
  useEffect(() => {
    if (
      autoStartCamera &&
      !hasAutoEngagedRef.current &&
      selectedCamId &&
      stats.is_suspended
    ) {
      hasAutoEngagedRef.current = true;
      fetch(`${DEFAULT_BACKEND_URL}/camera/resume`, {
        method: "POST",
        headers: { Accept: "application/json" },
      })
        .then((res) => {
          if (res.ok) {
            setStreamError(false);
            setStreamKey((k) => k + 1);
            fetchTelemetry();
          }
        })
        .catch(() => {});
    }
  }, [autoStartCamera, selectedCamId, stats.is_suspended, fetchTelemetry]);

  // Restart stream image on retry
  const handleRetry = () => {
    setStreamError(false);
    setStreamKey((prev) => prev + 1);
    refreshNearestCamera();
    fetchTelemetry();
  };

  const handleSelectCamera = (camId: string) => {
    setSelectedCamId(camId);
    setStreamError(false);
    setStreamKey((prev) => prev + 1);
  };

  // Toggle backend camera & inference power suspension
  const handleTogglePower = useCallback(async () => {
    setIsPowerToggling(true);
    try {
      const toggleUrl = selectedCamId
        ? `/api/edge/cameras/${selectedCamId}/toggle`
        : `${DEFAULT_BACKEND_URL}/camera/toggle`;

      const res = await fetch(toggleUrl, {
        method: "POST",
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        setStreamError(false);
        setStreamKey((prev) => prev + 1);
      }
    } catch (e) {
      console.error("Failed to toggle camera power:", e);
    } finally {
      setIsPowerToggling(false);
      fetchTelemetry();
    }
  }, [selectedCamId, fetchTelemetry]);

  // Toggle 2D ground thermal density heatmap
  const handleToggleHeatmap = useCallback(async () => {
    const nextVal = !(stats.heatmap_enabled ?? true);
    setStats((prev) => ({ ...prev, heatmap_enabled: nextVal }));
    try {
      await fetch(`${DEFAULT_BACKEND_URL}/camera/options?heatmap=${nextVal}`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });
    } catch (e) {
      console.error("Failed to toggle ground heatmap:", e);
    }
  }, [stats.heatmap_enabled]);

  // Toggle density-aware spatial cluster hulls and gatherings
  const handleToggleClusters = useCallback(async () => {
    const nextVal = !(stats.clusters_enabled ?? true);
    setStats((prev) => ({ ...prev, clusters_enabled: nextVal }));
    try {
      await fetch(`${DEFAULT_BACKEND_URL}/camera/options?clusters=${nextVal}`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });
    } catch (e) {
      console.error("Failed to toggle spatial clusters:", e);
    }
  }, [stats.clusters_enabled]);

  const isAlert = Boolean(stats.is_crowd || stats.status === "CROWD ALERT");
  const probabilityPercent = Math.round((stats.crowd_probability ?? 0) * 100);

  // Format uptime into MM:SS or HH:MM:SS
  const formatUptime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `${hrs}h ${remMins.toString().padStart(2, "0")}m ${secs.toString().padStart(2, "0")}s`;
    }
    return `${mins.toString().padStart(2, "0")}m ${secs.toString().padStart(2, "0")}s`;
  };

  // Determine geofence visibility state for the video feed
  const geoStatus: "locating" | "denied" | "out_of_range" | "matched" =
    permissionState === "denied" || permissionState === "unsupported"
      ? "denied"
      : !coords
      ? "locating"
      : cameras.length > 0 && selectedCamId && cameras.some((c) => c.cam_id === selectedCamId)
      ? "matched"
      : "out_of_range";

  const geoMessage =
    geoStatus === "denied"
      ? locationError
      : geoStatus === "out_of_range"
      ? nearestError
      : null;

  // Stream URL: strictly proximity-gated via Geo Server with coordinates and token (no global/local fallback)
  const streamSrc =
    coords && selectedCamId
      ? `/api/geo/cameras/${selectedCamId}/stream?lat=${encodeURIComponent(
          String(coords.lat)
        )}&lon=${encodeURIComponent(
          String(coords.lon)
        )}&radius_m=${encodeURIComponent(
          String(DEFAULT_GEO_RADIUS_METERS)
        )}${
          activeStreamToken
            ? `&token=${encodeURIComponent(activeStreamToken)}`
            : ""
        }&t=${streamKey}`
      : undefined;

  return (
    <main className="relative h-screen max-h-screen w-full overflow-hidden bg-[#040508] text-white selection:bg-cyan-500/20 selection:text-white p-2.5 sm:p-3.5 lg:p-4 px-4 sm:px-6 lg:px-8 flex flex-col justify-between">
      {/* Dynamic Molten Liquid Chrome Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <UiloraLiquidChrome
          baseColor="#040508"
          chromeColor="#f0f0f0"
          viscosity={0.3}
          speed={0.4}
          distortion={0.7}
          isPaused={isPaused}
        />
      </div>

      {/* Decorative Vignette */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[1] pointer-events-none bg-[radial-gradient(circle_at_50%_50%,rgba(4,5,8,0.5)_0%,rgba(4,5,8,0.25)_40%,rgba(4,5,8,0.88)_100%)]"
      />

      {/* Main Glass Workspace Container (Wide Bento Frame, Zero-Scroll) */}
      <div className="relative z-10 mx-auto w-full max-w-[1640px] h-full flex flex-col justify-between gap-2.5 sm:gap-3">
        {/* TOP SECTION: LIVE VIDEO FOOTAGE */}
        <DashboardVideoFeed
          backendUrl={backendUrl}
          streamSrc={streamSrc}
          cameras={cameras}
          selectedCamId={selectedCamId || undefined}
          onSelectCamera={handleSelectCamera}
          stats={stats}
          locationCoords={coords}
          distanceMeters={
            activeCameraSummary?.distance_meters ?? nearestCamera?.distance_meters
          }
          geoStatus={geoStatus}
          geoMessage={geoMessage}
          searchRadiusMeters={DEFAULT_GEO_RADIUS_METERS}
          onRequestLocation={requestLocation}
          streamConnected={streamConnected}
          streamError={streamError}
          streamKey={streamKey}
          isAlert={isAlert}
          onRetry={handleRetry}
          onStreamLoad={() => {
            setStreamError(false);
            setStreamConnected(true);
          }}
          onStreamError={() => {
            setStreamError(true);
            setStreamConnected(false);
          }}
          onTogglePower={selectedCamId ? handleTogglePower : undefined}
          isPowerToggling={isPowerToggling}
          autoStartCamera={autoStartCamera}
          onToggleAutoStart={handleToggleAutoStart}
          onToggleHeatmap={selectedCamId ? handleToggleHeatmap : undefined}
          onToggleClusters={selectedCamId ? handleToggleClusters : undefined}
        />

        {/* BOTTOM ROW: RECTANGULAR BENTO GRID */}
        <section className="shrink-0 w-full max-w-[92%] sm:max-w-[90%] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-2.5 select-none">
          {/* BOTTOM-LEFT BENTO CARD: CROWD DYNAMICS (8 COLUMNS) */}
          <CrowdDynamicsCard
            stats={stats}
            isAlert={isAlert}
            probabilityPercent={probabilityPercent}
          />

          {/* BOTTOM-RIGHT BENTO CARD: LOCATION & CAMERA DETAILS (4 COLUMNS) */}
          <CameraDetailsCard
            stats={stats}
            formatUptime={formatUptime}
            onTogglePower={selectedCamId ? handleTogglePower : undefined}
            isPowerToggling={isPowerToggling}
            autoStartCamera={autoStartCamera}
            onToggleAutoStart={handleToggleAutoStart}
          />
        </section>
      </div>

      {/* Floating Speed Dial Controls */}
      <LiquidNavMenu
        isPaused={isPaused}
        onTogglePlayPause={() => setIsPaused((prev) => !prev)}
        position="bottom-right"
      />
    </main>
  );
}
