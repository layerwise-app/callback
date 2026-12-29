/** Photos are saved in public/photos in 3 widths. README.md lists the sources. */
const photos = {
  'canoe-in-mist': { widths: [960, 1600, 2400], ratio: [2400, 1152] },
  'canoe-in-mist-tall': { widths: [480, 780, 1170], ratio: [1170, 1342] },
  'hands-on-plane': { widths: [640, 1080, 1600], ratio: [1600, 900] },
  'shavings-in-window-light': { widths: [640, 1080, 1600], ratio: [1600, 1025] },
  'sanding-a-plank': { widths: [640, 1080, 1600], ratio: [1600, 1382] },
  'block-plane': { widths: [640, 1080, 1600], ratio: [1600, 1100] },
  'bow-over-dark-water': { widths: [640, 1080, 1600], ratio: [1600, 1118] },
  'boats-at-rest': { widths: [640, 1080, 1600], ratio: [1600, 827] }
} as const;
export type PhotoName = keyof typeof photos;

export const srcSet = (name: PhotoName) =>
  photos[name].widths.map((w) => `/photos/${name}-${w}.webp ${w}w`).join(', ');

export function Photo({
  name,
  alt,
  sizes,
  className
}: {
  name: PhotoName;
  alt: string;
  /** How wide it is shown, like "(min-width: 900px) 50vw, 100vw". */
  sizes: string;
  className?: string;
}) {
  const { widths, ratio } = photos[name];
  return (
    <img
      src={`/photos/${name}-${widths[1]}.webp`}
      srcSet={srcSet(name)}
      sizes={sizes}
      width={ratio[0]}
      height={ratio[1]}
      alt={alt}
      loading='lazy'
      decoding='async'
      className={className}
    />
  );
}
