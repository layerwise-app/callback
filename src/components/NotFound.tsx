import { Button } from '~/components/ui/button';

export function NotFound({
  title = 'Nothing is pinned here.',
  children = 'The address may have a typo, or the page was taken down.'
}: {
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className='mx-auto flex min-h-[70svh] max-w-2xl flex-col justify-center gap-5 px-5 py-16'>
      <h1 className='text-6xl sm:text-8xl'>{title}</h1>
      <p className='text-lg'>{children}</p>
      <div>
        <Button look='line' asChild>
          <a href='/'>Go to the start</a>
        </Button>
      </div>
    </main>
  );
}
