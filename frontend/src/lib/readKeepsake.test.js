import {strToU8,zipSync} from 'fflate';
import {readKeepsake} from './readKeepsake';

function archive(fields={},version=2){
  const event={id:'keepsake',person_name:'Mira',photos:[{url:'media/1.jpg'}],...fields};
  return zipSync({'manifest.json':strToU8(JSON.stringify({version,event})),
    'player.js':strToU8('throw Error()'),'media/1.jpg':[new Uint8Array([1]),{level:0}]});
}
beforeEach(()=>{
  URL.createObjectURL=jest.fn(()=> 'blob:local');
  URL.revokeObjectURL=jest.fn();
});
test('reads data only and releases local media',()=>{
  const {event,dispose}=readKeepsake(archive());
  expect(event.photos[0].url).toBe('blob:local');
  dispose();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
});
test('rejects invalid, remote or missing files',()=>{
  for(const bytes of [archive({},1),new Uint8Array(3),archive({song_url:'https://example.invalid/song'}),
    archive({timeline:[{image_url:'media/2.png'}]}),archive({memory_theme:'invalid'})]){
    expect(()=>readKeepsake(bytes)).toThrow(/unsupported/);
  }
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
});
