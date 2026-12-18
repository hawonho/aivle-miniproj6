import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getBooks, searchBooks } from "../components/books";
import { getReviews } from "../components/review";

const GENRES = [
  "소설", "동화", "호러", "SF", "판타지", "추리", "로맨스", "에세이", "교육", "기타"
];

function Home({ searchKeyword }) {
  const [books, setBooks] = useState([]);
  const [sortBy, setSortBy] = useState("latest");
  const [selectdGenre, setSelectedGenre] = useState("all");
  const [reviewCounts, setReviewCounts] = useState({});
  const [reviewsLoading, setReviewsLoading] = useState(true);

    // 책 카드 뒷면에 표시할 리뷰
  const [previewReviews, setPreviewReviews] = useState({});
  const [previewStatus, setPreviewStatus] = useState({});

  // 불필요한 리뷰 API 중복 호출 방지
  const requestedReviews = useRef(new Set());
  const previewTimer = useRef(null);

  // 마우스를 일정 시간 올린 경우에만 리뷰 조회
  const handlePreviewEnter = (bookId) => {
    clearTimeout(previewTimer.current);

    const key = String(bookId);

    if (requestedReviews.current.has(key)) return;

    previewTimer.current = setTimeout(async () => {
      if (requestedReviews.current.has(key)) return;

      requestedReviews.current.add(key);

      setPreviewStatus(prev => ({
        ...prev,
        [key]: "loading"
      }));

      try {
        const data = await getReviews(bookId);

        const latestReviews = (Array.isArray(data) ? data : [])
          .sort((a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
          )
          .slice(0, 3);

        setPreviewReviews(prev => ({
          ...prev,
          [key]: latestReviews
        }));

        setPreviewStatus(prev => ({
          ...prev,
          [key]: "success"
        }));
      } catch (error) {
        console.error("미리보기 리뷰 조회 실패:", error);

        requestedReviews.current.delete(key);

        setPreviewStatus(prev => ({
          ...prev,
          [key]: "error"
        }));
      }
    }, 250);
  };

  const handlePreviewLeave = () => {
    clearTimeout(previewTimer.current);
  };

  useEffect(() => {
    return () => clearTimeout(previewTimer.current);
  }, []);
  // =========================
  // 도서 데이터 불러오기
  // =========================

  useEffect(() => {
    let cancelled = false;

    async function fetchBooks() {
      try {
        const data = searchKeyword
          ? await searchBooks(searchKeyword)
          : await getBooks();

        if (!cancelled) {
          setBooks(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("도서 조회 오류:", error);
        if (!cancelled) setBooks([]);
      }
    }

    fetchBooks();

    // 3초마다 도서 데이터 갱신
    const interval = setInterval(fetchBooks, 8080);


    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [searchKeyword]);

  // =========================
  // 도서별 리뷰 개수 불러오기
  // =========================

  useEffect(() => {
    let cancelled = false;
    setReviewsLoading(true);

    async function fetchReviews() {
      try {

        const response = await fetch(
            "/api/reviews/counts" //"http://localhost:8080/reviews/counts"
        );

        if (!response.ok) {
          throw new Error("리뷰 데이터 불러오기 실패");
        }

        const data = await response.json();

        if (data === null || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("리뷰 개수 데이터 형식이 올바르지 않습니다.");
        }

        if (!cancelled) {
          setReviewCounts(data);
        }
      } catch (error) {
        console.error("리뷰 조회 오류:", error);
      } finally {
        if (!cancelled) {
          setReviewsLoading(false);
        }
      }
    }

    fetchReviews();

    // 3초마다 리뷰 데이터 갱신
    const interval = setInterval(fetchReviews, 8080);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // =========================
  // 베스트 도서 TOP 3
  // =========================

  const bestBooks = [...books]
    .sort(
      (a, b) =>
        (Number(b.recommend) || 0) -
        (Number(a.recommend) || 0)
    )
    .slice(0, 3);

  // =========================
  // 신간 도서 TOP 3
  // =========================

  const newBooks = [...books]
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
    )
    .slice(0, 3);

  // =========================
  // 전체 도서 목록 정렬
  // =========================

  const filteredBooks = books.filter(book => 
    selectdGenre === "all" || book.genre === selectdGenre
  );

  const sortedBooks = [...filteredBooks].sort((a, b) => {
    switch (sortBy) {
      // 추천순
      case "popular":
        return (
          (Number(b.recommend) || 0) -
          (Number(a.recommend) || 0)
        );

      // 리뷰 많은 순
      case "reviews":
        return (
          (reviewCounts[String(b.id)] || 0) -
          (reviewCounts[String(a.id)] || 0)
        );

      // 최신순
      case "latest":
        return (
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
        );

      // 오래된순
      case "oldest":
        return (
          new Date(a.createdAt || 0) -
          new Date(b.createdAt || 0)
        );

      // 가나다순
      case "title":
        return (a.title || "").localeCompare(
          b.title || "",
          "ko"
        );

      default:
        return 0;
    }
  });

  // =========================
  // 공통 도서 카드
  // =========================

  const renderBookCard = (book, index, type = "normal") => {
  const key = String(book.id);
  const reviews = previewReviews[key] || [];
  const status = previewStatus[key];

  return (
    <Link
      key={book.id}
      to={`/books/${book.id}`}
      className="book-card-link genie-preview-link"
      onMouseEnter={() => handlePreviewEnter(book.id)}
      onMouseLeave={handlePreviewLeave}
    >
      <article className="book-card genie-preview-card">

        <div className="genie-card-inner">

          {/* 앞면: 기존 책 카드 */}
          <div className="genie-card-front">

            {type === "best" && (
              <span className="book-rank">
                TOP {index + 1}
              </span>
            )}

            {type === "new" && (
              <span className="book-rank new-badge">
                NEW
              </span>
            )}

            <div className="book-image">
              {book.coverImageUrl ? (
                <img
                  src={
                    book.coverImageUrl.startsWith("/images/covers/")
                      ? `/api${book.coverImageUrl}`
                      : book.coverImageUrl
                  }
                  alt={book.title}
                />
              ) : (
                <span>표지 이미지 없음</span>
              )}
            </div>

            <h3>{book.title}</h3>

            <p className="book-author">
              {book.author}
            </p>

            <div className="book-reactions">
              <span>👍 {book.recommend ?? 0}</span>
              <span>👎 {book.notRecommend ?? 0}</span>
              <span>
                💬 {reviewCounts[key] ?? 0}
              </span>
            </div>

          </div>

          {/* 뒷면: 책 미리보기 */}
          <div className="genie-card-back">

          {/* 현재 책의 표지를 뒷면 배경으로 사용 */}
          {book.coverImageUrl && (
            <div
              className="genie-preview-background"
              style={{
                backgroundImage: `url("${
                  book.coverImageUrl.startsWith("/images/covers/")
                    ? `/api${book.coverImageUrl}`
                    : book.coverImageUrl
                }")`
              }}
            />
          )}

            

            <h3>{book.title}</h3>

            <p className="genie-preview-author">
              저자: {book.author}
            </p>

            <div className="genie-preview-section">
              <h4>📖 줄거리</h4>

              <p className="genie-preview-content">
                {book.content || "등록된 줄거리가 없습니다."}
              </p>
            </div>

            <div className="genie-preview-section">
              <h4>💬 독자 리뷰</h4>

              {status === "loading" && (
                <p className="genie-preview-message">
                  리뷰를 불러오는 중...
                </p>
              )}

              {status === "error" && (
                <p className="genie-preview-message">
                  리뷰를 불러오지 못했습니다.
                </p>
              )}

              {status === "success" && reviews.length === 0 && (
                <p className="genie-preview-message">
                  아직 작성된 리뷰가 없습니다.
                </p>
              )}

              {status === "success" && reviews.map(review => (
                <div
                  className="genie-preview-review"
                  key={review.id}
                >
                  <strong>
                    {review.nickname ?? review.author ?? "익명"}
                  </strong>

                  <p>{review.content}</p>
                </div>
              ))}
            </div>

            <p
              className="genie-preview-hint"
              style={{
                marginTop:
                  status === "success" && reviews.length === 0
                    ? "20px"
                    : undefined
              }}
            >
              클릭하면 상세 페이지로 이동
            </p>

          </div>

        </div>

      </article>
    </Link>
  );
};

  return (
    <main className="home-page">

      {/* =========================
          베스트 도서 + 신간 도서
      ========================= */}

      {!searchKeyword && books.length > 0 && (
        <div className="featured-sections">

          {/* 베스트 도서 */}
          <section className="featured-section">
            <div className="section-heading">
              <div>
                <h2>🏆 베스트 도서</h2>
                <p>
                  추천 수가 가장 높은 인기 도서 TOP 3
                </p>
              </div>
            </div>

            <div className="featured-books">
              {bestBooks.map((book, index) =>
                renderBookCard(book, index, "best")
              )}
            </div>
          </section>

          {/* 신간 도서 */}
          <section className="featured-section">
            <div className="section-heading">
              <div>
                <h2>✨ 신간 도서</h2>
                <p>
                  최근 등록된 새로운 도서 TOP 3
                </p>
              </div>
            </div>

            <div className="featured-books">
              {newBooks.map((book, index) =>
                renderBookCard(book, index, "new")
              )}
            </div>
          </section>

        </div>
      )}

      {/* =========================
          전체 도서 목록
      ========================= */}

      <section className="book-list-section">

        {/* 도서 목록 제목 + 정렬 필터 */}
        <div className="home-top">

          <div>
            <h2>
              {searchKeyword
                ? "검색 결과"
                : "도서 목록"}
            </h2>

            <p>
              {searchKeyword
                ? `"${searchKeyword}" 검색 결과 ${books.length}권`
                : "등록된 도서를 확인하고 상세 정보를 조회할 수 있습니다."}
            </p>
          </div>

          {/* 정렬 필터 */}
          <div className="sort-container">
            <select
            className="sort-select"
            value={selectdGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            aria-label="도서 장르">
              <option value="all">전체 장르</option>

              {GENRES.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value)
              }
              aria-label="도서 정렬 기준"
            >
              <option value="latest">
                최신순
              </option>

              <option value="oldest">
                오래된순
              </option>

              <option value="popular">
                추천순
              </option>

              <option value="reviews">
                리뷰 많은 순
              </option>

              <option value="title">
                가나다순
              </option>
            </select>
          </div>

        </div>

        {/* 정렬된 도서 목록 */}
        {sortBy === "reviews" && reviewsLoading ? (
          <p className="empty-books">
            리뷰 정보를 불러오는 중입니다.
          </p>
        ) : sortedBooks.length > 0 ? (
          <div className="book-grid">
            {sortedBooks.map((book, index) =>
              renderBookCard(book, index)
            )}
          </div>
        ) : (
          <p className="empty-books">
            {selectdGenre !== "all"
            ? "해장 장르의 도서가 없습니다"
            : searchKeyword
              ? "검색 결과가 없습니다."
              : "등록된 도서가 없습니다."}
          </p>
        )}

      </section>

    </main>
  );
}

export default Home;

