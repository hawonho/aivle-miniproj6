
import "./BookContent.css";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    getBook,
    deleteBook,
    toggleRecommend,
    getRecommendStatus,
    toggleNotRecommend,
} from "../components/books";
import BookReview from "../components/BookReview";
import {
    getBookmarks,
    addBookmark,
    deleteBookmark,
} from "../components/bookmark";

function BookContent({ user }) {
    const { id } = useParams();
    const navigate = useNavigate();

    const [book, setBook] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [recommended, setRecommended] = useState(false);
    const [recommendLoading, setRecommendLoading] = useState(false);
    const [recommendReady, setRecommendReady] = useState(false);

    const [notRecommended, setNotRecommended] = useState(false);
    const [notRecommendReady, setNotRecommendReady] = useState(false);

    const [bookmarked, setBookmarked] = useState(false);

    // 도서 삭제
    async function handleDelete() {
        if (!user) {
            alert("로그인 후 이용할 수 있습니다.");
            navigate("/login");
            return;
        }

        if (!window.confirm("정말 삭제하시겠습니까?")) return;

        try {
            await deleteBook(id);
            navigate("/");
        } catch (error) {
            if (error.message === "403") {
                alert("작성자만 삭제할 수 있습니다.");
            } else {
                alert("삭제에 실패했습니다.");
            }
        }
    }

    // 추천 / 비추천
    async function handleVote(type) {
        if (!book) return;

        if (!user) {
            alert("로그인 후 이용할 수 있습니다.");
            navigate("/login");
            return;
        }

        if (recommendLoading) return;
        if (type === "recommend" && !recommendReady) return;
        if (type === "notRecommend" && !notRecommendReady) return;

        try {
            setRecommendLoading(true);

            const data =
                type === "recommend"
                    ? await toggleRecommend(id)
                    : await toggleNotRecommend(id);

            setRecommended(data.recommended);
            setNotRecommended(data.notRecommended);

            setBook((prev) => ({
                ...prev,
                recommend: data.recommend,
                notRecommend: data.notRecommend,
            }));
        } catch (error) {
            console.error(error);
            alert("추천·비추천 저장에 실패했습니다.");
        } finally {
            setRecommendLoading(false);
        }
    }

    // 도서 정보 조회
    useEffect(() => {
        let cancelled = false;

        async function fetchBook() {
            try {
                setLoading(true);
                setError(null);

                setRecommended(false);
                setNotRecommended(false);
                setRecommendReady(false);
                setNotRecommendReady(false);

                const data = await getBook(id);

                if (cancelled) return;

                setBook(data);

                if (user && data) {
                    try {
                        const status = await getRecommendStatus(id);

                        if (cancelled) return;

                        setRecommended(status.recommended);
                        setNotRecommended(status.notRecommended);

                        setBook((prev) => ({
                            ...prev,
                            recommend: status.recommend,
                            notRecommend: status.notRecommend,
                        }));

                        setRecommendReady(true);
                        setNotRecommendReady(true);
                    } catch (error) {
                        console.error("추천·비추천 상태 조회 실패:", error);
                    }
                }
            } catch (error) {
                if (!cancelled) {
                    setError(error.message);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        fetchBook();

        return () => {
            cancelled = true;
        };
    }, [id, user]);

    // 북마크 상태 조회
    useEffect(() => {
        let cancelled = false;

        setBookmarked(false);

        if (!user) return;

        getBookmarks()
            .then((data) => {
                if (!cancelled) {
                    setBookmarked(
                        data.some((book) => book.id === Number(id))
                    );
                }
            })
            .catch(console.error);

        return () => {
            cancelled = true;
        };
    }, [id, user]);

    // 북마크 추가 / 해제
    async function handleBookmark() {
        if (!user) {
            alert("로그인 후 이용할 수 있습니다.");
            navigate("/login");
            return;
        }

        try {
            if (bookmarked) {
                await deleteBookmark(id);
            } else {
                await addBookmark(id);
            }

            setBookmarked((prev) => !prev);
        } catch (error) {
            alert(error.message);
        }
    }

    if (loading) return <p>도서 정보를 불러오는 중</p>;
    if (error) return <p>오류: {error}</p>;
    if (!book) return <p>도서를 찾을 수 없습니다.</p>;

    const isAuthor = user && user.id === book.user?.id;

    return (
        <section className="book-content">
            <div className="book-detail">

                {/* ==========================
            표지 + 도서 기본 정보
        ========================== */}
                <div className="book-detail-hero">

                    {book.coverImageUrl && (
                        <img
                            src={
                                book.coverImageUrl.startsWith("/images/covers/")
                                    ? `/api${book.coverImageUrl}`
                                    : book.coverImageUrl
                            }
                            alt={`${book.title} 표지`}
                            className="book-cover"
                        />
                    )}

                    <div className="book-detail-info">

            <span className="book-detail-label">
              BOOK DETAIL
            </span>

                        <h3>{book.title}</h3>

                        <p className="book-detail-author">
                            {book.author} 저
                        </p>

                        <span className="book-detail-genre">
              {book.genre || "미분류"}
            </span>

                        <div className="book-detail-divider" />

                        <p className="book-detail-caption">
                            이야기가 시작되는 곳, GenieLibrary
                        </p>

                    </div>
                </div>

                {/* ==========================
            추천 / 비추천 / 북마크
        ========================== */}
                <div className="book-votes">

                    <button
                        type="button"
                        className={recommended ? "active" : ""}
                        aria-pressed={recommended}
                        onClick={() => handleVote("recommend")}
                        disabled={
                            recommendLoading ||
                            (!!user && !recommendReady)
                        }
                    >
                        👍 {recommended ? "추천 취소" : "추천"}
                        {" "}{book.recommend ?? 0}
                    </button>

                    <button
                        type="button"
                        className={notRecommended ? "active" : ""}
                        aria-pressed={notRecommended}
                        onClick={() => handleVote("notRecommend")}
                        disabled={
                            recommendLoading ||
                            (!!user && !notRecommendReady)
                        }
                    >
                        👎 {notRecommended ? "비추천 취소" : "비추천"}
                        {" "}{book.notRecommend ?? 0}
                    </button>

                    <button
                        type="button"
                        className={bookmarked ? "active" : ""}
                        aria-pressed={bookmarked}
                        onClick={handleBookmark}
                    >
                        {bookmarked ? "🔖 북마크 해제" : "🔖 북마크"}
                    </button>

                </div>

                {/* ==========================
            도서 소개
        ========================== */}
                <div className="book-description">
                    <h4>책 소개</h4>
                    <p>{book.content}</p>
                </div>

                {/* ==========================
            수정 / 삭제
        ========================== */}
                {isAuthor && (
                    <div className="book-actions">

                        <button
                            type="button"
                            onClick={() => navigate(`/books/${id}/edit`)}
                        >
                            수정
                        </button>

                        <button
                            type="button"
                            onClick={handleDelete}
                        >
                            삭제
                        </button>

                    </div>
                )}

                {/* ==========================
            리뷰
        ========================== */}
                <div className="book-review-section">
                    <BookReview bookId={id} user={user} />
                </div>

            </div>
        </section>
    );
}

export default BookContent;
