const API='https://teste-muse.vercel.app';
const api=(caminho,opcoes={})=>fetch(API+caminho,{credentials:'include',headers:{'Content-Type':'application/json'},...opcoes});
async function entrar(tipo,documento,senha){
 const r=await api('/api/auth?acao=login',{method:'POST',body:JSON.stringify({tipo,documento,senha})});
 return r.json();
}
async function sessao(){const r=await api('/api/auth?acao=me');return r.json();}
async function sair(){await api('/api/auth?acao=sair');location.href='/';}
