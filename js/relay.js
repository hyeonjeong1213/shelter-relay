// js/relay.js 상단 import 수정
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  arrayUnion,
  increment
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { db } from "./firebase-init.js";

const COLLECTION_NAME = "animal_relays";

// 전체 릴레이 문서를 조회해 { [desertionNo]: relayData } 맵으로 반환
export async function fetchAllRelaysMap() {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const map = {};
  snapshot.forEach((docSnap) => {
    map[docSnap.id] = docSnap.data();
  });
  return map;
}

// 특정 유기번호의 릴레이 상세 조회
export async function fetchAnimalRelay(desertionNo) {
  const ref = doc(db, COLLECTION_NAME, String(desertionNo));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return {
      desertionNo: String(desertionNo),
      cheerCount: 0,
      applicants: [],
      relayLogs: []
    };
  }
  return snap.data();
}

// 임시보호 / 입양 상담 / 홍보 응원 등록
export async function submitRelayAction({ animal, user, actionType }) {
  if (!user) throw new Error("로그인이 필요한 기능입니다.");

  const ref = doc(db, COLLECTION_NAME, String(animal.desertionNo));
  const snap = await getDoc(ref);
  const userName = user.displayName || user.email.split("@")[0];

  const applicantEntry = {
    uid: user.uid,
    name: userName,
    type: actionType, // "임시보호 희망" | "입양 상담 희망" | "공고 홍보 응원"
    createdAt: new Date().toISOString()
  };

  if (!snap.exists()) {
    await setDoc(ref, {
      desertionNo: String(animal.desertionNo),
      animalSummary: `${animal.kindCd} (${animal.orgNm || animal.careAddr})`,
      popfile: animal.popfile,
      careNm: animal.careNm,
      noticeEdt: animal.noticeEdt,
      cheerCount: 1,
      applicants: [applicantEntry],
      participantUids: [user.uid],
      relayLogs: []
    });
  } else {
    const existing = snap.data();
    const alreadySameAction = (existing.applicants || []).some(
      (a) => a.uid === user.uid && a.type === actionType
    );
    if (alreadySameAction) {
      throw new Error(`이미 '${actionType}' 상태로 참여하셨습니다.`);
    }

    await updateDoc(ref, {
      cheerCount: increment(1),
      applicants: arrayUnion(applicantEntry),
      participantUids: arrayUnion(user.uid)
    });
  }
}

// 한 줄 릴레이 응원 및 SNS 공유 인증 메시지 등록
export async function addRelayComment({ animal, user, message }) {
  if (!user) throw new Error("로그인이 필요한 기능입니다.");
  const cleanMsg = message.trim();
  if (!cleanMsg) throw new Error("응원 메시지를 입력해 주세요.");

  const ref = doc(db, COLLECTION_NAME, String(animal.desertionNo));
  const snap = await getDoc(ref);
  const userName = user.displayName || user.email.split("@")[0];

  const logEntry = {
    uid: user.uid,
    name: userName,
    message: cleanMsg,
    createdAt: new Date().toLocaleString("ko-KR")
  };

  if (!snap.exists()) {
    await setDoc(ref, {
      desertionNo: String(animal.desertionNo),
      animalSummary: `${animal.kindCd} (${animal.orgNm || animal.careAddr})`,
      popfile: animal.popfile,
      careNm: animal.careNm,
      noticeEdt: animal.noticeEdt,
      cheerCount: 1,
      applicants: [],
      participantUids: [user.uid],
      relayLogs: [logEntry]
    });
  } else {
    await updateDoc(ref, {
      cheerCount: increment(1),
      participantUids: arrayUnion(user.uid),
      relayLogs: arrayUnion(logEntry)
    });
  }
}

// 로그인한 사용자가 참여한 릴레이 내역 조회
// [수정] 로그인한 사용자의 고유 uid가 포함된 릴레이 문서만 Firestore에서 직접 조회
export async function fetchUserParticipatedRelays(uid) {
  if (!uid) return [];
  const q = query(
    collection(db, COLLECTION_NAME),
    where("participantUids", "array-contains", uid)
  );
  const snapshot = await getDocs(q);
  const results = [];
  snapshot.forEach((docSnap) => {
    results.push(docSnap.data());
  });
  return results;
}