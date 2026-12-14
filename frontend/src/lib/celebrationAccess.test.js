import {readAuthorizedCelebration,readEntranceMetadata} from './celebrationAccess';

describe('readAuthorizedCelebration',()=>{
  const event={id:'event-123',memory_theme:'diary',person_name:'Ari'};

  it('accepts the backend payload only for the requested celebration',()=>{
    const result=readAuthorizedCelebration({event,grant:'guest-grant'},event.id);
    expect(result).toEqual({event,grant:'guest-grant'});
  });

  it('allows an absent optional guest grant',()=>{
    expect(readAuthorizedCelebration({event,grant:null},event.id).grant).toBeNull();
  });

  it.each([
    [null,'event-123'],
    [{},'event-123'],
    [{event:null},'event-123'],
    [{event:[]},'event-123'],
    [{event:{id:'other-event'}},'event-123'],
  ])('rejects an invalid authorized response without accepting protected content', (payload,id)=>{
    expect(()=>readAuthorizedCelebration(payload,id)).toThrow('response was incomplete');
  });
});

describe('readEntranceMetadata',()=>{
  it('accepts entrance metadata only for the requested celebration',()=>{
    const metadata={id:'event-123',locked:true,memory_theme:'diary'};
    expect(readEntranceMetadata(metadata,metadata.id)).toBe(metadata);
  });

  it.each([null,{},[],{id:'different-event'}])('rejects missing or mismatched metadata',payload=>{
    expect(()=>readEntranceMetadata(payload,'event-123')).toThrow('details could not be loaded');
  });
});
