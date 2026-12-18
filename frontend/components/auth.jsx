const API_URL = "/api/auth"; //"http://localhost:8080/auth";

// =========================
// 로그인
// =========================
export async function login(email, pw) {
    const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, pw })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "로그인 실패");
    }

    return await response.json();
}

// =========================
// 회원가입
// =========================
export async function signup(data) {
    const response = await fetch(`${API_URL}/signup`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "회원가입 실패");
    }
}

// =========================
// 회원 정보 수정
// =========================
export async function updateUser(data) {
    const response = await fetch(`${API_URL}/me`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("accessToken")}`
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "회원 정보 수정 실패");
    }
}

// =========================
// 프로필 이미지 업로드
// =========================
export async function uploadProfileImage(file) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    // 파일 선택 여부 확인
    if (!file) {
        throw new Error("이미지를 선택해주세요.");
    }

    // 이미지 형식 검사
    const allowedTypes = ["image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
        throw new Error("JPG 또는 PNG 이미지만 업로드할 수 있습니다.");
    }

    // 최대 파일 용량 검사 (5MB)
    if (file.size > 5 * 1024 * 1024) {
        throw new Error("이미지는 최대 5MB까지 업로드할 수 있습니다.");
    }

    // 이미지 파일 전송을 위한 FormData 생성
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_URL}/me/profile-image`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`
        },
        body: formData
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "프로필 이미지 업로드 실패");
    }

    return await response.json();
}

// =========================
// 프로필 이미지 삭제
// =========================
export async function deleteProfileImage() {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(`${API_URL}/me/profile-image`, {
        method: "DELETE",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "프로필 이미지 삭제 실패");
    }
}

// =========================
// 회원 탈퇴
// =========================
export async function deleteUser(pw) {
    const token = localStorage.getItem("accessToken");

    const response = await fetch(`${API_URL}/me`, {
        method: "DELETE",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ pw })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "회원 탈퇴 실패");
    }
}

// =========================
// 로그인 상태 확인
// =========================
export async function checkLogin() {
    const token = localStorage.getItem("accessToken");

    if (!token) return false;

    const response = await fetch(`${API_URL}/me`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    });

    if (response.status === 401) return false;

    if (!response.ok) {
        throw new Error("인증 확인 실패");
    }

    return true;
}

// =========================
// 현재 로그인 회원 정보 조회
// =========================
export async function getCurrentUser() {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(`${API_URL}/me`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "회원 정보 조회 실패");
    }

    return await response.json();
}