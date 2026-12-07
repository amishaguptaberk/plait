/* The only module that calls fetch. Screens go through request()/requestBlob(). */

const TOKEN_KEY = 'plait.token';

export class ApiError extends Error {
  constructor(kind, message, { status = 0, fieldErrors = [], detail = '' } = {}) {
    super(message);
    this.kind = kind; // signed_out | not_allowed | not_found | invalid | unreachable | failed
    this.status = status;
    this.fieldErrors = fieldErrors; // [{field, message}]
    this.detail = detail;
  }
}

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = token => {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
};

let syntheticData = false;
const listeners = new Set();
export const isSyntheticData = () => syntheticData;
export const onApiState = fn => { listeners.add(fn); };

function noteResponse(res) {
  const next = (res.headers.get('X-Plait-Demo-Data') || '').toLowerCase() === 'synthetic';
  if (next !== syntheticData) {
    syntheticData = next;
    listeners.forEach(fn => fn());
  }
}

function headers(extra) {
  const h = { Accept: 'application/json', ...extra };
  const token = getToken();
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function fieldErrorsFrom(detail) {
  if (!Array.isArray(detail)) return [];
  return detail.map(item => ({
    field: Array.isArray(item?.loc) ? String(item.loc[item.loc.length - 1]) : '',
    message: String(item?.msg ?? 'Invalid value'),
  }));
}

async function toError(res) {
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  const detail = typeof body?.detail === 'string' ? body.detail : '';
  switch (res.status) {
    case 401: return new ApiError('signed_out', 'Signed out', { status: 401, detail });
    case 403: return new ApiError('not_allowed', 'Not allowed', { status: 403, detail });
    case 404: return new ApiError('not_found', 'Not found', { status: 404, detail });
    case 422: {
      const fieldErrors = fieldErrorsFrom(body?.detail);
      const message = fieldErrors.length ? fieldErrors.map(e => e.message).join(' ') : (detail || 'That value is not valid');
      return new ApiError('invalid', message, { status: 422, fieldErrors, detail });
    }
    default:
      // A dev proxy with no upstream answers 5xx with no JSON detail.
      if (res.status >= 500 && !detail) return new ApiError('unreachable', 'Live demo data needs the API running', { status: res.status });
      return new ApiError('failed', 'Something went wrong. Try again.', { status: res.status, detail });
  }
}

async function send(path, init) {
  let res;
  try {
    res = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError('unreachable', 'Live demo data needs the API running');
  }
  noteResponse(res);
  return res;
}

/** JSON request. Resolves with {status, data}; non-2xx rejects, except `allow` statuses. */
export async function request(method, path, body, { allow = [] } = {}) {
  const init = { method, headers: headers(body === undefined ? {} : { 'Content-Type': 'application/json' }) };
  if (body !== undefined) init.body = JSON.stringify(body);
  const res = await send(path, init);
  if (!res.ok && !allow.includes(res.status)) throw await toError(res);
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, data };
}

export const get = path => request('GET', path).then(r => r.data);
export const post = (path, body, opts) => request('POST', path, body ?? {}, opts);
export const patch = (path, body) => request('PATCH', path, body);

/** Authenticated image fetch. Returns an object URL; the caller revokes it. */
export async function requestBlob(path) {
  const res = await send(path, { headers: headers() });
  if (!res.ok) throw await toError(res);
  return URL.createObjectURL(await res.blob());
}

/** source_link values are API-relative ("/api/..."); strip the prefix for send(). */
export const apiPath = link => String(link).replace(/^\/api(?=\/)/, '');
