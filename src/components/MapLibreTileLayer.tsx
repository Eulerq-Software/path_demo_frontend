import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from "react";
import { TileLayer } from "react-leaflet";
import { MAP_RASTER_TILE_URL } from "../config";

const VectorTileLayer = lazy(() =>
  import("./VectorTileLayer").then((module) => ({
    default: module.MapLibreTileLayer,
  })),
);

export interface MapLibreTileLayerProps {
  styleUrl: string;
  attribution: string;
}

let supportsWebGL: boolean | undefined;
function canRenderVectorMap() {
  if (supportsWebGL !== undefined) return supportsWebGL;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    supportsWebGL = Boolean(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    supportsWebGL = false;
  }
  return supportsWebGL;
}

class MapLayerBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function MapLibreTileLayer(props: MapLibreTileLayerProps) {
  const [useVector, setUseVector] = useState(canRenderVectorMap);
  const onError = useCallback(() => setUseVector(false), []);
  const dark = props.styleUrl.toLowerCase().includes("dark");
  const muted = props.styleUrl.toLowerCase().includes("positron");
  const fallback = (
    <TileLayer
      url={MAP_RASTER_TILE_URL}
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      className={dark ? "raster-map-dark" : muted ? "raster-map-muted" : ""}
      maxZoom={22}
      maxNativeZoom={19}
      keepBuffer={2}
      updateWhenIdle
    />
  );
  if (!useVector) return fallback;
  return (
    <MapLayerBoundary fallback={fallback}>
      {/* A different basemap must not appear while the vector code loads. */}
      <Suspense fallback={null}>
        <VectorTileLayer {...props} onError={onError} />
      </Suspense>
    </MapLayerBoundary>
  );
}
