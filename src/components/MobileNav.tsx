"use client";

import { useState } from "react";

export default function MobileNav({
  items,
  menu,
  close,
}: {
  items: { href: string; label: string }[];
  menu: string;
  close: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="border-2 border-line px-3 py-1 font-mono text-sm text-fg"
      >
        {open ? close : menu}
      </button>
      {open && (
        <ul
          id="mobile-menu"
          className="absolute inset-x-0 top-full border-b-2 border-line bg-bg px-4 py-2 font-mono"
        >
          {items.map((n) => (
            <li key={n.href}>
              <a
                href={n.href}
                onClick={() => setOpen(false)}
                className="block py-3 text-fg hover:text-link"
              >
                <span aria-hidden className="text-accent">~/</span>
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
