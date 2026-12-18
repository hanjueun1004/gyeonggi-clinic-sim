// ============================================================
// 경기도 한의원 개원 36개월 상권·재무·내부동선 통합 엔진 v2
// - 2026-08-22 공공데이터포털 경기도 의원·병원 개·폐업 원본 엑셀 반영
// - 2025~2026 역 일평균 승하차 인원 & 판교테크노밸리 직장인구 반영
// - 2026-12-18 Open-Meteo 실측 해발고도(m) & 경사도(%) 보행저항 반영
// ============================================================

export interface Competitor {
  name: string;
  distM: number;
  scale: number;
}

export type RegionKey = "gyeonggi" | "wonju";

export interface SiteData {
  id: string;
  region: RegionKey;
  name: string;
  station: string;
  dong: string;
  archetype: string;
  lat: number;
  lng: number;
  naverQuery: string;
  // 인구·유동 (실측 + 추정)
  dongPop: number;
  avgAge: number;
  p1km: number;
  dailyRidership: number;
  daytimeOfficePop: number;
  sTarget: { pain: number; fatigue: number; skin: number };
  // 미시 입지
  stationDistM: number;
  busStops300m: number;
  floor: number;
  block: "corner" | "middle" | "alley";
  frontageM: number;
  parking: number;
  // 실측 고도·경사도 (Open-Meteo)
  elevationM: number;
  avgElevDiffM: number;
  avgSlopePct: number;
  maxSlopePct: number;
  slopeLabel: string;
  // 도보 접근성
  walkScore: number;
  walkNote: string;
  // 실측 경기도 개·폐업 통계 (2026-08-22 공공데이터포털)
  kmOpen: number;
  kmClosed3y: number;
  kmCloseRate3y: number;
  painAltOpen: number;
  painAltClosed3y: number;
  skinAltOpen: number;
  skinAltClosed3y: number;
  internalOpen: number;
  totalMedCloseRate3y: number;
  densityPer10k: number;
  // 임대료
  rent1FPerPyeong: number;
  vacancyPct: number;
  rent: number;
  deposit: number;
  competitors: Competitor[];
  verdict: string;
}

export const SITES: SiteData[] = [
  {
    id: "samsong",
    region: "gyeonggi",
    name: "고양 삼송",
    station: "삼송역 (3호선)",
    dong: "삼송1·2동",
    archetype: "저임대 · 저경쟁 · 중장년 신도시",
    lat: 37.6531,
    lng: 126.8955,
    naverQuery: "삼송역 삼송동 한의원",
    dongPop: 50062,
    avgAge: 43.2,
    p1km: 42000,
    dailyRidership: 37577,
    daytimeOfficePop: 12000,
    sTarget: { pain: 0.44, fatigue: 0.32, skin: 0.24 },
    stationDistM: 260,
    busStops300m: 4,
    floor: 2,
    block: "middle",
    frontageM: 8.0,
    parking: 6,
    elevationM: 21,
    avgElevDiffM: 4.3,
    avgSlopePct: 1.7,
    maxSlopePct: 4.4,
    slopeLabel: "평지",
    walkScore: 76,
    walkNote: "지상 횡단보도 중심이나 역세권 평탄 보행로 확보, 스타필드 방향 보행량 양호",
    kmOpen: 11,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 2,
    painAltClosed3y: 0,
    skinAltOpen: 1,
    skinAltClosed3y: 0,
    internalOpen: 4,
    totalMedCloseRate3y: 3.6,
    densityPer10k: 2.2,
    rent1FPerPyeong: 9.1,
    vacancyPct: 5.8,
    rent: 270,
    deposit: 3500,
    competitors: [
      { name: "삼송스마트한의원", distM: 220, scale: 1.0 },
      { name: "경희우소한의원", distM: 310, scale: 1.0 },
      { name: "삼송채움한의원", distM: 390, scale: 1.0 },
      { name: "삼송하나로한의원", distM: 470, scale: 0.9 },
      { name: "경희용한의원", distM: 550, scale: 0.9 },
      { name: "오케이한의원", distM: 640, scale: 0.9 },
      { name: "천수한의원", distM: 740, scale: 0.8 },
      { name: "성제국한의원", distM: 830, scale: 0.8 },
      { name: "삼송경희한의원", distM: 920, scale: 0.9 },
    ],
    verdict: "정형·통증 대체경쟁 2곳·폐업 0건·평지·저임대료가 겹친 압도적 1순위.",
  },
  {
    id: "suji",
    region: "gyeonggi",
    name: "용인 수지",
    station: "수지구청역 (신분당선)",
    dong: "풍덕천1·2동",
    archetype: "대형 성숙 주거지 · 통증 수요 최강",
    lat: 37.3227,
    lng: 127.0954,
    naverQuery: "수지구청역 풍덕천동 한의원",
    dongPop: 71017,
    avgAge: 40.4,
    p1km: 62000,
    dailyRidership: 30220,
    daytimeOfficePop: 15000,
    sTarget: { pain: 0.46, fatigue: 0.30, skin: 0.24 },
    stationDistM: 240,
    busStops300m: 6,
    floor: 2,
    block: "middle",
    frontageM: 8.0,
    parking: 5,
    elevationM: 79,
    avgElevDiffM: 4.8,
    avgSlopePct: 1.9,
    maxSlopePct: 4.0,
    slopeLabel: "평지",
    walkScore: 80,
    walkNote: "수지구청역 사거리 평탄 생활밀착 보행권 · 광역/마을버스 환승 밀집",
    kmOpen: 24,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 9,
    painAltClosed3y: 3,
    skinAltOpen: 3,
    skinAltClosed3y: 0,
    internalOpen: 10,
    totalMedCloseRate3y: 3.8,
    densityPer10k: 3.38,
    rent1FPerPyeong: 10.3,
    vacancyPct: 5.1,
    rent: 340,
    deposit: 5000,
    competitors: [
      { name: "늘온한의원", distM: 190, scale: 1.0 },
      { name: "수지OK경희한의원", distM: 240, scale: 1.1 },
      { name: "수지힘찬한의원", distM: 290, scale: 1.1 },
      { name: "경희본한의원", distM: 340, scale: 1.0 },
      { name: "수지소생한의원", distM: 390, scale: 1.0 },
      { name: "참조은한의원", distM: 440, scale: 0.9 },
      { name: "수지온한의원", distM: 500, scale: 1.0 },
      { name: "서울경희한의원", distM: 560, scale: 1.0 },
      { name: "수지한의원", distM: 620, scale: 1.0 },
      { name: "가온한의원", distM: 690, scale: 0.9 },
      { name: "한샘한의원", distM: 760, scale: 0.9 },
      { name: "청담한의원", distM: 830, scale: 0.9 },
      { name: "숨쉬는한의원", distM: 910, scale: 0.8 },
    ],
    verdict: "정형·통증 9곳 경쟁이 있으나 7.1만명 배후와 평지 입지로 안정적 2위.",
  },
  {
    id: "dongtan",
    region: "gyeonggi",
    name: "화성 동탄2",
    station: "동탄역 (GTX-A·SRT)",
    dong: "청계동·오산동",
    archetype: "젊은 가족 · 대체경쟁 희소",
    lat: 37.2003,
    lng: 127.0977,
    naverQuery: "동탄역 청계동 한의원",
    dongPop: 52624,
    avgAge: 34.7,
    p1km: 46000,
    dailyRidership: 21895,
    daytimeOfficePop: 20000,
    sTarget: { pain: 0.34, fatigue: 0.38, skin: 0.28 },
    stationDistM: 280,
    busStops300m: 4,
    floor: 2,
    block: "middle",
    frontageM: 8.0,
    parking: 6,
    elevationM: 60,
    avgElevDiffM: 6.8,
    avgSlopePct: 2.7,
    maxSlopePct: 4.8,
    slopeLabel: "완만 경사",
    walkScore: 74,
    walkNote: "경부지하화 상부 보행로 개통으로 동서 단절 개선 중, 역~상권 완만 경사",
    kmOpen: 13,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 2,
    painAltClosed3y: 0,
    skinAltOpen: 2,
    skinAltClosed3y: 0,
    internalOpen: 3,
    totalMedCloseRate3y: 2.2,
    densityPer10k: 2.47,
    rent1FPerPyeong: 11.7,
    vacancyPct: 2.8,
    rent: 380,
    deposit: 5000,
    competitors: [
      { name: "동탄진맥한의원", distM: 240, scale: 1.0 },
      { name: "동탄경희선한의원", distM: 310, scale: 1.1 },
      { name: "하늘숲한의원", distM: 420, scale: 1.0 },
      { name: "새늘한의원", distM: 480, scale: 0.9 },
      { name: "맘앤키즈한의원", distM: 530, scale: 0.8 },
      { name: "사랑채움한의원", distM: 610, scale: 0.9 },
      { name: "어울림한의원", distM: 680, scale: 1.0 },
      { name: "선인장가족한의원", distM: 720, scale: 0.8 },
      { name: "아이조아한의원", distM: 760, scale: 0.9 },
      { name: "우림한의원", distM: 820, scale: 0.9 },
      { name: "자연행복한의원", distM: 890, scale: 0.8 },
      { name: "동탄역인근한의원", distM: 940, scale: 0.9 },
    ],
    verdict: "정형·통증 대체경쟁이 2곳뿐이라 교차경쟁 반영 시 광교를 제치고 3위로 상승.",
  },
  {
    id: "gwanggyo",
    region: "gyeonggi",
    name: "수원 광교",
    station: "광교중앙역 (신분당선)",
    dong: "이의동(광교1동)",
    archetype: "고소득 주거 · 행정타운 · 경사 변수",
    lat: 37.2886,
    lng: 127.0517,
    naverQuery: "광교중앙역 이의동 한의원",
    dongPop: 53882,
    avgAge: 38.2,
    p1km: 48000,
    dailyRidership: 26067,
    daytimeOfficePop: 28000,
    sTarget: { pain: 0.35, fatigue: 0.37, skin: 0.28 },
    stationDistM: 250,
    busStops300m: 5,
    floor: 2,
    block: "middle",
    frontageM: 8.0,
    parking: 8,
    elevationM: 69,
    avgElevDiffM: 8.8,
    avgSlopePct: 3.5,
    maxSlopePct: 6.0,
    slopeLabel: "완만 경사",
    walkScore: 72,
    walkNote: "광역버스 환승 우수하나 대로 횡단·지하통로 지연 및 일부 최대 6% 경사 존재",
    kmOpen: 16,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 8,
    painAltClosed3y: 1,
    skinAltOpen: 4,
    skinAltClosed3y: 0,
    internalOpen: 7,
    totalMedCloseRate3y: 5.0,
    densityPer10k: 2.97,
    rent1FPerPyeong: 13.3,
    vacancyPct: 7.4,
    rent: 320,
    deposit: 4500,
    competitors: [
      { name: "경희365늘한의원", distM: 210, scale: 1.1 },
      { name: "경희바른한의원", distM: 270, scale: 1.0 },
      { name: "광교경희한의원", distM: 320, scale: 1.1 },
      { name: "광교더바른한의원", distM: 380, scale: 1.0 },
      { name: "경희온한의원", distM: 430, scale: 1.0 },
      { name: "광교서울한의원", distM: 490, scale: 1.0 },
      { name: "광교경옥당한의원", distM: 550, scale: 0.9 },
      { name: "광교함소아한의원", distM: 610, scale: 0.9 },
      { name: "경희남정우한의원", distM: 680, scale: 0.9 },
      { name: "도원한의원", distM: 750, scale: 0.9 },
      { name: "진심과정성한의원", distM: 820, scale: 0.9 },
      { name: "팔진재한의원", distM: 900, scale: 0.8 },
    ],
    verdict: "정형·통증 8곳 + 피부과 4곳 + 경사 3.5% 보행저항이 겹쳐 임대료 협상 필수.",
  },
  {
    id: "misa",
    region: "gyeonggi",
    name: "하남 미사",
    station: "미사역 (5호선)",
    dong: "망월동(미사1동)",
    archetype: "완전 평지 · 의료기관 초과밀",
    lat: 37.5632,
    lng: 127.1932,
    naverQuery: "미사역 망월동 한의원",
    dongPop: 54215,
    avgAge: 39.4,
    p1km: 52000,
    dailyRidership: 36174,
    daytimeOfficePop: 14000,
    sTarget: { pain: 0.36, fatigue: 0.36, skin: 0.28 },
    stationDistM: 220,
    busStops300m: 5,
    floor: 2,
    block: "middle",
    frontageM: 7.5,
    parking: 5,
    elevationM: 21,
    avgElevDiffM: 1.3,
    avgSlopePct: 0.5,
    maxSlopePct: 1.2,
    slopeLabel: "완전 평지",
    walkScore: 88,
    walkNote: "해발 21m 완전 평지 + 미사 문화의거리 보행광장 직결, 도보 편의 최상",
    kmOpen: 34,
    kmClosed3y: 1,
    kmCloseRate3y: 2.9,
    painAltOpen: 13,
    painAltClosed3y: 0,
    skinAltOpen: 8,
    skinAltClosed3y: 0,
    internalOpen: 13,
    totalMedCloseRate3y: 2.2,
    densityPer10k: 6.27,
    rent1FPerPyeong: 13.2,
    vacancyPct: 6.0,
    rent: 420,
    deposit: 6000,
    competitors: [
      { name: "온재한의원", distM: 160, scale: 1.1 },
      { name: "영담한의원", distM: 210, scale: 1.0 },
      { name: "미사제일한의원", distM: 250, scale: 1.1 },
      { name: "터한의원", distM: 290, scale: 1.0 },
      { name: "코끼리한의원", distM: 330, scale: 0.9 },
      { name: "365상쾌한의원", distM: 380, scale: 1.2 },
      { name: "튼튼몸한의원", distM: 420, scale: 1.0 },
      { name: "어반한의원", distM: 470, scale: 1.0 },
      { name: "경희만세한의원", distM: 520, scale: 1.0 },
      { name: "경희미르애한의원", distM: 560, scale: 1.1 },
      { name: "미사한의원", distM: 600, scale: 1.0 },
      { name: "미사역인근A", distM: 650, scale: 0.9 },
      { name: "미사역인근B", distM: 700, scale: 0.9 },
      { name: "미사역인근C", distM: 760, scale: 0.9 },
      { name: "미사역인근D", distM: 820, scale: 0.8 },
      { name: "미사역인근E", distM: 880, scale: 0.8 },
    ],
    verdict: "평지·보행환경은 최상이나 한의원 34곳 + 정형/통증 13곳 + 피부 8곳 초과밀.",
  },
  {
    id: "pangyo",
    region: "gyeonggi",
    name: "성남 판교",
    station: "판교역 (신분당·경강선)",
    dong: "삼평동",
    archetype: "테크 직장인 8.3만 · 고임대·고폐업률",
    lat: 37.3948,
    lng: 127.1112,
    naverQuery: "판교역 삼평동 한의원",
    dongPop: 23339,
    avgAge: 37.8,
    p1km: 23339,
    dailyRidership: 71451,
    daytimeOfficePop: 83465,
    sTarget: { pain: 0.28, fatigue: 0.48, skin: 0.24 },
    stationDistM: 260,
    busStops300m: 6,
    floor: 2,
    block: "corner",
    frontageM: 8.5,
    parking: 6,
    elevationM: 41,
    avgElevDiffM: 1.5,
    avgSlopePct: 0.6,
    maxSlopePct: 0.8,
    slopeLabel: "완전 평지",
    walkScore: 91,
    walkNote: "알파지하광장·현대백화점·크래프톤타워 무횡단 지하연결 (단 외곽 도보 12분+)",
    kmOpen: 17,
    kmClosed3y: 2,
    kmCloseRate3y: 10.5,
    painAltOpen: 8,
    painAltClosed3y: 0,
    skinAltOpen: 3,
    skinAltClosed3y: 0,
    internalOpen: 3,
    totalMedCloseRate3y: 6.1,
    densityPer10k: 7.28,
    rent1FPerPyeong: 18.5,
    vacancyPct: 4.5,
    rent: 550,
    deposit: 8000,
    competitors: [
      { name: "컬러나인한의원", distM: 190, scale: 1.1 },
      { name: "경희럭스한의원", distM: 230, scale: 1.0 },
      { name: "판교청구경희한의원", distM: 260, scale: 1.3 },
      { name: "형주한의원", distM: 310, scale: 1.0 },
      { name: "자인한의원", distM: 350, scale: 1.1 },
      { name: "판교경희한의원", distM: 400, scale: 1.0 },
      { name: "분당판교끗한의원", distM: 460, scale: 1.2 },
      { name: "소예한의원", distM: 510, scale: 0.9 },
      { name: "본라인한의원", distM: 570, scale: 1.1 },
      { name: "바른선한의원", distM: 630, scale: 1.0 },
      { name: "도제한의원", distM: 690, scale: 1.0 },
      { name: "은혜한의원", distM: 760, scale: 0.9 },
      { name: "율한의원", distM: 820, scale: 0.9 },
      { name: "선현주한의원", distM: 890, scale: 0.9 },
    ],
    verdict: "유동·지하연결 최고이나 한의원 3년 폐업률 10.5%·임대료비율 47%로 비급여 특화 필수.",
  },
  // ==================== 원주권 6개 대표 상권 ====================
  {
    id: "dangye",
    region: "wonju",
    name: "원주 단계동",
    station: "시외버스터미널 · AK플라자",
    dong: "단계동",
    archetype: "완전 평지 · 교통허브 · 중장년 통증",
    lat: 37.3456,
    lng: 127.9312,
    naverQuery: "원주 단계동 한의원",
    dongPop: 26121,
    avgAge: 46.2,
    p1km: 28000,
    dailyRidership: 5500,
    daytimeOfficePop: 6500,
    sTarget: { pain: 0.48, fatigue: 0.30, skin: 0.22 },
    stationDistM: 200,
    busStops300m: 6,
    floor: 2,
    block: "corner",
    frontageM: 8.5,
    parking: 8,
    elevationM: 142,
    avgElevDiffM: 1.5,
    avgSlopePct: 0.6,
    maxSlopePct: 1.2,
    slopeLabel: "완전 평지",
    walkScore: 86,
    walkNote: "원주 6곳 중 유일한 완전 평지(0.6%) · 터미널·AK플라자 보행 집적 우수",
    kmOpen: 8,
    kmClosed3y: 1,
    kmCloseRate3y: 11.1,
    painAltOpen: 3,
    painAltClosed3y: 0,
    skinAltOpen: 0,
    skinAltClosed3y: 0,
    internalOpen: 7,
    totalMedCloseRate3y: 7.2,
    densityPer10k: 3.06,
    rent1FPerPyeong: 4.5,
    vacancyPct: 6.2,
    rent: 150,
    deposit: 2000,
    competitors: [
      { name: "숲한의원", distM: 220, scale: 1.0 },
      { name: "경희나무한의원", distM: 290, scale: 1.0 },
      { name: "삼대한의원", distM: 360, scale: 1.0 },
      { name: "기린한의원", distM: 430, scale: 0.9 },
      { name: "열린문한의원", distM: 510, scale: 0.9 },
      { name: "단계경희한의원", distM: 600, scale: 0.9 },
      { name: "터미널인근한의원A", distM: 700, scale: 0.9 },
      { name: "터미널인근한의원B", distM: 810, scale: 0.8 },
    ],
    verdict: "원주 유일 완전 평지(0.6%) + 저임대(150만) + 고령 통증 수요로 1위 (단 폐업률 11.1% 유의).",
  },
  {
    id: "jijeong",
    region: "wonju",
    name: "원주 기업도시",
    station: "기업도시 중심상권",
    dong: "지정면",
    archetype: "젊은 신도시 · 공급 공백 · 폐업 0%",
    lat: 37.3755,
    lng: 127.8712,
    naverQuery: "원주 기업도시 지정면 한의원",
    dongPop: 33039,
    avgAge: 37.0,
    p1km: 28000,
    dailyRidership: 2200,
    daytimeOfficePop: 6000,
    sTarget: { pain: 0.34, fatigue: 0.38, skin: 0.28 },
    stationDistM: 360,
    busStops300m: 3,
    floor: 2,
    block: "middle",
    frontageM: 8.5,
    parking: 12,
    elevationM: 109,
    avgElevDiffM: 8.0,
    avgSlopePct: 3.2,
    maxSlopePct: 4.8,
    slopeLabel: "완만 경사",
    walkScore: 73,
    walkNote: "신도시 넓은 보도·자차 주차 최상(12대) · 대중교통 간격은 다소 길어 자차 내원 중심",
    kmOpen: 4,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 2,
    painAltClosed3y: 0,
    skinAltOpen: 0,
    skinAltClosed3y: 0,
    internalOpen: 2,
    totalMedCloseRate3y: 0.0,
    densityPer10k: 1.21,
    rent1FPerPyeong: 4.2,
    vacancyPct: 7.5,
    rent: 130,
    deposit: 1800,
    competitors: [
      { name: "신원주한방병원", distM: 280, scale: 1.5 },
      { name: "이득수한의원", distM: 350, scale: 1.0 },
      { name: "대세한의원", distM: 460, scale: 1.0 },
      { name: "경희다인한의원", distM: 580, scale: 0.9 },
    ],
    verdict: "인구 3.3만에 한의원 4곳·폐업 0%·피부과 0곳의 최대 공급 공백 (신원주한방병원 차별화 필수).",
  },
  {
    id: "bangok",
    region: "wonju",
    name: "원주 혁신도시",
    station: "심평원 · 건보공단",
    dong: "반곡관설동",
    archetype: "원주 최대 인구(5.3만) · 공공기관 오피스",
    lat: 37.3266,
    lng: 127.9810,
    naverQuery: "원주 혁신도시 반곡동 한의원",
    dongPop: 53345,
    avgAge: 39.5,
    p1km: 38000,
    dailyRidership: 3200,
    daytimeOfficePop: 7182,
    sTarget: { pain: 0.38, fatigue: 0.38, skin: 0.24 },
    stationDistM: 350,
    busStops300m: 4,
    floor: 2,
    block: "middle",
    frontageM: 8.5,
    parking: 10,
    elevationM: 169,
    avgElevDiffM: 9.5,
    avgSlopePct: 3.8,
    maxSlopePct: 6.8,
    slopeLabel: "완만 경사",
    walkScore: 74,
    walkNote: "계획도시 쾌적 보도·자차 주차 양호하나 공공기관 블록 간 거리 넓고 일부 6.8% 경사",
    kmOpen: 11,
    kmClosed3y: 0,
    kmCloseRate3y: 0.0,
    painAltOpen: 1,
    painAltClosed3y: 0,
    skinAltOpen: 0,
    skinAltClosed3y: 0,
    internalOpen: 3,
    totalMedCloseRate3y: 2.5,
    densityPer10k: 2.06,
    rent1FPerPyeong: 5.3,
    vacancyPct: 9.2,
    rent: 160,
    deposit: 2000,
    competitors: [
      { name: "차림한의원", distM: 220, scale: 1.0 },
      { name: "진제통한의원", distM: 290, scale: 1.0 },
      { name: "모두올한의원", distM: 360, scale: 1.0 },
      { name: "해담한의원", distM: 440, scale: 0.9 },
      { name: "맥한의원", distM: 520, scale: 0.9 },
      { name: "혁신한의원A", distM: 610, scale: 0.9 },
      { name: "혁신한의원B", distM: 700, scale: 0.9 },
      { name: "혁신한의원C", distM: 790, scale: 0.8 },
    ],
    verdict: "인구 5.3만·공공기관 7,182명 배후에 통증대체 1곳·폐업 0%로 안정적 (상가 공실 선별 필수).",
  },
  {
    id: "usan",
    region: "wonju",
    name: "원주 우산동",
    station: "상지대 · 북원주",
    dong: "우산동",
    archetype: "소규모 저임대 · 대학한방병원 인접",
    lat: 37.3676,
    lng: 127.9288,
    naverQuery: "원주 우산동 한의원",
    dongPop: 12850,
    avgAge: 46.3,
    p1km: 15000,
    dailyRidership: 1800,
    daytimeOfficePop: 4500,
    sTarget: { pain: 0.44, fatigue: 0.30, skin: 0.26 },
    stationDistM: 320,
    busStops300m: 3,
    floor: 2,
    block: "middle",
    frontageM: 7.5,
    parking: 8,
    elevationM: 158,
    avgElevDiffM: 13.8,
    avgSlopePct: 5.5,
    maxSlopePct: 8.4,
    slopeLabel: "언덕",
    walkScore: 64,
    walkNote: "평균 경사 5.5%(최대 8.4%) 구릉지 언덕 · 구도심 보행로 협소 및 자차 의존도 높음",
    kmOpen: 2,
    kmClosed3y: 2,
    kmCloseRate3y: 50.0,
    painAltOpen: 1,
    painAltClosed3y: 0,
    skinAltOpen: 0,
    skinAltClosed3y: 0,
    internalOpen: 1,
    totalMedCloseRate3y: 13.3,
    densityPer10k: 1.56,
    rent1FPerPyeong: 3.5,
    vacancyPct: 8.0,
    rent: 100,
    deposit: 1500,
    competitors: [
      { name: "상지대학교부속 한방병원", distM: 260, scale: 2.0 },
      { name: "수연한의원", distM: 390, scale: 1.0 },
    ],
    verdict: "월세는 최저(100만)이나 상지대 한방병원 인접 + 3년 폐업률 50% + 경사 5.5% 언덕 주의.",
  },
  {
    id: "dangu",
    region: "wonju",
    name: "원주 단구동",
    station: "단관택지 · 대단지",
    dong: "단구동",
    archetype: "중장년 대단지 · 원주 최다 경쟁 · 급경사",
    lat: 37.3228,
    lng: 127.9510,
    naverQuery: "원주 단구동 한의원",
    dongPop: 42595,
    avgAge: 44.8,
    p1km: 36000,
    dailyRidership: 3000,
    daytimeOfficePop: 4000,
    sTarget: { pain: 0.48, fatigue: 0.28, skin: 0.24 },
    stationDistM: 300,
    busStops300m: 4,
    floor: 2,
    block: "middle",
    frontageM: 8.0,
    parking: 8,
    elevationM: 177,
    avgElevDiffM: 17.8,
    avgSlopePct: 7.1,
    maxSlopePct: 18.4,
    slopeLabel: "언덕",
    walkScore: 62,
    walkNote: "평균 경사 7.1%(일부 18.4%) 구릉지 언덕 · 고령 통증 환자 도보 부담 커 주차 필수",
    kmOpen: 21,
    kmClosed3y: 1,
    kmCloseRate3y: 4.5,
    painAltOpen: 6,
    painAltClosed3y: 0,
    skinAltOpen: 1,
    skinAltClosed3y: 0,
    internalOpen: 4,
    totalMedCloseRate3y: 4.1,
    densityPer10k: 4.93,
    rent1FPerPyeong: 3.6,
    vacancyPct: 5.5,
    rent: 130,
    deposit: 1800,
    competitors: [
      { name: "재생한의원", distM: 190, scale: 1.0 },
      { name: "원주단구 오케이한의원", distM: 250, scale: 1.1 },
      { name: "전찬일한의원", distM: 310, scale: 1.0 },
      { name: "정성한의원", distM: 370, scale: 1.0 },
      { name: "기운내한의원", distM: 430, scale: 1.0 },
      { name: "단구한의원A", distM: 500, scale: 0.9 },
      { name: "단구한의원B", distM: 570, scale: 0.9 },
      { name: "단구한의원C", distM: 640, scale: 0.9 },
      { name: "단구한의원D", distM: 710, scale: 0.9 },
      { name: "단구한의원E", distM: 780, scale: 0.9 },
      { name: "단구한의원F", distM: 860, scale: 0.8 },
    ],
    verdict: "중장년 수요는 크나 원주 최다 한의원(21곳) + 통증대체 6곳 과밀 + 경사 7.1% 언덕.",
  },
  {
    id: "musil",
    region: "wonju",
    name: "원주 무실동",
    station: "원주시청 · 무실로",
    dong: "무실동",
    archetype: "신도심 핵심 · 고임대 · 경쟁 포화",
    lat: 37.3338,
    lng: 127.9306,
    naverQuery: "원주 무실동 한의원",
    dongPop: 38684,
    avgAge: 41.3,
    p1km: 32000,
    dailyRidership: 4357,
    daytimeOfficePop: 9000,
    sTarget: { pain: 0.42, fatigue: 0.34, skin: 0.24 },
    stationDistM: 320,
    busStops300m: 4,
    floor: 2,
    block: "corner",
    frontageM: 9.0,
    parking: 10,
    elevationM: 140,
    avgElevDiffM: 6.8,
    avgSlopePct: 2.7,
    maxSlopePct: 4.8,
    slopeLabel: "완만 경사",
    walkScore: 78,
    walkNote: "원주시청·무실로 대로변 가시성 최상이나 8차선 대로 횡단·주차장 진입 동선 확인 필수",
    kmOpen: 16,
    kmClosed3y: 1,
    kmCloseRate3y: 5.9,
    painAltOpen: 4,
    painAltClosed3y: 0,
    skinAltOpen: 1,
    skinAltClosed3y: 0,
    internalOpen: 6,
    totalMedCloseRate3y: 7.2,
    densityPer10k: 4.14,
    rent1FPerPyeong: 6.0,
    vacancyPct: 5.0,
    rent: 180,
    deposit: 2500,
    competitors: [
      { name: "은혜한의원", distM: 200, scale: 1.0 },
      { name: "지월한의원", distM: 260, scale: 1.0 },
      { name: "자연과한의원 원주점", distM: 320, scale: 1.2 },
      { name: "무실한의원", distM: 380, scale: 1.0 },
      { name: "경희해문한의원", distM: 450, scale: 1.0 },
      { name: "무실한의원A", distM: 530, scale: 0.9 },
      { name: "무실한의원B", distM: 610, scale: 0.9 },
      { name: "무실한의원C", distM: 700, scale: 0.9 },
      { name: "무실한의원D", distM: 790, scale: 0.9 },
      { name: "무실한의원E", distM: 880, scale: 0.8 },
    ],
    verdict: "원주 최고 인기 상권이나 한의원 16곳·전체 폐업률 7.2%·최고 임대료(180만)로 수익성 압박.",
  }
];

export interface DesignParams {
  id: string;
  painShare: number;
  fatigueShare: number;
  skinShare: number;
  marketing: number;
  capex: number;
  staff: number;
  salary: number;
  otherFixed: number;
  beds: number;
  examRooms: number;
  loanRatio: number;
}

export interface FlowConfig {
  crossings: number;
  waitingSeats: number;
  separateConsult: boolean;
  lengths: [number, number, number, number, number, number];
}

export interface CrisisSpec {
  id: string;
  name: string;
  shortCause: string;
  extraComp?: [number, number][];
  newMult?: number;
  newMult_pain?: number;
  newMult_fatigue?: number;
  newMult_skin?: number;
  churnAdd?: number;
  varAdd?: number;
  priceMult_pain?: number;
  rentMult?: number;
  staffCap?: number;
  salaryMult?: number;
  marketingMult?: number;
  daysMult?: number;
  accessMult?: number;
  equipBreak?: number;
}

export const CRISES: CrisisSpec[] = [
  { id: "c01", name: "300m 경쟁 입점", shortCause: "반경 300m 신규 한의원 진입으로 경쟁계수 하락", extraComp: [[300, 1.0]] },
  { id: "c02", name: "신규 유입 -30%", shortCause: "전 분야 월 신규 환자 30% 급감", newMult: 0.7 },
  { id: "c03", name: "이탈률 +15%p", shortCause: "재진 유지 실패로 활성환자 기반 축소", churnAdd: 0.15 },
  { id: "c04", name: "약재 원가 +6%p", shortCause: "변동비율 21% → 27% 상승", varAdd: 0.06 },
  { id: "c05", name: "비대면 규제", shortCause: "신규 유입 ×0.9 축소", newMult: 0.9 },
  { id: "c06", name: "자보 수가 인하", shortCause: "통증 월객단가 ×0.92 하락", priceMult_pain: 0.92 },
  { id: "c07", name: "임대료 +20%", shortCause: "갱신 시 고정 임대료 20% 인상", rentMult: 1.2 },
  { id: "c08", name: "채용 실패(1명)", shortCause: "직원 1명 상한으로 데스크 병목 발생", staffCap: 1 },
  { id: "c09", name: "인건비 +15%", shortCause: "직원 급여 15% 상승", salaryMult: 1.15 },
  { id: "c10", name: "광고비 +50%", shortCause: "동일 유입 유지를 위해 마케팅비 1.5배 지출", marketingMult: 1.5 },
  { id: "c11", name: "비수기 장기화", shortCause: "계절성·비수기로 신규 ×0.85", newMult: 0.85 },
  { id: "c12", name: "악성 리뷰 확산", shortCause: "평판 저하로 신규 유입 ×0.8", newMult: 0.8 },
  { id: "c13", name: "원장 휴진", shortCause: "월 진료일수 ×0.92 감소", daysMult: 0.92 },
  { id: "c14", name: "접근성 악화", shortCause: "공사·노선 변경으로 입지계수 ×0.9", accessMult: 0.9 },
  { id: "c15", name: "대형 한방병원 분원", shortCause: "500m 내 규모 1.6 대형 분원 진입", extraComp: [[500, 1.6]] },
  { id: "c16", name: "경기 침체", shortCause: "비급여 피로(×0.85)·피부(×0.9) 수요 위축", newMult_fatigue: 0.85, newMult_skin: 0.9 },
  { id: "c17", name: "플랫폼 수수료 +2%p", shortCause: "예약·결제 수수료 상승으로 변동비 +2%p", varAdd: 0.02 },
  { id: "c18", name: "광고 규제 강화", shortCause: "의료광고 제한으로 신규 ×0.88", newMult: 0.88 },
  { id: "c19", name: "장비 고장(800만)", shortCause: "12개월차 수리·교체비 800만원 일시 지출", equipBreak: 800 },
  { id: "c20", name: "피부 유행 종료", shortCause: "피부 분야 신규 유입 ×0.6 급감", newMult_skin: 0.6 },
];

const INITIAL_CASH = 20000;
const MONTHS = 36;
const R_NEW = { pain: 0.006, fatigue: 0.0012, skin: 0.002 };
const CHURN = { pain: 0.35, fatigue: 0.45, skin: 0.40 };
const CROSS: [keyof typeof R_NEW, keyof typeof R_NEW, number][] = [
  ["pain", "fatigue", 0.02],
  ["skin", "pain", 0.015],
  ["skin", "fatigue", 0.01],
  ["fatigue", "pain", 0.01],
];
const LOC_SENS = { pain: 1.0, skin: 0.7, fatigue: 0.5 };
const PRICE = { pain: 18, fatigue: 28, skin: 24 };
const VISITS = { pain: 6, fatigue: 1.5, skin: 3 };
const TREAT_MIN = { pain: 35, fatigue: 30, skin: 30 };
const FLOOR_COEF: Record<number, number> = { 1: 1.0, 2: 0.82, 3: 0.72, 4: 0.65 };
const BLOCK_COEF: Record<string, number> = { corner: 1.12, middle: 1.0, alley: 0.78 };

export function slopeCoef(slopePct: number): number {
  if (slopePct < 2.0) return 1.0;
  if (slopePct < 4.5) return 0.93;
  return 0.82;
}

export function erlangCWaitMin(arrivalPerHr: number, servers: number, serviceMin: number): number {
  if (arrivalPerHr <= 1e-9) return 0;
  const c = Math.max(1, Math.round(servers));
  const mu = 60 / Math.max(0.5, serviceMin);
  const a = arrivalPerHr / mu;
  if (a >= c) return 120;
  const rho = a / c;
  let sumTerms = 1;
  let term = 1;
  for (let k = 1; k < c; k++) {
    term *= a / k;
    sumTerms += term;
  }
  const lastTerm = (term * (a / c)) / (1 - rho);
  const pw = lastTerm / (sumTerms + lastTerm);
  return Math.min(120, Math.max(0, (pw / (c * mu - arrivalPerHr)) * 60));
}

export interface FlowResult {
  stages: { id: string; name: string; waitMin: number; capPerHr: number }[];
  bottleneck: string;
  bottleneckWait: number;
  totalWaitMin: number;
  congestion: number;
  neededSeats: number;
  shortageSeats: number;
  seatChurn: number;
  totalDistanceM: number;
}

export interface SimSeriesPoint {
  m: number;
  rev: number;
  profit: number;
  cash: number;
}

export interface V3Adjust {
  painPress: number;
  skinPress: number;
  gapMult: number;
  priceMultNon급여: number;
  skinDemandMult: number;
  painChurn: number;
  rampSlope: number;
  accessMult: number;
}

export interface SimResult {
  finalCash: number;
  depletionMonth: number | null;
  /** 36개월 시점에 월 영업이익이 흑자이면 그 흑자가 이어지기 시작한 월, 아니면 null */
  bepMonth: number | null;
  m36Rev: number;
  rBe: number;
  expNewDay: number;
  reqNewDay: number;
  marginRatio: number;
  rentRatio: number;
  slopeFactor: number;
  flow: FlowResult;
  series: SimSeriesPoint[];
}

export function calcInternalFlow(
  peakArrivalHr: number,
  staff: number,
  examRooms: number,
  beds: number,
  weightedTreatMin: number,
  shares: { pain: number; fatigue: number; skin: number },
  flowCfg: FlowConfig,
  realisticMode: boolean
): FlowResult {
  const congestion = 1 + 0.03 * flowCfg.crossings;
  const effStaff = Math.max(1, staff);
  let wRecept: number, wExam: number, wBed: number, wPay: number;
  let cRecept: number, cExam: number, cPay: number;

  if (realisticMode) {
    const deskSvc = 7.0 * congestion;
    const deskWait = erlangCWaitMin(peakArrivalHr, effStaff, deskSvc);
    wRecept = deskWait * 0.6;
    wPay = deskWait * 0.4;
    const examSvc = (shares.pain * 3.5 + shares.fatigue * 9.0 + shares.skin * 7.0) * congestion;
    wExam = erlangCWaitMin(peakArrivalHr, examRooms, examSvc);
    wBed = erlangCWaitMin(peakArrivalHr, beds, (weightedTreatMin + 4.0) * congestion);
    cRecept = (effStaff * 60) / deskSvc;
    cPay = cRecept;
    cExam = (examRooms * 60) / examSvc;
  } else {
    wRecept = erlangCWaitMin(peakArrivalHr, effStaff, 3.0 * congestion);
    wExam = erlangCWaitMin(peakArrivalHr, examRooms, 3.0 * congestion);
    wBed = erlangCWaitMin(peakArrivalHr, beds, weightedTreatMin * congestion);
    wPay = erlangCWaitMin(peakArrivalHr, effStaff, 2.0 * congestion);
    cRecept = (effStaff * 60) / 3.0;
    cPay = (effStaff * 60) / 2.0;
    cExam = (examRooms * 60) / 3.0;
  }
  const cBed = (beds * 60) / Math.max(1, weightedTreatMin);

  const stages = [
    { id: "recept", name: "접수", waitMin: Number(wRecept.toFixed(2)), capPerHr: Number(cRecept.toFixed(1)) },
    { id: "exam", name: "진료실", waitMin: Number(wExam.toFixed(2)), capPerHr: Number(cExam.toFixed(1)) },
    { id: "bed", name: "침상", waitMin: Number(wBed.toFixed(2)), capPerHr: Number(cBed.toFixed(1)) },
    { id: "pay", name: "수납", waitMin: Number(wPay.toFixed(2)), capPerHr: Number(cPay.toFixed(1)) },
  ];
  let bn = stages[0];
  for (const s of stages) if (s.waitMin > bn.waitMin) bn = s;

  const neededSeats = Math.ceil(peakArrivalHr * ((wRecept + wExam + wBed) / 60));
  const shortageSeats = Math.max(0, neededSeats - flowCfg.waitingSeats);
  const seatChurn = Math.min(0.3, shortageSeats * 0.01 + (flowCfg.separateConsult ? 0 : 0.03));

  return {
    stages,
    bottleneck: bn.name,
    bottleneckWait: bn.waitMin,
    totalWaitMin: Number((wRecept + wExam + wBed + wPay).toFixed(2)),
    congestion: Number(congestion.toFixed(3)),
    neededSeats,
    shortageSeats,
    seatChurn: Number(seatChurn.toFixed(4)),
    totalDistanceM: Number(flowCfg.lengths.reduce((a, b) => a + b, 0).toFixed(1)),
  };
}

export function simulate36m(
  site: SiteData,
  design: DesignParams,
  flowCfg: FlowConfig,
  realisticMode: boolean,
  crisis?: CrisisSpec,
  keepSeries = false,
  v3?: V3Adjust
): SimResult {
  const useV3 = realisticMode && !!v3;
  const shares = { pain: design.painShare, fatigue: design.fatigueShare, skin: design.skinShare };
  const marketing = design.marketing * (crisis?.marketingMult ?? 1);
  const capex = design.capex;
  const staff = crisis?.staffCap !== undefined ? Math.min(design.staff, crisis.staffCap) : design.staff;
  const salary = design.salary * (crisis?.salaryMult ?? 1);
  const otherFixed = design.otherFixed;
  const rent = site.rent * (crisis?.rentMult ?? 1);
  const deposit = site.deposit;
  const beds = design.beds;
  const examRooms = design.examRooms;
  const workDays = 25 * (crisis?.daysMult ?? 1);
  const varRate = 0.21 + (crisis?.varAdd ?? 0);
  const loanRatio = design.loanRatio;

  const bus = Math.min(1, 0.7 + 0.1 * site.busStops300m);
  const fl = FLOOR_COEF[Math.min(4, Math.max(1, site.floor))] ?? 0.65;
  const blk = BLOCK_COEF[site.block] ?? 1.0;
  const sc = realisticMode ? slopeCoef(site.avgSlopePct) : 1.0;
  const aRaw =
    (0.45 + 0.55 * Math.exp(-site.stationDistM / 600)) *
    bus * fl * blk *
    (1 + Math.min(0.15, site.frontageM * 0.012)) *
    (1 + Math.min(0.08, site.parking * 0.01)) *
    (crisis?.accessMult ?? 1) *
    (useV3 ? v3!.accessMult : 1);

  const aAcc = {
    pain: Math.pow(aRaw * sc, LOC_SENS.pain),
    fatigue: Math.pow(aRaw * (0.5 + 0.5 * sc), LOC_SENS.fatigue),
    skin: Math.pow(aRaw * (0.5 + 0.5 * sc), LOC_SENS.skin),
  };

  let kmPress = 0;
  for (let i = 0; i < site.competitors.length; i++) {
    kmPress += site.competitors[i].scale * Math.exp(-site.competitors[i].distM / 800);
  }
  let extraPress = 0;
  if (crisis?.extraComp) {
    for (const [dm, s] of crisis.extraComp) {
      kmPress += s * Math.exp(-dm / 800);
      extraPress += s * Math.exp(-dm / 800);
    }
  }
  const cComp = useV3
    ? {
        pain: 1 / (1 + v3!.painPress + extraPress),
        fatigue: 1 / (1 + kmPress + site.internalOpen * 0.15 * 0.57),
        skin: 1 / (1 + v3!.skinPress + extraPress),
      }
    : realisticMode
    ? {
        pain: 1 / (1 + kmPress + site.painAltOpen * 0.45 * 0.57),
        fatigue: 1 / (1 + kmPress + site.internalOpen * 0.15 * 0.57),
        skin: 1 / (1 + kmPress + site.skinAltOpen * 0.50 * 0.57),
      }
    : {
        pain: 1 / (1 + kmPress),
        fatigue: 1 / (1 + kmPress),
        skin: 1 / (1 + kmPress),
      };

  const effPop = realisticMode
    ? {
        pain: site.p1km + site.dailyRidership * 0.25 + site.daytimeOfficePop * 0.15,
        fatigue: site.p1km + site.dailyRidership * 0.35 + site.daytimeOfficePop * 0.55,
        skin: site.p1km + site.dailyRidership * 0.30 + site.daytimeOfficePop * 0.30,
      }
    : { pain: site.p1km, fatigue: site.p1km, skin: site.p1km };

  const mMkt = 1 + 0.25 * Math.log(1 + marketing / 30);
  const interest = realisticMode ? (capex * loanRatio * 0.05) / 12 : (capex * 0.05) / 12;
  let cash = realisticMode ? INITIAL_CASH - capex * (1 - loanRatio) - deposit : INITIAL_CASH - capex - deposit;

  let active = { pain: 0, fatigue: 0, skin: 0 };
  const series: SimSeriesPoint[] = [];
  let depletionMonth: number | null = null;
  let bepMonth: number | null = null;
  let revPrev1 = 0;
  let revPrev2 = 0;
  let lastFlow: FlowResult | null = null;
  let lastNewDay = 0;
  let lastRev = 0;

  for (let t = 1; t <= MONTHS; t++) {
    const ramp = Math.min(1, 0.35 + (useV3 ? v3!.rampSlope : 0.065) * t);
    const nNew = {
      pain: effPop.pain * site.sTarget.pain * R_NEW.pain * aAcc.pain * cComp.pain * mMkt * ramp * (0.5 + shares.pain) * (crisis?.newMult ?? 1) * (crisis?.newMult_pain ?? 1) * (useV3 ? v3!.gapMult : 1),
      fatigue: effPop.fatigue * site.sTarget.fatigue * R_NEW.fatigue * aAcc.fatigue * cComp.fatigue * mMkt * ramp * (0.5 + shares.fatigue) * (crisis?.newMult ?? 1) * (crisis?.newMult_fatigue ?? 1) * (useV3 ? v3!.gapMult : 1),
      skin: effPop.skin * site.sTarget.skin * R_NEW.skin * aAcc.skin * cComp.skin * mMkt * ramp * (0.5 + shares.skin) * (crisis?.newMult ?? 1) * (crisis?.newMult_skin ?? 1) * (useV3 ? v3!.gapMult * v3!.skinDemandMult : 1),
    };

    const crossIn = { pain: 0, fatigue: 0, skin: 0 };
    for (const [src, dst, rt] of CROSS) crossIn[dst] += active[src] * rt;
    const chAdd = crisis?.churnAdd ?? 0;
    active = {
      pain: active.pain * (1 - Math.min(0.95, (useV3 ? v3!.painChurn : CHURN.pain) + chAdd)) + nNew.pain + crossIn.pain,
      fatigue: active.fatigue * (1 - Math.min(0.95, CHURN.fatigue + chAdd)) + nNew.fatigue + crossIn.fatigue,
      skin: active.skin * (1 - Math.min(0.95, CHURN.skin + chAdd)) + nNew.skin + crossIn.skin,
    };

    const bedAvailMin = beds * workDays * 9 * 60 * 0.75;
    const reqMin = active.pain * VISITS.pain * TREAT_MIN.pain + active.fatigue * VISITS.fatigue * TREAT_MIN.fatigue + active.skin * VISITS.skin * TREAT_MIN.skin;
    const totVis = active.pain * VISITS.pain + active.fatigue * VISITS.fatigue + active.skin * VISITS.skin;
    const wTreat = totVis > 1e-6 ? reqMin / totVis : 33;
    const peakArr = (totVis / Math.max(1, workDays * 9)) * 1.6;

    const flow = calcInternalFlow(peakArr, staff, examRooms, beds, wTreat, shares, flowCfg, realisticMode);
    const churnWait = realisticMode
      ? Math.min(0.7, Math.min(0.6, (flow.stages[0].waitMin + flow.stages[1].waitMin + flow.stages[2].waitMin) * 0.008) + flow.seatChurn)
      : Math.min(0.6, erlangCWaitMin(peakArr, beds, wTreat) * 0.008);

    const bn = (reqMin > 1e-6 ? Math.min(1, bedAvailMin / reqMin) : 1) * (1 - churnWait);
    const pm = useV3 ? v3!.priceMultNon급여 : 1;
    const rev = (active.pain * PRICE.pain * (crisis?.priceMult_pain ?? 1) + active.fatigue * PRICE.fatigue * pm + active.skin * PRICE.skin * pm) * bn;
    const fixed = rent + staff * salary + marketing + otherFixed;
    const monthlyProfit = rev * (1 - varRate) - fixed;
    if (monthlyProfit >= 0) bepMonth = t;
    else bepMonth = null;
    const profit = rev * (1 - varRate) - fixed - interest;

    let cf: number;
    if (realisticMode) {
      cf = rev * 0.4 + revPrev1 * 0.3 + revPrev2 * 0.3 - rev * varRate - fixed - interest;
      revPrev2 = revPrev1;
      revPrev1 = rev;
    } else {
      cf = profit;
    }
    if (t === 12 && (crisis?.equipBreak ?? 0) > 0) cf -= crisis!.equipBreak!;

    cash += cf;
    if (cash < 0 && depletionMonth === null) depletionMonth = t;

    if (keepSeries) {
      series.push({ m: t, rev: Number(rev.toFixed(1)), profit: Number(profit.toFixed(1)), cash: Number(cash.toFixed(1)) });
    }
    if (t === MONTHS) {
      lastFlow = flow;
      lastNewDay = (nNew.pain + nNew.fatigue + nNew.skin) / Math.max(1, workDays);
      lastRev = rev;
    }
  }

  const rBe = (rent + staff * salary + marketing + otherFixed) / Math.max(0.05, 1 - varRate);
  const pmBe = useV3 ? v3!.priceMultNon급여 : 1;
  const wPrice = shares.pain * PRICE.pain + shares.fatigue * PRICE.fatigue * pmBe + shares.skin * PRICE.skin * pmBe;
  const reqNewDay = ((rBe / wPrice) * 0.4) / Math.max(1, workDays);

  return {
    finalCash: Number(cash.toFixed(1)),
    depletionMonth,
    bepMonth,
    m36Rev: Number(lastRev.toFixed(1)),
    rBe: Number(rBe.toFixed(1)),
    expNewDay: Number(lastNewDay.toFixed(2)),
    reqNewDay: Number(reqNewDay.toFixed(2)),
    marginRatio: Number((lastNewDay / Math.max(0.01, reqNewDay)).toFixed(2)),
    rentRatio: Number((lastRev > 1e-6 ? rent / lastRev : 1).toFixed(3)),
    slopeFactor: sc,
    flow: lastFlow!,
    series,
  };
}

export function generate500Designs(): DesignParams[] {
  const out: DesignParams[] = [];
  const painOpts = [0.3, 0.45, 0.6, 0.75];
  const fatigueOpts = [0.1, 0.2, 0.3];
  const mktOpts = [30, 60, 100, 150];
  const capexOpts = [8000, 12000, 18000, 25000];
  const ops = [
    { staff: 2, salary: 250, otherFixed: 220, beds: 6, examRooms: 1 },
    { staff: 2, salary: 280, otherFixed: 260, beds: 6, examRooms: 1 },
    { staff: 3, salary: 260, otherFixed: 300, beds: 8, examRooms: 1 },
  ];
  let idx = 0;
  for (const p of painOpts) {
    for (const ft of fatigueOpts) {
      const sk = Number((1 - p - ft).toFixed(2));
      if (sk < 0) continue;
      for (const mkt of mktOpts) {
        for (const cap of capexOpts) {
          for (const ov of ops) {
            idx++;
            if (idx > 500) return out;
            out.push({
              id: "D" + String(idx).padStart(3, "0"),
              painShare: p,
              fatigueShare: ft,
              skinShare: sk,
              marketing: mkt,
              capex: cap,
              staff: ov.staff,
              salary: ov.salary,
              otherFixed: ov.otherFixed,
              beds: ov.beds,
              examRooms: ov.examRooms,
              loanRatio: 0.6,
            });
          }
        }
      }
    }
  }
  return out;
}

export const ALL_500_DESIGNS = generate500Designs();

export const DEFAULT_FLOW: FlowConfig = {
  crossings: 2,
  waitingSeats: 12,
  separateConsult: true,
  lengths: [3, 4, 5, 6, 7, 4],
};

export const DEFAULT_DESIGN: DesignParams = {
  id: "OPT",
  painShare: 0.75,
  fatigueShare: 0.1,
  skinShare: 0.15,
  marketing: 150,
  capex: 8000,
  staff: 2,
  salary: 250,
  otherFixed: 220,
  beds: 6,
  examRooms: 1,
  loanRatio: 0.6,
};

export function fmtManwon(v: number): string {
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 10000) return sign + (abs / 10000).toFixed(2) + "억";
  return sign + Math.round(abs).toLocaleString("ko-KR") + "만";
}

export function naverMapUrl(query: string): string {
  return "https://map.naver.com/p/search/" + encodeURIComponent(query);
}
