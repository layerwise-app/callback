import type { ReactNode } from 'react';
import { DropdownMenu } from 'radix-ui';
import { cn } from '~/lib/utils';

export function Menu({
  trigger,
  children,
  label,
  open,
  onOpenChange
}: {
  trigger: ReactNode;
  children: ReactNode;
  label: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <DropdownMenu.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          aria-label={label}
          align='end'
          sideOffset={6}
          collisionPadding={12}
          className='rise z-50 max-h-[70svh] min-w-56 overflow-y-auto border-[1.5px] border-ink bg-wall py-1.5 shadow-[0_8px_24px_rgb(21_22_19/0.18)]'
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const item =
  'flex min-h-10 w-full cursor-pointer items-center justify-between gap-6 px-4 py-1.5 text-left no-underline outline-none data-[highlighted]:bg-green data-[highlighted]:text-wall data-[disabled]:cursor-default data-[disabled]:text-pencil';

export const MenuItem = ({
  children,
  onSelect,
  disabled,
  className,
  asChild
}: {
  children: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  className?: string;
  asChild?: boolean;
}) => (
  <DropdownMenu.Item
    asChild={asChild}
    disabled={disabled}
    onSelect={onSelect}
    className={cn(item, className)}
  >
    {children}
  </DropdownMenu.Item>
);
export const MenuNote = ({ children }: { children: ReactNode }) => (
  <DropdownMenu.Label className='px-4 py-1.5 text-[0.9375rem] text-pencil'>
    {children}
  </DropdownMenu.Label>
);
export const MenuLine = () => <DropdownMenu.Separator className='my-1.5 h-px bg-line' />;
