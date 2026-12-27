import { defineLevel } from './define'
import { rock29 } from './rock29'

export const level29 = defineLevel({
  id:29, name:'Warp junction', width:768, height:512, gravity:0.0,
  dock:{x:192,y:253}, cells:0, activation:200,
  solids:rock29,
  water:[],
  cargo:[],
  warps:[
    {kind:'warp',x:499,y:152,to:9},
    {kind:'warp',x:499,y:280,to:10},
  ],
  enemies:[
    {kind:'guardian',variant:30,x:386,y:219},
  ],
})
