import { ArrowDown, ArrowUp } from "lucide-react";
import { TableHead } from "@/components/ui/table";

interface SortableTableHeadProps {
  label: string;
  sortOrder: "asc" | "desc";
  onToggle: () => void;
  className?: string;
}

export function SortableTableHead({
  label,
  sortOrder,
  onToggle,
  className,
}: SortableTableHeadProps) {
  return (
    <TableHead className={className}>
      <button
        className="flex items-center gap-1 hover:text-foreground"
        onClick={onToggle}
      >
        {label}
        {sortOrder === "desc" ? (
          <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUp className="h-3 w-3" />
        )}
      </button>
    </TableHead>
  );
}
