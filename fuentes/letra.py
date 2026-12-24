import math
from shapely.geometry import LineString,Point,box
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
R=85
def A(cx,cy,r,a,b,n=48): return [(cx+r*math.cos(math.radians(a+(b-a)*i/n)),cy+r*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+1)]
O=A(260,260,175,0,372,99)
six=[(85,250),(85,430)]+A(310,430,225,180,90)+[(395,655)]
six2=A(250,250,165,0,372,99)
turn=lambda p:[(500-x,740-y) for x,y in p]
B='caja'
G={'k':([[(85,0),(85,740)],[(110,215),(520,625)],[(215,320),(505,-105)]],560),
'm':([[(85,0),(85,520)],[(85,240),(85,290)]+A(230,290,145,180,0)+[(375,0)],[(375,240),(375,290)]+A(520,290,145,180,0)+[(665,0)]],750),
'n':([[(85,0),(85,520)],[(85,200),(85,260)]+A(260,260,175,180,0)+[(435,0)]],520),
'a':([O,[(435,0),(435,520)]],520),'d':([O,[(435,0),(435,740)]],520),'.':(None,200),
'0':([[(415,250),(415,490)]+A(250,490,165,0,180)+[(85,250)]+A(250,250,165,180,360)+[(415,300)]],500),
'1':([[(40,655),(215,655),(215,0)]],320),
'2':([A(250,490,165,172,-38)+[(100,85),(470,85)]],500),
'3':([A(245,512,143,165,-90)+A(245,227,142,90,-165)],490),
'4':([[(330,800),(95,225),(515,225)],[(375,0),(375,430)]],520),
'5':([[(430,655),(125,655),(110,370)],[(110,370)]+A(245,240,155,125,-160)],490),
'6':([six,six2],500),'7':([[(25,655),(395,655),(150,-80)]],470),
'8':([A(250,512,143,0,372,99),A(250,227,142,0,372,99)],490),'9':([turn(six),turn(six2)],500)}
def nivel(ch,r):
    if ch=='.': return Point(100,100).buffer(100*r/R,64)
    g=unary_union([LineString(p).buffer(r,quad_segs=32,cap_style='flat',join_style='round') for p in G[ch][0]])
    top=520 if ch in 'mna' else 740
    if ch=='k':
        d=unary_union([LineString(p).buffer(r,cap_style='flat') for p in G[ch][0][1:]]).intersection(box(85,0,900,520))
        g=unary_union([LineString(G[ch][0][0]).buffer(r,cap_style='flat'),d])
    return g.intersection(box(-50,0,1000,top))
def forma(ch,linea):
    s=nivel(ch,R)
    if linea: s=s.difference(nivel(ch,51).difference(nivel(ch,33)))
    return s.buffer(-1.2).buffer(1.2).simplify(.35)
def fuente(nombre,linea,out):
    fb=FontBuilder(1000,isTTF=True);n={c:('period' if c=='.' else 'n'+c if c.isdigit() else c) for c in G};gl={};mt={}
    e=TTGlyphPen(None);gl['.notdef']=e.glyph();mt['.notdef']=(400,0);gl['space']=TTGlyphPen(None).glyph();mt['space']=(230,0)
    for c in G:
        p=TTGlyphPen(None);s=forma(c,linea);s=s.geoms if hasattr(s,'geoms') else [s]
        for q in s:
            q=orient(q,-1)
            for ring in [q.exterior,*q.interiors]:
                pt=[(round(x),round(y)) for x,y in ring.coords[:-1]];pt=[a for i,a in enumerate(pt) if a!=pt[i-1]]
                if len(pt)<3: continue
                p.moveTo(pt[0]);[p.lineTo(a) for a in pt[1:]];p.closePath()
        gl[n[c]]=p.glyph();mt[n[c]]=(G[c][1]+22,0)
    fb.setupGlyphOrder(list(gl));fb.setupCharacterMap({32:'space',**{ord(c):n[c] for c in G}});fb.setupGlyf(gl)
    t=fb.font['glyf'];fb.setupHorizontalMetrics({k:(v[0],t[k].xMin if t[k].numberOfContours else 0) for k,v in mt.items()})
    fb.setupHorizontalHeader(ascent=800,descent=-200);fb.setupNameTable({'familyName':nombre,'styleName':'Regular'});fb.setupOS2(sTypoAscender=800,sTypoDescender=-200,usWinAscent=800,usWinDescent=200);fb.setupPost()
    fb.font.flavor='woff2';fb.save(out)
fuente('Rollo','',"fuentes/rollo.woff2");fuente('Rollo Linea',1,"fuentes/rollo-linea.woff2")
