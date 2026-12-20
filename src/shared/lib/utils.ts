import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/* Teach tailwind-merge the theme names from shared/styles/tailwind.css, so that
   cn('tw:text-overline', 'tw:text-muted-foreground') keeps both (size and
   colour) and cn('tw:h-control-md', 'tw:h-control-lg') keeps only the last. */
const merge = extendTailwindMerge({
  prefix: 'tw',
  extend: {
    theme: {
      text: ['overline', 'display', 'display-lg'],
      'font-weight': ['regular', 'strong'],
      shadow: ['focus', 'notif'],
      spacing: ['control-sm', 'control-md', 'control-lg', 'row-compact', 'row-default', 'icon-sm', 'icon-md', 'icon-lg', 'badge'],
      ease: ['standard', 'exit'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
