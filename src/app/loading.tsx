import { LoadingState } from "@/components/shared/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-dvh flex-col overflow-hidden bg-linear-to-b from-sky-50 via-white to-white"
    >
      <div className="container-page flex h-18 shrink-0 items-center justify-between gap-4">
        <Skeleton className="h-10 w-36 rounded-2xl" />
        <div className="hidden items-center gap-2 xl:flex">
          <Skeleton className="h-9 w-16 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
          <Skeleton className="h-9 w-44 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-40 rounded-full" />
        </div>
        <div className="hidden items-center gap-2 xl:flex">
          <Skeleton className="h-10 w-20 rounded-full" />
          <Skeleton className="h-10 w-24 rounded-full" />
        </div>
        <Skeleton className="size-11 rounded-full xl:hidden" />
      </div>

      <div className="container-page grid flex-1 items-center gap-14 py-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-20">
        <div className="flex flex-col items-start">
          <Skeleton className="h-9 w-64 max-w-full rounded-full" />
          <Skeleton className="mt-6 h-13 w-full max-w-lg rounded-2xl sm:h-16" />
          <Skeleton className="mt-3 h-13 w-3/5 max-w-sm rounded-2xl sm:h-16" />
          <Skeleton className="mt-6 h-5 w-full max-w-xl" />
          <Skeleton className="mt-2.5 h-5 w-4/5 max-w-md" />
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Skeleton className="h-12 w-full rounded-full sm:w-52" />
            <Skeleton className="h-12 w-full rounded-full sm:w-48" />
          </div>
          <Skeleton className="mt-8 h-40 w-full max-w-xl rounded-3xl" />
          <LoadingState
            className="items-start px-0 pt-6 pb-0 text-left"
            label="Loading CareSync…"
            description="Preparing your healthcare homepage."
          />
        </div>

        <div className="relative mx-auto hidden w-full max-w-md sm:block lg:max-w-lg">
          <Skeleton className="ml-auto aspect-[4/5] w-[84%] rounded-[2.5rem]" />
          <Skeleton className="absolute top-10 -left-2 h-16 w-52 rounded-2xl shadow-soft" />
          <Skeleton className="absolute -right-1 bottom-24 h-28 w-56 rounded-2xl shadow-soft" />
        </div>
      </div>
    </div>
  );
}
