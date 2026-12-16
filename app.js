// Cadastro: request real para a API (provisório — o servidor não salva nada).
const form = document.getElementById('cadastro');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = document.getElementById('resposta');
    out.textContent = 'Enviando...';
    const dados = Object.fromEntries(new FormData(form));
    try {
      const r = await fetch('/api/cadastro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
      });
      const j = await r.json();
      out.textContent = j.mensagem || 'Recebido!';
      if (j.ok) form.reset();
    } catch {
      out.textContent = 'Não foi possível enviar agora. Tente de novo.';
    }
  });
}
// "Saiba mais": mostra/esconde o texto extra.
const btn = document.getElementById('saiba-mais');
if (btn) btn.addEventListener('click', () => {
  const extra = document.getElementById('extra');
  extra.classList.toggle('hidden');
  btn.textContent = extra.classList.contains('hidden') ? 'Saiba mais' : 'Mostrar menos';
});
