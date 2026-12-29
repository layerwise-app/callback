import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getDemo } from '~/demo';
import { demoClient, TeamClient } from '~/team/client';
import { Shell } from '~/team/Shell';
import { TeamPages } from '~/team/TeamPages';

const KEY = 'callback-demo-who';

export function Demo({ path }: { path: string }) {
    const cache = useQueryClient();
    const [who, setWho] = useState(() => localStorage.getItem(KEY) ?? 'ruth');
    const client = useMemo(() => demoClient(who), [who]);
    const become = (id: string) => {
      localStorage.setItem(KEY, id);
      setWho(id);
    };
    return (
      <TeamClient client={client}>
        <Shell
          key={who}
          demo={{
            setWho: become,
            startOver: async () => {
              await (await getDemo()).startOver();
              become('ruth');
              await cache.invalidateQueries();
              toast('The demo is back at the start.');
            }
          }}
        >
          <TeamPages path={path} />
        </Shell>
      </TeamClient>
    );
}
