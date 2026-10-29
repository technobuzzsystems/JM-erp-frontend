export interface PaginatedListResponse<T> {
  total?: number;
  page?: number;
  limit?: number;
  machines?: T[];
  items?: T[];
  data?: T[];
}

export function extractListItems<T>(response: T[] | PaginatedListResponse<T> | null | undefined): T[] {
  if (Array.isArray(response)) {
    return response;
  }

  if (!response || typeof response !== 'object') {
    return [];
  }

  const record = response as PaginatedListResponse<T>;
  return record.machines ?? record.items ?? record.data ?? [];
}
