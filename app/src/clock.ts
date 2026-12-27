/** Browser presentation is independent of the console's fixed frame rate. */
export class FixedClock {
  private fraction=0
  get alpha(){return Math.max(0,this.fraction)}
  advance(deltaSeconds:number,step:()=>void){
    this.fraction+=Math.max(0,Math.min(deltaSeconds,.25))*60
    while(this.fraction>=1-1e-8){
      this.fraction-=1
      step()
    }
  }
  reset(){this.fraction=0}
}
