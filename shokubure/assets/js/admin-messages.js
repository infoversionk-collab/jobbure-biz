(()=>{const $=id=>document.getElementById(id);let room='';const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));async function api(a,p={}){return ShokubureAPI.request(a,p)}async function load(){const a=await api('adminListDmRooms');$('rooms').innerHTML='<h3>全DMルーム</h3>'+a.map(x=>`<button data-id="${esc(x.roomId)}"><b>${esc(x.candidateName)} × ${esc(x.companyName)}</b><br>${esc(x.jobTitle)}<small>${esc(x.lastMessage||'')}</small></button>`).join('');$('rooms').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>open(b.dataset.id))}async function open(id){room=id;const a=await api('adminGetDmMessages',{roomId:id});$('messages').innerHTML=a.map(m=>`<div class="bubble ${m.senderRole==='管理者'?'admin':''}"><small>${esc(m.senderRole)}｜${esc(m.senderName)}｜${esc(m.sentAt)}</small><p>${esc(m.body)}</p></div>`).join('');$('title').textContent='DMルーム '+id} $('send').onsubmit=async e=>{e.preventDefault();if(!room)return;try{await api('adminSendDmMessage',{roomId:room,message:$('body').value});$('body').value='';await open(room)}catch(x){$('status').textContent=x.message}};load().catch(e=>$('status').textContent=e.message)})();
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
