export interface Paged<T> {
  page: number; pageCount: number; total: number; size: number; from: number; to: number;
  pageItems: T[];
  setPage: (page: number) => void;
}

export default function usePaged<T>(items: T[], options?: { size?: number; resetKey?: string }): Paged<T>;
