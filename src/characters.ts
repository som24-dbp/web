import varsity from './assets/character-varsity.png'
import uniform from './assets/character-uniform.png'
import apron from './assets/character-apron.png'
import beret from './assets/character-beret.png'
import type { CharacterType } from './api/types'

// serverType은 서버 USER_INFO.CHARACTER_TYPE 값
export const characters = [
  { id: 'varsity', serverType: 'springSom', name: '분홍 야구 점퍼', image: varsity },
  { id: 'uniform', serverType: 'summerSom', name: '남색 교복', image: uniform },
  { id: 'apron', serverType: 'autumnSom', name: '파란 앞치마', image: apron },
  { id: 'beret', serverType: 'winterSom', name: '갈색 베레모', image: beret },
] as const satisfies readonly { id: string; serverType: CharacterType; name: string; image: string }[]

export type CharacterId = (typeof characters)[number]['id']

export function getCharacter(id?: CharacterId) {
  return characters.find((character) => character.id === id) ?? characters[0]
}

export function characterFromServer(type?: CharacterType | null): CharacterId | undefined {
  return characters.find((character) => character.serverType === type)?.id
}

export function characterToServer(id: CharacterId): CharacterType {
  return getCharacter(id).serverType
}
