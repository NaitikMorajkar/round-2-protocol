import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Navigation, Route } from 'lucide-react';
import { MumbaiLocation } from '../types';
import { interpolatePolyline } from '../engines/geoUtils';
import { MUMBAI_LOCATIONS } from '../data/mumbaiLocations';
import { useApp } from '../context/AppContext';

interface MumbaiMapProps {
  pickup?: MumbaiLocation;
  destination?: MumbaiLocation;
  routePoints?: [number, number][];
  secondaryPickup?: MumbaiLocation;
  secondaryDestination?: MumbaiLocation;
  distanceKm?: number;
  estimatedMinutes?: number;
  tripProgress?: number; // 0-100 for animated vehicle marker
  showVehicle?: boolean;
  isDemoRoute?: boolean;
  heightClass?: string;
  onSelectLocation?: (loc: MumbaiLocation) => void;
  showSearchBar?: boolean;
}

function makePinIcon(bg: string, ring: string, label: string) {
  return L.divIcon({
    className: 'ridesync-custom-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:0 0 0 4px ${ring}, 0 6px 16px rgba(0,0,0,0.28);color:#fff;font-size:11px;font-weight:700;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

function makeVehicleIcon() {
  return L.divIcon({
    className: 'ridesync-vehicle-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(16,185,129,0.24), 0 8px 22px rgba(5,150,105,0.45);color:#fff;">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.3-4.3A2 2 0 0 0 14 4.5H10a2 2 0 0 0-1.7 1.2L6 10l-2.5 1.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2"/>
        <circle cx="7" cy="17" r="2"/>
        <circle cx="17" cy="17" r="2"/>
      </svg>
    </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

export function MumbaiMap({
  pickup,
  destination,
  routePoints = [],
  secondaryPickup,
  secondaryDestination,
  distanceKm,
  estimatedMinutes,
  tripProgress = 0,
  showVehicle = false,
  isDemoRoute = true,
  heightClass = 'h-[360px]',
  onSelectLocation,
  showSearchBar = false,
}: MumbaiMapProps) {
  const { theme } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const filteredLocations = MUMBAI_LOCATIONS.filter((loc) =>
    `${loc.name} ${loc.area} ${loc.landmark}`
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase())
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [19.045, 72.855],
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    tileLayerRef.current = L.tileLayer(theme === 'dark' ? DARK_TILES : LIGHT_TILES, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 180);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      clearTimeout(timer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      vehicleMarkerRef.current = null;
    };
  }, []);

  // Swap basemap tiles cleanly on light/dark theme toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(theme === 'dark' ? DARK_TILES : LIGHT_TILES, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [theme]);

  // Draw markers & route polyline when props update
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    vehicleMarkerRef.current = null;

    const boundsPoints: L.LatLngExpression[] = [];

    if (routePoints.length >= 2) {
      // Soft ambient corridor glow
      L.polyline(routePoints, {
        color: '#10B981',
        weight: 10,
        opacity: theme === 'dark' ? 0.22 : 0.18,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      // Crisp core route line
      L.polyline(routePoints, {
        color: theme === 'dark' ? '#34D399' : '#059669',
        weight: 4,
        opacity: 0.96,
        dashArray: isDemoRoute ? '8 7' : undefined,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      // Progress traversed overlay when simulating live ride
      if (showVehicle && tripProgress > 0) {
        const sliceCount = Math.max(2, Math.ceil((tripProgress / 100) * routePoints.length));
        const traversed = routePoints.slice(0, sliceCount);
        L.polyline(traversed, {
          color: theme === 'dark' ? '#6EE7B7' : '#047857',
          weight: 5,
          opacity: 1,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(group);
      }

      routePoints.forEach((pt) => boundsPoints.push(pt));
    }

    if (pickup) {
      const m = L.marker([pickup.lat, pickup.lng], {
        icon: makePinIcon('#059669', 'rgba(16,185,129,0.22)', 'A'),
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;"><strong>Pickup · ${pickup.name}</strong><br/><span style="opacity:0.75;">${pickup.landmark}</span></div>`
        )
        .addTo(group);
      boundsPoints.push(m.getLatLng());
    }

    if (destination) {
      const m = L.marker([destination.lat, destination.lng], {
        icon: makePinIcon(
          theme === 'dark' ? '#F3F5F7' : '#101418',
          theme === 'dark' ? 'rgba(243,245,247,0.2)' : 'rgba(16,20,24,0.18)',
          'B'
        ),
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;"><strong>Drop · ${destination.name}</strong><br/><span style="opacity:0.75;">${destination.landmark}</span></div>`
        )
        .addTo(group);
      // Adjust dark mode pin B text contrast directly via popup/re-render
      if (theme === 'dark') {
        m.setIcon(
          L.divIcon({
            className: 'ridesync-custom-pin',
            html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#F3F5F7;border:2.5px solid #0A0D11;box-shadow:0 0 0 4px rgba(243,245,247,0.22), 0 6px 16px rgba(0,0,0,0.45);color:#0A0D11;font-size:11px;font-weight:700;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">B</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
            popupAnchor: [0, -16],
          })
        );
      }
      boundsPoints.push(m.getLatLng());
    }

    if (secondaryPickup && (!pickup || secondaryPickup.id !== pickup.id)) {
      const m = L.marker([secondaryPickup.lat, secondaryPickup.lng], {
        icon: makePinIcon('#0284C7', 'rgba(2,132,199,0.2)', 'P'),
      })
        .bindPopup(
          `<div style="font-size:12px;"><strong>Your Pickup · ${secondaryPickup.name}</strong></div>`
        )
        .addTo(group);
      boundsPoints.push(m.getLatLng());
    }

    if (secondaryDestination && (!destination || secondaryDestination.id !== destination.id)) {
      const m = L.marker([secondaryDestination.lat, secondaryDestination.lng], {
        icon: makePinIcon('#0F766E', 'rgba(15,118,110,0.2)', 'D'),
      })
        .bindPopup(
          `<div style="font-size:12px;"><strong>Your Drop · ${secondaryDestination.name}</strong></div>`
        )
        .addTo(group);
      boundsPoints.push(m.getLatLng());
    }

    if (showVehicle && routePoints.length >= 2) {
      const pos = interpolatePolyline(routePoints, tripProgress);
      vehicleMarkerRef.current = L.marker(pos, {
        icon: makeVehicleIcon(),
        zIndexOffset: 500,
      })
        .bindPopup(
          `<div style="font-size:12px;"><strong>RideSync Vehicle</strong><br/>Trip progress: ${Math.round(tripProgress)}%</div>`
        )
        .addTo(group);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [48, 48],
        maxZoom: 14,
      });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    }
  }, [
    pickup,
    destination,
    routePoints,
    secondaryPickup,
    secondaryDestination,
    showVehicle,
    isDemoRoute,
    theme,
  ]);

  // Smoothly update vehicle position without refitting bounds
  useEffect(() => {
    if (!showVehicle || routePoints.length < 2) return;
    if (vehicleMarkerRef.current) {
      const pos = interpolatePolyline(routePoints, tripProgress);
      vehicleMarkerRef.current.setLatLng(pos);
      vehicleMarkerRef.current.setPopupContent(
        `<div style="font-size:12px;"><strong>RideSync Vehicle</strong><br/>Trip progress: ${Math.round(tripProgress)}%</div>`
      );
    }
  }, [tripProgress, showVehicle, routePoints]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (routePoints.length >= 2) {
      map.fitBounds(L.latLngBounds(routePoints), {
        padding: [48, 48],
        maxZoom: 14,
      });
    } else if (pickup && destination) {
      map.fitBounds(
        L.latLngBounds([
          [pickup.lat, pickup.lng],
          [destination.lat, destination.lng],
        ]),
        { padding: [48, 48] }
      );
    } else {
      map.setView([19.045, 72.855], 12);
    }
  };

  return (
    <div className="relative rounded-2xl overflow-hidden surface-card">
      {showSearchBar && onSelectLocation && (
        <div className="absolute top-3 left-14 right-14 z-[450] max-w-[260px]">
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder="Jump to Mumbai hub..."
              aria-label="Search Mumbai location on map"
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl glass-panel text-[#101418] dark:text-[#F3F5F7] placeholder:text-[#707A85] shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            />
            {showDropdown && filteredLocations.length > 0 && (
              <div className="mt-1.5 rounded-xl bg-white dark:bg-[#161C24] border border-black/10 dark:border-white/10 shadow-xl max-h-52 overflow-y-auto">
                {filteredLocations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onMouseDown={() => {
                      onSelectLocation(loc);
                      setSearchQuery(loc.name);
                      setShowDropdown(false);
                      mapRef.current?.flyTo([loc.lat, loc.lng], 14, { duration: 0.75 });
                    }}
                    className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-b last:border-b-0 border-black/5 dark:border-white/5 cursor-pointer transition-colors"
                  >
                    <p className="font-semibold text-[#101418] dark:text-[#F3F5F7]">{loc.name}</p>
                    <p className="text-[11px] text-[#525B65] dark:text-[#98A2AE]">{loc.area} · {loc.landmark}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div ref={containerRef} className={`w-full ${heightClass}`} />

      <button
        type="button"
        onClick={handleRecenter}
        title="Fit route in view"
        aria-label="Fit route in view"
        className="absolute top-3 right-3 z-[450] w-9 h-9 rounded-xl glass-panel flex items-center justify-center text-[#101418] dark:text-[#F3F5F7] shadow-md hover:scale-105 transition-transform cursor-pointer"
      >
        <Crosshair className="w-4 h-4" />
      </button>

      {/* Bottom floating telemetry bar (clean unboxed metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2.5 bg-white dark:bg-[#11161C] border-t border-black/8 dark:border-white/8 text-xs text-[#525B65] dark:text-[#98A2AE]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          {typeof distanceKm === 'number' && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#101418] dark:text-[#F3F5F7]">
              <Navigation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {distanceKm.toFixed(1)} km
            </span>
          )}
          {typeof estimatedMinutes === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span>~{estimatedMinutes} min</span>
            </>
          )}
          {pickup && destination && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline truncate max-w-[230px]">
                {pickup.name} → {destination.name}
              </span>
            </>
          )}
          {showVehicle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {Math.round(tripProgress)}% en route
              </span>
            </>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px]">
          <Route className="w-3 h-3 opacity-70" />
          {isDemoRoute ? 'Demo corridor route (Mumbai fallback)' : 'Live OSRM road route'}
        </span>
      </div>
    </div>
  );
}
