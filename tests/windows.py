"""Check x64 targets and bundled DLL imports without executing any PE code."""
from pathlib import Path
import struct
from zipfile import ZipFile
from hashlib import sha256
import re

def imports(blob):
    u16=lambda i:struct.unpack_from('<H',blob,i)[0]
    u32=lambda i:struct.unpack_from('<I',blob,i)[0]
    pe=u32(60)
    assert blob[pe:pe+4]==b'PE\x00\x00' and u16(pe+4)==0x8664
    opt=pe+24
    assert u16(opt)==0x20b
    sections=opt+u16(pe+20)
    def off(addr):
        for i in range(u16(pe+6)):
            pos=sections+i*40
            base=u32(pos+12)
            if base<=addr<base+u32(pos+8):
                return addr-base+u32(pos+20)
        raise ValueError(addr)
    imp=u32(opt+120)
    if not imp:return
    pos=off(imp)
    while u32(pos+12):
        start=off(u32(pos+12))
        yield blob[start:blob.index(b'\x00',start)].decode().lower()
        pos+=20

with ZipFile('release/Drama-Cut-'+__import__('json').loads(Path('package.json').read_text())['version']+'-Win-x64.zip') as archive:
    app='resources/app/'
    files=archive.namelist()
    assert app+'assets/Motion.glb' in files
    assert sha256(archive.read(app+'bin/seed.bin')).hexdigest()=='818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7'
    assert all(archive.read(app+str(p))==p.read_bytes() for root in ['assets','studio'] for p in Path(root).rglob('*') if p.is_file() and not p.name.startswith('.'))
    for n in ['uv.exe','cli/bin/codex.exe','whisper-cli.exe','ffmpeg.exe']:
        assert app+'bin/'+n in files
    libs={Path(n).name.lower() for n in files}
    needed=set()
    for file in files:
        if not (file=='Drama Cut.exe' or file.startswith(app+'bin/') and file.endswith(('.dll','.exe'))):continue
        for lib in imports(archive.read(file)):
            if not lib.startswith('api-ms-win') and lib not in libs:needed.add(lib)
    # Matching amd64 payloads verified in Microsoft's VC++ 14.44 x64 package.
    runtime={'vcomp140.dll','vcruntime140.dll','vcruntime140_1.dll','msvcp140.dll'}
    system={'shell32.dll','kernel32.dll','ncrypt.dll','ole32.dll','user32.dll','ws2_32.dll','msvcrt.dll','imm32.dll','avicap32.dll','dwrite.dll','setupapi.dll','oleaut32.dll','iphlpapi.dll','winmm.dll','ntdll.dll','version.dll','gdi32.dll','crypt32.dll','advapi32.dll','shlwapi.dll'}
    # System APIs used by the bundled CLI, uv, and the optional voice runtime on Windows 10/11.
    system.update({'fwpuclnt.dll','bcryptprimitives.dll','tdh.dll','winhttp.dll','dbghelp.dll','secur32.dll','combase.dll','cfgmgr32.dll','userenv.dll','wtsapi32.dll','bcrypt.dll','dnsapi.dll','mmdevapi.dll','netapi32.dll'})
    assert not needed-(runtime|system),needed-(runtime|system)
    print('Expected Windows and runtime imports',sorted(needed))
