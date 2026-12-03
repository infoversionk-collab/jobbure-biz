document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".header-nav");
  if (toggle && nav) toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
});

/* Accessible tap-to-open navigation for all portal roles. */
(function(){
 function init(){
  var side=document.querySelector('#sidebar,#candidateSidebar,#admin-sidebar,#messagingSidebar');
  if(!side)return;
  var scrim=document.querySelector('.mobile-nav-scrim');
  if(!scrim){scrim=document.createElement('div');scrim.className='mobile-nav-scrim';scrim.setAttribute('aria-hidden','true');document.body.appendChild(scrim);}
  var buttons=[].slice.call(document.querySelectorAll('#sidebar-toggle,#candidateMenuToggle,#admin-sidebar-toggle,#messagingSidebarToggle,[data-mobile-menu-toggle]'));
  function setOpen(open){side.classList.toggle('open',open);scrim.classList.toggle('show',open);buttons.forEach(function(b){b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');});document.body.style.overflow=open?'hidden':'';}
  buttons.forEach(function(b){if(b.dataset.mobileBound)return;b.dataset.mobileBound='1';b.addEventListener('click',function(){setOpen(!side.classList.contains('open'));});});
  scrim.addEventListener('click',function(){setOpen(false);});
  side.addEventListener('click',function(e){if(e.target.closest('a,button')&&!e.target.closest('.menu-toggle,.app-menu-toggle,.candidate-menu-toggle,.messaging-menu-toggle')){if(window.matchMedia('(max-width:760px)').matches)setOpen(false);}});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')setOpen(false);});
  window.addEventListener('resize',function(){if(!window.matchMedia('(max-width:760px)').matches)setOpen(false);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
