/** Plain text with empty lines between paragraphs, the way people type it. */
export function Words({ children, className }: { children: string; className?: string }) {
  return (
    <div className={className}>
      {children
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((part, i) => (
          <p key={i} className='whitespace-pre-line not-first:mt-[1em]'>
            {part}
          </p>
        ))}
    </div>
  );
}
