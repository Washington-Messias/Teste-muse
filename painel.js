fetch('/api/auth?acao=me').then(r=>r.json()).then(j=>{
  if(!j.ok){location.href=location.pathname.startsWith('/painel')?'/painel':'/login';return;}
  const ola=document.getElementById('ola');
  if(ola) ola.textContent='Olá, '+j.usuario.nome;
  const dados=document.getElementById('dados');
  if(dados) dados.textContent=j.loja?('Loja: '+j.loja.nome+' • CNPJ '+(j.loja.cnpj_verificado?'verificado ✓':'em verificação')):('E-mail: '+j.usuario.email);
  const resumo=document.getElementById('resumo');
  if(resumo&&j.resumo) resumo.innerHTML=Object.entries({Usuários:j.resumo.usuarios,Lojas:j.resumo.lojas,Produtos:j.resumo.produtos,Pedidos:j.resumo.pedidos})
    .map(([k,v])=>`<div class="card"><div><span class="tag">${k}</span><h3 style="font-size:2rem">${v}</h3></div></div>`).join('');
}).catch(()=>{location.href=location.pathname.startsWith('/painel')?'/painel':'/login';});
const sair=document.getElementById('sair');
if(sair) sair.addEventListener('click',async e=>{e.preventDefault();await fetch('/api/auth?acao=sair');location.href='/';});
