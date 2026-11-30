// =====================================================================
//  FICHA DO LEAD — campos extras de cada nicho (salvos em extras)
// =====================================================================
import { PERFIL } from './config.js';
import { esc, $$ } from './util.js';

const so = v => String(v || '').replace(/\D/g, '');

const MASCARA = {
  cpf: v => { const d = so(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); },
  cnpj: v => { const d = so(v).slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); },
  cep: v => { const d = so(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; },
};

export const camposDoPerfil = () => PERFIL.campos || [];

// endereço web clicável a partir do que a pessoa digitou
export function linkDe(campo, v) {
  v = String(v || '').trim(); if (!v) return null;
  if (campo.tipo === 'insta') {
    const u = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
    return u ? `https://instagram.com/${encodeURIComponent(u)}` : null;
  }
  if (campo.tipo === 'url') return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  if (campo.tipo === 'email') return `mailto:${v}`;
  return null;
}

function input(c, v) {
  const nome = `x_${c.k}`;
  const ph = c.ph ? ` placeholder="${esc(c.ph)}"` : '';
  switch (c.tipo) {
    case 'texto-longo': return `<textarea name="${nome}" rows="2"${ph}>${esc(v)}</textarea>`;
    case 'opcoes': return `<select name="${nome}"><option value="">—</option>${[...new Set([...c.opcoes, ...(v && !c.opcoes.includes(v) ? [v] : [])])]
      .map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    case 'data': return `<input name="${nome}" type="date" value="${esc(v)}">`;
    case 'email': return `<input name="${nome}" type="email" autocomplete="off" value="${esc(v)}"${ph}>`;
    case 'url': return `<input name="${nome}" type="url" inputmode="url" autocomplete="off" value="${esc(v)}"${ph || ' placeholder="https://"'}>`;
    case 'insta': return `<input name="${nome}" autocomplete="off" value="${esc(v)}"${ph || ' placeholder="@perfil"'}>`;
    case 'dinheiro': return `<span class="campo-rs"><i>R$</i><input name="${nome}" type="number" min="0" step="50" inputmode="decimal" value="${esc(v)}"${ph}></span>`;
    case 'numero': return `<input name="${nome}" type="number" min="0" step="any" inputmode="decimal" value="${esc(v)}"${ph}>`;
    case 'cpf': return `<input name="${nome}" inputmode="numeric" data-mascara="cpf" value="${esc(v)}" placeholder="000.000.000-00">`;
    case 'cnpj': return `<input name="${nome}" inputmode="numeric" data-mascara="cnpj" value="${esc(v)}" placeholder="00.000.000/0000-00">`;
    case 'cep': return `<span class="campo-cep"><input name="${nome}" inputmode="numeric" data-mascara="cep" data-cep value="${esc(v)}" placeholder="00000-000"><small data-cep-status></small></span>`;
    default: return `<input name="${nome}" autocomplete="off" value="${esc(v)}"${ph}>`;
  }
}

// atalhos clicáveis no topo da ficha (site, Instagram, Drive, e-mail…)
export function linksRapidos(lead) {
  const ex = lead?.extras || {};
  const itens = camposDoPerfil().filter(c => ['url', 'insta', 'email'].includes(c.tipo) && ex[c.k]).map(c => ({ c, href: linkDe(c, ex[c.k]) })).filter(x => x.href);
  if (!itens.length) return '';
  const rot = c => c.tipo === 'insta' ? '@' + String(ex[c.k]).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '')
    : c.rot.replace(/^Link d[oa] /i, '').replace(/ do cliente$/i, '');
  return `<div class="links-rapidos">${itens.map(({ c, href }) =>
    `<a class="chip-link" href="${esc(href)}" target="_blank" rel="noopener">${esc(rot(c))}<span aria-hidden="true">↗</span></a>`).join('')}</div>`;
}

export function renderFicha(lead) {
  const campos = camposDoPerfil();
  if (!campos.length) return '';
  const ex = lead?.extras || {};
  const preenchidos = campos.filter(c => ex[c.k] !== undefined && ex[c.k] !== '' && ex[c.k] !== null).length;
  const grupos = [];
  for (const c of campos) {
    const g = c.grupo || 'Dados';
    let x = grupos.find(y => y.nome === g); if (!x) { x = { nome: g, campos: [] }; grupos.push(x); }
    x.campos.push(c);
  }
  return `<details class="ficha" ${preenchidos || PERFIL.id === 'agencia' ? 'open' : ''}>
    <summary><span>Ficha completa</span><small>${preenchidos ? `${preenchidos} de ${campos.length} preenchidos` : 'opcional: tudo fica salvo para consultar depois'}</small></summary>
    ${grupos.map(g => `<fieldset class="ficha-grupo"><legend>${esc(g.nome)}</legend><div class="grid2">
      ${g.campos.map(c => {
        const link = linkDe(c, ex[c.k]);
        return `<label class="${c.span === 2 || c.tipo === 'texto-longo' ? 'span2' : ''}"><span class="rot-linha">${esc(c.rot)}${link && c.tipo !== 'email' ? ` <a class="abrir-link" href="${esc(link)}" target="_blank" rel="noopener">abrir ↗</a>` : ''}</span>${input(c, ex[c.k] ?? '')}</label>`;
      }).join('')}
    </div></fieldset>`).join('')}
  </details>`;
}

export function lerFicha(form, antes = {}) {
  const out = { ...(antes || {}) };
  for (const c of camposDoPerfil()) {
    const el = form.elements[`x_${c.k}`]; if (!el) continue;
    let v = (el.value || '').trim();
    if (c.tipo === 'insta' && v) v = '@' + v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
    if ((c.tipo === 'dinheiro' || c.tipo === 'numero') && v !== '') v = Number(v);
    if (v === '' || v === null) delete out[c.k]; else out[c.k] = v;
  }
  return out;
}

export function validarFicha(form) {
  for (const c of camposDoPerfil()) {
    const el = form.elements[`x_${c.k}`]; if (!el || !el.value.trim()) continue;
    const d = so(el.value);
    if (c.tipo === 'cpf' && d.length !== 11) return `CPF incompleto: confira os 11 números.`;
    if (c.tipo === 'cnpj' && d.length !== 14) return `CNPJ incompleto: confira os 14 números.`;
    if (c.tipo === 'email' && !/^\S+@\S+\.\S+$/.test(el.value.trim())) return `E-mail inválido em “${c.rot}”.`;
  }
  return null;
}

export function ligarFicha(form) {
  $$('[data-mascara]', form).forEach(el => {
    const f = MASCARA[el.dataset.mascara];
    el.addEventListener('input', () => { el.value = f(el.value); });
  });
  $$('[data-cep]', form).forEach(el => {
    const status = el.parentElement.querySelector('[data-cep-status]');
    el.addEventListener('input', async () => {
      const d = so(el.value); if (d.length !== 8) { status.textContent = ''; return; }
      status.textContent = 'buscando…';
      try {
        const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then(x => x.json());
        if (r.erro) { status.textContent = 'CEP não encontrado'; return; }
        const set = (k, v) => { const i = form.elements[`x_${k}`]; if (i && v && !i.value.trim()) i.value = v; };
        set('endereco', r.logradouro ? r.logradouro + ', ' : '');
        set('bairro', r.bairro);
        set('cidade', r.localidade && `${r.localidade} / ${r.uf}`);
        status.textContent = '✓ endereço preenchido';
        const end = form.elements.x_endereco; if (end && end.value.endsWith(', ')) { end.focus(); end.setSelectionRange(end.value.length, end.value.length); }
      } catch { status.textContent = 'preencha o endereço manualmente'; }
    });
  });
}

// texto pesquisável da ficha (para a busca do funil)
export function textoFicha(lead) {
  const ex = lead?.extras; if (!ex) return '';
  return Object.values(ex).join(' ');
}
