"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const ActionDialogCloseContext = createContext<() => void>(() => {});

/**
 * Forms rendered inside an ActionDialog call this after a successful submit
 * to close the dialog. Outside a dialog (default context) it is a no-op, so
 * the same form components also work as plain inline forms.
 */
export function useActionDialogClose(): () => void {
  return useContext(ActionDialogCloseContext);
}

interface ActionDialogProps {
  title: string;
  description?: string;
  triggerLabel: string;
  triggerVariant?: "default" | "outline" | "ghost" | "secondary";
  triggerClassName?: string;
  children: ReactNode;
}

export function ActionDialog({
  title,
  description,
  triggerLabel,
  triggerVariant = "default",
  triggerClassName,
  children,
}: ActionDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant={triggerVariant} className={cn(triggerClassName)}>
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ActionDialogCloseContext.Provider value={() => setOpen(false)}>
          {children}
        </ActionDialogCloseContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
