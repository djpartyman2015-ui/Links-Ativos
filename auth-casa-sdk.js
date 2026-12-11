/* Login Google para os apps da casa que usam o SDK do Firebase (malas e checklist).
   Uso, dentro do <script type="module">, antes de o app começar a ler o banco:
     await entrar(app, () => get(ref(db, 'listaModelo')));                        */
import { getAuth, GoogleAuthProvider, signInWithCredential, signOut }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const CLIENT_ID = "450997342841-4hc0kf2j3fb7f9601fblpce9it62igie.apps.googleusercontent.com";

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

function carregarGoogle(){
  if(window.google && google.accounts) return Promise.resolve();
  return new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok;
    s.onerror = () => falha(new Error('Sem conexão com o Google'));
    document.head.appendChild(s);
  });
}

async function pedirLogin(auth, mensagem){
  const el = tela(mensagem || 'Entre com a sua conta Google');
  await carregarGoogle();
  await new Promise(ok => {
    google.accounts.id.initialize({ client_id: CLIENT_ID, callback: async resposta => {
      try {
        await signInWithCredential(auth, GoogleAuthProvider.credential(resposta.credential));
        el.remove();
        ok();
      } catch(e) {
        console.error(e);
        el.querySelector('div:nth-child(2)').textContent = 'Não foi possível entrar. Tente novamente.';
      }
    }});
    google.accounts.id.renderButton(document.getElementById('casaBotao'), { theme:'outline', size:'large', text:'signin_with', shape:'pill' });
  });
}

function semAcesso(auth){
  const el = tela('Esta conta Google não tem acesso a este app.');
  const b = document.createElement('button');
  b.textContent = 'Entrar com outra conta';
  b.style.cssText = 'padding:10px 18px;border-radius:20px;border:1px solid #888;background:#fff;cursor:pointer';
  b.onclick = async () => { await signOut(auth); location.reload(); };
  el.appendChild(b);
}

export async function entrar(app, testarAcesso){
  const auth = getAuth(app);
  await auth.authStateReady();
  if(!auth.currentUser) await pedirLogin(auth);
  try {
    await testarAcesso();
  } catch(e) {
    if(/permission/i.test(e.message)){
      semAcesso(auth);
      await new Promise(() => {}); // não deixa o app iniciar sem acesso
    }
    console.error(e); // falha de rede: segue e o app mostra o próprio estado
  }
}
