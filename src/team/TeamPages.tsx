import { useEffect } from 'react';
import { config } from '~/config';
import { BoardPage } from './BoardPage';
import { CardPage } from './CardPage';
import { ClosePage } from './ClosePage';
import { HomePage } from './HomePage';
import { InterviewsPage } from './InterviewsPage';
import { JobPage } from './JobPage';
import { NumbersPage } from './NumbersPage';
import { Empty, Page } from './parts';
import { PeoplePage } from './PeoplePage';
import { PersonPage } from './PersonPage';
import { SettingsPage } from './SettingsPage';
import { TeamLink } from './client';

function find(path: string): [title: string, page: React.ReactNode] {
  const [first, id, third, fourth, fifth] = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (!first) return ['Jobs', <HomePage key='home' />];
  if (first === 'jobs' && id === 'new') return ['A new job', <JobPage key='new' jobId={null} />];
  if (first === 'jobs' && id && !third) return ['Board', <BoardPage key={id} jobId={id} />];
  if (first === 'jobs' && id && third === 'edit') return ['Change the job', <JobPage key={id} jobId={id} />];
  if (first === 'jobs' && id && third === 'close') return ['Close the job', <ClosePage key={id} jobId={id} />];
  if (first === 'people' && !id) return ['People', <PeoplePage key='people' />];
  if (first === 'people' && id && !third) return ['Candidate', <PersonPage key={id} candidateId={id} />];
  if (first === 'people' && id && third === 'cards' && fourth && fifth)
    return [
      'Scorecards',
      <CardPage key={`${fourth}${fifth}`} candidateId={id} applicationId={fourth} stageId={fifth} />
    ];
  if (first === 'interviews' && !id) return ['Interviews', <InterviewsPage key='interviews' />];
  if (first === 'numbers' && !id && config.parts.numbers) return ['Numbers', <NumbersPage key='numbers' />];
  if (first === 'settings' && !id) return ['Settings', <SettingsPage key='settings' />];
  return [
    'Nothing here',
    <Page key='none'>
      <Empty title='There’s nothing at this address.'>
        <p>
          <TeamLink to='' className='text-ink underline'>
            Go to your jobs
          </TeamLink>
        </p>
      </Empty>
    </Page>
  ];
}

/** Every page of the team side, for /dashboard and /demo alike. */
export function TeamPages({ path }: { path: string }) {
  const [title, page] = find(path);
  useEffect(() => {
    document.title = `${title}, ${config.name}`;
  }, [title]);
  return page;
}
