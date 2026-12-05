"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Pagination as PaginationRoot,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/shared/components/ui/pagination";
import createPageUrl from "@/shared/lib/createPageUrl";

export interface PaginationInfo {
  current_page: number;
  total_pages: number;
}

export function Pagination({ pagination }: { pagination: PaginationInfo }) {
  const router = useRouter();
  const sp = useSearchParams().toString();
  const { current_page, total_pages } = pagination;

  if (total_pages <= 1) return null;

  const go = (page: number) => router.push(createPageUrl("page", page, sp));

  // Build page numbers with ellipsis
  const pages: (number | "...")[] = [];
  for (let i = 1; i <= total_pages; i++) {
    if (i === 1 || i === total_pages || Math.abs(i - current_page) <= 1) pages.push(i);
    else if (pages.at(-1) !== "...") pages.push("...");
  }

  return (
    <PaginationRoot>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href="#"
            onClick={(e) => { e.preventDefault(); if (current_page > 1) go(current_page - 1); }}
            className={current_page <= 1 ? "pointer-events-none opacity-50" : ""}
          />
        </PaginationItem>

        {pages.map((p, i) => (
          <PaginationItem key={i}>
            {p === "..." ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink
                href="#"
                isActive={p === current_page}
                onClick={(e) => { e.preventDefault(); go(p); }}
              >
                {p}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}

        <PaginationItem>
          <PaginationNext
            href="#"
            onClick={(e) => { e.preventDefault(); if (current_page < total_pages) go(current_page + 1); }}
            className={current_page >= total_pages ? "pointer-events-none opacity-50" : ""}
          />
        </PaginationItem>
      </PaginationContent>
    </PaginationRoot>
  );
}
