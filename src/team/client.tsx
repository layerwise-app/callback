import { createContext, useContext, useState, type ComponentProps, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { toast } from 'sonner';
import type { Input, OpName, Output } from '~/core/team';
import { getDemo } from '~/demo';
import { callTeam } from '~/lib/team.functions';

export class TeamError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export type Me = Output<'me.get'>;

type Client = {
  base: '/dashboard' | '/demo';
  demo: boolean;
  /** First part of every cache key, so 2 people in the demo never share one. */
  scope: string;
  call: <K extends OpName>(op: K, input: Input<K>) => Promise<Output<K>>;
  resume: (fileId: string) => Promise<Uint8Array>;
  calendar: (interviewId: string) => Promise<void>;
};

/** The server side: every call is 1 request, checked again over there. */
export const serverClient: Client = {
  base: '/dashboard',
  demo: false,
  scope: 'team',
  async call<K extends OpName>(op: K, input: Input<K>): Promise<Output<K>> {
    const reply = await callTeam({
      data: { op, input: input === undefined ? undefined : JSON.stringify(input) }
    });
    if (!reply.ok) throw new TeamError(reply.code, reply.message);
    return JSON.parse(reply.data) as Output<K>;
  },
  async resume(fileId) {
    const response = await fetch(`/dashboard/files/${fileId}`);
    if (!response.ok) throw new TeamError('file', await response.text());
    return new Uint8Array(await response.arrayBuffer());
  },
  async calendar(interviewId) {
    location.href = `/dashboard/calendar/${interviewId}`;
  }
};

export const download = (name: string, type: string, data: BlobPart) => {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/** The demo side: the same calls, answered inside this browser. */
export const demoClient = (who: string): Client => ({
  base: '/demo',
  demo: true,
  scope: `demo:${who}`,
  async call<K extends OpName>(op: K, input: Input<K>): Promise<Output<K>> {
    return (await getDemo()).call(who, op, input);
  },
  resume: async (fileId) => (await (await getDemo()).resume(who, fileId)).bytes,
  calendar: async (interviewId) =>
    download('interview.ics', 'text/calendar', await (await getDemo()).calendar(who, interviewId))
});

const ClientContext = createContext<Client>(serverClient);
const MeContext = createContext<Me | null>(null);

export const TeamClient = ({ client, children }: { client: Client; children: ReactNode }) => (
  <ClientContext value={client}>{children}</ClientContext>
);
export const MeProvider = MeContext.Provider;
export const useClient = () => useContext(ClientContext);
export const useMe = () => useContext(MeContext)!;

/** Reads something, and keeps it in the cache. */
export function useOp<K extends OpName>(
  op: K,
  input: Input<K>,
  options: { enabled?: boolean } = {}
) {
  const client = useClient();
  return useQuery({
    queryKey: [client.scope, op, input ?? null],
    queryFn: () => client.call(op, input),
    placeholderData: (before) => before,
    retry: (n, error) => !(error instanceof Error && 'code' in error) && n < 2,
    ...options
  });
}

/** Changes something, and then reads everything on the screen again. */
export function useRun() {
  const client = useClient();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function run<K extends OpName>(
    op: K,
    input: Input<K>,
    options: { done?: string | ((out: Output<K>) => string); quiet?: boolean } = {}
  ): Promise<Output<K> | null> {
    setBusy(true);
    setProblem('');
    try {
      const out = await client.call(op, input);
      await cache.invalidateQueries({ queryKey: [client.scope] });
      if (options.done)
        toast(typeof options.done === 'function' ? options.done(out) : options.done);
      return out;
    } catch (error) {
      const message =
        error instanceof Error && 'code' in error
          ? error.message
          : 'That didn’t go through. Nothing was changed. Please check your connection and try again.';
      setProblem(message);
      if (!options.quiet) toast(message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, problem, setProblem };
}

/** A link inside the team side, under /dashboard or /demo. */
export function TeamLink({
  to,
  search,
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & {
  to: string;
  search?: Record<string, unknown>;
}) {
  const { base } = useClient();
  // Paths are complete here, so the router only has to match them.
  return <Link activeOptions={{ exact: true }} {...(props as object)} to={`${base}${to}` as '/'} search={search as never} />;
}

/** Filters live in the address, so a view can be sent to a colleague. */
export function useAddress() {
  const navigate = useNavigate();
  const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
  const get = (key: string) => (search[key] === undefined ? '' : String(search[key]));
  const set = (change: Record<string, string | undefined>) =>
    void navigate({
      to: '.',
      search: ((before: Record<string, unknown>) =>
        Object.fromEntries(
          Object.entries({ ...before, ...change }).filter(([, v]) => v !== undefined && v !== '')
        )) as never,
      replace: true,
      resetScroll: false
    });
  return { get, set };
}

export function useGo() {
  const navigate = useNavigate();
  const { base } = useClient();
  return (to: string) => void navigate({ to: `${base}${to}` as '/' });
}

/** Jobs written inside the demo have no public page: the server never hears of them. */
export function usePublicLink() {
  const { demo } = useClient();
  const { company } = useMe();
  return (job: { id: string; slug: string }) =>
    demo && /^[0-9a-f-]{36}$/.test(job.id) ? null : `/careers/${company.slug}/${job.slug}`;
}
