/* Student record PDF: page 1 = program cover sheet (filled in), page 2 = stats, then one page per
   skill attempt in the NREMT sheet layout. Uses jsPDF + autoTable (vendor/). Letter size, points. */
(function(){
const W = 612, H = 792, M = 40;
const SITE = "Orange Coast College", LOCATION = "Costa Mesa, CA";

function clean(s){
  return String(s==null?"":s).replace(/[–—−]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"')
    .replace(/…/g,"...").replace(/[•·]/g,"·").replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ]/g,"");
}
function fmtDate(iso){ return iso ? new Date(iso).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}) : ""; }
function fmtTimeOfDay(iso){ return iso ? new Date(iso).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}) : ""; }
function dur(ms){ if(ms==null) return ""; const t=Math.max(0,Math.floor(ms/1000)); return Math.floor(t/60)+":"+String(t%60).padStart(2,"0"); }

/* Label + value written on an underline, like a paper form. Returns the x where the line ends. */
function field(doc, label, value, x, y, lineW){
  doc.setFont("helvetica","normal"); doc.setFontSize(10.5); doc.setTextColor(0);
  doc.text(label, x, y);
  const lx = x + doc.getTextWidth(label) + 4;
  doc.setLineWidth(0.6); doc.line(lx, y+2, lx+lineW, y+2);
  if(value){ doc.setFont("helvetica","bold"); doc.setTextColor(20,40,120); doc.text(clean(value), lx+4, y-1); doc.setTextColor(0); doc.setFont("helvetica","normal"); }
  return lx + lineW;
}
function box(doc, cx, cy, s, ticked){
  doc.setDrawColor(0); doc.setLineWidth(0.6); doc.rect(cx - s/2, cy - s/2, s, s);
  if(ticked){ doc.setDrawColor(20,40,120); doc.setLineWidth(1.4);
    doc.line(cx - s/2 + 1.5, cy - s/2 + 1.5, cx + s/2 - 1.5, cy + s/2 - 1.5); doc.line(cx + s/2 - 1.5, cy - s/2 + 1.5, cx - s/2 + 1.5, cy + s/2 - 1.5);
    doc.setDrawColor(0); doc.setLineWidth(0.6); }
}

/* ---------- page 1: cover sheet ---------- */
function coverPage(doc, o){
  const st = o.student;
  let x = field(doc, "Last Name:", st.last, M, 72, 150);
  x = field(doc, "First Name:", st.first, x + 14, 72, 140);
  field(doc, "Middle Initial:", (st.mi||"").replace(/\./g,""), x + 14, 72, W - M - (x + 14) - doc.getTextWidth("Middle Initial:") - 4);
  field(doc, "Examination Site:", SITE, M, 104, W - 2*M - 90);
  field(doc, "Location:", LOCATION, M, 136, W - 2*M - 50);

  doc.setFont("helvetica","bold"); doc.setFontSize(26); doc.text("EMT Skills", M + 30, 210);

  const body = [];
  const meta = [];   // per body row: {kind:"skill", rec} | {kind:"label"} | {kind:"total"}
  const addSkill = (k, indent) => {
    const r = o.records[k.id] || {list:[]};
    const used = o.activeIds.includes(k.id) || r.list.length;
    const row = [(indent?"    ":"") + clean(k.name)];
    for(let i=0;i<3;i++){ const a = r.list[i]; row.push("", "", a ? o.initials(a) : ""); }
    const passA = r.list.find(a=>a.result==="P");
    row.push(passA && passA.score!=null ? num(finalScore(passA.score, passA.no)) : "", String(o.possible(k.id)));
    body.push(row); meta.push({kind:"skill", r, used});
  };
  o.core.forEach(k=>addSkill(k, false));
  body.push([{content:"Random Skills:", colSpan:12, styles:{fontStyle:"bold"}}]); meta.push({kind:"label"});
  o.pool.forEach(k=>addSkill(k, true));
  const totPossible = o.activeIds.reduce((n,id)=>n+o.possible(id),0);
  const totPass = o.activeIds.reduce((n,id)=>{ const r=o.records[id]; const p = r && r.list.find(a=>a.result==="P"); return n + (p && p.score!=null ? finalScore(p.score, p.no) : 0); }, 0);
  const allPassed = o.activeIds.every(id=>{ const r=o.records[id]; return r && r.list.some(a=>a.result==="P"); });
  body.push([{content:"", colSpan:10, styles:{lineWidth:0}}, allPassed && totPass ? num(totPass) : "", String(totPossible)]); meta.push({kind:"total"});

  const head = [[
    {content:"", rowSpan:2, styles:{lineWidth:0}},
    {content:"Results of 1st Attempt", colSpan:3}, {content:"Results of 2nd Attempt", colSpan:3}, {content:"Results of 3rd Attempt", colSpan:3},
    {content:"Points Total at Pass", rowSpan:2}, {content:"Total Possible Points", rowSpan:2}
  ], ["Pass","Fail","Init","Pass","Fail","Init","Pass","Fail","Init"]];
  const cw = 26;
  doc.autoTable({
    startY: 228, head, body, theme:"grid", margin:{left:M, right:M},
    styles:{font:"helvetica", fontSize:8, cellPadding:{top:3.2,bottom:3.2,left:3,right:3}, lineColor:0, lineWidth:0.6, textColor:0, valign:"middle"},
    headStyles:{fillColor:false, textColor:0, fontStyle:"bold", halign:"center", fontSize:7.5},
    columnStyles:{0:{cellWidth:"auto", fontStyle:"bold"}, 1:{cellWidth:cw,halign:"center"},2:{cellWidth:cw,halign:"center"},3:{cellWidth:cw,halign:"center"},4:{cellWidth:cw,halign:"center"},5:{cellWidth:cw,halign:"center"},6:{cellWidth:cw,halign:"center"},7:{cellWidth:cw,halign:"center"},8:{cellWidth:cw,halign:"center"},9:{cellWidth:cw,halign:"center"},10:{cellWidth:44,halign:"center"},11:{cellWidth:44,halign:"center"}},
    didParseCell: d => {
      if(d.section!=="body") return;
      const m = meta[d.row.index];
      if(m.kind==="skill" && !m.used) d.cell.styles.textColor = 150;
      if(m.kind==="skill" && d.column.index>=1 && d.column.index<=9 && d.column.index%3===0) d.cell.styles.textColor = [20,40,120];
      if(m.kind==="skill" && d.column.index===10) { d.cell.styles.textColor = [20,40,120]; d.cell.styles.fontStyle = "bold"; }
      if(m.kind==="total" && d.column.index===10){ d.cell.styles.textColor = [20,40,120]; d.cell.styles.fontStyle = "bold"; }
    },
    didDrawCell: d => {
      if(d.section!=="body") return;
      const m = meta[d.row.index]; if(m.kind!=="skill") return;
      const c = d.column.index; if(c<1 || c>9 || c%3===0) return;
      const att = Math.floor((c-1)/3), isPass = (c-1)%3===0;
      const a = m.r.list[att];
      box(doc, d.cell.x + d.cell.width/2, d.cell.y + d.cell.height/2, 7.5, !!a && (isPass ? a.result==="P" : a.result!=="P"));
    }
  });
  const tot = totalOf(o);
  let y = doc.lastAutoTable.finalY + 26;
  doc.setFont("helvetica","bold"); doc.setFontSize(12); doc.setTextColor(0);
  doc.text(`Total score: `, M, y);
  let tx = M + doc.getTextWidth("Total score: ");
  doc.setTextColor(20,40,120); doc.text(tot.passed ? `${tot.scaled} / ${TOTAL_SCALE}` : "-", tx, y);
  doc.setFont("helvetica","normal"); doc.setFontSize(9); doc.setTextColor(90);
  doc.text(clean(`${tot.raw} of ${tot.max} points after retest penalties, scaled to ${TOTAL_SCALE}.` + (tot.missing ? ` ${tot.missing} passed skill${tot.missing===1?"":"s"} without a skill sheet ${tot.missing===1?"is":"are"} not counted.` : "") + (tot.passed < o.activeIds.length ? ` ${o.activeIds.length - tot.passed} skill${o.activeIds.length - tot.passed===1?"":"s"} not passed.` : "")), M, y + 13);
  doc.setTextColor(0);
  y += 50;
  field(doc, "Signature of Program Director:", "", M, y, W - 2*M - 160);
  doc.setFont("helvetica","normal"); doc.setFontSize(10.5); doc.text("Comments:", M, y + 36);
}

/* ---------- page 2: stats ---------- */
function statsPage(doc, o){
  const st = o.student;
  doc.setFont("helvetica","bold"); doc.setFontSize(16); doc.text(clean(o.name), M, 60);
  doc.setFont("helvetica","normal"); doc.setFontSize(10); doc.setTextColor(70);
  doc.text(clean(`${o.semester} · ${o.lab} · ${SITE}`), M, 76);
  doc.setTextColor(0);
  const act = o.skills.filter(k=>o.activeIds.includes(k.id) || (o.records[k.id]||{list:[]}).list.length);
  const all = act.flatMap(k=>(o.records[k.id]||{list:[]}).list);
  const passed = act.filter(k=>(o.records[k.id]||{list:[]}).list.some(a=>a.result==="P")).length;
  const firstPass = act.filter(k=>{ const l=(o.records[k.id]||{list:[]}).list; return l[0] && l[0].result==="P"; }).length;
  const locked = act.filter(k=>{ const l=(o.records[k.id]||{list:[]}).list; return !l.some(a=>a.result==="P") && l.length>=3; }).length;
  const tot = totalOf(o);
  const tiles = [["Total score", tot.passed ? `${tot.scaled} / ${TOTAL_SCALE}${tot.missing? "*" : ""}` : "-"], ["Skills passed", `${passed} of ${o.activeIds.length}`], ["Passed on 1st attempt", String(firstPass)], ["Total attempts", String(all.length)], ["Failed all 3", String(locked)]];
  const tw = (W - 2*M - 4*10)/5;
  tiles.forEach(([l,v],i)=>{ const x = M + i*(tw+10);
    doc.setDrawColor(200); doc.setLineWidth(0.8); doc.roundedRect(x, 92, tw, 50, 4, 4);
    doc.setFontSize(8.5); doc.setTextColor(90); doc.text(l, x+10, 108);
    doc.setFontSize(17); doc.setFont("helvetica","bold"); doc.setTextColor(0); doc.text(v, x+10, 132); doc.setFont("helvetica","normal"); });

  const body = [];
  for(const k of o.skills){
    const r = o.records[k.id] || {list:[]};
    const used = o.activeIds.includes(k.id) || r.list.length;
    if(!used) continue;
    if(!r.list.length){ body.push([clean(k.short||k.name), {content:"Not tested", colSpan:8, styles:{textColor:120, fontStyle:"italic"}}]); continue; }
    r.list.forEach((a,i)=>{
      const crit = a.critCount ? `${a.critCount} critical` : "";
      body.push([i===0 ? {content:clean(k.short||k.name), rowSpan:r.list.length, styles:{fontStyle:"bold", valign:"top"}} : null,
        String(i+1), a.result==="P"?"PASS":"FAIL", clean(a.examiner), fmtDate(a.at), a.score!=null ? `${a.score}/${o.possible(k.id)}` : "-", a.result==="P" && a.score!=null ? num(finalScore(a.score, a.no)) + (a.no>1 ? ` (-${num((1-factor(a.no))*100)}%)` : "") : "", a.activeMs!=null ? dur(a.activeMs) : "-", [crit, a.missed!=null ? `${a.missed} missed` : ""].filter(Boolean).join(", ") || (a.sheet? "" : "No sheet")].filter(c=>c!==null));
    });
  }
  doc.autoTable({
    startY: 162, head:[["Skill","Try","Result","Examiner","Date","Score","Final score","Test time","Notes"]], body, theme:"grid", margin:{left:M,right:M},
    styles:{font:"helvetica", fontSize:9, cellPadding:4, lineColor:200, lineWidth:0.5, textColor:20},
    headStyles:{fillColor:[240,242,246], textColor:20, fontStyle:"bold"},
    columnStyles:{1:{halign:"center", cellWidth:28}, 2:{fontStyle:"bold", cellWidth:44}, 5:{halign:"center"}, 6:{halign:"center", fontStyle:"bold"}, 7:{halign:"center"}},
    didParseCell: d => { if(d.section==="body" && d.column.index===2){ if(d.cell.raw==="PASS") d.cell.styles.textColor=[19,115,51]; if(d.cell.raw==="FAIL") d.cell.styles.textColor=[179,38,30]; } }
  });
  doc.setFontSize(8); doc.setTextColor(120);
  doc.text(doc.splitTextToSize(clean(`Final score = score after the retest penalty (10% per retest, compounding: 2nd attempt x0.9, 3rd x0.81), rounded up to a whole number. Total score = all passed skills' final scores, scaled to 140 points and rounded up${tot.missing? " (* some passed skills have no sheet yet and are not counted)" : ""}. Each skill's sheet follows, attempts side by side. Exported ${new Date().toLocaleString()}.`), W - 2*M), M, H - 38);
  doc.setTextColor(0);
}

/* ---------- one page per skill: NREMT sheet with every attempt side by side ---------- */
const ORD = ["1st", "2nd", "3rd", "4th", "5th"];
const TOTAL_SCALE = 140;
/* Total: each passed skill's final score (after the retest penalty) added up, scaled to 140, rounded up. */
function totalOf(o){
  let raw = 0, max = 0, missing = 0, passed = 0;
  for(const id of o.activeIds){
    max += o.possible(id);
    const r = o.records[id], p = r && r.list.find(a=>a.result==="P");
    if(p){ passed++; if(p.score==null) missing++; else raw += finalScore(p.score, p.no); }
  }
  return {raw, max, missing, passed, scaled: max ? Math.max(0, Math.ceil(raw * TOTAL_SCALE / max - 1e-9)) : 0};
}
/* Retest penalty: 10% off the score for each retest, compounding (2nd x0.9, 3rd x0.81). */
const PENALTY = 0.10;
function factor(no){ return Math.pow(1 - PENALTY, Math.max(0, no - 1)); }
function finalScore(score, no){ return score==null ? null : Math.ceil(score * factor(no) - 1e-9); }   // whole points, always rounded up (student's favor); the tiny offset stops float noise turning 81.00000001 into 82
function num(x){ return x==null ? "" : (Math.round(x*10)/10).toString(); }
function penaltyTxt(no){ return no<=1 ? "-" : `-${num((1 - factor(no)) * 100)}%`; }
/* Text that may be shortened so a skill always fits on one page. */
function cut(t, max){ t = clean(t); return max==null || t.length<=max ? t : (max<=0 ? "" : t.slice(0, max).replace(/\s+\S*$/, "") + "... (full text in the tracker)"); }
const RED = [179,38,30], GREEN = [19,115,51];
function multiBody(sheet, atts, lim){
  const K = window.SheetKit, rows = [], n = atts.length;
  const mk = a => (a.sheet && a.sheet.marks) || {};
  sheet.rows.forEach((r,i)=>{
    if(r.h){ rows.push({kind:"h", cells:[{content:clean(r.h.toUpperCase()), colSpan:2+n}]}); return; }
    if(r.note){ rows.push({kind:"note", cells:[{content:"NOTE: "+clean(r.note), colSpan:2+n}]}); return; }
    let t = clean(r.t);
    if(r.subs){
      if(n===1) t += "\n" + r.subs.map((x,j)=>`${mk(atts[0])["r"+i+"."+j]?"[X]":"[  ]"} ${clean(x)}`).join("    ");
      else {   // several attempts: list only what was missed, and on which attempt
        const missed = r.subs.map((x,j)=>{ const who = atts.filter(a=>a.sheet && !mk(a)["r"+i+"."+j]).map(a=>ORD[a.no-1]); return who.length ? `${clean(x)} (${who.join(", ")})` : null; }).filter(Boolean);
        if(missed.length) t += "\nMissed: " + missed.join("; ");
      }
    }
    if(r.choose) t += "\n" + atts.map(a=>{ const m = mk(a), picked = r.opts.filter(op=>m["r"+i+"."+op]).map(clean);
        return (n>1? ORD[a.no-1]+": " : "") + (a.sheet? (picked.join(", ") || "none") : "n/a"); }).join("\n");
    if(lim.notes!==0) for(const a of atts){ const nt = a.sheet && (a.sheet.itemNotes||{})[i]; if(nt) t += `\nNote${n>1? " ("+ORD[a.no-1]+")" : ""}: ${cut(nt, lim.notes)}`; }
    const cells = [t, String(K.rowMax(r))], miss = [];
    atts.forEach((a,c)=>{
      if(!a.sheet){ cells.push("-"); return; }
      const sc = K.rowScore(r,i,mk(a));
      cells.push(String(sc));
      if(sc < K.rowMax(r)) miss.push(c);
    });
    rows.push({kind:"step", miss, cells});
  });
  rows.push({kind:"total", cells:[{content:"TOTAL", styles:{halign:"right"}}, String(K.sheetTotal(sheet)), ...atts.map(a=>a.sheet? String(K.sheetScore(sheet, mk(a))) : "-")]});
  if(atts.some(a=>a.no>1)){
    rows.push({kind:"pen", cells:[{content:"Retest penalty (10% per retest, compounding)", styles:{halign:"right"}}, "", ...atts.map(a=>penaltyTxt(a.no))]});
    rows.push({kind:"final", cells:[{content:"FINAL SCORE", styles:{halign:"right"}}, "", ...atts.map(a=>a.sheet? num(finalScore(K.sheetScore(sheet, mk(a)), a.no)) : "-")]});
  }
  return rows;
}
function drawMulti(doc, sheet, atts, o, fs, lim){
  lim = lim || {};
  const pd = lim.pad || 1;   // extra row padding, used to fill the page when the type is already as big as allowed
  const s = fs/8, n = atts.length;
  let y = M - 8;
  doc.setFont("helvetica","bold"); doc.setFontSize(7*s+1); doc.setTextColor(0);
  doc.text("National Registry of Emergency Medical Technicians - Emergency Medical Technician Psychomotor Examination", W/2, y, {align:"center"});
  y += 14*s+2; doc.setFontSize(11*s+2); doc.text(clean(sheet.title).toUpperCase(), W/2, y, {align:"center"});
  y += 7*s+4;
  doc.setFont("helvetica","normal"); doc.setFontSize(fs+1);
  doc.text(`Candidate: ${clean(o.name)}`, M, y);
  y += 4;

  // who / when / how long for each attempt
  const head = ["Attempt", "Date", "Examiner", "Started", "Ended", "Test time"].concat(sheet.scenario ? ["Scenario"] : []).concat(["Result"]);
  const body = atts.map(a=>{
    const sh = a.sheet;
    if(!sh) return [ORD[a.no-1], fmtDate(a.at), clean(a.examiner), {content:"No digital sheet (result recorded by the lead instructor)", colSpan: sheet.scenario ? 4 : 3, styles:{fontStyle:"italic", textColor:90}}, a.result==="P"?"PASS":"FAIL"];
    const pz = (sh.pauses||[]).length ? ` (paused ${sh.pauses.length}x${sh.pauses.filter(p=>p.why).length? ": "+clean(sh.pauses.filter(p=>p.why).map(p=>p.why).join("; ")) : ""})` : "";
    return [ORD[a.no-1], fmtDate(sh.startedAt || a.at), clean(a.examiner) + (a.assistant? `\nAssistant: ${clean(a.assistant)}` : ""), fmtTimeOfDay(sh.startedAt), fmtTimeOfDay(sh.endedAt), (sh.activeMs!=null ? dur(sh.activeMs) : "") + pz]
      .concat(sheet.scenario ? [clean(sh.scenario||"")] : []).concat([a.result==="P"?"PASS":"FAIL"]);
  });
  doc.autoTable({ startY: y, head:[head], body, theme:"grid", margin:{left:M,right:M},
    styles:{font:"helvetica", fontSize:fs-0.5, cellPadding:{top:1.4*s*pd,bottom:1.4*s*pd,left:3,right:3}, lineColor:150, lineWidth:0.4, textColor:0, valign:"middle"},
    headStyles:{fillColor:[240,240,240], textColor:0, fontStyle:"bold", fontSize:fs-1},
    columnStyles:{0:{cellWidth:Math.max(38, fs*5.6), fontStyle:"bold"}},
    didParseCell: d => { if(d.section==="body" && (d.cell.raw==="PASS" || d.cell.raw==="FAIL")){ d.cell.styles.fontStyle="bold"; d.cell.styles.textColor = d.cell.raw==="PASS" ? GREEN : RED; } } });
  y = doc.lastAutoTable.finalY + 5;

  // the sheet: Possible Points + one Points Awarded column per attempt
  const rows = multiBody(sheet, atts, lim);
  // narrow score columns so the step text and notes get the width
  const awW = n===1 ? Math.max(30, fs*4.2) : Math.max(22, fs*3.2);
  const tight = {top:1.5*s*pd, bottom:1.5*s*pd, left:1, right:1};
  const colStyles = {1:{cellWidth:Math.max(36, fs*5.2), halign:"center", cellPadding:tight}};
  atts.forEach((a,c)=>{ colStyles[2+c] = {cellWidth:awW, halign:"center", fontStyle:"bold", cellPadding:tight}; });
  const headRows = n===1 ? [["", "Possible Points", "Points Awarded"]]
    : [[{content:"", rowSpan:2}, {content:"Possible Points", rowSpan:2}, {content:"Points Awarded", colSpan:n}], atts.map(a=>ORD[a.no-1])];
  if(n===1) headRows[0][1] = "Possible"; if(n===1) headRows[0][2] = "Awarded";
  doc.autoTable({ startY: y, head: headRows, body: rows.map(r=>r.cells), theme:"grid", margin:{left:M,right:M},
    styles:{font:"helvetica", fontSize:fs, cellPadding:{top:1.5*s*pd,bottom:1.5*s*pd,left:4,right:4}, lineColor:0, lineWidth:0.5, textColor:0, valign:"middle"},
    headStyles:{fillColor:false, textColor:0, fontStyle:"bold", halign:"center", valign:"middle", fontSize:fs-0.5},
    columnStyles: colStyles,
    didParseCell: d => { if(d.section!=="body") return; const r = rows[d.row.index], k = r.kind;
      if(k==="h"){ d.cell.styles.fillColor=[232,232,232]; d.cell.styles.fontStyle="bold"; }
      if(k==="note"){ d.cell.styles.fontStyle="italic"; d.cell.styles.fontSize=fs-0.5; }
      if(k==="total" || k==="final") d.cell.styles.fontStyle="bold";
      if(k==="pen"){ d.cell.styles.fontStyle="italic"; if(d.column.index>=2){ d.cell.styles.fontSize = fs-1; if(d.cell.raw!=="-") d.cell.styles.textColor = RED; } }
      if(k==="final"){ d.cell.styles.fillColor=[238,244,255]; }
      if(k==="step" && d.column.index>=2 && r.miss.includes(d.column.index-2)) d.cell.styles.textColor = RED; } });
  y = doc.lastAutoTable.finalY + 6;

  // critical criteria with a column per attempt
  let critBody = sheet.critical.map((c,i)=>[clean(c), ...atts.map(a=> a.sheet ? ((a.sheet.critical||[]).includes(i) ? "X" : "") : "-")]);
  if(lim.critMarkedOnly){ const marked = critBody.filter(r=>r.slice(1).includes("X")); critBody = marked.concat([[{content:`${sheet.critical.length - marked.length} other critical criteria: none marked on any attempt`, styles:{fontStyle:"italic", textColor:90}}, ...atts.map(()=>"")]]); }
  const critCols = {}; atts.forEach((a,c)=>{ critCols[1+c] = {cellWidth:awW, halign:"center", fontStyle:"bold", textColor:RED}; });
  doc.autoTable({ startY: y, head:[["CRITICAL CRITERIA", ...atts.map(a=>ORD[a.no-1])]], body: critBody, theme:"grid", margin:{left:M,right:M},
    styles:{font:"helvetica", fontSize:fs-0.5, cellPadding:{top:0.9*s*pd,bottom:0.9*s*pd,left:4,right:4}, lineColor:180, lineWidth:0.3, textColor:0},
    headStyles:{fontStyle:"bold", fontSize:fs, fillColor:false, textColor:0, lineColor:180},
    columnStyles: critCols,
    didParseCell: d => { if(d.section==="body" && d.column.index===0 && critBody[d.row.index].slice(1).includes("X")){ d.cell.styles.fontStyle="bold"; d.cell.styles.textColor=RED; } } });
  y = doc.lastAutoTable.finalY + 5;

  // rationale + examiner notes, kept apart for each attempt
  const boxes = atts.map(a=>{
    const sh = a.sheet, label = `${ORD[a.no-1]} attempt · ${a.result==="P"?"PASS":"FAIL"}${a.examiner? "\n"+clean(a.examiner) : ""}`;
    if(!sh) return [label, "No digital sheet for this attempt."];
    const parts = [];
    if((sh.critical||[]).length) parts.push("Rationale for critical criteria: " + (sh.criticalNotes ? cut(sh.criticalNotes, lim.boxes) : "(none written)"));
    parts.push("Examiner notes: " + (sh.notes ? cut(sh.notes, lim.boxes) || "(shortened, see the tracker)" : "(none)"));
    return [label, parts.join("\n")];
  });
  doc.autoTable({ startY: y, body: boxes.map(([l,v],c)=>[{content:l, styles:{fontStyle:"bold", textColor: atts[c].result==="P"? GREEN : RED}}, v]), theme:"grid", margin:{left:M,right:M},
    styles:{font:"helvetica", fontSize:fs-0.5, cellPadding:2.6*s, lineColor:0, lineWidth:0.5, textColor:0, minCellHeight:16*s, valign:"top"},
    columnStyles:{0:{cellWidth:110}} });
  y = doc.lastAutoTable.finalY + 11*s + 2;

  // results line
  doc.setFont("helvetica","bold"); doc.setFontSize(fs+2.5);
  let x = M; doc.setTextColor(0); doc.text("Results:", x, y); x += doc.getTextWidth("Results: ") + 2;
  for(const a of atts){ const t = `${ORD[a.no-1]} ${a.result==="P"?"PASS":"FAIL"}`; doc.setTextColor(...(a.result==="P"? GREEN : RED)); doc.text(t, x, y); x += doc.getTextWidth(t) + 14; }
  doc.setTextColor(0); doc.setFont("helvetica","normal");
  doc.setFontSize(6.5); doc.setTextColor(90);
  if(lim.notes!=null || lim.boxes!=null) doc.text("Some notes were shortened to keep this skill on one page; full text is in the tracker.", M, H - 27);
  doc.text(`${sheet.code} · Form content © National Registry of Emergency Medical Technicians, Inc., Columbus, OH. Reproduced for non-commercial educational use.`, M, H - 18);
  doc.setTextColor(0);
  return y;
}
/* Each skill must fit on ONE page and should fill it.
   1. Find the largest type size (5.5 to 10.5 pt) that fits, to a tenth of a point.
   2. If there's still room at the bottom, spread the rows out (more padding) until the page is full.
   3. If even 5.5 pt doesn't fit, shorten long notes step by step, then list only the marked critical criteria. */
const BOTTOM = H - 34;
function fits(sheet, atts, o, fs, lim){
  const { jsPDF } = window.jspdf, t = new jsPDF({unit:"pt", format:"letter"});
  const endY = drawMulti(t, sheet, atts, o, fs, lim);
  return t.getNumberOfPages()===1 && endY <= BOTTOM ? endY : null;
}
function sheetPage(doc, sheet, atts, o){
  let fs = null, lim = {};
  const MIN = 5.5, MAX = 10.5;
  if(fits(sheet, atts, o, MAX, lim)!=null) fs = MAX;
  else if(fits(sheet, atts, o, MIN, lim)!=null){
    let lo = MIN, hi = MAX;                       // lo fits, hi doesn't
    for(let k=0; k<7; k++){ const mid = (lo+hi)/2; if(fits(sheet, atts, o, mid, lim)!=null) lo = mid; else hi = mid; }
    fs = Math.floor(lo*10)/10;
  } else {
    const steps = [{notes:240, boxes:400}, {notes:120, boxes:220}, {notes:60, boxes:120}, {notes:0, boxes:60}, {notes:0, boxes:60, critMarkedOnly:true}, {notes:0, boxes:0, critMarkedOnly:true}];
    lim = steps[steps.length-1];
    for(const st of steps) if(fits(sheet, atts, o, MIN, st)!=null){ lim = st; break; }
    fs = MIN;
    let lo = MIN, hi = MAX;                       // with notes shortened, the type may be able to grow again
    for(let k=0; k<6; k++){ const mid = (lo+hi)/2; if(fits(sheet, atts, o, mid, lim)!=null) lo = mid; else hi = mid; }
    fs = Math.floor(lo*10)/10;
  }
  // fill leftover space with row padding
  const endY = fits(sheet, atts, o, fs, lim);
  if(endY!=null && BOTTOM - endY > 12){
    let lo = 1, hi = 4;
    if(fits(sheet, atts, o, fs, Object.assign({}, lim, {pad:hi}))!=null) lo = hi;
    else for(let k=0; k<6; k++){ const mid = (lo+hi)/2; if(fits(sheet, atts, o, fs, Object.assign({}, lim, {pad:mid}))!=null) lo = mid; else hi = mid; }
    lim = Object.assign({}, lim, {pad: lo});
  }
  doc.addPage();
  const before = doc.getNumberOfPages();
  drawMulti(doc, sheet, atts, o, fs, lim);
  while(doc.getNumberOfPages() > before) doc.deletePage(doc.getNumberOfPages());   // never let a skill spill onto a 2nd page
}

/* o: {student, name, semester, lab, core, pool, skills, activeIds, records:{skillId:{list:[att]}}, possible(id), initials(att)}
   att: {result, at, examiner, no, score, missed, critCount, activeMs, sheet, assistant} */
function buildStudentPdf(o){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({unit:"pt", format:"letter"});
  doc.setProperties({title: clean(o.name) + " - EMT skills record", subject: clean(o.semester)});
  coverPage(doc, o);
  doc.addPage(); statsPage(doc, o);
  for(const k of o.skills){
    const r = o.records[k.id]; if(!r) continue;
    const sheet = window.SKILL_SHEETS[k.id];
    if(sheet && r.list.some(a=>a.sheet)) sheetPage(doc, sheet, r.list, o);   // one sheet per skill, attempts side by side
  }
  return doc.output("arraybuffer");
}
window.RecordPdf = {buildStudentPdf};
})();
