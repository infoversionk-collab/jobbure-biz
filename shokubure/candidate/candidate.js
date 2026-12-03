(()=> {
"use strict";
const cfg=window.CANDIDATE_CONFIG||{},$=id=>document.getElementById(id);
const file=location.pathname.split("/").pop();
const CANDIDATE_TOKEN_KEY="shokubure_candidate_session_token";
let token=localStorage.getItem(CANDIDATE_TOKEN_KEY)||sessionStorage.getItem(CANDIDATE_TOKEN_KEY)||"",activeJob=null,member=null,candidateCurrentCoords=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function status(message,id="status"){if($(id))$(id).textContent=message||""}
async function api(action,payload={},publicCall=false){
  if(!cfg.GAS_URL)throw Error("GAS接続URLが設定されていません。assets/js/config.jsを確認してください。");
  if(!publicCall&&!token)throw Error("この機能には会員ログインが必要です。");
  const body={action,payload};if(token)body.candidateSessionToken=token;
  const response=await fetch(cfg.GAS_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body),cache:"no-store"});
  const result=await response.json();if(!result.ok)throw Error(result.message||"サーバー処理に失敗しました。");return result.data;
}
function signOut(){localStorage.removeItem(CANDIDATE_TOKEN_KEY);sessionStorage.removeItem(CANDIDATE_TOKEN_KEY);token="";location.href="./candidate-login.html"}
function setBusy(button,busy,label){if(!button)return;button.disabled=busy;if(busy){button.dataset.label=button.textContent;button.textContent=label||"処理中…"}else{button.textContent=button.dataset.label||button.textContent}}
function collectRegister(){return{
  name:$("name").value.trim(),phone:$("phone").value.trim(),
  allowScouts:$("allowScouts").checked
}}
function collectProfile(form){
  const d=Object.fromEntries(new FormData(form).entries());
  d.allowScouts=!!form.elements.allowScouts.checked;
  return d;
}
function saveCandidateSession(data){if(!data||!data.token)throw Error("ログイン応答が正しくありません。");token=data.token;localStorage.setItem(CANDIDATE_TOKEN_KEY,token);}
function initLogin(){
  const form=$("registerForm"),loginForm=$("loginForm"),codeArea=$("verificationArea"),send=$("sendCodeButton");
  $("showRegister").onclick=()=>{form.hidden=false;loginForm.hidden=true;status("");};
  $("showLogin").onclick=()=>{form.hidden=true;loginForm.hidden=false;status("");};
  loginForm.addEventListener("submit",async e=>{e.preventDefault();const b=$("loginButton");setBusy(b,true,"ログイン中…");try{const data=await api("candidateLogin",{email:$("loginEmail").value.trim(),password:$("loginPassword").value},true);saveCandidateSession(data);location.href="./candidate-index.html";}catch(err){status(err.message)}finally{setBusy(b,false)}});
  send.addEventListener("click",async()=>{const b=send;setBusy(b,true,"送信中…");try{const p={email:$("registerEmail").value.trim(),password:$("registerPassword").value,name:$("name").value.trim(),phone:$("phone").value.trim()};if($("registerPasswordConfirm").value!==p.password)throw Error("パスワードが一致しません。");const r=await api("candidateRequestRegistrationCode",p,true);codeArea.hidden=false;status(r.message);}catch(err){status(err.message)}finally{setBusy(b,false)}});
  form.addEventListener("submit",async e=>{e.preventDefault();const b=$("registerButton");setBusy(b,true,"登録中…");try{const p={email:$("registerEmail").value.trim(),verificationCode:$("verificationCode").value.trim()};const r=await api("candidateRegister",p,true);saveCandidateSession(r);status(r.message);location.href="./candidate-index.html?tab=profile";}catch(err){status(err.message)}finally{setBusy(b,false)}});
  const q=new URLSearchParams(location.search);if(q.get("mode")==="register")$("showRegister").click();
}

const geoCacheKey="shokubure_geo_cache_v1";
function readGeoCache(){try{return JSON.parse(localStorage.getItem(geoCacheKey)||"{}")}catch(_e){return{}}}
async function geocodeAddress(address){
  const q=String(address||"").trim();if(!q)return null;
  const cache=readGeoCache();const key=q.toLocaleLowerCase();
  if(cache[key]&&Number.isFinite(cache[key].lat)&&Number.isFinite(cache[key].lon))return cache[key];
  try{
    const url="https://photon.komoot.io/api/?limit=1&lang=ja&q="+encodeURIComponent(q);
    const res=await fetch(url,{headers:{Accept:"application/json"}});
    if(!res.ok)return null;
    const data=await res.json(),coords=data.features?.[0]?.geometry?.coordinates;
    if(!coords||!Number.isFinite(coords[0])||!Number.isFinite(coords[1]))return null;
    const point={lat:coords[1],lon:coords[0]};cache[key]=point;
    try{localStorage.setItem(geoCacheKey,JSON.stringify(cache))}catch(_e){}
    return point;
  }catch(_e){return null}
}
function jobCoordinates(j){
  const lat=Number(j.latitude??j.lat??j.jobLat??j.locationLat),lon=Number(j.longitude??j.lng??j.lon??j.jobLng??j.locationLng);
  return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
function distanceKm(a,b){
  const rad=x=>x*Math.PI/180,R=6371,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon);
  const x=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(x));
}
function salaryRange(j){
  const s=String(j.salary??j.salaryDisplay??j.amount??"");
  const nums=(s.match(/[0-9][0-9,]*/g)||[]).map(x=>Number(x.replace(/,/g,""))).filter(x=>Number.isFinite(x)&&x>0);
  if(!nums.length)return null;
  const unit=s.includes("万")?10000:1;
  return {low:Math.min(...nums)*unit,high:Math.max(...nums)*unit};
}
function postedTime(j){
  const v=j.publishedAt||j.createdAt||j.created_at||j.updatedAt||j.updated_at||j.postedAt||"";
  const n=Date.parse(v);return Number.isFinite(n)?n:0;
}
async function sortCandidateJobs(jobs){
  const mode=$("candidate-job-sort")?.value||"newest";
  if(mode==="salaryHigh"||mode==="salaryLow"){
    return [...jobs].sort((a,b)=>{
      const x=salaryRange(a),y=salaryRange(b);
      if(x===null)return 1;if(y===null)return -1;
      return mode==="salaryHigh"?y.high-x.high:x.low-y.low;
    });
  }
  if(mode==="nearest"){
    const origin=candidateCurrentCoords||await geocodeAddress($("candidate-sort-origin")?.value);
    if(!origin){status("距離順にするには希望勤務地を入力するか、現在地を取得してください。","candidate-sort-help");return jobs;}
    const coords=await Promise.all(jobs.map(async j=>jobCoordinates(j)||await geocodeAddress(j.location)));
    return jobs.map((j,i)=>({j:{...j,_distanceKm:coords[i]?distanceKm(origin,coords[i]):null},d:coords[i]?distanceKm(origin,coords[i]):Infinity}))
      .sort((a,b)=>a.d-b.d).map(x=>x.j);
  }
  return [...jobs].sort((a,b)=>postedTime(b)-postedTime(a));
}

async function listJobs(){
  const host=$("jobs");if(!host)return;host.innerHTML='<div class="loading">求人を読み込んでいます…</div>';
  try{
    const jobs=await api("candidatePublicListJobs",{q:$("q")?.value||"",location:$("location")?.value||"",employmentType:$("employmentType")?.value||""},true);
    const category=($("jobCategory")?.value||"").trim().toLocaleLowerCase();
    const minSalary=Number($("salaryMin")?.value||0), maxSalary=Number($("salaryMax")?.value||0);
    let filteredJobs=(Array.isArray(jobs)?jobs:[]).filter(j=>{
      const categoryText=[j.category,j.jobCategory,j.jobType,j.title,j.description].filter(Boolean).join(" ").toLocaleLowerCase();
      if(category&&!categoryText.includes(category))return false;
      if(minSalary||maxSalary){
        const salaryText=String(j.salary||"");
        const nums=(salaryText.match(/[0-9][0-9,]*/g)||[]).map(v=>Number(v.replace(/,/g,""))).filter(Number.isFinite);
        if(!nums.length)return false;
        const low=Math.min(...nums),high=Math.max(...nums);
        if(minSalary&&high<minSalary)return false;
        if(maxSalary&&low>maxSalary)return false;
      }
      return true;
    });
    filteredJobs=await sortCandidateJobs(filteredJobs);
    host.innerHTML=filteredJobs.length?filteredJobs.map(j=>`<article class="job-card">
      <div class="chips"><span class="chip">${esc(j.employmentType||"雇用形態未設定")}</span><span class="chip">${esc(j.location||"勤務地未設定")}</span>${Number.isFinite(j._distanceKm)?`<span class="chip">約${j._distanceKm.toFixed(1)}km</span>`:""}</div>
      <h3>${esc(j.title||"求人")}</h3><div class="job-company">${esc(j.companyName||"掲載企業")}</div>
      <div class="salary">${esc(j.salary||"給与条件は詳細をご確認ください")}</div>
      <p class="job-summary">${esc(String(j.description||"").slice(0,145))}${String(j.description||"").length>145?"…":""}</p>
      <div class="job-actions"><button class="primary" data-detail="${esc(j.id)}">求人詳細を見る</button>${token?`<button class="secondary" data-favorite="${esc(j.id)}">お気に入り</button>`:""}</div>
    </article>`).join(""):'<div class="empty">現在公開中の求人はありません。</div>';
    host.querySelectorAll("[data-detail]").forEach(b=>b.onclick=()=>showDetail(b.dataset.detail));
    host.querySelectorAll("[data-favorite]").forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.favorite));
    status(`${filteredJobs.length}件の求人を表示しています。`,"jobStatus");
  }catch(e){host.innerHTML=`<div class="empty">${esc(e.message)}</div>`}
}

function candidateJobIsBpo(j){
  const business=String(j.businessType||j.category||"").toUpperCase();
  const employment=String(j.employmentType||"").replace(/\s/g,"");
  const jobType=String(j.jobType||"").toUpperCase();
  return business.includes("BPO")||jobType.includes("BPO")||business.includes("業務委託")||employment.includes("業務委託");
}
function candidateJobShouldShowHiringCompany(j){
  if(candidateJobIsBpo(j))return false;
  const business=String(j.businessType||j.category||"").replace(/\s/g,"");
  const employment=String(j.employmentType||"").replace(/\s/g,"");
  return employment.includes("正社員")||
    (business.includes("人材紹介")&&/(パート|アルバイト|派遣社員)/.test(employment));
}
function candidateHiringCompanyName(j){
  return String(j.hiringCompanyName||j.employerName||j.recruitingCompanyName||j.companyName||"").trim();
}
function candidateDownloadFields(j){
  const fields=[
    ["求人名",j.title],["事業区分",j.businessType||j.category],["職種",j.jobType],
    ["雇用形態",j.employmentType],
    ...(candidateJobShouldShowHiringCompany(j)?[["採用企業名",candidateHiringCompanyName(j)||"未登録"]]:[]),
    ["給与・報酬",j.salary||j.salaryDisplay],["勤務地",j.location],["勤務時間",j.hours],
    ["休日",j.holidays],["仕事内容",j.description],["応募条件",j.requirements],
    ["必須スキル",j.mustSkills],["歓迎スキル",j.preferredSkills],["選考",j.interview]
  ];
  return fields.filter(([k,v])=>v!==undefined&&v!==null&&String(v).trim()!=="");
}
function candidateDownloadBase(j){
  return String(j.title||"求人票").replace(/[\\/:*?"<>|]/g,"_").replace(/\s+/g,"_").slice(0,60)||"求人票";
}
function downloadCandidateJob(format){
  const j=activeJob;if(!j){status("求人情報を取得できません。","detailStatus");return;}
  const fields=candidateDownloadFields(j);
  if(format==="txt"){
    const content=["職ブレ｜求人票","【求職者向け】","",...fields.map(([k,v])=>`${k}：${String(v)}`)].join("\r\n");
    const blob=new Blob(["\uFEFF",content],{type:"text/plain;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=`${candidateDownloadBase(j)}_求職者向け_求人票.txt`;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    return;
  }
  const rows=fields.map(([k,v])=>`<section><h2>${esc(k)}</h2><p>${esc(String(v)).replace(/\r?\n/g,"<br>")}</p></section>`).join("");
  const title=esc(j.title||"求人票");
  const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>@page{size:A4;margin:16mm}body{font-family:-apple-system,BlinkMacSystemFont,"Noto Sans JP","Yu Gothic",Meiryo,sans-serif;color:#172033;line-height:1.65;margin:0}header{border-bottom:3px solid #0d9488;padding-bottom:14px;margin-bottom:20px}.brand{font-size:10px;letter-spacing:.16em;color:#0d9488;font-weight:800}h1{font-size:22px;margin:8px 0}.audience{font-size:12px;color:#0f766e;font-weight:700}section{padding:10px 0;border-bottom:1px solid #dbe3ec;break-inside:avoid}h2{font-size:10px;color:#0f766e;margin:0 0 4px}p{font-size:12px;margin:0;white-space:normal;overflow-wrap:anywhere}.toolbar{margin-bottom:18px}@media print{.toolbar{display:none}}</style></head><body><div class="toolbar"><button onclick="window.print()">PDFとして保存／印刷</button></div><header><div class="brand">SHOKUBURE</div><h1>${title}</h1><div class="audience">求職者向け求人票</div></header>${rows}<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350))<\\/script></body></html>`;
  const w=window.open("about:blank","_blank");
  if(!w){status("PDF作成画面がブロックされました。ポップアップを許可してください。","detailStatus");return;}
  w.document.open();w.document.write(html);w.document.close();
}

async function showDetail(id){
  try{
    const j=await api("candidatePublicGetJob",{jobId:id},true);activeJob=j;
    $("jobDetail").innerHTML=`<p class="eyebrow">JOB DETAILS</p><h2>${esc(j.title)}</h2><p class="job-company">${esc(j.companyName||"掲載企業")}　${esc(j.employmentType||"")}　${esc(j.location||"")}</p><p class="salary">${esc(j.salary||"給与条件は詳細をご確認ください")}</p>
    ${[["仕事内容",j.description],["応募条件",j.requirements],["必須スキル",j.mustSkills],["歓迎スキル",j.preferredSkills],["勤務時間",j.hours],["休日",j.holidays],["勤務地",j.location],["選考",j.interview]].map(([h,v])=>`<div class="detail-block"><h3>${h}</h3><p>${esc(v||"詳細は応募後にご確認ください")}</p></div>`).join("")}
    <div class="job-actions"><button class="secondary" id="downloadJobTxt">TXTをダウンロード</button><button class="secondary" id="downloadJobPdf">PDFを保存</button>${token?'<button class="primary" id="applyJob">この求人にエントリー</button><button class="secondary" id="detailFavorite">お気に入り</button>':`<a class="primary" href="./candidate-login.html?jobId=${encodeURIComponent(id)}">会員登録してエントリー</a>`}</div><p id="detailStatus" class="status"></p>`;
    $("jobDialog").showModal();
    $("downloadJobTxt")?.addEventListener("click",()=>downloadCandidateJob("txt"));
    $("downloadJobPdf")?.addEventListener("click",()=>downloadCandidateJob("pdf"));
    $("applyJob")?.addEventListener("click",async()=>{
      try{const r=await api("candidateApplyJob",{jobId:id});status(r.message||"エントリーを受け付けました。","detailStatus");if(r.roomId){$("jobDialog").close();switchPane("messagesPane");await openCandidateDm(r.roomId);}}
      catch(e){status(e.message,"detailStatus");if(/履歴書|職務経歴書|書類/.test(e.message)){ $("jobDialog").close();switchPane("profilePane")}}
    });
    $("detailFavorite")?.addEventListener("click",()=>toggleFavorite(id));
  }catch(e){status(e.message,"jobStatus")}
}
async function toggleFavorite(jobId){try{const r=await api("candidateToggleFavorite",{jobId});status(r.message||"お気に入りを更新しました。");if(!$("favoritesPane").hidden)loadFavorites()}catch(e){status(e.message)}}
async function loadApplications(){try{const rows=await api("candidateListApplications");$("applications").innerHTML=rows.length?rows.map(x=>`<article class="job-card"><h3>${esc(x.jobTitle)}</h3><p>${esc(x.companyName||"")}　<span class="chip">${esc(x.status||"受付")}</span></p><small>${esc(x.createdAt||"")}</small>${x.roomId?`<div class="job-actions"><button class="primary" data-open-room="${esc(x.roomId)}">企業とのメッセージを開く</button></div>`:""}</article>`).join(""):'<div class="empty">エントリー履歴はありません。</div>';$("applications").querySelectorAll("[data-open-room]").forEach(b=>b.onclick=()=>openCandidateDm(b.dataset.openRoom))}catch(e){$("applications").innerHTML=`<p class="status">${esc(e.message)}</p>`}}
async function loadOffers(){try{const rows=await api("candidateListScouts");$("offers").innerHTML=rows.length?rows.map(x=>`<article class="job-card"><h3>${esc(x.companyName||"企業")}｜${esc(x.jobTitle||"オファー")}</h3><p>${esc(x.message||"")}</p><span class="chip">${esc(x.status||"確認待ち")}</span>${x.status==="回答待ち"?`<div class="job-actions"><button class="primary" data-accept="${esc(x.scoutId)}">オファーを承諾</button><button class="secondary" data-decline="${esc(x.scoutId)}">辞退する</button></div>`:""}</article>`).join(""):'<div class="empty">オファー・スカウトはありません。受信設定がONの場合に企業から届きます。</div>';
  $("offers").querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>respondScout(b.dataset.accept,"承諾"));
  $("offers").querySelectorAll("[data-decline]").forEach(b=>b.onclick=()=>respondScout(b.dataset.decline,"辞退"));
 }catch(e){$("offers").innerHTML=`<p class="status">${esc(e.message)}</p>`}}
async function respondScout(scoutId,decision){try{const r=await api("candidateRespondScout",{scoutId,decision});await loadOffers();if(decision==="承諾"&&r.roomId){switchPane("messagesPane");await openCandidateDm(r.roomId);}else status(r.message||"回答を登録しました。")}catch(e){status(e.message)}}
async function loadFavorites(){try{const rows=await api("candidateListFavorites");$("favorites").innerHTML=rows.length?rows.map(x=>`<article class="job-card"><h3>${esc(x.jobTitle)}</h3><button class="primary" data-open="${esc(x.jobId)}">求人詳細</button></article>`).join(""):'<div class="empty">お気に入り求人はありません。</div>'; $("favorites").querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>showDetail(b.dataset.open))}catch(e){$("favorites").innerHTML=`<p class="status">${esc(e.message)}</p>`}}
async function loadProfile(){
  try{
    const p=await api("candidateGetProfile"),f=$("profileForm");
    if($("candidateCurrentEmail"))$("candidateCurrentEmail").value=p.email||member?.email||"";
    const values=Object.assign({},p.basic||{},p.resume||{},p.workHistory||{});
    Object.entries(values).forEach(([k,v])=>{if(f.elements[k])f.elements[k].value=v||""});
    f.elements.email.value=p.email||member?.email||"";
    f.elements.allowScouts.checked=p.scoutOptIn===true||p.scoutOptIn==="公開"||p.allowScouts===true;
  }catch(e){status(e.message,"profileStatus")}
}

function fillImportedFields(kind,data){
  const form=$("profileForm");
  const fields=kind==="resume"
    ? ["name","nameKana","phone","birthDate","gender","postalCode","prefecture","city","address","education","graduation","educationDetail","qualifications","selfPr"]
    : ["summary","experience","workDetails","achievements","skills"];
  fields.forEach(key=>{
    const el=form.elements[key];
    if(el&&data[key]!==undefined&&data[key]!==null&&String(data[key]).trim()!==""){
      el.value=String(data[key]);
      el.dispatchEvent(new Event("input",{bubbles:true}));
    }
  });
}
async function importDocument(kind,input){
  const f=input.files&&input.files[0];if(!f)return;
  const statusId="profileImportStatus",maxBytes=4.5*1024*1024;
  if(f.size>maxBytes){status("ファイル容量は4.5MB以内にしてください。",statusId);input.value="";return;}
  const ext=(f.name.split(".").pop()||"").toLowerCase();
  const mime=f.type||({pdf:"application/pdf",txt:"text/plain",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp"}[ext]||"");
  if(!["application/pdf","text/plain","image/jpeg","image/png","image/webp"].includes(mime)){
    status("PDF・TXT・JPG・PNG・WEBPに対応しています。HEICはJPEGへ変換してください。",statusId);input.value="";return;
  }
  const button=$(kind==="resume"?"importResumeButton":"importWorkHistoryButton");
  setBusy(button,true,"AI読み取り中…");
  status("ファイルを読み取っています。完了まで画面を閉じずにお待ちください。",statusId);
  try{
    const payload={kind,fileName:f.name,mimeType:mime};
    if(mime==="text/plain")payload.text=await f.text();
    else payload.base64=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result||"").split(",").pop());
      reader.onerror=()=>reject(new Error("ファイルを読み込めませんでした。"));
      reader.readAsDataURL(f);
    });
    const result=await api("candidateParseDocument",payload);
    if(!result||!result.parsed)throw Error("読み取り結果を受け取れませんでした。");
    fillImportedFields(kind,result.parsed);
    status("読み取り完了。入力欄に反映しました。内容を確認・修正してから「アカウント情報・書類を保存」を押してください。",statusId);
  }catch(e){status("読み取りに失敗しました："+e.message,statusId)}
  finally{setBusy(button,false);input.value=""}
}

async function saveProfile(e){
  e.preventDefault();const button=$("saveProfile");setBusy(button,true,"保存中…");
  try{
    const data=collectProfile(e.currentTarget);
    const required=["name","phone","birthDate","address","education","graduation","educationDetail","qualifications","selfPr","summary","experience","workDetails","achievements","skills"];
    const missing=required.filter(k=>!String(data[k]||"").trim());
    if(missing.length)throw Error("履歴書・職務経歴書の必須項目をすべて入力してください。");
    const result=await api("candidateSaveProfile",data);
    status(result.message||"プロフィール・応募書類を保存しました。","profileStatus");
  }catch(e){status(e.message,"profileStatus")}finally{setBusy(button,false)}
}
let activeDmRoomId="";
function formatDmTime(v){if(!v)return"";const d=new Date(v);return Number.isNaN(d.getTime())?String(v):d.toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});}
async function loadCandidateDmRooms(){
  const host=$("candidateDmRooms");if(!host)return;host.innerHTML='<div class="loading">トークを読み込んでいます…</div>';
  try{
    const rows=await api("candidateListDmRooms");
    host.innerHTML=rows.length?rows.map(x=>`<button type="button" class="candidate-room ${x.roomId===activeDmRoomId?"active":""}" data-room-id="${esc(x.roomId)}"><strong>${esc(x.companyName||"企業")}</strong><span>${esc(x.jobTitle||"求人")}</span><small>${esc(x.lastMessage||x.reason||"メッセージルーム")}</small>${Number(x.unread||0)>0?`<b class="unread-count">${Number(x.unread)}</b>`:""}</button>`).join(""):'<div class="empty">メッセージルームはありません。求人へのエントリー、または企業オファーの承諾後にトークが開通します。</div>';
    host.querySelectorAll("[data-room-id]").forEach(b=>b.onclick=()=>openCandidateDm(b.dataset.roomId));
  }catch(e){host.innerHTML=`<div class="status">${esc(e.message)}</div>`}
}
async function openCandidateDm(roomId){
  activeDmRoomId=String(roomId||"");if(!activeDmRoomId)return;
  $("candidateDmMessages").innerHTML='<div class="loading">メッセージを読み込んでいます…</div>';
  $("candidateDmText").disabled=false;$("candidateDmSendButton").disabled=false;
  try{
    const [rooms,rows]=await Promise.all([api("candidateListDmRooms"),api("candidateGetDmMessages",{roomId:activeDmRoomId})]);
    const room=rooms.find(x=>String(x.roomId)===activeDmRoomId);
    $("candidateDmTitle").textContent=room?`${room.companyName||"企業"}｜${room.jobTitle||"求人"}`:"メッセージ";
    $("candidateDmMessages").innerHTML=rows.length?rows.map(m=>`<article class="candidate-bubble ${String(m.senderRole)==="求職者"?"mine":""}"><small>${esc(m.senderName||m.senderRole||"")} ・ ${esc(formatDmTime(m.sentAt))}</small><p>${esc(m.body||"")}</p></article>`).join(""):'<div class="empty">メッセージはまだありません。最初のメッセージを送信できます。</div>';
    $("candidateDmMessages").scrollTop=$("candidateDmMessages").scrollHeight;
    await api("candidateMarkDmRead",{roomId:activeDmRoomId});
    $("candidateDmRooms").querySelectorAll("[data-room-id]").forEach(b=>b.classList.toggle("active",b.dataset.roomId===activeDmRoomId));
    status("","candidateDmStatus");
  }catch(e){$("candidateDmMessages").innerHTML=`<div class="status">${esc(e.message)}</div>`;status(e.message,"candidateDmStatus")}
}
async function sendCandidateDm(e){
  e.preventDefault();const message=$("candidateDmText").value.trim();if(!activeDmRoomId||!message)return;
  const b=$("candidateDmSendButton");setBusy(b,true,"送信中…");
  try{await api("candidateSendDmMessage",{roomId:activeDmRoomId,message});$("candidateDmText").value="";await openCandidateDm(activeDmRoomId);await loadCandidateDmRooms();}
  catch(err){status(err.message,"candidateDmStatus")}finally{setBusy(b,false)}
}

async function requestCandidateEmailChangeCode(){
  const button=$("candidateSendEmailCode");setBusy(button,true,"送信中…");
  try{
    const newEmail=$("candidateNewEmail").value.trim().toLowerCase();
    if(!newEmail)throw Error("変更後のメールアドレスを入力してください。");
    const r=await api("candidateRequestEmailChangeCode",{newEmail});
    status(r.message||"確認コードを送信しました。","candidateEmailCodeStatus");
  }catch(e){status(e.message,"candidateEmailCodeStatus")}
  finally{setBusy(button,false)}
}
async function updateCandidateAccountSettings(e){
  e.preventDefault();const button=$("candidateAccountSettingsSave");setBusy(button,true,"更新中…");
  try{
    const currentPassword=$("candidateCurrentPassword").value;
    const newPassword=$("candidateNewPassword").value;
    const confirm=$("candidateNewPasswordConfirm").value;
    const newEmail=$("candidateNewEmail").value.trim().toLowerCase();
    if(newPassword&&newPassword!==confirm)throw Error("新しいパスワードが一致しません。");
    if(newPassword&&newPassword.length<12)throw Error("新しいパスワードは12文字以上にしてください。");
    const result=await api("candidateUpdateAccountSettings",{currentPassword,newPassword,newEmail,emailChangeCode:$("candidateEmailChangeCode").value.trim()});
    saveCandidateSession(result);
    $("candidateCurrentEmail").value=result.email||newEmail||member?.email||"";
    ["candidateNewEmail","candidateEmailChangeCode","candidateCurrentPassword","candidateNewPassword","candidateNewPasswordConfirm"].forEach(id=>$(id).value="");
    status(result.message||"ログイン情報を更新しました。","candidateAccountSettingsStatus");
    member=await api("candidateMe");
  }catch(err){status(err.message,"candidateAccountSettingsStatus")}
  finally{setBusy(button,false)}
}

function switchPane(id){
  ["jobsPane","applicationsPane","offersPane","messagesPane","favoritesPane","profilePane"].forEach(x=>$(x).hidden=x!==id);
  document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("active",b.dataset.pane===id));
  if(id==="applicationsPane")loadApplications();if(id==="offersPane")loadOffers();if(id==="messagesPane")loadCandidateDmRooms();if(id==="favoritesPane")loadFavorites();if(id==="profilePane"){loadProfile();loadCandidateNoticePreference();}
  window.scrollTo({top:0,behavior:"smooth"});
}
async function initHome(){
  if(token){
    try{
      member=await api("candidateMe");
      if(member.active){
        $("loginLink").hidden=true;$("logout").hidden=false;$("memberName").hidden=false;$("memberName").textContent=(member.user?.name||"会員")+" さん";
        $("memberTabs").hidden=false;$("logout").onclick=signOut;
      }else{localStorage.removeItem(CANDIDATE_TOKEN_KEY);sessionStorage.removeItem(CANDIDATE_TOKEN_KEY);token=""}
    }catch(e){localStorage.removeItem(CANDIDATE_TOKEN_KEY);sessionStorage.removeItem(CANDIDATE_TOKEN_KEY);token=""}
  }
  document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>switchPane(b.dataset.pane));
  $("searchButton").onclick=listJobs;
  $("candidate-job-sort")?.addEventListener("change",listJobs);
  $("candidate-sort-origin")?.addEventListener("input",()=>{candidateCurrentCoords=null;});
  $("candidate-sort-origin")?.addEventListener("change",()=>{if($("candidate-job-sort").value==="nearest")listJobs()});
  $("candidate-use-current-location")?.addEventListener("click",()=>{
    if(!navigator.geolocation){status("この端末では位置情報を利用できません。","candidate-sort-help");return;}
    status("現在地を取得しています…","candidate-sort-help");
    navigator.geolocation.getCurrentPosition(pos=>{
      candidateCurrentCoords={lat:pos.coords.latitude,lon:pos.coords.longitude};
      $("candidate-sort-origin").value="現在地";
      $("candidate-job-sort").value="nearest";listJobs();
    },err=>status(err.code===1?"位置情報の利用が許可されませんでした。希望勤務地を入力してください。":"現在地を取得できませんでした。","candidate-sort-help"),{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  });
  $("closeDialog").onclick=()=>$("jobDialog").close();
  $("profileForm").addEventListener("submit",saveProfile);
  $("candidateAccountSettingsForm")?.addEventListener("submit",updateCandidateAccountSettings);
  $("candidateNoticeSave")?.addEventListener("click",saveCandidateNoticePreference);
  $("candidateSendEmailCode")?.addEventListener("click",requestCandidateEmailChangeCode);
  $("candidateDmSendForm")?.addEventListener("submit",sendCandidateDm);
  $("refreshDmRooms")?.addEventListener("click",loadCandidateDmRooms);
  $("importResumeButton")?.addEventListener("click",()=>$("importResumeFile").click());
  $("importWorkHistoryButton")?.addEventListener("click",()=>$("importWorkHistoryFile").click());
  $("importResumeFile")?.addEventListener("change",e=>importDocument("resume",e.currentTarget));
  $("importWorkHistoryFile")?.addEventListener("change",e=>importDocument("workHistory",e.currentTarget));
  await listJobs();
  if(member?.active&&new URLSearchParams(location.search).get("tab")==="profile")switchPane("profilePane");
}
if(file==="candidate-login.html")initLogin();else initHome();
})();
/* Accessible tap-to-open navigation for all portal roles. */
(function(){
 function init(){
  var side=document.querySelector('#sidebar,#candidateSidebar,#admin-sidebar,#messagingSidebar');
  if(!side)return;
  var scrim=document.querySelector('.mobile-nav-scrim');
  if(!scrim){scrim=document.createElement('div');scrim.className='mobile-nav-scrim';scrim.setAttribute('aria-hidden','true');document.body.appendChild(scrim);}
  var buttons=[].slice.call(document.querySelectorAll('#sidebar-toggle,#candidateMenuToggle,#admin-sidebar-toggle,#admin-menu-toggle,#messagingSidebarToggle,[data-mobile-menu-toggle]'));
  function setOpen(open){side.classList.toggle('open',open);scrim.classList.toggle('show',open);buttons.forEach(function(b){b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');});document.body.style.overflow=open?'hidden':'';}
  buttons.forEach(function(b){if(b.dataset.mobileBound)return;b.dataset.mobileBound='1';b.addEventListener('click',function(){setOpen(!side.classList.contains('open'));});});
  scrim.addEventListener('click',function(){setOpen(false);});
  side.addEventListener('click',function(e){if(e.target.closest('a,button')&&!e.target.closest('.menu-toggle,.app-menu-toggle,.candidate-menu-toggle,.messaging-menu-toggle')){if(window.matchMedia('(max-width:760px)').matches)setOpen(false);}});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')setOpen(false);});
  window.addEventListener('resize',function(){if(!window.matchMedia('(max-width:760px)').matches)setOpen(false);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

async function saveCandidateNoticePreference(){const status=document.getElementById("candidateNoticeStatus");try{await api("candidateUpdateNoticePreference",{enabled:!!document.getElementById("candidateNoticeOptIn")?.checked});if(status)status.textContent="通知設定を保存しました。";}catch(e){if(status)status.textContent=e.message||"保存できませんでした。";}}
async function loadCandidateNoticePreference(){try{const p=await api("candidateGetNoticePreference");const cb=document.getElementById("candidateNoticeOptIn");if(cb)cb.checked=!!p.enabled;}catch(e){}}
