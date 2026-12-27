import { defineLevel } from './define'
import { rock26 } from './rock26'

export const level26 = defineLevel({
  id:26, name:'Urownd vault', width:768, height:768, gravity:0.0,
  dock:{x:368,y:381}, cells:0, activation:40,
  solids:rock26,
  water:[],
  cargo:[
    {kind:'part',x:640,y:96,mass:2},
  ],
  warps:[
    {kind:'portal',x:368,y:384,to:13},
    {kind:'wormhole',x:118,y:252,exit:{x:118,y:252}},
  ],
  enemies:[
    {kind:'laser',variant:67,x:696,y:378},
    {kind:'laser',variant:68,x:582,y:257},
    {kind:'laser',variant:18,x:557,y:677},
    {kind:'laser',variant:18,x:497,y:682},
    {kind:'laser',variant:18,x:351,y:691},
    {kind:'laser',variant:18,x:270,y:674},
    {kind:'laser',variant:68,x:603,y:518},
    {kind:'laser',variant:68,x:52,y:638},
    {kind:'laser',variant:67,x:163,y:452},
    {kind:'laser',variant:68,x:83,y:312},
    {kind:'laser',variant:70,x:243,y:281},
  ],
})
