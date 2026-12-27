import { defineLevel } from './define'
import { rock16 } from './rock16'

export const level16 = defineLevel({
  id:16, name:'Omebru vault', width:768, height:768, gravity:0.0,
  dock:{x:256,y:605}, cells:0, activation:184,
  solids:rock16,
  water:[],
  cargo:[
    {kind:'part',x:512,y:96,mass:2},
  ],
  warps:[
    {kind:'portal',x:256,y:608,to:3},
    {kind:'wormhole',x:161,y:632,exit:{x:161,y:632}},
  ],
  enemies:[
    {kind:'laser',variant:24,x:583,y:597},
    {kind:'laser',variant:23,x:507,y:691},
    {kind:'laser',variant:24,x:507,y:638},
    {kind:'laser',variant:23,x:583,y:650},
    {kind:'laser',variant:24,x:252,y:124},
    {kind:'laser',variant:23,x:252,y:182},
    {kind:'guardian',variant:33,x:460,y:102},
    {kind:'guardian',variant:33,x:115,y:267},
  ],
})
