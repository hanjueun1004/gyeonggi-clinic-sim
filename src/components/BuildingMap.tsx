import { useEffect, useRef } from "react";
import L from "leaflet";
import type { BuildingV4 } from "../v4";

export interface MapCompetitor { lat: number; lng: number; cat: string }

export function BuildingMap({
  hub,
  hubLabel,
  buildings,
  selectedBuildingId,
  pin,
  competitors,
  onPickBuilding,
  onPickPin,
}: {
  hub: { lat: number; lng: number };
  hubLabel: string;
  buildings: BuildingV4[];
  selectedBuildingId: string | null;
  pin: { lat: number; lng: number } | null;
  competitors: MapCompetitor[];
  onPickBuilding: (id: string) => void;
  onPickPin: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const pinCb = useRef(onPickPin);
  pinCb.current = onPickPin;
  const bldCb = useRef(onPickBuilding);
  bldCb.current = onPickBuilding;
  const siteKey = buildings[0]?.id ?? "";

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false, scrollWheelZoom: false }).setView([hub.lat, hub.lng], 15);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 19,
    }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => pinCb.current(e.latlng.lat, e.latlng.lng));
    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 후보지(건물 세트)가 바뀌면 화면 맞춤
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const b = L.latLngBounds([[hub.lat, hub.lng], ...buildings.map((x) => [x.lat, x.lng] as L.LatLngTuple)]);
    map.fitBounds(b, { padding: [36, 36], maxZoom: 16, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);

  useEffect(() => {
    const map = mapRef.current;
    const g = groupRef.current;
    if (!map || !g) return;
    g.clearLayers();

    L.circle([hub.lat, hub.lng], { radius: 1000, color: "#0071E3", weight: 1, dashArray: "4 4", fill: false, interactive: false }).addTo(g);
    L.marker([hub.lat, hub.lng], {
      interactive: false,
      icon: L.divIcon({
        className: "",
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        html: '<div style="width:14px;height:14px;border-radius:3px;background:#1D1D1F;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3)"></div>',
      }),
    }).bindTooltip(hubLabel, { direction: "top" }).addTo(g);

    const focus = pin ?? buildings.find((b) => b.id === selectedBuildingId) ?? null;
    if (focus) {
      L.circle([focus.lat, focus.lng], { radius: 1000, color: "#0071E3", weight: 1.5, fillColor: "#0071E3", fillOpacity: 0.06, interactive: false }).addTo(g);
    }

    competitors.forEach((c) => {
      const km = c.cat === "km" || c.cat === "km_hosp";
      L.circleMarker([c.lat, c.lng], {
        radius: km ? 5 : 3.5,
        color: "#fff",
        weight: 1,
        fillColor: km ? "#FF3B30" : "#8E8E93",
        fillOpacity: 0.9,
        interactive: false,
      }).addTo(g);
    });

    buildings.forEach((b, i) => {
      const sel = !pin && b.id === selectedBuildingId;
      const size = sel ? 30 : 24;
      const icon = L.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:8px;background:' + (sel ? "#0071E3" : "#FFFFFF") + ';color:' + (sel ? "#FFFFFF" : "#0071E3") + ';border:2px solid #0071E3;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.2)">' + String.fromCharCode(65 + i) + "</div>",
      });
      L.marker([b.lat, b.lng], { icon })
        .on("click", (e) => { L.DomEvent.stopPropagation(e); bldCb.current(b.id); })
        .bindTooltip("<strong>" + b.buildingName + "</strong>", { direction: "top", offset: [0, -12] })
        .addTo(g);
    });

    if (pin) {
      L.marker([pin.lat, pin.lng], {
        icon: L.divIcon({
          className: "",
          iconSize: [26, 34],
          iconAnchor: [13, 32],
          html: '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#0071E3;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.3)"></div>',
        }),
      }).bindTooltip("직접 지정한 위치", { direction: "top", offset: [0, -30] }).addTo(g);
    }
  }, [hub, hubLabel, buildings, selectedBuildingId, pin, competitors]);

  return (
    <div style={{ overflow: "hidden", height: 300, position: "relative", borderRadius: 14 }}>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
