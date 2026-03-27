import { useState, useEffect, useRef, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from "recharts";

/* ═══════════════════════════════════════════════════════════════════════════
   MOCK DATA — simulates what the 94 API endpoints return
   ═══════════════════════════════════════════════════════════════════════════ */
const MOCK = {
  docs: Array.from({length:18}, (_,i) => ({
    id: `doc_${i}`, filename: ["Acme_INV_2024_847.pdf","Widget_PO_3391.pdf","Global_Contract_v3.pdf","Metro_Claim_221.pdf","First_Bank_Stmt_Q3.pdf","SAP_BOL_9912.pdf","Lease_2255_Fulton.pdf","Tax_W9_Johnson.pdf","Expense_Oct24.pdf","Navvis_SOW.pdf","Oracle_INV_5521.pdf","EP_MSA_2024.pdf","Freight_BOL_443.pdf","Cigna_Claim_88.pdf","Chase_Stmt_Nov.pdf","Vendor_W9_Acme.pdf","Travel_Exp_Q4.pdf","Renewal_Lease_18.pdf"][i],
    type: ["invoice","purchase_order","contract","claim","bank_statement","bill_of_lading","lease","government_form","invoice","contract","invoice","contract","bill_of_lading","claim","bank_statement","government_form","invoice","lease"][i],
    status: ["approved","approved","pending_review","processing","approved","approved","pending_review","approved","approved","processing","approved","approved","approved","pending_review","approved","approved","processing","pending_review"][i],
    confidence: [0.97,0.94,0.88,0.72,0.99,0.96,0.85,0.98,0.93,0.65,0.91,0.95,0.97,0.82,0.99,0.96,0.71,0.87][i],
    vendor: ["Acme Corp","Widget Co","Global Partners","Metro Health","First National","FreightCo","Fulton Properties","N/A","Employee","Navvis HC","Oracle Supplies","EP Partners","SeaFreight Inc","Cigna","Chase Bank","Acme Corp","Employee","Renewal LLC"][i],
    amount: [12450,52000,250000,8900,null,null,4500,null,2340,155000,8700,500000,null,15600,null,null,1890,5200][i],
    date: `2024-${String(11-Math.floor(i/3)).padStart(2,'0')}-${String(5+i*2).padStart(2,'0')}`,
    fields: 6+Math.floor(Math.random()*8),
  })),
  stpTrend: Array.from({length:14}, (_,i) => ({ day: `${i+1}`, rate: 72+Math.floor(Math.random()*20), vol: 30+Math.floor(Math.random()*50) })),
  volumeByType: [{type:"Invoice",count:847,color:"#00B89F"},{type:"PO",count:312,color:"#3B82F6"},{type:"Contract",count:156,color:"#8B5CF6"},{type:"Claim",count:234,color:"#F59E0B"},{type:"Statement",count:189,color:"#EC4899"},{type:"BOL",count:95,color:"#06B6D4"}],
  confDist: [{name:"High ≥95%",value:62,color:"#10B981"},{name:"Medium",value:28,color:"#F59E0B"},{name:"Low <80%",value:10,color:"#EF4444"}],
  providers: [
    {cap:"OCR",active:"GLM-OCR",score:94.62,license:"Apache-2.0",alt:["PaddleOCR-VL (94.50%)","DeepSeek-OCR-2 (91.09%)"]},
    {cap:"Doc Processor",active:"Docling",score:null,license:"MIT",alt:["Unstructured","Surya+Marker (GPL)"]},
    {cap:"Embeddings",active:"ColPali",score:null,license:"MIT",alt:["BGE-M3","Sentence Transformers"]},
    {cap:"Structured Output",active:"Outlines",score:null,license:"Apache-2.0",alt:["Instructor","PydanticAI"]},
    {cap:"LLM Gateway",active:"LiteLLM",score:null,license:"MIT",alt:["vLLM","Ollama"]},
    {cap:"Quality Monitor",active:"Evidently",score:null,license:"Apache-2.0",alt:["NannyML","Custom"]},
    {cap:"PII Detection",active:"Presidio",score:null,license:"MIT",alt:["spaCy NER","Custom Regex"]},
    {cap:"Prompt Optimizer",active:"DSPy",score:null,license:"MIT",alt:["TextGrad","AdalFlow"]},
  ],
  connectors: [
    {name:"SharePoint",icon:"SP",connected:true,docs:1240},{name:"SAP S/4HANA",icon:"SAP",connected:true,docs:890},
    {name:"Dynamics 365",icon:"D3",connected:true,docs:456},{name:"Email (IMAP)",icon:"✉",connected:true,docs:312},
    {name:"Salesforce",icon:"SF",connected:false},{name:"Google Drive",icon:"GD",connected:false},
    {name:"ServiceNow",icon:"SN",connected:false},{name:"Workday",icon:"WD",connected:false},
    {name:"Slack",icon:"SL",connected:true,docs:78},{name:"DocuSign",icon:"DS",connected:false},
    {name:"Box",icon:"BX",connected:false},{name:"NetSuite",icon:"NS",connected:false},
    {name:"S3/MinIO",icon:"S3",connected:true,docs:2100},{name:"SFTP",icon:"FT",connected:true,docs:445},
    {name:"Teams",icon:"TM",connected:false},{name:"Oracle ERP",icon:"OR",connected:true,docs:234},
  ],
  canvasNodes: [
    {id:"s",type:"start",label:"Invoice Received",x:40,y:160},{id:"ocr",type:"agent",label:"GLM-OCR Extract",x:220,y:160},
    {id:"pii",type:"agent",label:"PII Scan",x:400,y:160},{id:"cond",type:"condition",label:"Confidence ≥ 95%?",x:580,y:160},
    {id:"auto",type:"agent",label:"Auto Approve",x:760,y:60},{id:"rev",type:"human",label:"Human Review",x:760,y:260},
    {id:"sap",type:"webhook",label:"Post to SAP",x:940,y:160},{id:"e",type:"end",label:"Complete",x:1100,y:160},
  ],
  canvasEdges: [
    {from:"s",to:"ocr"},{from:"ocr",to:"pii"},{from:"pii",to:"cond"},
    {from:"cond",to:"auto",label:"true",color:"#10B981"},{from:"cond",to:"rev",label:"false",color:"#EF4444"},
    {from:"auto",to:"sap"},{from:"rev",to:"sap"},{from:"sap",to:"e"},
  ],
};

/* ═══════════════════════════════════════════════════════════════════════════
   APP
   ═══════════════════════════════════════════════════════════════════════════ */
const PAGES = ["documents","upload","search","review","canvas","analytics","chat","providers","connectors","settings"];
const PAGE_LABELS = {documents:"Documents",upload:"Upload",search:"Knowledge Search",review:"Review Queue",canvas:"Workflow Canvas",analytics:"Analytics",chat:"Ask AI",providers:"AI Providers",connectors:"Connectors",settings:"Settings"};
const PAGE_ICONS = {
  documents:"M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z|M14 2v6h6",
  upload:"M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4|M17 8l-5-5-5 5|M12 3v12",
  search:"M11 11m-8 0a8 8 0 1016 0 8 8 0 10-16 0|M21 21l-4.35-4.35",
  review:"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z|M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0",
  canvas:"M3 3h7v7H3z|M14 3h7v7h-7z|M3 14h7v7H3z|M14 14h7v7h-7z",
  analytics:"M18 20V10|M12 20V4|M6 20v-6",
  chat:"M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z",
  providers:"M12 2L2 7l10 5 10-5-10-5z|M2 17l10 5 10-5|M2 12l10 5 10-5",
  connectors:"M12 2v6m-4-2v4m8-4v4|M5 12h14a2 2 0 012 2v2a6 6 0 01-6 6h-4a6 6 0 01-6-6v-2a2 2 0 012-2z",
  settings:"M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0|M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-2.82 1.18V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15 1.65 1.65 0 003.17 14H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68 1.65 1.65 0 0010 3.17V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z",
};

function SvgIcon({d, size=18, color="currentColor"}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d.split("|").map((p,i)=><path key={i} d={p}/>)}</svg>;
}

export default function App() {
  const [page, setPage] = useState("documents");
  const [collapsed, setCollapsed] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [search, setSearch] = useState("");

  const toast = (msg, type="success") => {
    const id = Date.now();
    setToasts(t => [...t, {id, msg, type}]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };

  return (
    <div style={{display:"flex",height:"100vh",overflow:"hidden",fontFamily:"'Outfit', 'Segoe UI', system-ui, sans-serif",background:"#F4F5F7",color:"#1a1a2e"}}>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideIn{from{transform:translateX(-8px);opacity:0}to{transform:translateX(0);opacity:1}}
        @keyframes pulse{0%,100%{opacity:.4}50%{opacity:.15}}
        @keyframes toastIn{from{transform:translateY(20px) scale(.95);opacity:0}to{transform:translateY(0) scale(1);opacity:1}}
        .fade-up{animation:fadeUp .4s ease-out both}.fade-in{animation:fadeIn .3s ease-out both}
        .slide-in{animation:slideIn .3s ease-out both}
        .skel{background:linear-gradient(90deg,#e8e8ee 25%,#f0f0f5 50%,#e8e8ee 75%);background-size:200% 100%;animation:pulse 1.5s infinite;border-radius:6px}
        .toast-in{animation:toastIn .3s cubic-bezier(.16,1,.3,1) both}
        .card{background:#fff;border:1px solid #e8e8ee;border-radius:12px}
        .card:hover{border-color:#d0d0dd;box-shadow:0 2px 8px rgba(0,0,0,.04)}
        .btn{padding:7px 16px;border-radius:8px;font-size:13px;font-weight:500;border:none;cursor:pointer;transition:all .15s}
        .btn-primary{background:#00B89F;color:#fff}.btn-primary:hover{background:#00a38d;transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,184,159,.25)}
        .btn-ghost{background:transparent;color:#64748b;border:1px solid #e2e8f0}.btn-ghost:hover{background:#f8fafc;border-color:#cbd5e1}
        .inp{width:100%;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;outline:none;font-family:inherit;transition:border-color .15s}
        .inp:focus{border-color:#00B89F;box-shadow:0 0 0 3px rgba(0,184,159,.08)}
        .badge{display:inline-flex;align-items:center;padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600;letter-spacing:.3px}
        input::placeholder,textarea::placeholder{color:#b0b8c8}
        *{box-sizing:border-box;margin:0;padding:0}::selection{background:rgba(0,184,159,.15)}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:#d0d0dd;border-radius:10px}
      `}</style>

      {/* ─── Sidebar ─── */}
      <nav style={{width:collapsed?60:230,background:"#0c1222",display:"flex",flexDirection:"column",transition:"width .2s",flexShrink:0,overflow:"hidden"}}>
        <div onClick={()=>setCollapsed(!collapsed)} style={{padding:"16px 16px 12px",cursor:"pointer",display:"flex",alignItems:"center",gap:10,borderBottom:"1px solid rgba(255,255,255,.06)"}}>
          <div style={{width:30,height:30,borderRadius:8,background:"linear-gradient(135deg,#00B89F,#0284C7)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:700,fontSize:14,flexShrink:0}}>I</div>
          {!collapsed&&<span style={{color:"#fff",fontSize:14,fontWeight:600,letterSpacing:.5,whiteSpace:"nowrap"}}>IDP Platform</span>}
        </div>
        <div style={{flex:1,padding:"8px 8px",display:"flex",flexDirection:"column",gap:2}}>
          {PAGES.map((p,i)=>(
            <button key={p} onClick={()=>setPage(p)} style={{display:"flex",alignItems:"center",gap:10,padding:collapsed?"8px":"8px 12px",borderRadius:8,border:"none",
              background:page===p?"rgba(0,184,159,.12)":"transparent",color:page===p?"#00B89F":"#8892a6",cursor:"pointer",transition:"all .15s",justifyContent:collapsed?"center":"flex-start",width:"100%"}}
              onMouseEnter={e=>{if(page!==p)e.currentTarget.style.background="rgba(255,255,255,.04)"}}
              onMouseLeave={e=>{if(page!==p)e.currentTarget.style.background="transparent"}}>
              <SvgIcon d={PAGE_ICONS[p]} size={17} color={page===p?"#00B89F":"#6b7a90"}/>
              {!collapsed&&<span style={{fontSize:12.5,fontWeight:page===p?600:400,whiteSpace:"nowrap",animationDelay:`${i*30}ms`}} className="slide-in">{PAGE_LABELS[p]}</span>}
            </button>
          ))}
        </div>
        {!collapsed&&<div style={{padding:"12px 16px",borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",alignItems:"center",gap:8}}>
          <div style={{width:28,height:28,borderRadius:"50%",background:"linear-gradient(135deg,#00B89F,#06b6d4)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:11,fontWeight:700}}>A</div>
          <div><p style={{color:"#e2e8f0",fontSize:11,fontWeight:500}}>Admin</p><p style={{color:"#64748b",fontSize:9.5}}>Advansappz</p></div>
        </div>}
      </nav>

      {/* ─── Main ─── */}
      <main style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 24px",background:"#fff",borderBottom:"1px solid #e8e8ee"}}>
          <h1 style={{fontSize:17,fontWeight:600,color:"#1a1a2e"}}>{PAGE_LABELS[page]}</h1>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{position:"relative"}}>
              <input className="inp" placeholder="Search documents..." style={{width:220,paddingLeft:34,fontSize:12}} value={search} onChange={e=>setSearch(e.target.value)} onFocus={()=>setPage("search")}/>
              <SvgIcon d={PAGE_ICONS.search} size={14} color="#94a3b8"/>
            </div>
            <button className="btn btn-primary" onClick={()=>{setPage("upload");toast("Ready to upload")}}>+ Upload</button>
          </div>
        </header>
        <div style={{flex:1,overflow:"auto",padding:page==="canvas"?0:24}} key={page}>
          <div className="fade-up">
            {page==="documents"&&<Documents data={MOCK.docs} toast={toast}/>}
            {page==="upload"&&<Upload toast={toast} go={()=>setPage("documents")}/>}
            {page==="search"&&<Search q={search} setQ={setSearch}/>}
            {page==="analytics"&&<Analytics/>}
            {page==="canvas"&&<Canvas/>}
            {page==="chat"&&<Chat/>}
            {page==="providers"&&<Providers/>}
            {page==="connectors"&&<Connectors/>}
            {page==="review"&&<Review data={MOCK.docs.filter(d=>d.status==="pending_review")} toast={toast}/>}
            {page==="settings"&&<Settings/>}
          </div>
        </div>
      </main>

      {/* Toasts */}
      <div style={{position:"fixed",bottom:20,right:20,display:"flex",flexDirection:"column",gap:8,zIndex:999}}>
        {toasts.map(t=>(
          <div key={t.id} className="toast-in" style={{padding:"10px 18px",borderRadius:10,color:"#fff",fontSize:13,fontWeight:500,display:"flex",alignItems:"center",gap:8,
            background:t.type==="error"?"#ef4444":t.type==="warning"?"#f59e0b":"#00B89F",boxShadow:"0 8px 24px rgba(0,0,0,.15)"}}>
            {t.type==="success"?"✓":t.type==="error"?"✗":"!"} {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   DOCUMENTS
   ═══════════════════════════════════════════════════════════════════════════ */
function Documents({data,toast}) {
  const [filter,setFilter]=useState("all");
  const [selected,setSelected]=useState(new Set());
  const filtered=filter==="all"?data:data.filter(d=>d.status===filter);
  const statusStyle=s=>({approved:{bg:"#ecfdf5",fg:"#059669"},pending_review:{bg:"#fffbeb",fg:"#d97706"},processing:{bg:"#eff6ff",fg:"#2563eb"},failed:{bg:"#fef2f2",fg:"#dc2626"}}[s]||{bg:"#f1f5f9",fg:"#64748b"});
  const confColor=c=>c>=.95?"#059669":c>=.8?"#d97706":"#dc2626";

  return <>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
      <div style={{display:"flex",gap:4}}>
        {["all","processing","pending_review","approved"].map(f=>(
          <button key={f} onClick={()=>setFilter(f)} className="btn" style={{background:filter===f?"#00B89F11":"transparent",color:filter===f?"#00B89F":"#94a3b8",fontSize:12,padding:"5px 14px",textTransform:"capitalize"}}>
            {f.replace("_"," ")} {f!=="all"&&<span style={{marginLeft:4,opacity:.6}}>({data.filter(d=>f==="all"||d.status===f).length})</span>}
          </button>
        ))}
      </div>
      {selected.size>0&&<button className="btn btn-primary" onClick={()=>{toast(`${selected.size} documents approved`);setSelected(new Set())}}>Approve {selected.size} selected</button>}
    </div>
    <div className="card" style={{overflow:"hidden"}}>
      <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
        <thead><tr style={{background:"#fafbfc"}}>
          <th style={{...th,width:32}}><input type="checkbox" onChange={e=>setSelected(e.target.checked?new Set(filtered.map(d=>d.id)):new Set())}/></th>
          <th style={th}>Document</th><th style={th}>Type</th><th style={th}>Status</th><th style={th}>Confidence</th><th style={th}>Amount</th><th style={th}>Date</th>
        </tr></thead>
        <tbody>
          {filtered.map((d,i)=>{const st=statusStyle(d.status);return(
            <tr key={d.id} style={{borderTop:"1px solid #f0f0f5",cursor:"pointer",transition:"background .1s",animationDelay:`${i*25}ms`}} className="fade-up"
              onMouseEnter={e=>e.currentTarget.style.background="#fafbfe"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
              <td style={td}><input type="checkbox" checked={selected.has(d.id)} onChange={e=>{const s=new Set(selected);e.target.checked?s.add(d.id):s.delete(d.id);setSelected(s)}}/></td>
              <td style={td}><div style={{fontWeight:500,color:"#1a1a2e"}}>{d.filename}</div><div style={{fontSize:11,color:"#94a3b8",marginTop:1}}>{d.vendor}</div></td>
              <td style={td}><span style={{fontSize:11,color:"#64748b",textTransform:"capitalize"}}>{d.type.replace("_"," ")}</span></td>
              <td style={td}><span className="badge" style={{background:st.bg,color:st.fg}}>{d.status.replace("_"," ")}</span></td>
              <td style={td}><div style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:40,height:4,borderRadius:2,background:"#f0f0f5",overflow:"hidden"}}><div style={{width:`${d.confidence*100}%`,height:"100%",borderRadius:2,background:confColor(d.confidence)}}/></div><span style={{fontSize:11,fontFamily:"'JetBrains Mono'",color:confColor(d.confidence)}}>{(d.confidence*100).toFixed(0)}%</span></div></td>
              <td style={td}><span style={{fontFamily:"'JetBrains Mono'",fontSize:12,color:d.amount?"#1a1a2e":"#cbd5e1"}}>{d.amount?`$${d.amount.toLocaleString()}`:"—"}</span></td>
              <td style={{...td,color:"#94a3b8",fontSize:12}}>{d.date}</td>
            </tr>
          )})}
        </tbody>
      </table>
    </div>
  </>;
}
const th={textAlign:"left",padding:"10px 14px",fontSize:11,fontWeight:600,color:"#94a3b8",textTransform:"uppercase",letterSpacing:.5};
const td={padding:"12px 14px",verticalAlign:"middle"};

/* ═══════════════════════════════════════════════════════════════════════════
   UPLOAD
   ═══════════════════════════════════════════════════════════════════════════ */
function Upload({toast,go}) {
  const [files,setFiles]=useState([]);
  const [drag,setDrag]=useState(false);
  const [progress,setProgress]=useState({});
  const [schema,setSchema]=useState("auto");
  const ref=useRef();

  const handleDrop=e=>{e.preventDefault();setDrag(false);setFiles(f=>[...f,...Array.from(e.dataTransfer.files)])};
  const upload=()=>{
    files.forEach((f,i)=>{
      let p=0;
      const iv=setInterval(()=>{p+=Math.random()*30;if(p>=100){p=100;clearInterval(iv)}setProgress(prev=>({...prev,[i]:Math.min(p,100)}))},200);
    });
    setTimeout(()=>{toast(`${files.length} documents processed successfully`);setFiles([]);setProgress({});go()},2500);
  };

  return <div style={{maxWidth:620,margin:"0 auto"}}>
    <div onClick={()=>ref.current?.click()} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={handleDrop}
      style={{border:`2px dashed ${drag?"#00B89F":"#d0d5dd"}`,borderRadius:16,padding:"48px 24px",textAlign:"center",cursor:"pointer",transition:"all .2s",background:drag?"rgba(0,184,159,.03)":"#fafbfc"}}>
      <div style={{width:56,height:56,borderRadius:16,background:"linear-gradient(135deg,#00B89F22,#0284C722)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 12px"}}>
        <SvgIcon d={PAGE_ICONS.upload} size={24} color="#00B89F"/>
      </div>
      <p style={{fontSize:14,fontWeight:600,color:"#1a1a2e"}}>Drop documents here or click to browse</p>
      <p style={{fontSize:12,color:"#94a3b8",marginTop:4}}>PDF, DOCX, XLSX, PNG, JPG — up to 50MB each</p>
      <input ref={ref} type="file" multiple accept=".pdf,.docx,.xlsx,.png,.jpg" style={{display:"none"}} onChange={e=>setFiles(f=>[...f,...Array.from(e.target.files)])}/>
    </div>

    {files.length>0&&<div className="card" style={{marginTop:16,padding:12}}>
      {files.map((f,i)=>(
        <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 4px",borderBottom:i<files.length-1?"1px solid #f5f5f9":"none"}} className="slide-in">
          <div style={{display:"flex",alignItems:"center",gap:10,flex:1}}>
            <div style={{width:32,height:32,borderRadius:8,background:"#f0f4ff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:"#3b82f6"}}>
              {f.name.split('.').pop()?.toUpperCase()}
            </div>
            <div style={{flex:1,minWidth:0}}>
              <p style={{fontSize:13,fontWeight:500,color:"#1a1a2e",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</p>
              <p style={{fontSize:11,color:"#94a3b8"}}>{(f.size/1024).toFixed(0)} KB</p>
            </div>
          </div>
          {progress[i]!=null?<div style={{width:80}}>
            <div style={{height:4,borderRadius:2,background:"#f0f0f5",overflow:"hidden"}}><div style={{width:`${progress[i]}%`,height:"100%",background:progress[i]>=100?"#10B981":"#00B89F",transition:"width .3s",borderRadius:2}}/></div>
            <p style={{fontSize:10,color:progress[i]>=100?"#10B981":"#94a3b8",textAlign:"right",marginTop:2}}>{progress[i]>=100?"Done":`${progress[i].toFixed(0)}%`}</p>
          </div>:<button onClick={()=>setFiles(files.filter((_,j)=>j!==i))} style={{background:"none",border:"none",cursor:"pointer",color:"#cbd5e1",fontSize:18}}>×</button>}
        </div>
      ))}
    </div>}

    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginTop:16}}>
      <div><label style={lbl}>Schema</label><select className="inp" value={schema} onChange={e=>setSchema(e.target.value)}><option value="auto">Auto-detect</option><option>Invoice</option><option>Purchase Order</option><option>Contract</option><option>Claim</option><option>Bank Statement</option></select></div>
      <div><label style={lbl}>Objective (agentic mode)</label><input className="inp" placeholder="e.g., Ensure loan package is complete"/></div>
    </div>
    <button className="btn btn-primary" onClick={upload} disabled={!files.length} style={{width:"100%",marginTop:16,padding:12,fontSize:14,opacity:files.length?1:.4}}>
      Process {files.length} document{files.length!==1?"s":""}
    </button>
  </div>;
}
const lbl={fontSize:11,fontWeight:600,color:"#64748b",marginBottom:4,display:"block",textTransform:"uppercase",letterSpacing:.5};

/* ═══════════════════════════════════════════════════════════════════════════
   SEARCH
   ═══════════════════════════════════════════════════════════════════════════ */
function Search({q,setQ}) {
  const [mode,setMode]=useState("hybrid");
  const [results,setResults]=useState(null);
  const [ragAnswer,setRagAnswer]=useState(null);
  const [loading,setLoading]=useState(false);

  const doSearch=()=>{if(!q.trim())return;setLoading(true);setRagAnswer(null);
    setTimeout(()=>{setResults(MOCK.docs.filter(d=>d.filename.toLowerCase().includes(q.toLowerCase())||d.vendor.toLowerCase().includes(q.toLowerCase())||d.type.includes(q.toLowerCase())).slice(0,8).map((d,i)=>({...d,score:(.98-i*.06).toFixed(2)})));setLoading(false)},600)};
  const doRAG=()=>{if(!q.trim())return;setLoading(true);
    setTimeout(()=>{setRagAnswer({answer:`Based on 4 documents in your knowledge base, the total AP outstanding with vendors matching "${q}" is approximately $73,150 across 3 invoices. The oldest unpaid invoice (INV-2024-847) is 34 days old. All invoices have extraction confidence above 91%.`,sources:["Acme_INV_2024_847.pdf","Oracle_INV_5521.pdf","Expense_Oct24.pdf"],confidence:.89});setLoading(false)},1200)};

  return <div style={{maxWidth:720,margin:"0 auto"}}>
    <div style={{display:"flex",gap:8}}>
      <div style={{flex:1,position:"relative"}}><input className="inp" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doSearch()} placeholder="Search by meaning, keyword, or ask a question..." style={{paddingLeft:38,paddingRight:12,height:44,fontSize:14,borderRadius:12}}/><div style={{position:"absolute",left:12,top:13,opacity:.35}}><SvgIcon d={PAGE_ICONS.search} size={16}/></div></div>
      <button className="btn btn-primary" onClick={doSearch} style={{borderRadius:12,height:44,padding:"0 20px"}}>Search</button>
      <button className="btn btn-ghost" onClick={doRAG} style={{borderRadius:12,height:44,padding:"0 16px",color:"#00B89F",borderColor:"#00B89F"}}>Ask AI</button>
    </div>
    <div style={{display:"flex",gap:4,marginTop:10}}>
      {["hybrid","semantic","keyword"].map(m=><button key={m} className="btn" onClick={()=>setMode(m)} style={{fontSize:11,padding:"4px 12px",background:mode===m?"#00B89F11":"transparent",color:mode===m?"#00B89F":"#94a3b8",textTransform:"capitalize"}}>{m}</button>)}
    </div>

    {loading&&<div style={{marginTop:32}}>{[1,2,3].map(i=><div key={i} className="skel" style={{height:56,marginBottom:8,animationDelay:`${i*100}ms`}}/>)}</div>}

    {ragAnswer&&!loading&&<div className="card fade-up" style={{marginTop:24,padding:20,borderLeft:"3px solid #00B89F"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}><div style={{width:24,height:24,borderRadius:"50%",background:"linear-gradient(135deg,#00B89F,#0284C7)",display:"flex",alignItems:"center",justifyContent:"center"}}><SvgIcon d={PAGE_ICONS.chat} size={12} color="#fff"/></div><span style={{fontSize:13,fontWeight:600}}>AI Answer</span><span className="badge" style={{background:"#00B89F15",color:"#00B89F"}}>{(ragAnswer.confidence*100).toFixed(0)}% confidence</span></div>
      <p style={{fontSize:13.5,lineHeight:1.7,color:"#334155"}}>{ragAnswer.answer}</p>
      <div style={{marginTop:12,paddingTop:10,borderTop:"1px solid #f0f0f5",display:"flex",gap:6,flexWrap:"wrap"}}>
        <span style={{fontSize:10,color:"#94a3b8",fontWeight:600}}>SOURCES:</span>
        {ragAnswer.sources.map((s,i)=><span key={i} className="badge" style={{background:"#f1f5f9",color:"#64748b"}}>{s}</span>)}
      </div>
    </div>}

    {results&&!loading&&!ragAnswer&&<div style={{marginTop:20}}>
      <p style={{fontSize:12,color:"#94a3b8",marginBottom:10}}>{results.length} results for "{q}"</p>
      {results.map((r,i)=><div key={i} className="card fade-up" style={{padding:14,marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer",animationDelay:`${i*50}ms`}}>
        <div><div style={{fontSize:13,fontWeight:500,color:"#1a1a2e"}}>{r.filename}</div><div style={{display:"flex",gap:8,marginTop:4}}><span className="badge" style={{background:"#f1f5f9",color:"#64748b"}}>{r.type.replace("_"," ")}</span><span style={{fontSize:11,color:"#94a3b8"}}>{r.vendor}</span><span style={{fontSize:11,color:"#94a3b8"}}>{r.date}</span></div></div>
        <div style={{textAlign:"right"}}><span style={{fontFamily:"'JetBrains Mono'",fontSize:13,fontWeight:600,color:"#00B89F"}}>{(r.score*100).toFixed(0)}%</span><p style={{fontSize:10,color:"#94a3b8"}}>match</p></div>
      </div>)}
    </div>}

    {!results&&!ragAnswer&&!loading&&<div style={{textAlign:"center",marginTop:80,color:"#c0c8d8"}}>
      <SvgIcon d={PAGE_ICONS.search} size={40} color="#d0d8e8"/><p style={{marginTop:12,fontSize:14,fontWeight:500}}>Search your document knowledge base</p>
      <p style={{fontSize:12,marginTop:4,maxWidth:400,margin:"4px auto 0"}}>Semantic finds by meaning · Keyword finds exact matches · Hybrid combines both · Ask AI for natural language answers grounded in your documents</p>
    </div>}
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   ANALYTICS
   ═══════════════════════════════════════════════════════════════════════════ */
function Analytics() {
  const kpis=[{label:"Documents Processed",value:"1,833",sub:"Last 30 days",color:"#3b82f6"},{label:"STP Rate",value:"87%",sub:"Straight-through",color:"#00B89F"},{label:"Avg Confidence",value:"93.2%",sub:"Across all fields",color:"#8b5cf6"},{label:"LLM Cost",value:"$127",sub:"42K tokens",color:"#f59e0b"}];
  return <>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:20}}>
      {kpis.map((k,i)=><div key={i} className="card fade-up" style={{padding:18,animationDelay:`${i*60}ms`}}>
        <p style={{fontSize:11,color:"#94a3b8",fontWeight:500}}>{k.label}</p>
        <p style={{fontSize:28,fontWeight:700,color:k.color,marginTop:4,fontFamily:"'Outfit'"}}>{k.value}</p>
        <p style={{fontSize:11,color:"#c0c8d8",marginTop:2}}>{k.sub}</p>
      </div>)}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:14,marginBottom:14}}>
      <div className="card fade-up" style={{padding:18,animationDelay:"100ms"}}>
        <h3 style={{fontSize:13,fontWeight:600,marginBottom:12,color:"#1a1a2e"}}>STP Rate & Volume Trend</h3>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={MOCK.stpTrend}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00B89F" stopOpacity={.3}/><stop offset="100%" stopColor="#00B89F" stopOpacity={0}/></linearGradient></defs>
            <XAxis dataKey="day" tick={{fontSize:10,fill:"#94a3b8"}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fontSize:10,fill:"#94a3b8"}} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={{borderRadius:8,fontSize:12,border:"1px solid #e8e8ee"}}/>
            <Area type="monotone" dataKey="rate" stroke="#00B89F" fill="url(#g1)" strokeWidth={2}/>
            <Area type="monotone" dataKey="vol" stroke="#3b82f6" fill="transparent" strokeWidth={1.5} strokeDasharray="4 4"/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="card fade-up" style={{padding:18,animationDelay:"160ms"}}>
        <h3 style={{fontSize:13,fontWeight:600,marginBottom:8,color:"#1a1a2e"}}>Confidence Distribution</h3>
        <ResponsiveContainer width="100%" height={170}>
          <PieChart><Pie data={MOCK.confDist} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={3}>
            {MOCK.confDist.map((e,i)=><Cell key={i} fill={e.color}/>)}
          </Pie><Tooltip contentStyle={{borderRadius:8,fontSize:12}}/></PieChart>
        </ResponsiveContainer>
        <div style={{display:"flex",justifyContent:"center",gap:12}}>
          {MOCK.confDist.map((c,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:8,height:8,borderRadius:"50%",background:c.color}}/><span style={{fontSize:10,color:"#64748b"}}>{c.name}</span></div>)}
        </div>
      </div>
    </div>
    <div className="card fade-up" style={{padding:18,animationDelay:"220ms"}}>
      <h3 style={{fontSize:13,fontWeight:600,marginBottom:12,color:"#1a1a2e"}}>Volume by Document Type</h3>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={MOCK.volumeByType} layout="vertical" margin={{left:60}}>
          <XAxis type="number" tick={{fontSize:10,fill:"#94a3b8"}} axisLine={false} tickLine={false}/>
          <YAxis type="category" dataKey="type" tick={{fontSize:11,fill:"#64748b"}} axisLine={false} tickLine={false}/>
          <Tooltip contentStyle={{borderRadius:8,fontSize:12}}/>
          <Bar dataKey="count" radius={[0,6,6,0]} barSize={20}>{MOCK.volumeByType.map((e,i)=><Cell key={i} fill={e.color}/>)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   CANVAS — Workflow builder with animated edges
   ═══════════════════════════════════════════════════════════════════════════ */
function Canvas() {
  const [sel,setSel]=useState(null);
  const nc={start:"#10B981",end:"#64748b",agent:"#8B5CF6",condition:"#F59E0B",human:"#EC4899",webhook:"#6366F1"};
  const ni={start:"▶",end:"■",agent:"⚙",condition:"◆",human:"👤",webhook:"↗"};
  const nodes=MOCK.canvasNodes;const edges=MOCK.canvasEdges;

  return <div style={{height:"100%",display:"flex"}}>
    <div style={{width:200,borderRight:"1px solid #e8e8ee",background:"#fff",padding:12,overflowY:"auto"}}>
      <p style={{fontSize:11,fontWeight:600,color:"#94a3b8",marginBottom:8,textTransform:"uppercase",letterSpacing:.5}}>Node Palette</p>
      {[{t:"start",l:"Start"},{t:"end",l:"End"},{t:"agent",l:"AI Agent"},{t:"condition",l:"Condition"},{t:"human",l:"Human Gate"},{t:"webhook",l:"Webhook"}].map(n=>
        <div key={n.t} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",borderRadius:6,cursor:"grab",marginBottom:2}} onMouseEnter={e=>e.currentTarget.style.background="#f8fafc"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
          <span style={{width:22,height:22,borderRadius:5,background:nc[n.t],display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:11}}>{ni[n.t]}</span>
          <span style={{fontSize:12,color:"#334155"}}>{n.l}</span>
        </div>
      )}
      <div style={{marginTop:16,paddingTop:12,borderTop:"1px solid #f0f0f5"}}>
        <p style={{fontSize:11,fontWeight:600,color:"#94a3b8",marginBottom:6,textTransform:"uppercase",letterSpacing:.5}}>Templates</p>
        {["Invoice Processing","Loan Application","Contract Review","Medical Claim","Expense Report"].map(t=>
          <div key={t} style={{padding:"5px 8px",fontSize:11,color:"#64748b",cursor:"pointer",borderRadius:4}} onMouseEnter={e=>e.currentTarget.style.background="#f0fdfb"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>{t}</div>
        )}
      </div>
    </div>
    <div style={{flex:1,position:"relative",overflow:"auto",background:"#fafbfc",backgroundImage:"radial-gradient(circle,#e0e0e8 1px,transparent 1px)",backgroundSize:"20px 20px"}}>
      <svg style={{position:"absolute",inset:0,width:1300,height:400,pointerEvents:"none"}}>
        <defs><marker id="arr" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto"><polygon points="0 0,8 3,0 6" fill="#94a3b8"/></marker>
          <marker id="arr-g" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto"><polygon points="0 0,8 3,0 6" fill="#10B981"/></marker>
          <marker id="arr-r" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto"><polygon points="0 0,8 3,0 6" fill="#EF4444"/></marker>
        </defs>
        {edges.map((e,i)=>{const s=nodes.find(n=>n.id===e.from),t=nodes.find(n=>n.id===e.to);if(!s||!t)return null;
          const sx=s.x+130,sy=s.y+24,tx=t.x,ty=t.y+24,mx=(sx+tx)/2;
          const color=e.color||"#94a3b8";const marker=e.color==="#10B981"?"url(#arr-g)":e.color==="#EF4444"?"url(#arr-r)":"url(#arr)";
          return <g key={i}><path d={`M${sx} ${sy} C${mx} ${sy},${mx} ${ty},${tx} ${ty}`} fill="none" stroke={color} strokeWidth={1.8} markerEnd={marker} strokeDasharray={e.color?"":""}/>
            {e.label&&<text x={(sx+tx)/2} y={(sy+ty)/2-8} fill={color} fontSize="10" fontWeight="600" textAnchor="middle" fontFamily="Outfit">{e.label}</text>}
          </g>;
        })}
      </svg>
      {nodes.map(n=>(
        <div key={n.id} onClick={()=>setSel(n.id)} style={{position:"absolute",left:n.x,top:n.y,width:130,cursor:"pointer",zIndex:sel===n.id?5:1}}>
          <div style={{borderRadius:10,padding:"10px 12px",background:"#fff",borderLeft:`3px solid ${nc[n.type]||"#888"}`,
            boxShadow:sel===n.id?"0 0 0 2px #00B89F,0 4px 16px rgba(0,184,159,.15)":"0 1px 4px rgba(0,0,0,.06)",transition:"all .2s"}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:13}}>{ni[n.type]}</span><span style={{fontSize:11.5,fontWeight:600,color:"#1a1a2e"}}>{n.label}</span></div>
            <span style={{fontSize:10,color:"#94a3b8",marginTop:2,display:"block"}}>{n.type}</span>
          </div>
        </div>
      ))}
    </div>
    {sel&&<div style={{width:220,borderLeft:"1px solid #e8e8ee",background:"#fff",padding:16}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:12}}><h3 style={{fontSize:13,fontWeight:600}}>{nodes.find(n=>n.id===sel)?.label}</h3><button onClick={()=>setSel(null)} style={{background:"none",border:"none",cursor:"pointer",color:"#94a3b8"}}>×</button></div>
      <div style={{fontSize:12,color:"#64748b"}}>
        <p style={{marginBottom:8}}>Type: <strong>{nodes.find(n=>n.id===sel)?.type}</strong></p>
        <label style={lbl}>Label</label><input className="inp" defaultValue={nodes.find(n=>n.id===sel)?.label} style={{marginBottom:10}}/>
        {nodes.find(n=>n.id===sel)?.type==="agent"&&<><label style={lbl}>Model</label><select className="inp"><option>GLM-OCR (94.62%)</option><option>PaddleOCR-VL (94.50%)</option><option>DeepSeek-OCR-2 (91.09%)</option></select></>}
      </div>
    </div>}
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   CHAT
   ═══════════════════════════════════════════════════════════════════════════ */
function Chat() {
  const [msgs,setMsgs]=useState([{role:"ai",text:"Hi! I'm the IDP Platform assistant. Ask me anything — document stats, provider comparisons, SLA status, or natural language queries over your documents."}]);
  const [inp,setInp]=useState("");
  const [typing,setTyping]=useState(false);
  const bottom=useRef();
  useEffect(()=>bottom.current?.scrollIntoView({behavior:"smooth"}),[msgs]);

  const send=()=>{if(!inp.trim()||typing)return;const q=inp;setInp("");setMsgs(m=>[...m,{role:"user",text:q}]);setTyping(true);
    setTimeout(()=>{
      const answers={"":"I can help with document processing, provider management, analytics, and more. Try asking about your STP rate or document status.",
        default:`Based on your document corpus:\n\n• **1,833 documents** processed in the last 30 days\n• **STP rate: 87%** (up 3% from last month)\n• **Top vendor:** Acme Corp (847 invoices, $1.2M total)\n• **3 documents** approaching SLA threshold\n• **OCR provider:** GLM-OCR scoring 94.62% accuracy\n\nWould you like me to drill into any of these?`};
      setMsgs(m=>[...m,{role:"ai",text:answers.default}]);setTyping(false);
    },1500);
  };

  return <div style={{maxWidth:680,margin:"0 auto",display:"flex",flexDirection:"column",height:"calc(100vh - 120px)"}}>
    <div style={{flex:1,overflow:"auto",paddingBottom:12}}>
      {msgs.map((m,i)=><div key={i} style={{display:"flex",justifyContent:m.role==="user"?"flex-end":"flex-start",marginBottom:10,animationDelay:`${i*50}ms`}} className="fade-up">
        {m.role==="ai"&&<div style={{width:28,height:28,borderRadius:"50%",background:"linear-gradient(135deg,#00B89F,#0284C7)",display:"flex",alignItems:"center",justifyContent:"center",marginRight:8,flexShrink:0,marginTop:2}}>
          <SvgIcon d={PAGE_ICONS.chat} size={12} color="#fff"/>
        </div>}
        <div style={{maxWidth:"75%",padding:"10px 16px",borderRadius:m.role==="user"?"16px 16px 4px 16px":"16px 16px 16px 4px",
          background:m.role==="user"?"linear-gradient(135deg,#00B89F,#00a38d)":"#fff",color:m.role==="user"?"#fff":"#334155",
          fontSize:13.5,lineHeight:1.65,border:m.role==="ai"?"1px solid #e8e8ee":"none",whiteSpace:"pre-wrap",boxShadow:m.role==="user"?"0 2px 8px rgba(0,184,159,.2)":"0 1px 3px rgba(0,0,0,.04)"}}>
          {m.text.split(/\*\*(.*?)\*\*/g).map((part,j)=>j%2===1?<strong key={j}>{part}</strong>:part)}
        </div>
      </div>)}
      {typing&&<div style={{display:"flex",gap:4,padding:"12px 16px"}}>{[0,1,2].map(i=><div key={i} style={{width:6,height:6,borderRadius:"50%",background:"#00B89F",opacity:.3+i*.2,animation:"pulse 1s infinite",animationDelay:`${i*200}ms`}}/>)}</div>}
      <div ref={bottom}/>
    </div>
    <div style={{display:"flex",gap:8,paddingTop:12,borderTop:"1px solid #e8e8ee"}}>
      <input className="inp" value={inp} onChange={e=>setInp(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Ask about documents, providers, analytics..." style={{height:44,borderRadius:12,fontSize:13.5}}/>
      <button className="btn btn-primary" onClick={send} disabled={typing} style={{borderRadius:12,height:44,padding:"0 24px",opacity:typing?.5:1}}>Send</button>
    </div>
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PROVIDERS
   ═══════════════════════════════════════════════════════════════════════════ */
function Providers() {
  return <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:12}}>
    {MOCK.providers.map((p,i)=><div key={i} className="card fade-up" style={{padding:18,animationDelay:`${i*40}ms`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
        <div><p style={{fontSize:11,color:"#94a3b8",fontWeight:600,textTransform:"uppercase",letterSpacing:.5}}>{p.cap}</p>
          <p style={{fontSize:16,fontWeight:700,color:"#1a1a2e",marginTop:4}}>{p.active}</p>
          {p.score&&<p style={{fontSize:12,color:"#00B89F",fontWeight:600,marginTop:2}}>OmniDocBench: {p.score}%</p>}
        </div>
        <span className="badge" style={{background:"#ecfdf5",color:"#059669"}}>{p.license}</span>
      </div>
      <div style={{marginTop:12,paddingTop:10,borderTop:"1px solid #f5f5f9"}}>
        <p style={{fontSize:10,color:"#94a3b8",fontWeight:600,marginBottom:4}}>ALTERNATIVES</p>
        {p.alt.map((a,j)=><p key={j} style={{fontSize:12,color:"#64748b",padding:"2px 0"}}>{a}</p>)}
      </div>
      <button className="btn btn-ghost" style={{marginTop:10,width:"100%",fontSize:11}}>Compare Providers</button>
    </div>)}
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   CONNECTORS
   ═══════════════════════════════════════════════════════════════════════════ */
function Connectors() {
  return <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
    {MOCK.connectors.map((c,i)=><div key={i} className="card fade-up" style={{padding:14,textAlign:"center",animationDelay:`${i*30}ms`}}>
      <div style={{width:40,height:40,borderRadius:10,margin:"0 auto 8px",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:12,color:"#fff",
        background:c.connected?"linear-gradient(135deg,#00B89F,#0284C7)":"#e2e8f0"}}>{c.icon}</div>
      <p style={{fontSize:12,fontWeight:600,color:"#1a1a2e"}}>{c.name}</p>
      <p style={{fontSize:10,color:c.connected?"#10B981":"#94a3b8",marginTop:2}}>{c.connected?`${c.docs} docs synced`:"Not connected"}</p>
      <button className="btn" style={{marginTop:8,fontSize:10,padding:"4px 12px",width:"100%",background:c.connected?"transparent":"#00B89F11",color:c.connected?"#64748b":"#00B89F",border:`1px solid ${c.connected?"#e2e8f0":"#00B89F44"}`}}>
        {c.connected?"Settings":"Connect"}
      </button>
    </div>)}
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   REVIEW
   ═══════════════════════════════════════════════════════════════════════════ */
function Review({data,toast}) {
  const [sel,setSel]=useState(0);
  const doc=data[sel]||data[0];
  if(!doc) return <p style={{color:"#94a3b8",textAlign:"center",marginTop:60}}>No documents pending review</p>;
  const fields=[{name:"vendor_name",value:doc.vendor,conf:.97},{name:"invoice_number",value:"INV-2024-847",conf:.95},{name:"total_amount",value:`$${doc.amount||0}`,conf:doc.confidence},{name:"invoice_date",value:doc.date,conf:.99},{name:"po_reference",value:"PO-3391",conf:.88},{name:"payment_terms",value:"Net 30",conf:.92}];

  return <div style={{display:"grid",gridTemplateColumns:"240px 1fr 280px",gap:0,height:"calc(100vh - 120px)",margin:"-24px",border:"1px solid #e8e8ee",borderRadius:0}}>
    <div style={{borderRight:"1px solid #e8e8ee",background:"#fff",overflowY:"auto"}}>
      <div style={{padding:"12px 14px",borderBottom:"1px solid #f0f0f5"}}><p style={{fontSize:12,fontWeight:600,color:"#1a1a2e"}}>{data.length} pending review</p></div>
      {data.map((d,i)=><div key={i} onClick={()=>setSel(i)} style={{padding:"10px 14px",borderBottom:"1px solid #f8f8fb",cursor:"pointer",background:sel===i?"#f0fdfb":"transparent"}}>
        <p style={{fontSize:12,fontWeight:500,color:"#1a1a2e",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.filename}</p>
        <p style={{fontSize:10,color:"#94a3b8",marginTop:2}}>{d.type.replace("_"," ")} · {(d.confidence*100).toFixed(0)}%</p>
      </div>)}
    </div>
    <div style={{background:"#f4f5f7",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
      <div style={{width:"70%",height:"85%",background:"#fff",borderRadius:8,boxShadow:"0 2px 12px rgba(0,0,0,.08)",display:"flex",alignItems:"center",justifyContent:"center",border:"1px solid #e8e8ee"}}>
        <div style={{textAlign:"center",color:"#c0c8d8"}}><SvgIcon d={PAGE_ICONS.documents} size={48} color="#d0d8e8"/><p style={{marginTop:8,fontSize:13}}>PDF Preview</p><p style={{fontSize:11,marginTop:2}}>{doc.filename}</p></div>
      </div>
    </div>
    <div style={{borderLeft:"1px solid #e8e8ee",background:"#fff",overflowY:"auto",padding:16}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
        <h3 style={{fontSize:13,fontWeight:600}}>Extracted Fields</h3>
        <span className="badge" style={{background:doc.confidence>=.9?"#ecfdf5":"#fffbeb",color:doc.confidence>=.9?"#059669":"#d97706"}}>{(doc.confidence*100).toFixed(0)}%</span>
      </div>
      {fields.map((f,i)=><div key={i} style={{marginBottom:10,animationDelay:`${i*40}ms`}} className="fade-up">
        <label style={{fontSize:10,fontWeight:600,color:"#94a3b8",textTransform:"uppercase",letterSpacing:.5,display:"flex",justifyContent:"space-between"}}>
          {f.name.replace("_"," ")}<span style={{color:f.conf>=.95?"#10B981":f.conf>=.85?"#f59e0b":"#ef4444"}}>{(f.conf*100).toFixed(0)}%</span>
        </label>
        <input className="inp" defaultValue={f.value} style={{marginTop:3,fontSize:12,background:f.conf<.85?"#fffbeb":"#fff"}}/>
      </div>)}
      <div style={{display:"flex",gap:8,marginTop:16}}>
        <button className="btn btn-primary" style={{flex:1}} onClick={()=>{toast("Document approved");setSel(s=>Math.min(s+1,data.length-1))}}>Approve</button>
        <button className="btn btn-ghost" style={{flex:1}} onClick={()=>toast("Document rejected","warning")}>Reject</button>
      </div>
      <p style={{fontSize:10,color:"#c0c8d8",marginTop:12,textAlign:"center"}}>j/k navigate · a approve · r reject · e edit</p>
    </div>
  </div>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   SETTINGS
   ═══════════════════════════════════════════════════════════════════════════ */
function Settings() {
  const items=[
    {title:"Default OCR",desc:"GLM-OCR — #1 OmniDocBench (94.62%) — Apache-2.0",action:"Change"},
    {title:"LLM Gateway",desc:"LiteLLM → Claude / GPT-4o / Ollama (MIT)",action:"Configure"},
    {title:"Vector Store",desc:"pgvector — PostgreSQL native embeddings",action:"Change"},
    {title:"Quality Monitor",desc:"Evidently AI — continuous drift detection (Apache-2.0)",action:"Configure"},
    {title:"SSO / OIDC",desc:"Not configured — JWT only",action:"Setup"},
    {title:"Data Residency",desc:"LOCAL — all processing on your infrastructure",action:"Review"},
    {title:"Audit Trail",desc:"PostgreSQL-persisted — SOC2/HIPAA compliant",action:"Export"},
    {title:"License Governance",desc:"GPL/Commercial providers blocked by default",action:"Review"},
  ];
  return <div style={{maxWidth:700}}>
    {items.map((s,i)=><div key={i} className="card fade-up" style={{padding:16,marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center",animationDelay:`${i*40}ms`}}>
      <div><p style={{fontSize:13,fontWeight:600,color:"#1a1a2e"}}>{s.title}</p><p style={{fontSize:12,color:"#94a3b8",marginTop:2}}>{s.desc}</p></div>
      <button className="btn btn-ghost" style={{fontSize:11,flexShrink:0}}>{s.action}</button>
    </div>)}
  </div>;
}
