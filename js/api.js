import { PUBLIC_DATA_CONFIG } from "./config.js";

// YYYYMMDD 문자열을 Date 객체로 변환
function parseYMD(ymdStr) {
  if (!ymdStr || String(ymdStr).length !== 8) return null;
  const str = String(ymdStr);
  const year = Number(str.slice(0, 4));
  const month = Number(str.slice(4, 6)) - 1;
  const day = Number(str.slice(6, 8));
  return new Date(year, month, day, 23, 59, 59);
}

// 오늘 기준 공고 종료일까지 남은 일수(D-Day) 계산
export function calculateDday(noticeEdt) {
  const endDate = parseYMD(noticeEdt);
  if (!endDate) return { daysLeft: 99, label: "기한 미정", isUrgent: false };

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = endDate - todayStart;
  const daysLeft = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return { daysLeft, label: "공고 종료", isUrgent: false };
  }
  if (daysLeft === 0) {
    return { daysLeft: 0, label: "🚨 오늘 마감 (D-Day)", isUrgent: true };
  }
  if (daysLeft <= 3) {
    return { daysLeft, label: `🚨 마감 D-${daysLeft}`, isUrgent: true };
  }
  return { daysLeft, label: `공고 D-${daysLeft}`, isUrgent: false };
}

// 성별/중성화 코드 한글 변환
function formatSex(sexCd) {
  const map = { M: "수컷", F: "암컷", Q: "미상" };
  return map[sexCd] || "미상";
}

function formatNeuter(neuterYn) {
  const map = { Y: "중성화 완료", N: "중성화 미완료", U: "미상" };
  return map[neuterYn] || "미상";
}

// 구조 동물 목록 조회
// 구조 동물 목록 조회
export async function fetchStrayAnimals({ upkind = "", numOfRows = 60 } = {}) {
  const { serviceKey, baseUrl } = PUBLIC_DATA_CONFIG;

  // '%'가 없으면 Decoding 키이므로 encodeURIComponent 적용, 이미 '%'가 있으면 Encoding 키이므로 그대로 사용
  const encodedKey = serviceKey.includes("%")
    ? serviceKey
    : encodeURIComponent(serviceKey);

  const queryParams = new URLSearchParams({
    numOfRows: String(numOfRows),
    pageNo: "1",
    _type: "json"
  });
  if (upkind) queryParams.append("upkind", upkind);

  const targetUrl = `${baseUrl}?serviceKey=${encodedKey}&${queryParams.toString()}`;

  try {
    const response = await fetch(targetUrl);
    const rawText = await response.text();

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${rawText.slice(0, 150)}`);
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      // 공공데이터포털이 인증키 오류 시 XML로 응답하는 경우 메시지 추출
      throw new Error(`JSON 파싱 실패 (서버 응답): ${rawText.slice(0, 200)}`);
    }

    const header = data?.response?.header;
    if (header && header.resultCode !== "00") {
      throw new Error(`API 오류 [${header.resultCode}]: ${header.resultMsg}`);
    }

    const items = data?.response?.body?.items?.item;
    if (!items || !Array.isArray(items)) {
      throw new Error("조회된 동물 데이터가 없습니다.");
    }

    return items.map((item) => {
      const ddayInfo = calculateDday(item.noticeEdt);
      return {
        desertionNo: String(item.desertionNo),
        noticeNo: item.noticeNo || "-",
        kindCd: item.kindCd || "품종 미상",
        colorCd: item.colorCd || "-",
        age: item.age || "-",
        weight: item.weight || "-",
        sexLabel: formatSex(item.sexCd),
        neuterLabel: formatNeuter(item.neuterYn),
        processState: item.processState || "보호중",
        happenPlace: item.happenPlace || "-",
        specialMark: item.specialMark || "특이사항 없음",
        careNm: item.careNm || "관할 보호소",
        careTel: item.careTel || "-",
        careAddr: item.careAddr || "-",
        orgNm: item.orgNm || "",
        noticeSdt: item.noticeSdt || "",
        noticeEdt: item.noticeEdt || "",
        popfile: item.popfile || item.popfile1 || item.filename || "https://placehold.co/400x300?text=No+Image",
        ddayInfo
      };
    });
  } catch (error) {
    console.error("구조 동물 API 호출 오류:", error);
    throw error;
  }
}