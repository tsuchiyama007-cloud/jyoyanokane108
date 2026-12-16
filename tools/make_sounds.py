"""効果音をプログラムで合成する（外部素材なし）。使い方：python3 tools/make_sounds.py assets/sounds（numpy が必要）"""
import numpy as np, wave, sys, os
SR = 22050
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def t(d): return np.arange(int(SR*d))/SR
def env(x, a=0.005, decay=3.0):
    n=len(x); tt=np.arange(n)/SR
    e=np.exp(-tt*decay); att=np.minimum(1, tt/a); return x*e*att
def save(name, x, gain=0.9):
    x = x/ (np.max(np.abs(x))+1e-9) * gain
    # 端のプチノイズを防ぐ
    f=int(0.004*SR); x[-f:]*=np.linspace(1,0,f)
    with wave.open(os.path.join(out,name+'.wav'),'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x*32767).astype(np.int16).tobytes())
def bell(f0, d, decay=2.2):
    tt=t(d); x=np.zeros_like(tt)
    for r,a,dk in [(0.5,0.6,0.7),(1,1,1),(1.19,0.6,1.3),(1.56,0.45,1.6),(2,0.5,2),(2.66,0.3,2.8),(3.9,0.18,3.5)]:
        x+=a*np.sin(2*np.pi*f0*r*tt + 0.3*np.sin(2*np.pi*3*tt))*np.exp(-tt*decay*dk)
    strike=np.random.default_rng(1).normal(0,1,len(tt))*np.exp(-tt*60)*0.4
    return (x+strike)*np.minimum(1,tt/0.003)
save('strike', bell(196, 1.3), 0.85)
tt=t(0.3); x=sum(np.sin(2*np.pi*f*tt)*np.exp(-np.maximum(0,tt-i*0.05)*14)*(tt>=i*0.05) for i,f in enumerate([1568,2093,2637,3136]))
save('perfect', x, 0.5)
tt=t(0.16); save('good', env(np.sin(2*np.pi*(880+400*tt)*tt),decay=18), 0.45)
tt=t(0.42); f=420*np.exp(-tt*3.5)+90; ph=2*np.pi*np.cumsum(f*(1+0.06*np.sin(2*np.pi*14*tt)))/SR
save('miss', env(np.sin(ph)+0.3*np.sin(2*ph),decay=4), 0.55)
tt=t(0.45); x=np.sin(2*np.pi*988*tt)*(tt<0.16)+np.sin(2*np.pi*1319*tt)*(tt>=0.14)
save('event', env(x,decay=5), 0.5)
tt=t(0.34); x=np.sign(np.sin(2*np.pi*330*tt))*0.5*((tt%0.17)<0.1)
save('warn', env(x,decay=3), 0.35)
tt=t(1.0); x=sum(np.sign(np.sin(2*np.pi*f*(1-0.2*tt)*tt))*0.3 for f in [98,123,147]) + np.random.default_rng(2).normal(0,0.4,len(tt))*np.exp(-tt*6)
save('boss', env(x,a=0.02,decay=2.2), 0.6)
x=np.zeros(int(SR*1.8))
for i,f0 in enumerate([262,330,392,523]):
    b=bell(f0*2,1.8-i*0.12,decay=1.6); s=int(i*0.12*SR); x[s:s+len(b)]+=b[:len(x)-s]*0.7
save('clear', x, 0.8)
tt=t(0.8); n=np.random.default_rng(3).normal(0,1,len(tt)); n=np.convolve(n,np.ones(18)/18,'same')
save('explode', env(n+0.5*np.sin(2*np.pi*60*tt),decay=4.5), 0.8)
tt=t(0.75); ph=2*np.pi*np.cumsum(300+1400*tt**1.5)/SR
save('revive', env(np.sin(ph)+0.4*np.sin(3*ph),a=0.02,decay=2.5), 0.5)
tt=t(0.4); x=np.sin(2*np.pi*2349*tt)*(tt<0.08)+np.sin(2*np.pi*3136*tt)*(tt>=0.07)
save('bonus', env(x,decay=7), 0.45)
print('ok')
