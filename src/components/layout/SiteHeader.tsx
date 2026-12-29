import { BookOpen } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="border-b border-[#E6E0D4] bg-[#FAF8F4]/95 backdrop-blur-sm sticky top-0 z-20">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <a
          href="#"
          className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2B5B4E] text-white">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-base font-semibold tracking-tight text-[#1E1B18]">
              PageLight
            </span>
            <span className="hidden text-xs text-[#575049] sm:block">
              Every Page, A New Possibility.
            </span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-3">
          <a
            href="#explore-stories"
            className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#1E1B18] transition-colors hover:bg-[#EFEAE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] sm:px-3 sm:text-sm"
          >
            Explore
          </a>
          <a
            href="#my-books"
            className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#1E1B18] transition-colors hover:bg-[#EFEAE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] sm:px-3 sm:text-sm"
          >
            My Books
          </a>
          <a
            href="#reading-assistant"
            className="rounded-lg border border-[#D8D0C1] bg-white px-2.5 py-2 text-xs font-medium text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] sm:px-3.5 sm:text-sm"
          >
            AI Assistant
          </a>
        </nav>
      </div>
    </header>
  );
}
