import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Button } from '~/components/ui/button';
import { download, useClient } from './client';

const PAGES = 12;

/**
 * Draws a resume as a picture. The PDF is only read: its links, forms, and
 * scripts never become part of the page.
 */
export function PdfView({ fileId, name }: { fileId: string; name: string }) {
  const client = useClient();
  const box = useRef<HTMLDivElement>(null);
  const bytes = useRef<Uint8Array | null>(null);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'broken'; note?: string }>({
    status: 'loading'
  });
  const [text, setText] = useState('');
  const [pages, setPages] = useState(0);

  useEffect(() => {
    let gone = false;
    let doc: PDFDocumentProxy | undefined;
    let watch: ResizeObserver | undefined;
    const draw = async () => {
      const holder = box.current;
      if (!doc || !holder || gone) return;
      const width = holder.clientWidth;
      if (!width) return;
      const fresh: HTMLCanvasElement[] = [];
      for (let n = 1; n <= Math.min(doc.numPages, PAGES); n++) {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const sharp = Math.min(2, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: (width / base.width) * sharp });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.style.cssText = 'display:block;width:100%';
        canvas.setAttribute('aria-hidden', 'true');
        await page.render({ canvas, viewport }).promise;
        if (gone) return;
        fresh.push(canvas);
      }
      holder.replaceChildren(...fresh);
    };
    void (async () => {
      try {
        const [pdf, data] = await Promise.all([import('pdfjs-dist'), client.resume(fileId)]);
        if (gone) return;
        bytes.current = data.slice();
        pdf.GlobalWorkerOptions.workerSrc = workerUrl;
        doc = await pdf.getDocument({ data, enableXfa: false, stopAtErrors: false }).promise;
        if (gone) return void doc.loadingTask.destroy();
        setPages(doc.numPages);
        await draw();
        if (gone) return;
        setState({ status: 'ready' });
        let words = '';
        for (let n = 1; n <= Math.min(doc.numPages, PAGES); n++) {
          const content = await (await doc.getPage(n)).getTextContent();
          words += content.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : ' ') : '')).join('');
        }
        if (!gone) setText(words);
        let last = box.current?.clientWidth;
        let timer: ReturnType<typeof setTimeout>;
        watch = new ResizeObserver(() => {
          if (box.current?.clientWidth === last) return;
          last = box.current?.clientWidth;
          clearTimeout(timer);
          timer = setTimeout(() => void draw(), 200);
        });
        if (box.current) watch.observe(box.current);
      } catch (error) {
        if (!gone)
          setState({
            status: 'broken',
            note:
              error instanceof Error && 'code' in error
                ? error.message
                : 'This PDF can’t be drawn here. You can still save a copy and open it yourself.'
          });
      }
    })();
    return () => {
      gone = true;
      watch?.disconnect();
      void doc?.loadingTask.destroy();
    };
  }, [client, fileId]);

  return (
    <figure>
      <div className='relative bg-wall shadow-[0_0_0_1px_var(--cb-line),0_2px_8px_rgb(21_22_19/0.12)]'>
        <div ref={box} className={state.status === 'ready' ? '' : 'aspect-[8.5/11]'} />
        {state.status === 'loading' ? (
          <p role='status' className='absolute inset-0 grid place-items-center bg-board text-pencil'>
            Opening the resume…
          </p>
        ) : null}
        {state.status === 'broken' ? (
          <p role='alert' className='absolute inset-0 grid place-items-center bg-board p-8 text-center'>
            {state.note}
          </p>
        ) : null}
        {text ? <p className='sr-only whitespace-pre-line'>{text}</p> : null}
      </div>
      <figcaption className='mt-2 flex flex-wrap items-center justify-between gap-3 text-[0.9375rem] text-pencil'>
        <span>
          {pages > PAGES ? `The first ${PAGES} of ${pages} pages.` : null}
        </span>
        <Button
          look='text'
          size='sm'
          disabled={!bytes.current && state.status === 'loading'}
          onClick={() => {
            if (bytes.current) download(name, 'application/pdf', bytes.current.slice().buffer);
          }}
        >
          Save a copy
        </Button>
      </figcaption>
    </figure>
  );
}
