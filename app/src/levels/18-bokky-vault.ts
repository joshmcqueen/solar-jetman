import { defineLevel } from './define'
import { rock18 } from './rock18'

export const level18 = defineLevel({
  id:18, name:'Bokky vault', width:768, height:512, gravity:0.0,
  dock:{x:128,y:125}, cells:0, activation:240,
  solids:rock18,
  water:[],
  cargo:[
    {kind:'part',x:636,y:404,mass:2},
  ],
  warps:[
    {kind:'portal',x:112,y:144,to:5},
    {kind:'wormhole',x:216,y:191,exit:{x:216,y:191}},
  ],
  enemies:[
    {kind:'guardian',variant:30,x:386,y:127},
  ],
})
