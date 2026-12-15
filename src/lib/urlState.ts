export const LAYER_IDS = ['vibe', 'crowd', 'comfort', 'pocket', 'open-now'] as const;
export type LayerId = (typeof LAYER_IDS)[number];

export interface UrlState { layer: LayerId; zone: string | null }

export function parseUrlState(search: string): UrlState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const layerRaw = params.get('layer');
  const layer: LayerId = (LAYER_IDS as readonly string[]).includes(layerRaw ?? '')
    ? (layerRaw as LayerId)
    : 'vibe';
  const zone = params.get('zone');
  return { layer, zone: zone && zone.length <= 200 ? zone : null };
}

export function buildUrlSearch(state: UrlState): string {
  const params = new URLSearchParams({ layer: state.layer });
  if (state.zone) params.set('zone', state.zone);
  return `?${params.toString()}`;
}
