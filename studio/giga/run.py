"""One-shot local GigaAM worker. Only imports code with the pinned digest."""
import os, json, sys, importlib.util, hashlib
from pathlib import Path
from dataclasses import asdict

os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1')
import torch
torch.set_num_threads(min(4,os.cpu_count() or 1))
directory=Path(sys.argv[1])
entry=json.loads(Path(__file__).with_name('catalog.json').read_text(encoding='utf8'))[sys.argv[2]]
code=directory/'modeling_gigaam.py'
if hashlib.sha256(code.read_bytes()).hexdigest()!=entry['files'][code.name]['sha256']:
    raise ValueError('GigaAM implementation checksum mismatch')
spec=importlib.util.spec_from_file_location('drama_gigaam',code)
module=importlib.util.module_from_spec(spec)
sys.modules[spec.name]=module
spec.loader.exec_module(module)
model=module.GigaAMModel.from_pretrained(str(directory),device='cpu',local_files_only=True).eval()
if len(sys.argv)>3:
    result=model.transcribe_longform(sys.argv[3],language=sys.argv[4],word_timestamps=True,fr_batch_size=1,vad_batch_size=4)
    print(json.dumps([asdict(s) for s in result['e2e'].segments],allow_nan=False))
