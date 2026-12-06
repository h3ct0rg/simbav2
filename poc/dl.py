import urllib.request, time, os, sys
from urllib.error import HTTPError
def dl(name, job, n):
    os.makedirs(name, exist_ok=True)
    for i in range(n):
        p=f'{name}/{i}.png'
        if os.path.exists(p): continue
        for _ in range(240):
            try:
                req=urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{job}/download?index={i}',headers={'User-Agent':'Mozilla/5.0'})
                open(p,'wb').write(urllib.request.urlopen(req).read()); break
            except HTTPError as e:
                if e.code in (423,404,425,429): time.sleep(5); continue
                raise
args=sys.argv[1:]
for k in range(0,len(args),3): dl(args[k], args[k+1], int(args[k+2]))
print('ok')
