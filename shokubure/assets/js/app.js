/* 職ブレ-matching- 企業ワークスペース：GitHub Pages + GAS API版 */
document.addEventListener("DOMContentLoaded", () => {
  "use strict";
  const $ = id => document.getElementById(id);
  const STATE = { user:null, jobs:[], savedJobs:[], selectedJob:null, tab:"all", downloadFormat:"txt", ownJobs:[], candidates:[], registeredCandidates:[], sharedCandidates:[], scoutMode:"offer" };
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const showToast = message => {
    const el=$("toast"); el.textContent=message; el.classList.add("show");
    window.setTimeout(()=>el.classList.remove("show"),3500);
  };
  const notify = (message, error=false) => {
    const el=$("app-notice");
    if (!el) { showToast(message); return; }
    el.textContent=message; el.className="app-notice"+(error?" error":"");
    el.hidden=false;
  };
  const request = (action,payload={}) => ShokubureAPI.request(action,payload);
  const money = (v, fallback="条件確認") => String(v == null || v === "" ? fallback : v);

  if (!window.ShokubureAPI || !ShokubureAPI.credential()) {
    location.replace("login.html"); return;
  }

  $("logout-button").addEventListener("click",()=>{
    ShokubureAPI.clearCredential(); location.replace("login.html");
  });
  $("businessAccountSettingsForm").addEventListener("submit",saveBusinessAccountSettings);
  $("businessSendEmailCode").addEventListener("click",sendBusinessEmailChangeCode);
  $("sidebar-toggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("modal-close").addEventListener("click",()=>closeModal("job-modal"));
  $("job-modal").addEventListener("click",e=>{if(e.target===$("job-modal"))closeModal("job-modal");});
  $("download-modal").addEventListener("click",e=>{if(e.target===$("download-modal"))closeModal("download-modal");});
  $("inquiry-modal").addEventListener("click",e=>{if(e.target===$("inquiry-modal"))closeModal("inquiry-modal");});
  $("search-button").addEventListener("click",loadJobs);
  $("search-query").addEventListener("keydown",e=>{if(e.key==="Enter")loadJobs();});
  $("location-query").addEventListener("keydown",e=>{if(e.key==="Enter")loadJobs();});
  $("saved-filter").addEventListener("click",()=>switchTab("saved"));
  $("all-filter").addEventListener("click",()=>switchTab("all"));
  $("download-audience").addEventListener("change",updateDownloadFields);
  $("download-execute").addEventListener("click",executeDownload);
  $("inquiry-form").addEventListener("submit",submitInquiry);
  $("own-jobs-filter").addEventListener("click",()=>switchWorkspace("own"));
  $("candidate-filter").addEventListener("click",()=>switchWorkspace("candidates"));
  $("registered-candidates-filter").addEventListener("click",()=>switchWorkspace("registeredCandidates"));
  $("shared-candidates-filter").addEventListener("click",()=>switchWorkspace("sharedCandidates"));
  $("account-settings-filter").addEventListener("click",()=>switchWorkspace("accountSettings"));
  $("shared-candidate-search-button").addEventListener("click",loadSharedCandidates);
  $("shared-candidate-search").addEventListener("keydown",e=>{if(e.key==="Enter")loadSharedCandidates();});
  $("open-register-candidate").addEventListener("click",()=>{resetRegisteredCandidateForm();openModal("register-candidate-modal");});
  $("register-candidate-close").addEventListener("click",()=>closeModal("register-candidate-modal"));
  $("register-candidate-modal").addEventListener("click",e=>{if(e.target===$("register-candidate-modal"))closeModal("register-candidate-modal");});
  $("register-candidate-form").addEventListener("submit",submitRegisteredCandidate);
  $("parse-cand-resume").addEventListener("click",()=>parseRegisteredCandidateFile("resume"));
  $("parse-cand-work").addEventListener("click",()=>parseRegisteredCandidateFile("workHistory"));
  $("create-own-job").addEventListener("click",()=>openOwnJobForm());
  $("own-job-close").addEventListener("click",()=>closeModal("own-job-modal"));
  $("own-job-modal").addEventListener("click",e=>{if(e.target===$("own-job-modal"))closeModal("own-job-modal");});
  $("own-job-form").addEventListener("submit",submitOwnJob);
  $("candidate-search-button").addEventListener("click",loadCandidates);
  $("candidate-search").addEventListener("keydown",e=>{if(e.key==="Enter")loadCandidates();});
  $("scout-close").addEventListener("click",()=>closeModal("scout-modal"));
  $("scout-form").addEventListener("submit",submitScout);
  $("registered-entry-close").addEventListener("click",()=>closeModal("registered-entry-modal"));
  $("registered-entry-modal").addEventListener("click",e=>{if(e.target===$("registered-entry-modal"))closeModal("registered-entry-modal");});
  $("registered-entry-form").addEventListener("submit",submitRegisteredCandidateEntry);
  $("registered-candidate-entry-close").addEventListener("click",()=>closeModal("registered-candidate-entry-modal"));
  $("registered-candidate-entry-modal").addEventListener("click",e=>{if(e.target===$("registered-candidate-entry-modal"))closeModal("registered-candidate-entry-modal");});
  $("registered-candidate-entry-form").addEventListener("submit",submitRegisteredCandidateEntryFromList);
  $("registered-entry-register").addEventListener("click",()=>{closeModal("registered-entry-modal");closeModal("job-modal");openModal("register-candidate-modal");});

  function switchWorkspace(tab){
    STATE.tab=tab;
    const jobsMode=tab==="all"||tab==="saved";
    $("search-panel").hidden=!jobsMode || tab==="saved";
    $("results-heading").hidden=!jobsMode;
    $("job-list").hidden=!jobsMode;
    $("own-jobs-panel").hidden=tab!=="own";
    $("candidates-panel").hidden=tab!=="candidates";
    $("registered-candidates-panel").hidden=tab!=="registeredCandidates";
    $("shared-candidates-panel").hidden=tab!=="sharedCandidates";
    $("account-settings-panel").hidden=tab!=="accountSettings";
    $("app-welcome").hidden=!jobsMode;
    $("all-filter").classList.toggle("active",tab==="all");
    $("saved-filter").classList.toggle("active",tab==="saved");
    $("own-jobs-filter").classList.toggle("active",tab==="own");
    $("candidate-filter").classList.toggle("active",tab==="candidates");
    $("registered-candidates-filter").classList.toggle("active",tab==="registeredCandidates");
    $("shared-candidates-filter").classList.toggle("active",tab==="sharedCandidates");
    $("account-settings-filter").classList.toggle("active",tab==="accountSettings");
    $("workspace-title").textContent=tab==="own"?"自社案件の作成・管理":tab==="candidates"?"求職者一覧":tab==="registeredCandidates"?"自社登録求職者":tab==="sharedCandidates"?"法人間共有求職者":tab==="accountSettings"?"アカウント管理":tab==="saved"?"保存した求人":"求人を探す";
    if(tab==="own")loadOwnJobs();
    if(tab==="candidates")loadCandidates();
    if(tab==="registeredCandidates")loadRegisteredCandidates();
    if(tab==="sharedCandidates")loadSharedCandidates();
    if(tab==="accountSettings")loadBusinessAccountSettings();
    if(tab==="all")loadJobs();
    if(tab==="saved")loadSavedJobs();
  }
  async function loadOwnJobs(){
    $("own-job-list").innerHTML='<div class="empty-state">自社求人を読み込んでいます。</div>';
    try{
      STATE.ownJobs=await request("businessListOwnJobs")||[];
      $("own-job-limit").textContent=`自社求人：${STATE.ownJobs.length}件（掲載数無制限・審査待ちを含む）`;
      $("create-own-job").disabled=false;
      $("create-own-job").textContent="＋ 求人を作成";
      if(!STATE.ownJobs.length){$("own-job-list").innerHTML='<div class="empty-state"><b>自社求人はまだありません</b><p>「求人を作成」から登録できます。</p></div>';return;}
      $("own-job-list").innerHTML=STATE.ownJobs.map(j=>`<article class="own-job-card">
        <div class="candidate-tags"><span>${esc(j.status||"審査待ち")}</span><span>${esc(j.jobStatus||"")}</span></div>
        <h3>${esc(j.title||"求人名未設定")}</h3><p>求人ID：${esc(j.id)}<br>更新：${esc(j.updatedAt||"—")}</p>
        ${j.reviewMemo?`<p>審査メモ：${esc(j.reviewMemo)}</p>`:""}
        <div class="feature-actions"><button class="button button-secondary" data-edit-own="${esc(j.id)}">編集</button></div>
      </article>`).join("");
      $("own-job-list").querySelectorAll("[data-edit-own]").forEach(b=>b.addEventListener("click",()=>editOwnJob(b.dataset.editOwn)));
    }catch(e){$("own-job-list").innerHTML=`<div class="empty-state"><b>自社求人を取得できません</b><p>${esc(e.message)}</p></div>`;handleAuthError(e);}
  }
  function ownJobPayload(){
    const get=id=>$(id).value.trim();
    return {jobId:get("own-job-id"),title:get("own-title"),businessType:get("own-business-type"),jobType:get("own-job-type"),employmentType:get("own-employment"),salaryDisplay:get("own-salary"),location:get("own-location"),hours:get("own-hours"),remote:get("own-remote"),holidays:get("own-holidays"),description:get("own-description"),requirements:get("own-requirements"),mustSkills:get("own-must"),preferredSkills:get("own-preferred"),interview:get("own-interview"),documents:get("own-documents"),notes:get("own-notes")};
  }
  function fillOwnJobForm(j={}){
    const set=(id,v)=>$(id).value=v||"";
    set("own-job-id",j.id);set("own-title",j.title);set("own-business-type",j.businessType||"BPO");set("own-job-type",j.jobType);set("own-employment",j.employmentType||"正社員");set("own-salary",j.salaryDisplay);set("own-location",j.location);set("own-hours",j.hours);set("own-remote",j.remote);set("own-holidays",j.holidays);set("own-description",j.description);set("own-requirements",j.requirements);set("own-must",j.mustSkills);set("own-preferred",j.preferredSkills);set("own-interview",j.interview);set("own-documents",j.documents);set("own-notes",j.notes);
  }
  function openOwnJobForm(){$("own-job-form").reset();fillOwnJobForm();$("own-job-modal-title").textContent="自社求人を作成";openModal("own-job-modal");}
  async function editOwnJob(id){
    try{const j=await request("businessGetOwnJob",{jobId:id});$("own-job-form").reset();fillOwnJobForm(j);$("own-job-modal-title").textContent="自社求人を編集";openModal("own-job-modal");}
    catch(e){showToast(e.message);handleAuthError(e);}
  }
  async function submitOwnJob(e){
    e.preventDefault();const p=ownJobPayload();const btn=$("own-job-save");setBusy(btn,true,"保存中…");
    try{
      const action=p.jobId?"businessUpdateOwnJob":"businessSubmitOwnJob";
      const r=await request(action,p);closeModal("own-job-modal");showToast(r.message||"求人を保存しました。");await loadOwnJobs();
    }catch(err){showToast(err.message);handleAuthError(err);}
    finally{setBusy(btn,false);}
  }
  async function loadRegisteredCandidates(){
    const host=$("registered-candidate-list");host.innerHTML='<div class="empty-state">自社登録求職者を読み込んでいます。</div>';
    try{
      const candidates=await request("businessListRegisteredCandidates")||[];
      let activities=[];try{activities=await request("businessListRegisteredCandidateActivities")||[];}catch(_){/* GASパッチ適用前でも候補者一覧は表示 */}
      STATE.registeredCandidates=Array.isArray(candidates)?candidates:[];
      if(!STATE.registeredCandidates.length){host.innerHTML='<div class="empty-state">登録済みの求職者はいません。</div>';return;}
      const activityByCandidate={};(Array.isArray(activities)?activities:[]).forEach(a=>{(activityByCandidate[a.candidateId]||(activityByCandidate[a.candidateId]=[])).push(a);});
      host.innerHTML=STATE.registeredCandidates.map(c=>{
        const acts=activityByCandidate[c.candidateId]||[];
        const links=[c.resumeUrl?`<a href="${esc(c.resumeUrl)}" target="_blank" rel="noopener">履歴書：${esc(c.resumeFileName||"PDF/原本")}</a>`:"",c.workHistoryUrl?`<a href="${esc(c.workHistoryUrl)}" target="_blank" rel="noopener">職務経歴書：${esc(c.workHistoryFileName||"PDF/原本")}</a>`:""].filter(Boolean).join("");
        const activityHtml=acts.slice(0,4).map(a=>`<div class="activity-line"><b>${esc(a.type||"対応")}</b>｜${esc(a.jobTitle||"求人") }｜${esc(a.status||"")} ${a.roomId?`<a href="messages.html?room=${encodeURIComponent(a.roomId)}">メッセージを開く →</a>`:""}</div>`).join("");
        return `<article class="own-job-card registered-candidate-card"><div class="candidate-tags"><span>自社登録</span><span>${c.shareAcrossCompanies?"法人間共有中":"自社内のみ"}</span><span>${String(c.matchingConsent||"") === "同意" && !c.matchingConsentRevokedAt ? "matching同意済み" : "matching未同意"}</span></div><h3>${esc(c.name)}</h3><p>${esc(c.age||"年齢未登録")}歳｜${esc(c.gender||"未回答")}<br>${esc([c.prefecture,c.city].filter(Boolean).join(" "))}<br>メール：${esc(c.email||"")}<br>電話：${esc(c.phone||"")}<br>学歴：${esc(c.education||"未登録")}<br>職歴：${esc(c.experience||"未登録")}<br>スキル：${esc(c.skills||"未登録")}</p><div class="doc-links">${links||'<small>書類未登録</small>'}</div><div class="feature-actions"><button class="button button-secondary" data-edit-registered="${esc(c.candidateId)}">情報を編集</button><button class="button button-primary" data-apply-registered="${esc(c.candidateId)}">求人へエントリー</button></div>${activityHtml}</article>`;
      }).join("");
      host.querySelectorAll("[data-edit-registered]").forEach(b=>b.addEventListener("click",()=>openRegisteredCandidateEditor(b.dataset.editRegistered)));
      host.querySelectorAll("[data-apply-registered]").forEach(b=>b.addEventListener("click",()=>openRegisteredCandidateEntryFromList(b.dataset.applyRegistered)));
    }catch(e){host.innerHTML=`<div class="empty-state">${esc(e.message)}</div>`;handleAuthError(e);}
  }

  async function loadSharedCandidates(){
    const host=$("shared-candidate-list");
    host.innerHTML='<div class="empty-state">法人間共有求職者を読み込んでいます。</div>';
    try{
      const q=$("shared-candidate-search").value.trim();
      STATE.sharedCandidates=await request("businessListSharedCandidates",{q})||[];
      if(!STATE.sharedCandidates.length){
        host.innerHTML='<div class="empty-state">現在、本人が法人間共有に同意している他法人の求職者はいません。</div>';
        return;
      }
      host.innerHTML=STATE.sharedCandidates.map((c,i)=>{
        const p=c.profile||{};
        return `<article class="own-job-card registered-candidate-card">
          <div class="candidate-tags"><span>法人間共有</span><span>匿名プロフィール ${i+1}</span></div>
          <h3>匿名求職者 ${i+1}</h3>
          <p>${esc(p.age||"年齢未登録")}歳｜${esc(p.gender||"未回答")}<br>
          居住地：${esc(p.prefecture||"未登録")}<br>
          登録法人：${esc(c.registeredCompany||"登録法人")}<br>
          学歴：${esc(p.education||"未登録")}<br>
          職歴：${esc(p.experience||"未登録")}<br>
          スキル：${esc(p.skills||"未登録")}</p>
          <div class="privacy-note">本人の同意に基づく匿名公開情報です。個人を特定する行為や、表示情報の目的外利用は禁止します。</div>
        </article>`;
      }).join("");
    }catch(e){
      host.innerHTML=`<div class="empty-state">${esc(e.message)}</div>`;
      handleAuthError(e);
    }
  }

  function resetRegisteredCandidateForm(){
    $("register-candidate-form").reset();$("reg-cand-share-consent").checked=false;$("reg-cand-matching-consent").checked=false;$("reg-cand-email").readOnly=false;$("reg-cand-id").value="";$("reg-cand-resume-json").value="{}";$("reg-cand-work-json").value="{}";$("reg-cand-resume-detail").value="";$("reg-cand-work-detail").value="";$("reg-cand-resume-status").textContent="";$("reg-cand-work-status").textContent="";$("register-candidate-modal").querySelector("h2").textContent="求職者を登録";$("register-candidate-submit").textContent="登録する";
  }
  function openRegisteredCandidateEditor(id){
    const c=STATE.registeredCandidates.find(x=>String(x.candidateId)===String(id));if(!c)return;
    resetRegisteredCandidateForm();$("reg-cand-id").value=c.candidateId;$("register-candidate-modal").querySelector("h2").textContent="自社登録求職者を編集";$("register-candidate-submit").textContent="変更を保存";
    const set=(key,val)=>{const el=$(key);if(el)el.value=val==null?"":String(val);};
    set("reg-cand-name",c.name);set("reg-cand-email",c.email);$("reg-cand-email").readOnly=true;set("reg-cand-phone",c.phone);set("reg-cand-age",c.age);set("reg-cand-gender",c.gender);set("reg-cand-prefecture",c.prefecture);set("reg-cand-city",c.city);set("reg-cand-education",c.education);set("reg-cand-experience",c.experience);set("reg-cand-skills",c.skills);
    const resume=c.resumeData||{},work=c.workHistoryData||{};$("reg-cand-resume-json").value=JSON.stringify(resume);$("reg-cand-work-json").value=JSON.stringify(work);$("reg-cand-resume-detail").value=JSON.stringify(resume,null,2);$("reg-cand-work-detail").value=JSON.stringify(work,null,2);
    $("reg-cand-resume-status").textContent=c.resumeFileName?`登録済み：${c.resumeFileName}`:"未登録";$("reg-cand-work-status").textContent=c.workHistoryFileName?`登録済み：${c.workHistoryFileName}`:"未登録";
    $("reg-cand-consent").checked=true;$("reg-cand-share-consent").checked=!!c.shareAcrossCompanies;$("reg-cand-matching-consent").checked=String(c.matchingConsent||"") === "同意" && !c.matchingConsentRevokedAt;openModal("register-candidate-modal");
  }
  function fileToPayload(file){return new Promise((resolve,reject)=>{if(!file){reject(new Error("ファイルを選択してください。"));return;}if(file.size>4*1024*1024){reject(new Error("ファイルは4MB以内にしてください。"));return;}const reader=new FileReader();reader.onload=()=>{const data=String(reader.result||"");resolve({fileName:file.name,mimeType:file.type||mimeFromName(file.name),base64:data.split(",")[1]||""});};reader.onerror=()=>reject(new Error("ファイルを読み込めませんでした。"));reader.readAsDataURL(file);});}
  function mimeFromName(name){const n=String(name).toLowerCase();return n.endsWith(".pdf")?"application/pdf":n.endsWith(".txt")?"text/plain":n.endsWith(".png")?"image/png":n.endsWith(".webp")?"image/webp":"image/jpeg";}
  async function parseRegisteredCandidateFile(kind){
    const resume=kind==="resume",file=$(resume?"reg-cand-resume-file":"reg-cand-work-file").files[0],status=$(resume?"reg-cand-resume-status":"reg-cand-work-status"),btn=$(resume?"parse-cand-resume":"parse-cand-work");
    if(!file){showToast("読み取るファイルを選択してください。");return;}setBusy(btn,true,"AI読み取り中…");status.textContent="AIが内容を読み取っています…";
    try{const payload=await fileToPayload(file);const result=await request("businessParseRegisteredCandidateDocument",{...payload,kind});const parsed=result.parsed||{};
      if(resume){$("reg-cand-resume-json").value=JSON.stringify(parsed);$("reg-cand-resume-detail").value=JSON.stringify(parsed,null,2);const set=(id,v)=>{if(v&&$(id))$(id).value=v;};set("reg-cand-name",parsed.name);set("reg-cand-email",parsed.email);set("reg-cand-phone",parsed.phone);set("reg-cand-age",parsed.age);set("reg-cand-gender",parsed.gender);set("reg-cand-prefecture",parsed.prefecture);set("reg-cand-city",parsed.city);set("reg-cand-education",parsed.education);set("reg-cand-skills",parsed.skills);}
      else{$("reg-cand-work-json").value=JSON.stringify(parsed);$("reg-cand-work-detail").value=JSON.stringify(parsed,null,2);const set=(id,v)=>{if(v&&$(id))$(id).value=v;};set("reg-cand-experience",[parsed.summary,parsed.workDetails,parsed.achievements].filter(Boolean).join("\n\n"));if(parsed.skills)$("reg-cand-skills").value=parsed.skills;}
      status.textContent="読み取り完了。内容を確認して保存してください。";showToast("書類を読み取りました。内容を確認してください。");
    }catch(e){status.textContent=e.message;showToast(e.message);}finally{setBusy(btn,false);}
  }
  async function submitRegisteredCandidate(e){
    e.preventDefault();const b=$("register-candidate-submit");setBusy(b,true,"保存中…");
    try{
      let resumeData={},workHistoryData={};try{resumeData=JSON.parse($("reg-cand-resume-detail").value||$("reg-cand-resume-json").value||"{}");}catch(_){throw new Error("履歴書の読み取り詳細はJSON形式で入力してください。");}try{workHistoryData=JSON.parse($("reg-cand-work-detail").value||$("reg-cand-work-json").value||"{}");}catch(_){throw new Error("職務経歴書の読み取り詳細はJSON形式で入力してください。");}
      const p={candidateId:$("reg-cand-id").value,name:$("reg-cand-name").value.trim(),email:$("reg-cand-email").value.trim(),consent:$("reg-cand-consent").checked,shareAcrossCompanies:$("reg-cand-share-consent").checked,matchingConsent:$("reg-cand-matching-consent").checked,phone:$("reg-cand-phone").value.trim(),age:$("reg-cand-age").value,gender:$("reg-cand-gender").value,prefecture:$("reg-cand-prefecture").value.trim(),city:$("reg-cand-city").value.trim(),education:$("reg-cand-education").value.trim(),experience:$("reg-cand-experience").value.trim(),skills:$("reg-cand-skills").value.trim(),resumeData,workHistoryData};
      const r=await request(p.candidateId?"businessUpdateRegisteredCandidate":"businessRegisterCandidate",p);
      const candidateId=p.candidateId||r.candidateId;
      for(const [kind,inputId] of [["resume","reg-cand-resume-file"],["workHistory","reg-cand-work-file"]]){const file=$(inputId).files[0];if(file){const payload=await fileToPayload(file);await request("businessUploadRegisteredCandidateDocument",{candidateId,kind,...payload});}}
      closeModal("register-candidate-modal");resetRegisteredCandidateForm();showToast(r.message||"求職者情報を保存しました。");await loadRegisteredCandidates();
    }catch(e){showToast(e.message);handleAuthError(e);}finally{setBusy(b,false);}
  }
  async function openRegisteredCandidateEntryFromList(id){
    const c=STATE.registeredCandidates.find(x=>String(x.candidateId)===String(id));if(!c)return;
    try{
      const jobs=await request("listBusinessJobs",{filters:{}})||[];
      const eligible=jobs.filter(j=>String(j.status||"")==="募集中"&&(j.publishCandidate===true||String(j.publishCandidate).toUpperCase()==="TRUE"));
      if(!eligible.length){showToast("エントリー可能な公開求人がありません。");return;}
      $("registered-candidate-entry-id").value=String(id);
      $("registered-candidate-entry-name").textContent=`対象求職者：${c.name}（${c.email||"メール未登録"}）`;
      $("registered-candidate-entry-job").innerHTML='<option value="">エントリーする求人を選択してください</option>'+eligible.map(j=>`<option value="${esc(j.id)}">${esc(j.title)}（${esc(j.id)}）</option>`).join("");
      $("registered-candidate-entry-message").value=`${c.name}様の応募意思を確認のうえ、法人担当者よりエントリーします。`;
      $("registered-candidate-entry-consent").checked=false;
      openModal("registered-candidate-entry-modal");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  async function submitRegisteredCandidateEntryFromList(e){
    e.preventDefault();
    const candidateId=$("registered-candidate-entry-id").value;
    const jobId=$("registered-candidate-entry-job").value;
    if(!candidateId||!jobId){showToast("エントリーする求人を選択してください。");return;}
    if(!$("registered-candidate-entry-consent").checked){showToast("求職者本人の応募意思を確認してください。");return;}
    const b=$("registered-candidate-entry-submit");setBusy(b,true,"エントリー中…");
    try{
      const r=await request("businessApplyRegisteredCandidate",{
        candidateId,jobId,
        message:$("registered-candidate-entry-message").value.trim()||"求職者本人の応募意思を確認のうえ、法人担当者よりエントリーします。"
      });
      closeModal("registered-candidate-entry-modal");
      showToast(r.message||"エントリーを受け付けました。");
      await loadRegisteredCandidates();
    }catch(err){showToast(err.message);handleAuthError(err);}
    finally{setBusy(b,false);}
  }
  async function loadCandidates(){
    $("candidate-list").innerHTML='<div class="empty-state">公開プロフィールを読み込んでいます。</div>';
    try{
      STATE.candidates=await request("businessListCandidates",{q:$("candidate-search").value.trim()})||[];
      if(!STATE.candidates.length){$("candidate-list").innerHTML='<div class="empty-state"><b>公開中の求職者はいません</b><p>求職者がプロフィール公開とスカウト受信を許可すると表示されます。</p></div>';return;}
      $("candidate-list").innerHTML=STATE.candidates.map((c,i)=>{
        const p=c.profile||{};
        const section=(label,value)=>value?`<div class="candidate-section"><b>${label}</b><p>${esc(value)}</p></div>`:"";
        return `<article class="candidate-card">
          <div class="candidate-tags"><span>${esc(c.source||'匿名プロフィール')} ${i+1}</span>${p.age?`<span>${esc(p.age)}歳</span>`:""}${p.gender?`<span>${esc(p.gender)}</span>`:""}${p.location?`<span>${esc(p.location)}</span>`:""}${c.source==='法人登録'?`<span>${esc(c.consentStatus||'本人同意未確認')}</span>`:''}</div>
          <h3>求職者プロフィール</h3>
          ${section("学歴",p.educationSummary||p.education)}
          ${section("職務要約",p.experience)}
          ${section("職務経歴・業務内容",p.workDetails)}
          ${section("実績",p.achievements)}
          ${section("スキル",p.skills)}
          ${section("資格",p.qualifications)}
          ${section("自己PR",p.selfPr)}
          <div class="feature-actions">${c.canScout===false?'<span class="privacy-note">'+esc(c.restrictionMessage||(c.source==='法人登録'?'本人のmatching利用同意が未確認のため、オファー・応募・DMは利用できません。':'この求職者へのオファー・応募・DMは現在利用できません。'))+'</span>':(c.source==='職ブレ管理'?'<button class="button button-primary" data-contact-candidate="'+esc(c.candidateId)+'">登録法人へオファー</button><button class="button button-secondary" data-apply-candidate="'+esc(c.candidateId)+'">登録法人へ応募依頼</button>':'<button class="button button-primary" data-contact-candidate="'+esc(c.candidateId)+'">'+(c.source==='法人登録'?'登録法人へオファー':'求人を選んでメッセージ')+'</button>')}</div>
        </article>`;
      }).join("");
      $("candidate-list").querySelectorAll("[data-contact-candidate]").forEach(b=>b.addEventListener("click",()=>openScoutForm(b.dataset.contactCandidate)));
      $("candidate-list").querySelectorAll("[data-apply-candidate]").forEach(b=>b.addEventListener("click",()=>openManagedApplicationForm(b.dataset.applyCandidate)));
    }catch(e){$("candidate-list").innerHTML=`<div class="empty-state"><b>求職者情報を取得できません</b><p>${esc(e.message)}</p></div>`;handleAuthError(e);}
  }
  async function getEligibleOwnJobsForScout(){
    const own=await request("businessListOwnJobs")||[];
    STATE.ownJobs=own;
    // 自社登録済み・Admin承認済み・公開中の求人だけをスカウトに利用する。
    return own.filter(j=>String(j.status||"")==="承認済" && String(j.jobStatus||"")==="募集中");
  }
  async function openScoutForm(candidateId){
    STATE.scoutMode="offer";
    try{
      const eligible=await getEligibleOwnJobsForScout();
      if(!eligible.length){showToast("スカウトに使用できる自社求人がありません。自社求人を登録し、Admin承認後にご利用ください。");return;}
      $("scout-candidate-select").innerHTML=STATE.candidates.map((c,i)=>`<option value="${esc(c.candidateId)}">匿名プロフィール ${i+1}｜${esc(c.profile&&c.profile.age?c.profile.age+"歳":"年齢未登録")}｜${esc(c.profile&&c.profile.location||"居住地未登録")}</option>`).join("");
      $("scout-candidate-select").value=candidateId;
      $("scout-job").innerHTML=eligible.map(j=>`<option value="${esc(j.id)}">${esc(j.title)}（${esc(j.id)}）</option>`).join("");
      const selected=STATE.candidates.find(c=>String(c.candidateId)===String(candidateId));
      const isCorporate=selected&&(selected.source==="法人登録"||selected.source==="職ブレ管理");
      const isManaged=selected&&selected.source==="職ブレ管理";
      const modal=$("scout-modal"),heading=modal.querySelector("h2"),note=modal.querySelector(".detail-note"),submit=$("scout-submit");
      heading.textContent=isCorporate?"登録法人へオファーを送る":"求職者へメッセージを送る";
      note.textContent=isCorporate
        ?"送信後、登録法人とオファー法人の専用メッセージルームが作成されます。候補者本人への連絡・確認は登録法人が行います。"
        :"送信後、求職者が承諾するとメッセージルームが開通します。";
      submit.textContent=isCorporate?"登録法人へオファー":"送信する";
      $("scout-message").value=isCorporate
        ?"プロフィールを拝見し、ぜひご紹介・ご相談したくご連絡しました。候補者ご本人への確認をお願いいたします。"
        :"プロフィールを拝見し、ぜひ一度お話ししたくご連絡しました。ご興味があればご返信ください。";
      if(isManaged)note.textContent="職ブレ管理で登録された求職者です。所属法人との専用DMを作成し、候補者本人への確認を依頼します。";
      openModal("scout-modal");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  async function openManagedApplicationForm(candidateId){
    STATE.scoutMode="apply";
    try{
      const eligible=await getEligibleOwnJobsForScout();
      if(!eligible.length){showToast("応募依頼に使用できる自社求人がありません。自社求人を登録し、Admin承認後にご利用ください。");return;}
      $("scout-candidate-select").innerHTML=STATE.candidates.map((c,i)=>`<option value="${esc(c.candidateId)}">匿名プロフィール ${i+1}｜${esc(c.profile&&c.profile.age?c.profile.age+"歳":"年齢未登録")}｜${esc(c.profile&&c.profile.location||"居住地未登録")}</option>`).join("");
      $("scout-candidate-select").value=candidateId;
      $("scout-job").innerHTML=eligible.map(j=>`<option value="${esc(j.id)}">${esc(j.title)}（${esc(j.id)}）</option>`).join("");
      const modal=$("scout-modal");
      modal.querySelector("h2").textContent="登録法人へ応募依頼を送る";
      modal.querySelector(".detail-note").textContent="応募依頼を登録法人へ送信します。本人の応募意思と応募可否を登録法人が確認するまで、正式な応募は確定しません。送信後は法人間DMで連絡できます。";
      $("scout-submit").textContent="応募依頼を送信";
      $("scout-message").value="この求人について、候補者の応募意思をご確認いただけますでしょうか。応募可能な場合は、必要書類・選考手続きについてご連絡ください。";
      openModal("scout-modal");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  async function submitScout(e){
    e.preventDefault();const btn=$("scout-submit");setBusy(btn,true,"送信中…");
    try{
      const payload={candidateId:$("scout-candidate-select").value,jobId:$("scout-job").value,message:$("scout-message").value.trim()};
      const r=STATE.scoutMode==="apply"
        ? await request("businessApplyManagedCandidate",payload)
        : await request("businessSendScout",payload);
      closeModal("scout-modal");showToast(r.message||"送信しました。");
      if(r.roomId){location.href="messages.html?room="+encodeURIComponent(r.roomId);}
    }catch(err){showToast(err.message);handleAuthError(err);}
    finally{setBusy(btn,false);}
  }
  function openModal(id){$(id).classList.add("open");$(id).setAttribute("aria-hidden","false");document.body.style.overflow="hidden";}
  function closeModal(id){$(id).classList.remove("open");$(id).setAttribute("aria-hidden","true");if(!document.querySelector(".modal-backdrop.open"))document.body.style.overflow="";}
  function setBusy(button,busy,label){button.disabled=busy;if(busy){button.dataset.oldLabel=button.textContent;button.textContent=label||"処理中…";}else{button.textContent=button.dataset.oldLabel||button.textContent;}}
  function renderJobs(){
    const list=STATE.tab==="saved"
      ? STATE.savedJobs.map(s=>STATE.jobs.find(j=>String(j.id)===String(s.id))).filter(Boolean)
      : STATE.jobs;
    $("results-count").textContent=`${list.length} 件`;
    $("results-title").textContent=STATE.tab==="saved"?"保存した求人":"公開中の求人";
    $("results-caption").textContent=STATE.tab==="saved"?"保存した案件を確認できます。":"条件に合う案件を表示します。";
    if(!list.length){
      $("job-list").innerHTML=`<div class="empty-state"><b>${STATE.tab==="saved"?"保存した求人はありません":"該当する求人はありません"}</b><p>${STATE.tab==="saved"?"求人詳細から保存できます。":"検索条件を変更してください。"}</p></div>`;
      return;
    }
    $("job-list").innerHTML=list.map(job=>{
      const saved=STATE.savedJobs.some(x=>String(x.id)===String(job.id));
      const regular=String(job.employmentType||"").includes("正社員");
      const price=regular?money(job.salary,"給与条件確認"):money(job.amount,"条件確認");
      return `<article class="job-card" data-id="${esc(job.id)}">
        <div class="job-card-top"><span class="job-tag">${esc(job.businessType||"求人案件")}</span>
          <button class="save-job ${saved?"saved":""}" data-save="${esc(job.id)}" aria-label="${saved?"保存解除":"求人を保存"}">${saved?"★":"☆"}</button></div>
        <h3>${esc(job.title)}</h3>
        <div class="job-meta"><span>${esc(job.jobType||"職種未設定")}</span><span>・</span><span>${esc(job.location||"勤務地未設定")}</span></div>
        <div class="job-card-foot"><span>${esc(job.employmentType||"")}</span><span>${esc(price)}</span><b>詳細を見る →</b></div>
      </article>`;
    }).join("");
    $("job-list").querySelectorAll(".job-card").forEach(card=>{
      card.addEventListener("click",e=>{
        if(e.target.closest("[data-save]"))return;
        showDetail(card.dataset.id);
      });
    });
    $("job-list").querySelectorAll("[data-save]").forEach(btn=>{
      btn.addEventListener("click",e=>{e.stopPropagation();toggleSaved(btn.dataset.save);});
    });
  }
  async function loadJobs(){
    $("job-list").innerHTML='<div class="empty-state"><div class="loading-spinner"></div><b>求人情報を読み込んでいます</b></div>';
    try{
      const filters={q:$("search-query").value.trim(),businessType:$("business-type").value,location:$("location-query").value.trim()};
      STATE.jobs=await request("listBusinessJobs",{filters})||[];
      if(STATE.tab==="all")renderJobs();
      else await loadSavedJobs();
      notify("求人情報を更新しました。");
    }catch(e){
      $("job-list").innerHTML=`<div class="empty-state"><b>求人情報を取得できません</b><p>${esc(e.message)}</p></div>`;
      handleAuthError(e);
    }
  }
  async function loadSavedJobs(){
    STATE.savedJobs=await request("getBusinessSavedJobs")||[];
    const missing=STATE.savedJobs.filter(s=>!STATE.jobs.some(j=>String(j.id)===String(s.id)));
    for(const s of missing){
      try{const j=await request("getBusinessJob",{jobId:s.id});if(j)STATE.jobs.push(j);}catch(_e){}
    }
    renderJobs();
  }
  async function switchTab(tab){switchWorkspace(tab);}
  async function toggleSaved(jobId){
    try{
      const exists=STATE.savedJobs.some(x=>String(x.id)===String(jobId));
      if(exists)await request("removeBusinessSavedJob",{jobId});
      else await request("saveBusinessJob",{jobId});
      await loadSavedJobs();
      if(STATE.tab==="all")renderJobs();
      if(STATE.selectedJob&&String(STATE.selectedJob.id)===String(jobId))updateDetailSaveButton();
      showToast(exists?"保存を解除しました。":"求人を保存しました。");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  function updateDetailSaveButton(){
    const btn=$("detail-save");
    if(!btn||!STATE.selectedJob)return;
    const saved=STATE.savedJobs.some(x=>String(x.id)===String(STATE.selectedJob.id));
    btn.textContent=saved?"保存を解除":"求人を保存";
  }
  async function showDetail(id){
    try{
      const job=await request("getBusinessJob",{jobId:id});
      STATE.selectedJob=job;
      const regular=String(job.employmentType||"").includes("正社員");
      const bpo=!!job.isBpo||String(job.businessType||"").toUpperCase().includes("BPO");
      const base=[["事業区分",job.businessType],["職種",job.jobType],["雇用形態",job.employmentType]];
      const compensation=regular
        ? [["給与",job.salary],["報酬額（紹介手数料）",job.rewardAmount],["交通費",job.transport]]
        : (bpo?[["貴社卸単価",job.wholesaleUnit||job.amount],["交通費",job.transport]]:[["給与",job.salary],["交通費",job.transport]]);
      const conditions=[["稼働時間",job.hours],["勤務時間帯",job.schedule],["勤務地",job.location],["最寄駅",job.station],["リモート条件",job.remote],["休日",job.holidays],["勤務開始日",job.startDate],["募集終了日",job.endDate]];
      const panel=items=>items.filter(x=>String(x[1]||"").trim()!=="").map(x=>`<div class="detail-item"><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join("");
      const section=(title,value)=>value?`<section class="detail-section"><h4>${esc(title)}</h4><p>${esc(value)}</p></section>`:"";
      const seekerNote=bpo?"求職者へ提出する際は、候補者に提示する時給に合わせて給与欄を調整してご活用ください。":"求職者へ提出する際は、掲載内容をご確認のうえ、候補者への求人案内にご活用ください。";
      $("job-detail").innerHTML=`
        <div class="detail-kicker">JOB DETAIL / ${esc(job.id)}</div><h2 class="detail-title">${esc(job.title)}</h2>
        <div class="detail-tags"><span>${esc(job.businessType)}</span><span>${esc(job.employmentType)}</span></div>
        <h3 class="detail-heading">基本情報</h3><div class="detail-grid">${panel(base)}</div>
        <h3 class="detail-heading">給与・報酬</h3><div class="detail-grid">${panel(compensation)}</div>
        <p class="detail-note">※給与・報酬額は内定時に確定。金額は税込表示。</p>
        ${regular?'<p class="detail-note">注意：貴社報酬は、上記金額より貴社契約手数料にてお支払いいたします。</p>':`<p class="detail-note">${esc(seekerNote)}</p>`}
        <h3 class="detail-heading">勤務条件</h3><div class="detail-grid">${panel(conditions)}</div>
        ${section("仕事内容",job.description)}${section("応募条件",job.requirements)}
        ${section("必須スキル",job.mustSkills)}${section("歓迎スキル",job.preferredSkills)}
        ${section("年齢条件",job.age)}${section("面談回数・選考",job.interview)}${section("提出書類",job.documents)}
        <div class="detail-actions">
          <button class="button button-secondary" id="detail-save">求人を保存</button>
          <button class="button button-secondary" id="download-txt">TXTをダウンロード</button>
          <button class="button button-secondary" id="download-pdf">PDFをダウンロード</button>
          <button class="button button-secondary" id="detail-entry">自社の求職者をエントリーする</button>
          <button class="button button-primary" id="detail-inquiry">Version-Kへ問い合わせ</button>
        </div>`;
      $("detail-save").addEventListener("click",()=>toggleSaved(job.id));
      $("download-txt").addEventListener("click",()=>openDownloadOptions("txt"));
      $("download-pdf").addEventListener("click",()=>openDownloadOptions("pdf"));
      $("detail-inquiry").addEventListener("click",openInquiry);
      $("detail-entry").addEventListener("click",openRegisteredCandidateEntry);
      updateDetailSaveButton();
      openModal("job-modal");
    }catch(e){notify(e.message,true);handleAuthError(e);}
  }
  function openDownloadOptions(format){
    if(!STATE.selectedJob)return;
    STATE.downloadFormat=format;
    $("download-audience").value="business";
    $("download-amount").value="";
    updateDownloadFields();
    closeModal("job-modal");openModal("download-modal");
  }
  function updateDownloadFields(){
    const job=STATE.selectedJob||{};
    const audience=$("download-audience").value;
    const bpo=!!job.isBpo||String(job.businessType||"").toUpperCase().includes("BPO")||String(job.jobType||"").toUpperCase().includes("BPO");
    const needsAmount=bpo&&audience==="jobseeker";
    $("download-amount-box").hidden=!needsAmount;
    $("download-amount").required=needsAmount;
    $("download-amount").value="";
    $("download-amount-label").textContent="求職者向け給与（時給・今回のダウンロードのみ）";
    $("download-amount").placeholder="例：時給1,500円";
    $("download-amount-notice").textContent="元の貴社卸単価を上限として時給を設定できます。入力した金額は今回のダウンロードにのみ反映されます。";
  }
  async function executeDownload(){
    const job=STATE.selectedJob;if(!job)return;
    const audience=$("download-audience").value;
    const bpo=!!job.isBpo||String(job.businessType||"").toUpperCase().includes("BPO")||String(job.jobType||"").toUpperCase().includes("BPO");
    const needsAmount=bpo&&audience==="jobseeker";
    const requestedAmount=needsAmount?$("download-amount").value.trim():null;
    if(needsAmount&&!requestedAmount){showToast("求職者向け給与（時給）を入力してください。");return;}
    const btn=$("download-execute");setBusy(btn,true,"作成中…");
    try{
      if(STATE.downloadFormat==="txt"){
        const r=await request("downloadBusinessJobText",{jobId:job.id,audience,requestedAmount});
        const binary=atob(r.base64);const bytes=new Uint8Array(binary.length);
        for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
        const blob=new Blob([bytes],{type:r.mimeType||"text/plain;charset=utf-8"});
        const url=URL.createObjectURL(blob);const a=document.createElement("a");
        a.href=url;a.download=r.fileName||`${job.id}_求人票.txt`;document.body.appendChild(a);a.click();a.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url),1500);
      }else{
        const r=await request("downloadBusinessJobPdf",{jobId:job.id,audience,requestedAmount});
        const w=window.open(r.url,"_blank","noopener");
        if(!w&&r.downloadUrl)location.href=r.downloadUrl;
      }
      closeModal("download-modal");showToast("求人票を作成しました。");
    }catch(e){showToast(e.message);handleAuthError(e);}
    finally{setBusy(btn,false);}
  }
  async function openRegisteredCandidateEntry(){
    if(!STATE.selectedJob)return;
    const host=$("registered-entry-candidate");
    const status=$("registered-entry-status");
    const submit=$("registered-entry-submit");
    status.textContent="自社登録求職者を確認しています…";
    submit.disabled=true;
    $("registered-entry-job").textContent=`対象求人：${STATE.selectedJob.title}（${STATE.selectedJob.id}）`;
    try{
      STATE.registeredCandidates=await request("businessListRegisteredCandidates")||[];
      if(!STATE.registeredCandidates.length){
        host.innerHTML='<option value="">自社登録求職者がいません</option>';
        status.textContent="先に自社登録求職者を登録してください。登録後、この求人からエントリーできます。";
        submit.disabled=true;
      }else{
        host.innerHTML='<option value="">求職者を選択してください</option>'+STATE.registeredCandidates.map(c=>{
          const area=[c.prefecture,c.city].filter(Boolean).join(" ");
          const meta=[c.age?`${c.age}歳`:"年齢未登録",area].filter(Boolean).join("｜");
          return `<option value="${esc(c.candidateId)}">${esc(c.name)}${meta?`｜${esc(meta)}`:""}</option>`;
        }).join("");
        status.textContent="応募する求職者を選択し、本人の応募意思を確認してからエントリーしてください。";
        submit.disabled=false;
      }
      $("registered-entry-consent").checked=false;
      closeModal("job-modal");
      openModal("registered-entry-modal");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  async function submitRegisteredCandidateEntry(event){
    event.preventDefault();
    if(!STATE.selectedJob)return;
    const candidateId=$("registered-entry-candidate").value;
    if(!candidateId){showToast("エントリーする求職者を選択してください。");return;}
    if(!$("registered-entry-consent").checked){showToast("求職者本人の応募意思を確認してください。");return;}
    const btn=$("registered-entry-submit");
    setBusy(btn,true,"エントリー中…");
    try{
      const result=await request("businessApplyRegisteredCandidate",{candidateId,jobId:STATE.selectedJob.id});
      closeModal("registered-entry-modal");
      const status=result.status?`（${result.status}）`:"";
      showToast(`${result.message||"エントリーを受け付けました。"}${status}`);
    }catch(e){showToast(e.message);handleAuthError(e);}
    finally{setBusy(btn,false);}
  }
  async function openScout(){
    if(!STATE.selectedJob)return;
    try{
      const eligible=await getEligibleOwnJobsForScout();
      if(!eligible.length){showToast("スカウトに使用できる自社求人がありません。自社求人を登録し、Admin承認後にご利用ください。");return;}
      const candidates=STATE.candidates.length?STATE.candidates:(await request("businessListCandidates",{})||[]);
      STATE.candidates=candidates;
      if(!candidates.length){showToast("公開中の求職者はいません。");return;}
      $("scout-candidate-select").innerHTML=candidates.map((c,i)=>`<option value="${esc(c.candidateId)}">匿名プロフィール ${i+1}｜${esc(c.profile&&c.profile.age?c.profile.age+"歳":"年齢未登録")}｜${esc(c.profile&&c.profile.location||"居住地未登録")}</option>`).join("");
      $("scout-job").innerHTML=eligible.map(j=>`<option value="${esc(j.id)}">${esc(j.title)}（${esc(j.id)}）</option>`).join("");
      if(eligible.some(j=>String(j.id)===String(STATE.selectedJob.id)))$("scout-job").value=STATE.selectedJob.id;
      $("scout-message").value="求人にご興味があれば、メッセージでお話しできればと思います。";
      closeModal("job-modal");openModal("scout-modal");
    }catch(e){showToast(e.message);handleAuthError(e);}
  }
  function openInquiry(){
    if(!STATE.selectedJob)return;
    $("inquiry-form").reset();
    $("inquiry-job-label").textContent=`対象求人：${STATE.selectedJob.title}（${STATE.selectedJob.id}）`;
    closeModal("job-modal");openModal("inquiry-modal");
  }
  async function submitInquiry(event){
    event.preventDefault();
    if(!STATE.selectedJob)return;
    const btn=$("inquiry-submit");setBusy(btn,true,"送信中…");
    try{
      const r=await request("submitBusinessInquiry",{
        jobId:STATE.selectedJob.id,
        contactName:$("inquiry-contact").value.trim(),
        phone:$("inquiry-phone").value.trim(),
        message:$("inquiry-message").value.trim()
      });
      closeModal("inquiry-modal");
      showToast(`${r.message||"問い合わせを受け付けました。"} 問い合わせ番号：${r.inquiryId||""}`);
    }catch(e){showToast(e.message);handleAuthError(e);}
    finally{setBusy(btn,false);}
  }
  function handleAuthError(e){
    if(/ログイン情報|Google認証|有効期限|再ログイン|利用登録がありません|権限がありません/.test(e.message||"")){
      ShokubureAPI.clearCredential();
      window.setTimeout(()=>location.replace("login.html"),900);
    }
  }

  async function loadBusinessAccountSettings(){
    try{
      const d=await request("businessGetAccountSettings");
      STATE.accountSettings=d;
      $("businessCurrentEmail").value=d.email||"";
      $("businessCompanyName").value=d.companyName||"";
      $("businessStaffName").value=d.staffName||"";
      $("businessPhone").value=d.phone||"";
      $("businessWebsite").value=d.website||"";
    }catch(e){notify(e.message,true);handleAuthError(e);}
  }
  async function sendBusinessEmailChangeCode(){
    const b=$("businessSendEmailCode");b.disabled=true;b.textContent="送信中…";
    try{
      const newEmail=$("businessNewEmail").value.trim().toLowerCase();
      if(!newEmail)throw new Error("変更後のログインIDを入力してください。");
      const r=await request("businessRequestEmailChangeCode",{newEmail});
      $("businessEmailCodeStatus").textContent=r.message||"確認コードを送信しました。";
      showToast(r.message||"確認コードを送信しました。");
    }catch(e){$("businessEmailCodeStatus").textContent=e.message;notify(e.message,true);}
    finally{b.disabled=false;b.textContent="変更先へ確認コードを送信";}
  }
  async function saveBusinessAccountSettings(e){
    e.preventDefault();const b=$("businessAccountSettingsSave");b.disabled=true;b.textContent="更新中…";
    try{
      const newPassword=$("businessNewPassword").value;
      if(newPassword&&newPassword!==$("businessNewPasswordConfirm").value)throw new Error("新しいパスワードが一致しません。");
      if(newPassword&&newPassword.length<12)throw new Error("新しいパスワードは12文字以上にしてください。");
      const payload={
        currentPassword:$("businessCurrentPassword").value,
        newEmail:$("businessNewEmail").value.trim().toLowerCase(),
        emailChangeCode:$("businessEmailChangeCode").value.trim(),
        newPassword,
        companyName:$("businessCompanyName").value.trim(),
        staffName:$("businessStaffName").value.trim(),
        phone:$("businessPhone").value.trim(),
        website:$("businessWebsite").value.trim()
      };
      const r=await request("businessUpdateAccountSettings",payload);
      ShokubureAPI.setSession(r);
      $("businessCurrentEmail").value=r.email||payload.newEmail;
      ["businessNewEmail","businessEmailChangeCode","businessCurrentPassword","businessNewPassword","businessNewPasswordConfirm"].forEach(id=>$(id).value="");
      STATE.user=await request("getCurrentBusinessUser");
      $("user-company").textContent=STATE.user.companyName||payload.companyName;
      $("user-email").textContent=STATE.user.email||r.email;
      $("user-avatar").textContent=(STATE.user.companyName||"P").slice(0,1);
      $("businessAccountSettingsStatus").textContent=r.message||"アカウント情報を更新しました。";
      showToast(r.message||"アカウント情報を更新しました。");
    }catch(err){
      $("businessAccountSettingsStatus").textContent=err.message;
      notify(err.message,true);handleAuthError(err);
    }finally{b.disabled=false;b.textContent="アカウント情報を更新";}
  }

  async function init(){
    try{
      const me=await request("getCurrentBusinessUser");
      if(!me||!me.authenticated)throw new Error(me&&me.message||"利用権限がありません。");
      STATE.user=me;
      $("user-company").textContent=me.companyName||"パートナー";
      $("user-email").textContent=me.email||"";
      $("user-avatar").textContent=(me.companyName||"P").slice(0,1);
      await loadSavedJobs();
      await loadJobs();
      const requestedWorkspace=new URLSearchParams(location.search).get("workspace");
      if(requestedWorkspace==="saved")await switchTab("saved");
      else if(["own","candidates","registeredCandidates","sharedCandidates","accountSettings"].includes(requestedWorkspace))switchWorkspace(requestedWorkspace);
    }catch(e){
      $("job-list").innerHTML=`<div class="empty-state"><b>ログイン・利用権限を確認できません</b><p>${esc(e.message)}</p></div>`;
      notify(e.message,true);handleAuthError(e);
    }
  }
  init();
});
