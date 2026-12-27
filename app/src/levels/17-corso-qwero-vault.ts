import { defineLevel } from './define'
import { rock17 } from './rock17'

export const level17 = defineLevel({
  id:17, name:'Corso Qwero vault', width:768, height:512, gravity:0.0,
  dock:{x:96,y:285}, cells:0, activation:40,
  solids:rock17,
  water:[],
  cargo:[
    {kind:'part',x:602,y:284,mass:2},
  ],
  warps:[
    {kind:'portal',x:96,y:304,to:4},
    {kind:'wormhole',x:96,y:256,exit:{x:96,y:256}},
  ],
  enemies:[
    {kind:'laser',variant:18,x:137,y:303},
    {kind:'turret',variant:9,x:106,y:178,angle:2.3561945},
    {kind:'turret',variant:16,x:264,y:196,angle:-1.5707963},
    {kind:'laser',variant:18,x:227,y:295},
    {kind:'laser',variant:18,x:296,y:158},
    {kind:'turret',variant:2,x:258,y:62,angle:3.1415927},
    {kind:'turret',variant:14,x:647,y:196,angle:-1.8925469},
    {kind:'turret',variant:10,x:578,y:87,angle:-2.3561945},
    {kind:'laser',variant:18,x:479,y:331},
  ],
})
