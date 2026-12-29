import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '~/lib/utils';

const looks = {
  /** The 1 thing to do here. */
  solid: 'bg-green text-wall border-green hover:bg-ink hover:border-ink',
  line: 'bg-wall text-ink border-ink hover:bg-ink hover:text-wall',
  /** For what can't be undone, and for people who waited too long. */
  red: 'bg-red text-wall border-red hover:bg-ink hover:border-ink',
  text: 'border-transparent px-0! underline underline-offset-4 hover:decoration-2'
};
const sizes = {
  sm: 'min-h-9 px-3 text-[0.9375rem]',
  md: 'min-h-11 px-4 text-base',
  lg: 'min-h-13 px-6 text-lg'
};

export function Button({
  look = 'solid',
  size = 'md',
  asChild = false,
  className,
  ...props
}: ComponentProps<'button'> & {
  look?: keyof typeof looks;
  size?: keyof typeof sizes;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      {...(asChild ? {} : { type: 'button' as const })}
      className={cn(
        'inline-flex items-center justify-center gap-2 border-[1.5px] font-bold whitespace-nowrap no-underline transition-colors',
        'disabled:border-line disabled:bg-board disabled:text-pencil disabled:no-underline',
        looks[look],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}
