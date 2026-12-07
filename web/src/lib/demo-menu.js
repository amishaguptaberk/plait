import { demo } from './demo.js';

export const demoMenu = document.getElementById('demo-menu');
export const demoMenuLinks = document.getElementById('demo-menu-links');
document.querySelectorAll('.guide .grp,.guide .jump').forEach(link=>{
  demoMenuLinks.append(link.cloneNode(true));
});
document.getElementById('open-demo-menu').addEventListener('click',()=>demoMenu.showModal());
demoMenuLinks.addEventListener('click',event=>{
  if(event.target.closest('.jump')) demoMenu.close();
});
