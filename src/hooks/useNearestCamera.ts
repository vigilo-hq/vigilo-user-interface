"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Coordinates } from "./usePassengerLocation";

export interface PlaybackUrls {
  stream_path: string;
  stream_url?: string;
  mjpeg_url?: string;
  webrtc_whep_url?: string;
  webrtc_player_url?: string;
  hls_url?: string;
}

export interface NearestCameraData {
  matched: boolean;
  distance_meters?: number;
  radius_meters?: number;
  hysteresis_retained?: boolean;
  cam_id?: string;
  edge_node_id?: string;
  station_name?: string;
  name?: string;
  zone?: string;
  lat?: number;
  lon?: number;
  is_public?: boolean;
  active?: boolean;
  is_streaming_to_cloud?: boolean;
  status?: string;
  is_crowd?: boolean;
  crowd_probability?: number;
  person_count?: number;
  people_per_megapixel?: number;
  dense_clusters_count?: number;
  gatherings_count?: number;
  updated_at?: string;
  stream_token?: string;
  stream_path?: string;
  stream_url?: string;
  mjpeg_url?: string;
  playback?: PlaybackUrls;
  detail?: string;
}

export const DEFAULT_GEO_RADIUS_METERS =
  Number(process.env.NEXT_PUBLIC_GEO_RADIUS_METERS) || 500;

export function useNearestCamera(
  coords: Coordinates | null,
  pollIntervalMs: number = 2500,
  radiusMeters: number = DEFAULT_GEO_RADIUS_METERS
) {
  const [data, setData] = useState<NearestCameraData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOutOfRange, setIsOutOfRange] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const currentCamIdRef = useRef<string | null>(null);
  const isFetchingRef = useRef<boolean>(false);

  // Fetch nearest camera from Geo Server API within the enforced geofence radius
  const fetchNearestCamera = useCallback(async () => {
    if (!coords) return;
    if (isFetchingRef.current) return;

    isFetchingRef.current = true;
    try {
      const params = new URLSearchParams({
        lat: String(coords.lat),
        lon: String(coords.lon),
        radius_m: String(radiusMeters),
      });

      if (currentCamIdRef.current) {
        params.append("current_cam_id", currentCamIdRef.current);
      }

      const res = await fetch(`/api/geo/nearest-camera?${params.toString()}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });

      if (res.ok) {
        const json: NearestCameraData = await res.json();
        setData(json);
        setIsOutOfRange(false);
        if (json.matched && json.cam_id) {
          currentCamIdRef.current = json.cam_id;
        }
        setError(null);
      } else if (res.status === 404) {
        const errJson = await res.json().catch(() => ({}));
        setData(null);
        currentCamIdRef.current = null;
        setIsOutOfRange(true);
        setError(
          errJson.detail ||
            `No active cameras available within ${radiusMeters}m of your location`
        );
      } else {
        setIsOutOfRange(false);
        setError(`Geo Server responded with status ${res.status}`);
      }
    } catch (err: unknown) {
      setIsOutOfRange(false);
      setError(err instanceof Error ? err.message : "Failed to query Geo Server");
    } finally {
      setIsLoading(false);
      isFetchingRef.current = false;
    }
  }, [coords, radiusMeters]);

  // Polling loop whenever coordinates change
  useEffect(() => {
    if (!coords) {
      setData(null);
      setIsOutOfRange(false);
      setError(null);
      currentCamIdRef.current = null;
      return;
    }

    setIsLoading(true);
    fetchNearestCamera();

    const interval = setInterval(() => {
      fetchNearestCamera();
    }, pollIntervalMs);

    return () => clearInterval(interval);
  }, [coords, fetchNearestCamera, pollIntervalMs]);

  return {
    cameraData: data,
    isLoading,
    isOutOfRange,
    error,
    refresh: fetchNearestCamera,
  };
}
