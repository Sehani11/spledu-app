import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TableRefreshButtonProps {
  onRefetch: () => void;
  isFetching: boolean;
  title?: string;
}

export function TableRefreshButton({
  onRefetch,
  isFetching,
  title = "Reload data",
}: TableRefreshButtonProps) {
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={onRefetch}
      disabled={isFetching}
      title={title}
      className="h-10 w-10 shrink-0"
    >
      <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
    </Button>
  );
}
