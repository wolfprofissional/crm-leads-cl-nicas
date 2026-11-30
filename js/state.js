// Estado compartilhado do aplicativo
import { lsGet } from './store.js';
import { hoje, inicioMes } from './util.js';

export const state = {
  store: null,
  clinicas: [],
  clinicaId: null,
  leads: [],
  view: ['funil', 'retornos', 'resultados'].includes(lsGet('isso-view')) ? lsGet('isso-view') : 'funil',

  // funil
  busca: '',
  filtroOrigem: '',
  soAtrasados: false,

  // retornos
  retFiltro: 'hoje',

  // resultados
  res: { preset: 'mes', ini: inicioMes(hoje()), fim: hoje(), grupo: 'dia', fOrigem: '', fTrat: '' },
  souDono: false,
};

export const clinicaAtual = () => state.clinicas.find(c => c.id === state.clinicaId);
