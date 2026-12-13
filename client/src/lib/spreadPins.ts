const GAP_PX = 22;

/**
 * Events at the same spot would hide each other's pins. Returns a pixel offset per event id that
 * fans them out in a ring. Offsets are in screen pixels, so they hold at every zoom level.
 */
export function spreadPins(events: { id: string; lat: number; lng: number }[]): Map<string, [number, number]> {
  const spots = new Map<string, string[]>();
  for (const e of events) {
    // About a metre; closer than this is the same place.
    const spot = `${e.lat.toFixed(5)},${e.lng.toFixed(5)}`;
    spots.set(spot, [...(spots.get(spot) ?? []), e.id]);
  }
  const offsets = new Map<string, [number, number]>();
  for (const ids of spots.values()) {
    const radius = ids.length < 2 ? 0 : Math.max(GAP_PX / 2 + 2, (ids.length * GAP_PX) / (2 * Math.PI));
    ids.forEach((id, i) => {
      const angle = (2 * Math.PI * i) / ids.length;
      offsets.set(id, [Math.round(radius * Math.cos(angle)), Math.round(radius * Math.sin(angle))]);
    });
  }
  return offsets;
}
