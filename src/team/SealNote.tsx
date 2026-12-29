import type { Round } from '~/core/rounds';
import { owedCards, sealWords, type Piece } from '~/core/seal';
import type { Output } from '~/core/team';
import { TeamLink } from './client';

type Pieces = { piece: Piece; to?: string }[];
const Sentence = ({ pieces }: { pieces: Pieces }) =>
  pieces.map(({ piece, to }, at) =>
    to ? (
      <TeamLink key={at} to={to} className='font-bold underline'>
        {piece.text}
      </TeamLink>
    ) : (
      piece.text
    )
  );

/** What is missing before this round opens, with a link to every card the reader owes. */
export function SealNote({
  round,
  person,
  applicationId,
  here
}: {
  round: Round;
  person: { id: string; name: string };
  applicationId: string;
  /** The step of the card being written on this page, which needs no link to itself. */
  here?: string;
}) {
  const pieces = sealWords(round, person.name).map((piece) => ({
    piece,
    to:
      piece.stageId && piece.stageId !== here
        ? `/people/${person.id}/cards/${applicationId}/${piece.stageId}`
        : undefined
  }));
  return <Sentence pieces={pieces} />;
}

/** Every card the reader owes on this person, linked. Notes wait for all of them. */
export function OwedCards({ person }: { person: Output<'person.get'> }) {
  const owed = person.applications.flatMap((app) =>
    app.rounds
      .filter((r) => r.mine && !r.mine.sentAt)
      .map((r) => ({ stageId: r.stageId, stageName: r.stageName, app: app.id }))
  );
  const pieces = owedCards(owed, person.name).map((piece) => {
    const app = owed.find((o) => o.stageId === piece.stageId)?.app;
    return { piece, to: app && `/people/${person.id}/cards/${app}/${piece.stageId}` };
  });
  return <Sentence pieces={pieces} />;
}
