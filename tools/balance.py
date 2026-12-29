# Schatzinsel – grobe Wirtschafts-Rechnung (4.20): ein fleißiger Spieler spielt 15 Minuten pro Tag, Erwartungswerte statt Zufall.
# Zeigt, an welchem Spieltag Haus, Siedlung, Dorf, Diamant-Spitzhacke und Burg erreicht werden – mit den alten Werten (ALT)
# und den Werten im Spiel (NEU). Aufruf: python3 tools/balance.py
# Werte hier von Hand mit dem Spiel abgleichen, wenn sich Preise ändern. Moritz ist real etwa 1,5- bis 2-mal langsamer.
import json, sys, copy
ALT = dict(
  price=dict(salz=3,kohle=4,eisen=6,gold=20,rubin=40,saphir=40,smaragd=40,diamant=100),
  oretab={1:[('salz',.07)],2:[('kohle',.06),('eisen',.05),('salz',.02)],3:[('gold',.045),('eisen',.035),('kohle',.03)],
          4:[('rubin',.02),('saphir',.02),('smaragd',.02),('gold',.03)],5:[('diamant',.035),('rubin',.015),('saphir',.015),('smaragd',.015)]},
  pickprice=[0,30,120,400,1000], bags=[5,10,25], bagprice=[0,25,80],
  home=dict(holz=20,stein=30,taler=60), haus=dict(holz=30,stein=40,taler=120), lager=dict(holz=25,stein=30,taler=80),
  steinhaus_up=dict(stein=10,ziegel=20,taler=60), feld=dict(holz=20,stein=10,taler=40), baecker=dict(holz=20,stein=30,ziegel=20,taler=120),
  brunnen=dict(stein=40,ziegel=10,taler=80), schule=dict(holz=40,stein=40,ziegel=30,taler=150), ziegelei=dict(holz=40,stein=40,taler=100),
  castle=[dict(stein=60,holz=30,taler=150),dict(stein=80,ziegel=40,taler=250),dict(stein=60,ziegel=40,holz=40,taler=350),dict(holz=40,gold=5,taler=500)],
  brick=6, wood_buy=3, stone_buy=3, bread=2,
  jobs=dict(holz=dict(pay=4,every=20), berg=dict(pay=8,every=30,treasure=.4), handel=dict(pay=5,earn=15), bauer=dict(pay=4,every=25)),
  payday=180, eat=2, learn=20, meister_pay=1.5, meister_speed=2, happy=.8,
  depth_slow=0,  # Bergmann: Zeit pro Fund wächst je Ebene um diesen Anteil
  treasure_by_band=None,  # Bergmann-Schatzchance je Ebene (überschreibt treasure)
)
W=82; ROWS={1:8,2:6,3:6,4:6,5:7}; CLUSTER=1.8
DEEP_ROWS=6   # 1.28: Ebenen 6–8 je 6 Reihen
OVERHEAD=.8   # Sekunden pro Block für Tippen/Schauen (Kind)
def band_ev(c,b):
  t=c['oretab'][b]; s=sum(p for _,p in t); return sum(p*c['price'][k] for k,p in t)/s, s*CLUSTER
def run(c, verbose=False):
  T=0; money=0; wood=0; stone=0; bag=[]; pick=0; bagl=0; lager=False
  left={b:W*ROWS[b] for b in ROWS}; folk=[]; houses=0; home=False; up=0; stage=1; castle=0; gold=0
  feld=False; schule=False; brunnen=False; baecker=False; ev=[]; payT=0; st_n=0.0; st_v=0.0; ware=c.get('handel_ware'); income=dict(dig=0,folk=0,handel=0); spend=dict(gehalt=0,essen=0,bau=0,werkzeug=0)
  beds=lambda: houses+up  # Holzhaus 1, Steinhaus +1
  def mark(n):
    ev.append((n, T/900)); 
  def can(cost):
    for k,v in cost.items():
      have={'taler':money,'holz':wood,'stein':stone,'gold':gold}.get(k)
      if k=='ziegel': continue  # Ziegel werden gekauft
      if have is None or have<v: return False
    return money>=cost.get('taler',0)+cost.get('ziegel',0)*c['brick']
  def pay(cost,cat='bau'):
    nonlocal money,wood,stone,gold
    m=cost.get('taler',0)+cost.get('ziegel',0)*c['brick']; money-=m; spend[cat]+=m
    wood-=cost.get('holz',0); stone-=cost.get('stein',0); gold-=cost.get('gold',0)
  cap=lambda: 10**9 if lager else 30
  goals=[]
  def need_mat():
    # welche Materialien braucht das nächste Ziel noch?
    g=next_goal()
    if not g: return {}
    cost=g[1]; return {k:v for k,v in cost.items()}
  def next_goal():
    if pick<1: return ('pick1',dict(taler=c['pickprice'][1]),'werkzeug')
    if not home: return ('home',c['home'],'bau')
    if pick<2: return ('pick2',dict(taler=c['pickprice'][2]),'werkzeug')
    if bagl<1: return ('bag1',dict(taler=c['bagprice'][1]),'werkzeug')
    if not lager: return ('lager',c['lager'],'bau')
    if houses<2: return ('haus',c['haus'],'bau')
    if pick<3: return ('pick3',dict(taler=c['pickprice'][3]),'werkzeug')
    if not feld: return ('feld',c['feld'],'bau')
    if houses<3: return ('haus',c['haus'],'bau')
    if up<2: return ('up',c['steinhaus_up'],'bau')
    if bagl<2: return ('bag2',dict(taler=c['bagprice'][2]),'werkzeug')
    if pick<4: return ('pick4',dict(taler=c['pickprice'][4]),'werkzeug')
    if not schule: return ('schule',c['schule'],'bau')
    if not brunnen: return ('brunnen',c['brunnen'],'bau')
    if not baecker: return ('baecker',c['baecker'],'bau')
    if castle<4: return ('castle',c['castle'][castle],'bau')
    return None
  MAXT=900*60; tag=0; tag_w=0; tief_offen=False; ein=c.get('einsturz'); income['einsturz']=0; income['wachs_wert']=0
  while T<MAXT:
    # 1.25: Einsturz in der Höhle – pro Spieltag per_day Mal fallen cells Gangfelder wieder zu, jedes mit Schatzchance gem
    # (mindestens ein Schatz). Der Spieler gräbt sie neu (Zeit, Stein) und verkauft die Funde (Erwartungswert der tiefsten Ebene).
    if ein and int(T//900)>tag:
      tag=int(T//900); b=min(pick+1,5)
      for _ in range(ein['per_day']):
        n=1+(ein['cells']-1)*ein['gem']; v=n*band_ev(c,b)[0]; d=ein['cells']*(max(.25,.85-.15*(pick+1-b))+OVERHEAD)+15
        T+=d; payT+=d; money+=v; income['einsturz']+=v
        if stone<cap(): stone=min(cap(),stone+ein['cells'])
    # 1.31: Schatzadern wachsen nach – an jedem neuen Spieltag füllen sich bis zu cells gegrabene Felder wieder (Schatzchance der Ebene).
    # Vereinfacht: sie kommen zur tiefsten Ebene dazu, in der der Spieler gerade gräbt.
    wa=c.get('wachs')
    if wa and wa.get('ab_burg'): wa=None   # erst nach der Burg
    if wa and int(T//900)>tag_w:
      tag_w=int(T//900); b=min(pick+1,5)
      if sum(W*ROWS[x]-left[x] for x in ROWS)>=wa['min']: n_=wa.get('vor',wa['cells']); left[b]+=n_; income['wachs_wert']+=n_*band_ev(c,b)[0]*band_ev(c,b)[1]
    # 3.10: Bestellungen ab Dorf – Mehrgewinn pro Spieltag gegenüber dem normalen Verkauf
    bo=c.get('bestell')
    if bo and stage>=4 and int(T//900)>c.get('_bt',0): c['_bt']=int(T//900); money+=bo
    g=next_goal()
    if g is None: break
    if can(g[1]):
      pay(g[1],g[2]); n=g[0]
      if n.startswith('pick'): pick+=1; mark(n)
      elif n.startswith('bag'): bagl+=1
      elif n=='home': home=True; mark('Haus (Stufe 2)')
      elif n=='lager': lager=True
      elif n=='haus': houses+=1
      elif n=='up': up+=1
      elif n=='feld': feld=True
      elif n=='schule': schule=True; [f.__setitem__('learn',120) for f in folk]; spend['bau']+=0
      elif n=='brunnen': brunnen=True
      elif n=='baecker': baecker=True
      elif n=='castle':
        castle+=1
        if castle==4: mark('Burg fertig (Stufe 5)'); break
      continue
    # Bewohner einziehen
    while len(folk)<beds() and len(folk)<8:
      jobs=['berg','holz','bauer','handel','berg','berg','handel','berg']
      folk.append(dict(job=jobs[len(folk)],skill=0,learn=0))
      if len(folk)==2 and stage<3: stage=3; mark('Siedlung (Stufe 3)')
      if len(folk)==5 and stage<4: stage=4; mark('Dorf (Stufe 4)')
    if schule:
      for f in folk:
        if not f['skill'] and not f['learn'] and money>=c['learn']: money-=c['learn']; f['learn']=120
    # Spieler-Aktivität: Holz, Stein oder graben
    need=need_mat(); dt=0
    if wood<need.get('holz',0) and wood<cap():
      dt=7.5; wood+=3   # 1,1 s fällen + Laufen
    else:
      # 1.28: Sprengladung, sobald Ebene 1–5 leer sind und das Geld reicht -> Ebene 6–8 (je DEEP_ROWS Reihen)
      tf=c.get('tief')
      if tf and tf.get('ab_burg'): tf=None   # erst nach der Burg zu kaufen
      if tf and not tief_offen and pick>=4 and all(left[x]<=0 for x in ROWS) and money>=tf['preis']:
        money-=tf['preis']; spend['werkzeug']+=tf['preis']; tief_offen=True; mark('Sprengladung (Ebene 6–8)')
        for x in (6,7,8): left[x]=W*DEEP_ROWS
      b=8 if tief_offen else min(pick+1,5)
      while b>1 and left.get(b,0)<=0: b-=1
      ev_,dens=band_ev(c,b)
      dur=max(.25,.85-.15*(min(pick+1,5)-b))+OVERHEAD
      if b>5 and tf: money+=tf['hoehle']/(W*DEEP_ROWS); income['dig']+=tf['hoehle']/(W*DEEP_ROWS)   # geheime Höhle
      sl=c.get('selten')
      if sl and pick>=4 and b>1: v_=sl['chance']*sl['karte']*sum(sl['truhe'])/2; money+=v_; income['selten']=income.get('selten',0)+v_   # 1.27: Truhe aus der Schatzkarte
      if b>=2 or True: dt=dur; left[b]-=1
      st = b>1 or True
      if stone<cap(): stone+=1
      if left[b]>0:
        bag.append(dens)
        if sum(bag)>=c['bags'][bagl]:
          dt+=20+5*b; val=sum(bag)*ev_
          # Gold für Burg behalten
          gs={3:.41,4:.33}.get(b,0)
          if gs and gold<10: g_=sum(bag)*gs; gold+=g_; val-=g_*c['price']['gold']
          if ware:
            # 2.10: Funde kommen ins Lager (st_n Stück, st_v Wert zum Händlerpreis); der Gehilfe verkauft sie am Zahltag
            st_n+=sum(bag); st_v+=val
            g2=next_goal(); geld=g2[1].get('taler',0)+g2[1].get('ziegel',0)*c['brick'] if g2 else 0
            # Ohne Gehilfen (oder ohne Lager) verkauft der Spieler selbst. Mit Gehilfen nur, wenn das Geld fürs nächste Ziel fehlt und der Vorrat reicht (ungeduldig).
            if ware.get('own_direct') or not lager or not any(f['job']=='handel' for f in folk) or (ware.get('impatient',True) and money<geld<=money+st_v):
              money+=st_v; income['dig']+=st_v; st_n=0; st_v=0
          else: money+=val; income['dig']+=val
          bag=[]
    T+=dt; payT+=dt
    # Bewohner arbeiten (Erwartungswert)
    food_ok = True
    for f in folk:
      if f.get('learn',0)>0: f['learn']-=dt; 
      if f.get('learn',0)<=0 and f.get('learn',0)!=0: f['learn']=0; f['skill']=1
      if f.get('learn',0)>0: continue
      j=c['jobs'][f['job']]; sp=(c['meister_speed'] if f['skill'] else 1)/ (c['happy'] if (feld and (brunnen or stage<4)) else 1)
      if 'every' in j:
        r=dt/j['every']*sp
        if f['job']=='holz': wood=min(cap(),wood+r)
        elif f['job']=='bauer': pass
        elif f['job']=='berg':
          bb=min(pick+1,5)
          r/= (1+c['depth_slow']*(bb-1))
          stone=min(cap(),stone+r)
          val=0
          for b2 in range(1,bb+1):
            tb=c['treasure_by_band'][b2] if c['treasure_by_band'] else j['treasure']
            ev_,_=band_ev(c,b2); val+=r*tb*ev_/bb/(1+c['depth_slow']*(b2-1))*(1+c['depth_slow']*(bb-1))
          if ware:
            avg=sum(band_ev(c,b2)[0] for b2 in range(1,bb+1))/bb; st_v+=val; st_n+=val/avg
          else: money+=val; income['folk']+=val
    if payT>=c['payday']:
      payT-=c['payday']
      for f in folk:
        j=c['jobs'][f['job']]
        if 'earn' in j and not f.get('learn') and not ware: e=j['earn']*(c['meister_speed'] if f['skill'] else 1); money+=e; income['handel']+=e
        if f['job']=='handel' and ware and not f.get('learn') and st_n>0:
          k=min(st_n, ware['cap']*(c['meister_speed'] if f['skill'] else 1)); v=st_v*k/st_n
          st_n-=k; st_v-=v; e=v*ware['markup']; money+=e; income['handel']+=e
        if not f.get('learn'):
          p=round(j['pay']*(c['meister_pay'] if f['skill'] else 1)); money-=p; spend['gehalt']+=p
      foodneed=len(folk)*c['eat']; prod=sum(c['payday']/c['jobs']['bauer']['every'] for f in folk if f['job']=='bauer' and stage>=3)
      if stage>=3 and foodneed>prod: x=(foodneed-prod)*c['bread']; money-=x; spend['essen']+=x
  c['_rest']=dict(left=dict(left),pick=pick,T=T,offen=tief_offen)
  return ev, T/900, income, spend
def show(c,name):
  ev,days,inc,sp=run(c)
  print('==',name)
  for n,d in ev: print(f'  {n:24s} Tag {d:5.1f}')
  print('  Einnahmen', {k:round(v) for k,v in inc.items()}, 'Ausgaben', {k:round(v) for k,v in sp.items()})
NEU=copy.deepcopy(ALT)
NEU.update(pickprice=[0,30,150,500,1200], bagprice=[0,40,150],
  home=dict(holz=30,stein=30,taler=100), haus=dict(holz=40,stein=50,taler=250), lager=dict(holz=25,stein=30,taler=120),
  steinhaus_up=dict(stein=20,ziegel=20,taler=150), feld=dict(holz=20,stein=10,taler=60), schule=dict(holz=40,stein=60,ziegel=30,taler=400),
  brunnen=dict(stein=40,ziegel=10,taler=150), baecker=dict(holz=20,stein=30,ziegel=20,taler=200),
  castle=[dict(stein=100,holz=50,taler=700),dict(stein=150,ziegel=60,taler=1200),dict(stein=100,ziegel=60,holz=80,taler=1750),dict(holz=60,gold=10,taler=2600)],
  treasure_by_band={1:.4,2:.35,3:.3,4:.25,5:.2}, depth_slow=.15, meister_speed=1.5)
NEU['jobs']=copy.deepcopy(ALT['jobs']); NEU['jobs']['handel']=dict(pay=5,earn=12)
# 2.10: Händlergehilfe verkauft nur echte Ware aus Kiste/Lager (bis cap Sachen pro Zahltag, Meister mehr) mit Aufschlag markup.
# Funde der Bergleute gehen ins Lager. own_direct=True: der Spieler verkauft seine eigenen Funde selbst beim Händler,
# False: er lagert sie ein und der Gehilfe verkauft (der Spieler verkauft nur selbst, wenn Geld fürs nächste Ziel fehlt).
W210=copy.deepcopy(NEU); W210['jobs']['handel']=dict(pay=5)
W210_SELBST=copy.deepcopy(W210); W210_SELBST['handel_ware']=dict(cap=10,markup=1.3,own_direct=True)
W210_LAGER=copy.deepcopy(W210); W210_LAGER['handel_ware']=dict(cap=10,markup=1.3,own_direct=False)
W210_OHNE=copy.deepcopy(W210); W210_OHNE['handel_ware']=dict(cap=10,markup=1.0,own_direct=True)
# 1.25: Einsturz in der Höhle (js/einsturz.js): 1 pro Spieltag, 3–5 Felder, 30 % Schatz je Feld, mindestens einer
E125_SELBST=copy.deepcopy(W210_SELBST); E125_SELBST['einsturz']=dict(per_day=1,cells=4,gem=.3)
E125_LAGER=copy.deepcopy(W210_LAGER); E125_LAGER['einsturz']=dict(per_day=1,cells=4,gem=.3)
# Stefan 16.12.: Burg-Taler x1,5 (1050/1800/2625/3900), damit die Burg trotz Einsturz wieder um Tag 20–21 kommt
for _c in (E125_SELBST,E125_LAGER): _c['castle']=[{k:(round(v*1.5) if k=='taler' else v) for k,v in s_.items()} for s_ in _c['castle']]
if __name__=='__main__':
  show(ALT,'alt (vor 4.20)'); show(NEU,'4.20 (Gehilfe 12 Taler pauschal)')
  show(W210_SELBST,'2.10 +30 %, eigene Funde selbst verkauft'); show(W210_LAGER,'2.10 +30 %, alles über den Gehilfen')
  show(W210_OHNE,'2.10 ohne Aufschlag')
  show(E125_SELBST,'1.25 Einsturz + Burg x1,5, eigene Funde selbst verkauft'); show(E125_LAGER,'1.25 Einsturz + Burg x1,5, alles über den Gehilfen')

# ---------- Nach der Burg: wie lange trägt die eigene Mine noch? (1.31, 1.28, 1.27) ----------
# Ab dem Burg-Tag gräbt der Spieler weiter 15 Minuten pro Tag in der tiefsten Ebene, in der noch etwas ist, und verkauft selbst.
# Gezeigt: Taler pro Tag aus der eigenen Mine in den Tagen 1–5, 6–15 und 16–40 nach der Burg. Gehälter von 8 Bewohnern
# zum Vergleich: etwa 5 Zahltage x ~45 Taler = ~225 Taler pro Tag (die Bewohner verdienen das selbst wieder).
def nach_burg(c, tage=40):
  run(c); r=c['_rest']; left=dict(r['left']); pick=r['pick']; money=0; offen=r['offen']; wa=c.get('wachs'); tief=c.get('tief'); sel=c.get('selten')
  out=[]; dug=sum(W*ROWS[x]-left[x] for x in ROWS)
  for d in range(tage):
    if wa and dug>=wa['min']:
      b=max([x for x in left if x<=(8 if offen else 5) and W*(ROWS.get(x,DEEP_ROWS))-left[x]>0] or [1]); left[b]+=wa['cells']
    if tief and not offen and money>=tief['preis']:
      money-=tief['preis']; offen=True
      for b in (6,7,8): left[b]=W*DEEP_ROWS
    t=900; tag=0.0
    ein=c.get('einsturz')
    if ein:   # 1.25: ein Einsturz pro Tag in der tiefsten offenen Ebene
      b=8 if offen else 5; tag+=(1+(ein['cells']-1)*ein['gem'])*band_ev(c,b)[0]; t-=ein['cells']*(1+OVERHEAD)+15
    while t>0:
      bs=[b for b in left if left[b]>0 and b<=(8 if offen else 5)]
      if not bs: break
      b=max(bs); ev_,dens=band_ev(c,b)
      dur=max(.25,.85-.15*(min(pick+1,5)-b))+OVERHEAD
      v=dens*ev_; v+=dens*ev_/c['bags'][2]*0   # Weg zum Händler unten
      t-=dur+(20+5*b)*dens/c['bags'][2]; left[b]-=1; dug+=1; tag+=v
      if b>5 and tief: tag+=tief['hoehle']/(W*DEEP_ROWS)   # geheime Höhle je Ebene
      if sel and pick>=4: tag+=sel['chance']*sel['karte']*sum(sel['truhe'])/2   # 1.27: seltene Funde (Truhe aus der Schatzkarte), wenig Taler
    money+=tag; out.append(tag)
  avg=lambda a,b: sum(out[a:b])/max(1,len(out[a:b]))
  return avg(0,5),avg(5,15),avg(15,40),sum(out)
def show_nach(c,name):
  a,b,cc,s=nach_burg(copy.deepcopy(c))
  print(f'  nach der Burg, {name:34s} Taler/Tag aus der Mine: Tag 1–5 {a:5.0f}, Tag 6–15 {b:5.0f}, Tag 16–40 {cc:5.0f}  (40 Tage zusammen {s:6.0f})')
# 1.31: bis zu 20 Felder pro Nacht (vor der Burg 10), erst ab 30 gegrabenen Feldern (js/nachwachsen.js).
# Zum Vergleich: sofort 20 -> Burg Tag 14; erst ab der Burg -> Burg bleibt Tag 21; vor der Burg 10 -> Burg Tag 18.
W131=copy.deepcopy(E125_SELBST); W131['wachs']=dict(cells=20,vor=10,min=30)
# 1.28: Sprengladung 500 Taler (nur mit Diamant-Spitzhacke), Ebene 6–8 mit Amethyst (60), geheime Höhle je Ebene (16 Wandfelder, 50 % Edelstein)
W128=copy.deepcopy(E125_SELBST); W128['price']['amethyst']=60
W128['oretab'].update({6:[('amethyst',.01),('diamant',.004),('rubin',.004),('saphir',.004),('smaragd',.004)],
  7:[('diamant',.009),('amethyst',.008),('rubin',.003),('saphir',.003),('smaragd',.003)],
  8:[('diamant',.012),('amethyst',.006),('rubin',.002),('saphir',.002),('smaragd',.002)]})
W128['tief']=dict(preis=500,hoehle=round(16*.5*(.35*100+.35*60+.3*40)))
W128_131=copy.deepcopy(W128); W128_131['wachs']=W131['wachs']
# So gebaut: Sprengladung erst, wenn die Burg steht (sonst Burg im Modell Tag 10 statt 21)
W128B=copy.deepcopy(W128); W128B['tief']['ab_burg']=True
W128B_131=copy.deepcopy(W128_131); W128B_131['tief']['ab_burg']=True
# 1.27: seltene Funde nur mit Diamant-Spitzhacke, 1 je 400 Steinfelder; etwa die Hälfte davon Schatzkarten -> Truhe mit 40–120 Taler
W127=copy.deepcopy(W128B_131); W127['selten']=dict(chance=1/400,karte=.5,truhe=(40,120))
if __name__=='__main__':
  show(W131,'1.31 Mine wächst nach (dazu 1.25 wie live, eigene Funde selbst verkauft)')
  show(W128,'1.28 Sprengladung schon vor der Burg (ohne 1.31)'); show(W128B_131,'1.28 erst nach der Burg + 1.31')
  show(W127,'1.27 seltene Funde (dazu 1.28 nach der Burg + 1.31)')
  print('== Nach der Burg (eigene Mine, Spieler gräbt 15 Min. pro Tag selbst)')
  show_nach(E125_SELBST,'heute (1.25, ohne Nachwachsen)'); show_nach(W131,'1.31 Mine wächst nach')
  show_nach(W128B,'1.28 Sprengladung nach der Burg'); show_nach(W128B_131,'1.28 nach der Burg + 1.31')
  show_nach(W127,'1.27 + 1.28 + 1.31')
  for b in (6,7,8): e,dn=band_ev(W128,b); print(f'  Ebene {b}: Funde etwa {W*DEEP_ROWS*dn:3.0f}, Wert etwa {W*DEEP_ROWS*dn*e:5.0f} Taler + Höhle {W128["tief"]["hoehle"]}, je Fund {e:3.0f} Taler')

# 3.9 (Teil 1): Ausbildung in der Schule 150 statt 20 Taler (js/schule.js). Burg bleibt im Modell Tag 18.
W39=copy.deepcopy(W127); W39['learn']=150
if __name__=='__main__':
  show(W39,'3.9 Schule 150 Taler (dazu 1.27, 1.28, 1.31)')

# 2.11 Spezialisierte Bergleute (js/arbeit.js SUCH): Wert pro Spieltag (900 s) im Vergleich zu einem Bergmann, der alles sucht.
# Spezialisten bringen keinen Stein. Ohne Laune und Meister.
SUCH=dict(lehm=(30,1),kohle=(40,4),eisen=(40,6),gold=(150,20),edel=(300,52))   # Sekunden je Stück, Taler je Stück
def zeige_spezialisten():
  print('== 2.11 Bergleute, Taler pro Spieltag')
  for bb in (3,4,5):
    w=0; st=0
    for b in range(1,bb+1):
      n=900/30/(1+.15*(b-1))/bb; st+=n; e,_=band_ev(W127,b); w+=n*W127['treasure_by_band'][b]*e
    print(f'  alles, bis Ebene {bb}: {w:4.0f} Taler + {st:2.0f} Stein')
  for k,(s,p) in SUCH.items(): print(f'  nur {k:6s}: {900//s*p:4d} Taler ({900//s} Stück)')
if __name__=='__main__': zeige_spezialisten()

# 3.9 Werkstätten (js/werkstatt.js), erst nach der Burg: Wert pro Spieltag (900 s), ein Handwerker schafft 15 Stück,
# Zutaten kommen von je einem spezialisierten Bergmann. Lohn 8 je Zahltag = 40 Taler pro Spieltag und Handwerker.
def zeige_werkstaetten():
  roh={k:900//s for k,(s,_) in SUCH.items()}; wert={k:p for k,(_,p) in SUCH.items()}
  print('== 3.9 Werkstätten, Taler pro Spieltag (Händlerpreis, ohne Gehilfen-Aufschlag)')
  e,c=roh['eisen'],roh['kohle']
  b=min(15,e//2,c); w=min(15,b//2,c-b)
  vorher=e*wert['eisen']+c*wert['kohle']
  nachher=(e-2*b)*wert['eisen']+(c-b-w)*wert['kohle']+(b-2*w)*24+w*100
  print(f'  Eisen-Kette:  roh {vorher:4d} -> {nachher:4d} Taler ({b} Eisen, daraus {w} Werkzeug), Lohn 80')
  g,s=roh['gold'],roh['edel']; vorher=g*wert['gold']+s*wert['edel']
  for name,gold,edel,preis in (('Goldkette',3,0,90),('Ring',1,1,90),('Krone (Meister)',5,2,360)):
    n=min(15,g//gold, s//edel if edel else 99)
    nachher=vorher+n*(preis-gold*wert['gold']-edel*wert['edel'])
    print(f'  {name:15s}: roh {vorher:4d} -> {nachher:4d} Taler ({n} Stück), Lohn 40')
if __name__=='__main__': zeige_werkstaetten()

# 3.9 Brot (js/werkstatt.js): Essen pro Spieltag (900 s), je 1 Bewohner pro Beruf. Die Burg-Rechnung oben nutzt nur den Bauern und bleibt gleich.
def zeige_brot():
  print('== 3.9 Brot, Essen pro Spieltag')
  n=900//25
  print(f'  vorher: Bauer {n} + Fischer {900//20} + Bäcker {900//15} = {n+900//20+900//15}')
  print(f'  nachher: Bauer + Müller + Bäcker = {n*5} (Lohn {(4+5+6)*5}); Bäcker mit gekauftem Mehl: {n*5} für {n*4} Taler (Brot beim Händler: {n*5*2})')
if __name__=='__main__': zeige_brot()

# 3.9 Bretter (js/werkstatt.js): Haus 20 Holz + 10 Bretter statt 40 Holz, Ausbau zum Steinhaus +5 Bretter.
# Gerechnet mit gekauften Brettern (6 Taler je Stück), also ohne Säger.
W39B=copy.deepcopy(W39)
W39B['haus']=dict(W39['haus'],holz=W39['haus']['holz']//2,taler=W39['haus']['taler']+10*6)
W39B['steinhaus_up']=dict(W39['steinhaus_up'],taler=W39['steinhaus_up']['taler']+5*6)
if __name__=='__main__':
  show(W39B,'3.9 Bretter im Haus (gekauft)')
  print('== 3.9 Säger und Ziegler, pro Spieltag')
  print(f'  Säger: {900//30} Bretter aus {900//30*2} Holz (Holzfäller bringt {900//20}), sonst {900//30*6} Taler beim Händler, Verkauf {900//30*4}; Lohn 25')
  print(f'  Ziegler: bis {900//30*2} Ziegel, begrenzt durch Lehm (Lehm-Bergmann {900//30} -> {900//30} Ziegel), Verkauf {900//30*4} Taler; Lohn 25')

# 3.10 Bestellungen (js/bestellung.js): vor der Burg 1 kleiner Auftrag pro Spieltag (Waren für etwa 150 Taler, Belohnung x1,5),
# Mehrgewinn also 30 Taler gegenüber dem Gehilfen, 75 gegenüber selbst verkaufen. Danach bis zu 2 Aufträge (Ø etwa 300 und 450 Taler).
def zeige_bestellungen():
  print('== 3.10 Bestellungen')
  for n,bo in (('vor der Burg +30',30),('+75',75),('+150 (viel zu viel angenommen)',150)):
    c=copy.deepcopy(W39B); c['bestell']=bo; show(c,'3.10 '+n)
  print('  nach der Burg: 2 Aufträge, zusammen etwa 750 Taler Ware -> etwa 1125 Taler, +150 gegenüber dem Gehilfen, +375 gegenüber selbst verkaufen')
if __name__=='__main__': zeige_bestellungen()

# 5.6 Steg und Hafen (js/hafen.js): erst mit der Burg, der Weg zur Burg bleibt gleich. Gezeigt: Kosten und Spieltage für das Material.
def zeige_hafen():
  stufen=dict(Steg=dict(bretter=40,stein=20,taler=300), Hafen=dict(bretter=40,stein=80,ziegel=40,taler=1000))
  print('== 5.6 Steg und Hafen (nach der Burg)')
  for n,k in stufen.items():
    print(f'  {n:6s} {k}: Bretter {k["bretter"]/30:3.1f} Tage (1 Säger, 2 Holzfäller), mit gekauften Brettern +{k["bretter"]*6} Taler')
if __name__=='__main__': zeige_hafen()

# 2.9 Werkzeug für Bewohner (js/werkzeug.js): erst mit dem Schmied, also nach der Burg – der Weg zur Burg bleibt gleich.
# Mit Werkzeug doppelt so schnell, ein Werkzeug hält 900 s (ein Spieltag). Gezeigt: Mehrertrag pro Spieltag gegen den Verkaufswert.
def zeige_werkzeug():
  bb=5; finds=sum(900/30/(1+.15*(b-1))/bb*W127['treasure_by_band'][b]*band_ev(W127,b)[0] for b in range(1,bb+1))
  print('== 2.9 Werkzeug, Mehrertrag pro Werkzeug (Händlerpreis); verkauft bringt es 100 Taler')
  for n,v in (('Bergmann alles',finds),('Bergmann Eisen',900//40*6),('Bergmann Gold',900//150*20),('Bergmann Edelsteine',900//300*52),('Holzfäller (Holz 1–3)',900//20)):
    print(f'  {n:22s} +{v:3.0f} Taler')
  print(f'  Zutaten je Werkzeug: 4 Eisenerz, 3 Kohle. Schmiede und Eisenhütte schaffen {900//120} Werkzeuge pro Spieltag.')
if __name__=='__main__': zeige_werkzeug()

# 2.28 Obergrenze mit Burg 30 statt 16 Bewohner (js/burg.js). Wirkt erst nach der Burg, der Weg dorthin bleibt gleich.
# Je zusätzlichem Bewohner ein Bergmann (Meister/Laune nicht gerechnet), Funde gehen über den Gehilfen (+30 %).
def zeige_bewohner():
  print('== 2.28 Zusätzliche Bergleute, Taler pro Spieltag')
  kosten=5*(8+2)   # 5 Zahltage x (Gehalt 8 + Essen 2)
  for n,v in (('Eisen',900//40*6),('Gold',900//150*20),('Edelsteine',900//300*52)):
    netto=v*1.3-kosten; print(f'  {n:11s} +{netto:4.0f} je Bergmann, 10 zusätzliche +{10*netto:5.0f}')
  print('  Verkaufsgrenze: ein Gehilfe verkauft 10 Sachen je Zahltag, also etwa 50 pro Spieltag.')
if __name__=='__main__': zeige_bewohner()

# 1.35 Werkstätten mehrfach (Mühle, Sägewerk, Eisenhütte, Schmiede, Goldschmiede, Ziegelei). Der Weg zur Burg bleibt gleich
# (Eisen/Gold erst danach; Brot und Bretter sind dort schon mit einer Werkstatt nicht knapp).
def zeige_mehrfach():
  print('== 1.35 Brot für 30 Bewohner: Bedarf', 30*ALT['eat']*5, 'Essen pro Spieltag, je Mühle+Bäcker', 900//25*5)
  print(f'  zweite Eisenhütte: bis {900//60} Eisen, +{900//60*(24-2*6-4)} Taler; zweite Goldschmiede (Ketten): bis {900//60} Stück, +{900//60*(90-3*20)} Taler; je Lohn 40, nur mit genug Erz')
if __name__=='__main__': zeige_mehrfach()
