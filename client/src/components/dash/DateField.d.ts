import type { JSX } from "react";

export interface DateFieldProps {
  /** "YYYY-MM-DD", or "" for no date. */
  value?: string;
  onChange?: (event: { target: { value: string; name?: string; id: string } }) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  clearable?: boolean;
  id?: string;
  name?: string;
  placeholder?: string;
  className?: string;
  wrapperClassName?: string;
  icon?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-required"?: boolean;
}

export default function DateField(props: DateFieldProps): JSX.Element;
