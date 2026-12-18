const API_URL = "/api/bookmarks"; //"http://localhost:8080/bookmarks";

export async function getBookmarks() {
    const response = await fetch(API_URL, {
        headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`
        }
    });

    if (!response.ok) throw new Error("북마크 조회 실패");

    return await response.json();
}

export async function addBookmark(bookId) {
    const response = await fetch(`${API_URL}/${bookId}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`
        }
    });

    if(!response.ok) throw new Error("북마크 등록 실패");
}

export async function deleteBookmark(bookId) {
    const response = await fetch(`${API_URL}/${bookId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`
        }
    });

    if(!response.ok) throw new Error("북마크 해제 실패");
}