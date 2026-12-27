import { defineLevel } from './define'
import { rock19 } from './rock19'

export const level19 = defineLevel({
  id:19, name:'Lemonte vault', width:512, height:512, gravity:0.0,
  dock:{x:192,y:109}, cells:0, activation:40,
  solids:rock19,
  water:[],
  cargo:[
    {kind:'part',x:288,y:400,mass:2},
  ],
  warps:[
    {kind:'portal',x:192,y:112,to:6},
    {kind:'wormhole',x:94,y:303,exit:{x:94,y:303}},
  ],
  enemies:[
    {kind:'gravity',variant:31,x:252,y:278},
    {kind:'gravity',variant:31,x:350,y:151},
    {kind:'gravity',variant:31,x:260,y:195},
    {kind:'gravity',variant:31,x:212,y:185},
    {kind:'gravity',variant:31,x:231,y:353},
    {kind:'gravity',variant:31,x:218,y:276},
    {kind:'gravity',variant:31,x:124,y:217},
    {kind:'gravity',variant:31,x:371,y:203},
  ],
})
