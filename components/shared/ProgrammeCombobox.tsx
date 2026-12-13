"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ProgrammeOption {
  id: string;
  title: string;
  level?: string | null;
}

interface ProgrammeComboboxProps {
  programmes: ProgrammeOption[] | undefined;
  value: string | null | undefined;
  onValueChange: (id: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** If true, an "All Courses" / clear option is shown at the top */
  allowClear?: boolean;
  clearLabel?: string;
}

export function ProgrammeCombobox({
  programmes,
  value,
  onValueChange,
  placeholder = "Select a course",
  disabled = false,
  className,
  allowClear = false,
  clearLabel = "All Courses",
}: ProgrammeComboboxProps) {
  const [open, setOpen] = useState(false);

  const selected = programmes?.find((p) => p.id === value);
  const displayLabel = selected
    ? selected.title + (selected.level ? ` (${selected.level})` : "")
    : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search courses..." />
          <CommandList>
            <CommandEmpty>No courses found.</CommandEmpty>
            <CommandGroup>
              {allowClear && (
                <CommandItem
                  value="__clear__"
                  onSelect={() => {
                    onValueChange(null);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      !value ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {clearLabel}
                </CommandItem>
              )}
              {programmes?.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.title} ${p.level ?? ""}`.trim()}
                  onSelect={() => {
                    onValueChange(p.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === p.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="flex-1 truncate">{p.title}</span>
                  {p.level && (
                    <span className="ml-2 text-xs text-muted-foreground shrink-0">
                      ({p.level})
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
