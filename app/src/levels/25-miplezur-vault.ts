import { defineLevel } from './define'
import { rock25 } from './rock25'

export const level25 = defineLevel({
  id:25, name:'Miplezur vault', width:1280, height:512, gravity:0.0,
  dock:{x:128,y:381}, cells:0, activation:24,
  solids:rock25,
  water:[],
  cargo:[
    {kind:'part',x:1168,y:448,mass:2},
  ],
  warps:[
    {kind:'portal',x:128,y:384,to:12},
    {kind:'wormhole',x:134,y:41,exit:{x:134,y:41}},
  ],
  enemies:[
    {kind:'gravity',variant:31,x:176,y:252},
    {kind:'gravity',variant:31,x:182,y:264},
    {kind:'gravity',variant:31,x:170,y:264},
    {kind:'gravity',variant:31,x:1115,y:111},
    {kind:'gravity',variant:31,x:1040,y:102},
    {kind:'generator',variant:25,x:671,y:420},
    {kind:'generator',variant:25,x:589,y:420},
    {kind:'gravity',variant:32,x:370,y:79},
    {kind:'gravity',variant:32,x:370,y:63},
    {kind:'gravity',variant:32,x:1220,y:394},
    {kind:'generator',variant:25,x:875,y:245},
  ],
})
