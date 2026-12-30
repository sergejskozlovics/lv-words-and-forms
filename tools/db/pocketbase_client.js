// Access to a PocketBase server (0.23 or newer) as superuser; used by the provider and the import.
import { createHash } from 'node:crypto';

export const textId = (key) => createHash('sha256').update(key).digest('hex').slice(0, 15);
export const numberId = (number) => String(number).padStart(15, '0');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function connect(url, email, password) {
  // the address of the server, also when that of its API or of its admin page is given
  const base = url.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\/(api|_)$/, '');
  let token = '';

  async function send(method, path, body) {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: token }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // not from PocketBase, e.g. an error page of a proxy
    }
    return { status: response.status, ok: response.ok, json, text };
  }

  const failure = (method, path, { status, json, text }) =>
    Object.assign(new Error(`${method} ${path}: ${status} ${(json ? JSON.stringify(json) : text).slice(0, 600)}`), {
      status,
      json,
    });

  async function login() {
    token = '';
    const path = '/api/collections/_superusers/auth-with-password';
    const result = await send('POST', path, { identity: email, password });
    if (!result.ok) throw failure('POST', path, result);
    token = result.json.token;
  }

  /** Repeats a request that failed for a passing reason. `again` tells that it was repeated. */
  async function request(method, path, body, { retries = 5 } = {}) {
    for (let attempt = 0; ; attempt++) {
      let result;
      try {
        result = await send(method, path, body);
      } catch (error) {
        if (attempt >= retries) throw new Error(`${method} ${base}${path}: ${error.cause?.message ?? error.message}`);
        await wait(2000 * (attempt + 1));
        continue;
      }
      if (result.ok) return result.json;
      if (attempt < retries && result.status === 401) await login();
      else if (attempt < retries && [429, 502, 503, 504].includes(result.status)) await wait(3000 * (attempt + 1));
      else throw Object.assign(failure(method, path, result), { again: attempt > 0 });
    }
  }

  await login();
  return { url: base, request };
}
