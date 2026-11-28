/* 職ブレ-Business- DM画面：一覧と会話を分離した2ペインUI */
(()=> {
  "use strict";
  const $=id=>document.getElementById(id);
  const state={rooms:[],roomId:"",busy:false};
  const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const api=(action,payload={})=>ShokubureAPI.request(action,payload);
  const dateLabel=value=>{
    if(!value)return "";
    const d=new Date(value);
    return Number.isNaN(d.getTime())?String(value):d.toLocaleString("ja-JP",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
  };
  const setStatus=(message,error=false)=>{$("status").textContent=message||"";$("status").classList.toggle("is-error",!!error);};
  const setComposerEnabled=enabled=>{$("messageText").disabled=!enabled;$("sendButton").disabled=!enabled;};
  function renderRooms(){
    const host=$("rooms");
    if(!state.rooms.length){host.innerHTML='<div class="messenger-empty">メッセージ可能なトークはまだありません。</div>';return;}
    host.innerHTML=state.rooms.map(r=>{
      const active=r.roomId===state.roomId;
      const who=r.candidateName||r.companyName||"メッセージ相手";
      return `<button type="button" class="thread-item${active?" is-active":""}" data-room="${esc(r.roomId)}" aria-pressed="${active}">
        <span class="thread-item-top"><span class="thread-name">${esc(who)}</span>${Number(r.unread)>0?`<span class="unread-count">${Number(r.unread)}</span>`:""}</span>
        <span class="thread-job">${esc(r.jobTitle||"求人名未設定")}</span>
        <span class="thread-preview">${esc(r.lastMessage||"メッセージはまだありません")}</span>
        <span class="thread-date">${esc(dateLabel(r.lastMessageAt))}</span>
      </button>`;
    }).join("");
    host.querySelectorAll("[data-room]").forEach(btn=>btn.addEventListener("click",()=>openRoom(btn.dataset.room)));
  }
  async function loadRooms({preserve=true}={}){
    $("rooms").innerHTML='<div class="messenger-empty">トークを読み込んでいます…</div>';
    try{
      state.rooms=await api("listDmRooms")||[];
      renderRooms();
      if(!state.rooms.length){state.roomId="";$("roomTitle").textContent="トークがありません";$("roomSubtitle").textContent="応募またはスカウト承諾後にメッセージを開始できます。";$("messages").innerHTML='<div class="messenger-empty">メッセージ可能なトークはまだありません。</div>';setComposerEnabled(false);return;}
      const exists=state.rooms.some(r=>r.roomId===state.roomId);
      if(!preserve||!exists){
        const requested=new URLSearchParams(location.search).get("room");
        const target=state.rooms.find(r=>r.roomId===requested)||state.rooms[0];
        await openRoom(target.roomId);
      }
    }catch(e){$("rooms").innerHTML=`<div class="messenger-empty">${esc(e.message)}</div>`;setStatus(e.message,true);}
  }
  async function openRoom(id){
    if(!id)return;
    state.roomId=id;renderRooms();setComposerEnabled(false);
    $("messages").innerHTML='<div class="messenger-empty">メッセージを読み込んでいます…</div>';
    const selected=state.rooms.find(r=>r.roomId===id)||{};
    $("roomTitle").textContent=selected.candidateName||selected.companyName||"メッセージ";
    $("roomSubtitle").textContent=selected.jobTitle||"求人情報";
    try{
      const [messages]=await Promise.all([api("getDmMessages",{roomId:id}),api("markDmRead",{roomId:id})]);
      $("messages").innerHTML=messages.length?messages.map(m=>{
        const mine=String(m.senderRole||"")==="企業" && String(m.senderName||"")==="";
        // senderEmail is the reliable ownership signal; the current account email is kept by the login flow.
        const ownEmail=localStorage.getItem("shokubure_business_email")||"";
        const isMine=ownEmail && String(m.senderEmail||"").toLowerCase()===ownEmail.toLowerCase();
        return `<div class="message-row${isMine?" is-mine":""}"><article class="message-bubble"><div class="message-meta"><strong>${esc(m.senderName||m.senderRole||"相手")}</strong><span>${esc(dateLabel(m.sentAt))}</span></div><p class="message-body">${esc(m.body)}</p></article></div>`;
      }).join(""):'<div class="messenger-empty">最初のメッセージを送って会話を始めましょう。</div>';
      $("messages").scrollTop=$("messages").scrollHeight;
      setComposerEnabled(true);setStatus("");
      const room=state.rooms.find(r=>r.roomId===id);if(room)room.unread=0;renderRooms();
    }catch(e){$("messages").innerHTML=`<div class="messenger-empty">${esc(e.message)}</div>`;setStatus(e.message,true);}
  }
  $("refreshRooms").addEventListener("click",()=>loadRooms({preserve:true}));
  $("sendForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!state.roomId||state.busy)return;
    const message=$("messageText").value.trim();if(!message)return;
    state.busy=true;$("sendButton").disabled=true;$("sendButton").textContent="送信中…";
    try{
      await api("sendDmMessage",{roomId:state.roomId,message});
      $("messageText").value="";await openRoom(state.roomId);await loadRooms({preserve:true});setStatus("メッセージを送信しました。");
    }catch(err){setStatus(err.message,true);}
    finally{state.busy=false;$("sendButton").textContent="送信";$("sendButton").disabled=!state.roomId;}
  });
  if(!window.ShokubureAPI||!ShokubureAPI.credential()){location.replace("business-login.html");return;}
  loadRooms({preserve:false});
})();
