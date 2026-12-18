import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SiteData } from "../engine";
import { fmtManwon } from "../engine";

export interface RankedSite {
  site: SiteData;
  survived: number;
  finalCash: number;
  marginRatio: number;
  rentRatio: number;
  bottleneck: string;
  bottleneckWait: number;
  tier: "safe" | "warn" | "danger";
}

export function GyeonggiMap({
  items,
  selectedId,
  onSelect,
}: {
  items: RankedSite[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      scrollWheelZoom: false,
    }).setView([37.41, 127.06], 10);

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const bounds: L.LatLngTuple[] = [];
    items.forEach((item, idx) => {
      const isSelected = item.site.id === selectedId;
      const color =
        item.tier === "safe" ? "#34C759" : item.tier === "warn" ? "#FF9500" : "#FF3B30";

      bounds.push([item.site.lat, item.site.lng]);

      if (isSelected) {
        L.circle([item.site.lat, item.site.lng], {
          radius: 1000,
          color: "#0071E3",
          weight: 1.5,
          fillColor: "#0071E3",
          fillOpacity: 0.08,
        }).addTo(group);
      }

      const size = isSelected ? 34 : 26;
      const icon = L.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div style="
          width:${size}px;height:${size}px;border-radius:50%;
          background:${isSelected ? "#0071E3" : color};
          color:#FFFFFF;font-weight:700;font-size:${isSelected ? 13 : 11}px;
          display:flex;align-items:center;justify-content:center;
          border:2.5px solid #FFFFFF;
          box-shadow:0 3px 10px rgba(0,0,0,0.22);
          transition:transform 160ms ease;
        ">${idx + 1}</div>`,
      });

      const marker = L.marker([item.site.lat, item.site.lng], { icon })
        .on("click", () => onSelect(item.site.id))
        .bindTooltip(
          `<strong>${item.site.name}</strong> · 생존 ${item.survived}/20 · ${fmtManwon(item.finalCash)}`,
          { direction: "top", offset: [0, -14] }
        );
      marker.addTo(group);
    });

    if (bounds.length > 0) {
      map.flyToBounds(bounds, { padding: [34, 34], maxZoom: 12, duration: 0.6 });
    }
  }, [items, selectedId, onSelect]);

  return (
    <div
      className="apple-card"
      style={{ overflow: "hidden", height: 290, position: "relative" }}
    >
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
