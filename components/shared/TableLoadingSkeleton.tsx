import { Skeleton } from "@/components/ui/skeleton";

interface TableLoadingSkeletonProps {
  rows?: number;
  className?: string;
}

export function TableLoadingSkeleton({
  rows = 5,
  className = "h-12 w-full",
}: TableLoadingSkeletonProps) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  );
}
