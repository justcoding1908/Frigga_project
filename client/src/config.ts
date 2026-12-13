/** Cities with sample events (they match the seed script). */
export const CITIES = [
  { name: 'Jabalpur', lat: 23.1815, lng: 79.9864 },
  { name: 'Delhi', lat: 28.63177, lng: 77.21938 },
  { name: 'Bengaluru', lat: 12.974253, lng: 77.592191 },
] as const;

/** Map centre used until the browser shares a location. */
export const DEFAULT_CENTER = { lat: CITIES[0].lat, lng: CITIES[0].lng };
export const DEFAULT_RADIUS_KM = 15;
