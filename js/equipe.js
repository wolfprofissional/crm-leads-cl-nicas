// =====================================================================
//  EQUIPE — convidar pessoas da empresa para usar a mesma conta
// =====================================================================
import { CONFIG, PERFIL } from './config.js';
import { state, clinicaAtual } from './state.js';
import { $, $$, esc, iniciais, ddmm, toast, ICON } from './util.js';

const PAPEIS = {
  equipe: { nome: 'Equipe', desc: 'Vê e preenche os dados' },
  dono: { nome: 'Administrador', desc: 'Também convida e remove pessoas' },
};

export const linkConvite = token =>
  location.origin + location.pathname.replace(/[^/]*$/, '') + 'cadastro.html?convite=' + encodeURIComponent(token);

function textoConvite(cv) {
  const nome = clinicaAtual()?.nome || PERFIL.local;
  return `Oi! Te convidei para acessar o ${CONFIG.APP_NAME} da ${nome}, onde a gente acompanha os ${PERFIL.t.pessoas} e os resultados.\n\nÉ só abrir o link e criar sua senha com o e-mail ${cv.email}:\n${linkConvite(cv.token)}`;
}

async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch {
    const t = document.createElement('textarea'); t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    t.remove(); return ok;
  }
}

function cartaoConvite(cv, destaque = false) {
  const link = linkConvite(cv.token);
  const wa = `https://wa.me/?text=${encodeURIComponent(textoConvite(cv))}`;
  const mail = `mailto:${encodeURIComponent(cv.email)}?subject=${encodeURIComponent('Convite para o ' + CONFIG.APP_NAME)}&body=${encodeURIComponent(textoConvite(cv))}`;
  return `<div class="convite ${destaque ? 'convite-novo' : ''}" data-convite="${esc(cv.id)}">
    <div class="convite-topo">
      <span class="avatar avatar-pend">${esc(iniciais(cv.email))}</span>
      <div class="pessoa-info"><strong>${esc(cv.email)}</strong><span>${esc(PAPEIS[cv.papel]?.nome || cv.papel)} · convite enviado ${ddmm((cv.criado_em || '').slice(0, 10))}</span></div>
      ${state.souDono ? `<button class="btn btn-sm btn-ghost perigo" data-cancelar="${esc(cv.id)}">Cancelar</button>` : ''}
    </div>
    ${destaque ? `<p class="convite-dica">Convite criado. Agora envie o link para a pessoa:</p>` : ''}
    <div class="convite-link"><input readonly value="${esc(link)}" aria-label="Link do convite"></div>
    <div class="convite-acoes">
      <button class="btn btn-sm" data-copiar="${esc(cv.token)}">Copiar link</button>
      <a class="btn btn-sm btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa}WhatsApp</a>
      <a class="btn btn-sm" href="${esc(mail)}">E-mail</a>
    </div>
  </div>`;
}

export async function abrirEquipe(abrirGaveta, novoToken = null) {
  const cid = state.clinicaId;
  const drawer = $('.drawer');
  drawer.innerHTML = `<header class="drawer-head"><div><p class="sobre">${esc(clinicaAtual()?.nome || '')}</p><h2>Equipe</h2></div>
    <button class="icon-btn" data-action="fechar" aria-label="Fechar">${ICON.x}</button></header>
    <div class="drawer-body"><div class="carregando">Carregando…</div></div>`;
  abrirGaveta();

  let equipe = [], convites = [], eu = null;
  try {
    [equipe, convites, eu] = await Promise.all([state.store.listEquipe(cid), state.store.listConvites(cid), state.store.meuUsuario()]);
  } catch (e) {
    $('.drawer-body').innerHTML = `<p class="erro">Não foi possível carregar a equipe: ${esc(e.message)}</p>`;
    return;
  }
  const meuId = eu?.id;
  state.souDono = equipe.some(m => m.user_id === meuId && m.papel === 'dono');
  const novo = convites.find(c => c.token === novoToken);

  $('.drawer-body').innerHTML = `
    ${state.souDono ? `<section class="eq-bloco">
      <h3>Convidar alguém</h3>
      <p class="muted small">A pessoa recebe um link, cria a senha com o mesmo e-mail e já entra vendo e preenchendo os dados ${esc(PERFIL.localDo)}.</p>
      <form id="f-convite" class="eq-form" novalidate>
        <label class="span2">E-mail da pessoa<input name="email" type="email" required placeholder="recepcao@exemplo.com" autocomplete="off"></label>
        <fieldset class="escolha"><legend>Permissão</legend><div class="papeis">
          ${Object.entries(PAPEIS).map(([id, p]) => `<label class="papel-op"><input type="radio" name="papel" value="${id}" ${id === 'equipe' ? 'checked' : ''}><span><b>${p.nome}</b><small>${p.desc}</small></span></label>`).join('')}
        </div></fieldset>
        <p class="erro" id="convite-erro" hidden></p>
        <button class="btn btn-primary" type="submit">${ICON.plus}Gerar convite</button>
      </form>
    </section>` : `<p class="muted small eq-aviso">Só administradores podem convidar ou remover pessoas.</p>`}

    ${novo ? cartaoConvite(novo, true) : ''}

    <section class="eq-bloco">
      <h3>Quem tem acesso <span class="col-count">${equipe.length}</span></h3>
      <ul class="pessoas">${equipe.map(m => `<li class="pessoa">
        <span class="avatar">${esc(iniciais(m.email))}</span>
        <div class="pessoa-info"><strong>${esc(m.email)}${m.user_id === meuId ? ' <em>(você)</em>' : ''}</strong>
          <span>${esc(PAPEIS[m.papel]?.nome || m.papel)} · desde ${ddmm((m.criado_em || '').slice(0, 10))}</span></div>
        ${state.souDono && m.user_id !== meuId ? `<button class="btn btn-sm btn-ghost perigo" data-remover="${esc(m.user_id)}">Remover</button>` : ''}
      </li>`).join('')}</ul>
    </section>

    ${convites.filter(c => c !== novo).length ? `<section class="eq-bloco">
      <h3>Convites pendentes <span class="col-count">${convites.filter(c => c !== novo).length}</span></h3>
      ${convites.filter(c => c !== novo).map(c => cartaoConvite(c)).join('')}
    </section>` : ''}`;

  const reabrir = token => abrirEquipe(abrirGaveta, token);

  $('#f-convite')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), err = $('#convite-erro');
    const email = (f.get('email') || '').trim().toLowerCase();
    err.hidden = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Confira o e-mail.'; err.hidden = false; return; }
    if (equipe.some(m => m.email === email)) { err.textContent = 'Essa pessoa já faz parte da equipe.'; err.hidden = false; return; }
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const cv = await state.store.criarConvite(cid, email, f.get('papel'));
      toast('Convite criado. Agora é só enviar o link.');
      reabrir(cv.token);
    } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
  });

  $$('[data-copiar]').forEach(b => b.addEventListener('click', async () => {
    toast(await copiar(linkConvite(b.dataset.copiar)) ? 'Link copiado.' : 'Não consegui copiar. Selecione o link e copie.', 'ok');
  }));
  $$('[data-cancelar]').forEach(b => b.addEventListener('click', async () => {
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Confirmar'; return; }
    try { await state.store.cancelarConvite(b.dataset.cancelar); toast('Convite cancelado.'); reabrir(); }
    catch (ex) { toast(ex.message, 'erro'); }
  }));
  $$('[data-remover]').forEach(b => b.addEventListener('click', async () => {
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Confirmar remoção'; return; }
    try { await state.store.removerMembro(cid, b.dataset.remover); toast('Acesso removido.'); reabrir(); }
    catch (ex) { toast(ex.message, 'erro'); }
  }));
}
