from pathlib import Path
import json
from subprocess import check_output, run
import os
root=Path(os.environ.get('DRAMA_FIXTURES','work/qa'))
checked={}
checks=[('Layered.mp4',['h264','aac'],6.042),('Separate.wav',['pcm_s16le'],6.042),('Motion.mp4',['h264'],6)]
if (root/'Journey.mp4').is_file():
    checks.append(('Journey.mp4',['h264','aac'],9.88))
for name,streams,duration in checks:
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
assert ' --> ' in (root/'Test.srt').read_text(encoding='utf-8')
(root/'verification.json').write_text(json.dumps(checked,ensure_ascii=False,indent=2),encoding='utf-8')
