import {colorLabels,resolveCelebration,resolveCake} from './celebrationStyle';
import {memoryThemes} from './memoryThemes';
import {getTheme} from './themes';

describe.each(Object.entries(memoryThemes))('%s appearance',(id,spec)=>{
  const automatic={memory_theme:id,theme:'auto'};
  test('recommended palette, saved presets and reset',()=>{
    expect(resolveCelebration(automatic).id).toBe(spec.colors[0]);
    for(const theme of ['royal_gold','neon_cyber']){
      expect(resolveCelebration({...automatic,theme}).colors.background).toBe(getTheme(theme).colors.background);
    }
    expect(resolveCelebration({...automatic,color_overrides:{}})).toEqual(resolveCelebration(automatic));
  });
  test('each override survives serialization and switching experience',()=>{
    for(const key of Object.keys(colorLabels)){
      const event={...automatic,color_overrides:{[key]:'#218464'}};
      for(const memory_theme of Object.keys(memoryThemes)){
        expect(resolveCelebration(JSON.parse(JSON.stringify({...event,memory_theme}))).colors[key]).toBe('#218464');
      }
    }
  });
  test('cake inherits palette while retaining explicit cake choices',()=>{
    const colors=resolveCelebration(automatic).colors;
    expect(resolveCake({...automatic,cake:{design:null}},colors).design).toBeTruthy();
    expect(resolveCake({...automatic,cake:{candles:12,music:false}},colors)).toMatchObject({color:colors.primary,candles:12,music:false});
  });
});
