// 체중 문자열("4.2(Kg)")에서 숫자 추출
function parseWeightKg(weightStr) {
  if (!weightStr) return 5;
  const match = String(weightStr).match(/[\d.]+/);
  return match ? parseFloat(match[0]) : 5;
}

// 출생연도("2024(년생)")로 추정 나이 계산
function parseAgeYears(ageStr) {
  if (!ageStr) return 2;
  const match = String(ageStr).match(/(\d{4})/);
  if (!match) return 2;
  const birthYear = parseInt(match[1], 10);
  const currentYear = new Date().getFullYear();
  return Math.max(0, currentYear - birthYear);
}

export function calculateCompatibility(animal, env) {
  if (!env) return null;

  let score = 60; // 기본 점수
  const reasons = [];

  const weightKg = parseWeightKg(animal.weight);
  const ageYears = parseAgeYears(animal.age);
  const isCat = animal.kindCd.includes("고양이");
  const mark = animal.specialMark || "";

  // 1. 주거 환경 vs 체중·축종 매칭 (최대 +18점)
  if (env.housing === "studio") {
    if (isCat || weightKg <= 6) {
      score += 18;
      reasons.push("소형 실내 공간에 적합한 체격");
    } else if (weightKg >= 15) {
      score -= 15;
      reasons.push("대형 체격으로 넓은 공간 권장");
    }
  } else if (env.housing === "apt") {
    if (weightKg <= 12 || isCat) {
      score += 14;
      reasons.push("아파트·빌라 환경에 무리 없는 크기");
    } else {
      score -= 5;
    }
  } else if (env.housing === "house") {
    score += 15;
    reasons.push("여유로운 주거 환경으로 모든 체격 수용 가능");
  }

  // 2. 활동량 vs 축종·나이·체중 매칭 (최대 +15점)
  if (env.activity === "low") {
    if (isCat || ageYears >= 5) {
      score += 15;
      reasons.push("차분한 실내 교감형 성향 매칭");
    } else if (!isCat && ageYears <= 1 && weightKg > 8) {
      score -= 10;
      reasons.push("활동량이 많은 성장기 반려견");
    }
  } else if (env.activity === "mid") {
    score += 12;
    reasons.push("일상 산책·놀이 패턴과 균형 양호");
  } else if (env.activity === "high") {
    if (!isCat && ageYears <= 4) {
      score += 15;
      reasons.push("활발한 산책·야외 활동과 찰떡 궁합");
    } else {
      score += 8;
    }
  }

  // 3. 양육 경험 vs 성격·건강 특이사항 매칭 (최대 +12점)
  const needsCare = /겁|입질|예민|질환|치료|골절|경계|사나/.test(mark);
  const gentle = /순함|온순|사람을 좋아|애교|활발|친화/.test(mark);

  if (env.experience === "beginner") {
    if (gentle && !needsCare) {
      score += 12;
      reasons.push("초보 보호자도 교감하기 좋은 온순한 성향");
    } else if (needsCare) {
      score -= 12;
      reasons.push("초기 적응에 세심한 케어가 필요한 아이");
    } else {
      score += 5;
    }
  } else if (env.experience === "experienced") {
    if (needsCare) {
      score += 12;
      reasons.push("경험자의 세심한 케어가 큰 힘이 되는 아이");
    } else {
      score += 8;
    }
  }

  const finalScore = Math.max(35, Math.min(99, score));
  const summaryReason = reasons[0] || "기본 양육 조건 양호";

  return {
    score: finalScore,
    reason: summaryReason,
    allReasons: reasons
  };
}