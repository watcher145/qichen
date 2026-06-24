import { characterData } from "./character/data.js";
import { characterTranslate } from "./character/translate.js";
import { characterTitle } from "./character/title.js";
import { characterIntro } from "./character/intro.js";
import { patchCharacterAssets } from "./character/patchAssets.js";
import { cardData } from "./card/data.js";
import { cardTranslate } from "./card/translate.js";
import { patchCardPackImages } from "./card/patchAssets.js";
import { skills } from "./skill/skills.js";
import { skillTranslate } from "./translate/skill.js";

function cloneAndPatchCharacters() {
	const o = {};
	for (const id of Object.keys(characterData)) {
		o[id] = { ...characterData[id] };
	}
	patchCharacterAssets(o);
	return o;
}

function cloneAndPatchCards() {
	const o = {};
	for (const name of Object.keys(cardData)) {
		o[name] = { ...cardData[name] };
	}
	patchCardPackImages(o);
	return o;
}

const characterSortTranslate = {
	qichen_kuangchen: "奇臣传•狂臣",
	qichen_ershi: "奇臣传•贰士",
	qichen_yongliao: "奇臣传•庸僚",
	qichen_ningcong: "奇臣传•佞从",
};

const characterSort = {
	qichen_kuangchen: ["qichen_zhaoyi", "qichen_liuyan", "qichen_xuyou", "qichen_yufan"],
	qichen_ershi: ["qichen_zhaofan", "qichen_xusi", "qichen_yanpu", "qichen_haopu"],
	qichen_yongliao: ["qichen_maozeng", "qichen_laigong", "qichen_sunxin", "qichen_zhaorong"],
	qichen_ningcong: ["qichen_dengyang", "qichen_zhangchu"],
};

/**
 * 无名扩展 package，形状须与原先 monolithic extension.js 一致
 */
export function getPackage() {
	return {
		character: {
			character: cloneAndPatchCharacters(),
			translate: { ...characterTranslate, ...characterSortTranslate },
			characterSort: {
				mode_extension_奇臣传: characterSort,
			},
			characterTitle: { ...characterTitle },
			characterIntro: { ...characterIntro },
		},
		card: {
			card: cloneAndPatchCards(),
			translate: { ...cardTranslate },
			list: [],
		},
		skill: {
			skill: { ...skills },
			translate: { ...skillTranslate },
		},
	};
}
