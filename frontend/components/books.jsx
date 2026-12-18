const API_URL = "/api/books"; //"http://localhost:8080/books";

// 전체 도서 조회
export async function getBooks() {
    try{
        const response = await fetch(API_URL);
        return await response.json();
    } catch(error) {
        console.error("도서 조회 실패: ", error);
    }
}

// 특정 도서 조회
export async function getBook(id) {
    try {
        const response = await fetch(`${API_URL}/${id}`);
        return response.json();
    } catch(error) {
        console.error("도서 상세 조회 실패: ", error);
    }
}

// 토큰 헤더 생성
const authHeader = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("accessToken")}`
});

// 도서 등록
export async function createBook(book) {
    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: authHeader(),
            body: JSON.stringify(book)
        });

        return response.json();
    } catch (error) {
        console.log("도서 등록 실패: ", error);
    }
}

// 도서 수정
export async function updateBook(id, book) {
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "PATCH",
            headers: authHeader(),
            body: JSON.stringify(book)
        });
        if (!response.ok) throw new Error(response.status);
        return response.json();
    } catch(error) {
        console.log("도서 수정 실패: ", error);
        throw error;
    }
}

// 도서 삭제
export async function deleteBook(id) {
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
            headers: authHeader()
        });
        if (!response.ok) throw new Error(response.status);
    } catch(error) {
        console.log("도서 삭제 실패: ", error);
        throw error;
    }
}

// 도서 검색
export async function searchBooks(keyword) {
  const response = await fetch(
    `${API_URL}?title_like=${encodeURIComponent(keyword)}`
  );

  if (!response.ok) {
    throw new Error("도서 검색 실패");
  }

  return await response.json();
}

// 도서 추천 등록 및 취소
export async function toggleRecommend(id) {
    const response = await fetch(`${API_URL}/${id}/recommend`, {
        method: "POST",
        headers: authHeader()
    });

    if (!response.ok) {
        throw new Error("도서 추천 처리 실패");
    }

    return await response.json();
}

// 도서 추천 상태 조회
export async function getRecommendStatus(id) {
    const response = await fetch(`${API_URL}/${id}/recommend`, {
        method: "GET",
        headers: authHeader()
    });

    if (!response.ok) {
        const message = await response.text();

        console.error("HTTP 상태 코드:", response.status);
        console.error("서버 오류 내용:", message);

        throw new Error("추천 상태 조회 실패");
    }

    return await response.json();
}

// 도서 비추천 등록 및 취소
export async function toggleNotRecommend(id) {
    const response = await fetch(
        `${API_URL}/${id}/not-recommend`,
        {
            method: "POST",
            headers: authHeader()
        }
    );

    if (!response.ok) {
        throw new Error("도서 비추천 처리 실패");
    }

    return await response.json();
}

// 도서 비추천 상태 조회
export async function getNotRecommendStatus(id) {
    const response = await fetch(
        `${API_URL}/${id}/not-recommend`,
        {
            method: "GET",
            headers: authHeader()
        }
    );

    if (!response.ok) {
        const message = await response.text();

        console.error("HTTP 상태 코드:", response.status);
        console.error("서버 오류 내용:", message);

        throw new Error("비추천 상태 조회 실패");
    }

    return await response.json();
}