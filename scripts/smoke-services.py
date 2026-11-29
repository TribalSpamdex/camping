"""Live endpoint contracts. Uses a public Barnstaple town-centre fixture."""
import subprocess,json,datetime,tempfile
from pathlib import Path
sources={
 'frontend':'https://tribalspamdex.github.io/camping/version.json',
 'worker':'https://camping-backend.bhcharlton.workers.dev/health',
 'overnight':'https://raw.githubusercontent.com/TribalSpamdex/camping-backend./main/overnight-data.json',
 'fuel':'https://cheapfuelnearme.uk/api/v1/stations.json',
 'road':'https://routing.openstreetmap.de/routed-car/table/v1/driving/-4.06,51.08;-4.289,51.567?sources=0&annotations=distance,duration',
 'postcode':'https://api.postcodes.io/postcodes/EX311DG',
 'weather':'https://api.open-meteo.com/v1/forecast?latitude=51.08&longitude=-4.06&daily=temperature_2m_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunshine_duration&wind_speed_unit=mph&timezone=Europe%2FLondon&forecast_days=16'}
rows=[]
for name,url in sources.items():
 with tempfile.NamedTemporaryFile() as f:
  r=subprocess.run(['curl','-s','--fail','-L','--max-time','20',url,'-o',f.name]);row={'service':name,'url':url,'curl_exit':r.returncode,'checked':datetime.datetime.now(datetime.timezone.utc).isoformat()}
  if r.returncode==0:
   try:
    j=json.load(open(f.name));row['schema_ok']=isinstance(j,dict)
    if name=='frontend':row['version']=j.get('version')
    if name=='worker':row['response']=j
    if name=='overnight':row.update(records=len(j.get('elements',[])),updated=j.get('updated'))
    if name=='fuel':row.update(records=len(j.get('stations',[])),updated=j.get('source_generated_at'))
    if name=='road':row.update(code=j.get('code'),miles=j['distances'][0][1]/1609.344,minutes=j['durations'][0][1]/60)
    if name=='postcode':row['status']=j.get('status')
    if name=='weather':row['dates']=j.get('daily',{}).get('time')
   except Exception as e:row.update(schema_ok=False,error=str(e))
  rows.append(row);print(json.dumps(row),flush=True)
Path('evidence/live-service-contracts.json').write_text(json.dumps(rows,indent=2)+'\n')
