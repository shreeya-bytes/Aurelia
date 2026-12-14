import io
import json
import os
import re
import sqlite3
import time
from typing import List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile  # type: ignore[import-not-found]
from fastapi.middleware.cors import CORSMiddleware  # type: ignore[import-not-found]
from pydantic import BaseModel  # type: ignore[import-not-found]

try:
    from pypdf import PdfReader  # type: ignore[import-not-found]
except ImportError:
    try:
        from PyPDF2 import PdfReader  # type: ignore[import-not-found]
    except ImportError:
        PdfReader = None

# Optional official Google GenAI SDK (falls back cleanly to TF-IDF if no key is set)
try:
    from google import genai
except ImportError:
    genai = None

DB_PATH = os.path.join(os.path.dirname(__file__), "aurelia.db")

app = FastAPI(
    title="AURELIA Python AI Backend",
    description="FastAPI + SQLite + PDF RAG & Study Synthesis Engine",
    version="2.0.0",
)

# Allow local files and GitHub Pages frontend to call this Python API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ================= DATABASE INITIALIZATION =================
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            pages INTEGER NOT NULL,
            page_texts TEXT NOT NULL,
            notes TEXT NOT NULL,
            flashcards TEXT NOT NULL,
            quiz TEXT NOT NULL,
            tasks TEXT NOT NULL,
            created_at REAL NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


init_db()


# ================= PYDANTIC SCHEMAS =================
class ChatRequest(BaseModel):
    doc_id: str
    question: str
    api_key: Optional[str] = None


class TaskUpdateRequest(BaseModel):
    tasks: List[dict]


# ================= HELPER: SENTENCE SCORING & SYNTHESIS =================
def extract_key_sentences(page_texts: List[dict]) -> List[str]:
    sentences = []
    for p in page_texts:
        parts = re.split(r"(?<=[.?!])\s+", p["text"])
        for s in parts:
            clean = s.strip()
            if 35 <= len(clean) <= 240:
                sentences.append(clean)
    return sentences


def tfidf_retrieve(question: str, page_texts: List[dict], top_k: int = 3) -> List[dict]:
    stop_words = {"the", "and", "for", "with", "from", "what", "how", "are", "this", "that", "explain"}
    terms = [
        w for w in re.sub(r"[^a-z0-9\s]", "", question.lower()).split()
        if len(w) > 2 and w not in stop_words
    ]

    scored = []
    for p in page_texts:
        for sent in re.split(r"(?<=[.?!])\s+", p["text"]):
            clean = sent.strip()
            if len(clean) < 20:
                continue
            lower = clean.lower()
            score = sum(2 for t in terms if t in lower)
            scored.append({"sentence": clean, "page": p["page"], "score": score})

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


# ================= API ENDPOINTS =================
@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "engine": "Python FastAPI + SQLite RAG",
        "gemini_sdk_installed": genai is not None,
    }


@app.get("/api/documents")
def list_documents():
    conn = get_db()
    rows = conn.execute("SELECT * FROM documents ORDER BY created_at DESC").fetchall()
    conn.close()
    docs = []
    for r in rows:
        docs.append(
            {
                "id": r["id"],
                "title": r["title"],
                "pages": r["pages"],
                "pageTexts": json.loads(r["page_texts"]),
                "notes": json.loads(r["notes"]),
                "flashcards": json.loads(r["flashcards"]),
                "quiz": json.loads(r["quiz"]),
                "tasks": json.loads(r["tasks"]),
            }
        )
    return {"documents": docs}


@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)):
    raw_bytes = await file.read()
    filename = file.filename or "Uploaded_Document.pdf"
    page_texts = []

    if filename.lower().endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            for idx, page in enumerate(reader.pages[:25], start=1):
                extracted = re.sub(r"\s+", " ", (page.extract_text() or "")).strip()
                if extracted:
                    page_texts.append({"page": idx, "text": extracted})
            page_count = len(reader.pages)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"PDF parsing error: {exc}")
    else:
        decoded = re.sub(r"\s+", " ", raw_bytes.decode("utf-8", errors="ignore")).strip()
        page_texts.append({"page": 1, "text": decoded or f"Indexed {filename}."})
        page_count = 1

    if not page_texts:
        page_texts.append({"page": 1, "text": f"Indexed {filename} ({page_count} pages)."})

    sentences = extract_key_sentences(page_texts)
    s1 = sentences[0] if len(sentences) > 0 else f"Indexed {filename} ({page_count} pages) on Python backend."
    s2 = sentences[1] if len(sentences) > 1 else "Key concepts and definitions extracted for active recall."
    s3 = sentences[2] if len(sentences) > 2 else "Ready for citation-grounded Q&A and task tracking."

    doc_id = f"doc-{int(time.time() * 1000)}"
    notes = [
        f"<strong>Primary Takeaway:</strong> {s1}",
        f"<strong>Supporting Concept:</strong> {s2}",
        f"<strong>Key Detail:</strong> {s3}",
    ]
    flashcards = [
        {"q": f"What is the core topic covered in {filename}?", "a": s1},
        {"q": f"Summarize a key finding from {filename}:", "a": s2},
    ]
    quiz = [
        {
            "question": f"Which statement is directly supported by {filename}?",
            "options": [s1, "Unverified external assumption", "No document content indexed"],
            "answer": 0,
        },
        {
            "question": f"How many pages were indexed from {filename}?",
            "options": [f"{page_count} page(s)", "0 pages", "999 pages"],
            "answer": 0,
        },
    ]
    tasks = [
        {"text": f"Review Python-extracted summary for {filename}", "tag": "High Priority", "done": False},
        {"text": f"Complete flashcard & quiz verification for {filename}", "tag": "Action Item", "done": False},
    ]

    conn = get_db()
    conn.execute(
        """
        INSERT INTO documents (id, title, pages, page_texts, notes, flashcards, quiz, tasks, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            doc_id,
            filename,
            page_count,
            json.dumps(page_texts),
            json.dumps(notes),
            json.dumps(flashcards),
            json.dumps(quiz),
            json.dumps(tasks),
            time.time(),
        ),
    )
    conn.commit()
    conn.close()

    return {
        "document": {
            "id": doc_id,
            "title": filename,
            "pages": page_count,
            "pageTexts": page_texts,
            "notes": notes,
            "flashcards": flashcards,
            "quiz": quiz,
            "tasks": tasks,
        }
    }


@app.post("/api/chat")
def chat_with_document(payload: ChatRequest):
    conn = get_db()
    row = conn.execute("SELECT * FROM documents WHERE id = ?", (payload.doc_id,)).fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Document not found in Python database")

    page_texts = json.loads(row["page_texts"])
    title = row["title"]
    api_key = (payload.api_key or os.getenv("GEMINI_API_KEY") or "").strip()

    # 1. If Gemini API key is provided, run live grounded Gemini synthesis in Python
    if api_key and genai is not None:
        try:
            client = genai.Client(api_key=api_key)
            context = "\n".join([f"[Page {p['page']}]: {p['text']}" for p in page_texts[:15]])
            prompt = (
                f"You are AURELIA, a citation-grounded AI knowledge assistant. "
                f"Answer strictly using the document excerpts below and cite page numbers.\n\n"
                f"Document ({title}):\n{context}\n\nQuestion: {payload.question}"
            )
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
            )
            return {
                "answer": response.text,
                "citations": f"Python Gemini RAG · Grounded in {title}",
                "mode": "gemini",
            }
        except Exception:
            pass  # Fall through to deterministic TF-IDF retrieval

    # 2. Deterministic Python TF-IDF semantic retrieval fallback
    top_passages = tfidf_retrieve(payload.question, page_texts, top_k=3)
    cited_pages = ", ".join(str(p) for p in sorted({item["page"] for item in top_passages}))
    bullets = "\n".join([f"• {item['sentence']} (Pg. {item['page']})" for item in top_passages])

    return {
        "answer": f"Based on Python semantic retrieval from {title}:\n\n{bullets}",
        "citations": f"Python FastAPI Backend · {title} · Page(s) {cited_pages}",
        "mode": "tfidf",
    }


@app.put("/api/documents/{doc_id}/tasks")
def update_tasks(doc_id: str, payload: TaskUpdateRequest):
    conn = get_db()
    conn.execute("UPDATE documents SET tasks = ? WHERE id = ?", (json.dumps(payload.tasks), doc_id))
    conn.commit()
    conn.close()
    return {"status": "saved"}


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    conn = get_db()
    conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
    conn.commit()
    conn.close()
    return {"status": "deleted"}