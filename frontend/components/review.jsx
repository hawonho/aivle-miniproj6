const API_URL = "/api/reviews"; //"http://localhost:8080/reviews";

// 리뷰 조회
export async function getReviews(bookId) {
    const response = await fetch(
        `${API_URL}?bookId=${encodeURIComponent(bookId)}`
    );

    if (!response.ok) throw new Error("리뷰 조회 실패");

    return await response.json();
}

// 리뷰 등록
export async function createReview(review) {
    const token = localStorage.getItem("accessToken");

        if (!token) {
            throw new Error("로그인 토큰이 없습니다.");
        }
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(review)
    });

    if (!response.ok) throw new Error("리뷰 등록 실패");

    return await response.json();
}
// 리뷰 삭제
export async function deleteReview(reviewId) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(`${API_URL}/${reviewId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error("리뷰 삭제 실패");
    }
}
// 리뷰 수정
export async function updateReview(reviewId, content) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(`${API_URL}/${reviewId}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
            content: content.trim()
        })
    });

    if (!response.ok) {
        throw new Error("리뷰 수정 실패");
    }

    return await response.json();
}

// 리뷰 추천 등록 및 취소
export async function toggleReviewRecommend(reviewId) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(
        `${API_URL}/${reviewId}/recommend`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {
        throw new Error("리뷰 추천 처리 실패");
    }

    return await response.json();
}

// 리뷰 비추천 등록 및 취소
export async function toggleReviewNotRecommend(reviewId) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(
        `${API_URL}/${reviewId}/not-recommend`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {
        throw new Error("리뷰 비추천 처리 실패");
    }

    return await response.json();
}

// 리뷰 추천·비추천 상태 조회
export async function getReviewRecommendStatus(reviewId) {
    const token = localStorage.getItem("accessToken");

    if (!token) {
        throw new Error("로그인이 필요합니다.");
    }

    const response = await fetch(
        `${API_URL}/${reviewId}/recommend`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {
        throw new Error("리뷰 추천 상태 조회 실패");
    }

    return await response.json();
}