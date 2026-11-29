import varsity from './assets/character-varsity.png'
import uniform from './assets/character-uniform.png'
import apron from './assets/character-apron.png'
import beret from './assets/character-beret.png'

export const characters = [
  { id: 'varsity', name: '분홍 야구 점퍼', image: varsity },
  { id: 'uniform', name: '남색 교복', image: uniform },
  { id: 'apron', name: '파란 앞치마', image: apron },
  { id: 'beret', name: '갈색 베레모', image: beret },
] as const

export type CharacterId = (typeof characters)[number]['id']

export function getCharacter(id?: CharacterId) {
  return characters.find((character) => character.id === id) ?? characters[0]
}
