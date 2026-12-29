import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sharePicture } from '~/server/share-picture';

it('draws a small PNG of the right size, also for long and foreign titles', async () => {
  for (const title of ['Shop carpenter', 'Bookkeeper, 20 hours a week', 'Señor Łódź coördinator of très long hyphenated-responsibilities and more 漢']) {
    const bytes = await sharePicture({ title, company: 'Osgood & Pine', line: 'Duluth, Minnesota. $26 to $34 an hour.', closed: false });
    if (process.env.SHOW) writeFileSync(`${process.env.SHOW}/${title.length}.png`, bytes);
    expect(Array.from(bytes.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
    expect(bytes.length).toBeLessThan(200_000);
  }
});
