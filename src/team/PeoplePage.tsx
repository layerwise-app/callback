import { useEffect, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Input, Select } from '~/components/ui/form';
import { config } from '~/config';
import type { Row } from '~/core/rows';
import { count } from '~/core/text';
import { download, useAddress, useMe, useOp, useRun } from './client';
import { matches, shows, sourcesOf } from './filters';
import { NextStep } from './NextStep';
import { Broken, Empty, Loading, Page } from './parts';
import { PeopleTable } from './PeopleTable';

export function PeoplePage() {
  const { me } = useMe();
  const { get, set } = useAddress();
  const [q, setQ] = useState(get('q'));
  const [answering, setAnswering] = useState<Row | null>(null);
  const { run, busy } = useRun();
  const found = useOp('people.search', { q: get('q') });
  useEffect(() => {
    if (q === get('q')) return;
    const timer = setTimeout(() => set({ q }), 250);
    return () => clearTimeout(timer);
  });
  const all = found.data?.people ?? [];
  const filter = { q: '', show: get('show'), from: get('from'), job: get('job') };
  const people = all.filter((p) => matches(p, filter));
  const jobs = [...new Map(all.map((p) => [p.jobId, p.jobTitle]))].sort((a, b) => a[1].localeCompare(b[1]));
  const filtered = Boolean(get('q') || filter.show || filter.from || filter.job);
  return (
    <Page>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <h1 className='text-[clamp(3rem,5.4vw,5rem)]'>
          {me.role === 'interviewer' ? 'People you interview' : 'Everyone who applied'}
        </h1>
        {me.role !== 'interviewer' && config.parts.csvExport ? (
          <Button
            look='line'
            disabled={busy}
            onClick={async () => {
              const out = await run('export.csv', { jobId: filter.job || null });
              if (out) download(out.name, 'text/csv;charset=utf-8', out.csv);
            }}
          >
            {filter.job ? 'Export this job as CSV' : 'Export all as CSV'}
          </Button>
        ) : null}
      </div>
      <div className='mt-6 mb-4 flex flex-wrap items-center gap-3'>
        <Input
          data-search
          type='search'
          aria-label='Search all jobs'
          placeholder='Name, email, or job'
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className='w-full py-2! sm:w-72'
        />
        <Select aria-label='Job' value={filter.job} onChange={(e) => set({ job: e.target.value })} className='w-auto min-w-0 grow basis-[42%] py-2! sm:grow-0 sm:basis-auto'>
          <option value=''>All jobs</option>
          {jobs.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </Select>
        <Select aria-label='Show' value={filter.show} onChange={(e) => set({ show: e.target.value })} className='w-auto min-w-0 grow basis-[42%] py-2! sm:grow-0 sm:basis-auto'>
          {shows.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select aria-label='Came from' value={filter.from} onChange={(e) => set({ from: e.target.value })} className='w-auto min-w-0 grow basis-[42%] py-2! sm:grow-0 sm:basis-auto'>
          <option value=''>From anywhere</option>
          {sourcesOf(all).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        {filtered ? (
          <Button
            look='text'
            onClick={() => {
              setQ('');
              set({ q: undefined, show: undefined, from: undefined, job: undefined });
            }}
          >
            Clear
          </Button>
        ) : null}
      </div>
      {!found.data ? (
        found.error ? (
          <Broken error={found.error} retry={() => void found.refetch()} />
        ) : (
          <Loading what='people' />
        )
      ) : people.length ? (
        <>
          <p className='mb-1 text-pencil' role='status'>
            {count(people.length, 'application')}
          </p>
          <PeopleTable people={people} withJob onAnswer={setAnswering} />
        </>
      ) : filtered ? (
        <Empty title='Nobody matches this.'>
          <p>Try fewer words, or clear the filters.</p>
        </Empty>
      ) : (
        <Empty title='Nobody is here yet.'>
          <p>
            {me.role === 'interviewer'
              ? 'You’ll see people here once someone asks you to meet them.'
              : 'Everyone who applies for a job shows up here.'}
          </p>
        </Empty>
      )}
      <NextStep person={answering} onClose={() => setAnswering(null)} />
    </Page>
  );
}
