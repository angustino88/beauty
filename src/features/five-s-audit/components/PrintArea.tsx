import type { ReactNode } from 'react';

/**
 * Print only this area, on as many pages as it needs. The app's layouts are one screen high and hide or scroll the
 * rest, which on paper would cut everything after the first page.
 */
const PRINT_AREA_CSS = `
@media print {
  :has(.five-s-print) {
    display: block !important;
    position: static !important;
    width: auto !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    background: none !important;
  }
  :has(.five-s-print) > :not(.five-s-print):not(:has(.five-s-print)) { display: none !important; }
  .five-s-print { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
`;

interface PrintAreaProps {
  children: ReactNode;
  className?: string;
  /** Printed at the bottom of every page beside the page number, so loose pages can be matched again. */
  footer: string;
}

export function PrintArea({ children, className = '', footer }: PrintAreaProps) {
  const pageCss = `@page { size: A4 portrait; margin: 10mm 12mm 14mm;
  @bottom-left { content: ${JSON.stringify(footer.replace(/[<\\]/g, ''))}; font: 8pt sans-serif; }
  @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt sans-serif; } }`;
  return (
    <div className={`five-s-print ${className}`}>
      <style>{PRINT_AREA_CSS + pageCss}</style>
      {children}
    </div>
  );
}
