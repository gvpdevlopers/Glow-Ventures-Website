import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import "../../styles/button-with-icon.css";

export interface ButtonWithIconProps extends ButtonProps { fullWidth?: boolean }

/** Use asChild with a Link/AccountLink; disabled links become native disabled buttons. */
export const ButtonWithIcon = React.forwardRef<HTMLButtonElement, ButtonWithIconProps>(
  ({ children = "Login", className, asChild = false, disabled = false, fullWidth = false, ...props }, ref) => {
    const child = React.isValidElement<{ children?: React.ReactNode }>(children) ? children : null;
    const label = asChild && child ? child.props.children : children;
    const content = <>
      <span className="gv-icon-button__label">{label}</span>
      <span className="gv-icon-button__circle" aria-hidden="true"><ArrowRight size={18} strokeWidth={1.8} /></span>
    </>;
    const renderChild = asChild && child && !disabled;
    return <Button ref={ref} asChild={Boolean(renderChild)} disabled={disabled || undefined}
      className={cn("gv-icon-button", fullWidth && "gv-icon-button--full", className)} {...props}>
      {renderChild ? React.cloneElement(child, undefined, content) : content}
    </Button>;
  },
);
ButtonWithIcon.displayName = "ButtonWithIcon";

export default function ButtonWithIconDemo() {
  return <ButtonWithIcon>Login</ButtonWithIcon>;
}
