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
