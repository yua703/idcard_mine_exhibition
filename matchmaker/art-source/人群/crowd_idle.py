import numpy as np
from PIL import Image
W,H=256,144
K=0.8          # 整體大小
rng=np.random.default_rng(5)
yy,xx=np.mgrid[0:H,0:W].astype(float)
img=np.zeros((H,W,3),float)
front=np.zeros((H,W,3),float); frontA=np.zeros((H,W),bool)
FIG=[np.zeros((H,W,3),float) for _ in range(3)]; FIGA=[np.zeros((H,W),bool) for _ in range(3)]
IDF=np.full((H,W),-1)
TARGET='back'
top=np.array([70,70,72]); bot=np.array([44,44,46])
for y in range(H): img[y,:]=top+(bot-top)*(y/H)**0.8
ID=np.full((H,W),-1)     # 每一格最後是誰畫的（用來算出哪些頭沒被擋住）
HEADS=[]; HEADMASK=[]; TEAM=[]
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-0.5

def bust(cx,ty,sc):
    hr=5.0*sc*K
    hy=ty+hr*1.2
    head=((xx-cx)/(hr*0.86))**2+((yy-hy)/(hr*1.18))**2<=1
    neck=(abs(xx-cx)<hr*0.5)&(yy>hy)&(yy<hy+hr*1.7)
    sy=hy+hr*1.35; sw=hr*2.5; shH=hr*1.6
    sh=((((xx-cx)/sw)**2+((yy-(sy+shH))/shH)**2<=1)|((yy>=sy+shH)&(abs(xx-cx)<=sw)))&(yy>=sy)
    global LAST_HEAD
    LAST_HEAD=(head,cx,hy,hr)
    return head|neck|sh, hy

def paint(mask,body,rim,hy):
    T=img if TARGET=='back' else front
    if TARGET!='back': frontA[mask]=True
    T[mask]=body
    up=mask&~np.roll(mask,1,0)
    rside=mask&~np.roll(mask,-1,1)&(yy<hy+3)
    e=up|rside
    k=np.clip(1-np.abs(yy-hy+4)/34,0.6,1)[e]
    T[e]=T[e]*(1-0.55*k[:,None])+rim*(0.55*k[:,None])

def black_figure(CX,ty,sc,cutY=999,k=0):
    """全身的黑色人影，頭的大小跟同一排的人一樣（原本的設計是頭半徑 5.4）"""
    F=sc*K*5.0/5.4
    X=CX+(xx-CX)/F; Y=ty+(yy-ty)/F
    hr=5.4; hy=ty+hr*1.15
    head=((X-CX)/(hr*0.84))**2+((Y-hy)/(hr*1.15))**2<=1
    neck=(abs(X-CX)<2.4)&(Y>hy+3)&(Y<hy+9)
    sy=hy+hr*1.25+1
    t=Y-sy
    sh=np.sqrt(np.clip(t/3.5,0,1))
    arm=(8+5.2*sh)+np.clip(t-4,0,28)*0.025
    leg=3.4-np.clip(t-38,0,50)*0.02
    u=np.clip((t-31)/4,0,1)
    outer=arm*(1-u)+leg*u
    fig=(((t>=0)&(t<=80)&(abs(X-CX)<=outer))|head|neck)&(yy<=cutY)   # 腿在前面那個人的下巴高度就停（後面被擋住）
    tex=rng.normal(0,1,(H,W))+0.6*np.roll(rng.normal(0,1,(H,W)),1,1)
    col=np.stack([16+tex*3,16+tex*3,18+tex*3],-1)
    L=FIG[k]; FIGA[k][fig]=True
    L[fig]=col[fig]
    TEAM.append(dict(x=float(CX),top=float(ty),hr=float(5.4*F)))
    tw=np.where(t<3,7.5+t*0.9,10.2-np.clip(t-3,0,30)*0.12)
    L[fig&(t>7)&(t<34)&(np.abs(np.abs(X-CX)-tw)<0.6)]=np.array([6,6,8])
    L[fig&(t>40)&(np.abs(X-CX)<0.6)]=np.array([6,6,8])
    L[fig&(X<CX-3)]+=np.array([6,6,6])
    L[fig&(X>CX+5)]*=0.86

# 一排一排的人，由後往前
rows=[]; y=-6; sc=0.9
while y<H+4:
    rows.append((y,sc)); y+=(22+sc*3)*K; sc+=0.07   # 前後排距離大約兩個頭高（跟參考圖一樣）
# 黑影站在哪一排：頭頂最接近 y=46 的那一排
BLACK_ROW=min(range(len(rows)),key=lambda i:abs(rows[i][0]-38))

BLACK_X=[]
for r,(ty,sc) in enumerate(rows):
    step=24*sc*K
    d=r-BLACK_ROW
    if d in (0,1,2):
        # 黑影那一排、前一排、再前一排：對齊同一格，中心在畫面正中央
        # （前一排在黑影正前方空著，再前一排剛好有一個人站在黑影正前方，擋住膝蓋以下）
        STEP0=rows[BLACK_ROW][1]*24*K
        xs=[128+k*STEP0 for k in range(-8,9)]   # 三排用同一個間距，前後才會剛好對齊
    else:
        off=(step/2 if r%2 else 0)+rng.uniform(-4,4)
        xs=[]; x=-step+off
        while x<W+step: xs.append(x); x+=step
    black=set(); skip=set()
    if d==0:
        i0=xs.index(128)
        black={i0-2,i0,i0+2}          # 每隔一格站一個黑影
        BLACK_X=[xs[i] for i in sorted(black)]
    if d==1:
        # 前一排：黑影正前方的位置空著（從這裡看得到黑影），兩個黑影之間有人
        skip={i for i,x in enumerate(xs) if min(abs(x-bx) for bx in BLACK_X)<step*0.5}
    fog=np.clip(0.42-r*0.06,0,1)
    body=np.array([92,92,94])*(1-fog)+np.array([80,80,82])*fog
    rim=np.array([150,150,152])*(0.6+0.4*(1-fog))
    TARGET='back' if d<=0 else 'front'
    for i,x0 in enumerate(xs):
        if i in black or i in skip: continue
        cx=x0+(rng.uniform(-3,3) if abs(d)>2 else rng.uniform(-0.8,0.8))
        m,hy=bust(cx,ty+rng.uniform(-2,2),sc*rng.uniform(0.92,1.08))
        paint(m,body*rng.uniform(0.85,1.15),rim*rng.uniform(0.7,1.1),hy)
        head,hcx,hhy,hhr=LAST_HEAD
        (ID if TARGET=='back' else IDF)[m]=len(HEADS)
        HEADS.append(dict(x=float(hcx),y=float(hhy-hhr*1.18),cy=float(hhy),hr=float(hhr),row=r))
        HEADMASK.append(head)
    # 同一排裡，黑影站在旁邊的人前面一點點
    ty2,sc2=rows[BLACK_ROW+2]
    cut=ty2+5.0*sc2*K*1.2-4   # 前面那個人的頭（留 4 格，黑影往下沉的時候腿也不會露出來）
    for k,i in enumerate(sorted(black)): black_figure(xs[i],ty,sc,cut,k)
    img[:]=img*0.96+np.array([62,62,64])*0.04
    front[:]=front*0.96+np.array([62,62,64])*0.04
    for L in FIG: L[:]=L*0.96+np.array([62,62,64])*0.04

NOISE=rng.normal(0,1.8,(H,W,1))+B[np.arange(H)[:,None]%4,np.arange(W)[None,:]%4][...,None]*5
qz=lambda a:(np.round(np.clip(a+NOISE,0,255)/5)*5).clip(0,255).astype(np.uint8)
back_q=qz(img); front_q=qz(front); fig_q=[qz(L) for L in FIG]
comp=back_q.copy()
for k in range(3): comp[FIGA[k]]=fig_q[k][FIGA[k]]
comp[frontA]=front_q[frontA]
# 最後畫面上每一格是誰（給網頁用：連到紅線的人要變亮）
for k in range(3): ID[FIGA[k]]=1000+k
ID[frontA]=IDF[frontA]
im=Image.fromarray(comp)
im.save('G18_人群三人_256x144.png')
im.resize((2560,1440),Image.NEAREST).save('G18_人群三人_2560x1440.png')
im.resize((1920,1080),Image.NEAREST).save('G18_人群三人_1920x1080.png')
im.resize((1280,720),Image.NEAREST).save('crowd4_preview.png')

# ── 匯出給網頁用的素材 ──
import json, os
OUT="/home/claude/idcard_mine_exhibition/matchmaker/images/idle"
os.makedirs(OUT,exist_ok=True)
for f in ("bg.png","team0.png","team1.png","team2.png"):
    if os.path.exists(OUT+"/"+f): os.remove(OUT+"/"+f)
Image.fromarray(back_q).save(OUT+"/back.png")
fa=np.zeros((H,W,4),np.uint8); fa[...,:3]=front_q; fa[...,3]=frontA*255
Image.fromarray(fa).save(OUT+"/front.png")
for k in range(3):
    a=np.zeros((H,W,4),np.uint8); a[...,:3]=fig_q[k]; a[...,3]=FIGA[k]*255
    Image.fromarray(a).save(OUT+f"/fig{k}.png")
# 每個人的編號圖：R＋G×256 ＝ 編號＋1（0＝不是灰色的人）
idm=np.zeros((H,W,3),np.uint8)
pid=np.where((ID>=0)&(ID<1000),ID+1,0)
idm[...,0]=pid%256; idm[...,1]=pid//256
Image.fromarray(idm).save(OUT+"/ids.png")
heads=[]
for i,(h,m) in enumerate(zip(HEADS,HEADMASK)):
    area=m.sum()
    if area==0: continue
    vis=(ID[m]==i).sum()/area
    if vis>0.92 and 6<h["x"]<250 and 3<h["y"]<132:
        heads.append(dict(id=i,x=round(h["x"],1),y=round(h["y"],1),cy=round(h["cy"],1),row=h["row"]))
json.dump(dict(team=TEAM,heads=heads),open(OUT+"/idle.json","w"),ensure_ascii=False)
print(len(heads),"heads", TEAM)
