"""Package the built frontend and plain PHP backend. No server build tools needed."""
from pathlib import Path
import hashlib, tempfile, zipfile

frontend=Path(__file__).resolve().parents[1]
workspace=frontend.parent
dist=frontend/'dist-server'
backend=workspace/'server' if (workspace/'server').is_dir() else workspace/'backend'
output=workspace/'outputs/Pinpoint-V2-Hostinger.zip'
files={}
for root in [dist,backend]:
    for p in root.rglob('*'):
        if not p.is_file(): continue
        name=p.relative_to(root).as_posix()
        if root==dist and name.startswith('device-ai/'): continue
        if root==backend and (name.startswith(('tests/','uploads/','logs/')) and not name.endswith('/.htaccess')): continue
        if name in ['config.php','install.lock','.setup.lock','.gitignore'] or name.endswith(('.log','.pyc')):continue
        files[name]=p
for required in ['index.html','.htaccess','install.php','config.sample.php','schema.sql','seed.sql','README.md','api/index.php','api/health.php','logs/.htaccess','uploads/.htaccess']:
    if required not in files:raise RuntimeError('Missing '+required)
output.parent.mkdir(exist_ok=True)
with tempfile.NamedTemporaryFile(dir=output.parent,delete=False)as tmp:stage=Path(tmp.name)
try:
    with zipfile.ZipFile(stage,'w',zipfile.ZIP_DEFLATED)as z:
        for name,p in sorted(files.items()):z.write(p,name)
    with zipfile.ZipFile(stage)as z:
        assert z.testzip() is None
        for name,p in files.items():assert hashlib.sha256(z.read(name)).digest()==hashlib.sha256(p.read_bytes()).digest()
    stage.replace(output)
    print(f'Verified {len(files)} files: {output} ({output.stat().st_size:,} bytes)')
finally:stage.unlink(missing_ok=True)
