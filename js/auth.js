import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "./firebase-init.js";

// 이메일 정규식 검증
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function isValidEmail(email) {
  return EMAIL_REGEX.test(email.trim());
}

// 회원가입: 계정 생성 + displayName 저장 + Firestore 프로필 생성
export async function registerUser({ email, password, name }) {
  const cleanEmail = email.trim();
  const cleanName = name.trim();

  if (!isValidEmail(cleanEmail)) {
    throw new Error("올바른 이메일 주소 형식을 입력해 주세요.");
  }
  if (password.length < 6) {
    throw new Error("비밀번호는 6자 이상이어야 합니다.");
  }
  if (cleanName.length < 2) {
    throw new Error("이름(표시명)은 2자 이상 입력해 주세요.");
  }

  const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const user = userCredential.user;

  // Firebase Auth 프로필에 사용자 이름(displayName) 저장
  await updateProfile(user, { displayName: cleanName });

  // Firestore users 컬렉션에도 사용자 정보 기록
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    email: cleanEmail,
    name: cleanName,
    createdAt: serverTimestamp()
  });

  return user;
}

// 로그인
export async function loginUser({ email, password }) {
  const cleanEmail = email.trim();
  if (!isValidEmail(cleanEmail)) {
    throw new Error("올바른 이메일 주소 형식을 입력해 주세요.");
  }
  const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return userCredential.user;
}

// 로그아웃
export async function logoutUser() {
  await signOut(auth);
}

// 인증 상태 변화 감지 및 상단 UI 반영
export function initAuthObserver(onUserChanged) {
  const openAuthModalBtn = document.getElementById("openAuthModalBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const userGreeting = document.getElementById("userGreeting");
  const myRelayTabBtn = document.getElementById("myRelayTabBtn");
  const openEnvModalBtn = document.getElementById("openEnvModalBtn");

  onAuthStateChanged(auth, (user) => {
    if (user) {
      const displayName = user.displayName || user.email.split("@")[0];
      userGreeting.textContent = `${displayName}님 환영합니다`;
      userGreeting.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");
      myRelayTabBtn.classList.remove("hidden");
      if (openEnvModalBtn) openEnvModalBtn.classList.remove("hidden");
      openAuthModalBtn.classList.add("hidden");
    } else {
      userGreeting.textContent = "";
      userGreeting.classList.add("hidden");
      logoutBtn.classList.add("hidden");
      myRelayTabBtn.classList.add("hidden");
      if (openEnvModalBtn) openEnvModalBtn.classList.add("hidden");
      openAuthModalBtn.classList.remove("hidden");
    }

    if (typeof onUserChanged === "function") {
      onUserChanged(user);
    }
  });
}

// 사용자 양육환경 프로필 저장
export async function saveUserEnvironment(uid, envData) {
  await setDoc(
    doc(db, "users", uid),
    {
      environment: {
        ...envData,
        updatedAt: serverTimestamp()
      }
    },
    { merge: true }
  );
}

// 사용자 양육환경 프로필 불러오기
export async function fetchUserEnvironment(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data().environment || null;
}

// Firebase 에러 메시지 한글 변환
export function mapAuthErrorMessage(error) {
  switch (error.code) {
    case "auth/email-already-in-use":
      return "이미 가입된 이메일 주소입니다.";
    case "auth/invalid-email":
      return "유효하지 않은 이메일 형식입니다.";
    case "auth/weak-password":
      return "비밀번호를 6자 이상으로 설정해 주세요.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "이메일 또는 비밀번호가 일치하지 않습니다.";
    default:
      return error.message || "인증 처리 중 오류가 발생했습니다.";
  }
}