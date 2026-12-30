import numpy as np
from PIL import Image
W,H=256,144
rng=np.random.default_rng(5)
yy,xx=np.mgrid[0:H,0:W].astype(float)
img=np.zeros((H,W,3),float)
# 背景：很暗的藍綠，有霧的感覺
top=np.array([28,46,54]); bot=np.array([14,25,30])
for y in range(H): img[y,:]=top+(bot-top)*(y/H)**0.8
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-0.5

def bust(cx,top,sc):
    hr=5.0*sc
    hy=top+hr*1.2
    head=((xx-cx)/(hr*0.86))**2+((yy-hy)/(hr*1.18))**2<=1
    neck=(abs(xx-cx)<hr*0.5)&(yy>hy)&(yy<hy+hr*1.7)
    sy=hy+hr*1.35; sw=hr*2.5; shH=hr*1.6
    sh=((((xx-cx)/sw)**2+((yy-(sy+shH))/shH)**2<=1)|((yy>=sy+shH)&(abs(xx-cx)<=sw)))&(yy>=sy)
    return head|neck|sh, hy, hr

def paint(mask,body,rim,cx,hy):
    img[mask]=body
    # 輪廓光：只在頭頂、肩膀上緣（右上方），淡淡的
    up=mask&~np.roll(mask,1,0)
    rside=mask&~np.roll(mask,-1,1)&(yy<hy+3)
    e=up|rside
    k=np.clip(1-np.abs(yy-hy+4)/34,0.6,1)[e]   # 越上面越亮
    img[e]=img[e]*(1-0.55*k[:,None])+rim*(0.55*k[:,None])

rows=[]
y=-6; sc=0.9; r=0
while y<H+4:
    rows.append((y,sc,r)); y+=17.5+sc*2.5; sc+=0.07; r+=1

CX=128
RED_TOP=30
def red_figure():
    hr=5.4; hy=RED_TOP+hr*1.15
    head=((xx-CX)/(hr*0.84))**2+((yy-hy)/(hr*1.15))**2<=1
    neck=(abs(xx-CX)<2.4)&(yy>hy+3)&(yy<hy+9)
    sy=hy+hr*1.25+1
    t=yy-sy
    # 身體外形（含手臂）：圓肩 → 手臂垂到大腿 → 腿併攏往下
    sh=np.sqrt(np.clip(t/3.5,0,1))   # 肩膀的圓弧
    arm=(8+5.2*sh)+np.clip(t-4,0,28)*0.025
    leg=4.3-np.clip(t-38,0,50)*0.02
    u=np.clip((t-31)/4,0,1)              # 手到腿之間平順地收進來
    outer=arm*(1-u)+leg*u
    fig=(t>=0)&(t<=60)&(abs(xx-CX)<=outer)
    fig=fig|head|neck
    tex=rng.normal(0,1,(H,W))+0.6*np.roll(rng.normal(0,1,(H,W)),1,1)
    col=np.stack([205+tex*15,30+tex*7,22+tex*5],-1)
    img[fig]=col[fig]
    # 手臂和身體之間：深一點的紅，不是黑縫
    tw=np.where(t<3,7.5+t*0.9,10.2-np.clip(t-3,0,30)*0.12)
    seam=fig&(t>7)&(t<34)&(np.abs(np.abs(xx-CX)-tw)<0.6)
    img[seam]=np.array([140,18,14])
    # 兩腿之間
    img[fig&(t>40)&(np.abs(xx-CX)<0.6)]=np.array([150,20,15])
    # 手：在大腿外側，稍微亮一點
    hand=fig&(t>31)&(t<37)&(np.abs(xx-CX)>tw+0.5)
    img[hand]=img[hand]*1.08
    # 亮面（左）暗面（右）
    img[fig&(xx<CX-3)]+=np.array([14,5,3])
    img[fig&(xx>CX+5)]*=0.86
    for x in range(CX-2,CX+3): img[int(hy+3.4)+(1 if abs(x-CX)<=1 else 0),x]=[150,20,16]

red_done=False
for (ty,sc,r) in rows:
    if not red_done and ty>RED_TOP+56:
        red_done=True; red_figure()
    step=24*sc
    off=(step/2 if r%2 else 0)+rng.uniform(-4,4)
    fog=np.clip(0.42-r*0.06,0,1)
    body=np.array([6,10,13])*(1-fog)+np.array([26,42,50])*fog
    rim=np.array([190,96,52])*(0.45+0.55*(1-fog))
    x=-step+off
    while x<W+step:
        cx=x+rng.uniform(-3,3)
        # 紅色人前面那一排：正中間一定站一個人，擋住他的腿
        if red_done and ty>RED_TOP+56 and ty<RED_TOP+80 and abs(cx-CX)<step*0.6: cx=CX+rng.uniform(-1,1)
        m,hy,hr=bust(cx,ty+rng.uniform(-2,2),sc*rng.uniform(0.92,1.08))
        paint(m,body*rng.uniform(0.85,1.15),rim*rng.uniform(0.7,1.1),cx,hy)
        x+=step
    img[:]=img*0.96+np.array([22,38,45])*0.04   # 每一排之間一層薄霧

img+=rng.normal(0,1.8,(H,W,1))
img+=B[np.arange(H)[:,None]%4,np.arange(W)[None,:]%4][...,None]*5
q=(np.round(np.clip(img,0,255)/5)*5).clip(0,255).astype(np.uint8)
im=Image.fromarray(q)
im.save('crowd_256.png')
im.resize((2560,1440),Image.NEAREST).save('crowd_2560.png')
im.resize((1920,1080),Image.NEAREST).save('crowd_1920.png')
im.resize((1280,720),Image.NEAREST).save('crowd_preview.png')
