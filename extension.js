import { getPackage } from "./src/package.js";
import { precontent } from "./src/precontent.js";

export const type = "extension";

export default function () {
	return {
		name: "奇臣传",
		editable: true,
		connect: false,
		arenaReady() {},
		content(config, pack) {},
		prepare() {},
		precontent,
		help: {},
		config: {},
		package: getPackage(),
		intro: "",
		author: "欢愉与希望",
		diskURL: "",
		forumURL: "",
		version: "1.0",
		files: {
			character: [
				"image/character/qichen_zhaoyi.jpg",
				"image/character/qichen_liuyan.jpg",
				"image/character/qichen_xuyou.jpg",
				"image/character/qichen_yufan.jpg",
				"image/character/qichen_zhaofan.jpg",
				"image/character/qichen_xusi.jpg",
				"image/character/qichen_yanpu.jpg",
				"image/character/qichen_maozeng.jpg",
				"image/character/qichen_laigong.jpg",
				"image/character/qichen_haopu.jpg",
				"image/character/qichen_sunxin.jpg",
				"image/character/qichen_zhaorong.jpg",
				"image/character/qichen_dengyang.jpg",
			],
			card: ["image/card/qichen_lianjunshengyan.jpg", "image/card/qichen_yiyi.jpg"],
			skill: [],
			audio: [],
		},
	};
}
