// خطای rejected یعنی سرور صریح رد کرده؛ خطای ambiguous یعنی معلوم نیست درخواست انجام شده یا نه.
export class ProviderError extends Error {
  constructor(message, { code = 'error', ambiguous = false, httpStatus } = {}) {
    super(message);
    Object.assign(this, { code, ambiguous, httpStatus });
  }
}

export async function requestJson(url, { method = 'GET', headers = {}, body, timeoutMs = 10_000, signal } = {}) {
  const signals = [AbortSignal.timeout(timeoutMs), signal].filter(Boolean);
  let res, text;
  try {
    res = await fetch(url, {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.any(signals),
      redirect: 'error',
    });
    text = await res.text();
  } catch (e) {
    const timeout = e.name === 'TimeoutError';
    throw new ProviderError(timeout ? 'سرویس در زمان مجاز جواب نداد' : 'ارتباط با سرویس برقرار نشد',
      { code: timeout ? 'timeout' : 'network', ambiguous: true });
  }
  if (res.status === 401 || res.status === 403)
    throw new ProviderError('دسترسی API پذیرفته نشد', { code: 'auth', httpStatus: res.status });
  if (!res.ok)
    throw new ProviderError(`سرویس خطای ${res.status} داد`,
      { code: 'http', httpStatus: res.status, ambiguous: res.status >= 500 || res.status === 408 });
  if (!text) return null;
  try { return JSON.parse(text); }
  catch { throw new ProviderError('پاسخ سرویس قابل خواندن نبود', { code: 'parse', ambiguous: true }); }
}
