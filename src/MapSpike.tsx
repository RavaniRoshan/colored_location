import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, Source, type MapRef } from 'react-map-gl/maplibre';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { ZoneFeature } from './lib/seed/types';

// MapLibre v6 + Vite: worker must be wired once, before any Map mounts.
// (Production-build correctness of this line is a Week-0 gate — see TODO T4.)
setWorkerUrl(workerUrl);

const LIGHT_STYLE = import.meta.env.VITE_MAP_STYLE_URL_LIGHT ?? 'https://tiles.openfreemap.org/styles/liberty';
// OpenFreeMap Dark is near-black/incomplete and CARTO keyless styles now
// watermark/redirect (both verified). Default: self-generated dark style
// (scripts/make-dark-style.mjs remaps OpenFreeMap Liberty paint colors on
// the same keyless vector source) at public/dark-style.json. Env-overridable.
const DARK_STYLE = import.meta.env.VITE_MAP_STYLE_URL_DARK ?? `${import.meta.env.BASE_URL}dark-style.json`;

function webgl2Available(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return canvas.getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

interface Props {
  zones: ZoneFeature[];
  /** Per-zone fill color for the ACTIVE layer (computed in App via layers.ts). */
  zoneColors: Record<string, string>;
  selectedId: string | null;
  theme: 'light' | 'dark';
  onSelect: (id: string) => void;
}

export default function MapSpike({ zones, zoneColors, selectedId, theme, onSelect }: Props) {
  const mapRef = useRef<MapRef>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const supportsWebgl2 = useMemo(webgl2Available, []);

  const geojson = useMemo(
    () =>
      ({
        type: 'FeatureCollection',
        features: zones.map((z) => ({
          ...z,
          properties: {
            ...z.properties,
            color: zoneColors[z.properties.id] ?? '#9ca3af',
          },
        })),
      }) as GeoJSON.FeatureCollection,
    [zones, zoneColors],
  );

  const selected = zones.find((z) => z.properties.id === selectedId) ?? null;

  useEffect(() => {
    if (selected && mapRef.current) {
      const [lng, lat] = selected.geometry.coordinates;
      mapRef.current.flyTo({ center: [lng, lat], zoom: 14.5, duration: 800 });
    }
  }, [selected]);

  if (!supportsWebgl2) {
    return (
      <div className="map-fallback" role="status">
        <strong>Map unavailable on this device</strong>
        <p>
          WebGL2 could not be initialized (older browser or GPU restrictions). The zone list
          beside this panel has every place and detail — nothing is lost.
        </p>
      </div>
    );
  }

  return (
    <div className="map-wrap">
      {runtimeError && (
        <div className="map-error" role="alert">
          Map tiles failed to load ({runtimeError}). Zones and list still work; try again later.
        </div>
      )}
      <Map
        ref={mapRef}
        mapStyle={theme === 'dark' ? DARK_STYLE : LIGHT_STYLE}
        initialViewState={{ longitude: 81.83, latitude: 25.44, zoom: 13 }}
        style={{ width: '100%', height: '100%' }}
        onError={(e) => setRuntimeError(e.error?.message ?? 'unknown map error')}
        onClick={(e) => {
          const feat = e.features?.find((f) => f.layer?.id === 'zones-points');
          const id = (feat?.properties as { id?: string } | undefined)?.id;
          if (id) onSelect(id);
        }}
        interactiveLayerIds={['zones-points']}
      >
        <Source
          id="zones"
          type="geojson"
          data={geojson}
          cluster
          clusterMaxZoom={14}
          clusterRadius={50}
        >
          <Layer
            id="zones-clusters"
            type="circle"
            source="zones"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': ['step', ['get', 'point_count'], '#51bbd5', 10, '#f1f075', 50, '#f28cb1'],
              'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 50, 28],
              'circle-stroke-width': 1,
              'circle-stroke-color': '#fff',
            }}
          />
          <Layer
            id="zones-cluster-count"
            type="symbol"
            source="zones"
            filter={['has', 'point_count']}
            layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 }}
          />
          <Layer
            id="zones-points"
            type="circle"
            source="zones"
            filter={['!', ['has', 'point_count']]}
            paint={{
              'circle-radius': 8,
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#ffffff',
            }}
          />
        </Source>
        {selected && (
          <Marker longitude={selected.geometry.coordinates[0]} latitude={selected.geometry.coordinates[1]} />
        )}
      </Map>
    </div>
  );
}
