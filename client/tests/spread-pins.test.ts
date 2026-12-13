import { describe, expect, it } from 'vitest';
import { spreadPins } from '../src/lib/spreadPins';

const at = (id: string, lat: number) => ({ id, lat, lng: 79.9 });

describe('spreadPins', () => {
  it('leaves a lone pin where it is', () => {
    expect(spreadPins([at('a', 23.1), at('b', 23.2)])).toEqual(new Map([['a', [0, 0]], ['b', [0, 0]]]));
  });

  it('keeps pins at one venue far enough apart to click', () => {
    for (const count of [2, 5, 9]) {
      const offsets = [...spreadPins(Array.from({ length: count }, (_, i) => at(`e${i}`, 23.1))).values()];
      offsets.forEach(([x, y], i) => {
        const [nx, ny] = offsets[(i + 1) % count]!;
        expect(Math.hypot(x - nx, y - ny)).toBeGreaterThanOrEqual(20);
      });
    }
  });
});
