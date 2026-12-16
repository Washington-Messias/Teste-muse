// Menu superior (ícone ☰)
const menuBtn=document.getElementById('menu-btn'),menu=document.getElementById('menu');
if(menuBtn&&menu){
  menuBtn.addEventListener('click',e=>{e.stopPropagation();menu.classList.toggle('hidden');});
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.classList.add('hidden');});
}
