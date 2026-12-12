import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { DEFAULT_CENTER } from '../config';
import '../lib/leafletIcons';

export interface LatLng {
  lat: number;
  lng: number;
}

interface Props {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  disabled?: boolean;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
/** Keeps longitude in range when the map has been panned around the world. */
const toPoint = (p: { wrap: () => LatLng }): LatLng => {
  const { lat, lng } = p.wrap();
  return { lat: round(lat), lng: round(lng) };
};

function ClickToPlace({ onChange }: { onChange: Props['onChange'] }) {
  useMapEvents({ click: (e) => onChange(toPoint(e.latlng)) });
  return null;
}

/** Click the map to drop the pin, click again or drag to move it. */
export function LocationPicker({ value, onChange, disabled = false }: Props) {
  const center = value ?? DEFAULT_CENTER;
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={value ? 14 : 12} className="map" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {!disabled && <ClickToPlace onChange={onChange} />}
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          draggable={!disabled}
          eventHandlers={{ dragend: (e) => onChange(toPoint(e.target.getLatLng())) }}
        />
      )}
    </MapContainer>
  );
}
