import "maplibre-gl/dist/maplibre-gl.css";
import { createLayerComponent } from "@react-leaflet/core";
import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import type { Map as MaplibreMap } from "maplibre-gl";

export interface MapLibreTileLayerProps {
  styleUrl: string;
  attribution: string;
  onError: () => void;
}

const CLUTTER_LAYER_PATTERNS = [
  /^poi_/,
  /^airport$/,
  /^highway-shield/,
  /^road_shield/,
  /^highway-name-/,
  /^water_name_/,
  /^waterway_line_label$/,
  /^label_village$/,
  /^label_town$/,
  /^label_state$/,
  /^label_city$/,
  /^label_city_capital$/,
  /^label_country_/,
  /-3d$/,
];

function isClutterLayer(id: string): boolean {
  return CLUTTER_LAYER_PATTERNS.some((re) => re.test(id));
}

function declutter(map: MaplibreMap) {
  let layers;
  try {
    layers = map.getStyle()?.layers;
  } catch {
    return;
  }
  for (const layer of layers ?? []) {
    if (
      isClutterLayer(layer.id) &&
      map.getLayoutProperty(layer.id, "visibility") !== "none"
    ) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}

export const MapLibreTileLayer = createLayerComponent<
  L.MaplibreGL,
  MapLibreTileLayerProps
>(
  (props, context) => {
    const instance = maplibreGL({
      style: props.styleUrl,

      attributionControl: false,
    });
    instance.options.attribution = props.attribution;
    instance.on("add", () => {
      const map = instance.getMaplibreMap();
      const container = instance.getContainer();
      // Wait for the first complete frame, including the decluttered labels.
      // Otherwise the provider's unmodified style can flash on a cold load.
      container.style.visibility = "hidden";
      map.once("idle", () => {
        container.style.visibility = "visible";
      });
      map.on("error", props.onError);
      map.on("webglcontextlost", props.onError);
      map.on("style.load", () => declutter(map));
      declutter(map);
    });
    return { instance, context };
  },
  (instance, props, prevProps) => {
    if (props.styleUrl !== prevProps.styleUrl) {
      const map = instance.getMaplibreMap();
      const container = instance.getContainer();
      container.style.visibility = "hidden";
      map.once("idle", () => {
        container.style.visibility = "visible";
      });
      map.setStyle(props.styleUrl);
    }
    if (props.attribution !== prevProps.attribution) {
      instance.options.attribution = props.attribution;
    }
  },
);
