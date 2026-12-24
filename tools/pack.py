"""Export a reviewed CurseForge mk10 client. No account data, maps, logs or private settings."""
import hashlib, json, sys, zipfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'channel' / 'files'
OUT.mkdir(parents=True, exist_ok=True)
profile, export = map(Path, sys.argv[1:3])
info = json.loads((profile/'minecraftinstance.json').read_text('utf-8-sig'))
by_id = {(a['addonID'], (a['installedFile'] or {}).get('id')):a for a in info['installedAddons']}
version = sys.argv[3]
repo = 'TorchOwO/Nightsky-PUBG-Launcher'
files = []

def add(name, data, url=None, default=False):
    digest = hashlib.sha256(data).hexdigest()
    if url is None:
        asset = digest + Path(name).suffix
        (OUT/asset).write_bytes(data)
        url = 'https://raw.githubusercontent.com/' + repo + '/codex/night-sky-launcher/channel/files/' + asset
    item = dict(path=name, sha256=digest, bytes=len(data), url=url)
    if default:
        item['default'] = True
    files.append(item)

custom = ('pubgflight-forge-', 'mk11-voiceguard-forge-', 'mk11-nicknames-forge-')
configs = {'config/voicechat/voicechat-client.properties', 'config/teamshudplus-client.toml',
           'config/koreanpatch.json5', 'config/playerrevive-client.json', 'config/tacz-client.toml',
           'config/lrtactical-client.toml', 'config/biggerstacks-client.toml'}
with zipfile.ZipFile(export) as pack:
    manifest = json.loads(pack.read('manifest.json'))
    assert manifest['minecraft'] == {'version':'1.20.1','modLoaders':[{'id':'forge-47.4.10','primary':True}]}
    for item in manifest['files']:
        a = by_id[item['projectID'], item['fileID']]
        n = a['fileNameOnDisk']
        if not n.endswith('.jar'):
            continue
        assert n == Path(n).name
        data = (profile/'mods'/n).read_bytes()
        sha1 = hashlib.sha1(data).hexdigest()
        assert any(h['type']==1 and h['value']==sha1 for h in a['installedFile']['hashes'])
        if a.get('allowModDistribution') is True:
            url = a['installedFile']['downloadUrl']
            assert urlsplit(url).hostname == 'edge.forgecdn.net'
        else:
            request = Request('https://api.modrinth.com/v2/version_file/'+sha1+'?algorithm=sha1',
                              headers={'User-Agent':repo+'/1.0'})
            result = json.load(urlopen(request, timeout=20))
            url = next(f['url'] for f in result['files'] if f['hashes']['sha512']==hashlib.sha512(data).hexdigest())
            assert urlsplit(url).hostname == 'cdn.modrinth.com'
        add('mods/'+n, data, url)
    for entry in pack.namelist():
        name = entry.removeprefix('overrides/')
        if name.startswith('mods/') and name.endswith('.jar'):
            assert Path(name).name.startswith(custom)
            assert pack.read(entry) == (profile/name).read_bytes()
            add(name, pack.read(entry))
        elif name in configs or (name.startswith('journeymap/config/5.10/') and name.endswith('.config')):
            add(name, pack.read(entry), default=True)
mods = [x for x in files if x['path'].startswith('mods/')]
assert {x['path'] for x in mods} == {'mods/'+f.name for f in (profile/'mods').glob('*.jar')}
assert len(mods)==31 and len({x['path'].lower() for x in files})==len(files)
payload = dict(schema=1, version=version, minecraft='1.20.1', forge='47.4.10',
               news='수송기 경로 표시 · 한글 닉네임 · 팀원 위치 공유 · 음성 아이콘 숨김',
               files=sorted(files,key=lambda f:f['path']))
channel = ROOT/'channel'
channel.mkdir(exist_ok=True)
(channel/'stable.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2)+'\n','utf8')
print(len(mods),'mods,',len(files)-len(mods),'defaults,',sum(x['bytes'] for x in files),'bytes')
