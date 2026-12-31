import type { CSSProperties, JSX } from "react";

export function Skeleton(props: { width?: string | number; height?: string | number; inline?: boolean; className?: string; style?: CSSProperties }): JSX.Element;
export function SkeletonLine(props: { label?: string; width?: string }): JSX.Element;
export function SkeletonText(props: { lines?: number; label?: string; className?: string }): JSX.Element;
export function SkeletonStats(props: { count?: number; label?: string }): JSX.Element;
export function SkeletonTable(props: { rows?: number; columns?: number; label?: string; bare?: boolean; className?: string }): JSX.Element;
export function SkeletonTableRows(props: { rows?: number; columns?: number; label?: string }): JSX.Element;
export function SkeletonChart(props: { height?: string | number; label?: string }): JSX.Element;
export function SkeletonPanel(props: { lines?: number; label?: string; className?: string }): JSX.Element;
export function SkeletonPage(props: { label?: string; header?: boolean; stats?: number; rows?: number; columns?: number; chart?: boolean; overlay?: boolean }): JSX.Element;
export function SkeletonShell(props: { label?: string }): JSX.Element;
