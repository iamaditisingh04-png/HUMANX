"use client";

/** First stop for keyboard users: jumps past the navigation to the page's main content. */
export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        const main = document.querySelector<HTMLElement>("main");
        if (!main) return;
        e.preventDefault();
        if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
        main.focus();
      }}
      className="fixed left-3 top-2 z-[100] -translate-y-16 rounded-control bg-accent px-3 py-2 text-[13px] font-medium text-[#06141a] focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}
