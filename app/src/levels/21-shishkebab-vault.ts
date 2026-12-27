import { defineLevel } from './define'
import { rock21 } from './rock21'

export const level21 = defineLevel({
  id:21, name:'Shishkebab vault', width:768, height:768, gravity:0.0,
  dock:{x:512,y:253}, cells:0, activation:24,
  solids:rock21,
  water:[],
  cargo:[
    {kind:'part',x:704,y:512,mass:2},
  ],
  warps:[
    {kind:'portal',x:512,y:256,to:8},
    {kind:'wormhole',x:620,y:129,exit:{x:620,y:129}},
  ],
  enemies:[
    {kind:'turret',variant:5,x:544,y:433,angle:2.8198421},
    {kind:'turret',variant:1,x:424,y:344,angle:0.0},
    {kind:'turret',variant:4,x:556,y:322,angle:-0.3217506},
    {kind:'turret',variant:5,x:602,y:412,angle:2.8198421},
    {kind:'turret',variant:15,x:93,y:310,angle:1.5707963},
    {kind:'turret',variant:11,x:90,y:198,angle:1.2490458},
    {kind:'turret',variant:1,x:164,y:360,angle:0.0},
    {kind:'turret',variant:11,x:35,y:425,angle:1.2490458},
    {kind:'turret',variant:4,x:693,y:614,angle:-0.3217506},
    {kind:'turret',variant:4,x:646,y:629,angle:-0.3217506},
    {kind:'turret',variant:8,x:243,y:638,angle:-0.7853982},
    {kind:'turret',variant:12,x:184,y:526,angle:-1.2490458},
    {kind:'turret',variant:5,x:206,y:51,angle:2.8198421},
    {kind:'turret',variant:9,x:107,y:49,angle:2.3561945},
    {kind:'turret',variant:10,x:493,y:52,angle:-2.3561945},
    {kind:'turret',variant:2,x:519,y:61,angle:3.1415927},
    {kind:'turret',variant:4,x:490,y:707,angle:-0.3217506},
    {kind:'turret',variant:2,x:401,y:494,angle:3.1415927},
    {kind:'turret',variant:7,x:52,y:719,angle:0.7853982},
    {kind:'turret',variant:3,x:302,y:340,angle:0.3217506},
  ],
})
