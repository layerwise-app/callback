import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '~/lib/utils';

type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: (props: {
    id: string;
    'aria-describedby': string | undefined;
    'aria-invalid': true | undefined;
  }) => ReactNode;
};

/** A label, an optional hint, the control, and what's wrong with it. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className='font-bold'>
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className='-mt-1 text-[0.9375rem] text-pencil'>
          {hint}
        </p>
      ) : null}
      {children({
        id,
        'aria-describedby': described || undefined,
        'aria-invalid': error ? true : undefined
      })}
      {error ? (
        <p id={`${id}-error`} className='text-[0.9375rem] font-bold text-red'>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn('field', className)} {...props} />
);
export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea className={cn('field min-h-28 resize-y', className)} {...props} />
);
export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <select className={cn('field', className)} {...props} />
);

export const Check = ({
  children,
  className,
  ...props
}: ComponentProps<'input'> & { children: ReactNode }) => (
  <label className={cn('flex items-start gap-2.5', className)}>
    <input type='checkbox' className='mt-1' {...props} />
    <span>{children}</span>
  </label>
);

/** Something went wrong, in words, where it happened. */
export const Problem = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role='alert' className='border-l-4 border-red py-1 pl-3 font-bold text-red'>
      {children}
    </p>
  ) : null;
