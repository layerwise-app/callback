import { useRef, type ReactNode } from 'react';
import { Dialog as Radix } from 'radix-ui';
import { cn } from '~/lib/utils';

/** A sheet of paper over the wall. On phones it takes the whole width. */
export function Dialog({
  open,
  onClose,
  title,
  about,
  children,
  className
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  about?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  // These dialogs open from links, keys, and strips, so the way back is kept here.
  const from = useRef<HTMLElement | null>(null);
  const back = () => {
    const el = from.current;
    if (el?.isConnected) return el;
    // A moved strip is a new element in another column.
    const strip = el?.dataset['strip'];
    return strip ? document.querySelector<HTMLElement>(`[data-strip="${CSS.escape(strip)}"]`) : null;
  };
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className='fixed inset-0 z-50 grid items-end overflow-y-auto bg-ink/45 sm:place-items-center sm:p-6'>
          <Radix.Content
            aria-describedby={undefined}
            onOpenAutoFocus={() => (from.current = document.activeElement as HTMLElement)}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              back()?.focus();
            }}
            className={cn(
              'rise relative w-full max-w-xl bg-wall p-5 shadow-[0_16px_48px_rgb(21_22_19/0.3)] outline-none sm:p-8',
              className
            )}
          >
            <Radix.Title className='pr-16 text-4xl sm:text-5xl'>{title}</Radix.Title>
            {about ? <div className='mt-2 text-pencil'>{about}</div> : null}
            <div className='mt-5'>{children}</div>
            <Radix.Close className='absolute top-4 right-4 min-h-11 px-2 font-bold underline sm:top-7 sm:right-7'>
              Close
            </Radix.Close>
          </Radix.Content>
        </Radix.Overlay>
      </Radix.Portal>
    </Radix.Root>
  );
}
