import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import type { EventItem } from '../api/types';
import '../lib/leafletIcons';

interface Props {
  center: { lat: number; lng: number };
  radiusKm: number;
  events: EventItem[];
}

export function EventMap({ center, radiusKm, events }: Props) {
  return (
    <MapContainer
      key={`${center.lat},${center.lng}`}
      center={[center.lat, center.lng]}
      zoom={11}
      className="map"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ weight: 1, fillOpacity: 0.05 }} />
      {events.map((e) => (
        <Marker key={e.id} position={[e.lat, e.lng]}>
          <Popup>
            <strong>{e.title}</strong>
            <br />
            {new Date(e.startsAt).toLocaleString()}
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
