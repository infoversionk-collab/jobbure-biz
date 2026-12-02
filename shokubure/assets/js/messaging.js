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
  function renderRoomActions(room){
    const wrap=$("roomActions"),decline=$("declineOfferButton"),withdraw=$("withdrawOfferButton"),remove=$("deleteRoomButton"),status=$("roomStatus");
    if(!wrap)return;
    if(!room){wrap.hidden=true;return;}
    const roomStatus=String(room.roomStatus||"有効");
    wrap.hidden=false;
    status.textContent=roomStatus==="辞退"?"オファー辞退済み":roomStatus==="取下げ"?"オファー取下げ済み":roomStatus==="有効"?"":"トーク終了";
    decline.hidden=!room.canDecline||roomStatus!=="有効";
    withdraw.hidden=!room.canWithdraw||roomStatus!=="有効";
    remove.hidden=!room.canDelete;
  }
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
      const relation=r.roomType==="法人間代理"?(r.accessRole==="法人窓口"?"オファーされた企業":"オファーした企業"):"通常DM";
      return `<button type="button" class="thread-item${active?" is-active":""}" data-room="${esc(r.roomId)}" aria-pressed="${active}">
        <span class="thread-item-top"><span class="thread-name">${esc(who)}</span>${unread>0?`<span class="unread-count" aria-label="未読${unread}件">${unread>99?"99+":unread}</span>`:""}</span>
        <span class="thread-job">${esc(r.jobTitle||"求人名未設定")}</span>
        ${r.roomType==="法人間代理"?`<span class="thread-state">${esc(relation)}</span>`:""}
        <span class="thread-preview">${esc(r.lastMessage||"メッセージはまだありません")}</span>
        ${r.roomStatus==="辞退"?'<span class="thread-state">オファー辞退済み</span>':r.roomStatus==="取下げ"?'<span class="thread-state">オファー取下げ済み</span>':""}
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
      const isSystem=String(m.senderRole||"")==="システム";
      const isMine=!isSystem&&!!email&&senderEmail===email;
      return `<div class="message-row${isMine?" is-mine":""}${isSystem?" is-system":""}"><article class="message-bubble"><div class="message-meta"><strong>${esc(m.senderName||m.senderRole||"相手")}</strong><span>${esc(dateLabel(m.sentAt))}</span></div><p class="message-body">${esc(m.body||"")}</p></article></div>`;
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
        renderCandidateProfile(null);renderRoomActions(null);
        setComposerEnabled(false);setMobileConversation(false);return;
      }
      const exists=state.rooms.some(r=>String(r.roomId)===String(state.roomId));
      if((!preserve||!exists||openFirst)&&!state.roomId||(!preserve||!exists||openFirst)){
        const requested=new URLSearchParams(location.search).get("room");
        const target=state.rooms.find(r=>String(r.roomId)===String(requested))||state.rooms[0];
        await openRoom(target.roomId);
      }else if(state.roomId){
        const selected=state.rooms.find(r=>String(r.roomId)===String(state.roomId));
        if(selected){$("roomTitle").textContent=selected.candidateName||selected.companyName||"メッセージ";$("roomSubtitle").textContent=[selected.roomType==="法人間代理"?(selected.accessRole==="法人窓口"?"オファーされた企業":"オファーした企業"):"通常DM",selected.jobTitle||"求人情報",selected.partnerCompanyName].filter(Boolean).join(" ／ ");renderRoomActions(selected);}
      }
      setStatus("");
    }catch(e){host.innerHTML=`<div class="messenger-empty">${esc(e.message||"トークを読み込めませんでした")}</div>`;setStatus(e.message,true);}
    finally{state.loadingRooms=false;}
  }

  function renderCandidateProfile(data,errorMessage=""){
    const panel=$("candidateProfilePanel");
    if(!panel)return;
    if(errorMessage){
      $("candidateProfileTitle").textContent="求職者情報を取得できません";
      $("candidateProfileAccess").textContent="API設定の確認が必要";
      $("candidateProfileFields").innerHTML=`<div class="profile-load-error">${esc(errorMessage)}</div>`;
      $("candidateProfileNotice").textContent="法人間プロフィールAPIが最新バージョンでデプロイされているか確認してください。";
      panel.hidden=false;
      return;
    }
    if(!data||(!data.isCorporateProxy&&!data.isCandidateProfile)){panel.hidden=true;return;}
    const p=data.profile||{};
    const fields=Array.isArray(data.fields)?data.fields:[];
    const isOwner=data.accessRole==="法人窓口"||data.accessRole==="登録法人";
    const label=isOwner?"オファーされた企業｜自社登録・詳細情報":data.isCandidateProfile?"オファーした企業｜通常登録・匿名情報":"オファーした企業｜匿名プロフィール";
    $("candidateProfileTitle").textContent=isOwner?(p.name||"登録求職者情報"):"匿名求職者";
    $("candidateProfileAccess").textContent=label;
    $("candidateProfileFields").innerHTML=fields.map(f=>{
      const value=p[f.key];
      if(value===undefined||value===null||String(value).trim()==="")return "";
      return `<dl class="candidate-profile-field${f.wide?" wide":""}"><dt>${esc(f.label)}</dt><dd>${esc(value)}</dd></dl>`;
    }).join("")||'<div class="messenger-empty">表示できる求職者情報がありません。</div>';
    $("candidateProfileNotice").textContent=isOwner
      ?"オファーされた企業（求職者の登録法人）向けの詳細情報です。本人の意思確認と適切な情報管理を行ってください。"
      :data.isCandidateProfile?"オファーした企業向けの通常登録求職者の匿名プロフィールです。氏名・連絡先・詳細住所は表示していません。":"オファーした企業向けの匿名プロフィールです。氏名・連絡先・詳細住所は本人の追加同意がない限り表示されません。";
    panel.hidden=false;
  }

  async function openRoom(id){
    if(!id||state.loadingMessages)return;
    state.roomId=String(id);renderRooms();setComposerEnabled(false);setMobileConversation(true);
    $("messages").innerHTML='<div class="messenger-empty">メッセージを読み込んでいます…</div>';
    const selected=state.rooms.find(r=>String(r.roomId)===state.roomId)||{};
    $("roomTitle").textContent=selected.candidateName||selected.companyName||"メッセージ";
    $("roomSubtitle").textContent=[selected.roomType==="法人間代理"?(selected.accessRole==="法人窓口"?"オファーされた企業":"オファーした企業"):"通常DM",selected.jobTitle||"求人情報",selected.partnerCompanyName].filter(Boolean).join(" ／ ");
    renderRoomActions(selected);
    if(String(selected.roomStatus||"有効")==="辞退")setComposerEnabled(false);
    state.loadingMessages=true;
    try{
      const roomId=state.roomId;
      const messagesPromise=api("getDmMessages",{roomId});
      const profilePromise=api("getCorporateProxyCandidateProfile",{roomId}).then(data=>({data})).catch(error=>({error}));
      const [rows,profileResult]=await Promise.all([messagesPromise,profilePromise]);
      // 既読更新は会話表示を待たせずバックグラウンドで実行する。
      api("markDmRead",{roomId}).catch(()=>{});
      if(profileResult.error){
        renderCandidateProfile(null,profileResult.error.message||"プロフィールAPIに接続できません。");
      }else{
        renderCandidateProfile(profileResult.data);
      }
      renderMessages(rows);
      const room=state.rooms.find(r=>String(r.roomId)===roomId);
      const canWrite=!!room&&String(room.roomStatus||"有効")==="有効";
      setComposerEnabled(canWrite);
      if(room){room.unread=0;renderRoomActions(room);}
      renderRooms();
      if(profileResult.error){
        setStatus("求職者プロフィールAPIを取得できません。GAS側のAPI実装・デプロイ状態を確認してください。",true);
      }else{setStatus("");}
      $("messageText").focus({preventScroll:true});
    }catch(e){$("messages").innerHTML=`<div class="messenger-empty">${esc(e.message||"メッセージを読み込めませんでした")}</div>`;setStatus(e.message,true);}
    finally{state.loadingMessages=false;}
  }
  $("declineOfferButton").addEventListener("click",async()=>{
    const room=state.rooms.find(r=>String(r.roomId)===String(state.roomId));
    if(!room||!room.canDecline||state.busy)return;
    if(!confirm("このオファーを辞退しますか？\n辞退状態はオファーを送った法人にも反映されます。"))return;
    state.busy=true;$("declineOfferButton").disabled=true;
    try{
      await api("businessDeclineCorporateOffer",{roomId:state.roomId});
      room.roomStatus="辞退";room.canDecline=false;
      const rows=await api("getDmMessages",{roomId:state.roomId});
      renderMessages(rows);renderRoomActions(room);setComposerEnabled(false);renderRooms();
      setStatus("オファーを辞退しました。相手法人にも反映されています。");
    }catch(err){setStatus(err.message||"辞退処理に失敗しました。",true);}
    finally{state.busy=false;$("declineOfferButton").disabled=false;}
  });
  $("withdrawOfferButton").addEventListener("click",async()=>{
    const room=state.rooms.find(r=>String(r.roomId)===String(state.roomId));
    if(!room||!room.canWithdraw||state.busy)return;
    if(!confirm("このオファーを取り下げますか？\\n取り下げ状態は登録法人側にも反映されます。"))return;
    state.busy=true;$("withdrawOfferButton").disabled=true;
    try{
      await api("businessWithdrawCorporateOffer",{roomId:state.roomId});
      room.roomStatus="取下げ";room.canWithdraw=false;
      const rows=await api("getDmMessages",{roomId:state.roomId});
      renderMessages(rows);renderRoomActions(room);setComposerEnabled(false);renderRooms();
      setStatus("オファーを取り下げました。登録法人側にも反映されています。");
    }catch(err){setStatus(err.message||"オファーの取り下げに失敗しました。",true);}
    finally{state.busy=false;$("withdrawOfferButton").disabled=false;}
  });
  $("deleteRoomButton").addEventListener("click",async()=>{
    const roomId=state.roomId;
    if(!roomId||state.busy)return;
    if(!confirm("このトークを自社の一覧から削除しますか？\n相手側に「オファー・エントリーを辞退させていただきます。」と退出通知を送信します。\n相手側のトーク履歴は残ります。"))return;
    state.busy=true;$("deleteRoomButton").disabled=true;
    try{
      await api("businessDeleteDmRoom",{roomId});
      state.roomId="";
      setStatus("この法人のトーク一覧から削除しました。");
      await loadRooms({preserve:false,openFirst:true});
    }catch(err){setStatus(err.message||"トーク削除に失敗しました。",true);}
    finally{state.busy=false;$("deleteRoomButton").disabled=false;}
  });
  $("refreshRooms").addEventListener("click",()=>loadRooms({preserve:true}));
  $("backToRooms").addEventListener("click",()=>setMobileConversation(false));
  $("sendForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!state.roomId||state.busy)return;
    const message=$("messageText").value.trim();if(!message)return;
    state.busy=true;$("sendButton").disabled=true;$("sendButton").textContent="送信中…";
    try{
      await api("sendDmMessage",{roomId:state.roomId,message});
      $("messageText").value="";
      // 送信後は会話履歴だけ再取得し、全トーク一覧の再取得は行わない。
      const id=state.roomId;
      const rows=await api("getDmMessages",{roomId:id});
      const selectedRoom=state.rooms.find(room=>String(room.roomId)===String(id));
      if(selectedRoom){
        selectedRoom.lastMessage=message;
        selectedRoom.lastMessageAt=new Date().toISOString();
      }
      renderMessages(rows);renderRooms();setStatus("メッセージを送信しました。");
    }catch(err){setStatus(err.message,true);}
    finally{state.busy=false;$("sendButton").textContent="送信";const active=state.rooms.find(r=>String(r.roomId)===String(state.roomId));$("sendButton").disabled=!active||String(active.roomStatus||"有効")!=="有効";$("messageText").disabled=!active||String(active.roomStatus||"有効")!=="有効";}
  });
  if(!window.ShokubureAPI||!ShokubureAPI.credential()){location.replace("business-login.html");return;}
  loadRooms({preserve:false});
})();
