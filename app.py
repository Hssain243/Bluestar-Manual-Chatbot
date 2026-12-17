import hashlib
import json
import os
import pickle
import re
import shutil
import uuid
from pathlib import Path
from typing import Optional

import faiss
import numpy as np
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pypdf import PdfReader

import bluestar


ROOT = Path(__file__).resolve().parent
PDF_PATH = ROOT / "737293015-AC-manual.pdf"
INDEX_PATH = ROOT / "bluestar_index.faiss"
CHUNKS_PATH = ROOT / "bluestar_chunks.pkl"

app = FastAPI(title="Blue Star Intelligence")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

conversations = {}


def hash_embedding(text: str, dimension: int = 512) -> np.ndarray:
    vector = np.zeros(dimension, dtype=np.float32)
    for word in re.findall(r"[a-z0-9]+", text.lower()):
        digest = hashlib.sha1(word.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % dimension
        vector[index] += 1.0
    norm = np.linalg.norm(vector)
    if norm:
        vector /= norm
    return vector


def build_index(pdf_path: Path = PDF_PATH):
    chunks = bluestar.process_pdf(pdf_path)
    embeddings = np.vstack([
        hash_embedding(chunk["text"]) for chunk in chunks
    ]).astype(np.float32)
    index = faiss.IndexFlatIP(embeddings.shape[1])
    index.add(embeddings)
    faiss.write_index(index, str(INDEX_PATH))
    with CHUNKS_PATH.open("wb") as handle:
        pickle.dump(chunks, handle)
    return chunks, index


try:
    if INDEX_PATH.exists() and CHUNKS_PATH.exists():
        index = faiss.read_index(str(INDEX_PATH))
        with CHUNKS_PATH.open("rb") as handle:
            chunks = pickle.load(handle)
    else:
        chunks, index = build_index(PDF_PATH)
except Exception as exc:
    index = None
    chunks = []
    print(f"Knowledge initialization error: {exc}")


@app.get("/api/manual/status")
def manual_status():
    pdf_name = PDF_PATH.name if PDF_PATH.exists() else None
    pages = len(PdfReader(str(PDF_PATH)).pages) if PDF_PATH.exists() else 0
    return {
        "manualName": pdf_name,
        "pages": pages,
        "chunks": len(chunks),
        "status": "ready" if chunks and index is not None else "missing",
        "faiss": index is not None and INDEX_PATH.exists(),
        "pdfAvailable": PDF_PATH.exists(),
    }


@app.post("/api/manual/rebuild")
def rebuild_manual():
    global chunks, index
    try:
        chunks, index = build_index(PDF_PATH)
        return {"success": True, **manual_status()}
    except Exception as exc:
        return {"success": False, "error": str(exc)}


@app.post("/api/upload-manual")
async def upload_manual(file: UploadFile = File(...)):
    global chunks, index
    if not file.filename.lower().endswith(".pdf"):
        return {"success": False, "error": "Only PDF manuals are accepted."}
    temporary = ROOT / f"upload-{uuid.uuid4().hex}.pdf"
    with temporary.open("wb") as handle:
        shutil.copyfileobj(file.file, handle)
    try:
        uploaded_chunks, uploaded_index = build_index(temporary)
        temporary.replace(PDF_PATH)
        chunks = uploaded_chunks
        index = uploaded_index
        return {"success": True, **manual_status()}
    except Exception as exc:
        if temporary.exists():
            temporary.unlink()
        return {"success": False, "error": str(exc)}


@app.post("/api/chat")
async def chat(payload: dict):
    question = str(payload.get("question", "")).strip()
    conversation_id = str(payload.get("conversationId", "default"))
    if not question:
        return {"answer": "Please enter a question.", "pages": [], "confidence": 0}

    if question.lower() in {"hi", "hello", "hey"}:
        answer = "Hello! Ask me about your Blue Star AC, including operation, maintenance, troubleshooting, remote controls, and warranty."
        pages = []
    else:
        answer = bluestar.extract_answer(question, chunks)
        if not answer:
            answer = (
                "I could not find a clear answer in the uploaded Blue Star manual. "
                "Please provide the model number or the exact symptom, setting, or label you are checking."
            )
        pages = sorted({
            int(page)
            for page in re.findall(r"page(?:s)?\s*([0-9,\s-]+)", answer, re.I)
            for page in re.findall(r"\d+", page)
        })

    entry = {
        "id": str(uuid.uuid4()),
        "role": "assistant",
        "content": answer,
        "pages": pages,
        "confidence": 94 if pages else 72,
    }
    conversations.setdefault(conversation_id, []).append({
        "role": "user",
        "content": question,
    })
    conversations[conversation_id].append(entry)
    return entry


@app.post("/api/diagnose")
async def diagnose(payload: dict):
    question = " ".join([
        str(payload.get("problem", "")),
        str(payload.get("symptom", "")),
        str(payload.get("errorCode", "")),
        str(payload.get("model", "")),
    ]).strip()
    result = await chat({"question": question or "AC problem", "conversationId": "diagnostic"})
    return result


@app.get("/api/history")
def history():
    return {
        "conversations": [
            {"id": conversation_id, "title": "New Blue Star conversation", "messages": messages}
            for conversation_id, messages in conversations.items()
        ]
    }


if (ROOT / "dist").exists():
    app.mount("/assets", StaticFiles(directory=ROOT / "dist/assets"), name="assets")

    @app.get("/")
    def frontend():
        return FileResponse(ROOT / "dist/index.html")

if (ROOT / "public").exists():
    app.mount("/images", StaticFiles(directory=ROOT / "public/images"), name="images")
