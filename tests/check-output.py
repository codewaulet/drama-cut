from pathlib import Path
import json
from subprocess import check_output, run
root=Path('work/v2')
checked={}
for name,streams,duration in [('studio.mp4',['h264','aac'],6.042),('mix.mp4',['h264','aac'],5.242),('mute.mp4',['h264'],5.242),('mix.wav',['pcm_s16le'],5.242),('mascot.mp4',['h264','aac'],1.72)]:
    path=root/name
    data=json.loads(check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,duration:stream_tags:format_tags:chapter','-of','json',str(path)]))
    assert not data.get('chapters')
    assert [s['codec_name'] for s in data['streams']]==streams
    for s in data['streams']:
        assert abs(float(s['duration'])-duration)<.055
    tags=data['format']['tags']
    assert tags['comment']=='Ручная правка выполнена в Drama Cut'
    assert tags['artist']==tags['album']=='DRAMA RECORD'
    for k in ['codex','giga','whisper','нейро','location','date','user:','/users/']:
        assert k not in json.dumps(data,ensure_ascii=False).lower()
    run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-i',str(path),'-f','null','-'],check=True)
    checked[name]=data
    print(name,'OK')
assert (root/'mix.srt').read_text().splitlines()[2]=='на своей площадке'
Path('release/v2/verification.json').write_text(json.dumps(checked,ensure_ascii=False,indent=2))
