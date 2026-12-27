export interface MenuItem {
  label:string
  detail?:string
  price?:number
  disabled?:boolean
  description?:string
  selected?:boolean
}
export interface MenuView {
  heading:string
  subtitle?:string
  text?:string
  items:MenuItem[]
  index:number
  muted:boolean
  gamepad:boolean
  password?:string
  error?:string
  objective?:string
  hint?:string
  canBack?:boolean
}
