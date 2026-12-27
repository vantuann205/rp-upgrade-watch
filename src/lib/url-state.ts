import { ALLOWED_REPOS } from './clients.ts';

export interface StackQueryState {
  snFrom?: string;
  snTo?: string;
  elRepo?: string;
  elFrom?: string;
  elTo?: string;
  clRepo?: string;
  clFrom?: string;
  clTo?: string;
  includePre?: boolean;
  query?: string;
  filter?: string;
  view?: 'list' | 'compact';
}

const VALID_FILTERS = new Set(['all', 'high', 'security', 'breaking', 'required', 'hardfork', 'deprecated', 'database', 'mev']);

function cleanTag(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().slice(0, 48);
  return /^[A-Za-z0-9._+-]+$/.test(trimmed) ? trimmed : undefined;
}

export function parseStackQuery(search: string): StackQueryState {
  const params = new URLSearchParams(search);
  const state: StackQueryState = {};

  const snFrom = cleanTag(params.get('snFrom'));
  const snTo = cleanTag(params.get('snTo'));
  const elFrom = cleanTag(params.get('elFrom'));
  const elTo = cleanTag(params.get('elTo'));
  const clFrom = cleanTag(params.get('clFrom'));
  const clTo = cleanTag(params.get('clTo'));

  if (snFrom) state.snFrom = snFrom;
  if (snTo) state.snTo = snTo;
  if (elFrom) state.elFrom = elFrom;
  if (elTo) state.elTo = elTo;
  if (clFrom) state.clFrom = clFrom;
  if (clTo) state.clTo = clTo;

  const elRepo = params.get('el');
  const clRepo = params.get('cl');
  if (elRepo && ALLOWED_REPOS.has(elRepo)) state.elRepo = elRepo;
  if (clRepo && ALLOWED_REPOS.has(clRepo)) state.clRepo = clRepo;

  if (params.get('pre') === '1') state.includePre = true;

  const q = params.get('q')?.trim().slice(0, 64);
  if (q) state.query = q;

  const f = params.get('filter')?.trim().toLowerCase();
  if (f && VALID_FILTERS.has(f)) state.filter = f;

  const v = params.get('view');
  if (v === 'compact' || v === 'list') state.view = v;

  return state;
}

export function serializeStackQuery(state: StackQueryState): string {
  const params = new URLSearchParams();
  if (state.elRepo) params.set('el', state.elRepo);
  if (state.clRepo) params.set('cl', state.clRepo);
  if (state.snFrom) params.set('snFrom', state.snFrom);
  if (state.snTo) params.set('snTo', state.snTo);
  if (state.elFrom) params.set('elFrom', state.elFrom);
  if (state.elTo) params.set('elTo', state.elTo);
  if (state.clFrom) params.set('clFrom', state.clFrom);
  if (state.clTo) params.set('clTo', state.clTo);
  if (state.includePre) params.set('pre', '1');
  if (state.query && state.query.trim()) params.set('q', state.query.trim());
  if (state.filter && state.filter !== 'all') params.set('filter', state.filter);
  if (state.view && state.view !== 'list') params.set('view', state.view);
  const str = params.toString();
  return str ? `?${str}` : '';
}
