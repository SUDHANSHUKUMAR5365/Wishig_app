"""Render chapter-timed silent web tutorials from real Chrome screencasts."""
import bisect,json,os,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]
evidence=root/'output/phase34'
guides=root/'frontend/public/guides'
guides.mkdir(exist_ok=True,parents=True)
ffmpeg=os.getenv('FFMPEG') or 'ffmpeg'
chapters=json.loads((root/'frontend/src/pages/guide.json').read_text(encoding='utf8'))
def stamp(sec):
    return f'00:{sec//60:02d}:{sec%60:02d}.000'
def render(track):
    frames=evidence/'capture'/track
    data=json.loads((frames/'frames.json').read_text())
    timeline=chapters[track]
    video=guides/(track+'.mp4')
    subtitles=['WEBVTT','']
    end=80 if track=='what' else 152
    with subprocess.Popen([ffmpeg,'-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-vf','scale=720:1280:flags=lanczos,format=yuv420p','-c:v','libx264','-threads','4','-preset','veryfast','-crf','20','-movflags','+faststart','-an',str(video)],stdin=subprocess.PIPE) as enc:
        for i,(start,title,body) in enumerate(timeline):
            stop=timeline[i+1][0] if i+1<len(timeline) else end
            part=[f for f in data if f['section']==i]
            if i==0:
                part=[f for f in part if (frames/f['name']).stat().st_size>18000]
            assert part,(track,i)
            times=[f['at'] for f in part]
            # Cap gaps between actual paints so loading pauses do not dominate.
            pts=[0]
            for a,b in zip(times,times[1:]):
                pts.append(pts[-1]+min(350,b-a))
            length=(stop-start)*30
            if track=='what' and i==3:
                for theme in ('diary','letters','universe'):
                    enc.stdin.write((evidence/'covers'/(theme+'.jpg')).read_bytes()*27)
                    length-=27
            for j in range(length):
                pos=bisect.bisect_right(pts,(pts[-1]+230)*j/length)-1
                enc.stdin.write((frames/part[pos]['name']).read_bytes())
            lines=body.replace('. ','.\n').splitlines()
            for n,line in enumerate(lines):
                begin=start+n*(stop-start)//len(lines)
                finish=start+(n+1)*(stop-start)//len(lines)
                subtitles.extend([stamp(begin)+' --> '+stamp(finish),line,''])
        enc.stdin.close()
        assert enc.wait()==0
    (guides/(track+'.vtt')).write_text('\n'.join(subtitles),encoding='utf8')
    subprocess.run([ffmpeg,'-loglevel','error','-y','-ss','13.5' if track=='what' else '93','-i',str(video),'-frames:v','1','-q:v','2',str(guides/(track+'.jpg'))],check=True)
    if track=='what':
        subprocess.run([ffmpeg,'-loglevel','error','-y','-ss','12','-i',str(video),'-t','12','-an',str(evidence/'cake.mp4')],check=True)
    print(track,video.stat().st_size)
for track in sys.argv[1:] or ['what','how']:
    render(track)
