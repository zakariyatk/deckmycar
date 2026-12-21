import { Skeleton } from "@/components/ui/primitives";

/* =========================================================================
   Listing skeleton
   -------------------------------------------------------------------------
   Only the routes that cannot 404 get a loading file. Rendering a loading
   fallback starts the response, which fixes its status at 200, so a segment
   whose page calls notFound() (product, category, order) must not have one
   or it would answer a missing record with a soft 404 — see
   node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md.
   ========================================================================= */
export default function ListingLoading() {
  return (
    <div className="shell py-12">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-6 h-10 w-80 max-w-full" />
      <Skeleton className="mt-4 h-4 w-full max-w-xl" />
      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
