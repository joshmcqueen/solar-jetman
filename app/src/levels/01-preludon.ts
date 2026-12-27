import { defineLevel } from './define'
import { rock1 } from './rock01'

export const level1 = defineLevel({
  id:1, name:'Preludon', width:1024, height:1024, gravity:0.001953125,
  dock:{x:635,y:192}, cells:1, activation:144,
  brief:'Fly left and descend to the shield. Skim past it to attach the cable, then swing it between the towers.',
  solids:rock1,
  water:[],
  cargo:[
    {kind:'shield',x:249,y:850,mass:1},
    {kind:'crystal',x:580,y:840,mass:0,value:500},
    {kind:'cell',x:985,y:396,mass:0},
  ],
  warps:[
    {kind:'bonus',x:59,y:59,to:30},
    {kind:'portal',x:932,y:723,to:14},
    {kind:'warp',x:882,y:431,to:7,hidden:true,time:1280},
  ],
  enemies:[
    {kind:'mine',variant:95,x:882,y:431},
    {kind:'turret',variant:11,x:290,y:423,angle:1.2490458},
    {kind:'turret',variant:15,x:175,y:677,angle:1.5707963},
    {kind:'turret',variant:12,x:319,y:752,angle:-1.2490458},
    {kind:'turret',variant:6,x:480,y:615,angle:-2.8198421},
    {kind:'turret',variant:8,x:945,y:768,angle:-0.7853982},
    {kind:'generator',variant:73,x:726,y:675},
    {kind:'turret',variant:5,x:788,y:494,angle:2.8198421},
    {kind:'turret',variant:14,x:980,y:366,angle:-1.8925469},
  ],
})
