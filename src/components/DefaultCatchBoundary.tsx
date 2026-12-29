import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';

/** The error itself stays in the console; the page only says what to do. */
export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error instanceof Error ? error.name : 'Error');
  return (
    <main className='mx-auto flex min-h-[70svh] max-w-2xl flex-col justify-center gap-5 px-5 py-16'>
      <h1 className='text-6xl sm:text-8xl'>Something fell off the board.</h1>
      <p className='text-lg'>
        This page didn’t load. What you saved before is safe. Try again, and if it keeps
        happening, come back in a few minutes.
      </p>
      <div className='flex flex-wrap gap-3'>
        <Button onClick={() => void router.invalidate()}>Try again</Button>
        <Button look='line' asChild>
          <a href='/'>Go to the start</a>
        </Button>
      </div>
    </main>
  );
}
