"""Apply pinned exact raw ZIP recipe. Usage: python apply-transport-recipe.py R1 RECIPE NEW_R2"""
import base64,hashlib,json,os,stat,sys
from pathlib import Path
SOURCE_SHA='5f7a363343dab2a48dc09325491f8bd1386d6c026e7b6dad39949faa7b91c338'
TARGET_SHA='bf41ffe2302c90a4e1473113452232bc975b16591a4ffd5fe83bf777d5d591b9'
SOURCE_BYTES=297905151;TARGET_BYTES=297907863

def digest(file):
    h=hashlib.sha256()
    for b in iter(lambda:file.read(4*1024*1024),b''):h.update(b)
    return h.hexdigest()

def apply(source,recipefile,target):
    assert not source.is_symlink() and source.is_file()
    assert not target.exists() and not target.is_symlink() and source.resolve()!=target.resolve()
    recipe=json.loads(recipefile.read_text(encoding='utf-8'))
    assert recipe['schema']==1 and recipe['sourceSha256']==SOURCE_SHA and recipe['targetSha256']==TARGET_SHA
    assert recipe['sourceBytes']==SOURCE_BYTES and recipe['targetBytes']==TARGET_BYTES
    assert type(recipe['literalBytes']) is int and 0<=recipe['literalBytes']<8*1024*1024
    literal=0;written=0;whole=hashlib.sha256()
    with source.open('rb') as src:
        before=os.fstat(src.fileno());assert stat.S_ISREG(before.st_mode) and before.st_size==SOURCE_BYTES
        assert digest(src)==SOURCE_SHA,'Source whole SHA mismatch'
        with target.open('xb') as out:
            for segment in recipe['segments']:
                length=segment['length'];assert type(length) is int and 0<length<=TARGET_BYTES and written+length<=TARGET_BYTES
                h=hashlib.sha256()
                if 'copyOffset' in segment:
                    assert 'literalB64' not in segment
                    offset=segment['copyOffset'];assert type(offset) is int and 0<=offset<=SOURCE_BYTES-length
                    src.seek(offset);remaining=length
                    while remaining:
                        b=src.read(min(4*1024*1024,remaining));assert b;out.write(b);h.update(b);whole.update(b);remaining-=len(b)
                else:
                    b=base64.b64decode(segment['literalB64'],validate=True);assert len(b)==length
                    literal+=length;assert literal<8*1024*1024
                    out.write(b);h.update(b);whole.update(b)
                assert h.hexdigest()==segment['sha256'],'Raw segment SHA mismatch'
                written+=length
            assert written==TARGET_BYTES and literal==recipe['literalBytes']
            out.flush();os.fsync(out.fileno());assert os.fstat(out.fileno()).st_size==TARGET_BYTES
        after=os.fstat(src.fileno());assert (before.st_dev,before.st_ino,before.st_size,before.st_mtime_ns)==(after.st_dev,after.st_ino,after.st_size,after.st_mtime_ns)
    assert whole.hexdigest()==TARGET_SHA,'Reconstructed whole SHA mismatch'
    with target.open('rb') as rebuilt:assert digest(rebuilt)==TARGET_SHA
    result={'passed':True,'source':str(source),'target':str(target),'bytes':written,'sha256':whole.hexdigest(),'literalBytes':literal,'segments':len(recipe['segments']),'recompressed':False}
    print(json.dumps(result,ensure_ascii=False));return result
if __name__=='__main__':
    assert len(sys.argv)==4
    apply(*(Path(p) for p in sys.argv[1:]))
