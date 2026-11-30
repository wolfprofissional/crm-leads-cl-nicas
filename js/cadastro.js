// =====================================================================
//  Isso! CRM — página de cadastro do consultório
// =====================================================================
import { CONFIG, PERFIS, aplicarPerfil, T } from './config.js';
import { createStore } from './store.js';
import { $, $$, esc, toast } from './util.js';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const DENTISTAS = ['Só eu', '2 a 3', '4 a 6', '7 ou mais'];
const TIPOS = { dentista: 'odonto', odonto: 'odonto', medico: 'medicina', medicina: 'medicina', estetica: 'estetica', esteticista: 'estetica', vet: 'veterinaria', veterinario: 'veterinaria', veterinaria: 'veterinaria' };
const EX_NOME = { odonto: 'Ex.: Odonto Sorriso', medicina: 'Ex.: Clínica Dr. Silva', estetica: 'Ex.: Studio Bella Estética', veterinaria: 'Ex.: Clínica Vet Amigo Fiel' };
let perfil = 'odonto';

const form = $('#f-cadastro');
let store;

function init() {
  document.title = 'Cadastro · ' + CONFIG.APP_NAME;
  $('#dias-teste').textContent = CONFIG.DIAS_TESTE;
  form.uf.insertAdjacentHTML('beforeend', UFS.map(u => `<option ${u === 'MG' ? 'selected' : ''}>${u}</option>`).join(''));
  $('#seg-dentistas').innerHTML = DENTISTAS.map((d, i) =>
    `<label class="seg-op"><input type="radio" name="dentistas" value="${esc(d)}" ${i === 0 ? 'checked' : ''}><span>${esc(d)}</span></label>`).join('');

  $('#areas').innerHTML = Object.values(PERFIS).map(p =>
    `<label class="area-op"><input type="radio" name="especialidade" value="${p.id}"><span><b>${esc(p.rotulo)}</b><small>${esc(p.area)}</small></span></label>`).join('');
  $('#areas').addEventListener('change', e => { if (e.target.name === 'especialidade') escolherPerfil(e.target.value); });
  const tipoUrl = TIPOS[(new URLSearchParams(location.search).get('tipo') || '').toLowerCase()];
  escolherPerfil(tipoUrl || 'odonto');

  form.whatsapp.addEventListener('input', e => { e.target.value = mascaraTel(e.target.value); });
  $$('[data-ir]').forEach(b => b.addEventListener('click', () => {
    const alvo = Number(b.dataset.ir);
    if (alvo === 2 && !validar(1)) return;
    irPara(alvo);
  }));
  form.addEventListener('submit', enviar);
  $$('[data-aba-cad]').forEach(b => b.addEventListener('click', () => trocarAba(b.dataset.abaCad)));
  window.addEventListener('hashchange', () => trocarAba(location.hash === '#entrar' ? 'entrar' : 'criar', false));
  $('#f-entrar').addEventListener('submit', entrar);
  $('#esqueci').addEventListener('click', esqueci);
  createStore().then(s => { store = s; });
  trocarAba(location.hash === '#entrar' ? 'entrar' : 'criar', false);
}

function trocarAba(aba, mudarHash = true) {
  const entrarAba = aba === 'entrar';
  $('#painel-entrar').hidden = !entrarAba;
  $('#painel-criar').hidden = entrarAba;
  $('#tab-entrar').setAttribute('aria-selected', entrarAba);
  $('#tab-criar').setAttribute('aria-selected', !entrarAba);
  if (mudarHash) history.replaceState(null, '', entrarAba ? '#entrar' : location.pathname);
  setTimeout(() => (entrarAba ? $('#f-entrar').email : form.clinica_nome).focus(), 30);
}

async function entrar(e) {
  e.preventDefault();
  const f = e.target, p = $('#erro-entrar'), btn = f.querySelector('[type=submit]');
  const email = f.email.value.trim().toLowerCase(), senha = f.senha.value;
  p.hidden = true;
  if (!email || !senha) { p.textContent = 'Preencha e-mail e senha.'; p.hidden = false; return; }
  btn.disabled = true; btn.textContent = 'Entrando…';
  try {
    if (!store) store = await createStore();
    await store.signIn(email, senha);
    location.href = 'index.html';
  } catch (err) {
    p.textContent = err.message; p.hidden = false;
    btn.disabled = false; btn.textContent = 'Entrar';
  }
}

async function esqueci() {
  const email = $('#f-entrar').email.value.trim();
  if (!email) { toast('Digite seu e-mail primeiro.', 'erro'); $('#f-entrar').email.focus(); return; }
  try {
    if (!store) store = await createStore();
    await store.resetPassword(email);
    toast('Enviamos um link para criar uma nova senha.');
  } catch (err) { toast(err.message, 'erro'); }
}

function escolherPerfil(id) {
  perfil = id;
  const p = aplicarPerfil(id);
  const radio = form.querySelector(`input[name=especialidade][value="${id}"]`);
  if (radio) radio.checked = true;
  $('#m-titulo').textContent = p.slogan + '.';
  $('#m-pitch').textContent = p.pitch;
  $('#m-registro').textContent = p.registro;
  $('#m-registro-ex').placeholder = p.registroEx;
  $('#m-ex-nome').placeholder = EX_NOME[id];
  form.responsavel.placeholder = id === 'estetica' ? 'Nome e sobrenome' : 'Dr(a). Nome Sobrenome';
  $$('[data-t]').forEach(el => { el.textContent = T[el.dataset.t]; });
  $$('[data-p]').forEach(el => { el.textContent = p[el.dataset.p]; });
  document.title = 'Cadastro · ' + CONFIG.APP_NAME + ' ' + p.area;
}

function mascaraTel(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function irPara(n) {
  $$('[data-passo]').forEach(p => { p.hidden = Number(p.dataset.passo) !== n; });
  $$('[data-passo-ind]').forEach(li => {
    const i = Number(li.dataset.passoInd);
    li.classList.toggle('on', i === n);
    li.classList.toggle('feito', i < n);
  });
  const primeiro = $(`[data-passo="${n}"] input:not([type=radio]):not([type=checkbox])`);
  if (primeiro) setTimeout(() => primeiro.focus(), 30);
  $('#cad-card').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function erro(passo, msg, campo) {
  const p = $(`[data-erro="${passo}"]`);
  p.textContent = msg || ''; p.hidden = !msg;
  $$('.invalido', form).forEach(x => x.classList.remove('invalido'));
  if (campo) { form[campo].classList.add('invalido'); form[campo].focus(); }
  return !msg;
}

function validar(passo) {
  const v = n => (form[n].value || '').trim();
  if (passo === 1) {
    if (!v('clinica_nome')) return erro(1, `Informe o nome ${PERFIS[perfil].localDo}.`, 'clinica_nome');
    if (!v('responsavel')) return erro(1, 'Informe o seu nome.', 'responsavel');
    if (v('whatsapp').replace(/\D/g, '').length < 10) return erro(1, 'Informe um WhatsApp com DDD.', 'whatsapp');
    if (!v('cidade')) return erro(1, 'Informe a cidade.', 'cidade');
    if (!v('uf')) return erro(1, 'Escolha o estado.', 'uf');
    return erro(1, '');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return erro(2, 'Confira o e-mail.', 'email');
  if (form.senha.value.length < 8) return erro(2, 'A senha precisa ter pelo menos 8 caracteres.', 'senha');
  if (form.senha.value !== form.senha2.value) return erro(2, 'As senhas não são iguais.', 'senha2');
  if (!form.aceite.checked) return erro(2, 'Para continuar, aceite os termos de uso.', 'aceite');
  return erro(2, '');
}

async function enviar(e) {
  e.preventDefault();
  if (!validar(1)) return irPara(1);
  if (!validar(2)) return;
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true; btn.textContent = 'Criando…';
  const f = new FormData(form);
  const dados = {
    email: f.get('email').trim().toLowerCase(),
    senha: f.get('senha'),
    clinica_nome: f.get('clinica_nome').trim(),
    responsavel: f.get('responsavel').trim(),
    cro: (f.get('cro') || '').trim(),
    whatsapp: f.get('whatsapp').trim(),
    cidade: f.get('cidade').trim(),
    uf: f.get('uf'),
    dentistas: f.get('dentistas'),
    especialidade: perfil,
  };
  try {
    if (!store) store = await createStore();
    const r = await store.signUp(dados);
    $('.abas-cad').hidden = true;
    sucesso(dados, r);
  } catch (err) {
    erro(2, err.message);
    btn.disabled = false; btn.textContent = 'Criar minha conta';
  }
}

function sucesso(d, r) {
  const ok = $('.cad-ok');
  const primeiro = d.responsavel.replace(/^(dr\.?a?|dra\.?)\s+/i, '').split(/\s+/)[0];
  if (r.sessao && r.demo) {
    ok.innerHTML = `<span class="ok-mark">isso<span class="bang">!</span></span>
      <h2>Bem-vindo(a), ${esc(primeiro)}.</h2>
      <p>O <b>${esc(d.clinica_nome)}</b> foi criado, vazio e pronto para receber os primeiros ${T.pessoas}. Abrindo seu painel…</p>
      <p class="muted small">Versão de demonstração: esta conta fica salva só neste navegador.</p>
      <a class="btn btn-primary btn-lg btn-bloco" href="index.html">Abrir meu painel</a>`;
    setTimeout(() => { location.href = 'index.html'; }, 2500);
  } else if (r.sessao) {
    ok.innerHTML = `<span class="ok-mark">isso<span class="bang">!</span></span>
      <h2>Bem-vindo(a), ${esc(primeiro)}.</h2>
      <p>O <b>${esc(d.clinica_nome)}</b> já está no Isso! CRM. Abrindo seu painel…</p>
      <a class="btn btn-primary btn-lg btn-bloco" href="index.html">Abrir meu painel</a>`;
    setTimeout(() => { location.href = 'index.html'; }, 1800);
  } else if (r.demo) {
    ok.innerHTML = `<span class="ok-mark">isso<span class="bang">!</span></span>
      <h2>Tudo certo, ${esc(primeiro)}.</h2>
      <p>Esta é a versão de demonstração, então nenhum dado foi enviado. Com o sistema ligado ao banco, o
      <b>${esc(d.clinica_nome)}</b> é criado aqui mesmo, com ${CONFIG.DIAS_TESTE} dias de teste grátis.</p>
      <a class="btn btn-primary btn-lg btn-bloco" href="index.html">Ver o painel de demonstração</a>`;
  } else {
    ok.innerHTML = `<span class="ok-mark">isso<span class="bang">!</span></span>
      <h2>Falta só confirmar seu e-mail.</h2>
      <p>Enviamos um link para <b>${esc(d.email)}</b>. Clique nele para ativar o <b>${esc(d.clinica_nome)}</b> e entrar no painel.</p>
      <p class="muted small">Não chegou? Olhe a caixa de spam ou promoções. O link vale por 24 horas.</p>
      <a class="btn btn-lg btn-bloco" href="index.html">Ir para o login</a>`;
  }
  irPara(3);
  toast('Cadastro concluído.');
}

init();
