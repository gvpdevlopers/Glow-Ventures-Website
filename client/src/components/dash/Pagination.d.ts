import type { JSX } from "react";
import type { Paged } from "./usePaged";

export default function Pagination(props: { paged: Paged<unknown>; label?: string; onPage?: (page: number) => void; className?: string }): JSX.Element | null;
