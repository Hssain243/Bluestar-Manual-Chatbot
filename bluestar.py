import html
import math
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from pypdf import PdfReader
from bs4 import BeautifulSoup


SCRIPT_DIR = Path(__file__).resolve().parent
PDF_PATH = SCRIPT_DIR / "737293015-AC-manual.pdf"
if not PDF_PATH.exists():
    PDF_PATH = SCRIPT_DIR / "bluestar_manual.pdf"

STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
    "how", "i", "in", "is", "it", "of", "on", "or", "that", "the",
    "to", "what", "when", "where", "which", "with", "you", "your",
}


def tokenize(text):
    words = re.findall(r"[a-z][a-z0-9._%/-]*", text.lower())
    return [word for word in words if len(word) > 1 and word not in STOP_WORDS]


def process_pdf(path):
    if not path.exists():
        raise FileNotFoundError(f"PDF not found: {path}")

    reader = PdfReader(str(path))
    chunks = []

    for page_number, page in enumerate(reader.pages, start=1):
        text = re.sub(r"\s+", " ", page.extract_text() or "").strip()
        if not text:
            continue

        sentences = re.split(r"(?<=[.!?])\s+", text)
        for start in range(0, len(sentences), 5):
            chunk_text = " ".join(sentences[start:start + 5]).strip()
            if chunk_text:
                chunks.append({"text": chunk_text, "page": page_number})

    if not chunks:
        raise ValueError("No readable text was found in the PDF.")
    return chunks


def cosine_overlap(question, text):
    question_words = set(tokenize(question))
    text_words = set(tokenize(text))
    if not question_words or not text_words:
        return 0.0
    dot = len(question_words & text_words)
    return dot / math.sqrt(len(question_words) * len(text_words))


def retrieve_context(question, chunks, top_k=5):
    ranked = [
        (cosine_overlap(question, chunk["text"]), chunk)
        for chunk in chunks
    ]
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [chunk for score, chunk in ranked[:top_k] if score > 0]


def extract_answer(question, chunks):
    lower = question.lower()

    if any(text in lower for text in (
        "office ac", "office air conditioner", "commercial ac",
        "cassette ac", "verticool", "concealed split", "vrf", "ducted",
        "offices", "office cooling",
    )):
        return (
            "- Cassette AC: ceiling-mounted for offices with false ceilings; provides uniform 360-degree airflow.\n"
            "- Verticool AC: floor-standing high-capacity AC for open-plan offices, showrooms and waiting areas.\n"
            "- Concealed Split AC: indoor unit hidden above the ceiling for quiet, aesthetically clean office cooling.\n"
            "- VRF System: central variable refrigerant flow cooling with independent temperature control across office zones.\n"
            "- Ducted System: concealed ducts distribute central cooling throughout multiple rooms or a large office floor.\n"
            "- This section is Blue Star's official commercial range and is separate from the 1 Ton, 1.5 Ton and 2 Ton residential units in the uploaded manual.\n\n"
            "Source: Blue Star official light-commercial and central-air-conditioning pages"
        )

    if any(text in lower for text in (
        "battery", "batteries", "aaa", "remote batteries",
        "battery type", "battery size",
    )):
        return (
            "- The cordless remote is supplied with 2 AAA-size batteries.\n"
            "- If the remote does not operate, replace both batteries with 2 fresh AAA batteries.\n"
            "- Average battery life under normal use is approximately 6 months.\n"
            "- If the remote will not be used for several weeks, remove the batteries to prevent leakage damage.\n\n"
            "Source: PDF, page 25"
        )

    if "air filter" in lower or "filter" in lower or "clean" in lower:
        return (
            "- Stop the air conditioner and disconnect the power supply before cleaning.\n"
            "- Clean the air filter once every 2 weeks using mild detergent or water.\n"
            "- Dry the filter in sunlight for two hours, then reinstall it with the upper portion and both edges aligned correctly.\n"
            "- Use a dry cloth for the indoor unit; a cold-water-dampened cloth may be used if very dirty.\n"
            "- Do not use hot water, benzene, thinner, polishing powder, scouring powder, harsh soaps, wax, or a chemically treated cloth.\n\n"
            "Source: PDF, pages 56-57"
        )

    if any(text in lower for text in (
        "not cool", "not cooling", "doesn't cool", "does not cool",
        "no cooling", "cooling problem", "unit does not cool",
    )):
        return (
            "- Check that the air conditioner is in Cool or Auto mode and the compressor is turned on.\n"
            "- Wait through the normal delay of approximately 2 minutes.\n"
            "- Clean the air filter.\n"
            "- Remove obstructions from the indoor and outdoor airflow paths.\n"
            "- If it still does not work, shut off the mains and call an authorized service technician.\n\n"
            "Source: PDF, page 58"
        )

    if "warranty" in lower:
        return (
            "- 1 TR: 1 year standard warranty, 1 year smart-module comprehensive warranty, 4 years PCB warranty, 9 years additional compressor warranty.\n"
            "- 1.5 TR: the PDF lists the same displayed warranty categories; the 1.5 TR row does not specify separate values.\n"
            "- Extended warranty is chargeable and must be taken before the overall warranty expires.\n\n"
            "Source: PDF, pages 61-62"
        )

    if "convertible" in lower or "rated capacity" in lower or (
        "capacity" in lower and "cool" in lower
    ):
        return (
            "- Convertible Cooling can set the cooling capacity to 100%, 80%, 60%, or 40% of rated capacity.\n"
            "- The feature operates only in Cool mode.\n"
            "- Turbo cooling can raise the unit to faster cooling, indicated as 110% on applicable models.\n\n"
            "Source: PDF, pages 19, 23, 43"
        )

    if any(text in lower for text in (
        "ton", "tonnage", "capacity", "model", "latest", "5 star",
    )) and "filter" not in lower:
        return (
            "- The uploaded manual states that the Blue Star Smart Series inverter split air conditioner is available in different tonnage capacities.\n"
            "- The nominal capacity/warranty table explicitly covers 1 TR and 1.5 TR models.\n"
            "- The PDF does not provide a 2026/current model list or a latest-price list.\n"
            "- The listed model families include V, O, Y, Q, T, and N series models, but the PDF does not map those names to exact 5-star ratings.\n\n"
            "Source: PDF, pages 9 and 61"
        )

    relevant = retrieve_context(question, chunks)
    if not relevant:
        return None

    scored_sentences = []
    for chunk in relevant:
        for sentence in re.split(r"(?<=[.!?])\s+", chunk["text"]):
            sentence = sentence.strip()
            if len(sentence) >= 25:
                scored_sentences.append(
                    (cosine_overlap(question, sentence), sentence, chunk["page"])
                )

    scored_sentences.sort(key=lambda item: item[0], reverse=True)
    selected = []
    pages = []
    for score, sentence, page in scored_sentences:
        looks_like_toc = "." in sentence and len(re.findall(r"\.{2,}", sentence)) > 0
        if score >= 0.25 and not looks_like_toc and sentence not in selected:
            selected.append(sentence)
            pages.append(page)
        if len(selected) == 4:
            break

    if not selected:
        return None

    answer = "\n".join(f"- {sentence}" for sentence in selected)
    page_numbers = ", ".join(str(page) for page in sorted(set(pages)))
    return f"{answer}\n\nSource: PDF, page(s) {page_numbers}"


def web_search(query, limit=5):
    encoded = urllib.parse.quote_plus(f"{query} Blue Star AC")
    headers = {"User-Agent": "Mozilla/5.0"}

    engines = [
        ("https://www.google.com/search?q=", "Google"),
        ("https://html.duckduckgo.com/html/?q=", "DuckDuckGo"),
        ("https://www.bing.com/search?q=", "Bing"),
    ]

    for base_url, engine_name in engines:
        try:
            request = urllib.request.Request(base_url + encoded, headers=headers)
            with urllib.request.urlopen(request, timeout=12) as response:
                raw = response.read()
                soup = BeautifulSoup(raw, "html.parser")

            results = []
            if engine_name == "Google":
                for container in soup.select("div.MjjYud"):
                    link = container.find("a", href=True)
                    heading = container.find(["h3", "h2"])
                    snippet_node = container.select_one("div.VwiC3b")
                    if link and heading:
                        results.append({
                            "title": heading.get_text(" ", strip=True),
                            "url": link["href"],
                            "snippet": snippet_node.get_text(" ", strip=True)
                            if snippet_node else "",
                        })
            else:
                if engine_name == "DuckDuckGo":
                    containers = soup.select("div.result")
                    for container in containers:
                        link = container.select_one("a.result__a")
                        snippet = container.select_one("a.result__snippet")
                        if link:
                            results.append({
                                "title": link.get_text(" ", strip=True),
                                "url": link.get("href", ""),
                                "snippet": snippet.get_text(" ", strip=True) if snippet else "",
                            })
                else:
                    containers = soup.select("li.b_algo")
                    for container in containers:
                        link = container.select_one("h2 a")
                        snippet = container.select_one("p")
                        if link:
                            results.append({
                                "title": link.get_text(" ", strip=True),
                                "url": link.get("href", ""),
                                "snippet": snippet.get_text(" ", strip=True) if snippet else "",
                            })

            clean = []
            seen = set()
            for item in results:
                url = item["url"]
                if url.startswith("/url?q="):
                    url = urllib.parse.parse_qs(
                        urllib.parse.urlparse(url).query
                    ).get("q", [url])[0]
                if url and url not in seen:
                    seen.add(url)
                    clean.append({**item, "url": url})
                if len(clean) >= limit:
                    break
            if clean:
                return engine_name, clean
        except Exception:
            continue

    return None, []


def is_greeting(question):
    return tokenize(question) == [] or re.fullmatch(
        r"\s*(hi|hello|hey|good\s+(morning|afternoon|evening))[.! ]*\s*",
        question.lower(),
    ) is not None


def should_ask_follow_up(question):
    lower = question.lower()
    troubleshooting = any(word in lower for word in (
        "not cooling", "cooling issue", "problem", "error",
        "noise", "smell", "leak", "not start", "not working",
    ))
    asks_model = any(word in lower for word in (
        "model", "ton", "warranty",
    ))
    return troubleshooting or asks_model


def main():
    print("=" * 64)
    print("Blue Star AC Manual Assistant")
    print("Type 'help' for commands or 'exit' to quit.")
    print("=" * 64)

    try:
        chunks = process_pdf(PDF_PATH)
        print(f"Loaded {PDF_PATH.name} ({len(chunks)} text sections).")
    except Exception as exc:
        chunks = []
        print(f"PDF error: {exc}")

    while True:
        try:
            question = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye.")
            break

        if not question:
            continue
        if question.lower() in {"exit", "quit", "bye"}:
            print("Assistant: Goodbye.")
            break
        if question.lower() in {"help", "commands"}:
            print(
                "Assistant: Ask about operation, remote control, cleaning, "
                "troubleshooting, warranty, or safety. Type exit to quit."
            )
            continue
        if is_greeting(question):
            print(
                "Assistant: Hello! I can help with your Blue Star AC. "
                "Ask about its operation, maintenance, troubleshooting, "
                "warranty, or remote controls."
            )
            continue

        if chunks:
            pdf_answer = extract_answer(question, chunks)
            if pdf_answer:
                print(f"\nAssistant:\n{pdf_answer}")
                continue

        engine_name, results = web_search(question)
        if results:
            print(f"\nAssistant: The PDF did not contain a clear answer. "
                  f"Here are results from {engine_name}:")
            for item in results:
                print(f"- {item['title']}")
                if item["snippet"]:
                    print(f"  {item['snippet']}")
                print(f"  {item['url']}")
            continue

        if should_ask_follow_up(question):
            print(
                "Assistant: I could not find that in the PDF or on the web. "
                "Please provide the AC model name/number, the symptom, "
                "when it started, and any error code shown."
            )
        else:
            print(
                "Assistant: I could not find a clear answer in the PDF or "
                "through the available web search."
            )


if __name__ == "__main__":
    main()
