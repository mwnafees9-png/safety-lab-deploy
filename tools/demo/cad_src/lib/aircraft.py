"""out/<key>.json (geometry) + the program's units, systems and runs -> out/<key>.aircraft.json, the input of tools/demo/cad_common/make_step.js"""
import sys,json,re,pickle,math,subprocess; sys.path[:0]=['/home/claude/cad/lib','/home/claude/cad']
from pack import geometry,srgb; from cadkit import *; import numpy as np
from OCP.BRepPrimAPI import BRepPrimAPI_MakeRevol
R='/home/claude/sl/tools/demo/'
A=dict(
 hl1=('Aeolus HL-1','HL1','aeolus_hl1.step','Aeolus HL-1 outsized freighter: airframe, equipment and routing','Aeolus systems team'),
 petrel=('Petrel BW-250','BW250','petrel_bw250.step','Petrel BW-250 blended wing body airliner: airframe, equipment and routing','Petrel systems team'),
 kestrel=('K350 Kestrel','K350','kestrel_k350.step','K350 Kestrel commuter turboprop: airframe, equipment and routing','Kestrel systems team'),
 halcyon=('Halcyon HA-10','HA10','halcyon_ha10.step','Halcyon HA-10 hybrid-electric amphibian: airframe, equipment and routing','Halcyon systems team'),
 vayu=('Vayu V-1','V1','vayu_v1.step','Vayu V-1 eVTOL air taxi: airframe, equipment and routing','Vayu systems team'),
 barracuda=('Barracuda','BAR','barracuda.step','Barracuda autonomous air vehicle: airframe, equipment and routing','Barracuda systems team'))
SYS=dict(fcs=('27','Flight controls'),avi=('31','Avionics and displays'),eps=('24','Electrical power'),bat=('24','Batteries'),fuel=('28','Fuel'),hyd=('29','Hydraulic power'),prop=('71','Propulsion'),ldg=('32','Landing gear and braking'),safe=('26','Fire protection and safety'),nav=('34','Navigation'),com=('23','Communications'),cabin=('25','Cabin and seats'),ecs=('21','Environmental control and cooling'),cargo=('50','Cargo handling'),pay=('45','Payload'))
KIND=dict(wire=('W','WIRING','Electrical wiring interconnection (EWIS)','Harness',(.93,.78,.16)),hv=('P','HIGH VOLTAGE WIRING','High voltage power feeders','HV feeder',(.95,.45,.08)),hyd=('H','HYDRAULIC LINES','Hydraulic tubing','Tube',(.14,.62,.28)),fuel=('F','FUEL LINES','Fuel tubing','Tube',(.66,.24,.66)),bleed=('B','BLEED DUCTS','Bleed and conditioned air ducting','Duct',(.80,.80,.82)),oxy=('O','OXYGEN LINES','Oxygen tubing','Tube',(.22,.66,.90)),cool=('C','COOLANT LINES','Liquid cooling loops','Tube',(.20,.55,.80)))
LONG=dict(hydraulic='hyd',oxygen='oxy')
def capsule(r,L):   # a tube whose round ends reach half a radius past the stretch, so the bends close
    c=r; e1=BRepBuilderAPI_MakeEdge(gp_Pnt(0,0,-c),gp_Pnt(0,0,L+c)).Edge(); s=math.sqrt(.5)*r
    from OCP.GC import GC_MakeArcOfCircle
    a=GC_MakeArcOfCircle(gp_Pnt(0,0,L+c),gp_Pnt(s,0,L+s),gp_Pnt(r,0,L)).Value(); b=GC_MakeArcOfCircle(gp_Pnt(r,0,0),gp_Pnt(s,0,-s),gp_Pnt(0,0,-c)).Value()
    w=BRepBuilderAPI_MakeWire(e1,BRepBuilderAPI_MakeEdge(a).Edge(),BRepBuilderAPI_MakeEdge(gp_Pnt(r,0,L),gp_Pnt(r,0,0)).Edge(),BRepBuilderAPI_MakeEdge(b).Edge()).Wire()
    return BRepPrimAPI_MakeRevol(BRepBuilderAPI_MakeFace(w).Face(),gp_Ax1(gp_Pnt(0,0,0),gp_Dir(0,0,1))).Shape()
def ident(n):   # an airframe part's ident
    m=re.search(r'\bFR(\d+)\b',n)
    if m: return 'FR'+m.group(1)
    m=re.match(r'(Fan rotor disc|High-pressure turbine disc|Fan blades), engine (\d)',n)
    if m: return 'ENG-%s-%s'%(m.group(2),'HPT' if 'turb' in n else 'FAN')
    if n.startswith('WIN-'): return n
    t=re.sub(r'[^A-Za-z0-9.]+',' ',n).upper().split(); drop={'THE','AND','OF','AT','M','ON'}; t=[w for w in t if w not in drop]
    return '-'.join((w[:4] if not re.search(r'\d',w) else w) if w not in('LEFT','RIGHT') else w[0] for w in t)[:28]
if __name__=='__main__':
    d=sys.argv[1]; name,pn,file,title,author=A[d]; P=json.load(open('out/%s.json'%d))['parts']; ST=[]; seen={}
    RP=dict(hl1='hl1_cad',petrel='petrel_cad').get(d)
    if RP:
        J=json.loads(subprocess.run(['node','-e',"const I=require('%s/items'),R=require('%s/%s');console.log(JSON.stringify({I:[...I],R:R.map(r=>({...r,lt:R.lineType(r)}))}))"%(R+RP,R+RP,'runs' if d=='petrel' else 'routes')],capture_output=True,text=True).stdout); I={u['id']:u for u in J['I']}
        S={c:(a,n) for n,c,a,*_ in json.loads(subprocess.run(['node','-e',"console.log(JSON.stringify(require('%s/systems')))"%(R+RP)],capture_output=True,text=True).stdout)} if d=='hl1' else {}
        RT=[dict(id=r['id'],kind=LONG.get(r['kind'],r['kind']),name=r['name'],d=r['d'],pts=r['pts'],lt=r['lt']) for r in J['R']]
    else:
        L=pickle.load(open(d+'/layout.pkl','rb')); I={u[0]:dict(id=u[0],name=u[1],sys=u[4],zone=u[5]) for u in L['units']}; RT=[]; c={}
        for n,k,dia,pts in L['routes']: c[k]=c.get(k,0)+1; RT.append(dict(id='%s-%03d'%(KIND[k][0],c[k]),kind=k,name=n,d=dia,pts=pts,lt=KIND[k][3]))
    G=dict(skin='SKIN',structure='PRIMARY STRUCTURE',engine='ENGINES',gear='LANDING GEAR',cargo='CARGO',stand='STAND'); UN=[]; left=dict(I); num={}
    for p in P:
        u=I.get(p['n'].split(' ')[0]) if p['g'] in('unit','skin') else None
        if u:
            left.pop(u['id'],None)
            if d=='hl1': ata,sn=S.get(u['sys'],('00',u['sys']))
            elif d=='petrel': ata,sn=u['ata'],u['sysName']
            else: ata,sn=SYS[u['sys']]
            UN.append(dict(id=u['id'],name=u['name'],sys=u['sys'],ata=str(ata),sysName=sn,pn=u.get('pn') or '%s-%s-%s'%(pn,ata,u['id']),e=p['e'],s=p['s'],rgb=p['rgb'],zone=u['zone'])); continue
        k=ident(p['n']); seen[k]=seen.get(k,0)+1; k=k if seen[k]==1 else '%s-%d'%(k,seen[k]); g=G.get(p['g'],'CARGO'); num[g]=num.get(g,0)+1
        ST.append(dict(id=k,name=p['n'],group=g,pn='%s-%d%03d'%(pn,{'SKIN':53,'PRIMARY STRUCTURE':57,'ENGINES':72,'LANDING GEAR':32}.get(g,50),num[g]),e=p['e'],s=p['s'],rgb=p['rgb'],mt=p['mt']))
    T={}; RO=[]; met=0
    for r in RT:
        key,dr,kn,word,col=KIND[r['kind']]; tb=[]; dd=round(r['d']*1000,1)
        for a,b in zip(r['pts'],r['pts'][1:]):
            a,b=np.array(a,float),np.array(b,float); ln=float(np.linalg.norm(b-a))
            if ln<1e-6: continue
            met+=ln; k=max(1,math.ceil(ln)); u=(b-a)/ln; le=round(ln/k*1000); t='%s|%g|%d'%(r['kind'],dd,le)
            # Aeolus: flat ends, so the exact route measurement and its findings stay what the program says
            if t not in T: e,s=geometry(cyl((0,0,0),(0,0,1),dd/2,le) if d=='hl1' else capsule(dd/2,le)); T[t]=dict(pn='TUBE-%s-D%g-L%d'%(r['kind'].upper(),dd,le),name='%s D%g x %d'%(word,dd,le),len=le,e=e,s=s)
            for j in range(k): tb.append(dict(t=t,o=[round(v,5) for v in (a+u*ln*j/k)],d=[round(float(v),7) for v in u]))
        RO.append(dict(id=r['id'],name=r['name'],d=r['d'],lineType=r['lt'],kindDir=dr,kindName=kn,rgb=srgb(col),tubes=tb))
    json.dump(dict(key=d,name=name,pn=pn,file=file,title=title,author=author,at='2026-12-23T00:00:00',structure=ST,units=UN,routes=RO,tubes=T),open('out/%s.aircraft.json'%d,'w'),separators=(',',':'))
    print(d,'airframe',len(ST),'units',len(UN),'of',len(I),'without a shape',list(left)[:12],'runs',len(RO),'tubes',len(T),'stretches',sum(len(r['tubes']) for r in RO),'duplicate idents',[k for k,v in seen.items() if v>1][:8])
