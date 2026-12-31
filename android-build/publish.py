import sys
if not __debug__: sys.exit("Assertions required")
"""Run from an approved, extracted Actions artifact folder with boto3 and Android build tools."""
import json,os,hashlib,pathlib,subprocess,boto3,re
from botocore.exceptions import ClientError
bucket=os.environ['RELEASE_BUCKET']
account=os.environ['R2_ACCOUNT']
assert re.fullmatch('[0-9a-f]{32}',account)
r2=boto3.client('s3',region_name='auto',endpoint_url=f'https://{account}.r2.cloudflarestorage.com')
raw=pathlib.Path('latest.json').read_bytes()
m=json.loads(raw)
code=int(m['versionCode'])
key=f'{code}.apk'
assert m['apk']=='https://wordside.pages.dev/mobile/'+key and m['status']=='published'
assert m['packageName']=='com.wordside.app' and 1<=m['minimum']<=code
assert m['signerSha256']==os.environ['SIGNER_SHA256'].lower()
def digest(data):return hashlib.sha256(data).hexdigest()
apk=pathlib.Path(key).read_bytes()
assert len(apk)==m['size'] and digest(apk)==m['sha256']
cert=subprocess.check_output(['apksigner','verify','--print-certs',key],text=True)
assert 'Signer #1 certificate SHA-256 digest: '+os.environ['SIGNER_SHA256'].lower()+'\n' in cert
assert subprocess.check_output(['aapt','dump','badging',key],text=True).startswith(f"package: name='com.wordside.app' versionCode='{code}' versionName='{m['versionName']}'")
condition={'IfNoneMatch':'*'}
try:
 old=r2.get_object(Bucket=bucket,Key='latest.json')
 previous=json.load(old['Body']); assert previous['versionCode']<code
 assert previous['signerSha256']==m['signerSha256']
 condition={'IfMatch':old['ETag']}
except ClientError as exc:
 if exc.response['Error']['Code']!='NoSuchKey':raise
r2.put_object(Bucket=bucket,Key=key,Body=apk,IfNoneMatch='*',ContentType='application/vnd.android.package-archive')
assert r2.get_object(Bucket=bucket,Key=key)['Body'].read()==apk
r2.put_object(Bucket=bucket,Key='latest.json',Body=raw,ContentType='application/json',CacheControl='no-store',**condition)
