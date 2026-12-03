/* 管理コンソールのナビゲーションとモバイル操作。業務APIには触れない。 */
(function(){
  'use strict';
  const sidebar=document.getElementById('admin-sidebar');
  const toggle=document.getElementById('admin-menu-toggle');
  const scrim=document.getElementById('admin-mobile-scrim');
  function closeMenu(){if(sidebar)sidebar.classList.remove('open');if(scrim)scrim.classList.remove('show');if(toggle)toggle.setAttribute('aria-expanded','false');}
  if(toggle)toggle.addEventListener('click',()=>{const open=!sidebar.classList.contains('open');sidebar.classList.toggle('open',open);if(scrim)scrim.classList.toggle('show',open);toggle.setAttribute('aria-expanded',String(open));});
  if(scrim)scrim.addEventListener('click',closeMenu);
  document.querySelectorAll('[data-admin-nav]').forEach(link=>link.addEventListener('click',()=>{
    document.querySelectorAll('[data-admin-nav]').forEach(x=>x.classList.remove('active'));
    link.classList.add('active');closeMenu();
  }));
  const sections=[...document.querySelectorAll('.admin-anchor-section, #admin-overview')];
  if('IntersectionObserver' in window && sections.length){
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
      if(!visible)return;
      const id=visible.target.id;
      document.querySelectorAll('[data-admin-nav]').forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+id));
    },{rootMargin:'-18% 0px -65% 0px',threshold:[0,.1,.35]});
    sections.forEach(s=>observer.observe(s));
  }
})();
