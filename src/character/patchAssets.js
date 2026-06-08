import { lib } from "noname";

/**
 * 与虚界一致：立绘 extension/奇臣传/image/character/{武将id}.jpg
 */
export function patchCharacterAssets(characters) {
	for (const id of Object.keys(characters)) {
		characters[id].img = lib.assetURL + `extension/奇臣传/image/character/${id}.jpg`;
		characters[id].dieAudios = [`ext:奇臣传/audio/die/${id}.mp3`];
	}
}
