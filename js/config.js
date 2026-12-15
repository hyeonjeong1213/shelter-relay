// 1. Firebase Console > 프로젝트 설정 > 내 앱(웹)에서 복사한 설정값으로 교체하세요.
export const firebaseConfig = {
  apiKey: "AIzaSyCTVGXSqf0MTnl15cbZbS8sdeN7ry1Pb0o",
  authDomain: "myproject-8fe0e.firebaseapp.com",
  projectId: "myproject-8fe0e",
  storageBucket: "myproject-8fe0e.firebasestorage.app",
  messagingSenderId: "128898206945",
  appId: "1:128898206945:web:21a7896dea99fff00efba0"
};

// 2. 공공데이터포털(data.go.kr)에서 발급받은 '일반 인증키(Encoding)'를 입력하세요.
export const PUBLIC_DATA_CONFIG = {
  serviceKey: "96be0511685b05c9ba06f9a05e7ee06a9387b229516bb06bacfc732aea8f9677",
  // 농림축산식품부 농림축산검역본부_국가동물보호정보시스템 구조 동물 조회 서비스 엔드포인트
  // (활용가이드의 최신 오퍼레이션 URL이 다를 경우 아래 baseUrl만 수정하면 됩니다)
  baseUrl: "https://apis.data.go.kr/1543061/abandonmentPublicService_v2/abandonmentPublic_v2"
};