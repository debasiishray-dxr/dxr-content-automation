import type {
  AccountsListResponse,
  ApiErrorResponse,
  AuditListResponse,
  AuthMeResponse,
  BrandProfileDto,
  HealthResponse,
  LoginInput,
  MediaAssetDto,
  MediaCategory,
  MediaDuplicateErrorResponse,
  MediaListResponse,
  UpdateBrandProfileInput,
} from '@dxr/shared';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly details?: Array<{ field: string; message: string }>;
  readonly duplicateAsset?: MediaAssetDto;

  constructor(
    message: string,
    statusCode: number,
    details?: Array<{ field: string; message: string }>,
    duplicateAsset?: MediaAssetDto,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.duplicateAsset = duplicateAsset;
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

export interface UploadHandle {
  promise: Promise<MediaAssetDto>;
  cancel: () => void;
}

/**
 * Uploads a single media file via XMLHttpRequest to expose real progress events
 * and support clean cancellation via abort().
 */
export function uploadMediaFile(file: File, onProgress: (percent: number) => void): UploadHandle {
  const xhr = new XMLHttpRequest();

  const promise = new Promise<MediaAssetDto>((resolve, reject) => {
    xhr.open('POST', '/api/v1/media', true);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      let parsed: Partial<MediaDuplicateErrorResponse> | MediaAssetDto | null = null;
      try {
        parsed = JSON.parse(xhr.responseText) as
          Partial<MediaDuplicateErrorResponse> | MediaAssetDto;
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed && 'id' in parsed) {
        onProgress(100);
        resolve(parsed);
        return;
      }

      const errorPayload = parsed as Partial<MediaDuplicateErrorResponse> | null;
      reject(
        new ApiError(
          errorPayload?.message ?? `Upload failed with status ${xhr.status}.`,
          errorPayload?.statusCode ?? xhr.status,
          errorPayload?.details,
          errorPayload?.duplicateAsset,
        ),
      );
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error during file upload.', 0));
    };

    xhr.onabort = () => {
      reject(new ApiError('Upload cancelled.', -1));
    };

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });

  return {
    promise,
    cancel: () => xhr.abort(),
  };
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
  listMedia: (params: {
    page?: number;
    limit?: number;
    category?: MediaCategory;
    search?: string;
  }) => {
    const search = new URLSearchParams();
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    if (params.category) search.set('category', params.category);
    if (params.search) search.set('search', params.search);
    const qs = search.toString();
    return request<MediaListResponse>(`/media${qs ? `?${qs}` : ''}`);
  },
  getMedia: (id: string) => request<MediaAssetDto>(`/media/${encodeURIComponent(id)}`),
  deleteMedia: (id: string) =>
    request<{ deleted: true; id: string }>(`/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
