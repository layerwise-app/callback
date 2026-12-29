import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { toast } from 'sonner';
import { layerwise } from '~/components/Badge';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Input, Problem } from '~/components/ui/form';
import { Menu, MenuItem, MenuLine, MenuNote } from '~/components/ui/menu';
import { config } from '~/config';
import { getDemo } from '~/demo';
import { authClient } from '~/lib/auth-client';
import { MeProvider, TeamLink, useClient, useMe, useOp } from './client';
import { Broken, Loading, Page } from './parts';

const roles = { owner: 'Owner', manager: 'Hiring manager', interviewer: 'Interviewer' };
const go: Record<string, string> = { j: '', p: '/people', i: '/interviews', n: '/numbers', s: '/settings' };

const shortcuts: [string, string][] = [
  ['?', 'Show this list'],
  ['/', 'Search'],
  ['G then J, P, I, N, S', 'Go to jobs, people, interviews, numbers, settings'],
  ['Arrow keys or H J K L', 'Walk over the board'],
  ['Enter', 'Open the person'],
  ['Space', 'Pick up a strip; arrows move it, Space pins it, Esc puts it back'],
  ['A', 'Next step for this person'],
  ['M', 'Move to a step'],
  ['X', 'Select, to move several'],
  ['T', 'Board or table']
];

export const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function ConfirmEmail() {
  const { me } = useMe();
  const cache = useQueryClient();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className='border-b-[1.5px] border-ink bg-board px-4 py-3 sm:px-8'
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const { error } = await authClient.emailOtp.verifyEmail({ email: me.email, otp: code.trim() });
        setBusy(false);
        if (error) return setProblem('This code isn’t right or is older than 5 minutes. You can get a new one.');
        await cache.invalidateQueries();
        toast('Your address is confirmed.');
      }}
    >
      <div className='mx-auto flex max-w-[96rem] flex-wrap items-center gap-x-4 gap-y-2'>
        <label htmlFor='confirm-code'>
          <b>Confirm your address.</b> We sent 6 digits to {me.email}. You need this before a job
          goes online or a candidate gets mail.
        </label>
        <span className='flex flex-wrap items-center gap-3'>
          <Input
            id='confirm-code'
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode='numeric'
            autoComplete='one-time-code'
            maxLength={6}
            required
            className='w-28 py-1.5!'
          />
          <Button type='submit' size='sm' disabled={busy}>
            Confirm
          </Button>
          <Button
            look='text'
            size='sm'
            onClick={async () => {
              const { error } = await authClient.emailOtp.sendVerificationOtp({
                email: me.email,
                type: 'email-verification'
              });
              setProblem(error?.message ?? '');
              if (!error) toast(`A new code is on its way to ${me.email}.`);
            }}
          >
            Send a new code
          </Button>
        </span>
        <Problem>{problem}</Problem>
      </div>
    </form>
  );
}

function PersonMenu({ demo }: { demo?: DemoControls }) {
  const { me, company, team } = useMe();
  return (
    <Menu
      label='You'
      trigger={
        <button className='flex min-h-11 items-center gap-2 text-left font-bold underline-offset-4 hover:underline'>
          {demo ? <span className='font-normal text-pencil max-sm:hidden'>You are</span> : null}
          {me.name}
          <svg width='10' height='7' aria-hidden='true'>
            <path d='M1 1l4 4 4-4' fill='none' stroke='currentColor' strokeWidth='1.6' />
          </svg>
        </button>
      }
    >
      {demo ? (
        <>
          <MenuNote>See the demo as someone else</MenuNote>
          {team.map((m) => (
            <MenuItem key={m.id} onSelect={() => demo.setWho(m.id)}>
              <span className={m.id === me.id ? 'font-bold' : ''}>{m.name}</span>
              <span className='text-[0.9375rem] opacity-80'>{roles[m.role]}</span>
            </MenuItem>
          ))}
          <MenuLine />
          <MenuItem onSelect={() => void demo.startOver()}>Start the demo over</MenuItem>
          <MenuItem asChild>
            <a href='/'>Leave the demo</a>
          </MenuItem>
        </>
      ) : (
        <>
          <MenuNote>
            {company.name}. {roles[me.role]}.
          </MenuNote>
          <MenuItem
            onSelect={async () => {
              await authClient.signOut();
              location.href = '/sign-in';
            }}
          >
            Sign out
          </MenuItem>
        </>
      )}
      <MenuLine />
      <MenuItem asChild>
        <a href={layerwise} target='_blank' rel='noopener'>
          Powered by Layerwise
        </a>
      </MenuItem>
    </Menu>
  );
}

export type DemoControls = { setWho: (id: string) => void; startOver: () => Promise<void> };

export function Shell({ children, demo }: { children: ReactNode; demo?: DemoControls }) {
  const client = useClient();
  const me = useOp('me.get', undefined);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [help, setHelp] = useState(false);
  const role = me.data?.me.role;

  useEffect(() => {
    let g = 0;
    const press = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') return setHelp(true);
      if (document.querySelector('[role=dialog]')) return;
      if (e.key === '/') {
        e.preventDefault();
        const field = document.querySelector<HTMLInputElement>('[data-search]');
        if (field) field.focus();
        else void navigate({ to: `${client.base}/people` as '/' });
        return;
      }
      if (e.key.toLowerCase() === 'g') return void (g = e.timeStamp);
      const to = go[e.key.toLowerCase()];
      if (to !== undefined && e.timeStamp - g < 1200) {
        g = 0;
        e.preventDefault();
        e.stopImmediatePropagation();
        void navigate({ to: `${client.base}${to}` as '/' });
      }
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [client.base, navigate]);

  if (me.error && !me.data)
    return (
      <Page>
        <Broken error={me.error} retry={() => void me.refetch()} />
      </Page>
    );
  if (!me.data)
    return (
      <Page>
        <p className='poster text-3xl'>{config.name}</p>
        <Loading what='your company' />
      </Page>
    );

  const nav = [
    ['', 'Jobs'],
    ['/people', 'People'],
    ['/interviews', 'Interviews'],
    ...(role !== 'interviewer' && config.parts.numbers ? [['/numbers', 'Numbers']] : []),
    ['/settings', 'Settings']
  ] as [string, string][];
  const here = (to: string) =>
    to
      ? path.startsWith(`${client.base}${to}`)
      : path === client.base || path === `${client.base}/` || path.startsWith(`${client.base}/jobs`);

  return (
    <MeProvider value={me.data}>
      <a
        href='#main'
        className='absolute z-50 -translate-y-20 bg-ink px-4 py-3 font-bold text-wall focus:translate-y-0'
      >
        Skip to the page
      </a>
      <header className='border-b-[1.5px] border-ink bg-wall'>
        <div className='mx-auto flex max-w-[96rem] flex-wrap items-center justify-between gap-x-10 px-4 pt-2 sm:px-8 lg:flex-nowrap lg:pt-0'>
          <a href={demo ? '/demo' : '/dashboard'} className='poster text-[1.75rem] no-underline'>
            {config.name}
          </a>
          <nav
            aria-label='Team'
            className='-mx-1 flex gap-x-4 max-lg:order-3 max-lg:w-full max-lg:justify-between sm:gap-x-7 max-lg:sm:justify-start lg:mr-auto'
          >
            {nav.map(([to, label]) => (
              <TeamLink
                key={label}
                to={to}
                aria-current={here(to) ? 'page' : undefined}
                className='poster flex min-h-12 items-center border-b-[5px] border-transparent px-1 pt-1 text-[1.4rem] no-underline hover:border-line aria-[current=page]:border-green aria-[current=page]:text-green lg:min-h-15 lg:text-2xl'
              >
                {label}
              </TeamLink>
            ))}
          </nav>
          <div className='flex items-center gap-5'>
            <button
              className='min-h-11 text-pencil underline-offset-4 hover:underline max-lg:hidden'
              onClick={() => setHelp(true)}
            >
              Shortcuts
            </button>
            <PersonMenu demo={demo} />
          </div>
        </div>
      </header>
      {demo ? (
        <p className='bg-board px-4 py-2 text-[0.9375rem] sm:px-8'>
          <span className='mx-auto block max-w-[92rem]'>
            <b>This is a demo.</b> Everything you do stays in this browser, and no email is sent.
          </span>
        </p>
      ) : me.data.confirmed || role === 'interviewer' ? null : (
        <ConfirmEmail />
      )}
      {children}
      <Dialog open={help} onClose={() => setHelp(false)} title='Shortcuts'>
        <dl>
          {shortcuts.map(([keys, what]) => (
            <div key={keys} className='grid grid-cols-[11rem_1fr] gap-4 border-t border-line py-2 max-sm:grid-cols-[8rem_1fr]'>
              <dt className='font-bold'>{keys}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </MeProvider>
  );
}

export const startDemoOver = async () => (await getDemo()).startOver();
