"""Fable edition: original Journey to the West characters, sculpted in Blender.

Soft skin, fur locks, cloth, expressive eyes. No mechanical parts or armor.
The source retains separate editable parts; exports batch by surface material.
"""
import sys
import math
from pathlib import Path
import bpy
from mathutils import Vector, Euler

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'art'))
import sculpt as S
from sculpt import ell, cube, tube, bezier, curve, ring, organic, ear, eyes, smile, robe, ribbon, hand, feet, strand_fan

S.init()
models=[]

def shoulder_arms(skin='skin',cloth='red',width=.48,z=1.07):
    for s in (-1,1):
        bezier('Soft arm',[(s*width,0,z),(s*(width+.19),-.02,z-.1),(s*(width+.24),-.17,z-.26),(s*(width+.20),-.25,z-.35)],.13,skin,10,12,False)
        ell('Fabric sleeve',(s*width,0,z),(.19,.20,.22),cloth)
        hand(s*(width+.21),-.25,z-.37,skin)

def sash(color='red',z=.70,width=.45):
    ring('Woven waist sash',(0,0,z),width,.065,color,scale=(1,.72,1))
    ell('Sash knot',(-width*.75,-.23,z),(.14,.075,.12),color)
    ribbon('Falling sash',[(-width*.8,-.22,z),(-width- .05,-.24,z-.15),(-width*.7,-.3,z-.4),(-width*.95,-.32,z-.50)],.085,color)

def body(skin,cloth,wide=.45):
    for s in (-1,1):
        ell('Bare ankle',(s*.23,0,.32),(.12,.13,.23),skin)
    robe('Hand pleated tunic',.43,1.22,wide,wide*.70,.8,cloth)
    shoulder_arms(skin,cloth,wide*.9)

def face_head(skin='skin',wide=.59,z=1.83):
    parts=[ell('Cranium',(0,.02,z),(wide,.43,.56),skin),
      ell('Cheek left',(-.32,-.2,z-.18),(.30,.29,.26),skin),
      ell('Cheek right',(.32,-.2,z-.18),(.30,.29,.26),skin),
      ell('Chin',(0,-.15,z-.37),(.34,.26,.21),skin)]
    organic('Sculpted head',parts,skin,.028)

def embroidered_trim(stage,color='gold'):
    if stage<2:return
    for s in (-1,1):
        curve('Embroidered robe piping',[(s*.12,-.29,1.19),(s*.21,-.36,.95),(s*.36,-.38,.60)],.014,color)
        for j in range(4):
            x=s*(.24+j*.035);z=.84-j*.09
            curve('Hand stitched motif',[(x-.04,-.38,z),(x,-.40,z+.035),(x+.04,-.38,z)],.009,color)

def staff(x=.89,color='red',height=2.52):
    tube('Ruyi golden cudgel',[(x,-.2,.13),(x,-.2,height)],.047,color,16)
    for z in (.23,.36,height-.23,height-.10):
        tube('Engraved staff band',[(x,-.2,z-.037),(x,-.2,z+.037)],.067,'gold',16)
    for z in (.25,height-.18):
        for k in range(3):
            ring('Golden incised ring',(x,-.2,z+k*.04),.067,.007,'ivory')

def wukong(stage):
    feet('wood')
    body('honey','cream',.42)
    # Organic orange forearms and a tiger-skin wrap replace every mechanical part.
    robe('Tiger pelt wrap',.44,.72,.49,.40,.76,'sun')
    for i in range(7):
        x=(i-3)*.12
        curve('Tiger pelt stripe',[(x,-.36,.69),(x+.045,-.38,.61),(x+.02,-.39,.51)],.022,'furshade')
    sash('red',.73,.44)
    face_head('fur',.59,1.81)
    parts=[ell('Heart mask left',(-.21,-.355,1.86),(.28,.13,.34),'peach'),
      ell('Heart mask right',(.21,-.355,1.86),(.28,.13,.34),'peach'),
      ell('Monkey muzzle',(0,-.40,1.58),(.36,.16,.23),'peach')]
    organic('Soft heart shaped monkey face',parts,'peach',.023)
    for s in (-1,1):
        ear('Monkey ear',s*.69,.015,1.82,.38,'honey','blush')
        ell('Smiling cheek',(s*.35,-.432,1.66),(.13,.04,.08),'blush')
        strand_fan('Cheek fur',(s*.48,-.12,1.78),(s*.62,-.04,1.40),.18,'honey','sun',5,.08)
    eyes(1.90,-.48,.22,.9,'iris','cheeky')
    ell('Velvet nose',(0,-.568,1.71),(.10,.055,.065),'furshade')
    smile(1.51,-.555,.27)
    # Broad sculpted locks plus finer curved strands create the tousled silhouette.
    for x in (-.34,-.17,0,.17,.34):
        strand_fan('Swept golden mane',(x,.035,2.14),(x*.6+.16,.12,2.72-abs(x)*.8),.24,'honey','furshine',7,.13)
    for s in (-1,1):
        strand_fan('Temple fringe',(s*.43,-.04,2.12),(s*.52,-.22,1.91),.18,'sun','furshine',5,.06)
    curve('Golden circlet',[(-.50,-.24,2.10),(-.30,-.43,2.13),(0,-.47,2.10),(.30,-.43,2.13),(.50,-.24,2.10)],.035,'gold')
    for s in (-1,1):
        curve('Circlet cloud curl',[(s*.03,-.49,2.10),(s*.13,-.50,2.14),(s*.17,-.49,2.06),(s*.10,-.49,2.04)],.020,'gold')
    curve('Monkey tail',[(.30,.20,.65),(.67,.35,.58),(.91,.38,.90),(.86,.36,1.13),(.72,.32,1.10)],.055,'honey')
    ring('Silk neck scarf',(0,0,1.30),.28,.095,'red',scale=(1,.8,1))
    ribbon('Wind caught scarf',[(-.18,.16,1.31),(-.73,.18,1.27),(-.85,.25,1.72),(-1.03,.27,1.59)],.12,'red')
    staff()
    embroidered_trim(stage)
    if stage>=2:
        ribbon('Pilgrim silk shawl',[(.30,.2,1.28),(.68,.3,1.04),(.74,.32,.60),(.57,.30,.43)],.16,'coral')
        ring('Sacred wrist hoop',(-.59,-.22,.79),.12,.018,'gold',(math.pi/2,0,0))
    if stage==3:
        for s in (-1,1):
            bezier('Pheasant plume',[(s*.24,.12,2.30),(s*.62,.3,3.25),(s*1.02,.26,3.03),(s*.97,.25,2.67)],.035,'red',28,8)
            for i in range(9):
                z=2.49+i*.055;x=s*(.32+i*.038)
                bezier('Feather barbs',[(x,.2,z),(x+s*.08,.21,z+.01),(x+s*.13,.22,z+.05),(x+s*.16,.22,z+.09)],.012,'gold',6,5)
        ring('Buddhist aureole',(0,.46,1.88),.83,.018,'gold',(math.pi/2,0,0))

def bajie(stage):
    feet('navy',.30,1.22)
    for s in (-1,1):ell('Pig calf',(s*.29,.03,.33),(.18,.18,.26),'pig')
    robe('Baggy pilgrim trousers',.31,.69,.57,.55,.8,'navy')
    organic('Soft round belly',[ell('Belly',(0,0,.94),(.63,.43,.60),'pig'),ell('Chest',(0,.02,1.25),(.48,.35,.30),'pig')],'pig',.03)
    ell('Belly button',(0,-.435,.83),(.04,.012,.027),'pink')
    for s in (-1,1):
        sleeve=ell('Open silk vest',(s*.43,.00,1.13),(.25,.36,.40),'coral')
        sleeve.rotation_euler.y=s*.22
    shoulder_arms('pig','red',.56,1.23)
    face_head('pig',.66,1.94)
    for s in (-1,1):
        ear('Pig ear',s*.76,.02,2.05,.44,'pig','pink')
        ell('Rosy cheek',(s*.41,-.38,1.83),(.13,.05,.08),'pink')
    eyes(2.04,-.42,.25,.94,'iris')
    organic('Rounded pig snout',[ell('Snout',(0,-.46,1.84),(.27,.16,.18),'muzzle'),ell('Nose bridge',(0,-.38,1.95),(.13,.14,.14),'muzzle')],'muzzle',.018)
    for s in (-1,1):ell('Pig nostril',(s*.09,-.609,1.85),(.048,.025,.055),'mouth',16,10)
    smile(1.65,-.46,.24)
    # A soft folded cap with an unruly topknot, never a helmet.
    ell('Woven pilgrim cap',(0,.07,2.36),(.49,.35,.17),'navy')
    ring('Cloth cap binding',(0,.03,2.30),.45,.035,'purple',scale=(1,.75,1))
    strand_fan('Pig tousled topknot',(-.05,.05,2.44),(.13,.1,2.92),.42,'plum','plumlight',15,.13)
    curve('Cap cord',[(-.40,-.15,2.31),(0,-.32,2.34),(.40,-.15,2.31)],.018,'gold')
    sash('red',.64,.55)
    tube('Nine tooth rake handle',[(.97,-.13,.12),(.97,-.13,2.42)],.05,'wood',14)
    curve('Rake crossbar',[(.62,-.12,2.32),(.98,-.12,2.38),(1.34,-.12,2.32)],.05,'silver')
    for i in range(9):
        x=.64+i*.083
        bezier('Curved rake tooth',[(x,-.12,2.33),(x,-.1,2.49),(x,-.17,2.58),(x,-.26,2.55)],.025,'silver',10,8,False)
    if stage>=2:
        for i in range(7):
            a=math.pi*i/6
            ell('Bodhi beads',(.44*math.cos(a),-.38,1.37-.20*math.sin(a)),(.065,.06,.065),'wood',16,10)
    if stage==3:
        for s in (-1,1):ribbon('Saffron blessing silk',[(s*.4,.2,1.4),(s*.8,.28,1.15),(s*.9,.25,.65),(s*.7,.3,.4)],.14,'saffron')
        ring('Pilgrim aureole',(0,.52,1.84),.84,.018,'gold',(math.pi/2,0,0))

def wujing(stage):
    feet('sea',.28,1.1,True)
    body('sea','blue',.52)
    sash('navy',.67,.49)
    face_head('sea',.61,1.89)
    for s in (-1,1):ear('River guardian ear',s*.69,0,1.90,.34,'sea','seapale')
    ell('Broad soft nose',(0,-.46,1.82),(.14,.085,.10),'seapale')
    eyes(1.99,-.43,.23,.92,'tealeye')
    smile(1.65,-.43,.24,False)
    strand_fan('River swept hair',(0,.1,2.24),(-.10,.17,2.94),.72,'ocean','teal',24,.18)
    for s in (-1,1):
        strand_fan('Waterfall beard',(s*.24,-.27,1.57),(s*.16,-.34,1.22),.29,'ocean','teal',10,.05)
        curve('Mustache',[(s*.02,-.48,1.72),(s*.17,-.49,1.69),(s*.32,-.44,1.75)],.035,'ocean')
    curve('Woven monk band',[(-.55,-.13,2.21),(0,-.43,2.24),(.55,-.13,2.21)],.045,'cream')
    for i in range(9):
        a=math.pi*i/8
        ell('Wood prayer bead',(.43*math.cos(a),-.36,1.24-.26*math.sin(a)),(.068,.065,.068),'wood',16,10)
    tube('Monk staff',[(.97,-.12,.10),(.97,-.12,2.46)],.052,'wood',14)
    ring('Crescent moon blade',(.97,-.12,2.40),.23,.045,'silver',(math.pi/2,0,0))
    ell('Water jade',(.97,-.13,2.40),(.07,.04,.10),'jade')
    for s in (-1,1):curve('Tide embroidery',[(s*.14,-.39,.87),(s*.27,-.40,.93),(s*.37,-.39,.85),(s*.28,-.41,.81)],.015,'mint')
    embroidered_trim(stage,'mint')
    if stage>=2:ribbon('Blue pilgrim mantle',[(-.3,.22,1.30),(-.67,.31,1.18),(-.85,.3,.78),(-.65,.3,.48)],.17,'navy')
    if stage==3:ring('Water aureole',(0,.45,1.9),.86,.02,'jade',(math.pi/2,0,0))

def tang():
    feet('saffron')
    body('peach','saffron',.43)
    robe('Long monk cassock',.28,1.22,.48,.34,.80,'purple')
    ribbon('Red kasaya fold',[(.29,-.28,1.25),(.1,-.38,1.0),(-.20,-.38,.60),(-.30,-.32,.30)],.12,'red')
    face_head('peach',.55,1.83)
    for s in (-1,1):ear('Monk ear',s*.57,0,1.83,.24,'peach','blush')
    eyes(1.91,-.43,.205,.9,'tealeye')
    ell('Button nose',(0,-.49,1.75),(.08,.055,.065),'skin')
    smile(1.60,-.43,.19,False)
    ring('Lotus crown circlet',(0,.03,2.25),.45,.04,'gold',scale=(1,.75,1))
    for i in range(5):
        x=(i-2)*.18
        petal=ell('Lotus crown petal',(x,-.07,2.42+(.12 if i==2 else 0)),(.12,.16,.27),'gold')
        petal.rotation_euler.y=(i-2)*.15
        ell('Crown lotus seed',(x,-.23,2.43),(.035,.02,.055),'red',16,10)
    tube('Khakkhara',[(.81,-.15,.12),(.81,-.15,2.48)],.045,'gold',14)
    ring('Khakkhara head',(.81,-.15,2.48),.18,.025,'gold',(math.pi/2,0,0))
    for s in (-1,1):ring('Prayer staff ring',(.81+s*.15,-.15,2.38),.07,.013,'silver',(math.pi/2,0,0))

def nezha():
    feet('skin',bare=True)
    body('peach','red',.37)
    robe('Lotus silk skirt',.40,.70,.43,.28,.8,'coral')
    face_head('peach',.55,1.81)
    for s in (-1,1):ear('Child ear',s*.58,.02,1.81,.24,'peach','blush')
    eyes(1.91,-.43,.21,.9,'iris','cheeky')
    ell('Small nose',(0,-.50,1.76),(.07,.04,.055),'skin')
    smile(1.60,-.43,.23)
    ell('Black fringe cap',(0,.07,2.16),(.55,.38,.24),'hair')
    for s in (-1,1):
        ell('Double hair bun',(s*.47,.04,2.31),(.23,.19,.24),'hair')
        strand_fan('Bun wisps',(s*.46,-.03,2.35),(s*.56,.03,2.61),.20,'hair','hairlight',8,.06)
        ring('Red bun ribbon',(s*.47,.04,2.34),.20,.025,'red')
        ribbon('Huntian silk',[(s*.35,.12,1.2),(s*1.1,.20,1.7),(s*1.1,.3,.7),(s*.72,.15,.53)],.11,'coral')
        ring('Wind fire wheel',(s*.25,-.04,.16),.20,.035,'gold',(math.pi/2,0,0))
    for x in (-.3,-.15,0,.15,.3):bezier('Soft fringe',[(x,-.20,2.23),(x-.05,-.36,2.22),(x-.06,-.4,2.1),(x-.07,-.41,2.05)],.06,'hair',12,8)
    staff(.90,'wood',2.28)
    bezier('Fire spear blade',[(.90,-.20,2.20),(.80,-.20,2.35),(1.02,-.20,2.44),(.92,-.20,2.68)],.085,'gold',14,12)
    ring('Universe ring',(-.72,-.20,.80),.24,.032,'gold',(math.pi/2,0,0))

def dragon():
    # A young dragon-horse with four organic legs, antlers and a flowing mane.
    organic('Dragon horse body',[ell('Horse torso',(0,.06,.79),(.48,.49,.35),'ivory'),ell('Proud neck',(0,-.13,1.16),(.29,.28,.47),'ivory')],'ivory',.03)
    for s in (-1,1):
        for y in (-.19,.35):
            tube('Dragon horse leg',[(s*.30,y,.68),(s*.33,y,.28)], [.12,.09],'ivory',12)
            ell('Jade hoof',(s*.33,y-.025,.15),(.14,.16,.15),'jade')
    face_head('ivory',.49,1.71)
    ell('Long dragon muzzle',(0,-.43,1.57),(.29,.22,.22),'foam')
    eyes(1.86,-.39,.21,.82,'tealeye')
    for s in (-1,1):
        ear('Horse dragon ear',s*.53,.03,1.90,.28,'ivory','jade')
        bezier('Living antler',[(s*.29,.08,2.06),(s*.33,.1,2.30),(s*.52,.12,2.35),(s*.48,.13,2.52)],.06,'gold',16,10)
        bezier('Antler fork',[(s*.36,.1,2.28),(s*.51,.11,2.29),(s*.61,.12,2.41),(s*.58,.13,2.46)],.035,'gold',10,8)
        curve('Dragon whisker',[(s*.15,-.61,1.56),(s*.41,-.60,1.53),(s*.55,-.53,1.65)],.016,'ivory')
    strand_fan('Flowing cloud mane',(0,.17,2.05),(.15,.4,2.58),.57,'foam','white',20,.13)
    for s in (-1,1):strand_fan('Mane side locks',(s*.41,.12,1.94),(s*.51,.22,1.31),.22,'foam','white',8,.07)
    bezier('Dragon tail',[(.28,.4,.80),(.77,.6,.96),(.90,.5,1.20),(.68,.35,1.35)],.07,'ivory',18,10)
    strand_fan('Tail tassel',(.68,.35,1.35),(.62,.32,1.66),.23,'foam','white',9,.07)
    robe('Embroidered saddle cloth',.65,.92,.48,.42,.8,'mint')

def demon(kind,boss=False):
    skin={'bull':'honey','boar':'pig','fish':'sea'}[kind]
    cloth={'bull':'saffron','boar':'red','fish':'blue'}[kind]
    feet('wood' if kind=='bull' else skin,.22,1,kind!='bull')
    ell('Plump demon body',(0,0,.65),(.46,.32,.43),skin)
    robe('Demon cloth trousers',.23,.50,.44,.41,.70,cloth)
    for s in (-1,1):
        bezier('Demon arm',[(s*.36,0,.82),(s*.53,-.03,.79),(s*.57,-.08,.61),(s*.52,-.15,.52)],.13,skin,8,10,False)
        ell('Demon hand',(s*.52,-.15,.5),(.13,.11,.13),skin)
    face_head(skin,.56,1.29)
    eyes(1.38,-.43,.21,.72,'tealeye' if kind=='fish' else 'iris','cheeky')
    if kind=='bull':
        ell('Bull muzzle',(0,-.43,1.13),(.27,.13,.16),'peach')
        for s in (-1,1):
            ear('Bull ear',s*.63,.02,1.35,.29,skin,'blush')
            bezier('Organic ivory horn',[(s*.42,.06,1.61),(s*.72,.05,1.78),(s*.68,.02,1.99),(s*.55,.01,2.05)],.09,'ivory',16,10)
            ell('Bull nostril',(s*.09,-.55,1.15),(.035,.018,.029),'furshade',12,8)
        strand_fan('Bull forelock',(0,-.02,1.68),(.12,.0,1.97),.38,'fur','sun',10,.08,False)
        ring('Traditional nose ring',(0,-.57,1.04),.065,.014,'gold',(math.pi/2,0,0))
    elif kind=='boar':
        for s in (-1,1):
            ear('Pig imp ear',s*.66,.03,1.47,.32,skin,'pink')
            bezier('Small ivory tusk',[(s*.25,-.39,1.02),(s*.26,-.5,1.10),(s*.25,-.51,1.19),(s*.21,-.52,1.21)],.04,'ivory',10,8)
        ell('Snout',(0,-.47,1.16),(.21,.13,.14),'muzzle')
        for s in (-1,1):ell('Nostril',(s*.075,-.59,1.17),(.032,.018,.04),'mouth',12,8)
        strand_fan('Pig imp curls',(0,.01,1.71),(-.12,.05,2.10),.42,'plum','plumlight',12,.08,False)
    else:
        ell('Fish lips',(0,-.46,1.15),(.19,.08,.085),'seapale')
        for s in (-1,1):
            ear('Fish fin',s*.63,.04,1.35,.3,'sea','jade')
            for i in range(3):curve('Fin rays',[(s*.54,-.025,1.30+i*.07),(s*.82,-.025,1.34+i*.07)],.008,'foam')
        strand_fan('Flowing dorsal crest',(0,.02,1.73),(.12,.1,2.18),.46,'teal','foam',12,.08,False)
    smile(.98,-.38,.17,False)
    if boss:
        robe('Royal brocade cape',.18,1.02,.72,.44,.72,'red')
        # Move cape behind the body, leaving the torso clearly visible.
        cape=S.collection.objects.get('Royal brocade cape')
        if cape: cape.location.y=.39
        for i in range(13):
            a=math.pi*i/12
            ell('Fur cape collar',(.56*math.cos(a),-.20,.98-.14*math.sin(a)),(.11,.10,.12),'cream',16,10)
        for i in range(3):
            x=(i-1)*.20
            tube('Ancient crown point',[(x,-.02,1.77),(x,-.02,2.04+(i==1)*.12)],[.10,.015],'gold',10)
        tube('Axe wood shaft',[(.88,-.10,.08),(.88,-.10,1.80)],.05,'wood',12)
        ring('Crescent axe',(.88,-.10,1.72),.26,.07,'silver',(math.pi/2,0,0),scale=(1,1,1.3))

def island():
    tube('Ancient floating rock',[(0,0,-.72),(0,0,-.2),(0,0,.12)],[.08,.54,.71],'rock',10)
    ell('Mossy island crown',(0,0,.16),(.76,.52,.17),'jade')
    curve('Twisting old pine trunk',[(-.18,.1,.24),(-.23,.1,.60),(.05,.1,.85)],.07,'wood')
    for x,z,r in [(-.28,.87,.34),(.1,1.02,.40),(.4,.94,.27)]:
        ell('Cloud pine canopy',(x,.1,z),(r,r*.7,r*.4),'leaf')
        for j in range(5):ell('Pine crown detail',(x+S.rng.uniform(-r*.6,r*.6),.03,z+.05),(r*.4,r*.3,r*.16),'jade',16,10)
    for i in range(7):ell('Soft cloud bank',(-.72+i*.23,.05,-.10),( .26,.25,.13),'ivory',16,10)

def palace():
    cube('Stone cloud terrace',(0,0,.14),(5.3,2.1,.28),'rock',.13)
    cube('Worn ivory plinth',(0,0,.33),(5.0,1.95,.18),'ivory',.07)
    for s in (-1,1):
        for y in (-.55,.55):
            tube('Vermilion timber pillar',[(s*1.94,y,.40),(s*1.94,y,1.68)],.12,'red',16)
            ring('Pillar carved foot',(s*1.94,y,.49),.14,.035,'gold')
    cube('Carved timber lintel',(0,0,1.66),(4.6,1.5,.24),'wood',.07)
    for i in range(4):
        cube('Jade roof tier',(0,0,1.83+i*.14),(5.3-i*.7,2.1-i*.29,.17),'jade',.07)
        for j in range(14):
            x=(j-6.5)*(5.1-i*.7)/14
            curve('Individual roof tile',[(x,-(1.03-i*.14),1.88+i*.14),(x,0,1.93+i*.14),(x,1.03-i*.14,1.88+i*.14)],.022,'leaf')
    for s in (-1,1):
        curve('Swept pagoda eave',[(s*1.75,0,2.10),(s*2.54,0,1.92),(s*2.85,0,2.25)],.065,'gold')
        ell('Silk lantern',(s*1.92,-.60,1.27),(.18,.18,.25),'coral')
        for k in range(7):
            a=math.tau*k/7
            curve('Lantern rib',[(s*1.92+.04*math.cos(a),-.60+.04*math.sin(a),1.50),(s*1.92+.18*math.cos(a),-.60+.18*math.sin(a),1.27),(s*1.92+.04*math.cos(a),-.60+.04*math.sin(a),1.04)],.009,'gold')
        tube('Lantern tassel',[(s*1.92,-.6,1.02),(s*1.92,-.6,.87)],.018,'saffron',8)
    cube('Cloud gate plaque',(0,-.78,1.67),(.80,.10,.30),'navy',.035)
    ring('Gate sacred seal',(0,-.85,1.67),.085,.016,'gold',(math.pi/2,0,0))

def road():
    # Real Blender stonework and traditional carved posts, scaled to the gameplay lane.
    cube('Floating westward bridge',(0,0,0),(7.2,1.2,.22),'rock',.13)
    for i in range(18):
        x=(i-8.5)*.39
        cube('Worn pilgrim paving slab',(x,0,.14),(.37,1.13,.10),'ivory' if i%3 else 'cream',.04)
    for s in (-1,1):
        for i in range(5):
            x=(i-2)*1.60
            tube('Pilgrim bridge baluster',[(x,s*.58,.08),(x,s*.58,.38)],.045,'wood',10)
            ell('Stone lotus finial',(x,s*.58,.40),(.075,.075,.065),'gold',16,10)
        curve('Bamboo bridge handrail',[(-3.3,s*.58,.33),(0,s*.58,.31),(3.3,s*.58,.33)],.026,'wood')

def make(name,fn):
    col=S.begin(name);fn();models.append(col)

for name,fn in [('wukong',wukong),('bajie',bajie),('wujing',wujing)]:
    for stage in (1,2,3):make(f'{name}_{stage}',lambda f=fn,s=stage:f(s))
for name,fn in [('dragon_1',dragon),('tang_1',tang),('nezha_1',nezha),('bull',lambda:demon('bull')),('boar',lambda:demon('boar')),('fish',lambda:demon('fish')),('bullking',lambda:demon('bull',True)),('palace',palace),('island',island),('westward_road',road)]:
    make(name,fn)

# Source gallery: separate editable sculpt, cloth, hair and expression components.
for i,col in enumerate(models):
    offset=Vector(((i%4)*8,(i//4)*6,0))
    for obj in col.objects:obj.location+=offset
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='MATERIAL';space.shading.show_cavity=True
            space.region_3d.view_location=(12,10,1)
            space.region_3d.view_distance=37
            space.region_3d.view_rotation=Euler((math.radians(65),0,0)).to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'journey.blend'))
for i,col in enumerate(models):
    offset=Vector(((i%4)*8,(i//4)*6,0))
    for obj in col.objects:obj.location-=offset

out=ROOT/'public'/'assets'/'models';out.mkdir(parents=True,exist_ok=True)
batch_materials={}
for kind in set(kind for _,kind in S.PALETTE.values()):
    material=bpy.data.materials.new(f'fable_{kind}')
    material.use_nodes=True
    nodes=material.node_tree.nodes
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value={'skin':.55,'eye':.18,'gold':.29,'fur':.85,'cloth':.9}.get(kind,.7)
    bsdf.inputs['Metallic'].default_value=.65 if kind=='gold' else 0
    node=nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
    material.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    batch_materials[kind]=material

for col in models:
    bpy.ops.object.select_all(action='DESELECT')
    copies=[]
    for source in list(col.objects):
        obj=source.copy();obj.data=source.data.copy()
        bpy.context.scene.collection.objects.link(obj)
        attr=obj.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        source_mat=obj.data.materials[0]
        kind=source_mat.name.split('__')[0]
        rgba=source_mat.diffuse_color
        for polygon in obj.data.polygons:
            for index in polygon.loop_indices:attr.data[index].color=rgba
            polygon.material_index=0
        obj.data.materials.clear();obj.data.materials.append(batch_materials[kind])
        obj.select_set(True);copies.append(obj)
    bpy.context.view_layer.objects.active=copies[0]
    bpy.ops.object.join();obj=bpy.context.object;obj.name=col.name
    bpy.context.scene.cursor.location=(0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(out/f'{col.name}.glb'),export_format='GLB',use_selection=True,
        export_materials='EXPORT',export_vertex_color='NAME',export_vertex_color_name='Color',
        export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,export_draco_normal_quantization=12,export_draco_color_quantization=10,
        export_cameras=False,export_lights=False)
    print('FABLE EXPORTED',col.name,len(obj.data.vertices),'vertices')
    bpy.data.objects.remove(obj,do_unlink=True)
print('Fable edition complete:',len(models),'sculpted Blender models.')
