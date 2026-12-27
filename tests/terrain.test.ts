import assert from 'node:assert/strict'
import test from 'node:test'
import { type BufferGeometry, Mesh, Scene } from 'three'
import { Game } from '../app/src/game'
import { levels } from '../app/src/levels'
import { solid } from '../app/src/collision'
import { RockField } from '../app/src/render/rockField'
import { Terrain } from '../app/src/render/terrain'

test('Terrain mask texel centers agree with collisions in every room', () => {
  let seed = 5712
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296
  for (const room of levels) {
    const field = new RockField(room)
    const { width, height } = field.texture.image
    for (let i = 0; i < 4096; ++i) {
      const x = (Math.floor(random() * width) + .5) * room.width / width
      const y = (Math.floor(random() * height) + .5) * room.height / height
      const distance = field.at(x, y)
      // Exact edge contacts can be on either side after 8-bit distance encoding.
      if (Math.abs(distance) > .12) {
        assert.equal(distance > 0, solid(room, x, y), room.name + ' at ' + x + ', ' + y)
      }
    }
    field.texture.dispose()
  }
})

test('All rooms batch finite Three.js terrain and release their geometry on exit', () => {
  const scene = new Scene()
  const state = new Game().s
  for (const level of levels) {
    state.level = level
    const terrain = new Terrain(scene, level)
    state.camera = { ...level.dock }
    terrain.update(state, 0)
    const live = new Set<BufferGeometry>()
    scene.traverse(object => {
      if (!(object instanceof Mesh)) return
      const geometry: BufferGeometry = object.geometry
      live.add(geometry)
      geometry.addEventListener('dispose', () => live.delete(geometry))
      for (const attribute of Object.values(geometry.attributes)) {
        assert.ok(attribute.array.every(Number.isFinite), 'Nonfinite vertex in ' + level.name)
      }
    })
    assert.ok(live.size > 0, 'No geometry in ' + level.name)
    terrain.dispose()
    assert.equal(live.size, 0, level.name)
    assert.equal(scene.children.length, 0, level.name)
  }
})

test('Scrolling spreads terrain generation across frames and room jumps stay complete', () => {
  const scene = new Scene(), state = new Game().s
  state.level = levels[1]
  const terrain = new Terrain(scene, state.level)
  const terrainGroup = scene.children[0]
  const visible = (view: Scene) => {
    const keys: string[] = []
    view.traverseVisible(o => {
      if (!(o instanceof Mesh)) return
      const p = o.geometry.getAttribute('position')
      keys.push([p.getX(0), p.getY(0), p.getZ(0), p.count].join())
    })
    return keys.sort()
  }
  const checkView = () => {
    const cold = new Scene(), reference = new Terrain(cold, state.level)
    reference.update(state, 0)
    assert.deepEqual(visible(scene), visible(cold))
    reference.dispose()
  }
  state.camera = { x: 256, y: 640 }
  terrain.update(state, 0)
  const known = new Set(terrainGroup.children)
  for (let frame = 1; frame <= 1200; ++frame) {
    state.camera.x += 2
    state.camera.y += 1
    terrain.update(state, frame / 60)
    const added = terrainGroup.children.filter(o => !known.has(o))
    assert.ok(added.length <= 1, 'A scrolling frame built a whole strip')
    for (const o of added) known.add(o)
    assert.ok(terrainGroup.children.length <= 47) // 46 tiles and the water group
    if (frame % 400 === 0) checkView()
  }
  state.camera = { x: 3600, y: 3000 }
  terrain.update(state, 21)
  checkView()
  terrain.dispose()
})
