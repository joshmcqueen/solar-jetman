import { defineLevel } from './define'
import { rock28 } from './rock28'

export const level28 = defineLevel({
  id:28, name:'Warp junction', width:1024, height:256, gravity:0.0,
  dock:{x:192,y:125}, cells:0, activation:200,
  solids:rock28,
  water:[],
  cargo:[],
  warps:[
    {kind:'warp',x:480,y:128,to:5},
    {kind:'warp',x:640,y:128,to:6},
    {kind:'warp',x:800,y:128,to:7},
  ],
  enemies:[
    {kind:'guardian',variant:30,x:386,y:127},
  ],
})
