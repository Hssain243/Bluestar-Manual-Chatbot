import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, Bot, BookOpen, ChevronLeft, CircleGauge, ClipboardCheck,
  Copy, Database, Gauge, Menu, Mic, Plus, RefreshCw, Search, Send,
  Settings, ShieldCheck, Sparkles, ThermometerSnowflake, Upload, Wrench, Zap
} from "lucide-react";
import "./styles.css";

type Message = { id: string; role: "user" | "assistant"; content: string; pages?: number[]; confidence?: number };

const suggestions = [
  ["Diagnose a Problem", "Why is my AC not cooling?", Wrench, "cyan"],
  ["Error Code Explorer", "What error codes are listed in the manual?", CircleGauge, "blue"],
  ["Maintenance Assistant", "How do I clean the AC air filter?", Sparkles, "violet"],
  ["Remote Control Guide", "Which batteries does the remote use?", Gauge, "cyan"],
  ["Product Specifications", "What capacities are listed in the manual?", ThermometerSnowflake, "blue"],
  ["Warranty Assistant", "What warranty is listed in the manual?", ShieldCheck, "violet"],
] as const;

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("assistant");
  const [status, setStatus] = useState<any>({ status: "loading", chunks: 0, pages: 0 });
  const [conversationId] = useState(() => `conversation-${Date.now()}`);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/manual/status").then(r => r.json()).then(setStatus).catch(() => {});
  }, []);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, loading]);

  async function sendMessage(text = input) {
    const question = text.trim();
    if (!question || loading) return;
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: "user", content: question }]);
    setInput("");
    setLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, conversationId })
      });
      const answer = await response.json();
      setMessages(prev => [...prev, {
        id: answer.id || `a-${Date.now()}`, role: "assistant",
        content: answer.answer || answer.content, pages: answer.pages, confidence: answer.confidence
      }]);
    } catch {
      setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: "assistant", content: "The Python backend could not be reached. Please verify the server is running." }]);
    } finally { setLoading(false); }
  }

  async function uploadManual(file: File) {
    const form = new FormData();
    form.append("file", file);
    setStatus((old: any) => ({ ...old, status: "processing" }));
    const response = await fetch("/api/upload-manual", { method: "POST", body: form });
    setStatus(await response.json());
  }

  const navItems = [
    ["assistant", "AI Assistant", Bot], ["library", "Manual Library", BookOpen],
    ["diagnostic", "Troubleshooting", Wrench], ["errors", "Error Code Explorer", Search],
    ["products", "Product Information", ThermometerSnowflake],
    ["maintenance", "Maintenance Guide", ClipboardCheck],
    ["warranty", "Warranty Information", ShieldCheck],
  ] as const;

  return (
    <div className={`app-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-mark"><img src="/images/blue-star-logo.png" alt="Blue Star"/></div>
          <div className="brand-copy"><strong>BLUE STAR</strong><span>INTELLIGENCE</span></div>
          <button className="icon-button collapse" onClick={() => setSidebarOpen(false)}><ChevronLeft size={18}/></button>
        </div>
        <button className="new-chat" onClick={() => { setMessages([]); setView("assistant"); }}><Plus size={17}/><span>New Conversation</span></button>
        <nav className="nav-list">
          {navItems.map(([id, label, Icon]) => (
            <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}><Icon size={17}/><span>{label}</span></button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="manual-status">
            <div className="status-head"><span>Manual status</span><Database size={14}/></div>
            <strong><i className={status.status === "ready" ? "online" : ""}/>{status.status === "ready" ? "Knowledge Ready" : "Processing"}</strong>
            <small>{status.manualName || "No manual loaded"}</small>
          </div>
          <div className="profile"><div className="avatar">BS</div><div><strong>Service Assistant</strong><small><i/> AI System Online</small></div><Settings size={16}/></div>
        </div>
      </aside>
      {!sidebarOpen && <button className="mobile-menu" onClick={() => setSidebarOpen(true)}><Menu size={20}/></button>}

      <main className="main-panel">
        {view === "assistant" ? (
          <section className="chat-view">
            <header className="topbar">
              <div><h1><span>BLUE STAR</span> <b>INTELLIGENCE</b></h1><p>Your intelligent companion for Blue Star air conditioning systems.</p></div>
              <div className="system-status"><span><i/> AI System Online</span><span><i/> Manual Connected</span></div>
            </header>

            {messages.length === 0 ? (
              <div className="welcome">
                <div className="welcome-brand"><img src="/images/blue-star-logo.png" alt="Blue Star"/></div>
                <div className="orb-wrap"><div className="orb-grid"/><div className="ai-orb"><Activity size={28}/></div></div>
                <div className="welcome-copy">
                  <span className="eyebrow"><Sparkles size={13}/> MANUAL-POWERED INTELLIGENCE</span>
                  <h2>Your AC. <em>Understood.</em></h2>
                  <p>Ask anything about your Blue Star air conditioner. Get precise answers backed by your product manual.</p>
                </div>
                <div className="suggestion-grid">
                  {suggestions.map(([title, text, Icon, accent]) => (
                    <button key={title} className={`suggestion-card ${accent}`} onClick={() => sendMessage(text)}>
                      <span className="card-icon"><Icon size={19}/></span><span><strong>{title}</strong><small>{text}</small></span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="conversation">
                {messages.map(message => (
                  <article key={message.id} className={`message ${message.role}`}>
                    {message.role === "user" ? <div className="user-bubble">{message.content}</div> : (
                      <div className="answer-card">
                        <div className="answer-head"><div className="answer-avatar"><Bot size={17}/></div><div><strong>Blue Star Intelligence</strong><small>Manual-backed response</small></div>{message.confidence && <span className="confidence">{message.confidence}% relevance</span>}</div>
                        <div className="answer-copy">{formatAnswer(message.content)}</div>
                        {message.pages?.length > 0 && <div className="sources"><BookOpen size={14}/><span>Source reference</span><strong>{status.manualName || "Blue Star AC Manual"} · Page {message.pages.join(", ")}</strong></div>}
                        <div className="answer-actions"><button onClick={() => navigator.clipboard.writeText(message.content)}><Copy size={14}/> Copy</button><button onClick={() => sendMessage(messages.find(m => m.role === "user")?.content || "Please explain again")}><RefreshCw size={14}/> Regenerate</button></div>
                      </div>
                    )}
                  </article>
                ))}
                {loading && <div className="thinking"><span/><span/><span/> Retrieving manual knowledge</div>}
                <div ref={endRef}/>
              </div>
            )}

            <div className="composer-wrap">
              <div className="composer">
                <button className="attach" onClick={() => document.getElementById("chat-pdf")?.click()}><Plus size={19}/></button>
                <input id="chat-pdf" type="file" accept="application/pdf" hidden onChange={e => e.target.files?.[0] && uploadManual(e.target.files[0])}/>
                <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} placeholder="Ask your Blue Star AI assistant anything..."/>
                <button className="mic"><Mic size={18}/></button>
                <button className="send" onClick={() => sendMessage()} disabled={!input.trim() || loading}><Send size={18}/></button>
              </div>
              <small>Answers are grounded in the uploaded manual. Safety-critical work requires an authorized technician.</small>
            </div>
          </section>
        ) : (
          <Workspace view={view} status={status} onUpload={uploadManual} onQuestion={(q: string) => { setView("assistant"); sendMessage(q); }}/>
        )}
      </main>
    </div>
  );
}

function formatAnswer(text: string) {
  return text.split("\n").map((line, index) =>
    line.trim().startsWith("-") ? <div className="answer-point" key={index}><span/><p>{line.replace(/^-\s*/, "")}</p></div> : <p key={index}>{line}</p>
  );
}

function Workspace({ view, status, onUpload, onQuestion }: any) {
  const [problem, setProblem] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [model, setModel] = useState("");
  const [selectedTon, setSelectedTon] = useState("1 Ton");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [selectedColor, setSelectedColor] = useState("White");
  const acFinishImage = (baseImage: string, color: string) => {
    const source = baseImage
      .replace("/images/", "")
      .replace(".jpg", "");
    const finish = color === "Midnight Blue"
      ? "midnight-blue"
      : color === "Copper"
      ? "copper"
      : "white";
    return `/images/ac-colors/${source}-${finish}.jpg`;
  };
  const titles: any = {
    library: ["Manual Library", "Knowledge source management"], diagnostic: ["Troubleshooting Center", "Manual-guided diagnostic workspace"],
    errors: ["Error Code Explorer", "Search the uploaded manual safely"], products: ["Product Information", "Specifications and model information"],
    maintenance: ["Maintenance Guide", "Care and cleaning instructions"], warranty: ["Warranty Information", "Coverage details from the manual"]
  };
  const [title, subtitle] = titles[view];
  return (
    <section className="workspace">
      <header className="workspace-head"><div><span className="eyebrow">BLUE STAR INTELLIGENCE</span><h2>{title}</h2><p>{subtitle}</p></div>{view === "library" && <label className="upload-button"><Upload size={16}/> Upload PDF<input type="file" accept="application/pdf" hidden onChange={e => e.target.files?.[0] && onUpload(e.target.files[0])}/></label>}</header>
      {view === "library" ? (
        <div className="library-grid">
          <div className="document-card"><div className="pdf-icon">PDF</div><div><span>ACTIVE MANUAL</span><h3>{status.manualName || "No manual connected"}</h3><p>{status.pages || 0} pages · {status.chunks || 0} text sections</p></div><span className="ready-badge"><i/> Ready</span></div>
          <div className="pipeline-card">{["PDF Uploaded","Text Extracted","Chunked","FAISS Indexed","Ready for AI"].map((step,i) => <div key={step} className="complete"><span>{i+1}</span><p>{step}</p></div>)}</div>
        </div>
      ) : view === "diagnostic" ? (
        <div className="diagnostic-grid">
          <div className="diagnostic-form">
            <label>AC problem</label><select value={problem} onChange={e => setProblem(e.target.value)}><option value="">Select a problem</option><option>Not cooling</option><option>Unit does not start</option><option>Water leakage</option><option>Noise problem</option></select>
            <label>Symptom details</label><textarea value="Describe what the AC is doing" readOnly/>
            <label>Error code</label><input value={errorCode} onChange={e => setErrorCode(e.target.value)} placeholder="Enter code only if shown"/>
            <label>Product model</label><input value={model} onChange={e => setModel(e.target.value)} placeholder="Example: IC518VNURS"/>
            <button className="primary-action" onClick={() => onQuestion(`${problem} ${errorCode} ${model} What should I check?`.trim())}><Search size={16}/> Analyze from Manual</button>
          </div>
          <div className="diagnostic-flow">{["Problem identification","Manual retrieval","Safe instructions","Next steps"].map((step,i) => <div key={step} className={i===0?"active":""}><span>0{i+1}</span><p>{step}</p></div>)}<div className="safety"><ShieldCheck size={18}/><p><strong>Safety notice</strong><br/>Manual-guided guidance, not a physical diagnosis.</p></div></div>
        </div>
      ) : view === "errors" ? (
        <div className="error-workspace"><div className="search-large"><Search size={19}/><input value={errorCode} onChange={e => setErrorCode(e.target.value)} placeholder="Search a code or symptom"/><button onClick={() => onQuestion(errorCode ? `Error code ${errorCode} in the Blue Star manual` : "What error codes are listed in the manual?")}>Search</button></div><div className="empty-state"><CircleGauge size={28}/><h3>Manual-verified codes only</h3><p>No error code is displayed unless the uploaded manual contains it.</p></div></div>
      ) : view === "products" ? (
        <div className="product-workspace">
          <div className="product-toolbar">
            <div><span className="eyebrow">RESIDENTIAL AC COLLECTION</span><h3>Available cooling capacities</h3></div>
            <div className="capacity-tabs">
              {["1 Ton", "1.5 Ton", "2 Ton"].map(ton => (
                <button
                  key={ton}
                  className={selectedTon === ton ? "active" : ""}
                  onClick={() => {
                    setSelectedTon(ton);
                    setSelectedProduct(null);
                    setSelectedColor("White");
                  }}
                >{ton}</button>
              ))}
            </div>
          </div>

          <div className="product-grid">
            {[
              ["1 Ton", "White", "/images/inverter-split.jpg", "IC312 Series"],
              ["1 Ton", "Midnight Blue", "/images/heavy-duty.jpg", "IC312 Q/T/N Series"],
              ["1 Ton", "Copper", "/images/super-efficient.jpg", "IC312 N/Y/V Series"],
              ["1.5 Ton", "White", "/images/super-efficient.jpg", "IC518 Series"],
              ["1.5 Ton", "Midnight Blue", "/images/inverter-split.jpg", "ID512 / IC512 Series"],
              ["1.5 Ton", "Copper", "/images/heavy-duty.jpg", "IC518 V/Q/Y Series"],
              ["2 Ton", "White", "/images/heavy-duty.jpg", "Up to 2 TR models"],
              ["2 Ton", "Midnight Blue", "/images/inverter-split.jpg", "Up to 2 TR Smart Series"],
              ["2 Ton", "Copper", "/images/super-efficient.jpg", "Up to 2 TR inverter models"],
            ].filter(([ton]) => ton === selectedTon).map(([ton, color, image, model]) => (
              <article
                className="product-card"
                key={`${ton}-${color}`}
                role="button"
                tabIndex={0}
                onClick={() => { setSelectedProduct({ ton, color, image, model }); setSelectedColor(color); }}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    setSelectedProduct({ ton, color, image, model });
                    setSelectedColor(color);
                  }
                }}
              >
                <div className="product-image">
                  <img src={acFinishImage(image, color)} alt={`Blue Star ${ton} ${color} air conditioner`} />
                  <span className="ton-badge">{ton}</span>
                </div>
                <div className="product-copy">
                  <span>{model}</span>
                  <h3>Blue Star Inverter Split AC</h3>
                  <div className="color-row">
                    <i className={color === "White" ? "white" : color === "Copper" ? "copper" : "blue"} />
                    <small>{color} finish</small>
                  </div>
                  <button onClick={event => {
                    event.stopPropagation();
                    setSelectedProduct({ ton, color, image, model });
                    setSelectedColor(color);
                  }}>View details</button>
                </div>
              </article>
            ))}
          </div>

          {selectedProduct && (
            <div className="product-detail">
              <div className="detail-image">
                <img src={acFinishImage(selectedProduct.image, selectedColor)} alt={`${selectedProduct.ton} Blue Star AC in ${selectedColor}`} />
              </div>
              <div className="detail-copy">
                <span className="eyebrow">SELECTED BLUE STAR MODEL FAMILY</span>
                <h3>{selectedProduct.ton} · {selectedProduct.model}</h3>
                <p>
                  The uploaded manual lists this AC family as a room air conditioner with inverter operation,
                  variable cooling capacity and R32 refrigerant. Exact specifications vary by model code.
                </p>
                <div className="detail-colors">
                  {["White", "Midnight Blue", "Copper"].map(color => (
                    <button
                      key={color}
                      className={selectedColor === color ? "active" : ""}
                      onClick={() => setSelectedColor(color)}
                      aria-label={`Preview ${color}`}
                    >
                      <i className={color === "White" ? "white" : color === "Copper" ? "copper" : "blue"} />
                      {color}
                    </button>
                  ))}
                </div>
                <button
                  className="manual-detail-button"
                  onClick={() => onQuestion(`Tell me the manual specifications and features for ${selectedProduct.ton} ${selectedProduct.model}`)}
                >
                  Ask manual about this model
                </button>
                <div className="price-links">
                  <span>Compare live prices</span>
                  <a href={`https://consumer.bluestarindia.com/search?q=${encodeURIComponent(selectedProduct.model)}`} target="_blank" rel="noreferrer">Blue Star</a>
                  <a href={`https://www.amazon.in/s?k=${encodeURIComponent(`Blue Star ${selectedProduct.ton} AC`)}`} target="_blank" rel="noreferrer">Amazon</a>
                  <a href={`https://www.flipkart.com/search?q=${encodeURIComponent(`Blue Star ${selectedProduct.ton} AC`)}`} target="_blank" rel="noreferrer">Flipkart</a>
                </div>
              </div>
            </div>
          )}

          <div className="commercial-section">
            <div className="parts-heading">
              <div><span className="eyebrow">OFFICE & COMMERCIAL COOLING</span><h3>Different Blue Star AC types for offices</h3></div>
              <button onClick={() => onQuestion("What types of Blue Star AC are suitable for offices?")}>Ask about office AC</button>
            </div>
            <div className="commercial-grid">
              {[
                ["Cassette AC", "/images/commercial/cassette.jpg", "Ceiling-mounted", "Ideal for offices with false ceilings. Uniform 360-degree airflow.", "https://www.bluestarindia.com/products/light-commercial-acs/cassette-air-conditioners"],
                ["Verticool AC", "/images/commercial/verticool.jpg", "Floor-standing", "Suitable for open-plan offices, showrooms and waiting areas.", "https://www.bluestarindia.com/products/light-commercial-acs/verticool-air-conditioners"],
                ["Concealed Split", "/images/commercial/concealed.jpg", "Hidden indoor unit", "Quiet concealed cooling for premium offices and healthcare spaces.", "https://www.bluestarindia.com/products/light-commercial-acs/concealed-splits"],
                ["VRF System", "/images/commercial/vrf.jpg", "Central zoning", "Independent temperature control for multiple office zones.", "https://www.bluestarindia.com/products/central-air-conditioning/vrf-systems"],
                ["Ducted System", "/images/commercial/ducted.jpg", "Concealed duct cooling", "Central cooling with a seamless ceiling appearance.", "https://www.bluestarindia.com/products/central-air-conditioning/ducted-systems"],
              ].map(([name, image, tag, description, officialUrl]) => (
                <article className="commercial-card" key={name}>
                  <a href={officialUrl} target="_blank" rel="noreferrer" className="commercial-image">
                    <img src={image} alt={`Blue Star ${name}`} />
                    <span>{tag}</span>
                  </a>
                  <div className="commercial-copy">
                    <h4>{name}</h4>
                    <p>{description}</p>
                    <a href={officialUrl} target="_blank" rel="noreferrer">View Blue Star</a>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="parts-section">
            <div className="parts-heading"><div><span className="eyebrow">EXPLODED COMPONENT VIEW</span><h3>Know the main parts</h3></div><button onClick={() => onQuestion("Explain the indoor unit, outdoor unit, remote control and air filter")}>Ask about parts</button></div>
            <div className="parts-grid">
              {[
                ["Indoor Unit", "/images/manual-jpg/page-052.jpg", "Panel, louvers and air filter"],
                ["Remote Control", "/images/manual-jpg/page-052.jpg", "2 AAA batteries · page 25"],
                ["Smart App", "/images/manual-jpg/page-118.jpg", "Device control interface"],
                ["Air Filter", "/images/manual-jpg/page-054.jpg", "Clean every 2 weeks"],
              ].map(([title, image, detail]) => (
                <article className="part-card" key={title}>
                  <div><img src={image} alt={`${title} of Blue Star air conditioner`} /></div>
                  <h4>{title}</h4><p>{detail}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="knowledge-cards">
          {(view === "maintenance"
            ? [
                ["Clean the air filter", "How do I clean the AC air filter?"],
                ["Clean the indoor unit", "How do I clean the indoor unit and remote control?"],
                ["Safety before cleaning", "What should I do before cleaning the AC?"],
              ]
            : view === "warranty"
            ? [
                ["Standard warranty", "What standard warranty is listed for 1 ton and 1.5 ton models?"],
                ["Compressor warranty", "What compressor warranty is listed in the PDF?"],
                ["Customer support", "What customer care number and email are listed for warranty?"],
              ]
            : [
                ["View care instructions", "How do I clean and maintain my air conditioner?"],
                ["Check remote controls", "Which batteries does the remote use and how do I operate it?"],
                ["Review specifications", "What tonnage and capacity information is in the manual?"],
              ]
          ).map(([title, question]) => (
            <button key={title} onClick={() => onQuestion(question)}>
              <Zap size={18}/><strong>{title}</strong><ChevronLeft size={16}/>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);
