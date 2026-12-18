import { useMemo, useState } from "react";
import { erlangCWaitMin } from "../engine";
import { AppleSegmented, AppleSlider, AppleToggle } from "./AppleControls";

export type ClinicSizePreset = "30p" | "45p" | "60p";
export type FlowLayer = "pain" | "chuna" | "consult" | "doctor" | "staff";

export interface RealFlowConfig {
  preset: ClinicSizePreset;
  beds: number;
  doctors: number;
  staff: number;
  hasBackdoor: boolean;        // 원장 전용 백도어 (진료실 ↔ 추나실 ↔ 치료실)
  hasChangingRoom: boolean;    // 별도 탈의실 (미설치 시 베드 내 환복 +3분)
  hasSeparateConsult: boolean; // 추나/상담실 분리
  hasInHouseDecoction: boolean;// 원내 탕전실 vs 원외탕전
  peakPatientsPerHr: number;   // 피크타임 시간당 도착 환자 수
  painTrackPct: number;        // Track A 통증 재진 비중 (%)
  chunaTrackPct: number;       // Track B 추나·자보 비중 (%)
  // Track C 초진·한약 = 100 - pain - chuna
}

export const PRESET_CONFIGS: Record<ClinicSizePreset, Partial<RealFlowConfig> & { label: string; desc: string }> = {
  "30p": {
    label: "30평 컴팩트",
    desc: "베드 6 · 1인 원장 · 직원 2(겸업) · 원외탕전 · 복도 최소화",
    beds: 6,
    doctors: 1,
    staff: 2,
    hasBackdoor: false,
    hasChangingRoom: false,
    hasSeparateConsult: false,
    hasInHouseDecoction: false,
  },
  "45p": {
    label: "45평 표준",
    desc: "베드 9 · 1인 원장 · 직원 3(데스크1+치료실2) · 추나/상담실·백도어 분리",
    beds: 9,
    doctors: 1,
    staff: 3,
    hasBackdoor: true,
    hasChangingRoom: true,
    hasSeparateConsult: true,
    hasInHouseDecoction: false,
  },
  "60p": {
    label: "60평 특화",
    desc: "베드 12(중앙 스테이션) · 원장 2 · 직원 4 · 1인실·추나실·원내탕전",
    beds: 12,
    doctors: 2,
    staff: 4,
    hasBackdoor: true,
    hasChangingRoom: true,
    hasSeparateConsult: true,
    hasInHouseDecoction: true,
  },
};

export function ClinicFloorplan({
  defaultPeakPerHr,
  defaultBeds,
  defaultStaff,
}: {
  defaultPeakPerHr: number;
  defaultBeds: number;
  defaultStaff: number;
}) {
  const [cfg, setCfg] = useState<RealFlowConfig>({
    preset: "45p",
    beds: Math.max(6, defaultBeds),
    doctors: 1,
    staff: Math.max(2, defaultStaff),
    hasBackdoor: true,
    hasChangingRoom: true,
    hasSeparateConsult: true,
    hasInHouseDecoction: false,
    peakPatientsPerHr: Math.max(6, Math.min(18, Math.round(defaultPeakPerHr || 9))),
    painTrackPct: 60,
    chunaTrackPct: 20,
  });

  const [layers, setLayers] = useState<Record<FlowLayer, boolean>>({
    pain: true,
    chuna: false,
    consult: false,
    doctor: true,
    staff: false,
  });

  const consultTrackPct = Math.max(5, 100 - cfg.painTrackPct - cfg.chunaTrackPct);

  const applyPreset = (p: ClinicSizePreset) => {
    const pr = PRESET_CONFIGS[p];
    setCfg((prev) => ({
      ...prev,
      preset: p,
      beds: pr.beds!,
      doctors: pr.doctors!,
      staff: pr.staff!,
      hasBackdoor: pr.hasBackdoor!,
      hasChangingRoom: pr.hasChangingRoom!,
      hasSeparateConsult: pr.hasSeparateConsult!,
      hasInHouseDecoction: pr.hasInHouseDecoction!,
    }));
  };

  const toggleLayer = (k: FlowLayer) =>
    setLayers((prev) => ({ ...prev, [k]: !prev[k] }));

  // ============================================================
  // 실제 한국 한의원 3중 자원 병목 계산 (원장 · 직원 · 베드)
  // ============================================================
  const analysis = useMemo(() => {
    const arr = cfg.peakPatientsPerHr;
    const pA = cfg.painTrackPct / 100;     // 통증 재진
    const pB = cfg.chunaTrackPct / 100;    // 추나·자보
    const pC = consultTrackPct / 100;      // 초진·한약

    // 1) 원장 자원: 자침(2.5분) + 추나(12분+자침2.5분) + 초진/한약상담(20분) + 이동시간(백도어 0.4분 vs 대기실경유 1.4분)
    const docWalkMin = cfg.hasBackdoor ? 0.4 : 1.4;
    const docSvcPerPatient =
      pA * (2.5 + docWalkMin) +
      pB * (14.5 + docWalkMin) +
      pC * (20.0 + (cfg.hasSeparateConsult ? 0.4 : 0.8));
    const docUtil = Math.min(1.5, (arr * docSvcPerPatient) / (cfg.doctors * 60));
    const docWait = erlangCWaitMin(arr, cfg.doctors, docSvcPerPatient);

    // 2) 직원 자원: 1~2명은 데스크+치료실 겸업 풀, 3명 이상은 데스크 1 + 치료실 (staff-1) 분업
    const deskSvc = pA * 2.5 + pB * 4.5 + pC * 6.0; // 접수+수납+전화+자보/복약안내
    const treatAssistSvc = (pA + pB) * 7.5 + pC * 2.0; // 베드안내·물리치료부착·부항·발침·시트소독정리(4분)
    let staffUtil: number;
    let staffWait: number;
    let staffModeLabel: string;

    if (cfg.staff <= 2) {
      const combinedSvc = (deskSvc + treatAssistSvc) * (cfg.hasBackdoor ? 1.0 : 1.08);
      staffUtil = Math.min(1.5, (arr * combinedSvc) / (cfg.staff * 60));
      staffWait = erlangCWaitMin(arr, cfg.staff, combinedSvc);
      staffModeLabel = `데스크·치료실 겸업 (${cfg.staff}명 통합)`;
    } else {
      const deskServers = 1;
      const treatServers = cfg.staff - 1;
      const deskU = (arr * deskSvc) / (deskServers * 60);
      const treatU = (arr * treatAssistSvc) / (treatServers * 60);
      const deskW = erlangCWaitMin(arr, deskServers, deskSvc);
      const treatW = erlangCWaitMin(arr, treatServers, treatAssistSvc);
      staffUtil = Math.min(1.5, Math.max(deskU, treatU));
      staffWait = Number((deskW + treatW).toFixed(1));
      staffModeLabel = `분업 (데스크 1 + 치료실 ${treatServers}명)`;
    }

    // 3) 치료실 베드 자원: Track A(32분), Track B(29분), Track C(50% 침병행 25분) + 탈의실 미분리 시 베드 환복 +3분
    const bedArr = arr * (pA + pB + pC * 0.5);
    const changePenalty = cfg.hasChangingRoom ? 0 : 3.0;
    const bedSvc =
      ((pA * (32 + changePenalty) + pB * (29 + changePenalty) + pC * 0.5 * (25 + changePenalty)) /
        Math.max(0.01, pA + pB + pC * 0.5));
    const bedUtil = Math.min(1.5, (bedArr * bedSvc) / (cfg.beds * 60));
    const bedWait = erlangCWaitMin(bedArr, cfg.beds, bedSvc);

    const resources = [
      {
        id: "doctor" as const,
        name: "원장 (상담·추나·자침)",
        utilPct: Math.round(docUtil * 100),
        waitMin: Number(docWait.toFixed(1)),
        detail: `환자당 평균 ${docSvcPerPatient.toFixed(1)}분 · 이동 ${docWalkMin}분`,
      },
      {
        id: "staff" as const,
        name: "직원 (데스크·치료실)",
        utilPct: Math.round(staffUtil * 100),
        waitMin: Number(staffWait.toFixed(1)),
        detail: staffModeLabel,
      },
      {
        id: "bed" as const,
        name: "치료실 베드",
        utilPct: Math.round(bedUtil * 100),
        waitMin: Number(bedWait.toFixed(1)),
        detail: `${cfg.beds}베드 · 평균 점유 ${bedSvc.toFixed(0)}분`,
      },
    ];

    const primaryBottleneck = [...resources].sort((a, b) => b.utilPct - a.utilPct)[0];

    // 3개 트랙별 총 체류시간 & 체감 대기시간
    const tracks = [
      {
        id: "A",
        name: "Track A · 통증 재진",
        share: cfg.painTrackPct,
        route: "접수 → 탈의 → 바로 베드(물리10·자침2.5·유침15·발침3.5) → 수납",
        waitMin: Number((staffWait * 0.5 + bedWait + docWait * 0.25).toFixed(1)),
        stayMin: Math.round(33.5 + changePenalty + staffWait * 0.5 + bedWait + docWait * 0.25),
      },
      {
        id: "B",
        name: "Track B · 추나·자보",
        share: cfg.chunaTrackPct,
        route: "접수 → 대기 → 추나/진료실(12분) → 베드(25분) → 자보 수납",
        waitMin: Number((docWait + bedWait * 0.7 + staffWait * 0.4).toFixed(1)),
        stayMin: Math.round(45 + changePenalty + docWait + bedWait * 0.7 + staffWait * 0.4),
      },
      {
        id: "C",
        name: "Track C · 초진·한약",
        share: consultTrackPct,
        route: "접수·설문/맥진(5분) → 상담/진료실(20분) → 조제·복약안내(5분)",
        waitMin: Number((docWait * 1.1 + staffWait * 0.3).toFixed(1)),
        stayMin: Math.round(30 + docWait * 1.1 + staffWait * 0.3),
      },
    ];

    // 해결 처방 1줄
    let prescription = "현재 피크타임 자원 균형이 안정적입니다.";
    if (primaryBottleneck.id === "doctor" && primaryBottleneck.utilPct >= 80) {
      prescription = cfg.hasBackdoor
        ? "원장 가동률이 한계입니다. 초진·추나 예약 블록을 시간당 분산하거나 부원장(2인 진료) 도입을 검토하세요."
        : "원장 대기실 횡단 손실이 큽니다. 진료실↔치료실 직결 백도어를 두면 원장 이동시간이 70% 줄어듭니다.";
    } else if (primaryBottleneck.id === "staff" && primaryBottleneck.utilPct >= 80) {
      prescription =
        cfg.staff <= 2
          ? "직원 1~2명 겸업 체제가 피크타임에 가장 먼저 막힙니다. 3명(데스크 1 + 치료실 2) 분업 전환이 최우선입니다."
          : "치료실 베드 상태판(유침중/발침대기/정리중) 도입으로 빈 베드 정리 시간을 줄이세요.";
    } else if (primaryBottleneck.id === "bed" && primaryBottleneck.utilPct >= 80) {
      prescription = cfg.hasChangingRoom
        ? "치료실 베드 회전율이 한계입니다. 베드 2~3개 증설 또는 유침·물리치료 예약 간격 조정이 필요합니다."
        : "별도 탈의실을 분리하면 베드 내 환복 시간(3분)이 빠져 베드 회전율이 즉시 개선됩니다.";
    }

    const crossingCount =
      (cfg.hasBackdoor ? 1 : 4) + (cfg.hasChangingRoom ? 0 : 1) + (cfg.hasSeparateConsult ? 0 : 1);

    return { resources, primaryBottleneck, tracks, prescription, crossingCount };
  }, [cfg, consultTrackPct]);

  const bnId = analysis.primaryBottleneck.id;
  const bnHigh = analysis.primaryBottleneck.utilPct >= 80;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* 평수별 실전 프리셋 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <AppleSegmented<ClinicSizePreset>
          options={[
            { value: "30p", label: "30평 컴팩트" },
            { value: "45p", label: "45평 표준" },
            { value: "60p", label: "60평 특화" },
          ]}
          value={cfg.preset}
          onChange={applyPreset}
        />
        <div style={{ fontSize: "0.8rem", color: "#6E6E73", paddingLeft: 4 }}>
          {PRESET_CONFIGS[cfg.preset].desc}
        </div>
      </div>

      {/* 인터랙티브 한의원 실전 평면도 & 3중 동선 맵 */}
      <section className="apple-card" style={{ padding: "20px 22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
              실전 한의원 평면도 · 3중 동선 맵
            </h2>
            <div style={{ fontSize: "0.8rem", color: "#6E6E73", marginTop: 2 }}>
              동선 교차 {analysis.crossingCount}곳 · {cfg.hasBackdoor ? "원장 백도어 분리" : "원장 대기실 경유"} · {cfg.hasInHouseDecoction ? "원내 탕전실(배기/급배수)" : "원외탕전(조제대만)"}
            </div>
          </div>
          <span style={{ fontSize: "0.84rem", fontWeight: 700, color: bnHigh ? "#FF3B30" : "#34C759" }}>
            1차 병목: {analysis.primaryBottleneck.name.split(" ")[0]} ({analysis.primaryBottleneck.utilPct}%)
          </span>
        </div>

        {/* 동선 레이어 토글 칩 */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
          {(
            [
              { id: "pain", label: "통증 재진", color: "#0071E3" },
              { id: "chuna", label: "추나·자보", color: "#FF9500" },
              { id: "consult", label: "초진·한약", color: "#34C759" },
              { id: "doctor", label: "원장 동선", color: "#FF3B30" },
              { id: "staff", label: "직원 동선", color: "#6E6E73" },
            ] as { id: FlowLayer; label: string; color: string }[]
          ).map((l) => {
            const on = layers[l.id];
            return (
              <button
                key={l.id}
                type="button"
                className="apple-press"
                onClick={() => toggleLayer(l.id)}
                style={{
                  minHeight: 34,
                  padding: "4px 11px",
                  borderRadius: 999,
                  border: on ? `1.5px solid ${l.color}` : "1px solid rgba(0,0,0,0.08)",
                  background: on ? "#FFFFFF" : "#F5F5F7",
                  color: on ? "#1D1D1F" : "#86868B",
                  fontSize: "0.78rem",
                  fontWeight: on ? 600 : 500,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: on ? l.color : "#C7C7CC" }} />
                {l.label}
              </button>
            );
          })}
        </div>

        {/* Apple Architectural Floorplan SVG */}
        <svg viewBox="0 0 680 330" style={{ width: "100%", height: "auto", display: "block", background: "#FAFAFC", borderRadius: 14, border: "1px solid rgba(0,0,0,0.06)" }}>
          {/* 구역 1: 입구 · 신발장 */}
          <rect x="16" y="210" width="94" height="104" rx="10" fill="#FFFFFF" stroke="rgba(0,0,0,0.12)" />
          <text x="63" y="254" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1D1D1F">입구·신발장</text>
          <text x="63" y="272" textAnchor="middle" fontSize="10" fill="#86868B">무장애 평지</text>

          {/* 구역 2: 데스크 · 대기실 */}
          <rect x="122" y="190" width="176" height="124" rx="10" fill={bnId === "staff" && bnHigh ? "rgba(255,59,48,0.07)" : "#FFFFFF"} stroke={bnId === "staff" && bnHigh ? "#FF3B30" : "rgba(0,0,0,0.12)"} strokeWidth={bnId === "staff" && bnHigh ? 2 : 1} />
          <text x="210" y="220" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1D1D1F">데스크 · 대기실</text>
          <text x="210" y="238" textAnchor="middle" fontSize="10" fill="#6E6E73">접수·수납·예약·자보</text>
          <text x="210" y="256" textAnchor="middle" fontSize="10" fill="#86868B">직원 {cfg.staff}명 ({cfg.staff <= 2 ? "겸업" : "분업"})</text>
          <rect x="138" y="274" width="144" height="26" rx="6" fill="#F2F2F7" />
          <text x="210" y="291" textAnchor="middle" fontSize="10" fill="#6E6E73">대기 소파 · 시선차단 가벽</text>

          {/* 구역 3: 탈의 · 파우더 */}
          <rect x="122" y="102" width="110" height="74" rx="10" fill={cfg.hasChangingRoom ? "#FFFFFF" : "#F2F2F7"} stroke="rgba(0,0,0,0.12)" strokeDasharray={cfg.hasChangingRoom ? undefined : "4 3"} />
          <text x="177" y="136" textAnchor="middle" fontSize="11.5" fontWeight="600" fill={cfg.hasChangingRoom ? "#1D1D1F" : "#86868B"}>
            {cfg.hasChangingRoom ? "탈의·파우더" : "탈의실 미분리"}
          </text>
          <text x="177" y="153" textAnchor="middle" fontSize="9.5" fill="#86868B">
            {cfg.hasChangingRoom ? "베드 환복 0분" : "베드 점유 +3분"}
          </text>

          {/* 구역 4: 진료실 · 추나/상담실 */}
          <rect x="16" y="16" width="216" height="74" rx="10" fill={bnId === "doctor" && bnHigh ? "rgba(255,59,48,0.07)" : "#FFFFFF"} stroke={bnId === "doctor" && bnHigh ? "#FF3B30" : "rgba(0,0,0,0.12)"} strokeWidth={bnId === "doctor" && bnHigh ? 2 : 1} />
          <text x="124" y="44" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1D1D1F">
            {cfg.hasSeparateConsult ? "진료실 + 추나·상담실 분리" : "진료실 (상담·추나 겸용)"}
          </text>
          <text x="124" y="62" textAnchor="middle" fontSize="10" fill="#6E6E73">
            원장 {cfg.doctors}명 · 가동률 {analysis.resources[0].utilPct}%
          </text>
          {cfg.hasBackdoor && (
            <g>
              <rect x="236" y="34" width="66" height="36" rx="6" fill="rgba(0,113,227,0.08)" stroke="#0071E3" strokeDasharray="3 2" />
              <text x="269" y="50" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0071E3">원장</text>
              <text x="269" y="62" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0071E3">백도어</text>
            </g>
          )}

          {/* 구역 5: 치료실 (베드존 + 중앙/측면 스테이션) */}
          <rect x="314" y="16" width="350" height="200" rx="12" fill={bnId === "bed" && bnHigh ? "rgba(255,59,48,0.06)" : "#FFFFFF"} stroke={bnId === "bed" && bnHigh ? "#FF3B30" : "rgba(0,0,0,0.12)"} strokeWidth={bnId === "bed" && bnHigh ? 2 : 1} />
          <text x="489" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1D1D1F">
            치료실 ({cfg.beds}베드 · {cfg.preset === "60p" ? "중앙 스테이션+1인부스" : "커튼/파티션 부스"})
          </text>
          <text x="489" y="54" textAnchor="middle" fontSize="10" fill="#6E6E73">
            물리치료(ICT·핫팩) · 자침 · 유침(15분) · 발침/소독 · 배기환기
          </text>

          {/* 베드 아이콘 그리드 */}
          {Array.from({ length: Math.min(12, cfg.beds) }).map((_, i) => {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const bx = 330 + col * 54;
            const by = 72 + row * 68;
            return (
              <g key={i}>
                <rect x={bx} y={by} width="44" height="54" rx="6" fill="#F2F2F7" stroke="rgba(0,0,0,0.1)" />
                <rect x={bx + 6} y={by + 6} width="32" height="10" rx="3" fill="#FFFFFF" />
                <text x={bx + 22} y={by + 38} textAnchor="middle" fontSize="9.5" fill="#6E6E73">B{i + 1}</text>
              </g>
            );
          })}

          {/* 구역 6: 조제·소독·탕전실 (환기/냄새 분리) */}
          <rect x="314" y="230" width="350" height="84" rx="10" fill="#FFFFFF" stroke="rgba(0,0,0,0.12)" />
          <text x="489" y="258" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1D1D1F">
            {cfg.hasInHouseDecoction ? "원내 탕전실 · 조제실 · 소독실 (법정 급배수·환기)" : "소독실 · 간이 조제/준비실 (원외탕전 위탁)"}
          </text>
          <text x="489" y="278" textAnchor="middle" fontSize="10" fill="#86868B">
            뜸 연기·한약 냄새 별도 배기 · 소독기·약재 보관 · 직원 휴게 동선 분리
          </text>

          {/* === 동선 화살표 오버레이 === */}
          {/* Track A: 통증 재진 (입구 -> 데스크 -> 탈의 -> 바로 치료실 베드 -> 수납) */}
          {layers.pain && (
            <path
              d="M 63 230 L 160 230 L 177 150 L 350 130 L 240 245"
              fill="none"
              stroke="#0071E3"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.88"
            />
          )}

          {/* Track B: 추나·자보 (입구 -> 데스크 -> 진료/추나실 -> 치료실 베드 -> 수납) */}
          {layers.chuna && (
            <path
              d="M 75 245 L 150 245 L 110 72 L 365 102 L 255 255"
              fill="none"
              stroke="#FF9500"
              strokeWidth="2.6"
              strokeDasharray="6 4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          )}

          {/* Track C: 초진·한약 (입구 -> 데스크 설문/맥진 -> 상담/진료실 -> 조제/수납) */}
          {layers.consult && (
            <path
              d="M 90 262 L 185 262 L 85 65 L 220 268 L 360 268"
              fill="none"
              stroke="#34C759"
              strokeWidth="2.6"
              strokeDasharray="3 4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          )}

          {/* 원장 동선: 백도어(직결) vs 대기실 경유 */}
          {layers.doctor && (
            <path
              d={cfg.hasBackdoor ? "M 215 52 L 330 52 L 330 120" : "M 130 88 L 265 198 L 340 140"}
              fill="none"
              stroke="#FF3B30"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* 직원 동선: 데스크 <-> 치료실 <-> 소독/준비실 */}
          {layers.staff && (
            <path
              d="M 275 225 L 335 165 L 480 232 L 275 255"
              fill="none"
              stroke="#6E6E73"
              strokeWidth="2.2"
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* 해결 처방 1줄 */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(0,0,0,0.06)", fontSize: "0.86rem", color: "#1D1D1F" }}>
          <strong style={{ color: bnHigh ? "#FF3B30" : "#0071E3" }}>설계 처방:</strong> {analysis.prescription}
        </div>
      </section>

      {/* 3중 자원 병목 카드 (원장 · 직원 · 베드) */}
      <section className="apple-card" style={{ padding: "20px 22px" }}>
        <h3 style={{ margin: "0 0 14px", fontSize: "1.02rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
          3중 자원 가동률 · 피크 대기시간 (시간당 {cfg.peakPatientsPerHr}명 도착)
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {analysis.resources.map((r) => {
            const isDanger = r.utilPct >= 85;
            const isWarn = r.utilPct >= 70 && r.utilPct < 85;
            const barColor = isDanger ? "#FF3B30" : isWarn ? "#FF9500" : "#0071E3";
            return (
              <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <div>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>{r.name}</span>
                    <span style={{ fontSize: "0.78rem", color: "#86868B", marginLeft: 8 }}>{r.detail}</span>
                  </div>
                  <span className="apple-num" style={{ fontSize: "0.88rem", fontWeight: 700, color: barColor, whiteSpace: "nowrap" }}>
                    가동 {r.utilPct}% · 대기 {r.waitMin}분
                  </span>
                </div>
                <div style={{ height: 7, borderRadius: 999, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(100, r.utilPct)}%`,
                      height: "100%",
                      borderRadius: 999,
                      background: barColor,
                      transition: "width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3개 환자 트랙별 체류·대기시간 비교 */}
      <section className="ios-group">
        {analysis.tracks.map((tr) => (
          <div key={tr.id} className="ios-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                {tr.name} <span style={{ color: "#86868B", fontWeight: 500 }}>({tr.share}%)</span>
              </div>
              <div style={{ fontSize: "0.78rem", color: "#6E6E73", marginTop: 2 }}>{tr.route}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="apple-num" style={{ fontSize: "0.94rem", fontWeight: 700, color: "#1D1D1F" }}>
                총 체류 {tr.stayMin}분
              </div>
              <div className="apple-num" style={{ fontSize: "0.78rem", color: tr.waitMin >= 15 ? "#FF3B30" : "#6E6E73" }}>
                체감 대기 {tr.waitMin}분
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* 실시간 동선 변수 조절 (iOS Settings 그룹) */}
      <div className="ios-group">
        <AppleSlider
          label="피크타임 시간당 도착 환자"
          sub="퇴근 시간(18~20시) · 토요일 오전 기준"
          value={cfg.peakPatientsPerHr}
          min={4}
          max={22}
          step={1}
          display={`${cfg.peakPatientsPerHr}명/시`}
          onChange={(v) => setCfg((p) => ({ ...p, peakPatientsPerHr: v }))}
        />
        <AppleSlider
          label="통증 재진 비중 (Track A)"
          sub={`추나·자보 ${cfg.chunaTrackPct}% · 초진·한약 ${consultTrackPct}%`}
          value={cfg.painTrackPct}
          min={30}
          max={80}
          step={5}
          display={`${cfg.painTrackPct}%`}
          onChange={(v) => setCfg((p) => ({ ...p, painTrackPct: v, chunaTrackPct: Math.min(p.chunaTrackPct, 95 - v) }))}
        />
        <AppleSlider
          label="원장 수"
          value={cfg.doctors}
          min={1}
          max={3}
          step={1}
          display={`${cfg.doctors}명`}
          onChange={(v) => setCfg((p) => ({ ...p, doctors: v }))}
        />
        <AppleSlider
          label="직원 수 (데스크+치료실)"
          sub="3명 이상부터 데스크 1 + 치료실 전담 분업"
          value={cfg.staff}
          min={1}
          max={6}
          step={1}
          display={`${cfg.staff}명`}
          onChange={(v) => setCfg((p) => ({ ...p, staff: v }))}
        />
        <AppleSlider
          label="치료실 베드 수"
          value={cfg.beds}
          min={4}
          max={16}
          step={1}
          display={`${cfg.beds}베드`}
          onChange={(v) => setCfg((p) => ({ ...p, beds: v }))}
        />
        <AppleToggle
          label="원장 전용 백도어 (진료실↔치료실 직결)"
          sub="대기실 횡단 제거 · 자침 이동시간 1.4분 → 0.4분 단축"
          checked={cfg.hasBackdoor}
          onChange={(v) => setCfg((p) => ({ ...p, hasBackdoor: v }))}
        />
        <AppleToggle
          label="별도 탈의실 · 파우더룸 분리"
          sub="미분리 시 베드 내 환복으로 베드 점유 +3분 증가"
          checked={cfg.hasChangingRoom}
          onChange={(v) => setCfg((p) => ({ ...p, hasChangingRoom: v }))}
        />
        <AppleToggle
          label="추나·상담실 분리"
          sub="초진 한약·추나 프라이버시 확보"
          checked={cfg.hasSeparateConsult}
          onChange={(v) => setCfg((p) => ({ ...p, hasSeparateConsult: v }))}
        />
        <AppleToggle
          label="원내 탕전실 설치 (OFF 시 원외탕전)"
          sub="의료법 시행규칙 별표4 급배수·환기·세척·탈의 규격 적용"
          checked={cfg.hasInHouseDecoction}
          onChange={(v) => setCfg((p) => ({ ...p, hasInHouseDecoction: v }))}
        />
      </div>

      {/* 실제 한의원 설계 원칙 체크리스트 */}
      <section className="apple-card" style={{ padding: "18px 22px" }}>
        <h3 style={{ margin: "0 0 10px", fontSize: "0.96rem", fontWeight: 700 }}>
          한국 한의원 현장 설계 핵심 원칙 (의료법·인테리어 실무)
        </h3>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.82rem", color: "#6E6E73", lineHeight: 1.7 }}>
          <li><strong style={{ color: "#1D1D1F" }}>원장 체력·백도어:</strong> 대기실을 가로지르지 않고 진료실→추나실→치료실 베드 중앙 스테이션으로 직결 배치.</li>
          <li><strong style={{ color: "#1D1D1F" }}>환기·냄새 분리:</strong> 뜸 연기·부항·탕전 냄새가 대기실로 역류하지 않도록 치료실·조제실 별도 배기팬 구획.</li>
          <li><strong style={{ color: "#1D1D1F" }}>법정 시설 기준(의료법 시행규칙 별표3·4):</strong> 모든 한의원 소독시설 필수; 원내 탕전 시 급배수·환기·세척·탈의 규격 충족(30~40평대는 원외탕전 위탁이 면적 효율 유리).</li>
          <li><strong style={{ color: "#1D1D1F" }}>프라이버시·무장애:</strong> 대기실→치료실 시선 차단 가벽, 고령 통증 환자용 문턱 없는 평지 동선, 베드 상태판(유침/발침/정리)으로 빈 베드 시간 최소화.</li>
        </ul>
      </section>
    </div>
  );
}
