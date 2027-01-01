import axios from 'axios';
import { photoQueue, retryTransient, thumbnail } from './photoQueue';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), isAxiosError: e => !!e.isAxiosError }));
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
beforeEach(() => {
  jest.clearAllMocks();
  axios.get.mockResolvedValue({ data: { cloud_name: 'fixture' } });
});

test('three parallel originals share one scoped signature and retain slot identity', async () => {
  const releases = [];
  axios.post.mockImplementation((endpoint, body) => endpoint.includes('sticker')
    ? Promise.resolve({data:{width:1}})
    : new Promise(resolve => releases.push(() => resolve({data:{secure_url:body.get('file').name, width:80}}))));
  const updates = jest.fn();
  const queue = photoQueue('/api', 'fixture', 'scope', updates);
  for (let i=0; i<4; i++) queue.add('slot'+i, new File(['x'], i+'.png', {type:'image/png'}));
  await tick();
  expect(releases).toHaveLength(3);
  expect(axios.get).toHaveBeenCalledTimes(1);
  releases[2]();
  await tick();
  expect(updates).toHaveBeenCalledWith('slot2', expect.objectContaining({url:'2.png',width:80}));
  expect(releases).toHaveLength(4);
  queue.cancel('slot0');
  releases.forEach(release => release());
  await tick();
  expect(updates).not.toHaveBeenCalledWith('slot0', expect.objectContaining({url:'0.png'}));
  queue.dispose();
});

test('permanent failure can be retried without resending a successful original', async () => {
  const update = jest.fn();
  const queue = photoQueue('/api', 'fixture', 'scope', update);
  axios.post.mockRejectedValueOnce({isAxiosError:true,response:{status:403}})
    .mockResolvedValueOnce({data:{secure_url:'saved'}}).mockRejectedValueOnce(new Error('optional sticker unavailable'));
  queue.add('slot', new File(['x'],'one.png'));
  await tick();
  expect(update).toHaveBeenCalledWith('slot',{pending:'Failed'});
  queue.retry('slot');
  await tick();
  expect(update).toHaveBeenCalledWith('slot',expect.objectContaining({url:'saved'}));
  queue.retry('slot');
  expect(axios.post).toHaveBeenCalledTimes(3);
  queue.dispose();
});

test('temporary interruptions retry and signed or local images keep their URL', async () => {
  const send = jest.fn().mockRejectedValueOnce({isAxiosError:true,response:{status:503}}).mockResolvedValue('ok');
  await expect(retryTransient(send,new AbortController().signal)).resolves.toBe('ok');
  expect(send).toHaveBeenCalledTimes(2);
  expect(thumbnail('blob:demo')).toBe('blob:demo');
  expect(thumbnail('https://res.cloudinary.com/demo/image/upload/v123/a.jpg')).toContain('w_360');
});

test('capable browsers bound large batches to four originals', async () => {
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable:true, value:8 });
  Object.defineProperty(navigator, 'deviceMemory', { configurable:true, value:8 });
  const queue = photoQueue('/api', 'fixture', 'scope', jest.fn());
  try {
    axios.post.mockImplementation(()=>new Promise(()=>{}));
    for(let i=0;i<6;i++)queue.add('slot'+i,new File(['x'], i+'.png'));
    await tick();
    expect(axios.post).toHaveBeenCalledTimes(4);
    expect(axios.get).toHaveBeenCalledTimes(1);
  } finally {
    queue.dispose();
    delete navigator.hardwareConcurrency;
    delete navigator.deviceMemory;
  }
});
