/* 職ブレ-Business- DM：求職者ページと統一した2ペインUI。既存GAS APIを利用。 */
(()=> {
  "use strict";
  const $=id=>document.getElementById(id);
  const state={rooms:[],roomId:"",busy:false,loadingRooms:false,loadingMessages:false};
  const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const api=(action,payload={})=>ShokubureAPI.request(action,payload);
  const dateLabel=value=>{
    if(!value)return "";
    const d=new Date(value);
    return Number.isNaN(d.getTime())?String(value):d.toLocaleString("ja-JP",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
  };
  const ownEmail=()=>String(localStorage.getItem("shokubure_business_email")||sessionStorage.getItem("shokubure_business_email")||"").trim().toLowerCase();
  const setStatus=(message,error=false)=>{$("status").textContent=message||"";$("status").classList.toggle("is-error",!!error);};
  const setComposerEnabled=enabled=>{$("messageText").disabled=!enabled;$("sendButton").disabled=!enabled;};
  const setMobileConversation=show=>{
    $("messengerLayout").classList.toggle("mobile-conversation-open",!!show);
  };
  const sidebar=$("messagingSidebar");
  const sidebarToggle=$("messagingSidebarToggle");
  if(sidebarToggle&&sidebar){
    sidebarToggle.addEventListener("click",()=>{
      const opened=sidebar.classList.toggle("open");
      sidebarToggle.setAttribute("aria-expanded",String(opened));
    });
    document.addEventListener("click",event=>{
      if(window.innerWidth<=760&&sidebar.classList.contains("open")&&!sidebar.contains(event.target)&&!sidebarToggle.contains(event.target)){
        sidebar.classList.remove("open");sidebarToggle.setAttribute("aria-expanded","false");
      }
    });
  }
  const logoutButton=$("logout-button");
  if(logoutButton)logoutButton.addEventListener("click",()=>{
    if(window.ShokubureAPI&&typeof ShokubureAPI.clearCredential==="function")ShokubureAPI.clearCredential();
    location.replace("business-login.html");
  });
  function renderRooms(){
    const host=$("rooms");
    if(!state.rooms.length){host.innerHTML='<div class="messenger-empty">メッセージ可能なトークはまだありません。<small>応募・スカウト承諾・法人間オファー後にメッセージを開始できます。</small></div>';return;}
    host.innerHTML=state.rooms.map(r=>{
      const active=String(r.roomId)===String(state.roomId);
      const who=r.candidateName||r.companyName||"メッセージ相手";
      const unread=Number(r.unread)||0;
      return `<button type="button" class="thread-item${active?" is-active":""}" data-room="${esc(r.roomId)}" aria-pressed="${active}">
        <span class="thread-item-top"><span class="thread-name">${esc(who)}</span>${unread>0?`<span class="unread-count" aria-label="未読${unread}件">${unread>99?"99+":unread}</span>`:""}</span>
        <span class="thread-job">${esc(r.jobTitle||"求人名未設定")}</span>
        <span class="thread-preview">${esc(r.lastMessage||"メッセージはまだありません")}</span>
        <span class="thread-date">${esc(dateLabel(r.lastMessageAt))}</span>
      </button>`;
    }).join("");
    host.querySelectorAll("[data-room]").forEach(btn=>btn.addEventListener("click",()=>openRoom(btn.dataset.room)));
  }
  function renderMessages(rows){
    const email=ownEmail();
    if(!Array.isArray(rows)||!rows.length){$("messages").innerHTML='<div class="messenger-empty">最初のメッセージを送って会話を始めましょう。</div>';return;}
    $("messages").innerHTML=rows.map(m=>{
      const senderEmail=String(m.senderEmail||"").trim().toLowerCase();
      const isMine=!!email&&senderEmail===email;
      return `<div class="message-row${isMine?" is-mine":""}"><article class="message-bubble"><div class="message-meta"><strong>${esc(m.senderName||m.senderRole||"相手")}</strong><span>${esc(dateLabel(m.sentAt))}</span></div><p class="message-body">${esc(m.body||"")}</p></article></div>`;
    }).join("");
    const stream=$("messages");stream.scrollTop=stream.scrollHeight;
  }
  async function loadRooms({preserve=true,openFirst=false}={}){
    if(state.loadingRooms)return;
    state.loadingRooms=true;
    const host=$("rooms");
    if(!state.rooms.length)host.innerHTML='<div class="messenger-empty">トークを読み込んでいます…</div>';
    try{
      const result=await api("listDmRooms");
      state.rooms=Array.isArray(result)?result:[];
      renderRooms();
      if(!state.rooms.length){
        state.roomId="";$("roomTitle").textContent="トークがありません";$("roomSubtitle").textContent="応募・スカウト承諾・法人間オファー後にメッセージを開始できます。";
        $("messages").innerHTML='<div class="messenger-empty">メッセージ可能なトークはまだありません。</div>';
        renderCandidateProfile(null);
        setComposerEnabled(false);setMobileConversation(false);return;
      }
      const exists=state.rooms.some(r=>String(r.roomId)===String(state.roomId));
      if((!preserve||!exists||openFirst)&&!state.roomId||(!preserve||!exists||openFirst)){
        const requested=new URLSearchParams(location.search).get("room");
        const target=state.rooms.find(r=>String(r.roomId)===String(requested))||state.rooms[0];
        await openRoom(target.roomId);
      }else if(state.roomId){
        const selected=state.rooms.find(r=>String(r.roomId)===String(state.roomId));
        if(selected){$("roomTitle").textContent=selected.candidateName||selected.companyName||"メッセージ";$("roomSubtitle").textContent=selected.jobTitle||"求人情報";}
      }
      setStatus("");
    }catch(e){host.innerHTML=`<div class="messenger-empty">${esc(e.message||"トークを読み込めませんでした")}</div>`;setStatus(e.message,true);}
    finally{state.loadingRooms=false;}
  }

  function renderCandidateProfile(data){
    const panel=$("candidateProfilePanel");
    if(!panel)return;
    if(!data||!data.isCorporateProxy){panel.hidden=true;return;}
    const p=data.profile||{};
    const fields=Array.isArray(data.fields)?data.fields:[];
    const label=data.accessRole==="法人窓口"?"登録法人向け・詳細情報":"オファー法人向け・匿名情報";
    $("candidateProfileTitle").textContent=data.accessRole==="法人窓口"?(p.name||"登録求職者情報"):"匿名求職者プロフィール";
    $("candidateProfileAccess").textContent=label;
    $("candidateProfileFields").innerHTML=fields.map(f=>{
      const value=p[f.key];
      if(value===undefined||value===null||String(value).trim()==="")return "";
      return `<dl class="candidate-profile-field${f.wide?" wide":""}"><dt>${esc(f.label)}</dt><dd>${esc(value)}</dd></dl>`;
    }).join("")||'<div class="messenger-empty">表示できる求職者情報がありません。</div>';
    $("candidateProfileNotice").textContent=data.accessRole==="法人窓口"
      ?"自社が登録した求職者の管理情報です。本人の意思確認と適切な情報管理を行ってください。"
      :"匿名プロフィールです。氏名・連絡先・詳細住所は本人の追加同意がない限り表示されません。";
    panel.hidden=false;
  }

  async function openRoom(id){
    if(!id||state.loadingMessages)return;
    state.roomId=String(id);renderRooms();setComposerEnabled(false);setMobileConversation(true);
    $("messages").innerHTML='<div class="messenger-empty">メッセージを読み込んでいます…</div>';
    const selected=state.rooms.find(r=>String(r.roomId)===state.roomId)||{};
    $("roomTitle").textContent=selected.candidateName||selected.companyName||"メッセージ";
    $("roomSubtitle").textContent=selected.jobTitle||"求人情報";
    state.loadingMessages=true;
    try{
      const [rows]=await Promise.all([api("getDmMessages",{roomId:state.roomId}),api("markDmRead",{roomId:state.roomId})]);
      if(selected.roomType==="法人間代理"){
        try{renderCandidateProfile(await api("getCorporateProxyCandidateProfile",{roomId:state.roomId}));}
        catch(profileError){renderCandidateProfile(null);setStatus("求職者情報を取得できませんでした："+(profileError.message||"権限またはデータを確認してください"),true);}
      }else{renderCandidateProfile(null);}
      renderMessages(rows);
      setComposerEnabled(true);setStatus("");
      const room=state.rooms.find(r=>String(r.roomId)===state.roomId);if(room)room.unread=0;renderRooms();
      $("messageText").focus({preventScroll:true});
    }catch(e){$("messages").innerHTML=`<div class="messenger-empty">${esc(e.message||"メッセージを読み込めませんでした")}</div>`;setStatus(e.message,true);}
    finally{state.loadingMessages=false;}
  }
  $("refreshRooms").addEventListener("click",()=>loadRooms({preserve:true}));
  $("backToRooms").addEventListener("click",()=>setMobileConversation(false));
  $("sendForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!state.roomId||state.busy)return;
    const message=$("messageText").value.trim();if(!message)return;
    state.busy=true;$("sendButton").disabled=true;$("sendButton").textContent="送信中…";
    try{
      await api("sendDmMessage",{roomId:state.roomId,message});
      $("messageText").value="";
      // 送信後は選択中の会話を維持したまま履歴と一覧を更新する。
      const id=state.roomId;
      const [rows,rooms]=await Promise.all([api("getDmMessages",{roomId:id}),api("listDmRooms")]);
      state.rooms=Array.isArray(rooms)?rooms:state.rooms;
      renderMessages(rows);renderRooms();setStatus("メッセージを送信しました。");
    }catch(err){setStatus(err.message,true);}
    finally{state.busy=false;$("sendButton").textContent="送信";$("sendButton").disabled=!state.roomId;}
  });
  if(!window.ShokubureAPI||!ShokubureAPI.credential()){location.replace("business-login.html");return;}
  loadRooms({preserve:false});
})();
