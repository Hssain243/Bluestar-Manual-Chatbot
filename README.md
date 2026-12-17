# Blue Star Intelligence

Blue Star Intelligence is a premium, responsive manual assistant for Blue Star air conditioners. It combines a FastAPI Python backend, FAISS text indexing, PDF extraction, and an interactive React interface in a polished HVAC diagnostic dashboard.

The app provides manual-grounded answers, PDF page references, model and office-AC exploration, AC finish previews, troubleshooting guidance, and working links to Blue Star, Amazon, and Flipkart product searches.

## Features

- Premium Blue Star-branded light interface
- FastAPI chat, diagnostics, history, upload, rebuild, and manual-status APIs
- Uploaded Blue Star PDF indexing with FAISS
- PDF page and source references
- Maintenance, warranty, remote, capacity, and troubleshooting answers
- 1 Ton, 1.5 Ton, and 2 Ton residential AC showcase
- White, Midnight Blue, and Copper AC finish previews
- Unit-only AC image color previews without changing room or wall colors
- Cassette, Verticool, concealed split, VRF, and ducted office AC catalogue
- Real manual remote-control and air-filter images
- Blue Star, Amazon, and Flipkart shopping links
- Responsive desktop, tablet, and mobile layouts
- PDF upload and knowledge-base rebuild workflow

## Technology Stack

- React 18
- TypeScript
- Lucide React
- esbuild
- Python 3
- FastAPI
- Uvicorn
- PyPDF
- FAISS
- NumPy
- Beautiful Soup

## Project Structure

```text
Bluestar/
├── app.py                       # FastAPI backend and API routes
├── bluestar.py                  # PDF answering and knowledge logic
├── 737293015-AC-manual.pdf      # Uploaded Blue Star product manual
├── src/
│   ├── main.tsx                 # React application
│   └── styles.css               # Responsive premium interface
├── public/images/               # Blue Star, office AC, and manual images
├── dist/                        # Built frontend assets
├── package.json                 # Frontend build scripts
└── requirements.txt             # Python dependencies
```

## Installation

### 1. Python dependencies

```bash
cd /home/student/Desktop/Bluestar
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Frontend dependencies

Node.js 18 or newer is recommended.

```bash
npm install
```

## Build and Run

Build the React bundle:

```bash
npm run build
```

Start the complete application:

```bash
python3 -m uvicorn app:app --host 127.0.0.1 --port 8080
```

Open:

```text
http://127.0.0.1:8080
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/chat` | Ask a manual-grounded question |
| `POST` | `/api/upload-manual` | Upload a replacement PDF manual |
| `GET` | `/api/manual/status` | Get manual and FAISS status |
| `POST` | `/api/manual/rebuild` | Rebuild the knowledge index |
| `GET` | `/api/history` | Get stored conversation history |
| `POST` | `/api/diagnose` | Submit guided diagnostic information |

Example chat request:

```bash
curl -X POST http://127.0.0.1:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"question":"Which batteries does the remote use?","conversationId":"demo"}'
```

## Knowledge Accuracy

The chatbot first uses the uploaded manual. It does not claim to diagnose a physical fault when the manual provides only possible causes or safe checks. For electrical, refrigerant, compressor, or other hazardous repairs, the interface recommends an authorized Blue Star technician.

## Product and Finish Preview Note

The color previews are visual demonstration variants intended for project presentation. They recolor the AC-unit shell only and do not alter room or wall appearance. Exact model availability, current color names, and current prices must be confirmed on Blue Star, Amazon, or Flipkart before purchase.

## Updating the Manual

Use the Manual Library interface to upload a PDF or call:

```bash
curl -X POST http://127.0.0.1:8080/api/upload-manual \
  -F "file=@your-manual.pdf"
```

The backend extracts text, creates chunks, rebuilds the FAISS index, and updates the active manual status.

## License

Educational/project use. Blue Star and Blue Star product names, logos, and images belong to their respective owners.
