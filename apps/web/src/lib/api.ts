import type {
  AccountsListResponse,
  ApiErrorResponse,
  AuditListResponse,
  AuthMeResponse,
  BrandProfileDto,
  HealthResponse,
  LoginInput,
  UpdateBrandProfileInput,
} from '@dxr/shared';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly details?: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    statusCode: number,
    details?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api/v1${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) {
    let payload: Partial<ApiErrorResponse> | null = null;
    try {
      payload = (await response.json()) as Partial<ApiErrorResponse>;
    } catch {
      payload = null;
    }

    throw new ApiError(
      payload?.message ?? `Request failed with status ${response.status}.`,
      payload?.statusCode ?? response.status,
      payload?.details,
    );
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  login: (body: LoginInput) =>
    request<AuthMeResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () =>
    request<{ loggedOut: true }>('/auth/logout', {
      method: 'POST',
    }),
  me: () => request<AuthMeResponse>('/auth/me'),
  getBrand: () => request<BrandProfileDto>('/brand'),
  updateBrand: (body: UpdateBrandProfileInput) =>
    request<BrandProfileDto>('/brand', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getAccounts: () => request<AccountsListResponse>('/accounts'),
  getAudit: (params: { page?: number; limit?: number; action?: string; status?: string }) => {
    const search = new URLSearchParams();
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    if (params.action) search.set('action', params.action);
    if (params.status) search.set('status', params.status);
    const qs = search.toString();
    return request<AuditListResponse>(`/audit${qs ? `?${qs}` : ''}`);
  },
};
