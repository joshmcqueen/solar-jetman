import { defineLevel } from './define'
import { rock24 } from './rock24'

export const level24 = defineLevel({
  id:24, name:'Shankoo vault', width:1280, height:256, gravity:0.0,
  dock:{x:1184,y:125}, cells:0, activation:40,
  solids:rock24,
  water:[],
  cargo:[
    {kind:'part',x:48,y:128,mass:2},
  ],
  warps:[
    {kind:'portal',x:1184,y:128,to:11},
    {kind:'wormhole',x:1149,y:220,exit:{x:1149,y:220}},
  ],
  enemies:[
    {kind:'piston',variant:19,x:124,y:232},
    {kind:'piston',variant:20,x:477,y:165},
    {kind:'piston',variant:22,x:816,y:213},
    {kind:'piston',variant:22,x:1069,y:213},
  ],
})
