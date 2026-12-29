import type { ReactNode } from 'react';
import { Button } from '~/components/ui/button';

export const Page = ({ children }: { children: ReactNode }) => (
  <main id='main' className='mx-auto max-w-[96rem] px-4 pt-6 pb-24 sm:px-8 sm:pt-8'>
    {children}
  </main>
);

/** What a page shows while it reads: empty boards, not spinning wheels. */
export const Loading = ({ what = 'the board' }: { what?: string }) => (
  <div role='status' className='mt-8'>
    <span className='sr-only'>Loading {what}</span>
    <div aria-hidden='true' className='grid grid-cols-2 gap-6 sm:grid-cols-4'>
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className='h-72 animate-pulse bg-board max-sm:nth-[n+3]:hidden' />
      ))}
    </div>
  </div>
);

export const Broken = ({ error, retry }: { error: Error; retry: () => void }) => (
  <div role='alert' className='mt-8 max-w-xl border-l-[6px] border-red py-2 pl-5'>
    <h2 className='text-4xl'>
      {'code' in error ? 'This isn’t here for you.' : 'This didn’t load.'}
    </h2>
    <p className='mt-2'>
      {'code' in error
        ? error.message
        : 'Your connection may have dropped. Nothing you saved is lost.'}
    </p>
    <Button className='mt-4' look='line' onClick={retry}>
      Try again
    </Button>
  </div>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className='mt-6 max-w-xl'>
    <h2 className='text-4xl'>{title}</h2>
    {children ? <div className='mt-2 text-pencil'>{children}</div> : null}
  </div>
);

export const Section = ({
  title,
  side,
  children,
  id
}: {
  title: string;
  side?: ReactNode;
  children: ReactNode;
  id?: string;
}) => (
  <section id={id} className='border-t-[1.5px] border-ink pt-4 pb-10'>
    <div className='mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1'>
      <h2 className='text-3xl'>{title}</h2>
      {side}
    </div>
    {children}
  </section>
);
