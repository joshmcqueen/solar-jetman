import { defineLevel } from './define'
import { rock15 } from './rock15'

export const level15 = defineLevel({
  id:15, name:'Mexomorf vault', width:256, height:1024, gravity:0.0,
  dock:{x:128,y:125}, cells:0, activation:40,
  solids:rock15,
  water:[],
  cargo:[
    {kind:'part',x:120,y:848,mass:2},
  ],
  warps:[
    {kind:'portal',x:128,y:128,to:2},
    {kind:'wormhole',x:197,y:223,exit:{x:197,y:223}},
  ],
  enemies:[
    {kind:'turret',variant:15,x:126,y:418,angle:1.5707963},
    {kind:'turret',variant:7,x:84,y:319,angle:0.7853982},
    {kind:'turret',variant:14,x:213,y:322,angle:-1.8925469},
    {kind:'turret',variant:8,x:204,y:420,angle:-0.7853982},
    {kind:'turret',variant:15,x:126,y:485,angle:1.5707963},
    {kind:'turret',variant:8,x:148,y:813,angle:-0.7853982},
    {kind:'turret',variant:15,x:46,y:688,angle:1.5707963},
    {kind:'turret',variant:12,x:195,y:727,angle:-1.2490458},
    {kind:'turret',variant:7,x:84,y:830,angle:0.7853982},
    {kind:'turret',variant:11,x:51,y:613,angle:1.2490458},
    {kind:'turret',variant:8,x:149,y:556,angle:-0.7853982},
    {kind:'turret',variant:11,x:58,y:212,angle:1.2490458},
  ],
})
