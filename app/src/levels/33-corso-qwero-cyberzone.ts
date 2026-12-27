import { defineLevel } from './define'
import { rock30 } from './rock30'

export const level33 = defineLevel({
  id:33, name:'Corso Qwero Cyberzone', width:768, height:768, gravity:0.0,
  dock:{x:320,y:253}, cells:0, activation:24,
  solids:rock30,
  water:[],
  cargo:[
    {kind:'crystal',x:320,y:192,mass:0,value:500},
    {kind:'crystal',x:320,y:89,mass:0,value:500},
    {kind:'crystal',x:480,y:140,mass:0,value:500},
    {kind:'crystal',x:160,y:140,mass:0,value:500},
    {kind:'crystal',x:203,y:293,mass:0,value:500},
    {kind:'crystal',x:439,y:293,mass:0,value:500},
    {kind:'crystal',x:320,y:432,mass:0,value:500},
    {kind:'crystal',x:190,y:548,mass:0,value:500},
    {kind:'crystal',x:442,y:548,mass:0,value:500},
    {kind:'crystal',x:309,y:597,mass:0,value:500},
  ],
  warps:[],
  enemies:[],
})
