import * as T from 'three'
import type { GameState } from '../types'
import { Assembly, smooth } from './endAssembly'
import { Bridge } from './endBridge'
import { Credits } from './endCredits'

/** Lazy construction keeps the victory scenes out of the title and flight setup. */
export class Ending {
  private assembly?: Assembly
  private bridge?: Bridge
  private credits?: Credits
  private parent:T.Group
  constructor(parent:T.Group){this.parent=parent}
  update(s:GameState,t:number,frame:number){
    const roll=frame-1100
    const intro=s.mode==='intro'
    if(this.assembly)this.assembly.root.visible=s.mode==='assembly'||intro
    if(this.bridge)this.bridge.root.visible=s.mode==='ending'&&roll<0
    if(this.credits)this.credits.root.visible=s.mode==='ending'&&roll>=0
    if(s.mode==='assembly'||intro){
      if(!this.assembly){
        this.assembly=new Assembly()
        this.parent.add(this.assembly.root)
      }
      this.assembly.update(intro ? Math.max(0,220-(frame-90)*.65) : frame,t)
      if(intro)this.assembly.root.rotation.z=-.07*Math.sin(t*.72)
      else this.assembly.root.rotation.z=0
    }else if(s.mode==='ending'&&roll<0){
      if(!this.bridge){
        this.bridge=new Bridge()
        this.parent.add(this.bridge.root)
      }
      this.bridge.update(frame,t)
      this.bridge.root.scale.multiplyScalar(1-.6*smooth((roll+33)/33))
    }else if(s.mode==='ending'){
      if(!this.credits){
        this.credits=new Credits()
        this.parent.add(this.credits.root)
      }
      this.credits.update(roll,t)
    }
  }
}
