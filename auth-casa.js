/* Login Google compartilhado dos apps da casa (banco medicos-andrey).
   Usa a mesma sessão do app Médicos, então um login vale para os dois.
   Uso: trocar fetch(url, opcoes) por casaFetch(url, opcoes) nos acessos ao banco. */
(function(){
  const API_KEY = "AIzaSyBnU7bTrKb2jQT64aifNvuF74GJBBQzOMI";
  const CLIENT_ID = "450997342841-4hc0kf2j3fb7f9601fblpce9it62igie.apps.googleusercontent.com";
  const SESSAO = 'medicos_refresh';
  let token = null, validade = 0, pendente = null;

  const lerSessao = () => { try { return localStorage.getItem(SESSAO); } catch(e){ return null; } };
  const gravarSessao = v => { try { v ? localStorage.setItem(SESSAO, v) : localStorage.removeItem(SESSAO); } catch(e){} };

  function guardar(idToken, refreshToken, segundos){
    token = idToken;
    validade = Date.now() + (Number(segundos || 3600) - 60) * 1000;
    gravarSessao(refreshToken);
  }

  async function renovar(rt){
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, {
      method:'POST',
      headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(rt)}`
    });
    const d = await r.json();
    if(d.error) return false;
    guardar(d.id_token, d.refresh_token, d.expires_in);
    return true;
  }

  function tela(mensagem){
    let el = document.getElementById('casaLogin');
    if(!el){
      el = document.createElement('div');
      el.id = 'casaLogin';
      el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;color:#222;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;font:15px system-ui,sans-serif';
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="font-size:34px">🏠</div><div>${mensagem}</div><div id="casaBotao"></div>`;
    return el;
  }

  function pedirLogin(mensagem){
    return new Promise((ok, falha) => {
      const el = tela(mensagem || 'Entre com a sua conta Google');
      const montar = () => {
        google.accounts.id.initialize({ client_id: CLIENT_ID, callback: async resposta => {
          try {
            const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${API_KEY}`, {
              method:'POST',
              body: JSON.stringify({
                postBody:`id_token=${resposta.credential}&providerId=google.com`,
                requestUri: location.href,
                returnIdpCredential:true,
                returnSecureToken:true
              })
            });
            const d = await r.json();
            if(d.error) throw new Error(d.error.message);
            guardar(d.idToken, d.refreshToken, d.expiresIn);
            el.remove();
            ok();
          } catch(e) {
            console.error(e);
            pedirLogin('Não foi possível entrar. Tente novamente.').then(ok, falha);
          }
        }});
        google.accounts.id.renderButton(document.getElementById('casaBotao'), { theme:'outline', size:'large', text:'signin_with', shape:'pill' });
      };
      if(window.google && google.accounts){ montar(); return; }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = montar;
      s.onerror = () => { el.remove(); falha(new Error('Sem conexão com o Google')); };
      document.head.appendChild(s);
    });
  }

  async function obterToken(){
    if(token && Date.now() < validade) return token;
    pendente = pendente || (async () => {
      const rt = lerSessao();
      if(rt && await renovar(rt)) return;
      gravarSessao(null);
      await pedirLogin();
    })().finally(() => { pendente = null; });
    await pendente;
    return token;
  }

  function semAcesso(){
    const el = tela('Esta conta Google não tem acesso a este app.');
    const b = document.createElement('button');
    b.textContent = 'Entrar com outra conta';
    b.style.cssText = 'padding:10px 18px;border-radius:20px;border:1px solid #888;background:#fff;cursor:pointer';
    b.onclick = () => { gravarSessao(null); location.reload(); };
    el.appendChild(b);
  }

  window.casaFetch = async function(url, opcoes){
    const pedir = async () => {
      const t = await obterToken();
      return fetch(url + (url.includes('?') ? '&' : '?') + 'auth=' + t, opcoes);
    };
    const negado = r => r.status === 401 || r.status === 403;
    let r = await pedir();
    if(negado(r)){ validade = 0; r = await pedir(); }
    // Lança erro para o app nunca tratar a resposta de bloqueio como se fosse dado
    if(negado(r)){ semAcesso(); throw new Error('Sem acesso ao banco'); }
    return r;
  };
})();
