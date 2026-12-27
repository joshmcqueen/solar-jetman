import type { Game } from '../../app/src/game'
import { idle, type Input } from '../../app/src/types'

// An input-only clear found by searching steering sequences against the
// simulation. Each arrow is held for 12 ticks, with fire held throughout.
// The dots are coasting. No positions, enemies or timers are changed here.
const steering = `
↗→↘→←→↓←↑↗→→↘↙···→··→←·→·→·→·↑↑·↓↘→·→→···→·→↗←↙→·→↗↗←·↑↑↗↖↘↑↓↗→←→→↖↓↗↙↗↘
↖·↑↙↑↗↖↘↗·↗↑↑↗↑↙·→↘↖→→·↓→↗←→·←·→·↗·→↓→·→·→↗→↙↓→→↖·↖→↓↘↘·←→→·→→←↓↑↘↑↓↘↙↑↘
↖→→↘↖·←·←··↓↙↑↙↘↙↑·↙↑↙↙↘↓·↗↘→↙↘↓↗←·←↙↘→↓↓↘↗←→→↖↓→←·→·←→→↘→↖··←·→··↗↗←↓↘↘
→←←→·→↓→↗→←··↗·↘←↑·↙·↗↑·↗→→↘←←→↓↓→·→·→·→·→···↖·↗→↘↙→→←·→→←·↗←→←·→·→·→···
↗→↙→·→·←·→→·→·→·→·→↘·↓·↑·→··→·→·→··→↗←··←→↗→↓↗↑↖↗↓↑↓·↑·←↗↑←·↗←←↖↓↑↑↑↙↑↙↖
↗↗↗↙↑↘←··←·←↓·↑↖↗·→↑·↑↗↑→··↗↗←→→←·↖→·↗·↘→←·←→→··↗→←↑→·→↓→→↖↓·→·←→→→↓·↑→↓
··→↗·←·→↓·↘··↗→·→·↓→↑→·←↓→→↑→··→→·→↓↙↗→→↑←→↘↘↓↙·↑→↓↘→←→·→··→·→·→·→→←·→·↗
↑·→←·→→←·←↘→↘↙↘···→↗↑←↘↓↘↘↗←·↘↓↓↓↗→←·↘↖↓↗↙↑→·→↘↙↓↑↓↑↓↑↘→→←·↓↙↓↘←·↙↑←→→·↑
→↘↓→↓↓→←→·→·→·→·→·←↗→→←→→→↖→↙→·↑→↑→·↗↓↑↘↑→↑↘↑→·↑→↑↘↑↘↑↘↑↖↗↗↓↗↓→→←↗↑↗↑↗↓↘
··→·→·→·→·→··→·→·→·→←←··↓↙→·↘↓←↖→·↙→←↘↑↙↗↘↗↑↓↙↓↓↗↓↘↘↗↖↖←↖·↓↓←→↓·←↗↘↓←↖→·
↑·→↙↘→←·←↙↓↑·↗↖↑↙↗↘↑←↙↘·←→→↘←↙↓·→↖↑↖↗↖↘↙↖·↗↑↓··↗·←↓↓↘↑↑↗→↙←↑←↘↑↖·↖←↙··↘→
`

export function flyFinale(game: Game, advance:(input:Input)=>void = input=>game.step(input)): void {
  for (const direction of steering.replace(/\s/g,'')) {
    const input = {
      ...idle(), fire:true,
      left:'←↖↙'.includes(direction), right:'→↗↘'.includes(direction),
      up:'↑↖↗'.includes(direction), down:'↓↙↘'.includes(direction),
    }
    for (let frame = 0; frame < 12 && game.s.mode === 'finale'; frame++) advance(input)
  }
}
