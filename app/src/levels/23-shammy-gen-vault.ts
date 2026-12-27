import { defineLevel } from './define'
import { rock23 } from './rock23'

export const level23 = defineLevel({
  id:23, name:'Shammy Gen vault', width:768, height:1024, gravity:0.0,
  dock:{x:128,y:925}, cells:0, activation:40,
  solids:rock23,
  water:[],
  cargo:[
    {kind:'part',x:672,y:912,mass:2},
  ],
  warps:[
    {kind:'portal',x:128,y:928,to:10},
    {kind:'wormhole',x:69,y:591,exit:{x:69,y:591}},
  ],
  enemies:[
    {kind:'turret',variant:16,x:248,y:422,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:542,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:494,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:458,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:386,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:350,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:318,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:622,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:742,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:702,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:662,angle:-1.5707963},
    {kind:'turret',variant:16,x:248,y:582,angle:-1.5707963},
    {kind:'gravity',variant:31,x:599,y:425},
    {kind:'gravity',variant:31,x:605,y:312},
    {kind:'gravity',variant:31,x:581,y:548},
    {kind:'gravity',variant:31,x:613,y:230},
    {kind:'gravity',variant:31,x:534,y:148},
    {kind:'gravity',variant:31,x:667,y:828},
    {kind:'gravity',variant:31,x:611,y:695},
  ],
})
