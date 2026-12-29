import { config } from '~/config';

export const layerwise = 'https://layerwise.app';

/** Powered by Layerwise, for the footer of public pages. */
export const Badge = ({ dark = false }: { dark?: boolean }) =>
  config.parts.layerwiseBadge ? (
    <a href={layerwise} target='_blank' rel='noopener' className='inline-block shrink-0'>
      <img
        src={`https://layerwise.app/powered-by${dark ? '-dark' : ''}.png`}
        alt='Powered by Layerwise'
        width={174}
        height={28}
        loading='lazy'
      />
    </a>
  ) : null;
