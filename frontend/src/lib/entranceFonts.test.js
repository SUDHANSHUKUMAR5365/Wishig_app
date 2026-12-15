import { loadFonts } from './fonts';
import { startEntranceFontLoad } from './entranceFonts';

jest.mock('./fonts', () => ({ loadFonts: jest.fn(() => Promise.resolve([true, true])) }));

describe('startEntranceFontLoad', () => {
  it('starts the async loader without returning its Promise as an effect cleanup', () => {
    loadFonts.mockReturnValue(Promise.resolve([true, true]));
    const result = startEntranceFontLoad('Caveat', 'Alice');
    expect(result).toBeUndefined();
    expect(loadFonts).toHaveBeenCalledWith(['Caveat', 'Alice']);
  });
});
