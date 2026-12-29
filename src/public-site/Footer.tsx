import { Link } from '@tanstack/react-router';
import { Badge } from '~/components/Badge';
import { config } from '~/config';

export function Footer({ company, note }: { company?: string; note?: string }) {
  return (
    <footer className='border-t-[6px] border-ink bg-wall px-5 py-8 sm:px-10'>
      <div className='mx-auto flex max-w-[86rem] flex-wrap items-end justify-between gap-x-10 gap-y-6'>
        <div className='max-w-xl'>
          <p className='poster text-3xl'>{company ?? config.name}</p>
          {note ? <p className='mt-2 text-pencil'>{note}</p> : null}
          {company ? (
            <p className='mt-2 text-pencil'>
              This page runs on{' '}
              <Link to='/' className='underline'>
                {config.name}
              </Link>
              .
            </p>
          ) : null}
        </div>
        <Badge />
      </div>
    </footer>
  );
}
