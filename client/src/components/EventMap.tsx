import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import type { EventItem } from '../api/types';
import { formatDateTime } from '../lib/dates';

interface Props {
  center: { lat: number; lng: number };
  radiusKm: number;
  events: EventItem[];
}

/** A dot in the event's category colour (see .map-marker in components.css). */
const categoryIcon = (category: string) =>
  L.divIcon({ className: `map-marker map-marker-${category}`, iconSize: [20, 20], iconAnchor: [10, 10] });

const boundsFor = (lat: number, lng: number, radiusKm: number) => L.latLng(lat, lng).toBounds(radiusKm * 2000);

/** Keeps the whole search circle in view when the centre or radius changes. */
function FitRadius({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(boundsFor(lat, lng, radiusKm));
  }, [map, lat, lng, radiusKm]);
  return null;
}

export function EventMap({ center, radiusKm, events }: Props) {
  return (
    <MapContainer bounds={boundsFor(center.lat, center.lng, radiusKm)} className="map" scrollWheelZoom>
      <FitRadius lat={center.lat} lng={center.lng} radiusKm={radiusKm} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ weight: 1, fillOpacity: 0.05 }} />
      {events.map((e) => (
        <Marker key={e.id} position={[e.lat, e.lng]} icon={categoryIcon(e.category)} title={e.title} alt={e.title}>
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
