import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import type { EventItem } from '../api/types';
import { formatDateTime } from '../lib/dates';
import { spreadPins } from '../lib/spreadPins';

interface Props {
  center: { lat: number; lng: number };
  /** Draws the search circle and keeps it in view. */
  radiusKm?: number;
  /** Without a circle: how close to zoom on the centre, on a shorter map. */
  zoom?: number;
  events: EventItem[];
  /** The pin to draw larger and on top. */
  activeId?: string | null;
  onSelect?: (id: string) => void;
}

// Reused, so that hovering a card doesn't rebuild every pin on the map.
const icons = new Map<string, L.DivIcon>();

/** A dot in the event's category colour (see .map-marker in components.css). */
function categoryIcon(category: string, active: boolean, [dx, dy]: [number, number]) {
  const key = `${category}|${active}|${dx}|${dy}`;
  let icon = icons.get(key);
  if (!icon) {
    const size = active ? 30 : 20;
    icon = L.divIcon({
      className: `map-marker map-marker-${category}${active ? ' is-active' : ''}`,
      iconSize: [size, size],
      // Moving the anchor, not the position, shifts the dot by a fixed number of pixels.
      iconAnchor: [size / 2 - dx, size / 2 - dy],
      popupAnchor: [dx, dy - size / 2],
    });
    icons.set(key, icon);
  }
  return icon;
}

const boundsFor = (lat: number, lng: number, radiusKm: number) => L.latLng(lat, lng).toBounds(radiusKm * 2000);

/** Keeps the whole search circle in view when the centre or radius changes. */
function FitView({ lat, lng, radiusKm, zoom }: { lat: number; lng: number; radiusKm?: number; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (radiusKm === undefined) map.setView([lat, lng], zoom);
    else map.fitBounds(boundsFor(lat, lng, radiusKm));
  }, [map, lat, lng, radiusKm, zoom]);
  return null;
}

export function EventMap({ center, radiusKm, zoom = 16, events, activeId, onSelect }: Props) {
  const offsets = useMemo(() => spreadPins(events), [events]);
  return (
    <MapContainer
      {...(radiusKm === undefined
        ? { center: [center.lat, center.lng] as [number, number], zoom }
        : { bounds: boundsFor(center.lat, center.lng, radiusKm) })}
      className={radiusKm === undefined ? 'map map-small' : 'map'}
      // On the event page the wheel should scroll the page, not zoom the map.
      scrollWheelZoom={radiusKm !== undefined}
    >
      <FitView lat={center.lat} lng={center.lng} radiusKm={radiusKm} zoom={zoom} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {radiusKm !== undefined && (
        <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ weight: 1, fillOpacity: 0.05 }} />
      )}
      {events.map((e) => (
        <Marker
          key={e.id}
          position={[e.lat, e.lng]}
          icon={categoryIcon(e.category, e.id === activeId, offsets.get(e.id) ?? [0, 0])}
          zIndexOffset={e.id === activeId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect?.(e.id) }}
          title={e.title}
          alt={e.title}
        >
          <Popup>
            <strong>{e.title}</strong>
            <br />
            {formatDateTime(e.startsAt)}
            <br />
            {e.seatsLeft > 0 ? `${e.seatsLeft} seats left` : 'No seats left'}
            <br />
            <Link to={`/events/${e.id}`}>Details</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
