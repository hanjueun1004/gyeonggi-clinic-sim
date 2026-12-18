import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ALL_500_DESIGNS,
  CRISES,
  DEFAULT_DESIGN,
  DEFAULT_FLOW,
  SITES,
  fmtManwon,
  naverMapUrl,
  simulate36m,
  type DesignParams,
  type FlowConfig,
  type RegionKey,
  type SiteData,
} from "./engine";
import {
  AppleAreaChart,
  AppleSegmented,
  AppleSlider,
  AppleToggle,
  useSpringNumber,
} from "./components/AppleControls";
import { GyeonggiMap, type RankedSite } from "./components/GyeonggiMap";
import { ClinicFloorplan } from "./components/ClinicFloorplan";
import { V3Panel } from "./components/V3Panel";
import { DEFAULT_FIELD, V3_SITES, ahpScore, v3Adjust, fieldAccessMult, type FieldChecklist } from "./v3";
import { BuildingPanel, type BuildingEval } from "./components/BuildingPanel";
import { BUILDINGS, HUBS, applyLocToSite, computeLoc, defaultBuilding, havM, v4Adjust, type LocChoice, type LocMetrics } from "./v4";
import v4raw from "./v4data.json";

const V4_CATS = (v4raw as unknown as { cats: string[] }).cats;
const V4_POINTS: { lat: number; lng: number; cat: string }[] = (() => {
  const rows = (v4raw as unknown as { points: number[][] }).points;
  let a = 0, b = 0;
  return rows.map((r) => { a += r[0]; b += r[1]; return { lat: a / 1e5, lng: b / 1e5, cat: V4_CATS[r[2]] }; });
})();
const choiceOfBuilding = (siteId: string, id?: string): LocChoice => {
  const b = id ? BUILDINGS[siteId].find((x) => x.id === id) ?? defaultBuilding(siteId) : defaultBuilding(siteId);
  return { kind: "building", buildingId: b.id, lat: b.lat, lng: b.lng };
};

type TabKey = "sites" | "index" | "sim" | "flow" | "stress";

function statusColor(tier: "safe" | "warn" | "danger") {
  return tier === "safe" ? "#34C759" : tier === "warn" ? "#FF9500" : "#FF3B30";
}

export default function App() {
  const [region, setRegion] = useState<RegionKey>("gyeonggi");
  const [tab, setTab] = useState<TabKey>("sites");
  const [realisticMode, setRealisticMode] = useState<boolean>(true);
  const [selectedSiteId, setSelectedSiteId] = useState<string>("samsong");

  const regionSites = useMemo(() => SITES.filter((s) => s.region === region), [region]);

  const baseSite = useMemo(
    () => regionSites.find((s) => s.id === selectedSiteId) ?? regionSites[0],
    [regionSites, selectedSiteId]
  );

  const [overrides, setOverrides] = useState({
    p1km: baseSite.p1km,
    stationDistM: baseSite.stationDistM,
    busStops300m: baseSite.busStops300m,
    floor: baseSite.floor,
    block: baseSite.block,
    rent: baseSite.rent,
    deposit: baseSite.deposit,
  });

  const [design, setDesign] = useState<DesignParams>(DEFAULT_DESIGN);
  const [flowCfg] = useState<FlowConfig>(DEFAULT_FLOW);
  const [selectedCrisisId, setSelectedCrisisId] = useState<string>("c02");
  const [openGroup, setOpenGroup] = useState<"loc" | "ops" | "fin">("loc");
  const [fieldBySite, setFieldBySite] = useState<Record<string, FieldChecklist>>({});
  const field = fieldBySite[baseSite.id] ?? DEFAULT_FIELD;
  const setField = (f: FieldChecklist) => setFieldBySite((p) => ({ ...p, [baseSite.id]: f }));
  const [locBySite, setLocBySite] = useState<Record<string, LocChoice>>({});
  const [pinElev, setPinElev] = useState<Record<string, number>>({});
  const [pinNote, setPinNote] = useState<string | null>(null);
  const [distTouched, setDistTouched] = useState(false);
  const locOf = (id: string): LocChoice => locBySite[id] ?? choiceOfBuilding(id);
  const pinKey = (c: LocChoice) => c.lat.toFixed(5) + "," + c.lng.toFixed(5);
  const metricsOf = (id: string): LocMetrics => {
    const c = locOf(id);
    return computeLoc(id, c, c.kind === "pin" ? pinElev[pinKey(c)] ?? null : null);
  };
  // 지도 핀의 표고는 Open-Meteo에서 조회 (건물 표고는 사전 계산값 사용)
  const activeChoice = locOf(baseSite.id);
  const activePinKey = activeChoice.kind === "pin" ? pinKey(activeChoice) : null;
  useEffect(() => {
    if (!activePinKey || pinElev[activePinKey] !== undefined) return;
    const [la, ln] = activePinKey.split(",");
    let cancelled = false;
    fetch(`https://api.open-meteo.com/v1/elevation?latitude=${la}&longitude=${ln}`)
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && Array.isArray(j?.elevation)) setPinElev((p) => ({ ...p, [activePinKey]: Number(j.elevation[0]) }));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [activePinKey, pinElev]);

  const adj = (id: string) => {
    const f = fieldBySite[id] ?? DEFAULT_FIELD;
    return realisticMode ? v4Adjust(id, metricsOf(id), f, fieldAccessMult(f)) : v3Adjust(id, f);
  };
  const locSite = (s: SiteData): SiteData => (realisticMode ? applyLocToSite(s, metricsOf(s.id)) : s);

  const selectSite = useCallback((id: string) => {
    setSelectedSiteId(id);
    setDistTouched(false);
    setPinNote(null);
    const s = SITES.find((x) => x.id === id);
    if (s) {
      setOverrides({
        p1km: s.p1km,
        stationDistM: s.stationDistM,
        busStops300m: s.busStops300m,
        floor: s.floor,
        block: s.block,
        rent: s.rent,
        deposit: s.deposit,
      });
    }
  }, []);

  const switchRegion = useCallback((r: RegionKey) => {
    setRegion(r);
    const first = SITES.find((x) => x.region === r);
    if (first) selectSite(first.id);
  }, [selectSite]);

  const activeMetrics = useMemo(
    () => metricsOf(baseSite.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseSite.id, locBySite, pinElev, realisticMode]
  );
  const activeSite: SiteData = useMemo(() => {
    const loc = realisticMode ? applyLocToSite(baseSite, activeMetrics) : baseSite;
    return { ...loc, ...overrides, stationDistM: distTouched ? overrides.stationDistM : loc.stationDistM };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseSite, overrides, activeMetrics, realisticMode, distTouched]);

  // 6개 후보지 순위 계산
  const rankedSites: RankedSite[] = useMemo(() => {
    return regionSites.map((s0) => {
      const s = locSite(s0);
      const base = simulate36m(s, DEFAULT_DESIGN, DEFAULT_FLOW, realisticMode, undefined, false, adj(s.id));
      let survived = 0;
      for (const c of CRISES) {
        if (simulate36m(s, DEFAULT_DESIGN, DEFAULT_FLOW, realisticMode, c, false, adj(s.id)).finalCash > 0) {
          survived++;
        }
      }
      const tier: "safe" | "warn" | "danger" =
        survived >= 16 ? "safe" : survived >= 6 ? "warn" : "danger";
      return {
        site: s,
        survived,
        finalCash: base.finalCash,
        marginRatio: base.marginRatio,
        rentRatio: base.rentRatio,
        bottleneck: base.flow.bottleneck,
        bottleneckWait: base.flow.bottleneckWait,
        tier,
      };
    }).sort((a, b) => (b.survived !== a.survived ? b.survived - a.survived : b.finalCash - a.finalCash));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionSites, realisticMode, fieldBySite, locBySite, pinElev]);

  // 현재 사이트 시뮬레이션
  const currentSim = useMemo(
    () => simulate36m(activeSite, design, flowCfg, realisticMode, undefined, true, adj(activeSite.id)),
    [activeSite, design, flowCfg, realisticMode, fieldBySite, locBySite, pinElev]
  );

  const currentCrises = useMemo(() => {
    return CRISES.map((c) => {
      const r = simulate36m(activeSite, design, flowCfg, realisticMode, c, c.id === selectedCrisisId, adj(activeSite.id));
      return {
        crisis: c,
        finalCash: r.finalCash,
        depletionMonth: r.depletionMonth,
        survived: r.finalCash > 0,
        series: r.series,
      };
    });
  }, [activeSite, design, flowCfg, realisticMode, selectedCrisisId, fieldBySite, locBySite, pinElev]);

  const survivedCount = useMemo(
    () => currentCrises.filter((x) => x.survived).length,
    [currentCrises]
  );

  // 500개 대안 Top 5
  const top5Designs = useMemo(() => {
    const list = ALL_500_DESIGNS.map((d) => {
      const b = simulate36m(activeSite, d, flowCfg, realisticMode, undefined, false, adj(activeSite.id));
      let surv = 0;
      for (const c of CRISES) {
        if (simulate36m(activeSite, d, flowCfg, realisticMode, c, false, adj(activeSite.id)).finalCash > 0) surv++;
      }
      return { design: d, survived: surv, finalCash: b.finalCash, marginRatio: b.marginRatio };
    });
    list.sort((a, b) => (b.survived !== a.survived ? b.survived - a.survived : b.finalCash - a.finalCash));
    return list.slice(0, 5);
  }, [activeSite, flowCfg, realisticMode, fieldBySite, locBySite, pinElev]);

  // ±30% 민감도
  const sensitivity = useMemo(() => {
    const baseCash = currentSim.finalCash;
    const rows = [
      {
        label: "반경 1km 인구 (±30%)",
        low: simulate36m({ ...activeSite, p1km: activeSite.p1km * 0.7 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
        high: simulate36m({ ...activeSite, p1km: activeSite.p1km * 1.3 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
      },
      {
        label: "월 임대료 (±30%)",
        low: simulate36m({ ...activeSite, rent: activeSite.rent * 1.3 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
        high: simulate36m({ ...activeSite, rent: activeSite.rent * 0.7 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
      },
      {
        label: "300m 경쟁 1곳 추가",
        low: simulate36m(activeSite, design, flowCfg, realisticMode, CRISES[0], false, adj(activeSite.id)).finalCash,
        high: baseCash,
      },
      {
        label: "역 도보 거리 (±30%)",
        low: simulate36m({ ...activeSite, stationDistM: activeSite.stationDistM * 1.3 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
        high: simulate36m({ ...activeSite, stationDistM: activeSite.stationDistM * 0.7 }, design, flowCfg, realisticMode, undefined, false, adj(activeSite.id)).finalCash,
      },
    ];
    const maxSwing = Math.max(1, ...rows.map((r) => Math.abs(r.high - r.low)));
    return rows.map((r) => ({
      ...r,
      swing: Math.abs(r.high - r.low),
      pct: Math.round((Math.abs(r.high - r.low) / maxSwing) * 100),
    }));
  }, [activeSite, design, flowCfg, realisticMode, currentSim.finalCash]);

  const buildingEvals: BuildingEval[] = useMemo(() => {
    const f = fieldBySite[baseSite.id] ?? DEFAULT_FIELD;
    return BUILDINGS[baseSite.id].map((b) => {
      const c: LocChoice = { kind: "building", buildingId: b.id, lat: b.lat, lng: b.lng };
      const m = computeLoc(baseSite.id, c);
      const s = applyLocToSite(baseSite, m);
      const a = realisticMode ? v4Adjust(baseSite.id, m, f, fieldAccessMult(f)) : v3Adjust(baseSite.id, f);
      const r = simulate36m(s, DEFAULT_DESIGN, DEFAULT_FLOW, realisticMode, undefined, false, a);
      let surv = 0;
      for (const cr of CRISES) if (simulate36m(s, DEFAULT_DESIGN, DEFAULT_FLOW, realisticMode, cr, false, a).finalCash > 0) surv++;
      return { b, cash: r.finalCash, survived: surv };
    });
  }, [baseSite, fieldBySite, realisticMode]);

  const chooseBuilding = useCallback((id: string) => {
    setLocBySite((p) => ({ ...p, [baseSite.id]: choiceOfBuilding(baseSite.id, id) }));
    setDistTouched(false);
    setPinNote(null);
  }, [baseSite.id]);
  const pickPin = useCallback((lat: number, lng: number) => {
    const hub = HUBS[baseSite.id];
    if (havM(hub.lat, hub.lng, lat, lng) > 1500) {
      setPinNote("기준점에서 1.5km 안쪽을 눌러 주세요. 그 밖은 경쟁 기관 데이터가 부족합니다.");
      return;
    }
    setPinNote(null);
    setLocBySite((p) => ({ ...p, [baseSite.id]: { kind: "pin", lat, lng } }));
    setDistTouched(false);
  }, [baseSite.id]);
  const resetLoc = useCallback(() => {
    setLocBySite((p) => ({ ...p, [baseSite.id]: choiceOfBuilding(baseSite.id) }));
    setDistTouched(false);
  }, [baseSite.id]);
  const mapCompetitors = useMemo(() => {
    const hub = HUBS[baseSite.id];
    return V4_POINTS.filter((p) => havM(hub.lat, hub.lng, p.lat, p.lng) <= 1600);
  }, [baseSite.id]);
  const accessIndex = useMemo(() => {
    const s = activeSite;
    const bus = Math.min(1, 0.7 + 0.1 * s.busStops300m);
    const fl = ({ 1: 1.0, 2: 0.82, 3: 0.72, 4: 0.65 } as Record<number, number>)[Math.min(4, Math.max(1, s.floor))] ?? 0.65;
    const blk = ({ corner: 1.12, middle: 1.0, alley: 0.78 } as Record<string, number>)[s.block] ?? 1.0;
    const am = realisticMode ? adj(s.id).accessMult : 1;
    const sc = realisticMode ? (s.avgSlopePct < 2 ? 1 : s.avgSlopePct < 4.5 ? 0.93 : 0.82) : 1;
    return (0.45 + 0.55 * Math.exp(-s.stationDistM / 600)) * bus * fl * blk * (1 + Math.min(0.15, s.frontageM * 0.012)) * (1 + Math.min(0.08, s.parking * 0.01)) * am * sc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSite, fieldBySite, locBySite, pinElev, realisticMode]);

  const buildingPanel = (
    <BuildingPanel
      siteId={baseSite.id}
      siteName={baseSite.name}
      station={baseSite.station}
      hub={HUBS[baseSite.id]}
      choice={locOf(baseSite.id)}
      metrics={activeMetrics}
      evals={buildingEvals}
      competitors={mapCompetitors}
      pinNote={pinNote}
      cash={currentSim.finalCash}
      survived={survivedCount}
      bepMonth={currentSim.bepMonth}
      ahp={ahpScore({ ...activeSite, stationDistM: activeMetrics.walkToHubM }, field, currentSim.rentRatio, activeMetrics.gapIndex).total}
      aAccess={accessIndex}
      cComp={{ pain: 1 / (1 + activeMetrics.painPress), skin: 1 / (1 + activeMetrics.skinPress) }}
      onChooseBuilding={chooseBuilding}
      onReset={resetLoc}
      onPickPin={pickPin}
    />
  );

  const animCash = useSpringNumber(currentSim.finalCash, 0.34);
  const animSurv = useSpringNumber(survivedCount, 0.28);
  const animMargin = useSpringNumber(currentSim.marginRatio * 100, 0.3);

  const selectedCrisis = useMemo(
    () => currentCrises.find((x) => x.crisis.id === selectedCrisisId) ?? currentCrises[0],
    [currentCrises, selectedCrisisId]
  );

  const updateShare = (field: "pain" | "fatigue", val: number) => {
    setDesign((prev) => {
      const nextPain = field === "pain" ? val : prev.painShare;
      const maxFatigue = Math.max(0.05, Number((0.95 - nextPain).toFixed(2)));
      const nextFatigue = field === "fatigue" ? Math.min(val, maxFatigue) : Math.min(prev.fatigueShare, maxFatigue);
      const nextSkin = Math.max(0.05, Number((1 - nextPain - nextFatigue).toFixed(2)));
      return { ...prev, painShare: nextPain, fatigueShare: nextFatigue, skinShare: nextSkin };
    });
  };

  return (
    <div>
      {/* Apple Translucent Sticky Header */}
      <header className="sticky-header apple-glass">
        <div className="sticky-inner">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <h1 style={{ margin: 0, fontSize: "1.16rem", fontWeight: 700, letterSpacing: "-0.025em" }}>
                {region === "gyeonggi" ? "경기권" : "원주권"} 한의원 개원 시뮬레이터
              </h1>
              <div style={{ fontSize: "0.78rem", color: "#6E6E73" }}>
                v4 · 실제 건물 위치 · 교차경쟁 · 2SFCA 공급공백 · 주민특성 · AHP
              </div>
            </div>
            <button
              type="button"
              className="apple-press"
              onClick={() => setRealisticMode((v) => !v)}
              style={{
                minHeight: 36,
                padding: "6px 12px",
                borderRadius: 999,
                border: "1px solid rgba(0,0,0,0.08)",
                background: realisticMode ? "#0071E3" : "#FFFFFF",
                color: realisticMode ? "#FFFFFF" : "#1D1D1F",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {realisticMode ? "실전 보정 ON" : "원안 명세"}
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ maxWidth: 220 }}>
            <AppleSegmented<RegionKey>
              compact
              options={[
                { value: "gyeonggi", label: "경기권 (6)" },
                { value: "wonju", label: "원주권 (6)" },
              ]}
              value={region}
              onChange={switchRegion}
            />
            </div>
            <AppleSegmented<TabKey>
            options={[
              { value: "sites", label: "후보지" },
              { value: "index", label: "지수" },
              { value: "sim", label: "시뮬" },
              { value: "flow", label: "동선" },
              { value: "stress", label: "위기" },
            ]}
            value={tab}
            onChange={setTab}
          />
          </div>
        </div>
      </header>

      <main className="apple-shell" style={{ paddingTop: 20 }}>
        {/* ===================================================== */}
        {/* 1. 후보지 뷰 */}
        {/* ===================================================== */}
        {tab === "sites" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <GyeonggiMap
              items={rankedSites}
              selectedId={selectedSiteId}
              onSelect={(id) => selectSite(id)}
            />

            {buildingPanel}

            <div className="site-grid">
              {rankedSites.map((item, idx) => {
                const s = item.site;
                const active = s.id === selectedSiteId;
                const col = statusColor(item.tier);
                return (
                  <article
                    key={s.id}
                    className="apple-card apple-press"
                    onClick={() => selectSite(s.id)}
                    style={{
                      padding: "20px 22px",
                      cursor: "pointer",
                      borderColor: active ? "#0071E3" : "rgba(0,0,0,0.06)",
                      borderWidth: active ? 1.5 : 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    {/* Header row */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                      <div>
                        <div style={{ fontSize: "0.78rem", color: "#86868B", fontWeight: 500 }}>
                          {idx + 1}위 · {s.station} · {s.dong}
                        </div>
                        <h2 style={{ margin: "2px 0 0", fontSize: "1.22rem", fontWeight: 700, letterSpacing: "-0.025em" }}>
                          {s.name}
                        </h2>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="apple-num" style={{ fontSize: "1.55rem", fontWeight: 700, color: col }}>
                          {item.survived}
                          <span style={{ fontSize: "0.9rem", fontWeight: 500, color: "#86868B" }}>/20</span>
                        </div>
                        <div className="apple-num" style={{ fontSize: "0.85rem", fontWeight: 600, color: item.finalCash >= 0 ? "#1D1D1F" : "#FF3B30" }}>
                          36M {fmtManwon(item.finalCash)}
                        </div>
                      </div>
                    </div>

                    {/* Clean hairline data rows — NO nested cards */}
                    <div style={{ borderTop: "1px solid rgba(0,0,0,0.06)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10, rowGap: 2, color: "#1D1D1F" }}>
                        <span style={{ color: "#6E6E73", whiteSpace: "nowrap" }}>반경 1km 경쟁 (v3)</span>
                        <span className="apple-num" style={{ fontWeight: 600 }}>
                          한의 {V3_SITES[s.id].competition.km + V3_SITES[s.id].competition.kmHosp} · 통증 {V3_SITES[s.id].competition.painTotal} · 피부 {V3_SITES[s.id].competition.skinTotal}
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10, rowGap: 2 }}>
                        <span style={{ color: "#6E6E73", whiteSpace: "nowrap" }}>최근 3년 폐업률</span>
                        <span className="apple-num" style={{ fontWeight: 600, color: s.kmCloseRate3y >= 5 ? "#FF3B30" : "#1D1D1F" }}>
                          한의원 {s.kmCloseRate3y}% · 동네 전체 {s.totalMedCloseRate3y}%
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10, rowGap: 2 }}>
                        <span style={{ color: "#6E6E73", whiteSpace: "nowrap" }}>경사도 · 도보</span>
                        <span className="apple-num" style={{ fontWeight: 500 }}>
                          {s.avgSlopePct}% ({s.slopeLabel}, Δ{s.avgElevDiffM}m) · 보행 {s.walkScore}점
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10, rowGap: 2 }}>
                        <span style={{ color: "#6E6E73", whiteSpace: "nowrap" }}>일평균 승하차 · 임대료</span>
                        <span className="apple-num" style={{ fontWeight: 500 }}>
                          {(s.dailyRidership / 10000).toFixed(1)}만명 · {s.rent}만 ({(item.rentRatio * 100).toFixed(0)}%)
                        </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10, rowGap: 2, fontSize: "0.84rem", borderTop: "1px solid rgba(0,0,0,0.06)", paddingTop: 10 }}>
                      <span style={{ color: "#6E6E73", whiteSpace: "nowrap" }}>2SFCA 공급공백 · AHP 기본</span>
                      <span className="apple-num" style={{ fontWeight: 600 }}>
                        {V3_SITES[s.id].sfca.gapIndex.toFixed(2)}배 · {ahpScore(s, fieldBySite[s.id] ?? DEFAULT_FIELD, item.rentRatio).total.toFixed(1)}점
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                      <button
                        type="button"
                        className="apple-press"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectSite(s.id);
                          setTab("sim");
                        }}
                        style={{
                          flex: 1,
                          minHeight: 42,
                          borderRadius: 12,
                          border: "none",
                          background: "#0071E3",
                          color: "#FFFFFF",
                          fontSize: "0.86rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        시뮬레이션 열기
                      </button>
                      <a
                        href={naverMapUrl(s.naverQuery)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="apple-press"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          minHeight: 42,
                          padding: "0 14px",
                          borderRadius: 12,
                          border: "1px solid rgba(0,0,0,0.09)",
                          background: "#F5F5F7",
                          color: "#1D1D1F",
                          fontSize: "0.84rem",
                          fontWeight: 600,
                          textDecoration: "none",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        네이버 지도 ↗
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>

            <div style={{ fontSize: "0.78rem", color: "#86868B", lineHeight: 1.6, padding: "4px 4px 0" }}>
              실측 출처: 공공데이터포털 지방행정 인허가정보(2026-08-22 기준 경기·강원 의원·병원 개폐업 원본), Open-Meteo 고도 API(2026-12-18 실측), 서울 열린데이터광장·신분당선·GTX-A/SRT 역별 일평균 승하차(2025~2026), 행정안전부 주민등록인구(2026.05~11), 한국부동산원 임대동향(2026 Q2~Q3). 반경 1km 유효인구·2층 30평 추정 월세는 가정 입력값입니다.
            </div>
          </div>
        )}

        {tab === "index" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
              {regionSites.map((s) => {
                const act = s.id === selectedSiteId;
                return (
                  <button key={s.id} type="button" className="apple-press" onClick={() => selectSite(s.id)}
                    style={{ minHeight: 38, padding: "0 14px", borderRadius: 999, border: act ? "none" : "1px solid rgba(0,0,0,0.08)", background: act ? "#1D1D1F" : "#FFFFFF", color: act ? "#FFFFFF" : "#1D1D1F", fontSize: "0.84rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                    {s.name}
                  </button>
                );
              })}
            </div>
            <V3Panel site={activeSite} field={field} onField={setField} rentRatio={currentSim.rentRatio} finalCash={currentSim.finalCash} survived={survivedCount} bepMonth={currentSim.bepMonth} />
            <section className="apple-card" style={{ padding: "20px 22px" }}>
              <h2 style={{ margin: "0 0 4px", fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>{region === "gyeonggi" ? "경기권" : "원주권"} v2 → v3 비교</h2>
              <div style={{ fontSize: "0.76rem", color: "#86868B", marginBottom: 6 }}>기본 설계안 기준 · 20개 위기 생존 / 36개월 누적현금</div>
              {[...regionSites].map((s) => V3_SITES[s.id]).sort((a, b) => (b.v3.survived - a.v3.survived) || (b.v3.finalCash - a.v3.finalCash)).map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: "1px solid rgba(0,0,0,0.06)", fontSize: "0.86rem" }}>
                  <span style={{ fontWeight: 600 }}>{r.name}</span>
                  <span className="apple-num" style={{ color: "#6E6E73", textAlign: "right", display: "flex", flexDirection: "column", whiteSpace: "nowrap" }}>
                    <span>v2 {r.v2.survived}/20 · {fmtManwon(r.v2.finalCash)}</span>
                    <b style={{ color: "#1D1D1F" }}>v3 {r.v3.survived}/20 · {fmtManwon(r.v3.finalCash)}</b>
                  </span>
                </div>
              ))}
            </section>
            <div style={{ fontSize: "0.76rem", color: "#86868B", lineHeight: 1.6, padding: "0 4px" }}>
              실측: 행정안전부 지방행정 인허가 의원·병원 개폐업 원본(경기·강원, 조회일 2026-08-22)의 기관명·좌표, 행정안전부 주민등록 행정동 인구·65세 이상 비율(2026.11), 국토부 실거래 기반 법정동 아파트 3.3㎡당 매매 중앙값(2026.01~12), 한국부동산원·청약홈 입주예정 물량.
              추정·가정: 일반의원 진료과목 키워드 분류와 분류 불가분 비율 추정, 좌표 결측 보정, 2SFCA 반경·감쇠·공급 가중치, 경쟁 가중치, 주민특성 연동 계수, AHP 가중치, 현장 점수표 기본값과 배수.
            </div>
          </div>
        )}

        {/* ===================================================== */}
        {/* 2. 실시간 시뮬레이터 뷰 */}
        {/* ===================================================== */}
        {tab === "sim" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* 후보지 빠른 선택 스트립 */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
              {regionSites.map((s) => {
                const act = s.id === selectedSiteId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className="apple-press"
                    onClick={() => selectSite(s.id)}
                    style={{
                      minHeight: 38,
                      padding: "0 14px",
                      borderRadius: 999,
                      border: act ? "none" : "1px solid rgba(0,0,0,0.08)",
                      background: act ? "#1D1D1F" : "#FFFFFF",
                      color: act ? "#FFFFFF" : "#1D1D1F",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>

            {/* KPI 요약 카드 (단일 평면, 중첩 없음) */}
            <section className="apple-card" style={{ padding: "22px 24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 16 }}>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "#86868B" }}>36개월 누적현금</div>
                  <div className="apple-num" style={{ fontSize: "1.65rem", fontWeight: 700, color: currentSim.finalCash >= 0 ? "#1D1D1F" : "#FF3B30", marginTop: 4 }}>
                    {fmtManwon(animCash)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "#86868B" }}>20개 위기 생존</div>
                  <div className="apple-num" style={{ fontSize: "1.65rem", fontWeight: 700, color: survivedCount >= 16 ? "#34C759" : survivedCount >= 6 ? "#FF9500" : "#FF3B30", marginTop: 4 }}>
                    {Math.round(animSurv)}<span style={{ fontSize: "1rem", color: "#86868B", fontWeight: 500 }}>/20</span>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "#86868B" }}>수요 여유율</div>
                  <div className="apple-num" style={{ fontSize: "1.65rem", fontWeight: 700, color: currentSim.marginRatio >= 1.3 ? "#34C759" : currentSim.marginRatio >= 1.0 ? "#FF9500" : "#FF3B30", marginTop: 4 }}>
                    {(animMargin / 100).toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "#86868B" }}>임대료 비율 · 병목</div>
                  <div className="apple-num" style={{ fontSize: "1.15rem", fontWeight: 700, color: currentSim.rentRatio > 0.15 ? "#FF3B30" : "#1D1D1F", marginTop: 8 }}>
                    {(currentSim.rentRatio * 100).toFixed(1)}% · {currentSim.flow.bottleneck}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                <AppleAreaChart
                  values={currentSim.series.map((p) => p.cash)}
                  depletionMonth={currentSim.depletionMonth}
                />
              </div>
            </section>

            {/* iOS Settings 스타일 그룹 전환 */}
            <AppleSegmented<"loc" | "ops" | "fin">
              compact
              options={[
                { value: "loc", label: "입지 · 상권" },
                { value: "ops", label: "진료 · 인력" },
                { value: "fin", label: "재무 · 보정" },
              ]}
              value={openGroup}
              onChange={setOpenGroup}
            />

            {openGroup === "loc" && (
              <div className="ios-group">
                <AppleSlider
                  label="반경 1km 상주인구"
                  sub={`실측 승하차 ${activeSite.dailyRidership.toLocaleString()}명 · 경사 ${activeSite.avgSlopePct}% (×${currentSim.slopeFactor})`}
                  value={overrides.p1km}
                  min={15000}
                  max={85000}
                  step={1000}
                  display={`${(overrides.p1km / 10000).toFixed(1)}만명`}
                  onChange={(v) => setOverrides((p) => ({ ...p, p1km: v }))}
                />
                <AppleSlider
                  label="역 도보 거리"
                  sub={activeSite.walkNote}
                  value={overrides.stationDistM}
                  min={50}
                  max={900}
                  step={10}
                  display={`${overrides.stationDistM}m`}
                  onChange={(v) => { setDistTouched(true); setOverrides((p) => ({ ...p, stationDistM: v })); }}
                />
                <AppleSlider
                  label="월 임대료"
                  sub={`실측 1층 기준 평당 ${activeSite.rent1FPerPyeong}만 · 공실 ${activeSite.vacancyPct}%`}
                  value={overrides.rent}
                  min={150}
                  max={750}
                  step={10}
                  display={`${overrides.rent}만원`}
                  onChange={(v) => setOverrides((p) => ({ ...p, rent: v }))}
                />
                <AppleSlider
                  label="보증금"
                  value={overrides.deposit}
                  min={1000}
                  max={15000}
                  step={500}
                  display={fmtManwon(overrides.deposit)}
                  onChange={(v) => setOverrides((p) => ({ ...p, deposit: v }))}
                />
                <div className="ios-row" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontSize: "0.9rem", fontWeight: 500 }}>층수</div>
                  <AppleSegmented
                    compact
                    options={[
                      { value: "1", label: "1층 (1.0)" },
                      { value: "2", label: "2층 (0.82)" },
                      { value: "3", label: "3층 (0.72)" },
                      { value: "4", label: "4층+ (0.65)" },
                    ]}
                    value={String(overrides.floor)}
                    onChange={(v) => setOverrides((p) => ({ ...p, floor: Number(v) }))}
                  />
                </div>
              </div>
            )}

            {openGroup === "ops" && (
              <div className="ios-group">
                <AppleSlider
                  label="통증 진료 비중"
                  sub={`피부 자동 보정 ${Math.round(design.skinShare * 100)}%`}
                  value={Math.round(design.painShare * 100)}
                  min={20}
                  max={80}
                  step={5}
                  display={`${Math.round(design.painShare * 100)}%`}
                  onChange={(v) => updateShare("pain", v / 100)}
                />
                <AppleSlider
                  label="만성피로 비중"
                  value={Math.round(design.fatigueShare * 100)}
                  min={5}
                  max={55}
                  step={5}
                  display={`${Math.round(design.fatigueShare * 100)}%`}
                  onChange={(v) => updateShare("fatigue", v / 100)}
                />
                <AppleSlider
                  label="침상 수"
                  value={design.beds}
                  min={3}
                  max={14}
                  step={1}
                  display={`${design.beds}베드`}
                  onChange={(v) => setDesign((p) => ({ ...p, beds: v }))}
                />
                <AppleSlider
                  label="데스크·보조 직원 수"
                  value={design.staff}
                  min={1}
                  max={5}
                  step={1}
                  display={`${design.staff}명 (월 ${design.salary}만)`}
                  onChange={(v) => setDesign((p) => ({ ...p, staff: v }))}
                />
              </div>
            )}

            {openGroup === "fin" && (
              <div className="ios-group">
                <AppleToggle
                  label="실전 보정 모드"
                  sub="교차 진료과 경쟁 · 실측 경사도 · 유동인구 · CAPEX 대출 분리 · 1.5개월 청구 시차"
                  checked={realisticMode}
                  onChange={setRealisticMode}
                />
                <AppleSlider
                  label="초기투자 CAPEX"
                  value={design.capex}
                  min={5000}
                  max={28000}
                  step={1000}
                  display={fmtManwon(design.capex)}
                  onChange={(v) => setDesign((p) => ({ ...p, capex: v }))}
                />
                <AppleSlider
                  label="CAPEX 대출 비율"
                  sub="실전 보정 ON 시 자기자본만 초기현금 차감"
                  value={Math.round(design.loanRatio * 100)}
                  min={0}
                  max={90}
                  step={10}
                  display={`${Math.round(design.loanRatio * 100)}%`}
                  onChange={(v) => setDesign((p) => ({ ...p, loanRatio: v / 100 }))}
                />
                <AppleSlider
                  label="월 마케팅비"
                  value={design.marketing}
                  min={0}
                  max={250}
                  step={10}
                  display={`${design.marketing}만원`}
                  onChange={(v) => setDesign((p) => ({ ...p, marketing: v }))}
                />
              </div>
            )}
          </div>
        )}

        {/* ===================================================== */}
        {/* 3. 실전 한의원 내부 동선 · 평면도 · 3중 자원 병목 뷰 */}
        {/* ===================================================== */}
        {tab === "flow" && (
          <ClinicFloorplan
            defaultPeakPerHr={Math.max(6, Math.round(currentSim.expNewDay * 1.4))}
            defaultBeds={design.beds}
            defaultStaff={design.staff}
          />
        )}

        {/* ===================================================== */}
        {/* 4. 위기 20개 · 민감도 · 500개 대안 Top 5 뷰 */}
        {/* ===================================================== */}
        {tab === "stress" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <section className="apple-card" style={{ padding: "20px 22px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
                  위기 20개 스트레스 테스트 ({activeSite.name})
                </h2>
                <span className="apple-num" style={{ fontSize: "0.9rem", fontWeight: 700, color: survivedCount >= 16 ? "#34C759" : survivedCount >= 6 ? "#FF9500" : "#FF3B30" }}>
                  {survivedCount}/20 생존
                </span>
              </div>

              <div className="crisis-grid">
                {currentCrises.map((item) => {
                  const sel = item.crisis.id === selectedCrisisId;
                  return (
                    <button
                      key={item.crisis.id}
                      type="button"
                      className="apple-press"
                      onClick={() => setSelectedCrisisId(item.crisis.id)}
                      style={{
                        textAlign: "left",
                        padding: "11px 12px",
                        borderRadius: 12,
                        border: sel ? "1.5px solid #0071E3" : "1px solid rgba(0,0,0,0.06)",
                        background: sel ? "#FFFFFF" : "#F5F5F7",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", color: "#1D1D1F", fontWeight: 500 }}>
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: "50%",
                            flexShrink: 0,
                            background: item.survived ? "#34C759" : "#FF3B30",
                          }}
                        />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {item.crisis.name}
                        </span>
                      </div>
                      <div className="apple-num" style={{ fontSize: "0.86rem", fontWeight: 700, color: item.survived ? "#1D1D1F" : "#FF3B30", paddingLeft: 13 }}>
                        {fmtManwon(item.finalCash)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedCrisis && (
                <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                  <div style={{ fontSize: "0.84rem", color: "#6E6E73", marginBottom: 10 }}>
                    <strong style={{ color: "#1D1D1F" }}>{selectedCrisis.crisis.name}</strong> — {selectedCrisis.crisis.shortCause}
                  </div>
                  <AppleAreaChart
                    values={currentSim.series.map((p) => p.cash)}
                    compareValues={selectedCrisis.series.map((p) => p.cash)}
                    compareLabel={selectedCrisis.crisis.name}
                    depletionMonth={selectedCrisis.depletionMonth}
                    height={190}
                  />
                </div>
              )}
            </section>

            {/* ±30% 민감도 수평 바 */}
            <section className="apple-card" style={{ padding: "20px 22px" }}>
              <h2 style={{ margin: "0 0 14px", fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
                ±30% 민감도 · 순위 역전 임계 변수
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {sensitivity.map((row, idx) => (
                  <div key={row.label} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                      <span style={{ fontWeight: idx === 0 ? 600 : 500 }}>{row.label}</span>
                      <span className="apple-num" style={{ color: "#6E6E73" }}>
                        변동폭 <strong style={{ color: "#1D1D1F" }}>{fmtManwon(row.swing)}</strong> ({fmtManwon(row.low)} ~ {fmtManwon(row.high)})
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${row.pct}%`,
                          height: "100%",
                          borderRadius: 999,
                          background: idx === 0 ? "#0071E3" : "#8E8E93",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 500개 설계 대안 Top 5 카드 */}
            <section>
              <h2 style={{ margin: "0 0 12px 4px", fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
                500개 대안 중 Top 5 추천 ({activeSite.name})
              </h2>
              <div className="ios-group">
                {top5Designs.map((item, i) => (
                  <div
                    key={item.design.id}
                    className="ios-row"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
                  >
                    <div>
                      <div style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                        {i + 1}위 · {item.design.id} (통증 {Math.round(item.design.painShare * 100)} / 피로 {Math.round(item.design.fatigueShare * 100)} / 피부 {Math.round(item.design.skinShare * 100)}%)
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#6E6E73", marginTop: 2 }}>
                        CAPEX {fmtManwon(item.design.capex)} · 마케팅 월 {item.design.marketing}만 · 직원 {item.design.staff}명 · 생존 {item.survived}/20 · 36M {fmtManwon(item.finalCash)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="apple-press"
                      onClick={() => {
                        setDesign(item.design);
                        setTab("sim");
                      }}
                      style={{
                        minHeight: 36,
                        padding: "0 14px",
                        borderRadius: 999,
                        border: "none",
                        background: "#0071E3",
                        color: "#FFFFFF",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      적용
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
