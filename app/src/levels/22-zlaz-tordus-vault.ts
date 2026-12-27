import { defineLevel } from './define'
import { rock22 } from './rock22'

export const level22 = defineLevel({
  id:22, name:'Zlaz Tordus vault', width:768, height:768, gravity:0.0,
  dock:{x:128,y:93}, cells:0, activation:40,
  solids:rock22,
  water:[],
  cargo:[
    {kind:'part',x:640,y:688,mass:2},
  ],
  warps:[
    {kind:'portal',x:128,y:96,to:9},
    {kind:'wormhole',x:88,y:404,exit:{x:88,y:404}},
  ],
  enemies:[
    {kind:'piston',variant:29,x:637,y:570},
    {kind:'piston',variant:28,x:636,y:554},
    {kind:'guardian',variant:30,x:248,y:454},
    {kind:'guardian',variant:30,x:478,y:467},
  ],
})
