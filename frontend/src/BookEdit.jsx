import './BookEdit.css';
import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getBook, updateBook } from "../components/books";

// [추가] AI 표지 관련 상수/함수 (BookForm과 같은 내용)

const CHAT_API_URL = "https://api.openai.com/v1/chat/completions";
const IMAGE_API_URL = "https://api.openai.com/v1/images/generations";
const TAG_MODEL = "gpt-4o-mini";
const TAG_COUNT = 8;

const COVER_COUNT = 3;
const MAX_TAGS = 10;
const COVER_SIZES = [
    { value: "1024x1536", label: "기본 (1024x1536)" },
    { value: "768x1152", label: "작게 (768x1152)" },
];
const GENRES = [
    "소설", "동화", "호러", "SF", "판타지", "추리", "로맨스", "에세이", "교육", "기타"
];

// [프롬프트 1] 제목 + 장르 + 줄거리 → 표지 키워드 추천
const makeTagPrompt = (title, genre, content) =>
    `다음 책의 표지 이미지를 만들기 위한 키워드를 추천해 주세요.
책 제목: "${title}"
장르: ${genre || "미정"}
줄거리: ${content}
조건:
- 표지 그림에 바로 쓸 수 있는 시각적인 키워드 ${TAG_COUNT}개
- 분위기, 색감, 배경/장소, 핵심 소재, 그림 스타일을 골고루 섞기
- 각 키워드는 2~10글자의 짧은 한국어 명사구, # 기호 없이
- 반드시 {"tags": ["키워드1", "키워드2"]} 형식의 JSON으로만 답하기`;

// [프롬프트 2] 제목 + 줄거리 + 태그 → 표지 이미지
const makeImagePrompt = (title, content, tags) =>
    `세로 2:3 비율의 책 표지 일러스트를 만들어 주세요.
줄거리: ${content}
표지 키워드: ${tags.map((t) => `#${t}`).join(" ")}
위 키워드를 모두 반영해서 이야기의 핵심을 하나의 인상적인 장면으로 표현해 주세요.
후보마다 구도와 색감을 조금씩 다르게 해 주세요.
한 장의 이미지에는 표지 하나만 그려 주세요.

[제목 표기 규칙 - 모든 후보에 똑같이 적용]
- 이미지와 대비되면서 자연스러운 색상으로 부탁해요
- 한 줄로 적고 길면 두 줄까지만. 철자는 위에 적은 그대로 정확하게.
- 이미지에 책 제목 "${title}"을 한 번만 적어 주세요.
- 제목 외의 글자(저자명, 부제, 해시태그, 로고, 워터마크)는 절대로!! 넣지 마세요.`;

// 태그 추천 요청 (텍스트 AI)
async function requestTags(apiKey, title, genre, content) {
    const res = await fetch(CHAT_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: TAG_MODEL,
            messages: [{ role: "user", content: makeTagPrompt(title, genre, content) }],
            response_format: { type: "json_object" },
        }),
    });

    if (res.status === 401) throw new Error("API Key가 올바르지 않아요.");
    if (res.status === 429) throw new Error("요청이 많거나 사용 한도를 넘었어요. 잠시 후 다시 시도하세요.");
    if (!res.ok) throw new Error(`태그 추천 실패 (${res.status})`);

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "";

    let tags;
    try {
        tags = JSON.parse(text).tags;
    } catch {
        throw new Error("추천 태그를 읽지 못했어요. 다시 시도하세요.");
    }
    if (!Array.isArray(tags) || tags.length === 0) throw new Error("추천 태그가 비어 있어요.");

    return [...new Set(tags.map((t) => String(t).replace(/^#/, "").trim()).filter(Boolean))].slice(0, TAG_COUNT);
}

// 표지 이미지 생성 요청 (GPT Image)
async function requestCovers(apiKey, prompt, quality, size) {
    const res = await fetch(IMAGE_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: "gpt-image-2",
            prompt,
            n: COVER_COUNT,
            size,
            quality,
            output_format: "webp",
            output_compression: 70,
        }),
    });

    if (res.status === 401) throw new Error("API Key가 올바르지 않아요.");
    if (res.status === 429) throw new Error("요청이 많거나 사용 한도를 넘었어요. 잠시 후 다시 시도하세요.");
    if (!res.ok) throw new Error(`표지 생성 실패 (${res.status})`);

    const data = await res.json();
    const images = data.data || [];
    if (images.length === 0) throw new Error("응답에서 이미지를 찾지 못했어요.");

    return images.map((img) => `data:image/webp;base64,${img.b64_json}`);
}

// [추가] 태그 추천 전 줄거리 최소 글자 수
const CONTENT_MIN = 5;

function BookEdit() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [book, setBook] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // [추가] 원래 표지 (AI 표지를 고른 뒤 되돌릴 때 사용)
    const [originalCover, setOriginalCover] = useState("");

    // [추가] AI 표지 생성 옵션
    const [apiKey, setApiKey] = useState("");
    const [quality, setQuality] = useState("low");
    const [size, setSize] = useState("1024x1536");

    // [추가] 표지 키워드(태그)
    const [tags, setTags] = useState([]);
    const [tagInput, setTagInput] = useState("");
    const [tagLoading, setTagLoading] = useState(false);
    const [tagBoxOpen, setTagBoxOpen] = useState(false);

    // [추가] AI 표지 후보
    const [candidates, setCandidates] = useState([]);
    const [selectedIndex, setSelectedIndex] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");

    // [추가] 드래그 앤 드롭 칸 (BookForm과 같은 방식)
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef(null);

    // 기존 도서 정보 조회
    useEffect(() => {
        async function fetchBook() {
            try {
                setLoading(true);
                setError(null);

                const data = await getBook(id);

                if (!data) throw new Error("도서를 찾을 수 없습니다.");
                setBook(data);
                setOriginalCover(data.coverImageUrl ?? "");
            } catch (error) {
                setError(error.message);
            } finally {
                setLoading(false);
            }
        }

        fetchBook();
    }, [id]);

    // 수정
    function handleChange(e) {
        const { name, value } = e.target;

        setBook((prev) => ({ ...prev, [name]: value }));
    }

    // 이미지 파일 업로드
    function handleImage(file) {
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("이미지 파일만 업로드할 수 있습니다.");
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            setBook(prev => ({ ...prev, coverImageUrl: reader.result }));
            setSelectedIndex(null);   // [추가] AI 표지 선택 해제
        };

        reader.readAsDataURL(file);
    }

    // 드롭
    function handleDrop(e) {
        e.preventDefault();
        setIsDragging(false);
        handleImage(e.dataTransfer.files[0]);
    }

    // 파일 선택
    function handleFileChange(e) {
        handleImage(e.target.files[0]);
        e.target.value = "";   // 같은 파일을 다시 골라도 동작하게
    }

    // [추가] 1단계: AI 태그 추천
    async function handleRecommendTags() {
        const title = (book.title ?? "").trim();
        const content = (book.content ?? "").trim();

        if (!title || content.length < CONTENT_MIN) {
            setAiError(`제목과 줄거리(${CONTENT_MIN}자 이상)를 먼저 입력하세요.`);
            return;
        }
        if (!apiKey.trim()) {
            setAiError("OpenAI API Key를 입력하세요.");
            return;
        }

        setTagLoading(true);
        setAiError("");
        try {
            const result = await requestTags(apiKey.trim(), title, book.genre, content);
            setTags(result);
            setTagBoxOpen(true);
        } catch (err) {
            setAiError(err.message);
            console.error(err);
        } finally {
            setTagLoading(false);
        }
    }

    // [추가] 태그 삭제 (×)
    function removeTag(index) {
        setTags((prev) => prev.filter((_, i) => i !== index));
    }

    // [추가] 태그 직접 추가
    function addTag() {
        const value = tagInput.replace(/^#/, "").trim();
        if (!value) return;
        if (tags.includes(value)) {
            setAiError("이미 있는 키워드예요.");
            return;
        }
        if (tags.length >= MAX_TAGS) {
            setAiError(`키워드는 ${MAX_TAGS}개까지 넣을 수 있어요.`);
            return;
        }
        setTags((prev) => [...prev, value]);
        setTagInput("");
        setAiError("");
    }

    // [추가] 2단계: 태그로 표지 생성
    async function handleGenerate() {
        if (!apiKey.trim()) {
            setAiError("OpenAI API Key를 입력하세요.");
            return;
        }
        if (tags.length === 0) {
            setAiError("키워드를 먼저 추천받거나 추가하세요.");
            return;
        }
        if (!window.confirm("표지 생성시에 OpenAI 사용 요금이 발생합니다.")) {
            return;
        }

        setAiLoading(true);
        setAiError("");
        setCandidates([]);
        setSelectedIndex(null);

        try {
            const prompt = makeImagePrompt(book.title.trim(), book.content.trim(), tags);
            const urls = await requestCovers(apiKey.trim(), prompt, quality, size);
            setCandidates(urls);
        } catch (err) {
            setAiError(err.message);
            console.error(err);
        } finally {
            setAiLoading(false);
        }
    }

    // [추가] 후보 표지 선택 → 미리보기 표지로 바로 바뀜
    function handleSelect(i) {
        setSelectedIndex(i);
        setBook((prev) => ({ ...prev, coverImageUrl: candidates[i] }));
        setAiError("");
    }

    // [추가] 원래 표지로 되돌리기
    function handleRestoreCover() {
        setSelectedIndex(null);
        setBook((prev) => ({ ...prev, coverImageUrl: originalCover }));
    }

    // 수정 완료
    async function handleSubmit(e) {
        e.preventDefault();

        try {
            await updateBook(id, {
                title: book.title,
                author: book.author,
                genre: book.genre,
                content: book.content,
                coverImageUrl: book.coverImageUrl,
                updatedAt: new Date().toISOString()
            });

            navigate(`/books/${id}`);
        } catch (error) {
            if (error.message === "403") {
                alert("작성자만 수정할 수 있습니다.");
            } else {
                console.error(error);
                alert("수정 실패");
            }
        }
    }

    if (loading) return <p>도서 정보를 불러오는 중</p>;
    if (error) return <p>오류: {error}</p>;
    if (!book) return <p>도서를 찾을 수 없습니다.</p>;

    return (
        <section className="book-edit">
            <h2>도서 수정</h2>

            <form onSubmit={handleSubmit}>
                <input
                    name="title"
                    value={book.title ?? ""}
                    onChange={handleChange}
                    placeholder="도서 제목"
                    required />

                <input
                    name="author"
                    value={book.author ?? ""}
                    onChange={handleChange}
                    placeholder="저자"
                    required
                />

                <select
                    name='genre'
                    value={book.genre ?? ""}
                    onChange={handleChange}
                    required>
                    <option value="">장르를 선택하세요</option>
                    {GENRES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                    ))}
                </select>

                <textarea
                    name="content"
                    value={book.content ?? ""}
                    onChange={handleChange}
                    placeholder="줄거리"
                    rows={6} />

                <div className="cover-preview">
                    {/*[수정]*/}
                    <div style={{ display: "flex", gap: 20, width: "100%", alignItems: "stretch" }}>
                        {book.coverImageUrl ? (
                            <img
                                src={
                                    book.coverImageUrl.startsWith("/images/covers/")
                                        ? `/api${book.coverImageUrl}`
                                        : book.coverImageUrl
                                }
                                alt="미리보기"
                                style={{ flexShrink: 0 }}
                            />
                        ) : (
                            <p>표지가 없습니다.</p>
                        )}

                        <div
                            className={`image-drop-zone ${isDragging ? "dragging" : ""}`}
                            style={{ flex: 1 }}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDragging(true);
                            }}
                            onDragLeave={(e) => {
                                e.preventDefault();
                                setIsDragging(false);
                            }}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleFileChange}
                                style={{ display: "none" }}
                            />
                            <div className="upload-placeholder">
                                <p>📁 이미지를 여기에 드래그하세요.</p>
                                <p>또는 클릭해서 파일을 선택하세요.</p>
                                <small>JPG, PNG, WEBP</small>
                            </div>
                        </div>
                    </div>

                    <input
                        name='coverImageUrl'
                        value={book.coverImageUrl?.startsWith("data:")
                            ? ""
                            : book.coverImageUrl ?? ""}
                        onChange={handleChange}
                        placeholder='이미지 URL을 입력하세요' />

                    {/* [추가] 원래 표지로 되돌리기 */}
                    {book.coverImageUrl !== originalCover && (
                        <button type="button" onClick={handleRestoreCover}>원래 표지로</button>
                    )}
                </div>

                {/* [추가] AI 표지 생성 (BookForm과 같은 흐름: 태그 추천 → 표지 생성 → 선택) */}
                <div className="ai-cover">
                    <h3>AI 표지 다시 만들기</h3>

                    <div>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder="OpenAI API Key (sk-...)" />
                    </div>

                    <div>
                        <select value={quality} onChange={(e) => setQuality(e.target.value)}>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                        </select>
                        <select value={size} onChange={(e) => setSize(e.target.value)}>
                            {COVER_SIZES.map((s) => (
                                <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <button type="button" onClick={handleRecommendTags} disabled={aiLoading || tagLoading}>
                            {tagLoading ? "태그 추천 중..." : tagBoxOpen ? "태그 다시 추천" : "AI 태그 추천"}
                        </button>
                    </div>

                    {tagBoxOpen && (
                        <div className="tag-box">
                            <div className="tag-box-header">
                                <strong>AI 추천 표지 키워드</strong>
                                <p>원하는 키워드는 남기고, 마음에 들지 않는 키워드는 삭제해 보세요.</p>
                            </div>

                            <div className="tag-list">
                                {tags.map((t, i) => (
                                    <span key={t} className="tag-chip">
                                        #{t}
                                        <button type="button" onClick={() => removeTag(i)} aria-label={`${t} 삭제`}>×</button>
                                    </span>
                                ))}
                            </div>

                            <div className="tag-add">
                                <input
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.nativeEvent.isComposing) addTag();
                                    }}
                                    maxLength={20}
                                    placeholder="추가할 키워드 입력" />
                                <button type="button" onClick={addTag}>추가</button>
                            </div>

                            <button
                                type="button"
                                className="tag-generate-btn"
                                onClick={handleGenerate}
                                disabled={aiLoading || tags.length === 0}>
                                {aiLoading ? "생성 중..." : candidates.length > 0 ? "이 키워드로 다시 만들기" : "이 키워드로 표지 만들기"}
                            </button>
                        </div>
                    )}

                    {aiError && <p style={{ color: "red" }}>{aiError}</p>}

                    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
                        {candidates.map((url, i) => (
                            <div key={i} onClick={() => handleSelect(i)} style={{ cursor: "pointer", textAlign: "center" }}>
                                <img
                                    src={url}
                                    alt={`후보 ${i + 1}`}
                                    style={{
                                        width: 150,
                                        border: selectedIndex === i ? "4px solid #ff1fae" : "4px solid transparent",
                                        borderRadius: 6,
                                    }} />
                                <p>후보 {i + 1}{selectedIndex === i ? " ✔" : ""}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <button type="submit" disabled={aiLoading}>수정 완료</button>
                <button type="button" onClick={() => navigate(`/books/${id}`)}>취소</button>
            </form>
        </section>
    );
}

export default BookEdit;
