import {
  registerUser,
  loginUser,
  logoutUser,
  initAuthObserver,
  mapAuthErrorMessage,
  saveUserEnvironment,
  fetchUserEnvironment
} from "./auth.js";
import { fetchStrayAnimals, calculateDday } from "./api.js";
import {
  fetchAllRelaysMap,
  fetchAnimalRelay,
  submitRelayAction,
  addRelayComment,
  fetchUserParticipatedRelays
} from "./relay.js";
import { calculateCompatibility } from "./matcher.js";

let currentUser = null;
let allAnimals = [];
let relaysMap = {};
let userEnvironment = null;

// DOM 요소 캐싱
const animalGrid = document.getElementById("animalGrid");
const loadingIndicator = document.getElementById("loadingIndicator");
const urgentCountEl = document.getElementById("urgentCount");
const totalCountEl = document.getElementById("totalCount");
const relayTotalCountEl = document.getElementById("relayTotalCount");

const upkindFilter = document.getElementById("upkindFilter");
const sortFilter = document.getElementById("sortFilter");
const regionInput = document.getElementById("regionInput");
const searchBtn = document.getElementById("searchBtn");

const authModal = document.getElementById("authModal");
const detailModal = document.getElementById("detailModal");
const detailBody = document.getElementById("detailBody");
const envModal = document.getElementById("envModal");

const myRelaySection = document.getElementById("myRelaySection");
const allAnimalsSection = document.getElementById("allAnimalsSection");
const myRelayList = document.getElementById("myRelayList");

// 초기화
document.addEventListener("DOMContentLoaded", () => {
  bindEvents();

  initAuthObserver(async (user) => {
    currentUser = user;
    if (user) {
      userEnvironment = await fetchUserEnvironment(user.uid);
      if (userEnvironment) {
        document.getElementById("envHousing").value = userEnvironment.housing;
        document.getElementById("envActivity").value = userEnvironment.activity;
        document.getElementById("envExperience").value = userEnvironment.experience;
      }
    } else {
      userEnvironment = null;
      if (!myRelaySection.classList.contains("hidden")) {
        showAllSection();
      }
    }
    if (allAnimals.length > 0) renderFilteredAnimals();
  });

  loadDashboardData();
});

// 데이터 로드 (공공데이터 + Firestore 릴레이 현황 병합)
async function loadDashboardData() {
  loadingIndicator.classList.remove("hidden");
  loadingIndicator.textContent = "구조 동물 데이터를 불러오는 중입니다...";
  animalGrid.innerHTML = "";

  try {
    const [animals, relayDataMap] = await Promise.all([
      fetchStrayAnimals({ upkind: upkindFilter.value, numOfRows: 60 }),
      fetchAllRelaysMap().catch(() => ({}))
    ]);

    allAnimals = animals;
    relaysMap = relayDataMap;

    updateSummaryStats();
    renderFilteredAnimals();
  } catch (err) {
    loadingIndicator.textContent = `데이터 로드 실패: ${err.message} (js/config.js의 API 키를 확인해 주세요)`;
  }
}

// 상단 요약 통계 업데이트
function updateSummaryStats() {
  const urgentAnimals = allAnimals.filter((a) => a.ddayInfo.isUrgent);
  const totalRelays = Object.values(relaysMap).reduce(
    (sum, item) => sum + (item.cheerCount || 0),
    0
  );

  urgentCountEl.textContent = `${urgentAnimals.length}마리`;
  totalCountEl.textContent = `${allAnimals.length}마리`;
  relayTotalCountEl.textContent = `${totalRelays}건`;
}

// 필터 및 정렬 적용 후 카드 렌더링
function renderFilteredAnimals() {
  loadingIndicator.classList.add("hidden");
  const keyword = regionInput.value.trim();
  const sortBy = sortFilter.value;

  let filtered = allAnimals.filter((animal) => {
    if (!keyword) return true;
    return (
      animal.careAddr.includes(keyword) ||
      animal.orgNm.includes(keyword) ||
      animal.happenPlace.includes(keyword)
    );
  });

  filtered.sort((a, b) => {
    if (sortBy === "urgent") {
      const aDays = a.ddayInfo.daysLeft < 0 ? 999 : a.ddayInfo.daysLeft;
      const bDays = b.ddayInfo.daysLeft < 0 ? 999 : b.ddayInfo.daysLeft;
      return aDays - bDays;
    }
    if (sortBy === "match") {
      const aScore = calculateCompatibility(a, userEnvironment)?.score || 0;
      const bScore = calculateCompatibility(b, userEnvironment)?.score || 0;
      return bScore - aScore;
    }
    if (sortBy === "popular") {
      const aCount = relaysMap[a.desertionNo]?.cheerCount || 0;
      const bCount = relaysMap[b.desertionNo]?.cheerCount || 0;
      return bCount - aCount;
    }
    return b.desertionNo.localeCompare(a.desertionNo);
  });

  if (filtered.length === 0) {
    animalGrid.innerHTML = `<p class="loading">조건에 맞는 구조 동물이 없습니다.</p>`;
    return;
  }

  animalGrid.innerHTML = filtered
    .map((animal) => {
      const relay = relaysMap[animal.desertionNo] || { cheerCount: 0, applicants: [] };
      const fosterCount = (relay.applicants || []).filter((a) => a.type !== "공고 홍보 응원").length;
      const match = calculateCompatibility(animal, userEnvironment);

      const matchBadgeHtml = match
        ? `<div style="background:#fef6e4;border:1px solid #f3dfb9;color:#9a5b13;padding:6px 10px;border-radius:12px;font-size:0.79rem;font-weight:700;margin-bottom:10px;">
             💘 궁합 ${match.score}점 · ${match.reason}
           </div>`
        : `<div style="background:#f6efe6;color:#8c7a6b;padding:6px 10px;border-radius:12px;font-size:0.77rem;margin-bottom:10px;">
             🏡 양육환경 설정 시 맞춤 궁합 표시
           </div>`;

      return `
        <article class="animal-card" data-id="${animal.desertionNo}">
          <div class="card-img-wrap">
            <img src="${animal.popfile}" alt="${animal.kindCd}" loading="lazy"
                 onerror="this.src='https://placehold.co/400x300?text=No+Image'" />
            <span class="dday-badge ${animal.ddayInfo.isUrgent ? "urgent" : ""}">
              ${animal.ddayInfo.label}
            </span>
          </div>
          <div class="card-body">
            <div>
              <h3 class="card-title">${animal.kindCd}</h3>
              <p class="card-meta">
                ${animal.sexLabel} · ${animal.age} · ${animal.weight}<br/>
                📍 ${animal.careNm} (${animal.orgNm || animal.careAddr.split(" ").slice(0, 2).join(" ")})
              </p>
              ${matchBadgeHtml}
            </div>
            <div class="relay-bar">
              <span>💛 응원 ${relay.cheerCount || 0}회</span>
              <span>🏠 임보/입양 희망 ${fosterCount}명</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// 상세 모달 열기 & 실시간 릴레이 UI 렌더링
async function openAnimalDetail(desertionNo) {
  const animal = allAnimals.find((a) => a.desertionNo === desertionNo);
  if (!animal) return;

  detailModal.classList.remove("hidden");
  detailBody.innerHTML = `<p class="loading">상세 정보와 실시간 릴레이 현황을 불러오는 중...</p>`;

  const relay = await fetchAnimalRelay(desertionNo);
  relaysMap[desertionNo] = relay;

  const match = calculateCompatibility(animal, userEnvironment);
  const detailMatchBox = match
    ? `<div style="background:#fdf2f8;border:1px solid #fbcfe8;color:#9d174d;padding:12px 14px;border-radius:10px;font-size:0.86rem;">
         <strong>💘 나의 양육환경 맞춤 궁합: ${match.score}점</strong>
         <ul style="margin:6px 0 0 18px;">
           ${(match.allReasons.length > 0 ? match.allReasons : [match.reason])
             .map((r) => `<li>${r}</li>`)
             .join("")}
         </ul>
       </div>`
    : "";

  const applicantsHtml =
    (relay.applicants || []).length > 0
      ? relay.applicants
          .map((ap) => {
            const isMe = currentUser && ap.uid === currentUser.uid;
            return `<span style="display:inline-block;background:${isMe ? "#fdece7" : "#eff6ff"};color:${isMe ? "#d66548" : "#1d4ed8"};border:${isMe ? "1px solid #e87a5d" : "none"};padding:4px 10px;border-radius:14px;font-size:0.8rem;margin:3px;">
              <strong>${escapeHtml(ap.name)}${isMe ? " (나)" : ""}</strong> · ${ap.type}
            </span>`;
          })
          .join("")
      : `<p style="font-size:0.85rem;color:#64748b;">아직 첫 번째 관심 등록자가 없습니다. 첫 릴레이 주자가 되어주세요!</p>`;

  const logsHtml =
    (relay.relayLogs || []).length > 0
      ? relay.relayLogs
          .slice()
          .reverse()
          .map((log) => {
            const isMe = currentUser && log.uid === currentUser.uid;
            return `
              <div style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:0.88rem;">
                <strong>${escapeHtml(log.name)}${isMe ? " (나)" : ""}</strong> <span style="color:#94a3b8;font-size:0.78rem;">(${log.createdAt})</span>
                <p style="margin-top:4px;">${escapeHtml(log.message)}</p>
              </div>
            `;
          })
          .join("")
      : `<p style="font-size:0.85rem;color:#64748b;padding:8px 0;">첫 응원 또는 SNS 공유 인증 메시지를 남겨보세요.</p>`;
      
  detailBody.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;gap:18px;flex-wrap:wrap;">
        <img src="${animal.popfile}" alt="${animal.kindCd}"
             style="width:240px;height:220px;object-fit:cover;border-radius:12px;"
             onerror="this.src='https://placehold.co/400x300?text=No+Image'" />
        <div style="flex:1;min-width:220px;">
          <span class="dday-badge ${animal.ddayInfo.isUrgent ? "urgent" : ""}" style="position:static;display:inline-block;margin-bottom:8px;">
            ${animal.ddayInfo.label} (종료일: ${animal.noticeEdt})
          </span>
          <h2 style="font-size:1.3rem;margin-bottom:8px;">${animal.kindCd}</h2>
          <p style="font-size:0.9rem;color:#475569;line-height:1.7;">
            <strong>공고번호:</strong> ${animal.noticeNo}<br/>
            <strong>성별/중성화:</strong> ${animal.sexLabel} (${animal.neuterLabel})<br/>
            <strong>나이/체중:</strong> ${animal.age} / ${animal.weight}<br/>
            <strong>특징:</strong> ${animal.specialMark}<br/>
            <strong>보호소:</strong> ${animal.careNm} (${animal.careTel})<br/>
            <strong>주소:</strong> ${animal.careAddr}
          </p>
        </div>
      </div>

      ${detailMatchBox}

      <hr style="border:none;border-top:1px solid #e2e8f0;" />

      <!-- 자율 선택 기능: 실시간 입양/임보 관심 릴레이 -->
      <div style="background:#f8fafc;padding:16px;border-radius:12px;border:1px solid #e2e8f0;">
        <h3 style="font-size:1.05rem;margin-bottom:6px;">🤝 실시간 임시보호·입양 관심 릴레이</h3>
        <p style="font-size:0.84rem;color:#64748b;margin-bottom:12px;">
          로그인한 회원의 관심 상태가 실시간으로 공유되어 중복 안락사를 막고 입양 연계를 돕습니다.
        </p>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <button class="btn btn-primary relay-action-btn" data-type="임시보호 희망">🏠 임시보호 희망</button>
          <button class="btn btn-outline relay-action-btn" data-type="입양 상담 희망">💛 입양 상담 희망</button>
          <button class="btn btn-outline relay-action-btn" data-type="공고 홍보 응원">📣 공고 홍보 응원</button>
        </div>

        <div style="margin-bottom:14px;">
          <strong style="font-size:0.85rem;display:block;margin-bottom:6px;">현재 참여 중인 시민 (${(relay.applicants || []).length}명):</strong>
          <div>${applicantsHtml}</div>
        </div>

        <!-- 한 줄 응원/공유 인증 폼 -->
        <form id="relayCommentForm" style="display:flex;gap:8px;margin-top:10px;">
          <input type="text" id="relayCommentInput" placeholder="예: 인스타그램 스토리에 공고 공유했습니다!"
                 style="flex:1;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;" />
          <button type="submit" class="btn btn-primary">릴레이 남기기</button>
        </form>

        <div style="margin-top:12px;max-height:180px;overflow-y:auto;">
          ${logsHtml}
        </div>
      </div>
    </div>
  `;

  // 상세 모달 내부 버튼 이벤트 연결
  detailBody.querySelectorAll(".relay-action-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser) {
        alert("관심 릴레이 참여를 위해 먼저 로그인해 주세요.");
        detailModal.classList.add("hidden");
        authModal.classList.remove("hidden");
        return;
      }
      try {
        btn.disabled = true;
        await submitRelayAction({
          animal,
          user: currentUser,
          actionType: btn.dataset.type
        });
        await openAnimalDetail(desertionNo);
        updateSummaryStats();
        renderFilteredAnimals();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });

  const commentForm = document.getElementById("relayCommentForm");
  commentForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) {
      alert("응원 메시지를 남기려면 먼저 로그인해 주세요.");
      detailModal.classList.add("hidden");
      authModal.classList.remove("hidden");
      return;
    }
    const input = document.getElementById("relayCommentInput");
    try {
      await addRelayComment({
        animal,
        user: currentUser,
        message: input.value
      });
      await openAnimalDetail(desertionNo);
      updateSummaryStats();
      renderFilteredAnimals();
    } catch (err) {
      alert(err.message);
    }
  });
}

// 내 관심 릴레이 목록 보기
// 내 관심 릴레이 목록 보기
async function openMyRelaySection() {
  if (!currentUser) return;
  allAnimalsSection.classList.add("hidden");
  document.querySelector(".filter-bar").classList.add("hidden"); // 필터 바 숨기기 추가
  myRelaySection.classList.remove("hidden");
  myRelayList.innerHTML = `<p class="loading">참여 내역을 불러오는 중...</p>`;

  const myItems = await fetchUserParticipatedRelays(currentUser.uid);
  if (myItems.length === 0) {
    myRelayList.innerHTML = `<p class="loading">아직 참여한 관심 릴레이가 없습니다. 구조 동물 카드에서 첫 릴레이를 시작해보세요!</p>`;
    return;
  }

  myRelayList.innerHTML = myItems
    .map((item) => {
      const dday = calculateDday(item.noticeEdt);
      const myActions = (item.applicants || [])
        .filter((a) => a.uid === currentUser.uid)
        .map((a) => a.type)
        .join(", ");

      return `
        <article class="animal-card" data-id="${item.desertionNo}">
          <div class="card-img-wrap">
            <img src="${item.popfile || "https://placehold.co/400x300?text=No+Image"}" alt="${item.animalSummary}" />
            <span class="dday-badge ${dday.isUrgent ? "urgent" : ""}">${dday.label}</span>
          </div>
          <div class="card-body">
            <div>
              <h3 class="card-title">${item.animalSummary}</h3>
              <p class="card-meta">보호소: ${item.careNm || "-"}</p>
            </div>
            <div class="relay-bar">
              <span>내 참여: ${myActions || "응원 메시지 작성"}</span>
              <span>총 응원 ${item.cheerCount || 0}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function showAllSection() {
  myRelaySection.classList.add("hidden");
  document.querySelector(".filter-bar").classList.remove("hidden"); // 필터 바 다시 보이기 추가
  allAnimalsSection.classList.remove("hidden");
}

// 전역 이벤트 바인딩
function bindEvents() {
  searchBtn.addEventListener("click", loadDashboardData);
  sortFilter.addEventListener("change", renderFilteredAnimals);
  regionInput.addEventListener("keyup", (e) => {
    if (e.key === "Enter") renderFilteredAnimals();
  });

  // 카드 클릭 시 상세 모달 오픈 (이벤트 위임)
  animalGrid.addEventListener("click", (e) => {
    const card = e.target.closest(".animal-card");
    if (card) openAnimalDetail(card.dataset.id);
  });

  myRelayList.addEventListener("click", (e) => {
    const card = e.target.closest(".animal-card");
    if (card) openAnimalDetail(card.dataset.id);
  });

  // 내 관심 릴레이 탭 전환
  document.getElementById("myRelayTabBtn").addEventListener("click", openMyRelaySection);
  document.getElementById("backToAllBtn").addEventListener("click", showAllSection);
  document.getElementById("logoBtn").addEventListener("click", (e) => {
    e.preventDefault();
    showAllSection();
  });

  // 양육환경 설문 모달 열기 & 저장
  document.getElementById("openEnvModalBtn").addEventListener("click", () => {
    envModal.classList.remove("hidden");
  });

  document.getElementById("envForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const envData = {
      housing: document.getElementById("envHousing").value,
      activity: document.getElementById("envActivity").value,
      experience: document.getElementById("envExperience").value
    };

    try {
      await saveUserEnvironment(currentUser.uid, envData);
      userEnvironment = envData;
      sortFilter.value = "match";
      envModal.classList.add("hidden");
      renderFilteredAnimals();
    } catch (err) {
      alert(`환경 저장 실패: ${err.message}`);
    }
  });

  // 모달 열기/닫기
  document.getElementById("openAuthModalBtn").addEventListener("click", () => {
    authModal.classList.remove("hidden");
  });

  document.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", () => {
      document.getElementById(el.dataset.close).classList.add("hidden");
    });
  });

  // 로그인 / 회원가입 탭 전환
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");

  tabLogin.addEventListener("click", () => {
    tabLogin.classList.add("active");
    tabSignup.classList.remove("active");
    loginForm.classList.remove("hidden");
    signupForm.classList.add("hidden");
  });

  tabSignup.addEventListener("click", () => {
    tabSignup.classList.add("active");
    tabLogin.classList.remove("active");
    signupForm.classList.remove("hidden");
    loginForm.classList.add("hidden");
  });

  // 로그인 제출
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("loginError");
    errorEl.textContent = "";
    try {
      await loginUser({
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value
      });
      loginForm.reset();
      authModal.classList.add("hidden");
    } catch (err) {
      errorEl.textContent = mapAuthErrorMessage(err);
    }
  });

  // 회원가입 제출
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("signupError");
    errorEl.textContent = "";
    try {
      await registerUser({
        name: document.getElementById("signupName").value,
        email: document.getElementById("signupEmail").value,
        password: document.getElementById("signupPassword").value
      });
      signupForm.reset();
      authModal.classList.add("hidden");
    } catch (err) {
      errorEl.textContent = mapAuthErrorMessage(err);
    }
  });

  // 로그아웃
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await logoutUser();
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}