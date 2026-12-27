import { defineLevel } from './define'
import { rock20 } from './rock20'

export const level20 = defineLevel({
  id:20, name:'Chorlton vault', width:1024, height:256, gravity:0.0,
  dock:{x:96,y:125}, cells:0, activation:40,
  solids:rock20,
  water:[],
  cargo:[
    {kind:'part',x:912,y:144,mass:2},
  ],
  warps:[
    {kind:'portal',x:96,y:128,to:7},
    {kind:'wormhole',x:226,y:59,exit:{x:226,y:59}},
  ],
  enemies:[
    {kind:'piston',variant:29,x:692,y:78},
    {kind:'piston',variant:28,x:789,y:154},
    {kind:'piston',variant:28,x:519,y:184},
    {kind:'piston',variant:29,x:452,y:78},
  ],
})
