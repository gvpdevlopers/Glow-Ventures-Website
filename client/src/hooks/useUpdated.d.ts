export function updatedLabel(at: number, now: number): string;
export default function useUpdated(options: { onRefresh?: () => unknown; busy?: boolean; auto?: boolean }): { label: string; refresh: () => void };
