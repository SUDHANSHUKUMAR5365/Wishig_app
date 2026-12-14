import {colorSuggestions,contrastRatio,hexToRgb,hslToRgb,hsvToHex,normalizeHex,rgbToHsl,rgbToHsv} from './colorUtils';

describe('color editing conversions',()=>{
  test('normalizes complete and shorthand hex without accepting partial values',()=>{
    expect(normalizeHex('#abc')).toBe('#AABBCC');
    expect(normalizeHex('a1B2c3')).toBe('#A1B2C3');
    expect(normalizeHex('#12')).toBeNull();
    expect(normalizeHex('#12gg00')).toBeNull();
  });

  test.each(['#FF0000','#2E71CA','#D4AF37','#101827','#FFFFFF'])('%s round-trips through HSV and HSL',hex=>{
    const rgb=hexToRgb(hex);
    expect(hsvToHex(rgbToHsv(rgb))).toBe(hex);
    const hsl=rgbToHsl(rgb),roundTrip=hslToRgb(hsl);
    expect(Math.round(roundTrip.r)).toBe(rgb.r);
    expect(Math.round(roundTrip.g)).toBe(rgb.g);
    expect(Math.round(roundTrip.b)).toBe(rgb.b);
  });

  test('returns matching harmonies and measures readability contrast',()=>{
    expect(colorSuggestions('#FF0000').map(item=>item.label)).toEqual(expect.arrayContaining(['Complementary','Analogous','Triadic','Mono shade','Soft tint','Light variation']));
    expect(contrastRatio('#000000','#FFFFFF')).toBeCloseTo(21,4);
    expect(contrastRatio('#777777','#FFFFFF')).toBeLessThan(4.5);
  });
});
