import { useEffect } from 'react';
import L from 'leaflet';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import StatusBadge from './StatusBadge';

const VIJAYAWADA_CENTER = [16.5062, 80.648];

export const isValidCoordinate = (lat, lng) => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
};

const BIN_MARKER_COLORS = {
  Normal: '#10b981',
  Moderate: '#14b8a6',
  'Almost Full': '#f59e0b',
  Full: '#f97316',
  Overflowing: '#ef4444',
};

const REQUEST_MARKER_COLORS = {
  Pending: '#8b5cf6',
  Assigned: '#f59e0b',
  Accepted: '#6366f1',
  'In Progress': '#2563eb',
  Completed: '#10b981',
  Cancelled: '#9ca3af',
  Rejected: '#ef4444',
};

const createVehicleIcon = (statusLabel, label) => {
  const bg =
    statusLabel === 'On Route'
      ? '#2563eb'
      : statusLabel === 'Dispatched'
      ? '#f59e0b'
      : statusLabel === 'Off Duty'
      ? '#6b7280'
      : '#059669';

  return L.divIcon({
    className: 'ecotrack-vehicle-pin',
    html: `<div style="display:flex;align-items:center;gap:4px;background:${bg};color:#fff;padding:3px 7px;border-radius:9999px;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-size:10px;font-weight:700;white-space:nowrap;">
      <span style="width:6px;height:6px;border-radius:9999px;background:#bbf7d0;display:inline-block;"></span>
      <span>${label}</span>
    </div>`,
    iconSize: [84, 24],
    iconAnchor: [42, 12],
  });
};

const depotIcon = L.divIcon({
  className: 'ecotrack-depot-pin',
  html: `<div style="width:30px;height:30px;border-radius:9999px;background:#1d4ed8;color:#fff;border:3px solid #fff;box-shadow:0 4px 12px rgba(29,78,216,0.45);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;">HQ</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const MapRecenter = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center && isValidCoordinate(center[0], center[1])) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
};

const ClickSelector = ({ onSelectLocation }) => {
  useMapEvents({
    click(e) {
      if (onSelectLocation) {
        onSelectLocation({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        });
      }
    },
  });
  return null;
};

const SmartBinMap = ({
  bins = [],
  requests = [],
  vehicles = [],
  routes = [],
  showDepot = false,
  selectedPoint = null,
  onSelectLocation = null,
  height = '420px',
  center = VIJAYAWADA_CENTER,
  zoom = 13,
}) => {
  const validBins = bins.filter((b) => isValidCoordinate(b.latitude, b.longitude));
  const validRequests = requests.filter((r) => isValidCoordinate(r.latitude, r.longitude));
  const validVehicles = vehicles.filter((v) => isValidCoordinate(v.latitude, v.longitude));
  const mapCenter = isValidCoordinate(center?.[0], center?.[1]) ? center : VIJAYAWADA_CENTER;

  return (
    <div className="rounded-xl overflow-hidden border border-gray-200 bg-white shadow-sm">
      <div style={{ height }} className="w-full relative">
        <MapContainer center={mapCenter} zoom={zoom} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapRecenter center={mapCenter} />
          {onSelectLocation && <ClickSelector onSelectLocation={onSelectLocation} />}

          {showDepot && (
            <Marker position={VIJAYAWADA_CENTER} icon={depotIcon}>
              <Popup>
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-blue-900">EcoTrack Municipal Depot</div>
                  <div className="text-gray-600">Vijayawada Central Dispatch Hub</div>
                </div>
              </Popup>
            </Marker>
          )}

          {routes.map((route) => {
            const pts = (route.positions || []).filter((p) => isValidCoordinate(p[0], p[1]));
            if (pts.length < 2) return null;
            return (
              <Polyline
                key={route.id}
                positions={pts}
                pathOptions={{
                  color: route.color || '#10b981',
                  weight: 3.5,
                  opacity: 0.78,
                  dashArray: route.dashed ? '6 6' : undefined,
                }}
              />
            );
          })}

          {validBins.map((bin) => (
            <CircleMarker
              key={bin._id || bin.binId}
              center={[Number(bin.latitude), Number(bin.longitude)]}
              radius={bin.status === 'Overflowing' ? 10 : 7}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: BIN_MARKER_COLORS[bin.status] || '#10b981',
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[180px]">
                  <div className="font-bold text-gray-900">{bin.binCode}</div>
                  <div className="text-gray-600">{bin.locationName}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span>Category: {bin.wasteCategory}</span>
                    <StatusBadge status={bin.status} />
                  </div>
                  <div className="font-semibold text-gray-800">
                    Fill: {bin.currentFillPercentage}% ({bin.capacity} kg)
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {validRequests.map((req) => (
            <CircleMarker
              key={req._id || req.requestId}
              center={[Number(req.latitude), Number(req.longitude)]}
              radius={8}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: REQUEST_MARKER_COLORS[req.status] || '#3b82f6',
                fillOpacity: 0.92,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[195px]">
                  <div className="font-bold text-gray-900">
                    {req.requestId} — {req.wasteCategory}
                  </div>
                  <div className="text-gray-600">{req.address}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span>Priority: {req.priority}</span>
                    <StatusBadge status={req.status} />
                  </div>
                  {req.locationSource && (
                    <div className="text-[11px] text-emerald-700 font-medium">
                      Pin Source: {req.locationSource}
                      {req.gpsAccuracyMeters ? ` (±${Math.round(req.gpsAccuracyMeters)}m)` : ''}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {validVehicles.map((v) => (
            <Marker
              key={v._id || v.workerId}
              position={[Number(v.latitude), Number(v.longitude)]}
              icon={createVehicleIcon(v.statusLabel, v.vehicleNumber || v.workerId)}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[195px]">
                  <div className="font-bold text-gray-900">
                    {v.vehicleNumber || v.workerId} ({v.workerName})
                  </div>
                  <div className="text-gray-600">
                    Route Zone: <strong>{v.assignedArea}</strong> • {v.vehicleType}
                  </div>
                  <div className="text-gray-700">
                    Status: <strong>{v.statusLabel}</strong> ({v.progressPercent}% route)
                  </div>
                  {v.nextStop && (
                    <div className="text-emerald-700">
                      Next Stop: {v.nextStop.requestId} ({v.nextStop.area})
                    </div>
                  )}
                  <div className="text-[10px] text-gray-500">
                    {v.hasLiveGps ? 'Live GPS Telemetry Active' : 'Zone Anchor Position'}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {selectedPoint && isValidCoordinate(selectedPoint.latitude, selectedPoint.longitude) && (
            <>
              {Number(selectedPoint.accuracyMeters) > 0 && (
                <Circle
                  center={[Number(selectedPoint.latitude), Number(selectedPoint.longitude)]}
                  radius={Math.min(Math.max(Number(selectedPoint.accuracyMeters), 15), 500)}
                  pathOptions={{
                    color: '#10b981',
                    weight: 1.5,
                    fillColor: '#10b981',
                    fillOpacity: 0.14,
                  }}
                />
              )}
              <CircleMarker
                center={[Number(selectedPoint.latitude), Number(selectedPoint.longitude)]}
                radius={10}
                pathOptions={{
                  color: '#14532d',
                  weight: 3,
                  fillColor: '#10b981',
                  fillOpacity: 0.96,
                }}
              >
                <Popup>
                  <div className="text-xs font-medium space-y-0.5">
                    <div className="font-bold text-[#14532D]">
                      {selectedPoint.source === 'Live GPS'
                        ? 'Pinned via Live GPS'
                        : 'Selected Pickup Pin'}
                    </div>
                    <div>
                      {selectedPoint.latitude}, {selectedPoint.longitude}
                    </div>
                    {selectedPoint.pinnedAt && (
                      <div className="text-[11px] text-gray-500">
                        Timestamp: {new Date(selectedPoint.pinnedAt).toLocaleTimeString()}
                      </div>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            </>
          )}
        </MapContainer>
      </div>
    </div>
  );
};

export default SmartBinMap;
