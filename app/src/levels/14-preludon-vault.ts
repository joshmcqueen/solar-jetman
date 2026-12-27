import { defineLevel } from './define'
import { rock14 } from './rock14'

export const level14 = defineLevel({
  id:14, name:'Preludon vault', width:256, height:384, gravity:0.0,
  dock:{x:127,y:41}, cells:0, activation:32,
  solids:rock14,
  water:[],
  cargo:[
    {kind:'part',x:123,y:219,mass:2},
  ],
  warps:[
    {kind:'portal',x:124,y:42,to:1},
    {kind:'wormhole',x:208,y:141,exit:{x:208,y:141}},
  ],
  enemies:[
    {kind:'turret',variant:7,x:83,y:189,angle:0.7853982},
    {kind:'turret',variant:12,x:232,y:157,angle:-1.2490458},
  ],
})
